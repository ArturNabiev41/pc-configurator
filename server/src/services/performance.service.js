/**
 * Оценка производительности — УСЛОВНЫЕ БАЛЛЫ (0–100), а не FPS и не результаты бенчмарков.
 * Подробная формула: docs/performance-formula.md
 */

// Веса компонентов для каждого назначения (сумма = 1)
export const PURPOSE_PROFILES = {
  gaming: {
    label: 'Игры',
    weights: { gpu: 0.5, cpu: 0.3, ram: 0.1, storage: 0.1 },
    min: { dedicatedGpu: true, minGpuScore: 15, minCores: 4, minRam: 16 },
  },
  programming: {
    label: 'Программирование',
    weights: { cpu: 0.45, ram: 0.3, storage: 0.2, gpu: 0.05 },
    min: { dedicatedGpu: false, minGpuScore: 0, minCores: 6, minRam: 16 },
  },
  video_editing: {
    label: 'Видеомонтаж',
    weights: { cpu: 0.35, gpu: 0.3, ram: 0.2, storage: 0.15 },
    min: { dedicatedGpu: true, minGpuScore: 20, minCores: 6, minRam: 16 },
  },
  design: {
    label: 'Графический дизайн',
    weights: { gpu: 0.35, cpu: 0.3, ram: 0.2, storage: 0.15 },
    min: { dedicatedGpu: true, minGpuScore: 15, minCores: 6, minRam: 16 },
  },
  office: {
    label: 'Работа и офис',
    weights: { cpu: 0.45, ram: 0.3, storage: 0.2, gpu: 0.05 },
    min: { dedicatedGpu: false, minGpuScore: 0, minCores: 4, minRam: 8 },
  },
  universal: {
    label: 'Универсальное использование',
    weights: { cpu: 0.35, gpu: 0.3, ram: 0.2, storage: 0.15 },
    min: { dedicatedGpu: true, minGpuScore: 15, minCores: 6, minRam: 16 },
  },
};

const IGPU_SCORE = 8; // условный балл встроенной графики
const clamp = (v, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));

export function cpuScore(cpu) {
  return clamp(cpu?.perfScore ?? 0);
}

export function gpuScore(gpu, cpu) {
  if (gpu) return clamp(gpu.perfScore ?? 0);
  return cpu?.integratedGraphics ? IGPU_SCORE : 0;
}

// Объём: 8 ГБ → 40, 16 → 60, 32 → 80, 64 → 100; скорость даёт до 20 % итога
export function ramScore(ram) {
  if (!ram) return 0;
  const capacityScore = clamp(40 + 20 * Math.log2(ram.capacity / 8));
  const targetFreq = ram.memoryType === 'DDR5' ? 6400 : 3600;
  const speedScore = clamp((ram.frequency / targetFreq) * 100);
  return 0.8 * capacityScore + 0.2 * speedScore;
}

// Тип накопителя (NVMe 90 / SATA SSD 60 / HDD 25) 80 % + объём (2 ТБ = 100) 20 %
export function storageScore(st) {
  if (!st) return 0;
  let base = 25;
  if (st.storageType === 'SSD') base = st.interface === 'NVMe M.2' ? 90 : 60;
  return 0.8 * base + 0.2 * clamp(st.capacity / 20);
}

/**
 * @param specs { cpu, gpu?, ram, storage } — объекты specifications
 * @returns { score, breakdown, weights }
 */
/**
 * Профиль для одного или нескольких назначений.
 * Несколько назначений: веса усредняются, требования берутся самые строгие
 * (видеокарта нужна, если она нужна хотя бы одному назначению; ядра, ОЗУ и балл GPU — максимум).
 */
export function resolveProfile(purposes) {
  const list = [...new Set(Array.isArray(purposes) ? purposes : [purposes])].filter((p) => PURPOSE_PROFILES[p]);
  if (list.length === 0) return PURPOSE_PROFILES.universal;
  if (list.length === 1) return PURPOSE_PROFILES[list[0]];
  const profiles = list.map((p) => PURPOSE_PROFILES[p]);
  const keys = ['cpu', 'gpu', 'ram', 'storage'];
  return {
    label: profiles.map((p) => p.label).join(' + '),
    weights: Object.fromEntries(keys.map((k) => [k, profiles.reduce((s, p) => s + p.weights[k], 0) / profiles.length])),
    min: {
      dedicatedGpu: profiles.some((p) => p.min.dedicatedGpu),
      minGpuScore: Math.max(...profiles.map((p) => p.min.minGpuScore)),
      minCores: Math.max(...profiles.map((p) => p.min.minCores)),
      minRam: Math.max(...profiles.map((p) => p.min.minRam)),
    },
  };
}

export function scoreBuild(specs, purpose) {
  const profile = resolveProfile(purpose);
  const w = profile.weights;
  const breakdown = {
    cpu: Math.round(cpuScore(specs.cpu)),
    gpu: Math.round(gpuScore(specs.gpu, specs.cpu)),
    ram: Math.round(ramScore(specs.ram)),
    storage: Math.round(storageScore(specs.storage)),
  };
  const raw =
    w.cpu * cpuScore(specs.cpu) + w.gpu * gpuScore(specs.gpu, specs.cpu) + w.ram * ramScore(specs.ram) + w.storage * storageScore(specs.storage);
  return { score: Math.round(raw), rawScore: raw, breakdown, weights: w };
}

/** Баллы на каждые 100 000 ₸ — показатель «цена/производительность» */
export const valuePer100k = (score, totalPrice) => (totalPrice > 0 ? Math.round((score / (totalPrice / 100000)) * 10) / 10 : 0);
