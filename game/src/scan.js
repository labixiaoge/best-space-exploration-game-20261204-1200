// Stardust Voyage 《星尘远航》— scanning and sampling.
// A scan answers: its wave lights up what hides on a planet. A sample
// lands: the rover minigame decides how rich the take is.
import { anomalyLabel } from './world.js';

// Run a scan over a planet in orbit. Reveals every hidden anomaly and
// returns them, so the render layer can light them up one by one.
export function runScan(planet) {
  planet.scanned = true;
  const revealed = [];
  for (const a of planet.anomalies) {
    if (!a.revealed) {
      a.revealed = true;
      revealed.push(a);
    }
  }
  return revealed;
}

export function revealAnomaly(planet, anomalyId) {
  const a = planet.anomalies.find((x) => x.id === anomalyId);
  if (a) a.revealed = true;
  return a || null;
}

// The sampling minigame: a marker sweeps across a bar; locking it inside
// the gold zone is a perfect sample, the silver zone a good one, the rest
// a thin one. Phase is 0..1 along the bar.
export function sampleQuality(phase) {
  const d = Math.abs(phase - 0.5);
  if (d <= 0.07) return { grade: 'perfect', mult: 1.6, label: '完美采样' };
  if (d <= 0.18) return { grade: 'good', mult: 1.0, label: '成功采样' };
  return { grade: 'thin', mult: 0.5, label: '勉强采样' };
}

// Collect a revealed anomaly. Awards stardust (ring yield x quality),
// or a relic fragment when the anomaly is a relic site.
export function collectSample(chart, planet, anomaly, quality, balance) {
  if (anomaly.found) return null;
  anomaly.found = true;
  const base = balance.stardustByRing[planet.ring - 1];
  if (anomaly.kind === 'relic') {
    return {
      stardust: balance.fragmentStardust,
      fragment: true,
      text: `遗迹碎片入手！${planet.name} 的${anomalyLabel('relic')} +${balance.fragmentStardust} 星尘`,
    };
  }
  const gained = Math.round(base * quality.mult);
  const bonus = quality.grade === 'perfect' ? balance.perfectSampleBonus : 0;
  return {
    stardust: gained + bonus,
    fragment: false,
    text: `发现：${anomalyLabel(anomaly.kind)} +${gained + bonus} 星尘（${quality.label}）`,
  };
}

// First scan of a planet logs it: the log is the expedition's memory,
// and a full log is half the win condition.
export function logPlanetOnScan(planet) {
  if (planet.logged) return null;
  planet.logged = true;
  return `扫描完成：${planet.name}（${planet.kind}）已记入勘测日志`;
}
