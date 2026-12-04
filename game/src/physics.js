// physics.js — 飞船动力学：推力、漂移、引力、小行星碰撞。
// 纯函数居多，好测、好调，不碰 DOM。

import { TUNING } from './config.js';

export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0,
    angle: -Math.PI / 2, // 船头朝上
    thrusting: false,
    turning: 0,
    trail: [], // 尾焰粒子
  };
}

// 一帧推进：转向、推力、引力、阻尼、限速、边界软墙。
export function stepShip(ship, input, world, dt) {
  const t = TUNING;
  ship.turning = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  ship.angle += ship.turning * t.turnRate * dt;

  const wantThrust = input.up;
  const wantBrake = input.down; // S / 下键：反向制动
  ship.thrusting = wantThrust || wantBrake;
  if (wantThrust) {
    ship.vx += Math.cos(ship.angle) * t.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * t.thrustAccel * dt;
    spawnTrail(ship);
  } else if (wantBrake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const brake = Math.min(speed, t.thrustAccel * 0.8 * dt);
      ship.vx -= (ship.vx / speed) * brake;
      ship.vy -= (ship.vy / speed) * brake;
    }
  }

  // 引力：恒星强、行星弱，越近越强，离得远可忽略。
  for (const body of [world.star, ...world.planets]) {
    const dx = body.x - ship.x;
    const dy = body.y - ship.y;
    const distSq = dx * dx + dy * dy;
    const dist = Math.sqrt(distSq) || 1;
    if (dist < body.radius * 6) {
      const pull = body.gravity / Math.max(distSq, body.radius * body.radius * 0.25);
      ship.vx += (dx / dist) * pull * dt;
      ship.vy += (dy / dist) * pull * dt;
    }
  }

  const drag = Math.exp(-t.dragPerSecond * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > t.maxSpeed) {
    ship.vx = (ship.vx / speed) * t.maxSpeed;
    ship.vy = (ship.vy / speed) * t.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // 世界边缘：软墙推回，别让玩家飞丢。
  const r = Math.hypot(ship.x, ship.y);
  if (r > TUNING.worldRadius) {
    const push = (r - TUNING.worldRadius) * 0.6;
    ship.vx -= (ship.x / r) * push;
    ship.vy -= (ship.y / r) * push;
  }

  // 尾焰粒子老化。
  for (const p of ship.trail) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  ship.trail = ship.trail.filter((p) => p.life > 0);
  return ship.thrusting;
}

function spawnTrail(ship) {
  const backX = ship.x - Math.cos(ship.angle) * 16;
  const backY = ship.y - Math.sin(ship.angle) * 16;
  ship.trail.push({
    x: backX, y: backY,
    vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 40,
    vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 40,
    life: 0.45, maxLife: 0.45,
    size: 3 + Math.random() * 3,
  });
  if (ship.trail.length > 90) ship.trail.shift();
}

// 小行星：漂移 + 与飞船碰撞（弹开、掉船体）。
export function stepAsteroids(world, dt) {
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.angle += a.spin * dt;
    const r = Math.hypot(a.x, a.y);
    if (r > 3400) { // 飞出带子就绕回对侧
      a.x *= -0.92;
      a.y *= -0.92;
    }
  }
}

export function collideAsteroids(ship, world) {
  for (const a of world.asteroids) {
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < a.radius + 12) {
      const nx = (ship.x - a.x) / (d || 1);
      const ny = (ship.y - a.y) / (d || 1);
      const impact = Math.abs(ship.vx * nx + ship.vy * ny);
      ship.x = a.x + nx * (a.radius + 13);
      ship.y = a.y + ny * (a.radius + 13);
      ship.vx = nx * Math.max(60, impact * 0.7) + a.vx * 0.4;
      ship.vy = ny * Math.max(60, impact * 0.7) + a.vy * 0.4;
      return { hit: true, damage: TUNING.asteroidDamage, x: ship.x, y: ship.y };
    }
  }
  return { hit: false };
}

// 恒星表面：撞上即重伤弹开（别直接判死，给一次机会）。
export function collideStar(ship, world) {
  const d = Math.hypot(world.star.x - ship.x, world.star.y - ship.y);
  if (d < world.star.radius + 14) {
    const nx = (ship.x - world.star.x) / (d || 1);
    const ny = (ship.y - world.star.y) / (d || 1);
    ship.x = world.star.x + nx * (world.star.radius + 16);
    ship.y = world.star.y + ny * (world.star.radius + 16);
    ship.vx = nx * 260;
    ship.vy = ny * 260;
    return { hit: true, damage: 25, x: ship.x, y: ship.y };
  }
  return { hit: false };
}
