// Stardust Voyage 《星尘远航》— the expedition log and the final report.
// Discoveries go in the log the moment they happen, and the log is what
// the end screen grades: a full log plus three fragments is the win.
import { countFragments, countFoundAnomalies, countLogged } from './world.js';

export function formatClock(hour) {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  return `T+${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function appendLogEntry(log, hour, text, kind) {
  log.push({ at: formatClock(hour), text, kind: kind || 'info' });
  if (log.length > 40) log.shift();
  return log[log.length - 1];
}

export function latestEntries(log, n) {
  return log.slice(-n);
}

// The expedition report: totals, a grade, and one line per planet.
// Grade S needs a full log and all three fragments; anything less is
// graded on how much of the chart was actually seen.
export function buildExpeditionReport(game) {
  const { chart, hour, stardust, stats } = game;
  const logged = countLogged(chart);
  const fragments = countFragments(chart);
  const found = countFoundAnomalies(chart);
  const total = chart.totalAnomalies;
  const complete = logged === 9 && fragments === 3;
  let grade = 'C';
  if (complete) grade = 'S';
  else if (logged >= 7 && fragments >= 2) grade = 'A';
  else if (logged >= 5) grade = 'B';
  const lines = chart.planets.map((p) => ({
    name: p.name,
    kind: p.kind,
    logged: p.logged,
    found: p.anomalies.filter((a) => a.found).length,
    total: p.anomalies.length,
  }));
  return {
    grade,
    complete,
    logged,
    fragments,
    found,
    totalAnomalies: total,
    stardust,
    hoursUsed: hour,
    distance: Math.round(stats.distance),
    flights: stats.flights,
    scans: stats.scans,
    samples: stats.samples,
    lines,
  };
}

export function reportHeadline(report) {
  if (report.complete) return '远征完成：静默方尖碑之谜已揭开';
  if (report.logged >= 7) return '远征结束：星图大半已点亮';
  if (report.logged >= 4) return '远征结束：收获颇丰，未竟全功';
  return '远征结束：星图仍多空白';
}
