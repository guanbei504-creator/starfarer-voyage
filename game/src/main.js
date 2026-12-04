// main.js — 启动：建游戏、接输入、跑主循环、处理 ?shot= 摆拍参数。
// 唯一知道 DOM 入口的文件；逻辑全在别的模块里。

import { applyShotPreset, createGame, frame, startRun } from './game.js';
import { bindInput, createInput } from './input.js';
import { createUI, hideEnd, hideStart } from './ui.js';

const canvas = document.getElementById('view');
const ui = createUI();
const input = createInput();
const { game, renderer, sounds } = createGame(canvas, ui, input);

bindInput(input, canvas, {
  onCanvasClick: () => {
    sounds.unlock();
    if (game.phase === 'playing') input.scanPressed = true;
  },
});

ui.startButton.addEventListener('click', () => {
  sounds.unlock();
  input.scanPressed = false;
  startRun(game, ui);
});
ui.restartButton.addEventListener('click', () => {
  sounds.unlock();
  startRun(game, ui);
});
ui.muteButton.addEventListener('click', () => {
  game.muted = sounds.toggleMute();
  ui.muteButton.textContent = game.muted ? '🔇 已静音 (M)' : '🔊 音效开 (M)';
});
canvas.addEventListener('pointerdown', () => sounds.unlock());

// ?shot=1..4：截图摆拍。同一套代码、同一帧渲染，只是预置了局中状态。
const shotParam = new URLSearchParams(location.search).get('shot');
const shot = shotParam ? parseInt(shotParam, 10) : 0;
if (shot >= 1 && shot <= 4) {
  document.body.classList.add('shot-mode');
  applyShotPreset(game, ui, shot);
  if (shot !== 4) { hideEnd(ui); hideStart(ui); }
}

let last = performance.now();
function loop(now) {
  const dt = (now - last) / 1000;
  last = now;
  try {
    frame(game, renderer, sounds, ui, input, dt);
  } catch (err) {
    // 画面不能黑：报错写进标题栏，方便无头自测抓到。
    document.title = `星渊远航 · 错误：${err.message}`;
    throw err;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
