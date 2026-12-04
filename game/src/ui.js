// ui.js — 舰桥界面：顶栏资源、任务清单、发现日志、横幅与结算屏。
// 只读写 DOM，不碰物理与渲染。

import { OBJECTIVES, SHIP, STRINGS, TUNING } from './config.js';

export function createUI() {
  const $ = (id) => document.getElementById(id);
  return {
    fuelBar: $('fuel-bar'), fuelText: $('fuel-text'),
    energyBar: $('energy-bar'), energyText: $('energy-text'),
    hullBar: $('hull-bar'), hullText: $('hull-text'),
    oreText: $('ore-text'), dataText: $('data-text'),
    relicText: $('relic-text'), solText: $('sol-text'), scoreText: $('score-text'),
    objectivesList: $('objectives-list'),
    logList: $('log-list'),
    prompt: $('prompt'), banner: $('banner'),
    startScreen: $('start-screen'), endScreen: $('end-screen'),
    endTitle: $('end-title'), endStats: $('end-stats'),
    startButton: $('start-button'), restartButton: $('restart-button'),
    muteButton: $('mute-button'),
    speedText: $('speed-text'),
  };
}

export function renderHUD(ui, game) {
  const s = game.state;
  setBar(ui.fuelBar, s.fuel);
  ui.fuelText.textContent = `${Math.round(s.fuel)} / ${TUNING.fuelMax}`;
  setBar(ui.energyBar, s.energy);
  ui.energyText.textContent = `${Math.round(s.energy)} / ${TUNING.energyMax}`;
  setBar(ui.hullBar, s.hull);
  ui.hullText.textContent = `${Math.round(s.hull)} / ${TUNING.hullMax}`;
  ui.oreText.textContent = String(s.ore);
  ui.dataText.textContent = String(s.data);
  ui.relicText.textContent = `${s.relicsFound.size} / 3`;
  ui.solText.textContent = `第 ${s.sol} / ${TUNING.missionSols} 天`;
  ui.scoreText.textContent = String(game.score());
  const speed = Math.hypot(game.ship.vx, game.ship.vy);
  ui.speedText.textContent = `航速 ${Math.round(speed)}`;

  // 任务清单：逐项打勾。
  const items = OBJECTIVES.map((o) => {
    const done = o.done(s);
    return `<li class="${done ? 'done' : ''}">${done ? '✓' : '○'} ${o.label}</li>`;
  }).join('');
  ui.objectivesList.innerHTML = items;

  // 靠近可勘测目标时的提示。
  if (game.phase === 'playing' && game.dockTarget) {
    const t = game.dockTarget;
    const label = t.kind === 'home' ? '停靠补给' : `勘测 ${t.name}`;
    const done = t.surveyed;
    ui.prompt.textContent = done
      ? (t.kind === 'home' ? '已停靠晨曦站：燃料已满，船体已修复' : `${t.name} 已勘测`)
      : `按住 E：${label}（保持低速靠近）`;
    ui.prompt.classList.add('show');
  } else if (game.phase === 'playing' && game.nearestHint) {
    ui.prompt.textContent = game.nearestHint;
    ui.prompt.classList.add('show');
  } else {
    ui.prompt.classList.remove('show');
  }
}

function setBar(el, value) {
  const pct = Math.max(0, Math.min(100, value));
  el.style.width = `${pct}%`;
  el.classList.toggle('low', pct < 25);
}

export function addLog(ui, sol, text, kind = 'info') {
  const li = document.createElement('li');
  li.className = kind;
  li.textContent = `第${sol}天 · ${text}`;
  ui.logList.prepend(li);
  while (ui.logList.children.length > 9) ui.logList.lastChild.remove();
}

export function showBanner(ui, text, ms = 3400) {
  ui.banner.textContent = text;
  ui.banner.classList.add('show');
  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => ui.banner.classList.remove('show'), ms);
}

export function showStart(ui) {
  ui.startScreen.classList.remove('hidden');
  ui.endScreen.classList.add('hidden');
}

export function hideStart(ui) {
  ui.startScreen.classList.add('hidden');
}

export function showEnd(ui, won, lines) {
  ui.endTitle.textContent = won ? '任务完成：回家了，拾星号' : '任务失败';
  ui.endStats.innerHTML = lines.map((l) => `<li>${l}</li>`).join('');
  ui.endScreen.classList.remove('hidden');
}

export function hideEnd(ui) {
  ui.endScreen.classList.add('hidden');
}

export function buildStartScreen(ui) {
  document.getElementById('game-title').textContent = STRINGS.title;
  document.getElementById('game-subtitle').textContent = STRINGS.subtitle;
  document.getElementById('game-brief').textContent = SHIP.blurb;
  document.getElementById('game-controls').textContent = STRINGS.startHint;
}
