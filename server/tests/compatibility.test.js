// Модульные тесты проверки совместимости (без обращения к БД)
import { checkCompatibility, requiredWattage } from '../src/services/compatibility.service.js';
import { components } from '../prisma/seed-data.js';
import { scoreBuild } from '../src/services/performance.service.js';

let nextId = 1;
const byName = (name) => {
  const c = components.find((x) => x.name === name);
  if (!c) throw new Error(`нет компонента ${name}`);
  return { id: nextId++, ...c, category: { slug: c.slug } };
};

const good = () => ({
  cpu: byName('AMD Ryzen 5 9600X (OEM)'),
  gpu: byName('GIGABYTE Radeon RX 9060 XT GAMING OC 8G'),
  motherboard: byName('Gigabyte B650 AORUS PRO AX'),
  ram: byName('Kingston KVR56U46BS6-8 8GB DDR5-5600'),
  storage: byName('Kingston KC3000 512GB'),
  psu: byName('FSP VIC-650BD 650W'),
  case: byName('MSI MAG Forge 100R'),
  cooler: byName('DeepCool AK400 DIGITAL WH'),
});
const failed = (parts) => checkCompatibility(parts).checks.filter((c) => !c.ok).map((c) => c.id);

describe('checkCompatibility', () => {
  test('корректная сборка полностью совместима', () => {
    const r = checkCompatibility(good());
    expect(r.compatible).toBe(true);
    expect(r.complete).toBe(true);
    expect(r.checks.length).toBeGreaterThanOrEqual(13);
  });

  test('разные сокеты процессора и платы', () => {
    const p = { ...good(), cpu: byName('Intel Core i5-12400F (OEM)') };
    expect(failed(p)).toEqual(expect.arrayContaining(['cpu-socket', 'cpu-chipset']));
  });

  test('чипсет не поддерживается процессором при совпадении сокета', () => {
    const cpu = byName('AMD Ryzen 5 9600X (OEM)');
    cpu.specifications = { ...cpu.specifications, supportedChipsets: ['X870'] }; // B650 в списке нет
    const p = { ...good(), cpu };
    expect(failed(p)).toContain('cpu-chipset');
    expect(failed(p)).not.toContain('cpu-socket');
  });

  test('DDR4-память на плате с DDR5', () => {
    expect(failed({ ...good(), ram: byName('Patriot Signature Line PSD48G320081S 8GB DDR4-3200') })).toContain('ram-type');
  });

  test('объём ОЗУ больше максимума платы и недостаток слотов', () => {
    const small = byName('Gigabyte H810M GAMING WIFI6');
    small.specifications = { ...small.specifications, maxMemory: 16 }; // плата с лимитом 16 ГБ
    const p = { ...good(), motherboard: small, cpu: byName('Intel Core Ultra 5 245K (BOX)'), ram: byName('Kingston ValueRAM KVR56U46BD8-32 32GB DDR5-5600') };
    expect(failed(p)).toContain('ram-capacity');
    const two = { ...good(), motherboard: byName('Gigabyte H810M GAMING WIFI6'), cpu: byName('Intel Core Ultra 5 245K (BOX)') };
    expect(failed(two)).not.toContain('ram-slots'); // 1 планка в 2 слота — допустимо
  });

  test('плата ATX не помещается в корпус Mini-ITX', () => {
    const itx = byName('Ocypus Iota C50 WH Curve ARGB Digital');
    const p = { ...good(), case: { ...itx, specifications: { ...itx.specifications, supportedPsuFormFactors: ['SFX'] } } };
    expect(failed(p)).toContain('case-motherboard');
    expect(failed(p)).toContain('psu-form'); // ATX БП в корпусе только под SFX
  });

  test('видеокарта длиннее допустимого', () => {
    const p = { ...good(), gpu: byName('Inno3D GeForce RTX 5080 X3 16GB') };
    expect(failed(p)).toContain('gpu-length'); // 340 мм против 320 мм в корпусе
    const c = good().case;
    expect(failed({ ...good(), case: { ...c, specifications: { ...c.specifications, maxGpuLength: 400 } } })).not.toContain('gpu-length');
  });

  test('недостаточная мощность блока питания с запасом 30 %', () => {
    const p = { ...good(), gpu: byName('Inno3D GeForce RTX 5080 X3 16GB'), psu: byName('AeroCool VX PLUS Stealth 450 450W') };
    expect(failed(p)).toContain('psu-power');
    expect(requiredWattage({ tdp: 65 }, { tdp: 115 })).toBe(400); // (65+115+100)*1.3 = 364 → 400
  });

  test('кулер не поддерживает мощный процессор и не помещается', () => {
    const hot = { ...good(), cpu: byName('Intel Core i9-14900K (Tray)'), motherboard: byName('Gigabyte Z790 D'), cooler: byName('DeepCool AK400 DIGITAL WH') };
    expect(failed(hot)).toContain('cooler-tdp');
    const tall = { ...good(), cooler: byName('PCCooler RZ620 WH') };
    expect(failed(tall)).toContain('cooler-fit'); // 160 мм против 158 мм
    const aio = { ...good(), cooler: byName('Montech HyperFlow ARGB 360') };
    expect(failed(aio)).toContain('cooler-fit'); // радиатор 360 мм, корпус без поддержки СЖО
  });

  test('без видеокарты нужен процессор со встроенной графикой', () => {
    const noGpu = { ...good(), cpu: byName('Intel Core i5-12400F (OEM)') };
    delete noGpu.gpu;
    expect(failed(noGpu)).toContain('graphics');
    const withIgpu = { ...good() };
    delete withIgpu.gpu;
    expect(failed(withIgpu)).not.toContain('graphics');
  });

  test('недостаточно данных → проверка не пройдена (без необоснованных предположений)', () => {
    const p = good();
    p.motherboard = { ...p.motherboard, specifications: { ...p.motherboard.specifications, socket: undefined } };
    const r = checkCompatibility(p);
    expect(r.compatible).toBe(false);
    expect(r.checks.find((c) => c.id === 'cpu-socket').detail).toMatch(/Недостаточно данных/);
  });

  test('неполная сборка помечается как incomplete и перечисляет недостающее', () => {
    const r = checkCompatibility({ cpu: good().cpu });
    expect(r.complete).toBe(false);
    expect(r.missing.map((m) => m.slug)).toEqual(expect.arrayContaining(['motherboard', 'ram', 'psu']));
  });
});

describe('scoreBuild (условные баллы)', () => {
  test('для игр видеокарта важнее процессора', () => {
    const base = good();
    const s = (gpu, cpu) => scoreBuild({ cpu: cpu.specifications, gpu: gpu.specifications, ram: base.ram.specifications, storage: base.storage.specifications }, 'gaming').score;
    const strongGpu = s(byName('Inno3D GeForce RTX 5080 X3 16GB'), byName('Intel Pentium Gold G7400 (OEM)'));
    const strongCpu = s(byName('ASUS GeForce GT 1030 2GB'), byName('AMD Ryzen 9 9950X3D (OEM)'));
    expect(strongGpu).toBeGreaterThan(strongCpu);
  });

  test('оценка в диапазоне 0–100 и веса дают сумму 1', () => {
    const b = good();
    const r = scoreBuild({ cpu: b.cpu.specifications, gpu: b.gpu.specifications, ram: b.ram.specifications, storage: b.storage.specifications }, 'video_editing');
    expect(r.score).toBeGreaterThan(0);
    expect(r.score).toBeLessThanOrEqual(100);
    expect(Object.values(r.weights).reduce((a, c) => a + c, 0)).toBeCloseTo(1);
  });
});
