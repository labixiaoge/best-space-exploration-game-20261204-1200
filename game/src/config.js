// Stardust Voyage 《星尘远航》— balance and world constants.
// One function owns every number the game plays by, so tuning never
// means hunting through render or logic code.
export const VIEW_W = 1280;
export const VIEW_H = 480;
export const DEFAULT_SEED = 1;

export function defineBalance() {
  return {
    // Expedition clock: 72 hours, shown as T+HH:MM.
    expeditionHours: 72,
    // Fuel: the tank, the price of distance, and what a refill costs.
    tankSize: 100,
    fuelPerPixel: 0.14,
    fuelPerPixelOuter: 0.17,
    refuelHours: 2,
    // Time prices: flying is priced by fuel, scanning and sampling are flat.
    flightHoursPerFuel: 0.08,
    scanHours: 0.75,
    sampleHours: 0.75,
    waitHours: 1,
    // Stardust yields: inner ring poor, middle fair, outer rich.
    stardustByRing: [40, 90, 160],
    perfectSampleBonus: 60,
    fragmentStardust: 200,
    // Storms: three seeded fronts, each blocking one ring for a window.
    storms: [
      { atHour: 14, untilHour: 20, ring: 2, label: '太阳风暴 · 中环东侧封锁' },
      { atHour: 30, untilHour: 38, ring: 3, label: '太阳风暴 · 外环北侧封锁' },
      { atHour: 50, untilHour: 56, ring: 1, label: '太阳风暴 · 内环封锁' },
    ],
    // The nine planets: name, ring (1 inner / 2 middle / 3 outer),
    // orbit angle in degrees, orbit radius in pixels, body radius,
    // colour, kind, and how many scannable anomalies hide there.
    planets: [
      { id: 'moss', name: '青苔', ring: 1, angle: 205, orbit: 92, radius: 15, color: '#7dc383', kind: '苔原', anomalies: 1 },
      { id: 'slag', name: '炉渣', ring: 1, angle: 330, orbit: 100, radius: 14, color: '#e07840', kind: '熔岩', anomalies: 1 },
      { id: 'frost', name: '霜镜', ring: 1, angle: 95, orbit: 108, radius: 13, color: '#bcd8ee', kind: '冰封', anomalies: 1 },
      { id: 'sand', name: '赤沙', ring: 2, angle: 150, orbit: 158, radius: 19, color: '#d99a55', kind: '沙漠', anomalies: 1 },
      { id: 'tide', name: '潮汐', ring: 2, angle: 20, orbit: 168, radius: 21, color: '#4f8fd0', kind: '海洋', anomalies: 1 },
      { id: 'jade', name: '翡翠', ring: 2, angle: 265, orbit: 176, radius: 18, color: '#4fae7d', kind: '丛林', anomalies: 1 },
      { id: 'amber', name: '琥珀巨眼', ring: 3, angle: 115, orbit: 238, radius: 34, color: '#e8a83c', kind: '气态巨行星', anomalies: 2 },
      { id: 'obelisk', name: '静默方尖碑', ring: 3, angle: 250, orbit: 250, radius: 16, color: '#9a8fd0', kind: '遗迹', anomalies: 2 },
      { id: 'crystal', name: '星尘矿脉', ring: 3, angle: 350, orbit: 244, radius: 20, color: '#7fd4d0', kind: '晶簇', anomalies: 2 },
    ],
    // Anomaly kinds: what a scan can reveal. 'relic' anomalies are the
    // three fragments; one hides on each outer-ring planet.
    anomalyKinds: [
      { kind: 'ore', label: '晶簇矿脉' },
      { kind: 'flora', label: '苔原菌毯' },
      { kind: 'wreck', label: '古船残骸' },
      { kind: 'vent', label: '热泉喷口' },
      { kind: 'relic', label: '遗迹碎片' },
    ],
  };
}
