// render.js — 画出整个星系：星云、星空、恒星、行星、空间站、飞船与扫描波。
// 所有美术都是代码现画的，没有一张外部图片。

import { TUNING } from './config.js';

const VIEW_W = 1280;
const VIEW_H = 720;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const nebulaCanvas = paintNebulaLayer();
  return { ctx, nebulaCanvas };
}

// 星云离屏画一次：每帧只贴图，省性能。
function paintNebulaLayer() {
  const off = document.createElement('canvas');
  off.width = 1600;
  off.height = 1000;
  const c = off.getContext('2d');
  const random = mulberryLike(99);
  const hues = [265, 215, 320, 18, 190];
  for (let i = 0; i < 16; i++) {
    const x = random() * 1600;
    const y = random() * 1000;
    const r = 180 + random() * 320;
    const hue = hues[i % hues.length];
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `hsla(${hue}, 70%, 55%, ${0.10 + random() * 0.08})`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return off;
}

function mulberryLike(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawScene(renderer, game, time) {
  const { ctx, nebulaCanvas } = renderer;
  const { world, ship, camera, scan, survey } = game;
  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);

  // 深空底色 + 星云。
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(0.55, '#0a1024');
  bg.addColorStop(1, '#120a24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.globalAlpha = 0.9;
  ctx.drawImage(nebulaCanvas, -120 - camera.x * 0.02, -80 - camera.y * 0.02);
  ctx.globalAlpha = 1;

  // 视差星空。
  for (const s of world.stars) {
    const sx = (s.x - camera.x * s.depth * 0.35) % 2600;
    const sy = (s.y - camera.y * s.depth * 0.35) % 1600;
    const px = ((sx + 2600) % 2600) - 660;
    const py = ((sy + 1600) % 1600) - 440;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.twinkle);
    ctx.globalAlpha = tw * (0.35 + s.depth * 0.5);
    ctx.fillStyle = '#dfe9ff';
    ctx.beginPath();
    ctx.arc(px, py, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 世界坐标 -> 屏幕坐标。
  const toScreen = (x, y) => ({
    x: (x - camera.x) * camera.zoom + VIEW_W / 2,
    y: (y - camera.y) * camera.zoom + VIEW_H / 2,
  });

  // 扫描波：同心圆扩散。
  if (scan.active) {
    const p = scan.age / scan.duration;
    const r = scan.radius * p * camera.zoom;
    const c = toScreen(scan.x, scan.y);
    ctx.strokeStyle = `rgba(90, 220, 255, ${0.85 * (1 - p)})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = `rgba(90, 220, 255, ${0.4 * (1 - p)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(c.x, c.y, r * 0.66, 0, Math.PI * 2); ctx.stroke();
  }

  drawStar(ctx, world.star, toScreen, camera, time);
  for (const planet of world.planets) drawPlanet(ctx, planet, toScreen, camera, time);
  for (const station of world.stations) drawStation(ctx, station, toScreen, camera, time, game);
  for (const a of world.asteroids) drawAsteroid(ctx, a, toScreen, camera);
  for (const relic of world.relics) {
    if (relic.discovered && !relic.found) drawRelicMarker(ctx, relic, toScreen, camera, time);
  }

  drawShipTrail(ctx, ship, toScreen, camera);
  drawShip(ctx, ship, toScreen, camera, time);
  drawVelocityHint(ctx, ship, toScreen, camera);
  drawLabels(ctx, world, toScreen, camera, game);
  if (survey.active) drawSurveyRing(ctx, survey, toScreen, camera, time);
  if (game.dockTarget) drawDockRing(ctx, game.dockTarget, toScreen, camera, time);

  ctx.restore();
  drawMinimap(ctx, game);
}

function drawStar(ctx, star, toScreen, camera, time) {
  const c = toScreen(star.x, star.y);
  const r = star.radius * camera.zoom;
  const flicker = 1 + 0.03 * Math.sin(time * 2.3);
  const glow = ctx.createRadialGradient(c.x, c.y, r * 0.2, c.x, c.y, r * 2.6);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
  glow.addColorStop(0.45, 'rgba(255, 140, 40, 0.16)');
  glow.addColorStop(1, 'rgba(255, 120, 20, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(c.x, c.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(c.x - r * 0.25, c.y - r * 0.25, r * 0.1, c.x, c.y, r * flicker);
  body.addColorStop(0, '#fff6d8');
  body.addColorStop(0.5, '#ffcf6e');
  body.addColorStop(1, '#ff8a2a');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(c.x, c.y, r * flicker, 0, Math.PI * 2); ctx.fill();
}

function drawPlanet(ctx, planet, toScreen, camera, time) {
  const c = toScreen(planet.x, planet.y);
  const r = planet.radius * camera.zoom;
  if (c.x < -r * 3 || c.x > VIEW_W + r * 3 || c.y < -r * 3 || c.y > VIEW_H + r * 3) return;

  // 大气晕。
  const halo = ctx.createRadialGradient(c.x, c.y, r * 0.85, c.x, c.y, r * 1.35);
  halo.addColorStop(0, planet.palette[2] + '44');
  halo.addColorStop(1, planet.palette[2] + '00');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(c.x, c.y, r * 1.35, 0, Math.PI * 2); ctx.fill();

  // 环带（云鲸）。
  if (planet.ringed) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(242, 212, 146, 0.55)';
    ctx.lineWidth = Math.max(2, r * 0.10);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(242, 212, 146, 0.28)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 2.05, r * 0.52, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  const g = ctx.createRadialGradient(c.x - r * 0.35, c.y - r * 0.4, r * 0.1, c.x, c.y, r);
  g.addColorStop(0, planet.palette[3]);
  g.addColorStop(0.45, planet.palette[2]);
  g.addColorStop(0.8, planet.palette[1]);
  g.addColorStop(1, planet.palette[0]);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill();

  // 表面细节：环形山 / 裂谷 / 风暴纹（按类型画）。
  ctx.save();
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.clip();
  for (const m of planet.marks) {
    const mx = c.x + Math.cos(m.angle) * m.dist * camera.zoom;
    const my = c.y + Math.sin(m.angle) * m.dist * camera.zoom;
    const mr = Math.max(1.5, m.r * camera.zoom);
    if (planet.surface === 'gas') {
      ctx.strokeStyle = `rgba(255,255,255,${0.10 + m.shade * 0.16})`;
      ctx.lineWidth = mr * 0.5;
      ctx.beginPath();
      ctx.ellipse(mx, my, mr * 2.2, mr * 0.55, m.angle, 0, Math.PI * 2);
      ctx.stroke();
    } else if (planet.surface === 'lava') {
      ctx.strokeStyle = `rgba(255, ${Math.floor(120 + m.shade * 100)}, 40, ${0.35 + m.shade * 0.4})`;
      ctx.lineWidth = Math.max(1, mr * 0.28);
      ctx.beginPath(); ctx.moveTo(mx - mr, my); ctx.lineTo(mx + mr * 0.6, my + mr * 0.4); ctx.stroke();
    } else {
      ctx.fillStyle = `rgba(0,0,0,${0.10 + m.shade * 0.18})`;
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.20)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(mx, my, mr, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
    }
  }
  // 昼夜分界：暗面。
  const shade = ctx.createLinearGradient(c.x - r, c.y - r, c.x + r, c.y + r);
  shade.addColorStop(0, 'rgba(0,0,10,0)');
  shade.addColorStop(1, 'rgba(0,0,16,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(c.x - r, c.y - r, r * 2, r * 2);
  ctx.restore();

  // 已勘测：打个小勾环。
  if (planet.surveyed) {
    ctx.strokeStyle = 'rgba(120, 255, 170, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(c.x, c.y, r + 10, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawStation(ctx, station, toScreen, camera, time, game) {
  const c = toScreen(station.x, station.y);
  const s = camera.zoom;
  if (c.x < -160 || c.x > VIEW_W + 160 || c.y < -160 || c.y > VIEW_H + 160) return;
  const blink = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.save();
  ctx.translate(c.x, c.y);
  // 桁架 + 舱体。
  ctx.strokeStyle = '#9fb4c8';
  ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(-46 * s, 0); ctx.lineTo(46 * s, 0); ctx.stroke();
  ctx.fillStyle = '#c8d6e2';
  ctx.fillRect(-14 * s, -10 * s, 28 * s, 20 * s);
  ctx.fillStyle = '#5d7d99';
  ctx.fillRect(-34 * s, -16 * s, 12 * s, 32 * s);
  ctx.fillRect(22 * s, -16 * s, 12 * s, 32 * s);
  // 太阳能板。
  ctx.fillStyle = '#274b7a';
  ctx.fillRect(-58 * s, -7 * s, 20 * s, 14 * s);
  ctx.fillRect(38 * s, -7 * s, 20 * s, 14 * s);
  // 信标灯。
  ctx.fillStyle = station.kind === 'home' ? `rgba(120,255,170,${0.5 + blink * 0.5})` : `rgba(255,190,90,${0.5 + blink * 0.5})`;
  ctx.beginPath(); ctx.arc(0, -16 * s, 3.5 * s, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (station.surveyed) {
    ctx.strokeStyle = 'rgba(120, 255, 170, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(c.x, c.y, 78 * s, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawAsteroid(ctx, a, toScreen, camera) {
  const c = toScreen(a.x, a.y);
  const r = a.radius * camera.zoom;
  if (c.x < -80 || c.x > VIEW_W + 80 || c.y < -80 || c.y > VIEW_H + 80) return;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(a.angle);
  ctx.fillStyle = '#6d5b4a';
  ctx.beginPath();
  for (let i = 0; i < a.jag.length; i++) {
    const ang = (i / a.jag.length) * Math.PI * 2;
    const rr = r * a.jag[i];
    if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.arc(-r * 0.25, r * 0.2, r * 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawRelicMarker(ctx, relic, toScreen, camera, time) {
  const c = toScreen(relic.x, relic.y);
  const pulse = 1 + 0.25 * Math.sin(time * 4);
  const s = 10 * camera.zoom * pulse;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 210, 62, 0.4)';
  ctx.beginPath(); ctx.arc(c.x, c.y, s * 2.2, 0, Math.PI * 2); ctx.stroke();
}

function drawShipTrail(ctx, ship, toScreen, camera) {
  for (const p of ship.trail) {
    const c = toScreen(p.x, p.y);
    const a = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = `rgba(255, ${Math.floor(140 + 90 * a)}, 60, ${a * 0.85})`;
    ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(1, p.size * camera.zoom * a), 0, Math.PI * 2); ctx.fill();
  }
}

function drawShip(ctx, ship, toScreen, camera, time) {
  const c = toScreen(ship.x, ship.y);
  const s = camera.zoom;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  // 发动机辉光。
  if (ship.thrusting) {
    const flick = 0.7 + 0.3 * Math.sin(time * 40);
    const g = ctx.createRadialGradient(0, 16 * s, 0, 0, 16 * s, 26 * s * flick);
    g.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    g.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 16 * s, 26 * s * flick, 0, Math.PI * 2); ctx.fill();
  }
  // 船体：修长三角 + 双翼 + 舱盖，辨识度拉满。
  ctx.fillStyle = '#e8eef4';
  ctx.beginPath();
  ctx.moveTo(0, -20 * s);
  ctx.lineTo(7 * s, 10 * s);
  ctx.lineTo(16 * s, 14 * s);
  ctx.lineTo(6 * s, 12 * s);
  ctx.lineTo(0, 8 * s);
  ctx.lineTo(-6 * s, 12 * s);
  ctx.lineTo(-16 * s, 14 * s);
  ctx.lineTo(-7 * s, 10 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2b3a4a';
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();
  ctx.fillStyle = '#59d8ff';
  ctx.beginPath(); ctx.ellipse(0, -6 * s, 3.4 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff5d3a';
  ctx.fillRect(-2.5 * s, 8 * s, 5 * s, 3 * s);
  ctx.restore();
  // 护盾圈（受伤后短暂闪烁由 game 传入 hitFlash）。
  if (ship.hitFlash > 0) {
    ctx.strokeStyle = `rgba(255, 80, 60, ${Math.min(1, ship.hitFlash)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(c.x, c.y, 30 * s, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawVelocityHint(ctx, ship, toScreen, camera) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 30) return;
  const from = toScreen(ship.x, ship.y);
  const to = toScreen(ship.x + ship.vx * 0.55, ship.y + ship.vy * 0.55);
  ctx.strokeStyle = 'rgba(160, 220, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 7]);
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
  ctx.setLineDash([]);
}

function drawLabels(ctx, world, toScreen, camera, game) {
  ctx.textAlign = 'center';
  for (const body of [world.star, ...world.planets, ...world.stations]) {
    const c = toScreen(body.x, body.y);
    const r = (body.radius || 60) * camera.zoom;
    if (c.x < -200 || c.x > VIEW_W + 200 || c.y < -200 || c.y > VIEW_H + 200) continue;
    const y = c.y + r + 22;
    ctx.font = `600 ${Math.max(12, 14 * camera.zoom)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(230, 240, 255, 0.92)';
    ctx.fillText(body.name, c.x, y);
    ctx.font = `11px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(170, 195, 225, 0.75)';
    const d = Math.round(Math.hypot(body.x - game.ship.x, body.y - game.ship.y));
    const extra = body.kind === 'planet' && !body.surveyed ? ' · 未勘测' : body.surveyed ? ' · 已勘测' : '';
    ctx.fillText(`${d} 单位${extra}`, c.x, y + 15);
  }
}

function drawSurveyRing(ctx, survey, toScreen, camera, time) {
  const c = toScreen(survey.x, survey.y);
  const r = 46 * camera.zoom;
  ctx.strokeStyle = 'rgba(120, 255, 170, 0.25)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#78ffaa';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(c.x, c.y, r, -Math.PI / 2, -Math.PI / 2 + survey.progress * Math.PI * 2); ctx.stroke();
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c9ffe0';
  ctx.fillText(`勘测中 ${Math.round(survey.progress * 100)}%`, c.x, c.y - r - 12);
}

function drawDockRing(ctx, body, toScreen, camera, time) {
  const c = toScreen(body.x, body.y);
  const r = (body.radius + 80) * camera.zoom;
  const pulse = 0.55 + 0.3 * Math.sin(time * 3.5);
  ctx.strokeStyle = `rgba(120, 255, 170, ${pulse})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
}

function drawMinimap(ctx, game) {
  const { world, ship } = game;
  const MW = 168;
  const MH = 168;
  const MX = VIEW_W - MW - 14;
  const MY = VIEW_H - MH - 14;
  const scale = MW / (TUNING.worldRadius * 2);
  const toMap = (x, y) => ({ x: MX + MW / 2 + x * scale, y: MY + MH / 2 + y * scale });

  ctx.save();
  ctx.fillStyle = 'rgba(6, 12, 26, 0.72)';
  ctx.strokeStyle = 'rgba(140, 180, 220, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(MX, MY, MW, MH, 8); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(140, 180, 220, 0.18)';
  ctx.beginPath(); ctx.arc(MX + MW / 2, MY + MH / 2, 2500 * scale, 0, Math.PI * 2); ctx.stroke();

  const star = toMap(world.star.x, world.star.y);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(star.x, star.y, 5, 0, Math.PI * 2); ctx.fill();
  for (const p of world.planets) {
    const c = toMap(p.x, p.y);
    ctx.fillStyle = p.surveyed ? '#78ffaa' : p.palette[2];
    ctx.beginPath(); ctx.arc(c.x, c.y, 4, 0, Math.PI * 2); ctx.fill();
  }
  for (const s of world.stations) {
    const c = toMap(s.x, s.y);
    ctx.fillStyle = s.kind === 'home' ? '#78ffaa' : '#ffd23e';
    ctx.fillRect(c.x - 3, c.y - 3, 6, 6);
  }
  for (const relic of game.world.relics) {
    if (relic.discovered && !relic.found) {
      const c = toMap(relic.x, relic.y);
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.arc(c.x, c.y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  const me = toMap(ship.x, ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(me.x, me.y, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath(); ctx.arc(me.x, me.y, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(200, 220, 245, 0.85)';
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('星图', MX + 8, MY + 14);
  ctx.restore();
}
