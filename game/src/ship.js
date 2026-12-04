// Stardust Voyage 《星尘远航》— the survey skiff "萤火号".
// Flight is thrust plus inertia: the ship accelerates toward its target,
// drifts when the engine cuts, and the player can nudge it mid-flight.
import { distanceBetween, legFuelCost, legHours } from './world.js';

export function createShip(station) {
  return {
    x: station.x,
    y: station.y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    // Where the ship is docked / orbiting: 'station' or a planet id.
    at: 'station',
  };
}

// Plan a leg without spending anything: price tag, time, and whether the
// tank can pay for it. The player reads this before committing.
export function plotRoute(ship, from, to, fuel, balance) {
  const cost = legFuelCost(from, to, balance);
  return {
    to,
    cost,
    hours: legHours(cost, balance),
    affordable: fuel >= cost,
  };
}

// Point the nose at the target and burn. Returns true while thrusting.
export function applyThrust(ship, target, dt) {
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 6) return false;
  const want = Math.atan2(dy, dx);
  let turn = want - ship.angle;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  ship.angle += Math.max(-3.2 * dt, Math.min(3.2 * dt, turn));
  const accel = 340;
  ship.vx += Math.cos(ship.angle) * accel * dt;
  ship.vy += Math.sin(ship.angle) * accel * dt;
  ship.thrusting = true;
  return true;
}

// Player nudge: arrow keys add a small sideways push, so drift is
// something you steer, not something that happens to you.
export function nudgeShip(ship, nx, ny, dt) {
  ship.vx += nx * 170 * dt;
  ship.vy += ny * 170 * dt;
  if (nx !== 0 || ny !== 0) ship.thrusting = true;
}

// Inertia: velocity decays slowly, position follows velocity. The ship
// overshoots a little and settles — that visible drift is the feel.
export function updateDrift(ship, dt) {
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.vx *= Math.pow(0.35, dt);
  ship.vy *= Math.pow(0.35, dt);
  if (Math.abs(ship.vx) < 1 && Math.abs(ship.vy) < 1) {
    ship.vx = 0;
    ship.vy = 0;
  }
}

// One flight step toward the target. Returns 'flying' or 'arrived'.
// The ship eases off as it closes in, so arrival is a soft dock, not a stop.
export function flyStep(ship, target, dt) {
  const dist = distanceBetween(ship, target);
  if (dist < 10) {
    ship.x = target.x;
    ship.y = target.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.thrusting = false;
    return 'arrived';
  }
  ship.thrusting = false;
  if (dist > 120) {
    applyThrust(ship, target, dt);
  } else {
    // Close in: brake gently toward the target point.
    ship.vx += (target.x - ship.x) * 1.6 * dt;
    ship.vy += (target.y - ship.y) * 1.6 * dt;
    const want = Math.atan2(target.y - ship.y, target.x - ship.x);
    ship.angle = want;
  }
  updateDrift(ship, dt);
  return 'flying';
}

export function consumeFuel(fuel, amount) {
  return Math.max(0, fuel - amount);
}

export function dockAt(ship, place) {
  ship.at = place;
  ship.vx = 0;
  ship.vy = 0;
  ship.thrusting = false;
}
