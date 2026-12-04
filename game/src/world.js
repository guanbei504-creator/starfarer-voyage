// world.js — 造星系：恒星、行星、空间站、小行星带与遗迹落点。
// 只负责把 config 里的数据变成游戏里能飞、能撞、能勘测的实体。

import { ASTEROID_BELT, PLANETS, RELICS, STAR, STATIONS } from './config.js';
import { mulberry32, range } from './rng.js';

export function buildWorld() {
  const random = mulberry32(20261204);

  const star = { ...STAR };

  const planets = PLANETS.map((p) => ({
    ...p,
    surveyed: false,
    // 每颗行星预先撒好地表细节，供渲染用（环形山、裂谷、风暴纹）。
    marks: Array.from({ length: p.surface === 'gas' ? 9 : 14 }, () => ({
      angle: random() * Math.PI * 2,
      dist: range(random, 0.15, 0.82) * p.radius,
      r: range(random, 4, p.radius * 0.16),
      shade: random(),
    })),
  }));

  const stations = STATIONS.map((s) => ({ ...s, surveyed: false }));

  const asteroids = Array.from({ length: ASTEROID_BELT.count }, (_, i) => {
    const angle = (i / ASTEROID_BELT.count) * Math.PI * 2 + range(random, -0.06, 0.06);
    const dist = range(random, ASTEROID_BELT.inner, ASTEROID_BELT.outer);
    return {
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      radius: range(random, ASTEROID_BELT.minRadius, ASTEROID_BELT.maxRadius),
      spin: range(random, -0.4, 0.4),
      angle: random() * Math.PI * 2,
      vx: -Math.sin(angle) * range(random, 6, 14),
      vy: Math.cos(angle) * range(random, 6, 14),
      jag: Array.from({ length: 7 }, () => range(random, 0.72, 1.18)),
    };
  });

  const relics = RELICS.map((r) => {
    let x = r.x;
    let y = r.y;
    if (r.planetId) {
      const planet = planets.find((p) => p.id === r.planetId);
      x = planet.x + r.dx;
      y = planet.y + r.dy;
    }
    return { ...r, x, y, discovered: false, found: false };
  });

  // 背景星空三层视差 + 远景星云团。
  const stars = [0.25, 0.5, 1].flatMap((depth, layer) =>
    Array.from({ length: 130 - layer * 30 }, () => ({
      x: range(random, -4200, 4200),
      y: range(random, -4200, 4200),
      r: range(random, 0.6, 1.6 + layer * 0.7),
      twinkle: range(random, 0, Math.PI * 2),
      depth,
    })),
  );
  const nebulae = Array.from({ length: 9 }, () => ({
    x: range(random, -3600, 3600),
    y: range(random, -3600, 3600),
    r: range(random, 500, 1100),
    hue: [265, 210, 320, 20][Math.floor(random() * 4)],
    alpha: range(random, 0.05, 0.11),
  }));

  return { star, planets, stations, asteroids, relics, stars, nebulae };
}

export function allBodies(world) {
  return [world.star, ...world.planets, ...world.stations];
}

export function findBody(world, id) {
  return allBodies(world).find((b) => b.id === id) ?? null;
}

export function nearestBody(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const body of allBodies(world)) {
    const d = Math.hypot(body.x - x, body.y - y) - body.radius;
    if (d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  return { body: best, surfaceDist: bestDist };
}

// 飞船到某点的“可勘测”判定：贴得够近、飞得够慢。
export function dockableAt(body, ship, dockSpeedMax) {
  if (!body || body.kind === 'star') return false;
  const d = Math.hypot(body.x - ship.x, body.y - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  return d < body.radius + 80 && speed < dockSpeedMax;
}
