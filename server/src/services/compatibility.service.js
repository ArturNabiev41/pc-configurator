import { CATEGORY_LABELS } from '../utils/constants.js';
import { REQUIRED_CATEGORY_SLUGS } from '../validators/specifications.js';

/**
 * Проверка совместимости комплектующих (серверная бизнес-логика).
 * Каждое правило возвращает null (совместимо) или строку с причиной несовместимости.
 * Если для проверки не хватает данных в характеристиках, правило считается НЕ пройденным
 * («недостаточно данных»): необоснованных предположений не делаем.
 */

export const SYSTEM_BASE_POWER = 100; // Вт на материнскую плату, диски, вентиляторы
export const PSU_HEADROOM = 1.3; // запас мощности 30 %

const missing = (obj, ...keys) => keys.filter((k) => obj?.[k] === undefined || obj?.[k] === null);
const noData = (name, keys) => `Недостаточно данных для проверки (${name}: нет ${keys.join(', ')})`;

/** Минимальная мощность БП с запасом, округлённая вверх до 50 Вт */
export function requiredWattage(cpu, gpu) {
  const load = (cpu?.tdp ?? 0) + (gpu?.tdp ?? 0) + SYSTEM_BASE_POWER;
  return Math.ceil((load * PSU_HEADROOM) / 50) * 50;
}

// ---- Парные проверки: принимают specifications компонентов ----
export const checks = {
  cpuSocket(cpu, mb) {
    const m = [...missing(cpu, 'socket'), ...missing(mb, 'socket')];
    if (m.length) return noData('socket', m);
    return cpu.socket === mb.socket ? null : `Сокет процессора (${cpu.socket}) не совпадает с сокетом платы (${mb.socket})`;
  },
  cpuChipset(cpu, mb) {
    const m = [...missing(cpu, 'supportedChipsets'), ...missing(mb, 'chipset')];
    if (m.length) return noData('чипсет', m);
    return cpu.supportedChipsets.includes(mb.chipset) ? null : `Процессор не поддерживает чипсет ${mb.chipset}`;
  },
  ramType(ram, mb, cpu) {
    const m = [...missing(ram, 'memoryType'), ...missing(mb, 'memoryType')];
    if (m.length) return noData('тип памяти', m);
    if (ram.memoryType !== mb.memoryType) return `Память ${ram.memoryType} не подходит к плате с ${mb.memoryType}`;
    if (cpu?.memoryTypes && !cpu.memoryTypes.includes(ram.memoryType)) return `Процессор не поддерживает ${ram.memoryType}`;
    return null;
  },
  ramCapacity(ram, mb) {
    const m = [...missing(ram, 'capacity'), ...missing(mb, 'maxMemory')];
    if (m.length) return noData('объём ОЗУ', m);
    return ram.capacity <= mb.maxMemory ? null : `Объём ${ram.capacity} ГБ превышает максимум платы (${mb.maxMemory} ГБ)`;
  },
  ramSlots(ram, mb) {
    const m = [...missing(ram, 'modules'), ...missing(mb, 'ramSlots')];
    if (m.length) return noData('слоты ОЗУ', m);
    return ram.modules <= mb.ramSlots ? null : `В комплекте ${ram.modules} планок, а слотов на плате ${mb.ramSlots}`;
  },
  caseMotherboard(cs, mb) {
    const m = [...missing(cs, 'supportedMotherboardFormats'), ...missing(mb, 'formFactor')];
    if (m.length) return noData('форм-фактор платы', m);
    return cs.supportedMotherboardFormats.includes(mb.formFactor) ? null : `Корпус не поддерживает плату формата ${mb.formFactor}`;
  },
  gpuLength(gpu, cs) {
    const m = [...missing(gpu, 'length'), ...missing(cs, 'maxGpuLength')];
    if (m.length) return noData('длина видеокарты', m);
    return gpu.length <= cs.maxGpuLength ? null : `Видеокарта (${gpu.length} мм) длиннее допустимого (${cs.maxGpuLength} мм)`;
  },
  psuPower(psu, cpu, gpu) {
    const m = [...missing(psu, 'wattage'), ...missing(cpu, 'tdp'), ...(gpu ? missing(gpu, 'tdp') : [])];
    if (m.length) return noData('мощность', m);
    const need = requiredWattage(cpu, gpu);
    if (psu.wattage < need) return `Мощность БП ${psu.wattage} Вт меньше требуемой с запасом ${need} Вт`;
    if (gpu?.recommendedPsu && psu.wattage < gpu.recommendedPsu) return `Видеокарта рекомендует БП от ${gpu.recommendedPsu} Вт`;
    return null;
  },
  psuForm(psu, cs) {
    const m = [...missing(psu, 'formFactor'), ...missing(cs, 'supportedPsuFormFactors')];
    if (m.length) return noData('форм-фактор БП', m);
    return cs.supportedPsuFormFactors.includes(psu.formFactor) ? null : `Корпус не поддерживает БП формата ${psu.formFactor}`;
  },
  storageInterface(st, mb) {
    const m = [...missing(st, 'interface'), ...missing(mb, 'm2Slots', 'sataPorts')];
    if (m.length) return noData('интерфейс накопителя', m);
    if (st.interface === 'NVMe M.2') return mb.m2Slots >= 1 ? null : 'На плате нет слота M.2 для NVMe-накопителя';
    if (st.interface === 'SATA III') return mb.sataPorts >= 1 ? null : 'На плате нет портов SATA';
    return `Неизвестный интерфейс накопителя: ${st.interface}`;
  },
  coolerSocket(cooler, cpu) {
    const m = [...missing(cooler, 'supportedSockets'), ...missing(cpu, 'socket')];
    if (m.length) return noData('сокет кулера', m);
    return cooler.supportedSockets.includes(cpu.socket) ? null : `Кулер не поддерживает сокет ${cpu.socket}`;
  },
  coolerTdp(cooler, cpu) {
    const m = [...missing(cooler, 'tdp'), ...missing(cpu, 'tdp')];
    if (m.length) return noData('TDP кулера', m);
    return cooler.tdp >= cpu.tdp ? null : `Охлаждение рассчитано на ${cooler.tdp} Вт, процессору нужно ${cpu.tdp} Вт`;
  },
  coolerFit(cooler, cs) {
    if (cooler?.type === 'AIO') {
      const m = [...missing(cooler, 'radiatorSize'), ...missing(cs, 'maxRadiatorSize')];
      if (m.length) return noData('радиатор СЖО', m);
      return cooler.radiatorSize <= cs.maxRadiatorSize ? null : `Радиатор ${cooler.radiatorSize} мм не помещается (максимум ${cs.maxRadiatorSize} мм)`;
    }
    const m = [...missing(cooler, 'height'), ...missing(cs, 'maxCoolerHeight')];
    if (m.length) return noData('высота кулера', m);
    return cooler.height <= cs.maxCoolerHeight ? null : `Кулер (${cooler.height} мм) выше допустимого (${cs.maxCoolerHeight} мм)`;
  },
  graphics(cpu, gpu) {
    if (gpu) return null;
    if (cpu?.integratedGraphics === undefined) return noData('встроенная графика', ['integratedGraphics']);
    return cpu.integratedGraphics ? null : 'Нет видеокарты, а у процессора нет встроенной графики';
  },
};

const s = (part) => part?.specifications;

// Правила: id, название, нужные категории, функция проверки по частям сборки
const RULES = [
  { id: 'cpu-socket', label: 'Сокет процессора и материнской платы', needs: ['cpu', 'motherboard'], run: (p) => checks.cpuSocket(s(p.cpu), s(p.motherboard)) },
  { id: 'cpu-chipset', label: 'Поддержка чипсета процессором', needs: ['cpu', 'motherboard'], run: (p) => checks.cpuChipset(s(p.cpu), s(p.motherboard)) },
  { id: 'ram-type', label: 'Тип памяти (DDR4/DDR5)', needs: ['ram', 'motherboard'], run: (p) => checks.ramType(s(p.ram), s(p.motherboard), s(p.cpu)) },
  { id: 'ram-capacity', label: 'Максимальный объём ОЗУ', needs: ['ram', 'motherboard'], run: (p) => checks.ramCapacity(s(p.ram), s(p.motherboard)) },
  { id: 'ram-slots', label: 'Количество слотов ОЗУ', needs: ['ram', 'motherboard'], run: (p) => checks.ramSlots(s(p.ram), s(p.motherboard)) },
  { id: 'case-motherboard', label: 'Форм-фактор платы и корпуса', needs: ['case', 'motherboard'], run: (p) => checks.caseMotherboard(s(p.case), s(p.motherboard)) },
  { id: 'gpu-length', label: 'Длина видеокарты и корпус', needs: ['gpu', 'case'], run: (p) => checks.gpuLength(s(p.gpu), s(p.case)) },
  { id: 'psu-power', label: 'Мощность блока питания с запасом 30 %', needs: ['psu', 'cpu'], run: (p) => checks.psuPower(s(p.psu), s(p.cpu), s(p.gpu)) },
  { id: 'psu-form', label: 'Форм-фактор блока питания', needs: ['psu', 'case'], run: (p) => checks.psuForm(s(p.psu), s(p.case)) },
  { id: 'storage-interface', label: 'Интерфейс накопителя', needs: ['storage', 'motherboard'], run: (p) => checks.storageInterface(s(p.storage), s(p.motherboard)) },
  { id: 'cooler-socket', label: 'Сокет системы охлаждения', needs: ['cooler', 'cpu'], run: (p) => checks.coolerSocket(s(p.cooler), s(p.cpu)) },
  { id: 'cooler-tdp', label: 'Теплоотвод охлаждения (TDP)', needs: ['cooler', 'cpu'], run: (p) => checks.coolerTdp(s(p.cooler), s(p.cpu)) },
  { id: 'cooler-fit', label: 'Размещение охлаждения в корпусе', needs: ['cooler', 'case'], run: (p) => checks.coolerFit(s(p.cooler), s(p.case)) },
];

/**
 * @param parts объект { cpu, gpu?, motherboard, ram, storage, psu, case, cooler }, где каждое значение —
 *              компонент { id, name, specifications, ... }
 * @returns {compatible, complete, missing[], checks[], errors[]}
 */
export function checkCompatibility(parts) {
  const missingSlugs = REQUIRED_CATEGORY_SLUGS.filter((slug) => !parts[slug]);
  const complete = missingSlugs.length === 0;
  const results = [];

  for (const rule of RULES) {
    if (!rule.needs.every((n) => parts[n])) continue;
    const error = rule.run(parts);
    results.push({ id: rule.id, label: rule.label, ok: error === null, detail: error ?? 'Совместимо' });
  }

  // Правило графики имеет смысл только для законченной сборки
  if (complete) {
    const error = checks.graphics(s(parts.cpu), s(parts.gpu));
    results.push({
      id: 'graphics',
      label: 'Вывод изображения (видеокарта или встроенная графика)',
      ok: error === null,
      detail: error ?? (parts.gpu ? 'Дискретная видеокарта установлена' : 'Используется встроенная графика процессора'),
    });
  }

  const errors = results.filter((r) => !r.ok).map((r) => `${r.label}: ${r.detail}`);
  return {
    compatible: errors.length === 0,
    complete,
    missing: missingSlugs.map((slug) => ({ slug, label: CATEGORY_LABELS[slug] })),
    checks: results,
    errors,
  };
}
