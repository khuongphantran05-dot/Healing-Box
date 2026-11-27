/**
 * Healing Box — Pixel Art Panda Clock Controller (Pure Keyboard Edition)
 * - Procedural low-res pixel renderer for Giant Panda eyes (96x44 pixel grid)
 * - Procedural pixel-block digital clock in Vietnam Time (Asia/Ho_Chi_Minh, GMT+7)
 * - 5-second inactivity auto-hide menu for a complete full-screen display
 * - 100% Arrow Keys (Up, Down, Left, Right) + Enter navigation on Clock Menu & Big Game Button
 */
(() => {
  'use strict';

  const IDLE_TIMEOUT_MS = 5000;
  const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

  const PANDA_GRID_W = 96;
  const PANDA_GRID_H = 44;
  const PANDA_SCALE = 6;

  const CLOCK_GRID_W = 63;
  const CLOCK_GRID_H = 14;
  const CLOCK_SCALE = 8;

  const PALETTES = {
    panda: {
      patchBorder: '#0d0f14',
      patchFill: '#181b24',
      patchShade: '#262b38',
      sclera: '#ffffff',
      scleraShade: '#dce2ec',
      iris: '#181b24',
      pupil: '#07080c',
      sparkle: '#ffffff',
      blush: '#f28ca3',
      digitMain: '#181a22',
      digitShadow: 'rgba(24, 26, 34, 0.16)',
      digitSec: '#d91e2a',
      digitGhost: 'rgba(24, 26, 34, 0.055)',
      barFill: '#181a22',
      barTrack: 'rgba(24, 26, 34, 0.18)',
    },
    oled: {
      patchBorder: '#364156',
      patchFill: '#1d2433',
      patchShade: '#283146',
      sclera: '#f8fafc',
      scleraShade: '#cbd5e1',
      iris: '#0f141f',
      pupil: '#04060a',
      sparkle: '#ffffff',
      blush: '#fb7185',
      digitMain: '#f1f5f9',
      digitShadow: 'rgba(94, 234, 212, 0.18)',
      digitSec: '#5eead4',
      digitGhost: 'rgba(148, 163, 184, 0.07)',
      barFill: '#5eead4',
      barTrack: 'rgba(148, 163, 184, 0.22)',
    },
    gameboy: {
      patchBorder: '#0f2416',
      patchFill: '#183422',
      patchShade: '#284c34',
      sclera: '#dce6c8',
      scleraShade: '#b5c49a',
      iris: '#132b1b',
      pupil: '#0a190f',
      sparkle: '#eef5df',
      blush: '#5c7a58',
      digitMain: '#132b1b',
      digitShadow: 'rgba(19, 43, 27, 0.2)',
      digitSec: '#24472f',
      digitGhost: 'rgba(19, 43, 27, 0.08)',
      barFill: '#132b1b',
      barTrack: 'rgba(19, 43, 27, 0.22)',
    },
  };

  const DIGIT_SEGMENTS = {
    '0': [1, 1, 1, 1, 1, 1, 0],
    '1': [0, 1, 1, 0, 0, 0, 0],
    '2': [1, 1, 0, 1, 1, 0, 1],
    '3': [1, 1, 1, 1, 0, 0, 1],
    '4': [0, 1, 1, 0, 0, 1, 1],
    '5': [1, 0, 1, 1, 0, 1, 1],
    '6': [1, 0, 1, 1, 1, 1, 1],
    '7': [1, 1, 1, 0, 0, 0, 0],
    '8': [1, 1, 1, 1, 1, 1, 1],
    '9': [1, 1, 1, 1, 0, 1, 1],
  };

  const ALLOWED_MOTIONS = ['sway', 'playful', 'calm'];
  const MOTION_LABELS = {
    sway: 'MẮT: QUA LẠI',
    playful: 'MẮT: TINH NGHỊCH',
    calm: 'MẮT: CHẬM DỊU',
  };

  const body = document.body;
  const pandaCanvas = document.getElementById('pandaCanvas');
  const clockCanvas = document.getElementById('clockCanvas');
  const idlePixelBar = document.getElementById('idlePixelBar');
  const pandaCtx = pandaCanvas.getContext('2d');
  const clockCtx = clockCanvas.getContext('2d');
  const idleBarCtx = idlePixelBar.getContext('2d');

  pandaCtx.imageSmoothingEnabled = false;
  clockCtx.imageSmoothingEnabled = false;
  idleBarCtx.imageSmoothingEnabled = false;

  const periodBadge = document.getElementById('periodBadge');
  const srTimeText = document.getElementById('srTimeText');
  const dateText = document.getElementById('dateText');
  const hudMiniClock = document.getElementById('hudMiniClock');
  const bottomMenuStack = document.getElementById('bottomMenuStack');
  const controlMenu = document.getElementById('controlMenu');
  const idleCountdownText = document.getElementById('idleCountdownText');

  const btnMotion = document.getElementById('btnMotion');
  const btnFormat = document.getElementById('btnFormat');
  const btnDate = document.getElementById('btnDate');
  const btnGrid = document.getElementById('btnGrid');
  const btnFullscreen = document.getElementById('btnFullscreen');
  const btnOpenGame = document.getElementById('btnOpenGame');

  const topToolbarButtons = Array.from(controlMenu.querySelectorAll('button[data-action]'));

  const state = {
    theme: 'panda',
    is24Hour: true,
    showDate: true,
    showGrid: true,
    motionIndex: 0,
    isIdle: false,
    lastActivityAt: performance.now(),
    lastClockKey: '',
    lastPandaKey: '',

    // 2D Keyboard Cursor on Clock Menu:
    // menuRow = 0 -> topToolbarButtons[menuCol]
    // menuRow = 1 -> btnOpenGame (Big Red Game Mode Button)
    menuRow: 1,
    menuCol: 0,

    currentGazeX: 0,
    currentGazeY: 0,
    nextBlinkAt: performance.now() + 2500,
    blinkStartAt: -1,
    blinkDurationMs: 210,
    happyUntil: -1,
    nextPlayfulAt: performance.now() + 4500,
    playfulTargetX: 0,
  };

  const formatter24 = new Intl.DateTimeFormat('en-GB', {
    timeZone: VN_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const formatter12 = new Intl.DateTimeFormat('en-US', {
    timeZone: VN_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const dateFormatterVN = new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIMEZONE,
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  function isClockMode() {
    return body.getAttribute('data-mode') !== 'game';
  }

  function renderClockMenuFocus() {
    topToolbarButtons.forEach((btn, idx) => {
      btn.classList.toggle('is-kb-focus', state.menuRow === 0 && idx === state.menuCol);
    });
    btnOpenGame.classList.toggle('is-kb-focus', state.menuRow === 1);
  }

  function putPixel(ctx, x, y, scale, color) {
    if (x < 0 || y < 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(x * scale, y * scale, scale, scale);
  }

  function getPatchLayer(px, py, cx, cy, tiltRad) {
    const dx = px - cx;
    const dy = py - cy;
    const cosA = Math.cos(tiltRad);
    const sinA = Math.sin(tiltRad);

    const lx = dx * cosA + dy * sinA;
    const ly = -dx * sinA + dy * cosA;

    const rx = 10.6 + Math.max(-2.2, ly * 0.16);
    const ry = 13.4;
    const dist = (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry);

    if (dist > 1.0) return 0;
    if (dist > 0.84) return 1;
    if (ly > 5.5 && dist > 0.56) return 2;
    return 3;
  }

  function drawPixelPandaEye(side, patchCx, patchCy, scleraDx, scleraDy, pupilDx, pupilDy, blinkStep, isHappy, pal) {
    const tiltRad = (side === 'left' ? 25 : -25) * (Math.PI / 180);

    const minX = Math.max(0, patchCx - 16);
    const maxX = Math.min(PANDA_GRID_W - 1, patchCx + 16);
    const minY = Math.max(0, patchCy - 16);
    const maxY = Math.min(PANDA_GRID_H - 1, patchCy + 16);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const layer = getPatchLayer(x, y, patchCx, patchCy, tiltRad);
        if (layer === 1) putPixel(pandaCtx, x, y, PANDA_SCALE, pal.patchBorder);
        else if (layer === 2) putPixel(pandaCtx, x, y, PANDA_SCALE, pal.patchShade);
        else if (layer === 3) putPixel(pandaCtx, x, y, PANDA_SCALE, pal.patchFill);
      }
    }

    const eyeBaseX = patchCx + (side === 'left' ? 1 : -1);
    const eyeBaseY = patchCy;

    if (isHappy) {
      const arcOffsets = [
        [-4, 1], [-3, 0], [-2, -1], [-1, -2], [0, -2], [1, -2], [2, -1], [3, 0], [4, 1],
        [-4, 2], [-3, 1], [-2, 0], [-1, -1], [0, -1], [1, -1], [2, 0], [3, 1], [4, 2],
      ];
      for (const [ox, oy] of arcOffsets) {
        putPixel(pandaCtx, eyeBaseX + ox, eyeBaseY + oy, PANDA_SCALE, pal.sclera);
      }
      return;
    }

    const scX = eyeBaseX + scleraDx;
    const scY = eyeBaseY + scleraDy;

    if (blinkStep >= 2) {
      for (let ox = -5; ox <= 5; ox++) {
        const curveY = Math.abs(ox) >= 4 ? 1 : 0;
        putPixel(pandaCtx, scX + ox, scY + curveY, PANDA_SCALE, pal.sclera);
      }
      return;
    }

    const rxSclera = 5.6;
    const rySclera = blinkStep === 1 ? 3.1 : 6.2;
    const puCenterX = scX + pupilDx;
    const puCenterY = scY + pupilDy;

    for (let oy = -7; oy <= 7; oy++) {
      for (let ox = -6; ox <= 6; ox++) {
        const normSclera = (ox * ox) / (rxSclera * rxSclera) + (oy * oy) / (rySclera * rySclera);
        if (normSclera > 1.0) continue;

        const px = scX + ox;
        const py = scY + oy;
        const pdx = px - puCenterX;
        const pdy = py - puCenterY;
        const pupilDist = (pdx * pdx) / 12.2 + (pdy * pdy) / 13.8;

        if (pupilDist <= 1.0) {
          if ((pdx === -2 || pdx === -1) && (pdy === -2 || pdy === -1)) {
            putPixel(pandaCtx, px, py, PANDA_SCALE, pal.sparkle);
          } else if (pdx === 2 && pdy === 2) {
            putPixel(pandaCtx, px, py, PANDA_SCALE, pal.sparkle);
          } else if (pupilDist <= 0.45) {
            putPixel(pandaCtx, px, py, PANDA_SCALE, pal.pupil);
          } else {
            putPixel(pandaCtx, px, py, PANDA_SCALE, pal.iris);
          }
        } else {
          const isTopEdge = oy <= -rySclera + 1.1;
          putPixel(pandaCtx, px, py, PANDA_SCALE, isTopEdge ? pal.scleraShade : pal.sclera);
        }
      }
    }
  }

  function drawPixelBlush(cx, cy, pal) {
    const blushPattern = [
      [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0],
      [-3, 1], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 1],
      [-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2],
    ];
    for (const [ox, oy] of blushPattern) {
      if (Math.abs(ox) === 3 && (ox + oy) % 2 !== 0) continue;
      putPixel(pandaCtx, cx + ox, cy + oy, PANDA_SCALE, pal.blush);
    }
  }

  function updatePandaEyes(nowMs) {
    const mode = ALLOWED_MOTIONS[state.motionIndex];
    let targetX = 0;
    let targetY = 0;

    if (mode === 'sway') {
      const phase = (nowMs / 3600) * Math.PI * 2;
      const rawSin = Math.sin(phase);
      targetX = Math.sign(rawSin) * Math.pow(Math.abs(rawSin), 0.75);
      targetY = Math.cos(phase * 2) * 0.18;
    } else if (mode === 'playful') {
      if (nowMs >= state.nextPlayfulAt) {
        const targets = [-1, -0.65, 0, 0.65, 1];
        state.playfulTargetX = targets[Math.floor(Math.random() * targets.length)];
        state.nextPlayfulAt = nowMs + 1000 + Math.random() * 1400;
        if (Math.random() < 0.25) {
          state.happyUntil = nowMs + 950;
        }
      }
      targetX = state.playfulTargetX;
      targetY = Math.sin(nowMs / 600) * 0.2;
    } else if (mode === 'calm') {
      const phase = (nowMs / 6800) * Math.PI * 2;
      targetX = Math.sin(phase) * 0.68;
      targetY = 0.12;
    }

    state.currentGazeX += (targetX - state.currentGazeX) * 0.12;
    state.currentGazeY += (targetY - state.currentGazeY) * 0.12;

    if (state.blinkStartAt < 0 && nowMs >= state.nextBlinkAt) {
      state.blinkStartAt = nowMs;
    }

    let blinkStep = 0;
    if (state.blinkStartAt >= 0) {
      const p = (nowMs - state.blinkStartAt) / state.blinkDurationMs;
      if (p >= 1) {
        state.blinkStartAt = -1;
        const quickDouble = Math.random() < 0.16;
        state.nextBlinkAt = nowMs + (quickDouble ? 210 : 3300 + Math.random() * 2700);
      } else if (p < 0.28 || p > 0.72) {
        blinkStep = 1;
      } else {
        blinkStep = 2;
      }
    }

    const patchDx = Math.round(state.currentGazeX * 2);
    const patchDy = Math.round(state.currentGazeY * 1);
    const scleraDx = Math.round(state.currentGazeX * 3);
    const scleraDy = Math.round(state.currentGazeY * 1.5);
    const pupilDx = Math.round(state.currentGazeX * 2.4);
    const pupilDy = Math.round(state.currentGazeY * 1.4);
    const blushDx = Math.round(state.currentGazeX * 1);
    const isHappy = mode === 'playful' && nowMs < state.happyUntil;

    const frameKey = `${state.theme}:${patchDx},${patchDy}:${scleraDx},${scleraDy}:${pupilDx},${pupilDy}:${blinkStep}:${isHappy}`;
    if (frameKey === state.lastPandaKey) {
      return;
    }
    state.lastPandaKey = frameKey;

    const pal = PALETTES[state.theme];
    pandaCtx.clearRect(0, 0, pandaCanvas.width, pandaCanvas.height);

    drawPixelBlush(15 + blushDx, 35 + patchDy, pal);
    drawPixelBlush(80 + blushDx, 35 + patchDy, pal);

    drawPixelPandaEye('left', 30 + patchDx, 21 + patchDy, scleraDx, scleraDy, pupilDx, pupilDy, blinkStep, isHappy, pal);
    drawPixelPandaEye('right', 65 + patchDx, 21 + patchDy, scleraDx, scleraDy, pupilDx, pupilDy, blinkStep, isHappy, pal);
  }

  function drawPixelDigit(char, ox, oy, activeColor, ghostColor, shadowColor) {
    const segs = DIGIT_SEGMENTS[char] || DIGIT_SEGMENTS['0'];
    const segRects = [
      [1, 0, 5, 2],
      [5, 1, 2, 4],
      [5, 7, 2, 4],
      [1, 10, 5, 2],
      [0, 7, 2, 4],
      [0, 1, 2, 4],
      [1, 5, 5, 2],
    ];

    for (let s = 0; s < 7; s++) {
      if (segs[s]) continue;
      const [rx, ry, rw, rh] = segRects[s];
      for (let dy = 0; dy < rh; dy++) {
        for (let dx = 0; dx < rw; dx++) {
          putPixel(clockCtx, ox + rx + dx, oy + ry + dy, CLOCK_SCALE, ghostColor);
        }
      }
    }

    for (let s = 0; s < 7; s++) {
      if (!segs[s]) continue;
      const [rx, ry, rw, rh] = segRects[s];
      for (let dy = 0; dy < rh; dy++) {
        for (let dx = 0; dx < rw; dx++) {
          putPixel(clockCtx, ox + rx + dx + 1, oy + ry + dy + 1, CLOCK_SCALE, shadowColor);
        }
      }
    }

    for (let s = 0; s < 7; s++) {
      if (!segs[s]) continue;
      const [rx, ry, rw, rh] = segRects[s];
      for (let dy = 0; dy < rh; dy++) {
        for (let dx = 0; dx < rw; dx++) {
          putPixel(clockCtx, ox + rx + dx, oy + ry + dy, CLOCK_SCALE, activeColor);
        }
      }
    }
  }

  function drawPixelColon(ox, oy, visible, color, ghostColor) {
    const fill = visible ? color : ghostColor;
    for (const cy of [oy + 3, oy + 7]) {
      putPixel(clockCtx, ox, cy, CLOCK_SCALE, fill);
      putPixel(clockCtx, ox + 1, cy, CLOCK_SCALE, fill);
      putPixel(clockCtx, ox, cy + 1, CLOCK_SCALE, fill);
      putPixel(clockCtx, ox + 1, cy + 1, CLOCK_SCALE, fill);
    }
  }

  function updateVietnamPixelClock() {
    const now = new Date();
    const activeFormatter = state.is24Hour ? formatter24 : formatter12;
    const parts = activeFormatter.formatToParts(now);

    let hh = '00';
    let mm = '00';
    let ss = '00';
    let dayPeriod = '';

    for (const part of parts) {
      if (part.type === 'hour') hh = part.value.padStart(2, '0');
      else if (part.type === 'minute') mm = part.value.padStart(2, '0');
      else if (part.type === 'second') ss = part.value.padStart(2, '0');
      else if (part.type === 'dayPeriod') dayPeriod = part.value.toUpperCase();
    }

    if (hudMiniClock) {
      hudMiniClock.textContent = `VN ${hh}:${mm}:${ss}`;
    }

    if (!isClockMode()) {
      return;
    }

    const colonLit = now.getMilliseconds() < 650;
    const renderKey = `${state.theme}:${hh}:${mm}:${ss}:${colonLit}:${dayPeriod}:${state.is24Hour}`;
    if (renderKey === state.lastClockKey) {
      return;
    }
    state.lastClockKey = renderKey;

    const pal = PALETTES[state.theme];
    clockCtx.clearRect(0, 0, clockCanvas.width, clockCanvas.height);

    drawPixelDigit(hh[0], 0, 1, pal.digitMain, pal.digitGhost, pal.digitShadow);
    drawPixelDigit(hh[1], 9, 1, pal.digitMain, pal.digitGhost, pal.digitShadow);
    drawPixelColon(19, 1, colonLit, pal.digitMain, pal.digitGhost);
    drawPixelDigit(mm[0], 23, 1, pal.digitMain, pal.digitGhost, pal.digitShadow);
    drawPixelDigit(mm[1], 32, 1, pal.digitMain, pal.digitGhost, pal.digitShadow);
    drawPixelColon(42, 1, colonLit, pal.digitMain, pal.digitGhost);
    drawPixelDigit(ss[0], 46, 1, pal.digitSec, pal.digitGhost, pal.digitShadow);
    drawPixelDigit(ss[1], 55, 1, pal.digitSec, pal.digitGhost, pal.digitShadow);

    srTimeText.textContent = `${hh}:${mm}:${ss}`;

    if (state.is24Hour) {
      periodBadge.classList.add('is-hidden');
    } else {
      periodBadge.textContent = dayPeriod === 'AM' ? 'SA' : 'CH';
      periodBadge.classList.remove('is-hidden');
    }

    const formattedDate = dateFormatterVN.format(now);
    dateText.textContent = `${formattedDate} • GIỜ VIỆT NAM (GMT+7)`;
  }

  function drawIdlePixelBar(remainingRatio) {
    const pal = PALETTES[state.theme];
    idleBarCtx.clearRect(0, 0, idlePixelBar.width, idlePixelBar.height);
    const totalBlocks = 10;
    const activeBlocks = Math.ceil(remainingRatio * totalBlocks);

    for (let i = 0; i < totalBlocks; i++) {
      idleBarCtx.fillStyle = i < activeBlocks ? pal.barFill : pal.barTrack;
      idleBarCtx.fillRect(i * 8, 1, 6, 8);
    }
  }

  function registerActivity(nowMs = performance.now()) {
    state.lastActivityAt = nowMs;
    if (state.isIdle) {
      state.isIdle = false;
      body.classList.remove('is-idle');
      bottomMenuStack.setAttribute('aria-hidden', 'false');
    }
  }

  function enterIdleScreenMode() {
    if (!isClockMode()) return;
    if (!state.isIdle) {
      state.isIdle = true;
      body.classList.add('is-idle');
      bottomMenuStack.setAttribute('aria-hidden', 'true');
    }
  }

  function updateIdleTimer(nowMs) {
    if (!isClockMode() || state.isIdle) {
      return;
    }

    const elapsed = nowMs - state.lastActivityAt;
    if (elapsed >= IDLE_TIMEOUT_MS) {
      enterIdleScreenMode();
      return;
    }

    const remainingMs = Math.max(0, IDLE_TIMEOUT_MS - elapsed);
    idleCountdownText.textContent = `ẨN SAU ${(remainingMs / 1000).toFixed(1)}S`;
    drawIdlePixelBar(remainingMs / IDLE_TIMEOUT_MS);
  }

  function tick(nowMs) {
    updateVietnamPixelClock();
    if (isClockMode()) {
      updateIdleTimer(nowMs);
      updatePandaEyes(nowMs);
    }
    window.requestAnimationFrame(tick);
  }

  function setTheme(themeKey) {
    if (!Object.prototype.hasOwnProperty.call(PALETTES, themeKey)) {
      return;
    }
    state.theme = themeKey;
    body.setAttribute('data-theme', themeKey);
    const buttons = controlMenu.querySelectorAll('[data-action="theme"]');
    for (const btn of buttons) {
      btn.classList.toggle('is-active', btn.getAttribute('data-value') === themeKey);
    }
    state.lastClockKey = '';
    state.lastPandaKey = '';
  }

  function executeToolbarButton(button) {
    if (!button) return;
    const action = button.getAttribute('data-action');

    if (action === 'hide-now') {
      enterIdleScreenMode();
      return;
    }

    if (action === 'theme') {
      setTheme(button.getAttribute('data-value') || '');
    } else if (action === 'motion') {
      state.motionIndex = (state.motionIndex + 1) % ALLOWED_MOTIONS.length;
      btnMotion.textContent = MOTION_LABELS[ALLOWED_MOTIONS[state.motionIndex]];
      state.happyUntil = -1;
    } else if (action === 'toggle-format') {
      state.is24Hour = !state.is24Hour;
      btnFormat.textContent = state.is24Hour ? '24H' : '12H';
      btnFormat.classList.toggle('is-active', !state.is24Hour);
      state.lastClockKey = '';
    } else if (action === 'toggle-date') {
      state.showDate = !state.showDate;
      body.setAttribute('data-show-date', state.showDate ? 'true' : 'false');
      btnDate.classList.toggle('is-active', state.showDate);
    } else if (action === 'toggle-grid') {
      state.showGrid = !state.showGrid;
      body.setAttribute('data-grid', state.showGrid ? 'on' : 'off');
      btnGrid.classList.toggle('is-active', state.showGrid);
    } else if (action === 'fullscreen') {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  }

  function openGameMode() {
    body.classList.remove('is-idle');
    body.setAttribute('data-mode', 'game');
    window.dispatchEvent(new CustomEvent('healingbox:enter-game'));
  }

  // Return from Game Mode back to Clock Mode
  window.addEventListener('healingbox:exit-game', () => {
    body.setAttribute('data-mode', 'clock');
    state.lastClockKey = '';
    state.lastPandaKey = '';
    state.menuRow = 1;
    renderClockMenuFocus();
    registerActivity();
  });

  // Pure Arrow Keys + Enter Controller for Clock Mode!
  window.addEventListener('keydown', (event) => {
    if (!isClockMode()) return;

    // If screen was in 5s complete-screen idle mode, first keypress wakes up the menu cleanly
    if (state.isIdle) {
      event.preventDefault();
      registerActivity();
      renderClockMenuFocus();
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      enterIdleScreenMode();
      return;
    }

    registerActivity();

    if (event.code === 'ArrowLeft') {
      event.preventDefault();
      if (state.menuRow === 0) {
        state.menuCol = (state.menuCol + topToolbarButtons.length - 1) % topToolbarButtons.length;
      } else {
        state.menuRow = 0;
      }
      renderClockMenuFocus();
    } else if (event.code === 'ArrowRight') {
      event.preventDefault();
      if (state.menuRow === 0) {
        state.menuCol = (state.menuCol + 1) % topToolbarButtons.length;
      } else {
        state.menuRow = 0;
      }
      renderClockMenuFocus();
    } else if (event.code === 'ArrowUp' || event.code === 'ArrowDown') {
      event.preventDefault();
      state.menuRow = state.menuRow === 0 ? 1 : 0;
      renderClockMenuFocus();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (state.menuRow === 1) {
        openGameMode();
      } else {
        executeToolbarButton(topToolbarButtons[state.menuCol]);
      }
    }
  });

  document.addEventListener('fullscreenchange', () => {
    const isFs = Boolean(document.fullscreenElement);
    btnFullscreen.classList.toggle('is-active', isFs);
    btnFullscreen.textContent = isFs ? 'THOÁT FULL' : 'TOÀN MÀN';
  });

  renderClockMenuFocus();
  updateVietnamPixelClock();
  updatePandaEyes(performance.now());
  window.requestAnimationFrame(tick);
})();
