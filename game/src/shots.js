// Stardust Voyage 《星尘远航》— deterministic screenshot staging.
// Each shot builds a fixed game state from the seed alone (no clock, no
// Math.random) and renders one frame: the same query always paints the
// same pixels, so screenshots are reproducible by construction.
import { defineBalance } from './config.js';
import { generateStarChart, planetById, legFuelCost, legHours } from './world.js';
import { createShip } from './ship.js';
import { collectSample, sampleQuality } from './scan.js';
import { appendLogEntry, buildExpeditionReport } from './log.js';
import { drawFrame } from './render.js';

const FIXED_T = 2.0;

function baseGame(seed) {
  const balance = defineBalance();
  const chart = generateStarChart(seed);
  return {
    seed,
    balance,
    chart,
    ship: createShip(chart.station),
    scene: 'map',
    fuel: 100,
    stardust: 0,
    hour: 0,
    log: [],
    message: '',
    selected: null,
    route: null,
    flight: null,
    scanAnim: null,
    sample: null,
    surface: null,
    report: null,
    stats: { distance: 0, flights: 0, scans: 0, samples: 0 },
    keys: new Set(),
    paused: false,
    over: false,
    pendingWin: false,
    now: FIXED_T,
  };
}

function logAt(game, hour, text, kind) {
  appendLogEntry(game.log, hour, text, kind);
}

function markSurveyed(game, ids) {
  for (const id of ids) {
    const p = planetById(game.chart, id);
    if (p) {
      p.scanned = true;
      p.logged = true;
    }
  }
}

// Shot 1 — the cover: mid-flight toward the amber giant, route and fuel
// price on screen, resources and the discovery log beside it.
function stageCover(game) {
  markSurveyed(game, ['moss', 'slag', 'frost', 'sand']);
  const amber = planetById(game.chart, 'amber');
  const st = game.chart.station;
  game.hour = 16;
  game.fuel = 62;
  game.stardust = 340;
  game.ship.x = st.x + (amber.x - st.x) * 0.6;
  game.ship.y = st.y + (amber.y - st.y) * 0.6;
  game.ship.angle = Math.atan2(amber.y - st.y, amber.x - st.x);
  game.ship.thrusting = true;
  game.ship.at = 'station'; // departed from the station; the card names it
  game.selected = 'amber';
  const coverCost = legFuelCost(st, amber, game.balance);
  game.route = {
    to: amber,
    cost: coverCost,
    hours: legHours(coverCost, game.balance),
    affordable: true,
    blocked: null,
  };
  game.message = '航线已规划：琥珀巨眼 · 外环收益 ×3';
  logAt(game, 2.2, '扫描完成：青苔（苔原）已记入勘测日志', 'info');
  logAt(game, 6.7, '发现：苔原菌毯 +40 星尘', 'find');
  logAt(game, 11.3, '扫描完成：赤沙（沙漠）已记入勘测日志', 'info');
  logAt(game, 15.1, '发现：热泉喷口 +90 星尘', 'find');
}

// Shot 2 — the scan: wave expanding over 赤沙, anomalies lighting up.
function stageScan(game) {
  markSurveyed(game, ['moss', 'slag', 'frost', 'sand', 'tide']);
  const sand = planetById(game.chart, 'sand');
  game.ship.x = sand.x;
  game.ship.y = sand.y;
  game.ship.at = 'sand';
  for (const a of sand.anomalies) a.revealed = true;
  game.hour = 24.5;
  game.fuel = 48;
  game.stardust = 210;
  game.scanAnim = { planet: sand, start: FIXED_T - 0.55 };
  game.message = '发现：晶簇矿脉 +120 星尘';
  logAt(game, 18.4, '扫描完成：潮汐（海洋）已记入勘测日志', 'info');
  logAt(game, 22.1, '发现：古船残骸 +90 星尘', 'find');
  logAt(game, 24.5, '扫描完成：赤沙（沙漠）已记入勘测日志', 'info');
}

// Shot 3 — the surface: the rover sampling on 星尘矿脉, needle locked
// in the gold zone, the discovery landing on screen.
function stageSurface(game) {
  markSurveyed(game, ['moss', 'slag', 'frost', 'sand', 'tide', 'jade', 'crystal']);
  const crystal = planetById(game.chart, 'crystal');
  for (const a of crystal.anomalies) a.revealed = true;
  game.scene = 'surface';
  game.surface = { planet: crystal };
  game.hour = 33;
  game.fuel = 41;
  game.stardust = 480;
  const anomaly = crystal.anomalies[1];
  // The result text comes from the real sampling path, so the shot can
  // never disagree with the game about what this anomaly pays.
  const result = collectSample(game.chart, crystal, anomaly, sampleQuality(0.5), game.balance);
  game.stardust = 480 + result.stardust;
  game.sample = {
    planet: crystal,
    anomaly,
    phase: 0.5,
    dir: 1,
    locked: true,
    result: result.text,
  };
  logAt(game, 30.2, '扫描完成：星尘矿脉（晶簇）已记入勘测日志', 'info');
  logAt(game, 33.0, result.text, 'find');
}

// Shot 4 — the report: a finished expedition, 9/9 log, 3/3 fragments.
function stageReport(game) {
  for (const p of game.chart.planets) {
    p.scanned = true;
    p.logged = true;
    for (const a of p.anomalies) {
      a.revealed = true;
      a.found = true;
    }
  }
  game.scene = 'report';
  game.over = true;
  game.hour = 58.5;
  game.stardust = 1240;
  game.fuel = 18;
  game.stats = { distance: 8420, flights: 14, scans: 9, samples: 12 };
  game.report = buildExpeditionReport(game);
}

export function renderShot(ctx, n, seed) {
  const game = baseGame(seed);
  if (n === 1) stageCover(game);
  else if (n === 2) stageScan(game);
  else if (n === 3) stageSurface(game);
  else if (n === 4) stageReport(game);
  else stageCover(game);
  drawFrame(ctx, game, FIXED_T);
  return game;
}
