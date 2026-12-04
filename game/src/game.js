// game.js — 游戏本体：状态机、勘测读条、扫描发现、胜负判定与截图摆拍。
// 它把 world / physics / render / audio / ui 串成一局完整的太空探索。

import { OBJECTIVES, SHIP, TUNING } from './config.js';
import { buildWorld, dockableAt, nearestBody } from './world.js';
import { collideAsteroids, collideStar, createShip, stepAsteroids, stepShip } from './physics.js';
import { createRenderer, drawScene } from './render.js';
import { SoundFX } from './audio.js';
import { addLog, buildStartScreen, hideEnd, hideStart, renderHUD, showBanner, showEnd, showStart } from './ui.js';

export function createGame(canvas, ui, input) {
  const renderer = createRenderer(canvas);
  const sounds = new SoundFX();

  const game = {
    world: buildWorld(),
    ship: null,
    camera: { x: 0, y: -1500, zoom: 0.85 },
    phase: 'title', // title | playing | paused | won | lost
    frozen: false, // 截图摆拍：只渲染不推进
    state: freshState(),
    scan: { active: false, age: 0, duration: 1.2, radius: TUNING.scanRadius, x: 0, y: 0 },
    survey: { active: false, progress: 0, target: null, x: 0, y: 0 },
    dockTarget: null,
    nearestHint: '',
    time: 0,
    elapsed: 0,
    hitCooldown: 0,
    muted: false,
    score() {
      const s = this.state;
      const discoveries = s.surveyedPlanets.size + s.surveyedStations.size + s.relicsFound.size;
      return discoveries * 100 + s.ore * 2 + s.data * 5 + s.relicsFound.size * 300
        + (this.phase === 'won' ? Math.max(0, (TUNING.missionSols - s.sol)) * 50 : 0);
    },
  };

  resetRun(game);
  buildStartScreen(ui);
  showStart(ui);
  addLog(ui, 1, '拾星号出港。晨曦站：祝一路顺风，星图靠你了。', 'info');
  return { game, renderer, sounds };
}

function freshState() {
  return {
    fuel: TUNING.fuelMax,
    energy: TUNING.energyMax,
    hull: TUNING.hullMax,
    ore: 0,
    data: 0,
    sol: 1,
    surveyedPlanets: new Set(),
    surveyedStations: new Set(),
    relicsFound: new Set(),
    returnedHome: false,
    cause: '',
  };
}

export function resetRun(game) {
  game.world = buildWorld();
  game.ship = createShip(0, -1500);
  game.ship.hitFlash = 0;
  game.state = freshState();
  game.camera = { x: 0, y: -1500, zoom: 0.85 };
  game.scan = { active: false, age: 0, duration: 1.2, radius: TUNING.scanRadius, x: 0, y: 0 };
  game.survey = { active: false, progress: 0, target: null, x: 0, y: 0 };
  game.dockTarget = null;
  game.nearestHint = '';
  game.elapsed = 0;
  game.hitCooldown = 0;
  game.phase = 'title';
}

export function startRun(game, ui) {
  resetRun(game);
  game.phase = 'playing';
  hideStart(ui);
  hideEnd(ui);
  addLog(ui, 1, '任务开始：勘测 4 颗行星、残阳站，找回 3 件遗物，12 天内返回晨曦站。', 'info');
}

// 每帧：输入 -> 物理 -> 交互 -> 胜负 -> 渲染 -> HUD。
export function frame(game, renderer, sounds, ui, input, dt) {
  dt = Math.min(dt, 0.05);
  game.time += dt;

  if (input.mutePressed) {
    input.mutePressed = false;
    game.muted = sounds.toggleMute();
    ui.muteButton.textContent = game.muted ? '🔇 已静音 (M)' : '🔊 音效开 (M)';
  }
  if (input.restartPressed) {
    input.restartPressed = false;
    if (game.phase === 'won' || game.phase === 'lost') startRun(game, ui);
  }
  if (input.startPressed) {
    input.startPressed = false;
    if (game.phase === 'title') startRun(game, ui);
  }
  if (input.pausePressed) {
    input.pausePressed = false;
    if (game.phase === 'playing') { game.phase = 'paused'; showBanner(ui, '已暂停 · 按 P 继续'); }
    else if (game.phase === 'paused') game.phase = 'playing';
  }

  if (game.phase === 'playing' && !game.frozen) {
    updatePlaying(game, sounds, ui, input, dt);
  } else if (game.phase === 'paused') {
    sounds.stopThrust();
  }

  // 滚轮缩放（任何阶段都可调，方便截图构图）。
  if (input.wheelDelta !== 0) {
    game.camera.zoom = clamp(game.camera.zoom * (input.wheelDelta > 0 ? 0.92 : 1.08), 0.45, 1.6);
    input.wheelDelta = 0;
  }

  // 相机跟随飞船（平滑）。
  const cam = game.camera;
  cam.x += (game.ship.x - cam.x) * Math.min(1, dt * 3.2);
  cam.y += (game.ship.y - cam.y) * Math.min(1, dt * 3.2);

  drawScene(renderer, game, game.time);
  renderHUD(ui, game);
}

function updatePlaying(game, sounds, ui, input, dt) {
  const s = game.state;
  const ship = game.ship;

  // 推进要油；没油只能漂。
  const canThrust = s.fuel > 0;
  const driving = { ...input, up: input.up && canThrust, down: input.down && canThrust };
  const thrusting = stepShip(ship, driving, game.world, dt);
  if (thrusting) {
    s.fuel = Math.max(0, s.fuel - TUNING.fuelBurnPerSecond * dt);
    sounds.startThrust();
  } else {
    sounds.stopThrust();
  }
  if (ship.hitFlash > 0) ship.hitFlash = Math.max(0, ship.hitFlash - dt * 2);
  game.hitCooldown = Math.max(0, game.hitCooldown - dt);

  stepAsteroids(game.world, dt);
  const bump = collideAsteroids(ship, game.world);
  if (bump.hit && game.hitCooldown <= 0) damageShip(game, ui, sounds, bump.damage, '撞上小行星');
  const burn = collideStar(ship, game.world);
  if (burn.hit && game.hitCooldown <= 0) damageShip(game, ui, sounds, burn.damage, '擦过烛龙日冕');

  // 昼夜推进。
  game.elapsed += dt;
  const sol = Math.min(TUNING.missionSols + 1, Math.floor(game.elapsed / TUNING.solSeconds) + 1);
  if (sol !== s.sol) {
    s.sol = sol;
    if (sol <= TUNING.missionSols) {
      addLog(ui, sol, `第 ${sol} 天。剩余 ${TUNING.missionSols - sol} 天，省着点油。`, 'info');
    }
  }
  if (s.sol > TUNING.missionSols) return endRun(game, ui, sounds, false, '12 天期限到了，拾星号没能回家。');

  // 能量缓慢回复。
  s.energy = Math.min(TUNING.energyMax, s.energy + TUNING.energyRegenPerSecond * dt);

  // 扫描：Q / 空格 / 点画布。
  if (input.scanPressed) {
    input.scanPressed = false;
    fireScan(game, ui, sounds);
  }
  if (game.scan.active) {
    game.scan.age += dt;
    if (game.scan.age >= game.scan.duration) game.scan.active = false;
  }

  // 最近天体提示 + 可靠泊判定。
  const { body, surfaceDist } = nearestBody(game.world, ship.x, ship.y);
  game.dockTarget = dockableAt(body, ship, TUNING.dockSpeedMax) ? body : null;
  if (!game.dockTarget && body && surfaceDist < 420 && body.kind !== 'star') {
    const speed = Math.hypot(ship.vx, ship.vy);
    game.nearestHint = speed >= TUNING.dockSpeedMax
      ? `靠近 ${body.name}：先减速到 ${TUNING.dockSpeedMax} 以下再靠泊（当前 ${Math.round(speed)}）`
      : `靠近 ${body.name}：再贴近一点即可勘测`;
  } else if (!game.dockTarget && body && body.kind === 'star' && surfaceDist < 500) {
    game.nearestHint = '警告：烛龙引力阱，别再靠近了';
  } else {
    game.nearestHint = '';
  }

  // 母港停靠：补满燃料、修船；目标齐了就结算。
  if (game.dockTarget && game.dockTarget.kind === 'home') {
    if (s.fuel < TUNING.fuelMax || s.hull < TUNING.hullMax) {
      s.fuel = TUNING.fuelMax;
      s.hull = TUNING.hullMax;
      sounds.dock();
      addLog(ui, s.sol, '停靠晨曦站：燃料加满，船体修复。', 'good');
      showBanner(ui, '晨曦站补给完成：燃料与船体已恢复');
      game.dockTarget = null; // 一次补给只记一次
    } else if (allObjectivesDone(s) && !s.returnedHome) {
      s.returnedHome = true;
      return endRun(game, ui, sounds, true, '');
    }
  }

  // 勘测：按住 E 读条 3 秒。
  updateSurvey(game, ui, sounds, input, dt);
}

function updateSurvey(game, ui, sounds, input, dt) {
  const s = game.state;
  const target = game.dockTarget;
  const surveyable = target && target.kind !== 'home' && !target.surveyed;
  const relicHere = game.world.relics.find((r) => r.discovered && !r.found
    && Math.hypot(r.x - game.ship.x, r.y - game.ship.y) < 120
    && Math.hypot(game.ship.vx, game.ship.vy) < TUNING.dockSpeedMax);

  if (input.surveyHeld && (surveyable || relicHere)) {
    if (!game.survey.active) {
      game.survey.active = true;
      game.survey.progress = 0;
      game.survey.target = relicHere ?? target;
      game.survey.x = (relicHere ?? target).x;
      game.survey.y = (relicHere ?? target).y;
    }
    game.survey.progress += dt / TUNING.surveySeconds;
    if (Math.random() < dt * 3) sounds.surveyTick();
    if (game.survey.progress >= 1) {
      game.survey.active = false;
      if (relicHere) collectRelic(game, ui, sounds, relicHere);
      else completeSurvey(game, ui, sounds, target);
    }
  } else {
    game.survey.active = false;
    game.survey.progress = 0;
  }
}

function completeSurvey(game, ui, sounds, target) {
  const s = game.state;
  target.surveyed = true;
  const y = target.surveyYield ?? { ore: 0, data: 0, fuel: 0 };
  s.ore += y.ore;
  s.data += y.data;
  s.fuel = Math.min(TUNING.fuelMax, s.fuel + (y.fuel || 0));
  if (target.kind === 'planet') s.surveyedPlanets.add(target.id);
  else s.surveyedStations.add(target.id);
  sounds.discovery();
  addLog(ui, s.sol, target.surveyText, 'good');
  showBanner(ui, `勘测完成：${target.name}`);
  if (allObjectivesDone(s)) {
    addLog(ui, s.sol, '全部目标完成！返回晨曦站复命。', 'good');
    showBanner(ui, '全部目标完成，返回晨曦站！', 4200);
  }
}

function collectRelic(game, ui, sounds, relic) {
  const s = game.state;
  relic.found = true;
  s.relicsFound.add(relic.id);
  sounds.discovery();
  addLog(ui, s.sol, relic.foundText, 'good');
  showBanner(ui, `遗物入手：${relic.name}（${s.relicsFound.size}/3）`, 4200);
  if (allObjectivesDone(s)) {
    addLog(ui, s.sol, '全部目标完成！返回晨曦站复命。', 'good');
  }
}

function fireScan(game, ui, sounds) {
  const s = game.state;
  if (s.energy < TUNING.scanCost) {
    showBanner(ui, '能量不足，扫描需要 5 点能量');
    return;
  }
  s.energy -= TUNING.scanCost;
  game.scan.active = true;
  game.scan.age = 0;
  game.scan.x = game.ship.x;
  game.scan.y = game.ship.y;
  sounds.scanPing();
  let found = 0;
  for (const relic of game.world.relics) {
    if (!relic.discovered && Math.hypot(relic.x - game.ship.x, relic.y - game.ship.y) < TUNING.scanRevealRadius) {
      relic.discovered = true;
      found++;
      addLog(ui, s.sol, `扫描发现：${relic.name}——${relic.hint}`, 'good');
    }
  }
  if (found === 0) {
    const { body } = nearestBody(game.world, game.ship.x, game.ship.y);
    addLog(ui, s.sol, `扫描完成：${body ? body.name + '方向无新信号' : '空域干净'}。`, 'info');
  } else {
    showBanner(ui, `扫描命中：发现 ${found} 处遗迹信号`);
    sounds.discovery();
  }
}

function damageShip(game, ui, sounds, amount, what) {
  const s = game.state;
  s.hull = Math.max(0, s.hull - amount);
  game.ship.hitFlash = 1;
  game.hitCooldown = 1.2;
  sounds.thud();
  addLog(ui, s.sol, `${what}！船体 -${amount}，剩余 ${Math.round(s.hull)}。`, 'bad');
  if (s.hull <= 0) endRun(game, ui, sounds, false, '船体解体。拾星号成了星系里又一处残骸。');
}

function allObjectivesDone(s) {
  return OBJECTIVES.every((o) => o.done(s));
}

function endRun(game, ui, sounds, won, cause) {
  game.phase = won ? 'won' : 'lost';
  game.state.cause = cause;
  sounds.stopThrust();
  if (won) sounds.win(); else sounds.lose();
  const s = game.state;
  const lines = [
    `得分 ${game.score()}：勘测 ${s.surveyedPlanets.size + s.surveyedStations.size} 处，发现遗物 ${s.relicsFound.size}/3`,
    `矿石 ${s.ore} · 数据 ${s.data} · 用时第 ${Math.min(s.sol, TUNING.missionSols)} 天`,
    won ? '星图已绘完，遗物已带回。烛龙星系从此有了名字。' : cause,
    '按 R 再来一局',
  ];
  showEnd(ui, won, lines);
  addLog(ui, s.sol, won ? '任务完成：拾星号回家了。' : `任务失败：${cause}`, won ? 'good' : 'bad');
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

// ---- 截图摆拍：?shot=1..4，用游戏自己的状态机摆出四张真实渲染帧 ----
// 不是伪造画面：同一套物理/渲染/日志，只是把飞船与进度预置到局中时刻再定格。

export function applyShotPreset(game, ui, n) {
  const s = game.state;
  const world = game.world;
  const byId = (id) => world.planets.find((p) => p.id === id) ?? world.stations.find((t) => t.id === id);
  const log = (text, kind) => addLog(ui, s.sol, text, kind);

  game.phase = 'playing';
  hideStart(ui);
  game.frozen = true; // 定格：渲染继续，模拟停住

  if (n === 1) {
    // 封面：云鲸环带旁，扫描波正扩散，日志已有发现。
    const yunjing = byId('yunjing');
    game.ship.x = yunjing.x - 620; game.ship.y = yunjing.y - 260;
    game.ship.vx = 120; game.ship.vy = 40; game.ship.angle = -0.5;
    game.ship.thrusting = true;
    seedTrail(game.ship);
    s.fuel = 72; s.energy = 88; s.ore = 64; s.data = 30;
    s.sol = 3;
    byId('rongyan').surveyed = true; s.surveyedPlanets.add('rongyan');
    byId('taiyuan').surveyed = true; s.surveyedPlanets.add('taiyuan');
    world.relics[1].discovered = true;
    log('扫描发现：霜镜方尖碑——冰层里竖着发光的碑。', 'good');
    log('苔原勘测完成：古河道沉积层取样，数据 +22。', 'good');
    log('熔炉岩勘测完成：裂谷矿脉裸露，矿石 +46。', 'good');
    log('第 3 天。剩余 9 天，省着点油。', 'info');
    game.scan = { active: true, age: 0.55, duration: 1.2, radius: TUNING.scanRadius, x: game.ship.x, y: game.ship.y };
    game.camera = { x: game.ship.x, y: game.ship.y, zoom: 0.8 };
    showBanner(ui, '扫描命中：发现 1 处遗迹信号', 60000);
  } else if (n === 2) {
    // 近景：熔炉岩表面勘测读条 65%。
    const p = byId('rongyan');
    game.ship.x = p.x; game.ship.y = p.y - p.radius - 110;
    game.ship.vx = 8; game.ship.vy = 4; game.ship.angle = Math.PI / 2;
    s.fuel = 58; s.energy = 64; s.ore = 46; s.data = 8; s.sol = 2;
    game.dockTarget = p;
    game.survey = { active: true, progress: 0.65, target: p, x: p.x, y: p.y - p.radius - 40 };
    log('靠近熔炉岩：再贴近一点即可勘测', 'info');
    log('扫描完成：熔炉岩方向无新信号。', 'info');
    game.camera = { x: game.ship.x, y: game.ship.y + 60, zoom: 1.35 };
  } else if (n === 3) {
    // 残阳站：遗物入手横幅 + 数据大涨。
    const station = byId('canyang');
    game.ship.x = station.x - 130; game.ship.y = station.y - 60;
    game.ship.vx = 10; game.ship.vy = 0; game.ship.angle = 0.3;
    s.fuel = 41; s.energy = 70; s.ore = 70; s.data = 64; s.sol = 5;
    byId('rongyan').surveyed = true; s.surveyedPlanets.add('rongyan');
    byId('taiyuan').surveyed = true; s.surveyedPlanets.add('taiyuan');
    byId('yunjing').surveyed = true; s.surveyedPlanets.add('yunjing');
    station.surveyed = true; s.surveyedStations.add('canyang');
    world.relics[0].discovered = true; world.relics[0].found = true; s.relicsFound.add('relic-rongyan');
    log('发现遗迹：熔炉岩碑——一块刻满星图的黑石，遗物 +1。', 'good');
    log('残阳站勘测完成：黑匣子破译，数据 +34。', 'good');
    log('云鲸勘测完成：风暴眼光谱分析，数据 +30。', 'good');
    game.camera = { x: station.x - 40, y: station.y, zoom: 1.1 };
    showBanner(ui, '遗物入手：熔炉岩碑（1/3）', 60000);
  } else {
    // 终局：任务完成结算屏 + 满格日志。
    const home = byId('chenxi');
    game.ship.x = home.x + 160; game.ship.y = home.y + 40;
    s.fuel = 100; s.energy = 92; s.hull = 100; s.ore = 118; s.data = 96; s.sol = 9;
    for (const p of world.planets) { p.surveyed = true; s.surveyedPlanets.add(p.id); }
    for (const t of world.stations) { t.surveyed = true; s.surveyedStations.add(t.id); }
    for (const r of world.relics) { r.discovered = true; r.found = true; s.relicsFound.add(r.id); }
    s.returnedHome = true;
    game.camera = { x: game.ship.x - 200, y: game.ship.y, zoom: 0.9 };
    log('任务完成：拾星号回家了。', 'good');
    log('全部目标完成！返回晨曦站复命。', 'good');
    log('发现遗迹：漂浮残骸——船壳上刻着与星碑同源的纹路，遗物 +1。', 'good');
    log('霜镜勘测完成：冰芯钻取，燃料 +30。', 'good');
    endRun(game, ui, { stopThrust() {}, win() {}, lose() {} }, true, '');
    game.frozen = true;
  }
}

function seedTrail(ship) {
  for (let i = 0; i < 26; i++) {
    const back = 18 + i * 7;
    ship.trail.push({
      x: ship.x - Math.cos(ship.angle) * back,
      y: ship.y - Math.sin(ship.angle) * back,
      vx: 0, vy: 0,
      life: 0.45 - i * 0.012, maxLife: 0.45,
      size: 2.5 + (i % 4),
    });
  }
}
