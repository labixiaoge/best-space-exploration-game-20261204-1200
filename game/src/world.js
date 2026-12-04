// Stardust Voyage 《星尘远航》— the star chart itself.
// Every random choice flows from one seeded generator, so the same seed
// always builds the same chart: screenshots and replays are reproducible.
import { defineBalance } from './config.js';

// mulberry32: a small, fast, seedable generator. No Math.random anywhere.
export function createSeededRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function stationPosition() {
  // Home station "归雁站" sits left of centre, so the three rings fan
  // out to the right and the log panel has room on the far right.
  return { x: 470, y: 240 };
}

export function generateStarChart(seed) {
  const balance = defineBalance();
  const rng = createSeededRng(seed);
  const station = stationPosition();
  const planets = balance.planets.map((spec) => {
    const rad = (spec.angle * Math.PI) / 180;
    const x = station.x + Math.cos(rad) * spec.orbit;
    const y = station.y + Math.sin(rad) * spec.orbit * 0.62;
    return {
      ...spec,
      x: Math.round(x),
      y: Math.round(y),
      scanned: false,
      logged: false,
      anomalies: placeAnomalies(spec, rng),
    };
  });
  // The three relic fragments: one on each outer-ring planet, always the
  // first anomaly of that planet, so the hunt has a fixed shape.
  for (const planet of planets) {
    if (planet.ring === 3) planet.anomalies[0].kind = 'relic';
  }
  return {
    seed,
    station,
    planets,
    storms: balance.storms.map((s) => ({ ...s })),
    totalAnomalies: planets.reduce((n, p) => n + p.anomalies.length, 0),
  };
}

function placeAnomalies(spec, rng) {
  const kinds = ['ore', 'flora', 'wreck', 'vent'];
  const list = [];
  for (let i = 0; i < spec.anomalies; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = spec.radius * (0.55 + rng() * 0.5);
    list.push({
      id: `${spec.id}-a${i + 1}`,
      kind: kinds[Math.floor(rng() * kinds.length)],
      dx: Math.round(Math.cos(angle) * dist),
      dy: Math.round(Math.sin(angle) * dist),
      found: false,
      revealed: false,
    });
  }
  return list;
}

export function anomalyLabel(kind) {
  const labels = {
    ore: '晶簇矿脉',
    flora: '苔原菌毯',
    wreck: '古船残骸',
    vent: '热泉喷口',
    relic: '遗迹碎片',
  };
  return labels[kind] || '未知异常';
}

export function planetById(chart, id) {
  return chart.planets.find((p) => p.id === id) || null;
}

export function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Fuel price of a leg, in whole units. Outer-ring legs cost more per
// pixel: the price tag the player reads before committing.
export function legFuelCost(from, to, balance) {
  const dist = distanceBetween(from, to);
  const rate = to.ring === 3 ? balance.fuelPerPixelOuter : balance.fuelPerPixel;
  return Math.max(4, Math.round(dist * rate));
}

export function legHours(fuelCost, balance) {
  return Math.max(0.5, fuelCost * balance.flightHoursPerFuel);
}

// A storm blocks every leg whose destination sits on its ring while the
// storm window is open. Returns the storm, or null when the route is clear.
export function blockingStorm(chart, to, hour) {
  for (const storm of chart.storms) {
    if (storm.ring === to.ring && hour >= storm.atHour && hour < storm.untilHour) {
      return storm;
    }
  }
  return null;
}

export function activeStorm(chart, hour) {
  return chart.storms.find((s) => hour >= s.atHour && hour < s.untilHour) || null;
}

export function countLogged(chart) {
  return chart.planets.filter((p) => p.logged).length;
}

export function countFragments(chart) {
  let n = 0;
  for (const p of chart.planets) {
    for (const a of p.anomalies) if (a.kind === 'relic' && a.found) n++;
  }
  return n;
}

export function countFoundAnomalies(chart) {
  let n = 0;
  for (const p of chart.planets) {
    for (const a of p.anomalies) if (a.found) n++;
  }
  return n;
}
