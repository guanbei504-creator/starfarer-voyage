// input.js — 键盘 + 鼠标：方向、扫描、勘测、缩放、暂停、静音。
// 只产出“意图”，不直接改游戏状态。

export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    surveyHeld: false,
    scanPressed: false, // 消费型：读一次即清零
    wheelDelta: 0,
    pausePressed: false,
    mutePressed: false,
    restartPressed: false,
    startPressed: false,
    mouse: { x: 0, y: 0 },
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyE: 'surveyHeld',
};

export function bindInput(input, canvas, hooks) {
  const down = (e) => {
    if (e.repeat) return;
    const mapped = KEYMAP[e.code];
    if (mapped) {
      input[mapped] = true;
      e.preventDefault();
    } else if (e.code === 'KeyQ' || e.code === 'Space') {
      input.scanPressed = true;
      e.preventDefault();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      input.pausePressed = true;
    } else if (e.code === 'KeyM') {
      input.mutePressed = true;
    } else if (e.code === 'KeyR') {
      input.restartPressed = true;
    } else if (e.code === 'Enter') {
      input.startPressed = true;
    }
  };
  const up = (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) input[mapped] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.surveyHeld = false;
  });

  canvas.addEventListener('wheel', (e) => {
    input.wheelDelta += e.deltaY;
    e.preventDefault();
  }, { passive: false });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - rect.left;
    input.mouse.y = e.clientY - rect.top;
  });

  // 点击画布 = 扫描（鼠标玩法）；点击按钮由 ui.js 的 hooks 处理。
  canvas.addEventListener('click', () => {
    if (hooks.onCanvasClick) hooks.onCanvasClick();
  });

  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}
