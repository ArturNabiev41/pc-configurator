// Каталог комплектующих с РЕАЛЬНЫМИ ценами магазинов Казахстана (alfa.kz), снимок от 15.11.2026.
// Исходные строки лежат в prisma/price-data/*.txt (формат «название | цена ₸»). Для каждой модели берётся
// минимальная цена. Цены — снимок на дату, а не живые цены магазина.
// Характеристики определены по названию модели (таблицы ниже). Длины видеокарт, габариты корпусов и кулеров —
// ориентировочные (магазин их не публикует). perfScore (CPU/GPU) — условный индекс 1–100, не результат бенчмарка.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const PRICE_SNAPSHOT_DATE = '2026-11-15';
export const PRICE_SOURCE = 'alfa.kz';

export const categories = [
  { name: 'Процессоры', slug: 'cpu', description: 'Центральные процессоры (CPU) AMD и Intel' },
  { name: 'Видеокарты', slug: 'gpu', description: 'Дискретные графические ускорители (GPU)' },
  { name: 'Материнские платы', slug: 'motherboard', description: 'Материнские платы для процессоров AMD и Intel' },
  { name: 'Оперативная память', slug: 'ram', description: 'Модули и комплекты DDR4 и DDR5' },
  { name: 'Накопители', slug: 'storage', description: 'SSD и HDD накопители' },
  { name: 'Блоки питания', slug: 'psu', description: 'Блоки питания ATX и SFX' },
  { name: 'Корпуса', slug: 'case', description: 'Компьютерные корпуса' },
  { name: 'Системы охлаждения', slug: 'cooler', description: 'Воздушные кулеры и системы жидкостного охлаждения' },
];

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'price-data');

/** Читает файл цен: [{raw, price}] с минимальной ценой по одинаковому названию. */
function readRows(file) {
  const best = new Map();
  for (const line of readFileSync(path.join(dir, file), 'utf8').split('\n')) {
    const i = line.lastIndexOf('|');
    if (i < 0) continue;
    const raw = line.slice(0, i).trim();
    const price = Number(line.slice(i + 1).trim());
    if (!raw || !Number.isFinite(price) || price <= 0) continue;
    if (!best.has(raw) || best.get(raw) > price) best.set(raw, price);
  }
  return [...best].map(([raw, price]) => ({ raw, price }));
}

/** Объединяет записи с одинаковым итоговым названием (минимальная цена). */
function dedupe(items) {
  const m = new Map();
  for (const it of items) {
    const old = m.get(it.name);
    if (!old || it.price < old.price) m.set(it.name, it);
  }
  return [...m.values()];
}

const AM4 = ['A520', 'B450', 'B550', 'X570'];
const AM5 = ['A620', 'B650', 'B650E', 'B840', 'B850', 'X670', 'X670E', 'X870', 'X870E'];
const LGA12 = ['H610', 'B660', 'H670', 'Z690', 'B760', 'Z790'];
const LGA1851 = ['H810', 'B860', 'Z890'];
const DDR45 = ['DDR4', 'DDR5'];

// ---------- Процессоры ----------
// ключ (regex по названию) → [socket, cores, threads, base, boost, tdp, memoryTypes, chipsets, igpu, perf, имя]
const CPU = [
  [/Ryzen 7 3800X/, ['AM4', 8, 16, 3.9, 4.5, 105, ['DDR4'], AM4, false, 50, 'AMD Ryzen 7 3800X']],
  [/Ryzen 5 2600 /, ['AM4', 6, 12, 3.4, 3.9, 65, ['DDR4'], ['B450', 'B550', 'X570'], false, 30, 'AMD Ryzen 5 2600']],
  [/Ryzen 5 7600X/, ['AM5', 6, 12, 4.7, 5.3, 105, ['DDR5'], AM5, true, 66, 'AMD Ryzen 5 7600X']],
  [/Ryzen 9 7950X\b/, ['AM5', 16, 32, 4.5, 5.7, 170, ['DDR5'], AM5, true, 92, 'AMD Ryzen 9 7950X']],
  [/Ryzen 7 7700X/, ['AM5', 8, 16, 4.5, 5.4, 105, ['DDR5'], AM5, true, 72, 'AMD Ryzen 7 7700X']],
  [/Ryzen 9 9950X3D/, ['AM5', 16, 32, 4.3, 5.7, 170, ['DDR5'], AM5, true, 100, 'AMD Ryzen 9 9950X3D']],
  [/Ryzen 7 9800X3D/, ['AM5', 8, 16, 4.7, 5.2, 120, ['DDR5'], AM5, true, 95, 'AMD Ryzen 7 9800X3D']],
  [/Ryzen 7 9850X3D/, ['AM5', 8, 16, 4.7, 5.6, 120, ['DDR5'], AM5, true, 97, 'AMD Ryzen 7 9850X3D']],
  [/Ryzen 7 7700 /, ['AM5', 8, 16, 3.8, 5.3, 65, ['DDR5'], AM5, true, 68, 'AMD Ryzen 7 7700']],
  [/Ryzen 9 9900X3D/, ['AM5', 12, 24, 4.4, 5.5, 120, ['DDR5'], AM5, true, 96, 'AMD Ryzen 9 9900X3D']],
  [/Ryzen 5 9600X/, ['AM5', 6, 12, 3.9, 5.4, 65, ['DDR5'], AM5, true, 72, 'AMD Ryzen 5 9600X']],
  [/Ryzen 5 7600 /, ['AM5', 6, 12, 3.8, 5.1, 65, ['DDR5'], AM5, true, 60, 'AMD Ryzen 5 7600']],
  [/Core Ultra 5 245K/, ['LGA1851', 14, 14, 4.2, 5.2, 159, ['DDR5'], LGA1851, true, 78, 'Intel Core Ultra 5 245K']],
  [/Core i5 12400F/, ['LGA1700', 6, 12, 2.5, 4.4, 117, DDR45, LGA12, false, 42, 'Intel Core i5-12400F']],
  [/Core i5 12400 /, ['LGA1700', 6, 12, 2.5, 4.4, 117, DDR45, LGA12, true, 43, 'Intel Core i5-12400']],
  [/Core i5 12600K/, ['LGA1700', 10, 16, 2.8, 4.9, 150, DDR45, LGA12, true, 55, 'Intel Core i5-12600K']],
  [/Pentium Gold G7400/, ['LGA1700', 2, 4, 3.7, 3.7, 46, DDR45, LGA12, true, 15, 'Intel Pentium Gold G7400']],
  [/Core i9 14900K/, ['LGA1700', 24, 32, 3.2, 6.0, 253, DDR45, LGA12, true, 94, 'Intel Core i9-14900K']],
  [/Core i9 14900 /, ['LGA1700', 24, 32, 2.0, 5.8, 219, DDR45, LGA12, true, 88, 'Intel Core i9-14900']],
  [/Core i7 12700F/, ['LGA1700', 12, 20, 2.1, 4.9, 180, DDR45, LGA12, false, 60, 'Intel Core i7-12700F']],
  [/Core i7 12700K/, ['LGA1700', 12, 20, 3.6, 5.0, 190, DDR45, LGA12, true, 63, 'Intel Core i7-12700K']],
  [/Core i7 12700 /, ['LGA1700', 12, 20, 2.1, 4.9, 180, DDR45, LGA12, true, 60, 'Intel Core i7-12700']],
  [/Core i9 12900 /, ['LGA1700', 16, 24, 2.4, 5.1, 202, DDR45, LGA12, true, 72, 'Intel Core i9-12900']],
];
// Процессоры под сокеты LGA1200/LGA1151 (i3-9100, i5-10400/11400, i7-11700, i9-10900/11900, G5400, G6405)
// в каталог не включены: платы под эти сокеты в наличии не собраны, подобрать с ними сборку нельзя.

function cpuItems() {
  const out = [];
  for (const { raw, price } of readRows('cpu.txt')) {
    const hit = CPU.find(([re]) => re.test(raw + ' '));
    if (!hit) continue;
    const [socket, cores, threads, baseFrequency, boostFrequency, tdp, memoryTypes, supportedChipsets, integratedGraphics, perfScore, base] = hit[1];
    const variant = /BOX/.test(raw) ? (/WOF/.test(raw) ? 'BOX без кулера' : 'BOX') : /Tray/i.test(raw) ? 'Tray' : 'OEM';
    out.push({
      slug: 'cpu',
      name: `${base} (${variant})`,
      manufacturer: base.startsWith('AMD') ? 'AMD' : 'Intel',
      price,
      specifications: { socket, cores, threads, baseFrequency, boostFrequency, tdp, memoryTypes, supportedChipsets, integratedGraphics, perfScore },
    });
  }
  return dedupe(out);
}

// ---------- Видеокарты ----------
// [regex, [memoryType, length, tdp, recommendedPsu, perf, имя]] — первый подходящий. Память берётся из названия (Mb).
const GPU = [
  [/RX 550 /, ['GDDR5', 170, 50, 300, 8, 'AMD Radeon RX 550']],
  [/RX 6500 XT|RX 6500 /, ['GDDR6', 230, 107, 400, 19, 'AMD Radeon RX 6500 XT']],
  [/RX 6800 XT/, ['GDDR6', 320, 300, 750, 62, 'AMD Radeon RX 6800 XT']],
  [/RX 9060 XT/, ['GDDR6', 270, 160, 550, 50, 'AMD Radeon RX 9060 XT']],
  [/GT ?710/, ['DDR3', 150, 19, 300, 2, 'NVIDIA GeForce GT 710']],
  [/GT ?730/, ['DDR3', 150, 25, 300, 3, 'NVIDIA GeForce GT 730']],
  [/GT 1030/, ['GDDR5', 170, 30, 300, 7, 'NVIDIA GeForce GT 1030']],
  [/RTX 3050/, ['GDDR6', 200, 70, 300, 20, 'NVIDIA GeForce RTX 3050']],
  [/RTX 3060/, ['GDDR6', 245, 170, 550, 33, 'NVIDIA GeForce RTX 3060']],
  [/RTX 2060 SUPER/, ['GDDR6', 240, 175, 550, 35, 'NVIDIA GeForce RTX 2060 SUPER']],
  [/RTX 3090 Ti/, ['GDDR6X', 330, 450, 850, 85, 'NVIDIA GeForce RTX 3090 Ti']],
  [/RTX 3090/, ['GDDR6X', 318, 350, 750, 80, 'NVIDIA GeForce RTX 3090']],
  [/RTX 5050/, ['GDDR6', 230, 130, 550, 32, 'NVIDIA GeForce RTX 5050']],
  [/RTX 5060 Ti/, ['GDDR7', 300, 180, 600, 52, 'NVIDIA GeForce RTX 5060 Ti']],
  [/RTX 5060/, ['GDDR7', 245, 145, 550, 44, 'NVIDIA GeForce RTX 5060']],
  [/RTX 5070 Ti/, ['GDDR7', 305, 300, 750, 80, 'NVIDIA GeForce RTX 5070 Ti']],
  [/RTX 5070/, ['GDDR7', 330, 250, 650, 62, 'NVIDIA GeForce RTX 5070']],
  [/RTX 5080 AERO/, ['GDDR7', 270, 360, 850, 90, 'NVIDIA GeForce RTX 5080']],
  [/RTX 5080/, ['GDDR7', 340, 360, 850, 90, 'NVIDIA GeForce RTX 5080']],
];

function gpuItems() {
  const out = [];
  for (const { raw, price } of readRows('gpu.txt')) {
    const hit = GPU.find(([re]) => re.test(raw));
    const mem = raw.match(/(\d+) Mb/);
    if (!hit || !mem) continue;
    const memory = Math.round(Number(mem[1]) / 1024);
    const [memoryType, length, tdp, recommendedPsu, perfScore, base] = hit[1];
    // Вариант с 8 ГБ у 5060 Ti и 9060 XT чуть слабее 16-гигабайтного
    const perf = memory <= 8 && /5060 Ti|9060 XT/.test(base) ? perfScore - 3 : perfScore;
    const brand = raw.match(/^(ASUS|MSI|GIGABYTE|Palit|Sapphire|PNY|Inno3D|AFOX|MaxSun|OCPC)/i)?.[1] ?? 'AMD';
    const model = raw.replace(/^(ASUS|MSI|GIGABYTE|Palit|Sapphire|PNY|Inno3D|AFOX|MaxSun|OCPC)\s+(NVIDIA\s+|AMD\s+)?/i, '').replace(/\s+\d+ Mb$/, '').replace(/,$/, '').trim();
    const clean = model.replace(/\s*\([^)]*\)/g, '').replace(/\bAMD\s+/gi, '').replace(/\s+/g, ' ').trim();
    const hasMem = new RegExp(`\\b${memory}G(B)?\\b`, 'i').test(clean);
    out.push({
      slug: 'gpu',
      name: `${brand} ${clean}${hasMem ? '' : ` ${memory}GB`}`,
      // manufacturer — производитель графического чипа (используется фильтром NVIDIA/AMD), brand — марка видеокарты
      manufacturer: /GeForce|NVIDIA/i.test(base) ? 'NVIDIA' : 'AMD',
      brand,
      price,
      specifications: { memory, memoryType, length, tdp, recommendedPsu, perfScore: Math.max(1, perf) },
    });
  }
  return dedupe(out);
}

// ---------- Материнские платы ----------
// [regex, [socket, chipset, memoryType, formFactor, maxMemory, ramSlots, m2Slots, sataPorts]]
const MB = [
  [/H610M-G DDR4|H610M K DDR4|H610M-E DDR4/, ['LGA1700', 'H610', 'DDR4', 'Micro-ATX', 64, 2, 1, 4]],
  [/B850M FORCE/, ['AM5', 'B850', 'DDR5', 'Micro-ATX', 192, 4, 2, 4]],
  [/B860M D3HP/, ['LGA1851', 'B860', 'DDR5', 'Micro-ATX', 192, 4, 2, 4]],
  [/B760M-PLUS WIFI II|B760M-BTF/, ['LGA1700', 'B760', 'DDR5', 'Micro-ATX', 192, 4, 3, 4]],
  [/Z890-P WIFI/, ['LGA1851', 'Z890', 'DDR5', 'ATX', 192, 4, 4, 4]],
  [/Z890 ACE/, ['LGA1851', 'Z890', 'DDR5', 'E-ATX', 192, 4, 5, 6]],
  [/Z890-PRO WIFI|Z890-Plus|Z890-F/i, ['LGA1851', 'Z890', 'DDR5', 'ATX', 192, 4, 4, 4]],
  [/X870 AORUS INFINITY/, ['AM5', 'X870', 'DDR5', 'ATX', 192, 4, 4, 4]],
  [/B760M GAMING X WIFI6E GEN5|B760M D3HP WIFI6/, ['LGA1700', 'B760', 'DDR5', 'Micro-ATX', 192, 4, 2, 4]],
  [/Z890 TAICHI LITE|Z890 AORUS PRO ICE/, ['LGA1851', 'Z890', 'DDR5', 'ATX', 192, 4, 4, 4]],
  [/H810M GAMING WIFI6/, ['LGA1851', 'H810', 'DDR5', 'Micro-ATX', 96, 2, 1, 4]],
  [/B550-PLUS WIFI II/, ['AM4', 'B550', 'DDR4', 'ATX', 128, 4, 2, 6]],
  [/B760 PRO RS\/D4/, ['LGA1700', 'B760', 'DDR4', 'ATX', 128, 4, 2, 4]],
  [/B760M PRO RS\/D4/, ['LGA1700', 'B760', 'DDR4', 'Micro-ATX', 128, 4, 2, 4]],
  [/Z790 D\b/, ['LGA1700', 'Z790', 'DDR5', 'ATX', 192, 4, 3, 6]],
  [/MS-B450M GAMING WIFI/, ['AM4', 'B450', 'DDR4', 'Micro-ATX', 64, 2, 1, 4]],
  [/H610M 666 WIFI6 D5/, ['LGA1700', 'H610', 'DDR5', 'Micro-ATX', 96, 2, 1, 4]],
  [/B650 AORUS PRO AX/, ['AM5', 'B650', 'DDR5', 'ATX', 192, 4, 3, 4]],
];

function mbItems() {
  const out = [];
  for (const { raw, price } of readRows('mb.txt')) {
    const hit = MB.find(([re]) => re.test(raw));
    if (!hit) continue;
    const [socket, chipset, memoryType, formFactor, maxMemory, ramSlots, m2Slots, sataPorts] = hit[1];
    const manufacturer = raw.match(/^(MSI|GIGABYTE|ASUS|ASRock|MAXSUN)/i)?.[1] ?? 'ASUS';
    const brand = { gigabyte: 'Gigabyte', maxsun: 'MAXSUN', asrock: 'ASRock' }[manufacturer.toLowerCase()] ?? manufacturer;
    const model = raw.replace(/^(MSI|GIGABYTE|ASUS|ASRock|MAXSUN)\s+/i, '').replace(/\s*\(rev\.[^)]*\)/, '');
    out.push({
      slug: 'motherboard', name: `${brand} ${model}`, manufacturer: brand, price,
      specifications: { socket, chipset, memoryType, formFactor, maxMemory, ramSlots, m2Slots, sataPorts },
    });
  }
  return dedupe(out);
}

// ---------- Оперативная память ----------
// Серверные (ECC/Registered), DDR3 и позиции с противоречивым объёмом в названии исключены.
const RAM_SKIP = /KSM29RS8|KF436C18BB2AK2|GP416GB2666|KF436C17BBK2|R538G1601|Acer|EL\.16G2V/;

function ramItems() {
  const out = [];
  for (const { raw, price } of readRows('ram.txt')) {
    if (RAM_SKIP.test(raw)) continue;
    const m = raw.match(/^(.*?),\s*(\d+)Gb (DDR[45]) (\d+) MHz$/) ?? raw.match(/^(.*?),?\s+(\d+)Gb (DDR[45]) (\d+) MHz$/);
    if (!m) continue;
    const [, title, cap, memoryType, freq] = m;
    const manufacturer = title.split(' ')[0] === 'Team' ? 'Team Group' : title.split(' ')[0];
    out.push({
      slug: 'ram', name: `${title.replace(/,$/, '')} ${cap}GB ${memoryType}-${freq}`, manufacturer, price,
      specifications: { memoryType, capacity: Number(cap), frequency: Number(freq), modules: 1 },
    });
  }
  return dedupe(out);
}

// ---------- Накопители ----------
// [regex, [interface, readSpeed]] для SSD; HDD — всегда SATA III
const SSD = [
  [/KC3000/, ['NVMe M.2', 7000]], [/NM620/, ['NVMe M.2', 3500]], [/P300 \(P300P256GM28\)/, ['NVMe M.2', 1700]],
  [/SPATIUM M470/, ['NVMe M.2', 5000]], [/SN580/, ['NVMe M.2', 4150]], [/TS1TMTE310S/, ['NVMe M.2', 3500]],
  [/MTE250H/, ['NVMe M.2', 3200]], [/MP33/, ['NVMe M.2', 1800]], [/Gammix S70/, ['NVMe M.2', 7400]],
  [/NS100|P210/, ['SATA III', 550]], [/BX500/, ['SATA III', 540]], [/A400/, ['SATA III', 500]],
  [/SA500/, ['SATA III', 530]], [/870 EVO/, ['SATA III', 560]], [/MS30/, ['SATA III', 550]],
];

function storageItems() {
  const out = [];
  for (const { raw, price } of readRows('storage.txt')) {
    const m = raw.match(/^(SSD|HDD)-диск (.*?) (\d+) (Гб|Тб)$/);
    if (!m) continue;
    const [, type, title, n, unit] = m;
    const capacity = Number(n) * (unit === 'Тб' ? 1000 : 1);
    const manufacturer = title.startsWith('Western Digital') ? 'Western Digital' : title.startsWith('Team Group') ? 'Team Group' : title.split(' ')[0];
    const label = capacity >= 1000 ? `${capacity / 1000}TB` : `${capacity}GB`;
    let spec;
    if (type === 'HDD') spec = { storageType: 'HDD', capacity, interface: 'SATA III', readSpeed: /Barracuda|Purple/.test(title) ? 150 : 190 };
    else {
      const hit = SSD.find(([re]) => re.test(raw));
      if (!hit) continue;
      spec = { storageType: 'SSD', capacity, interface: hit[1][0], readSpeed: hit[1][1] };
    }
    const shown = title.replace(/\s*\([^)]*\)/, '').replace(/^Transcend$/, 'Transcend MTE310S');
    out.push({ slug: 'storage', name: `${shown} ${label}${type === 'HDD' ? ' HDD' : ''}`, manufacturer, price, specifications: spec });
  }
  return dedupe(out);
}

// ---------- Блоки питания ----------
// сертификат и модульность — по названию серии; где не уверены, указано «Не указан»
const PSU_INFO = [
  [/MAG A1000GL/, ['80+ Gold', true]], [/PN1000M/, ['80+ Gold', true]], [/VIC-850GM|Advan-850GM/, ['80+ Gold', true]],
  [/TUF Gaming 750G|Prime AP-750G/, ['80+ Gold', false]], [/Iota P1000|Iota P1200/, ['80+ Gold', true]],
  [/Delta P650S|ZM750-GV3|VIC-650BD|VTE500|VP-800/, ['80+ Bronze', false]], [/GES 850|GX 800G/, ['80+ Gold', false]],
  [/Toughpower Grand/, ['80+ Gold', true]], [/A550BNL|650 BQ/, ['80+ Bronze', false]],
];

function psuItems() {
  const out = [];
  for (const { raw, price } of readRows('psu.txt')) {
    const w = raw.match(/(\d{3,4})W\s*$/);
    if (!w) continue;
    const [brandRaw, ...rest] = raw.split(', ');
    const manufacturer = brandRaw.replace(/ Group$/, '');
    const info = PSU_INFO.find(([re]) => re.test(raw))?.[1] ?? ['Не указан', false];
    const model = rest.join(' ').replace(/\s*\([^)]*\)/g, '').replace(/,\s*\d{3,4}W$/, '').replace(/\s*\d{3,4}W$/, '').replace(/,\s*$/, '').trim();
    const wattage = Number(w[1]);
    out.push({
      slug: 'psu', name: `${manufacturer} ${model} ${wattage}W`.replace(/\s+/g, ' '), manufacturer, price,
      specifications: { wattage, formFactor: 'ATX', certification: info[0], modular: info[1] },
    });
  }
  return dedupe(out);
}

// ---------- Корпуса ----------
// Размеры в магазине не указаны — задаются по классу корпуса и цене (ориентировочно, с запасом в безопасную сторону).
const ATX_FORMS = ['ATX', 'Micro-ATX', 'Mini-ITX'];
const MATX_FORMS = ['Micro-ATX', 'Mini-ITX'];

function caseItems() {
  const out = [];
  for (const { raw, price } of readRows('case.txt')) {
    const m = raw.match(/^(.*?)(?:, | )(?:White |Black |Racing Green |Turquoise )?(Mini-Tower|Midi-Tower|Middle-Tower|Micro-Tower|Slim-Desktop), (ATX|mATX|MicroATX|Mini-ITX|EATX)$/);
    let title;
    let tower;
    let board;
    if (m) {
      [, title, tower, board] = m;
    } else {
      const m2 = raw.match(/^(.*?),? (?:White |Black )?(Mini-Tower|Midi-Tower|Middle-Tower), (ATX|mATX|MicroATX|Mini-ITX)$/);
      if (!m2) continue;
      [, title, tower, board] = m2;
    }
    title = title.replace(/\s*\([^)]*\)/g, '').replace(/,\s*$/, '').replace(/\s+(White|Black)$/i, '').trim();
    const itx = board === 'Mini-ITX';
    const matx = board === 'mATX' || board === 'MicroATX';
    const boards = itx ? ['Mini-ITX'] : matx ? MATX_FORMS : ATX_FORMS;
    let maxGpuLength = itx ? 300 : matx ? 300 : price < 30000 ? 320 : 350;
    let maxCoolerHeight = itx ? 140 : matx ? 150 : price < 30000 ? 158 : 165;
    const maxRadiatorSize = itx || matx ? 0 : price < 30000 ? 0 : price < 60000 ? 240 : 360;
    const manufacturer = title.split(' ')[0];
    out.push({
      slug: 'case', name: title, manufacturer, price,
      specifications: {
        formFactor: itx ? 'Mini-ITX' : matx ? 'Mini Tower' : 'Mid Tower', supportedMotherboardFormats: boards,
        maxGpuLength, maxCoolerHeight, maxRadiatorSize, supportedPsuFormFactors: ['ATX'],
      },
    });
  }
  return dedupe(out);
}

// ---------- Охлаждение ----------
// [regex, [type, tdp, height, radiator, имя]]
const COOLER = [
  [/Water 3\.0 Riing RGB 280/, ['AIO', 300, 0, 280, 'Thermaltake Water 3.0 Riing RGB 280']],
  [/FX240 PRO/, ['AIO', 250, 0, 240, 'ID-Cooling FX240 PRO WHITE']],
  [/RZ620/, ['Air', 260, 160, 0, 'PCCooler RZ620 WH']],
  [/Mystique 240/, ['AIO', 260, 0, 240, 'DeepCool Mystique 240 WH ARGB']],
  [/CoreLiquid A13 360/, ['AIO', 320, 0, 360, 'MSI MAG CoreLiquid A13 360 WHITE']],
  [/ROG Strix LC 360/, ['AIO', 350, 0, 360, 'ASUS ROG Strix LC 360 RGB']],
  [/RZ400 V2/, ['Air', 180, 150, 0, 'PCCooler RZ400 V2 BK']],
  [/Maelstrom ?120/, ['AIO', 150, 0, 120, 'DeepCool Maelstrom 120']],
  [/AG400/, ['Air', 220, 150, 0, 'DeepCool AG400 WH ARGB V2']],
  [/SE-224-XTS MINI/, ['Air', 180, 150, 0, 'ID-Cooling SE-224-XTS MINI BLACK']],
  [/Frozen Magic 360/, ['AIO', 300, 0, 360, 'Thermalright Frozen Magic 360 White ARGB V2']],
  [/HyperFlow ARGB 360/, ['AIO', 300, 0, 360, 'Montech HyperFlow ARGB 360']],
  [/AK400 DIGITAL/, ['Air', 220, 155, 0, 'DeepCool AK400 DIGITAL WH']],
  [/Frozen Warframe PRO 360/, ['AIO', 300, 0, 360, 'Thermalright Frozen Warframe PRO 360 White ARGB']],
  [/AORUS WATERFORCE 240/, ['AIO', 260, 0, 240, 'Gigabyte AORUS WATERFORCE 240']],
  [/ROG Strix LC 120/, ['AIO', 150, 0, 120, 'ASUS ROG Strix LC 120']],
];
const SOCKETS = ['AM4', 'AM5', 'LGA1700', 'LGA1851'];

function coolerItems() {
  const out = [];
  for (const { raw, price } of readRows('cooler.txt')) {
    const hit = COOLER.find(([re]) => re.test(raw));
    if (!hit) continue;
    const [type, tdp, height, radiatorSize, name] = hit[1];
    out.push({
      slug: 'cooler', name, manufacturer: name.split(' ')[0], price,
      specifications: { type, supportedSockets: SOCKETS, tdp, height, radiatorSize },
    });
  }
  return dedupe(out);
}

const rangeDesc = {
  cpu: (s) => `${s.cores}-ядерный (${s.threads} потоков) процессор для сокета ${s.socket}, частота до ${s.boostFrequency} ГГц, TDP ${s.tdp} Вт.${s.integratedGraphics ? ' Есть встроенная графика.' : ' Встроенной графики нет — нужна видеокарта.'}`,
  gpu: (s) => `Видеокарта с ${s.memory} ГБ памяти ${s.memoryType}, ориентировочная длина ${s.length} мм, энергопотребление ${s.tdp} Вт.`,
  motherboard: (s) => `Материнская плата ${s.formFactor} на чипсете ${s.chipset} (${s.socket}), память ${s.memoryType}, до ${s.maxMemory} ГБ, слотов ОЗУ: ${s.ramSlots}.`,
  ram: (s) => `Модуль оперативной памяти ${s.capacity} ГБ ${s.memoryType}, ${s.frequency} МГц.`,
  storage: (s) => `${s.storageType}-накопитель на ${s.capacity} ГБ, интерфейс ${s.interface}, чтение до ${s.readSpeed} МБ/с.`,
  psu: (s) => `Блок питания ${s.wattage} Вт, формат ${s.formFactor}, сертификат ${s.certification}${s.modular ? ', модульные кабели' : ''}.`,
  case: (s) => `Корпус ${s.formFactor}: платы ${s.supportedMotherboardFormats.join(', ')}, видеокарты до ${s.maxGpuLength} мм, кулеры до ${s.maxCoolerHeight} мм (размеры ориентировочные).`,
  cooler: (s) => (s.type === 'AIO' ? `Жидкостное охлаждение с радиатором ${s.radiatorSize} мм, до ${s.tdp} Вт.` : `Воздушный кулер высотой ${s.height} мм, рассеивание до ${s.tdp} Вт.`),
};

const withMeta = ({ brand, ...c }) => ({
  ...c,
  price: Math.round(c.price),
  description: `${rangeDesc[c.slug](c.specifications)} Цена: ${PRICE_SOURCE}, ${PRICE_SNAPSHOT_DATE.split('-').reverse().join('.')}.`,
  imageUrl: `/assets/img/products/${c.slug}-${slugify(brand ?? c.manufacturer)}.svg`,
});

export function slugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'brand';
}

export const rawComponents = [
  ...cpuItems(), ...gpuItems(), ...mbItems(), ...ramItems(), ...storageItems(), ...psuItems(), ...caseItems(), ...coolerItems(),
];
export const components = rawComponents.map(withMeta);
