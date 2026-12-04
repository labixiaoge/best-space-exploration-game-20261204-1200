// Stardust Voyage 《星尘远航》— every pixel the game draws.
// One module owns all Canvas 2D drawing: star map, ship, planets, HUD,
// discovery log, surface landings and the expedition report. Nothing here
// mutates game state; it only reads it, so screenshots are pure renders.
import { VIEW_W, VIEW_H } from './config.js';
import { formatClock, latestEntries } from './log.js';
import { activeStorm, countFragments, countLogged, anomalyLabel, planetById } from './world.js';
import { createSeededRng } from './world.js';

const MAP_RIGHT = 960;
const LOG_X = 972;

// Fixed starfield: generated once from a fixed seed, so every frame and
// every screenshot draws the same sky.
const STARS = (() => {
  const rng = createSeededRng(99);
  const list = [];
  for (let i = 0; i < 170; i++) {
    list.push({
      x: rng() * VIEW_W,
      y: rng() * VIEW_H,
      r: 0.4 + rng() * 1.3,
      tw: rng() * Math.PI * 2,
    });
  }
  return list;
})();

export function drawBackground(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#0a0f26');
  g.addColorStop(0.55, '#070b1a');
  g.addColorStop(1, '#0b1024');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const s of STARS) {
    const a = 0.35 + 0.4 * Math.abs(Math.sin(t * 0.7 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe0ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align, weight) {
  ctx.font = `${weight || 600} ${size}px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

// ---- planets ------------------------------------------------------------

export function drawPlanet(ctx, planet, t, opts) {
  const o = opts || {};
  const { x, y, radius: r, color } = planet;
  const pulse = 1 + 0.04 * Math.sin(t * 2 + planet.angle);
  // Atmosphere halo.
  const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.1);
  halo.addColorStop(0, color + '55');
  halo.addColorStop(1, color + '00');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * pulse);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.25, color);
  body.addColorStop(1, '#0c0f1e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
  ctx.fill();
  // Surface shading: a darker limb and a light cap.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, r * pulse, Math.PI * 1.05, Math.PI * 1.65);
  ctx.stroke();
  if (planet.id === 'amber') {
    // The gas giant wears bands and a ring.
    ctx.strokeStyle = 'rgba(232,168,60,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.9, r * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,150,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(120,40,10,0.8)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.3, y + r * 0.25, r * 0.34, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (planet.id === 'obelisk') {
    // The silent obelisk: a dark monolith silhouette on the surface.
    ctx.fillStyle = '#1a1430';
    ctx.beginPath();
    ctx.moveTo(x - 4, y - r - 2);
    ctx.lineTo(x, y - r - 16);
    ctx.lineTo(x + 4, y - r - 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b7a6ff';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (planet.id === 'crystal') {
    ctx.fillStyle = 'rgba(220,255,250,0.9)';
    for (let i = 0; i < 3; i++) {
      const cx = x - r * 0.5 + i * r * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx - 2, y - r * 0.4);
      ctx.lineTo(cx, y - r * 1.05);
      ctx.lineTo(cx + 2, y - r * 0.4);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Name label under the body.
  if (o.label !== false) {
    text(ctx, planet.name, x, y + r + 13, 13, '#e8eefc', 'center', 700);
    text(ctx, planet.kind, x, y + r + 27, 10, '#8fa3c8', 'center');
  }
  // Scanned planets carry a small check; logged ones a log tick.
  if (planet.scanned) {
    ctx.fillStyle = '#7ee2a8';
    ctx.beginPath();
    ctx.arc(x + r * 0.75, y - r * 0.75, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '✓', x + r * 0.75, y - r * 0.75 + 0.5, 9, '#06210f', 'center', 800);
  }
  // Revealed anomalies: pulsing diamonds on the surface.
  if (o.showAnomalies) {
    for (const a of planet.anomalies) {
      if (!a.revealed) continue;
      const ax = x + a.dx;
      const ay = y + a.dy;
      const pr = 5 + 1.5 * Math.sin(t * 4 + a.dx);
      if (!a.found) {
        ctx.strokeStyle = a.kind === 'relic' ? '#c9a6ff' : '#ffd76a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ax, ay, pr + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = a.found ? '#7ee2a8' : a.kind === 'relic' ? '#c9a6ff' : '#ffd76a';
      ctx.fillRect(-pr, -pr, pr * 2, pr * 2);
      ctx.restore();
      if (a.kind === 'relic' && !a.found) {
        text(ctx, '◆ 遗迹', ax, ay - 14, 10, '#c9a6ff', 'center', 700);
      }
    }
  }
}

// ---- the ship ------------------------------------------------------------

export function drawShip(ctx, ship, t) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    // Engine flame: flickering triangle behind the hull.
    const fl = 12 + Math.sin(t * 31) * 5;
    const fg = ctx.createLinearGradient(0, 8, 0, 8 + fl);
    fg.addColorStop(0, '#ffe9a8');
    fg.addColorStop(0.5, '#ff9a3c');
    fg.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-4, 8);
    ctx.lineTo(0, 8 + fl);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a slim dart, white-cyan, with twin tail lights.
  const hg = ctx.createLinearGradient(0, -14, 0, 10);
  hg.addColorStop(0, '#ffffff');
  hg.addColorStop(0.6, '#9fd8ff');
  hg.addColorStop(1, '#3a6ea8');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(5, 8);
  ctx.lineTo(2, 5);
  ctx.lineTo(0, 8);
  ctx.lineTo(-2, 5);
  ctx.lineTo(-5, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.arc(-4, 8, 1.8, 0, Math.PI * 2);
  ctx.arc(4, 8, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#123';
  ctx.beginPath();
  ctx.arc(0, -6, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- star map scene ------------------------------------------------------

export function drawStarMap(ctx, game, t) {
  const { chart, ship } = game;
  // Orbit rings, one per ring of the chart.
  for (const ring of [1, 2, 3]) {
    const sample = chart.planets.find((p) => p.ring === ring);
    if (!sample) continue;
    ctx.strokeStyle = ring === 3 ? 'rgba(160,180,255,0.30)' : 'rgba(140,165,220,0.20)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(chart.station.x, chart.station.y, sample.orbit, sample.orbit * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, ring === 1 ? '内环' : ring === 2 ? '中环' : '外环', chart.station.x + sample.orbit * 0.72, chart.station.y - sample.orbit * 0.44, 11, '#5f7296', 'left', 600);
  }
  // Storm fronts: red arc bands over the blocked ring.
  const storm = activeStorm(chart, game.hour);
  if (storm) {
    const sample = chart.planets.find((p) => p.ring === storm.ring);
    if (sample) {
      ctx.strokeStyle = 'rgba(255,80,70,0.55)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.ellipse(chart.station.x, chart.station.y, sample.orbit, sample.orbit * 0.62, 0, -0.6, 1.1);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,120,110,0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(chart.station.x, chart.station.y, sample.orbit, sample.orbit * 0.62, 0, -0.6, 1.1);
      ctx.stroke();
      text(ctx, `⚠ ${storm.label}`, chart.station.x + sample.orbit * 0.45, chart.station.y - sample.orbit * 0.62 - 8, 12, '#ff9a8e', 'left', 700);
    }
  }
  // Home station: a ringed dock with a beacon.
  const st = chart.station;
  ctx.strokeStyle = '#8fd0ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(st.x, st.y, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#16233f';
  ctx.beginPath();
  ctx.arc(st.x, st.y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(st.x, st.y, 4 + Math.sin(t * 3) * 1.2, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '归雁站', st.x, st.y + 34, 12, '#cfe0ff', 'center', 700);
  // Planned route: dashed line to the target, plus a fixed route card in
  // the map's empty bottom-left corner, so the price tag can never hide
  // behind a planet on the way.
  if (game.route) {
    const to = game.route.to;
    ctx.strokeStyle = game.route.affordable ? '#ffd76a' : '#ff6a5e';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const fromName = game.ship.at === 'station'
      ? '归雁站'
      : (planetById(game.chart, game.ship.at) || { name: '？' }).name;
    ctx.fillStyle = 'rgba(8,12,28,0.92)';
    roundRect(ctx, 16, 408, 268, 48, 8);
    ctx.fill();
    ctx.strokeStyle = game.route.affordable ? '#ffd76a' : '#ff6a5e';
    ctx.lineWidth = 1;
    roundRect(ctx, 16, 408, 268, 48, 8);
    ctx.stroke();
    text(ctx, `航线：${fromName} → ${to.name}`, 28, 424, 13, '#e8eefc', 'left', 700);
    const sub = game.route.blocked
      ? '航线被风暴封锁'
      : !game.route.affordable
        ? '燃料不足：先回站补给'
        : `燃料 ${game.route.cost} · ${game.route.hours.toFixed(1)}h · 点击目标确认出发`;
    text(ctx, sub, 28, 444, 12, game.route.blocked || !game.route.affordable ? '#ff8a7e' : '#ffd76a', 'left', 700);
  }
  // Planets, then the ship on top.
  for (const p of chart.planets) {
    const selected = game.selected === p.id;
    if (selected) {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 9 + Math.sin(t * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawPlanet(ctx, p, t, { showAnomalies: p.scanned });
  }
  // Scan wave: an expanding ring that answers the scan.
  if (game.scanAnim) {
    const p = game.scanAnim.planet;
    const prog = Math.min(1, (game.now - game.scanAnim.start) / 1.1);
    const r = 10 + prog * (p.radius + 46);
    ctx.strokeStyle = `rgba(127,226,168,${1 - prog})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(127,226,168,${0.6 * (1 - prog)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawShip(ctx, ship, t);
  // Toast line at the bottom of the map.
  if (game.message) {
    text(ctx, game.message, 480, 462, 14, '#ffe9a8', 'center', 700);
  }
  // Hint line when idle at the station.
  if (!game.route && !game.flight && ship.at === 'station' && !game.message) {
    text(ctx, '点选一颗行星查看燃料价，再点一次确认出发', 480, 462, 13, '#8fa3c8', 'center');
  }
}

// ---- HUD and log panel ---------------------------------------------------

export function drawHud(ctx, game) {
  ctx.fillStyle = 'rgba(6,10,24,0.88)';
  ctx.fillRect(0, 0, VIEW_W, 46);
  ctx.fillStyle = '#2a3a5f';
  ctx.fillRect(0, 46, VIEW_W, 1);
  text(ctx, '星尘远航', 16, 24, 19, '#ffffff', 'left', 800);
  text(ctx, 'STARDUST VOYAGE · 72小时远征', 132, 25, 11, '#8fa3c8', 'left', 600);
  const items = [
    { label: '燃料', value: `${Math.floor(game.fuel)}/${game.balance.tankSize}`, color: game.fuel < 25 ? '#ff8a7e' : '#9fd8ff' },
    { label: '星尘', value: `${game.stardust}`, color: '#ffd76a' },
    { label: '碎片', value: `${countFragments(game.chart)}/3`, color: '#c9a6ff' },
    { label: '日志', value: `${countLogged(game.chart)}/9`, color: '#7ee2a8' },
    { label: '时间', value: `${formatClock(game.hour)} / 72:00`, color: game.hour > 60 ? '#ff8a7e' : '#e8eefc' },
  ];
  let x = 560;
  for (const it of items) {
    text(ctx, it.label, x, 24, 12, '#8fa3c8', 'left', 600);
    text(ctx, it.value, x + 34, 24, 15, it.color, 'left', 800);
    x += it.label === '时间' ? 210 : 132;
  }
  // Fuel gauge under the top bar.
  const fw = 180;
  const fx = 560;
  ctx.fillStyle = '#1a2440';
  roundRect(ctx, fx, 36, fw, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = game.fuel < 25 ? '#ff6a5e' : '#4fa8e0';
  roundRect(ctx, fx, 36, fw * Math.max(0, game.fuel / game.balance.tankSize), 5, 2.5);
  ctx.fill();
}

export function drawLogPanel(ctx, game) {
  ctx.fillStyle = 'rgba(8,13,30,0.88)';
  roundRect(ctx, LOG_X, 54, 296, 372, 10);
  ctx.fill();
  ctx.strokeStyle = '#2a3a5f';
  ctx.lineWidth = 1;
  roundRect(ctx, LOG_X, 54, 296, 372, 10);
  ctx.stroke();
  text(ctx, '发现日志', LOG_X + 16, 76, 15, '#ffffff', 'left', 800);
  text(ctx, `已发现 ${countLogged(game.chart)}/9 颗星`, LOG_X + 280, 76, 11, '#7ee2a8', 'right', 600);
  ctx.fillStyle = '#2a3a5f';
  ctx.fillRect(LOG_X + 16, 90, 264, 1);
  const entries = latestEntries(game.log, 7);
  let y = 110;
  if (entries.length === 0) {
    text(ctx, '尚未有任何发现。', LOG_X + 16, y, 12, '#8fa3c8', 'left');
    text(ctx, '飞向第一颗行星，', LOG_X + 16, y + 22, 12, '#8fa3c8', 'left');
    text(ctx, '扫描它，日志就开始写了。', LOG_X + 16, y + 44, 12, '#8fa3c8', 'left');
  }
  for (const e of entries) {
    const color = e.kind === 'relic' ? '#c9a6ff' : e.kind === 'find' ? '#ffd76a' : e.kind === 'warn' ? '#ff9a8e' : '#dbe6f8';
    text(ctx, e.at, LOG_X + 16, y, 10, '#5f7296', 'left', 600);
    wrapText(ctx, e.text, LOG_X + 16, y + 13, 264, 13, color);
    y += 40;
  }
  // Objective box at the panel's foot.
  const oy = 386;
  ctx.fillStyle = 'rgba(20,32,64,0.9)';
  roundRect(ctx, LOG_X + 12, oy, 272, 30, 6);
  ctx.fill();
  const frag = countFragments(game.chart);
  const logged = countLogged(game.chart);
  text(ctx, `目标：日志 ${logged}/9 · 碎片 ${frag}/3`, LOG_X + 148, oy + 15, 12, '#ffe9a8', 'center', 700);
}

// Simple two-line wrap for log entries (panel is 264px wide).
function wrapText(ctx, s, x, y, maxW, size, color) {
  ctx.font = `600 ${size}px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`;
  if (ctx.measureText(s).width <= maxW) {
    text(ctx, s, x, y, size, color, 'left', 600);
    return;
  }
  let cut = s.length;
  while (cut > 0 && ctx.measureText(s.slice(0, cut)).width > maxW) cut--;
  text(ctx, s.slice(0, cut), x, y, size, color, 'left', 600);
  text(ctx, s.slice(cut), x, y + 15, size, color, 'left', 600);
}

// ---- title, surface, report ----------------------------------------------

export function drawTitle(ctx, game, t) {
  // A slow parade of the outer giants behind the title.
  for (const p of game.chart.planets) {
    if (p.ring === 3) drawPlanet(ctx, { ...p, x: p.x + 260, y: p.y - 40 }, t, { label: true });
  }
  ctx.fillStyle = 'rgba(4,7,18,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, '星 尘 远 航', 640, 150, 64, '#ffffff', 'center', 800);
  text(ctx, 'STARDUST VOYAGE', 640, 196, 18, '#9fd8ff', 'center', 600);
  text(ctx, '9 颗行星 · 3 环星图 · 3 种资源 · 12 处可扫描异常 · 3 块遗迹碎片 · 1 次 72 小时远征', 640, 238, 16, '#ffd76a', 'center', 700);
  text(ctx, '驾驶勘测艇「萤火号」，穿越种子星图，逐星扫描、登陆采样，', 640, 276, 14, '#dbe6f8', 'center');
  text(ctx, '集满 9 星日志与 3 块遗迹碎片，揭开最外环「静默方尖碑」之谜。', 640, 298, 14, '#dbe6f8', 'center');
  const blink = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.globalAlpha = blink;
  text(ctx, '▶ 点击开始远征', 640, 356, 20, '#ffffff', 'center', 800);
  ctx.globalAlpha = 1;
  text(ctx, '鼠标点选行星 · 方向键微调漂移 · 空格扫描 · M 静音 · P 暂停', 640, 398, 12, '#8fa3c8', 'center');
  text(ctx, '燃料按距离计价 · 外环收益 ×3 但单程占油箱 40% · 风暴会封锁航线', 640, 420, 12, '#8fa3c8', 'center');
}

export function drawSurface(ctx, game, t) {
  const planet = game.surface.planet;
  // Sky gradient in the planet's own colour.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#0a0f26');
  sky.addColorStop(0.6, planet.color + '44');
  sky.addColorStop(1, '#0b1024');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Terrain: layered ridges, seeded by planet id.
  const rng = createSeededRng(planet.id.length * 131 + planet.radius);
  ctx.fillStyle = planet.color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  let y = 330;
  for (let x = 0; x <= VIEW_W; x += 40) {
    y = 330 + (rng() - 0.5) * 46;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 40) {
    ctx.lineTo(x, 392 + (rng() - 0.5) * 30);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();
  // The obelisk, when this is the relic world.
  if (planet.id === 'obelisk') {
    ctx.fillStyle = '#14102a';
    ctx.beginPath();
    ctx.moveTo(880, 340);
    ctx.lineTo(920, 130);
    ctx.lineTo(960, 340);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b7a6ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(183,166,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(880, 340);
    ctx.lineTo(920, 130);
    ctx.lineTo(960, 340);
    ctx.closePath();
    ctx.fill();
  }
  // The rover: six wheels, a mast, a sampling arm.
  const rx = 300;
  const ry = 352;
  ctx.fillStyle = '#c8ccd4';
  roundRect(ctx, rx - 52, ry - 26, 104, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#3a6ea8';
  roundRect(ctx, rx - 30, ry - 40, 52, 18, 5);
  ctx.fill();
  ctx.strokeStyle = '#c8ccd4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(rx + 20, ry - 40);
  ctx.lineTo(rx + 20, ry - 62);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(rx + 20, ry - 64, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1d24';
  for (const wx of [-40, 0, 40]) {
    ctx.beginPath();
    ctx.arc(rx + wx, ry + 2, 11, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sampling arm reaching to the anomaly point.
  const ax = 620;
  const ay = 340;
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(rx + 52, ry - 10);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(ax, ay, 6, 0, Math.PI * 2);
  ctx.fill();
  // Header and the sampling bar.
  text(ctx, `${planet.name} · 表面采样`, 40, 66, 22, '#ffffff', 'left', 800);
  const a = game.sample.anomaly;
  text(ctx, `目标：${a ? anomalyLabel(a.kind) : '异常点'}（${planet.kind}）`, 40, 94, 13, '#cfe0ff', 'left');
  text(ctx, '点击或按空格锁定采样针：金色区完美，银色区成功', 40, 116, 12, '#8fa3c8', 'left');
  if (game.sample) drawSampleBar(ctx, game, t);
  if (game.sample.result) {
    text(ctx, game.sample.result, 640, 200, 20, '#7ee2a8', 'center', 800);
    text(ctx, '点击任意处返回星图', 640, 232, 13, '#cfe0ff', 'center');
  }
}

function drawSampleBar(ctx, game, t) {
  const bx = 340;
  const by = 420;
  const bw = 600;
  const bh = 26;
  ctx.fillStyle = 'rgba(6,10,24,0.85)';
  roundRect(ctx, bx - 10, by - 34, bw + 20, bh + 52, 10);
  ctx.fill();
  // Silver zone, gold zone, then the sweeping marker.
  ctx.fillStyle = '#8fa3c8';
  roundRect(ctx, bx + bw * 0.32, by, bw * 0.36, bh, 4);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  roundRect(ctx, bx + bw * 0.43, by, bw * 0.14, bh, 4);
  ctx.fill();
  ctx.strokeStyle = '#2a3a5f';
  ctx.lineWidth = 1;
  roundRect(ctx, bx, by, bw, bh, 6);
  ctx.stroke();
  if (!game.sample.locked) {
    const phase = game.sample.phase;
    const mx = bx + phase * bw;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx - 2, by - 8, 4, bh + 16);
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.moveTo(mx, by - 14);
    ctx.lineTo(mx - 6, by - 22);
    ctx.lineTo(mx + 6, by - 22);
    ctx.closePath();
    ctx.fill();
  } else {
    const mx = bx + game.sample.phase * bw;
    ctx.fillStyle = '#7ee2a8';
    ctx.fillRect(mx - 2, by - 8, 4, bh + 16);
  }
  text(ctx, '◀ 采样针 · 金色区完美', bx + bw, by - 16, 11, '#8fa3c8', 'right', 600);
}

export function drawReport(ctx, game) {
  const report = game.report;
  ctx.fillStyle = 'rgba(4,7,18,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, '远征报告', 640, 66, 30, '#ffffff', 'center', 800);
  text(ctx, reportHeadlineText(report), 640, 100, 15, '#ffd76a', 'center', 700);
  // Grade badge.
  ctx.fillStyle = report.grade === 'S' ? '#ffd76a' : '#9fd8ff';
  ctx.beginPath();
  ctx.arc(640, 168, 42, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, report.grade, 640, 170, 40, '#0a0f26', 'center', 800);
  text(ctx, '远征评级', 640, 222, 12, '#8fa3c8', 'center');
  // Totals row.
  const totals = [
    { label: '星尘总收', value: `${report.stardust}` },
    { label: '勘测日志', value: `${report.logged}/9` },
    { label: '遗迹碎片', value: `${report.fragments}/3` },
    { label: '异常发现', value: `${report.found}/${report.totalAnomalies}` },
    { label: '航程', value: `${report.distance}` },
    { label: '用时', value: formatClock(report.hoursUsed) },
  ];
  let x = 200;
  for (const it of totals) {
    text(ctx, it.label, x, 258, 12, '#8fa3c8', 'center', 600);
    text(ctx, it.value, x, 284, 20, '#ffffff', 'center', 800);
    x += 176;
  }
  // Per-planet checklist, two columns.
  let y = 330;
  for (let col = 0; col < 2; col++) {
    for (let row = 0; row < 5; row++) {
      const i = col * 5 + row;
      if (i >= report.lines.length) break;
      const line = report.lines[i];
      const lx = col === 0 ? 240 : 700;
      const mark = line.logged ? '✓' : '·';
      const color = line.logged ? '#7ee2a8' : '#5f7296';
      text(ctx, `${mark} ${line.name}（${line.kind}）`, lx, y + row * 26, 13, color, 'left', 700);
      text(ctx, `${line.found}/${line.total} 异常`, lx + 250, y + row * 26, 12, '#8fa3c8', 'left');
    }
  }
  text(ctx, '按 R 再来一次远征 · 截图 4/4', 640, 462, 12, '#8fa3c8', 'center');
}

function reportHeadlineText(report) {
  if (report.complete) return '远征完成：静默方尖碑之谜已揭开';
  if (report.logged >= 7) return '远征结束：星图大半已点亮';
  if (report.logged >= 4) return '远征结束：收获颇丰，未竟全功';
  return '远征结束：星图仍多空白';
}

// ---- frame dispatch ------------------------------------------------------

export function drawFrame(ctx, game, t) {
  drawBackground(ctx, t);
  if (game.scene === 'title') {
    drawTitle(ctx, game, t);
    return;
  }
  if (game.scene === 'surface') {
    drawSurface(ctx, game, t);
    return;
  }
  if (game.scene === 'report') {
    drawReport(ctx, game);
    return;
  }
  drawStarMap(ctx, game, t);
  drawHud(ctx, game);
  drawLogPanel(ctx, game);
}
