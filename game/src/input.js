// Stardust Voyage 《星尘远航》— mouse and keyboard.
// Input never touches game state directly: it translates a click or a
// key into one of the action callbacks the main loop hands it, so the
// same actions drive both the live game and the scripted screenshots.
export function bindControls(canvas, actions) {
  const pos = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  canvas.addEventListener('click', (e) => {
    const p = pos(e);
    actions.onClick(p.x, p.y);
  });
  canvas.addEventListener('mousemove', (e) => {
    const p = pos(e);
    actions.onHover(p.x, p.y);
  });
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    actions.onKey(e.key);
  });
  window.addEventListener('keyup', (e) => {
    actions.onKeyUp(e.key);
  });
}

// Pick the planet under a click, if any (generous radius: names are small).
export function planetAt(chart, x, y) {
  let best = null;
  let bestD = 34;
  for (const p of chart.planets) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Pick a revealed anomaly marker under a click, if any.
export function anomalyAt(planet, x, y) {
  if (!planet) return null;
  for (const a of planet.anomalies) {
    if (!a.revealed || a.found) continue;
    const ax = planet.x + a.dx;
    const ay = planet.y + a.dy;
    if (Math.hypot(ax - x, ay - y) < 14) return a;
  }
  return null;
}

export function stationAt(chart, x, y) {
  return Math.hypot(chart.station.x - x, chart.station.y - y) < 30;
}

// Arrow keys held down, as a nudge vector for mid-flight drift.
export function keysToNudge(keys) {
  let nx = 0;
  let ny = 0;
  if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) nx -= 1;
  if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) nx += 1;
  if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) ny -= 1;
  if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) ny += 1;
  if (nx !== 0 && ny !== 0) {
    nx *= Math.SQRT1_2;
    ny *= Math.SQRT1_2;
  }
  return { nx, ny };
}
