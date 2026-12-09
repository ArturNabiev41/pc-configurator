import { prisma } from '../config/prisma.js';
import { badRequest } from '../utils/errors.js';
import { CATEGORY_LABELS, CATEGORY_ORDER } from '../utils/constants.js';
import { checkCompatibility, checks, requiredWattage } from './compatibility.service.js';
import { resolveProfile, scoreBuild, storageScore, valuePer100k } from './performance.service.js';

/**
 * Центральная бизнес-логика проекта: интеллектуальный подбор сборок.
 * Подробно: docs/architecture.md и docs/performance-formula.md
 *
 * Идея алгоритма:
 *  1. Загружаем каталог из PostgreSQL и фильтруем его по назначению и предпочтениям.
 *  2. Перебираем «ядро» сборки: процессор × плата × ОЗУ × видеокарта (только совместимые пары).
 *  3. Для каждого ядра дёшево добираем накопитель, корпус, БП и охлаждение (с проверкой совместимости).
 *  4. Считаем стоимость и условную оценку производительности.
 *  5. Из подходящих по бюджету кандидатов выбираем 3 варианта: экономичный, сбалансированный, максимальный.
 */

const TIERS = {
  economy: { title: 'Экономичная сборка' },
  balanced: { title: 'Сбалансированная сборка' },
  max: { title: 'Максимальная производительность' },
};

export const MIN_STORAGE_GB = 500;

export const toPlain = (c) => ({
  id: c.id,
  name: c.name,
  manufacturer: c.manufacturer,
  price: Number(c.price),
  specifications: c.specifications,
  description: c.description ?? null,
  imageUrl: c.imageUrl ?? null,
  category: c.category ? { id: c.category.id, name: c.category.name, slug: c.category.slug } : undefined,
});

const byPrice = (a, b) => a.price - b.price || a.id - b.id;
const keyOf = (parts) => CATEGORY_ORDER.map((s) => parts[s]?.id ?? 0).join('-');
const roundMoney = (n) => Math.round(n * 100) / 100;

async function loadCatalog() {
  const rows = await prisma.component.findMany({
    where: { category: { slug: { in: CATEGORY_ORDER } } },
    include: { category: true },
  });
  const pools = Object.fromEntries(CATEGORY_ORDER.map((s) => [s, []]));
  for (const row of rows) pools[row.category.slug].push(toPlain(row));
  for (const slug of CATEGORY_ORDER) pools[slug].sort(byPrice);
  return pools;
}

/** Фильтрация каталога по назначению и предпочтениям пользователя */
function applyRequirements(pools, req) {
  const profile = resolveProfile(req.purposes);
  const min = profile.min;
  const mfr = (c, name) => c.manufacturer.toLowerCase() === name.toLowerCase();

  const filtered = {
    cpu: pools.cpu.filter((c) => c.specifications.cores >= min.minCores && (!req.cpuManufacturer || mfr(c, req.cpuManufacturer))),
    gpu: pools.gpu.filter((c) => c.specifications.perfScore >= min.minGpuScore && (!req.gpuManufacturer || mfr(c, req.gpuManufacturer))),
    motherboard: pools.motherboard,
    ram: pools.ram.filter((c) => (req.ramCapacity ? c.specifications.capacity === req.ramCapacity : c.specifications.capacity >= min.minRam)),
    // системный накопитель — только SSD; точный объём, если пользователь его указал
    storage: pools.storage.filter(
      (c) => c.specifications.storageType === 'SSD' && (req.storageCapacity ? c.specifications.capacity === req.storageCapacity : c.specifications.capacity >= MIN_STORAGE_GB),
    ),
    psu: pools.psu,
    case: pools.case,
    cooler: pools.cooler,
  };
  // Видеокарта обязательна, если её требует назначение или пользователь выбрал производителя видеокарты
  const gpuRequired = min.dedicatedGpu || Boolean(req.gpuManufacturer);
  return { filtered, gpuRequired };
}

/** Перебор «ядер» сборки и дешёвое доукомплектование. Возвращает всех кандидатов (без учёта бюджета). */
function enumerateCandidates(pools, gpuRequired, purpose, budgetCap) {
  const gpuOptions = gpuRequired ? pools.gpu : [null, ...pools.gpu];
  const candidates = [];
  let evaluated = 0;
  const psuCache = new Map();
  const coolerCache = new Map();

  const cheapestPsuByForm = (cpu, gpu) => {
    const key = `${cpu.id}:${gpu?.id ?? 0}`;
    if (!psuCache.has(key)) {
      const res = {};
      for (const psu of pools.psu) {
        if (checks.psuPower(psu.specifications, cpu.specifications, gpu?.specifications)) continue;
        const form = psu.specifications.formFactor;
        if (!res[form]) res[form] = psu; // пул отсортирован по цене → первый и есть самый дешёвый
      }
      psuCache.set(key, res);
    }
    return psuCache.get(key);
  };
  const coolersFor = (cpu) => {
    if (!coolerCache.has(cpu.id)) {
      coolerCache.set(
        cpu.id,
        pools.cooler.filter((c) => !checks.coolerSocket(c.specifications, cpu.specifications) && !checks.coolerTdp(c.specifications, cpu.specifications)),
      );
    }
    return coolerCache.get(cpu.id);
  };

  for (const cpu of pools.cpu) {
    for (const mb of pools.motherboard) {
      if (checks.cpuSocket(cpu.specifications, mb.specifications) || checks.cpuChipset(cpu.specifications, mb.specifications)) continue;
      const storageOpts = pools.storage.filter((st) => !checks.storageInterface(st.specifications, mb.specifications));
      if (!storageOpts.length) continue;
      const casesForBoard = pools.case.filter((cs) => !checks.caseMotherboard(cs.specifications, mb.specifications));
      if (!casesForBoard.length) continue;

      for (const ram of pools.ram) {
        if (checks.ramType(ram.specifications, mb.specifications, cpu.specifications) || checks.ramCapacity(ram.specifications, mb.specifications) || checks.ramSlots(ram.specifications, mb.specifications)) continue;

        for (const gpu of gpuOptions) {
          if (!gpu && !cpu.specifications.integratedGraphics) continue;
          const coreCost = cpu.price + mb.price + ram.price + (gpu?.price ?? 0);
          if (coreCost > budgetCap) continue;
          evaluated += 1;

          const psus = cheapestPsuByForm(cpu, gpu);
          const coolers = coolersFor(cpu);
          let best = null;
          for (const cs of casesForBoard) {
            if (gpu && checks.gpuLength(gpu.specifications, cs.specifications)) continue;
            let psu = null;
            for (const form of cs.specifications.supportedPsuFormFactors) {
              if (psus[form] && (!psu || psus[form].price < psu.price)) psu = psus[form];
            }
            if (!psu) continue;
            const cooler = coolers.find((c) => !checks.coolerFit(c.specifications, cs.specifications));
            if (!cooler) continue;
            const total = coreCost + storageOpts[0].price + cs.price + psu.price + cooler.price;
            if (!best || total < best.total) best = { cs, psu, cooler, total };
          }
          if (!best) continue;

          const parts = { cpu, gpu, motherboard: mb, ram, storage: storageOpts[0], psu: best.psu, case: best.cs, cooler: best.cooler };
          const perf = scoreBuild(
            { cpu: cpu.specifications, gpu: gpu?.specifications, ram: ram.specifications, storage: storageOpts[0].specifications },
            purpose,
          );
          candidates.push({ parts, total: best.total, perf, storageOpts });
        }
      }
    }
  }
  return { candidates, evaluated };
}

/** Для «максимальной» сборки остаток бюджета тратится на лучший накопитель */
function upgradeStorage(cand, budget, purpose) {
  const leftover = budget - cand.total;
  const current = cand.parts.storage;
  let best = current;
  let bestScore = storageScore(current.specifications);
  for (const st of cand.storageOpts) {
    if (st.price - current.price > leftover) continue;
    const sc = storageScore(st.specifications);
    if (sc > bestScore + 1e-9 || (Math.abs(sc - bestScore) < 1e-9 && st.price < best.price)) {
      best = st;
      bestScore = sc;
    }
  }
  if (best === current) return cand;
  const parts = { ...cand.parts, storage: best };
  const perf = scoreBuild(
    { cpu: parts.cpu.specifications, gpu: parts.gpu?.specifications, ram: parts.ram.specifications, storage: best.specifications },
    purpose,
  );
  return { ...cand, parts, total: cand.total - current.price + best.price, perf };
}

function buildReasoning(tier, cand, req, profile) {
  const { parts, total, perf } = cand;
  const p = (slug) => parts[slug]?.specifications;
  const w = profile.weights;
  const pct = (x) => `${Math.round(x * 100)}%`;
  const lines = [];

  lines.push(
    {
      economy: 'Минимальная стоимость среди всех совместимых сборок, которые удовлетворяют требованиям назначения и вашим предпочтениям.',
      balanced: 'Лучшее соотношение цены и производительности: максимум показателя «оценка² / цена» среди подходящих по бюджету сборок.',
      max: 'Максимальная расчётная производительность в пределах бюджета; остаток бюджета направлен на более качественный накопитель.',
    }[tier],
  );
  lines.push(
    `Назначение «${profile.label}»: вес в оценке — процессор ${pct(w.cpu)}, видеокарта ${pct(w.gpu)}, ОЗУ ${pct(w.ram)}, накопитель ${pct(w.storage)}.`,
  );
  lines.push(`Процессор ${parts.cpu.name}: ${p('cpu').cores} ядер / ${p('cpu').threads} потоков, до ${p('cpu').boostFrequency} ГГц.`);
  if (parts.gpu) {
    lines.push(`Видеокарта ${parts.gpu.name} (${p('gpu').memory} ГБ ${p('gpu').memoryType}) — ${w.gpu >= 0.3 ? 'ключевой компонент для вашей задачи' : 'дополнительный ресурс для графики'}.`);
  } else {
    lines.push('Дискретная видеокарта не нужна: для выбранного назначения достаточно встроенной графики процессора — бюджет направлен на другие компоненты.');
  }
  lines.push(`Плата ${parts.motherboard.name} (${p('motherboard').socket}, ${p('motherboard').chipset}) совместима с процессором и ${p('ram').memoryType}-памятью; ОЗУ ${p('ram').capacity} ГБ ${p('ram').frequency} МГц.`);
  lines.push(`Накопитель ${parts.storage.name}: ${p('storage').capacity} ГБ, ${p('storage').interface}.`);
  lines.push(`Блок питания ${p('psu').wattage} Вт при расчётной потребности с запасом ${requiredWattage(p('cpu'), p('gpu'))} Вт.`);
  lines.push(`Корпус ${parts.case.name} вмещает плату ${p('motherboard').formFactor}${parts.gpu ? ` и видеокарту ${p('gpu').length} мм` : ''}; охлаждение ${parts.cooler.name} рассчитано на ${p('cooler').tdp} Вт.`);
  lines.push(
    `Итоговая оценка ${perf.score} из 100 условных баллов (CPU ${perf.breakdown.cpu}, GPU ${perf.breakdown.gpu}, ОЗУ ${perf.breakdown.ram}, накопитель ${perf.breakdown.storage}); использовано ${Math.round((total / req.budget) * 1000) / 10}% бюджета.`,
  );
  return lines;
}

function formatBuild(tier, cand, req) {
  const profile = resolveProfile(req.purposes);
  const compat = checkCompatibility(cand.parts);
  const items = CATEGORY_ORDER.filter((slug) => cand.parts[slug]).map((slug) => ({
    category: { slug, label: CATEGORY_LABELS[slug] },
    component: cand.parts[slug],
    price: cand.parts[slug].price,
  }));
  const total = roundMoney(cand.total);
  return {
    tier,
    title: TIERS[tier].title,
    items,
    totalPrice: total,
    remainingBudget: roundMoney(req.budget - total),
    budgetUsagePercent: Math.round((total / req.budget) * 1000) / 10,
    performance: { score: cand.perf.score, breakdown: cand.perf.breakdown, weights: cand.perf.weights, valuePer100k: valuePer100k(cand.perf.score, total) },
    compatibility: { compatible: compat.compatible, checks: compat.checks },
    reasoning: buildReasoning(tier, cand, req, profile),
  };
}

/** POST /api/configurator/recommend */
export async function recommend(req) {
  const profile = resolveProfile(req.purposes);
  const pools = await loadCatalog();
  const emptyCats = CATEGORY_ORDER.filter((s) => s !== 'gpu' && pools[s].length === 0);
  if (emptyCats.length) {
    throw badRequest(`В каталоге нет комплектующих категорий: ${emptyCats.map((s) => CATEGORY_LABELS[s]).join(', ')}`, undefined, 'CATALOG_INCOMPLETE');
  }

  const { filtered, gpuRequired } = applyRequirements(pools, req);
  const { candidates: all, evaluated } = enumerateCandidates(filtered, gpuRequired, req.purposes, Infinity);

  if (all.length === 0) {
    throw badRequest(
      'В каталоге нет совместимой сборки, удовлетворяющей выбранным предпочтениям. Попробуйте изменить производителя, объём ОЗУ или накопителя.',
      { purposes: req.purposes, preferences: { cpuManufacturer: req.cpuManufacturer ?? null, gpuManufacturer: req.gpuManufacturer ?? null, ramCapacity: req.ramCapacity ?? null, storageCapacity: req.storageCapacity ?? null } },
      'NO_COMPATIBLE_BUILD',
    );
  }

  const affordable = all.filter((c) => c.total <= req.budget);
  if (affordable.length === 0) {
    const minCost = Math.min(...all.map((c) => c.total));
    const minimumBudget = Math.ceil(minCost / 1000) * 1000;
    throw badRequest(
      `Бюджета недостаточно: минимальная совместимая сборка для выбранных требований стоит около ${minimumBudget.toLocaleString('ru-RU')} ₸.`,
      { budget: req.budget, minimumBudget },
      'INSUFFICIENT_BUDGET',
    );
  }

  const chosen = {};
  const usedPairs = new Set(); // пара «процессор + видеокарта»: варианты должны заметно отличаться
  const usedKeys = new Set(); // запасной критерий — полный набор комплектующих
  const pairKey = (parts) => `${parts.cpu.id}-${parts.gpu?.id ?? 0}`;
  const take = (tier, sorted) => {
    const cand = sorted.find((c) => !usedPairs.has(pairKey(c.parts))) ?? sorted.find((c) => !usedKeys.has(keyOf(c.parts)));
    if (cand) {
      chosen[tier] = cand;
      usedPairs.add(pairKey(cand.parts));
      usedKeys.add(keyOf(cand.parts));
    }
  };

  // 1) Максимальная: лучший балл (после траты остатка на накопитель), при равенстве — дешевле
  const upgraded = affordable.map((c) => upgradeStorage(c, req.budget, req.purposes));
  take('max', [...upgraded].sort((a, b) => b.perf.rawScore - a.perf.rawScore || a.total - b.total));
  // 2) Экономичная: минимальная цена, при равенстве — выше балл
  take('economy', [...affordable].sort((a, b) => a.total - b.total || b.perf.rawScore - a.perf.rawScore));
  // 3) Сбалансированная: максимум «оценка² / цена»
  take('balanced', [...affordable].sort((a, b) => b.perf.rawScore ** 2 / b.total - a.perf.rawScore ** 2 / a.total));

  // Если пришлось выбирать «похожие» варианты, раскладываем итоговые сборки по ярлыкам заново:
  // самая дешёвая — экономичная, из оставшихся лучшая по баллу — максимальная, остальная — сбалансированная.
  const picked = [chosen.economy, chosen.balanced, chosen.max].filter(Boolean).sort((a, b) => a.total - b.total);
  const labelled = {};
  if (picked.length === 1) labelled.max = picked[0];
  else {
    labelled.economy = picked[0];
    const rest = picked.slice(1).sort((a, b) => b.perf.rawScore - a.perf.rawScore || b.total - a.total);
    labelled.max = rest[0];
    if (rest[1]) labelled.balanced = rest[1];
  }
  const builds = ['economy', 'balanced', 'max'].filter((t) => labelled[t]).map((t) => formatBuild(t, labelled[t], req));
  // Страховка: несовместимая сборка не должна попасть в ответ
  const safe = builds.filter((b) => b.compatibility.compatible);

  return {
    builds: safe,
    meta: {
      budget: req.budget,
      purpose: req.purposes[0],
      purposes: req.purposes,
      purposeLabel: profile.label,
      preferences: {
        cpuManufacturer: req.cpuManufacturer ?? null,
        gpuManufacturer: req.gpuManufacturer ?? null,
        ramCapacity: req.ramCapacity ?? null,
        storageCapacity: req.storageCapacity ?? null,
      },
      combinationsEvaluated: evaluated,
      candidatesWithinBudget: affordable.length,
      note: safe.length < 3 ? 'При заданных условиях найдено меньше трёх различных сборок.' : undefined,
      disclaimer: 'Баллы производительности условные и не равны FPS или результатам бенчмарков. Цены — снимок alfa.kz на 15.11.2026, не актуальный прайс.',
    },
  };
}

/** Анализ произвольного набора комплектующих (используется для сохранённых сборок и ручной проверки) */
export function analyzeParts(plainComponents, purpose) {
  const parts = {};
  const duplicates = [];
  for (const c of plainComponents) {
    const slug = c.category.slug;
    if (parts[slug]) duplicates.push(slug);
    parts[slug] = c;
  }
  const compat = checkCompatibility(parts);
  const totalPrice = roundMoney(plainComponents.reduce((s, c) => s + c.price, 0));
  let performance = null;
  if (parts.cpu && parts.ram && parts.storage) {
    const perf = scoreBuild(
      { cpu: parts.cpu.specifications, gpu: parts.gpu?.specifications, ram: parts.ram.specifications, storage: parts.storage.specifications },
      purpose ?? 'universal',
    );
    performance = { score: perf.score, breakdown: perf.breakdown, weights: perf.weights, valuePer100k: valuePer100k(perf.score, totalPrice) };
  }
  return { parts, duplicates, compatibility: compat, totalPrice, performance };
}

/** POST /api/configurator/check */
export async function checkSelection(componentIds, purpose = 'universal') {
  const ids = [...new Set(componentIds)];
  const rows = await prisma.component.findMany({ where: { id: { in: ids } }, include: { category: true } });
  if (rows.length !== ids.length) {
    const found = new Set(rows.map((r) => r.id));
    throw badRequest('Некоторые комплектующие не найдены', { missingIds: ids.filter((i) => !found.has(i)) });
  }
  const analysis = analyzeParts(rows.map(toPlain), purpose);
  const { parts: _parts, ...rest } = analysis;
  return rest;
}
