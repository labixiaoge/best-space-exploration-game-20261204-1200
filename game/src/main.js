// Stardust Voyage 《星尘远航》— game state, the main loop, and every
// action the player can take. Input calls in here; render only reads.
import { defineBalance } from './config.js';
import {
  generateStarChart,
  planetById,
  blockingStorm,
  countLogged,
  countFragments,
  distanceBetween,
  anomalyLabel,
} from './world.js';
import { createShip, plotRoute, flyStep, dockAt, nudgeShip } from './ship.js';
import { runScan, collectSample, sampleQuality, logPlanetOnScan } from './scan.js';
import { appendLogEntry, buildExpeditionReport, formatClock } from './log.js';
import { bindControls, planetAt, anomalyAt, stationAt, keysToNudge } from './input.js';
import { drawFrame } from './render.js';
import { renderShot } from './shots.js';
import {
  playClick,
  playThrust,
  playScanPing,
  playDiscovery,
  playRelic,
  playWarn,
  setMuted,
  isMuted,
} from './audio.js';

export function startExpedition(seed) {
  const balance = defineBalance();
  const chart = generateStarChart(seed);
  return {
    seed,
    balance,
    chart,
    ship: createShip(chart.station),
    scene: 'title',
    fuel: balance.tankSize,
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
    now: 0,
  };
}

function say(game, text) {
  game.message = text;
}

function log(game, text, kind) {
  appendLogEntry(game.log, game.hour, text, kind);
}

function advanceTime(game, hours) {
  game.hour = Math.min(game.balance.expeditionHours, game.hour + hours);
  if (game.hour >= game.balance.expeditionHours && !game.over) {
    endExpedition(game, false);
  }
}

function checkWin(game) {
  if (game.over) return;
  if (countLogged(game.chart) === 9 && countFragments(game.chart) === 3) {
    if (game.scene === 'surface') {
      // Let the winning sample land on screen first; the report fires
      // when the player leaves the surface.
      game.pendingWin = true;
      return;
    }
    endExpedition(game, true);
  }
}

function endExpedition(game, won) {
  game.over = true;
  game.scene = 'report';
  game.report = buildExpeditionReport(game);
  log(game, won ? '远征完成：方尖碑之谜揭开' : '远征时限已到，归雁站召回', won ? 'relic' : 'warn');
  if (won) playRelic();
}

// ---- actions ---------------------------------------------------------------

export function startGame(game) {
  game.scene = 'map';
  log(game, '远征开始：萤火号离港，72 小时倒计时启动', 'info');
  say(game, '点选一颗行星查看燃料价，再点一次确认出发');
  playClick();
}

export function clickPlanet(game, planet) {
  if (game.flight || game.scanAnim) return;
  // In orbit already: scan, or land on a revealed anomaly.
  if (game.ship.at === planet.id) {
    if (!planet.scanned) {
      startScan(game, planet);
    } else {
      say(game, '已扫描完毕：点选一个发光的异常点登陆采样');
    }
    return;
  }
  // First click selects and prices the leg; second click confirms.
  if (game.selected !== planet.id) {
    game.selected = planet.id;
    const from = game.ship.at === 'station' ? game.chart.station : planetById(game.chart, game.ship.at);
    const route = plotRoute(game.ship, from, planet, game.fuel, game.balance);
    const storm = blockingStorm(game.chart, planet, game.hour);
    game.route = { ...route, blocked: storm };
    if (storm) {
      say(game, `航线被风暴封锁：${storm.label}（至 T+${storm.untilHour}:00）`);
      playWarn();
    } else {
      playClick();
    }
    return;
  }
  confirmFlight(game, planet);
}

function confirmFlight(game, planet) {
  const route = game.route;
  if (!route || route.blocked) {
    say(game, '航线被风暴封锁：等风暴过去，或改道他处');
    playWarn();
    return;
  }
  if (!route.affordable) {
    say(game, '燃料不足：先回归雁站补给（点击归雁站）');
    playWarn();
    return;
  }
  game.fuel -= route.cost;
  game.flight = { to: planet, cost: route.cost, hours: route.hours, from: { x: game.ship.x, y: game.ship.y } };
  game.route = null;
  game.selected = null;
  game.stats.flights++;
  playThrust();
}

export function clickStation(game) {
  if (game.flight || game.scanAnim) return;
  if (game.ship.at === 'station') {
    say(game, '已在归雁站：燃料已满，点选行星出发');
    return;
  }
  const from = planetById(game.chart, game.ship.at);
  const route = plotRoute(game.ship, from, game.chart.station, game.fuel, game.balance);
  if (!route.affordable) {
    // Stranded: the station sends a tug. It costs time, not pride.
    rescueToStation(game);
    return;
  }
  if (game.selected !== 'station') {
    game.selected = 'station';
    game.route = { ...route, to: { ...game.chart.station, id: 'station', name: '归雁站', ring: 0 }, blocked: null };
    say(game, `返航燃料 ${route.cost} · 再点一次确认`);
    playClick();
    return;
  }
  game.fuel -= route.cost;
  game.flight = { to: { ...game.chart.station, id: 'station', name: '归雁站' }, cost: route.cost, hours: route.hours, from: { x: game.ship.x, y: game.ship.y } };
  game.route = null;
  game.selected = null;
  game.stats.flights++;
  playThrust();
}

function rescueToStation(game) {
  const from = planetById(game.chart, game.ship.at);
  game.ship.x = game.chart.station.x;
  game.ship.y = game.chart.station.y;
  dockAt(game.ship, 'station');
  game.fuel = game.balance.tankSize;
  game.flight = null;
  game.route = null;
  game.selected = null;
  log(game, `燃料耗尽：${from ? from.name : ''}拖船救援回站（-4h）`, 'warn');
  say(game, '拖船把你带回了归雁站：燃料补满，但花了 4 小时');
  advanceTime(game, 4);
  playWarn();
}

function startScan(game, planet) {
  if (game.over) return;
  game.scanAnim = { planet, start: game.now };
  game.stats.scans++;
  advanceTime(game, game.balance.scanHours);
  playScanPing();
}

function finishScan(game) {
  const planet = game.scanAnim.planet;
  game.scanAnim = null;
  const revealed = runScan(planet);
  const logged = logPlanetOnScan(planet);
  if (logged) log(game, logged, 'info');
  for (const a of revealed) {
    log(game, `扫描发现：${planet.name} · ${anomalyLabel(a.kind)}`, a.kind === 'relic' ? 'relic' : 'find');
  }
  say(game, `扫描完成：${planet.name} 发现 ${revealed.length} 处异常，点选发光点登陆采样`);
  playDiscovery();
  checkWin(game);
}

export function landOnAnomaly(game, planet, anomaly) {
  if (game.over) return; // expedition already ended: no more landings
  game.scene = 'surface';
  game.surface = { planet };
  game.sample = { planet, anomaly, phase: 0.3, dir: 1, locked: false, result: null };
  say(game, '');
  playClick();
}

export function lockSample(game) {
  const sample = game.sample;
  if (game.over || !sample || sample.locked) return;
  sample.locked = true;
  const quality = sampleQuality(sample.phase);
  const result = collectSample(game.chart, sample.planet, sample.anomaly, quality, game.balance);
  if (!result) {
    sample.result = '此处已被采样';
    return;
  }
  game.stardust += result.stardust;
  game.stats.samples++;
  advanceTime(game, game.balance.sampleHours);
  sample.result = result.text;
  log(game, result.text, result.fragment ? 'relic' : 'find');
  if (result.fragment) playRelic();
  else playDiscovery();
  checkWin(game);
}

export function returnToMap(game) {
  if (game.over) return; // expedition already ended: stay on the report
  if (game.pendingWin) {
    game.pendingWin = false;
    endExpedition(game, true);
    return;
  }
  game.scene = 'map';
  game.sample = null;
  game.surface = null;
  say(game, '采样完成：继续扫描，或飞往下一颗星');
}

export function waitOneHour(game) {
  if (game.scene !== 'map' || game.flight || game.scanAnim) return;
  advanceTime(game, game.balance.waitHours);
  log(game, '待命 1 小时：等风暴过去', 'info');
  say(game, '待命 1 小时');
}

export function restartExpedition(game) {
  const fresh = startExpedition(game.seed);
  Object.keys(game).forEach((k) => delete game[k]);
  Object.assign(game, fresh);
  game.scene = 'map';
  log(game, '新的远征开始', 'info');
}

// ---- input dispatch --------------------------------------------------------

export function clickAt(game, x, y) {
  if (game.scene === 'title') {
    startGame(game);
    return;
  }
  if (game.scene === 'report') {
    restartExpedition(game);
    return;
  }
  if (game.scene === 'surface') {
    if (game.sample && game.sample.result) {
      returnToMap(game);
    } else if (game.sample) {
      lockSample(game);
    }
    return;
  }
  // Map scene.
  if (game.flight || game.scanAnim) return;
  const planet = planetAt(game.chart, x, y);
  if (planet) {
    // Anomaly marker on the planet in orbit?
    if (game.ship.at === planet.id && planet.scanned) {
      const a = anomalyAt(planet, x, y);
      if (a) {
        landOnAnomaly(game, planet, a);
        return;
      }
    }
    clickPlanet(game, planet);
    return;
  }
  if (stationAt(game.chart, x, y)) {
    clickStation(game);
    return;
  }
  // Clicked empty space: clear the selection.
  game.selected = null;
  game.route = null;
}

export function keyDown(game, key) {
  if (key === 'm' || key === 'M') {
    setMuted(!isMuted());
    say(game, isMuted() ? '已静音' : '声音已开启');
    return;
  }
  if (key === 'p' || key === 'P') {
    game.paused = !game.paused;
    say(game, game.paused ? '已暂停' : '继续远征');
    return;
  }
  if (game.scene === 'title' && (key === 'Enter' || key === ' ')) {
    startGame(game);
    return;
  }
  if (game.scene === 'report' && (key === 'r' || key === 'R' || key === 'Enter')) {
    restartExpedition(game);
    return;
  }
  if (game.scene === 'surface' && key === 'Escape') {
    returnToMap(game);
    return;
  }
  if (game.scene === 'surface' && key === ' ') {
    lockSample(game);
    return;
  }
  if (game.scene === 'map' && key === ' ') {
    const at = game.ship.at;
    if (at !== 'station') {
      const planet = planetById(game.chart, at);
      if (planet && !planet.scanned && !game.flight && !game.scanAnim) startScan(game, planet);
    }
    return;
  }
  if (game.scene === 'map' && (key === 'z' || key === 'Z')) {
    waitOneHour(game);
    return;
  }
  game.keys.add(key);
}

export function keyUp(game, key) {
  game.keys.delete(key);
}

// ---- the loop ---------------------------------------------------------------

export function tick(game, dt) {
  game.now += dt;
  if (game.paused || game.over) return;
  // Flight: thrust, drift, arrive.
  if (game.flight) {
    const target = game.flight.to;
    const nudge = keysToNudge(game.keys);
    if (nudge.nx !== 0 || nudge.ny !== 0) nudgeShip(game.ship, nudge.nx, nudge.ny, dt);
    const status = flyStep(game.ship, target, dt);
    if (status === 'arrived') {
      const leg = game.flight;
      game.flight = null;
      game.stats.distance += Math.round(distanceBetween(leg.from, target));
      advanceTime(game, leg.hours);
      if (target.id === 'station') {
        dockAt(game.ship, 'station');
        game.fuel = game.balance.tankSize;
        log(game, '返航归雁站：燃料补满（-2h）', 'info');
        advanceTime(game, game.balance.refuelHours);
        say(game, '燃料补满：点选下一颗行星');
      } else {
        dockAt(game.ship, target.id);
        log(game, `抵达 ${target.name}：进入轨道`, 'info');
        say(game, `已入轨 ${target.name}：按空格扫描，或点击行星扫描`);
      }
    }
  }
  // Scan wave finishes: reveal what it found.
  if (game.scanAnim && game.now - game.scanAnim.start >= 1.1) {
    finishScan(game);
  }
  // Sampling needle sweeps while the player aims.
  if (game.sample && !game.sample.locked) {
    game.sample.phase += game.sample.dir * dt * 0.55;
    if (game.sample.phase >= 1) {
      game.sample.phase = 1;
      game.sample.dir = -1;
    } else if (game.sample.phase <= 0) {
      game.sample.phase = 0;
      game.sample.dir = 1;
    }
  }
  // Low fuel warning, once per leg.
  if (!game.flight && game.fuel < 10 && game.ship.at !== 'station' && !game.message) {
    say(game, '燃料告急：回站补给，或等拖船救援');
  }
}

// ---- boot ------------------------------------------------------------------

export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 1);
  if (shot) {
    renderShot(ctx, Number(shot), Number.isFinite(seed) ? seed : 1);
    return null;
  }
  const game = startExpedition(Number.isFinite(seed) ? seed : 1);
  window.__game = game;
  bindControls(canvas, {
    onClick: (x, y) => clickAt(game, x, y),
    onHover: () => {},
    onKey: (key) => keyDown(game, key),
    onKeyUp: (key) => keyUp(game, key),
  });
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    tick(game, dt);
    drawFrame(ctx, game, game.now);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return game;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}
