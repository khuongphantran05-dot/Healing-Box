/**
 * Healing Box — Swinburne 4-Term Classroom Brawler (Keyboard-Arcade Edition)
 * - 100% Arrow Keys (Up, Down, Left, Right) + Enter navigation in all game menus (no mouse)
 * - 4 Academic Terms x 5 Subjects (Classroom setting with Student Desks as obstacles)
 * - Collect Boba, Snacks & Healing Clocks -> Transform into BUFF MUSCULAR PANDA with Laptop Smack!
 * - When all Deadlines / Final Exam Boss are defeated, the CLASSROOM DOOR GLOWS & OPENS:
 *   walk through the glowing door to advance to the next stage!
 */
(() => {
  'use strict';

  const WORLD_W = 480;
  const WORLD_H = 270;
  const WALL_LEFT = 16;
  const WALL_RIGHT = 16;
  const WALL_TOP = 38;
  const WALL_BOT = 12;

  // Classroom Exit Door Coordinates (Top-Right Front Wall, matching user's screenshot!)
  const DOOR_X = 410;
  const DOOR_Y = 5;
  const DOOR_W = 28;
  const DOOR_H = 33;
  const DOOR_CENTER_X = DOOR_X + DOOR_W / 2; // 424

  // 4-Term x 5-Subject Curriculum (Clean MÔN 1..MÔN 5, zero subject names)
  const CURRICULUM = [
    {
      termNumber: 1,
      title: 'TERM 1',
      floorLight: '#dfd3be',
      floorDark: '#d2c3aa',
      boardTitle: 'TERM 1',
      subjects: [
        { code: 'MÔN 1', foodGoal: 7, monsters: 5, speedMult: 0.92, boss: false },
        { code: 'MÔN 2', foodGoal: 8, monsters: 6, speedMult: 0.98, boss: false },
        { code: 'MÔN 3', foodGoal: 9, monsters: 7, speedMult: 1.04, boss: false },
        { code: 'MÔN 4', foodGoal: 10, monsters: 8, speedMult: 1.1, boss: false },
        { code: 'MÔN 5', foodGoal: 9, monsters: 4, speedMult: 1.08, boss: true, bossHp: 5, bossTitle: 'BOSS THI CUỐI KÌ' },
      ],
    },
    {
      termNumber: 2,
      title: 'TERM 2',
      floorLight: '#d5dce2',
      floorDark: '#c4ced8',
      boardTitle: 'TERM 2',
      subjects: [
        { code: 'MÔN 1', foodGoal: 9, monsters: 7, speedMult: 1.08, boss: false },
        { code: 'MÔN 2', foodGoal: 10, monsters: 8, speedMult: 1.14, boss: false },
        { code: 'MÔN 3', foodGoal: 11, monsters: 9, speedMult: 1.18, boss: false },
        { code: 'MÔN 4', foodGoal: 12, monsters: 10, speedMult: 1.22, boss: false },
        { code: 'MÔN 5', foodGoal: 11, monsters: 5, speedMult: 1.2, boss: true, bossHp: 7, bossTitle: 'BOSS THI CUỐI KÌ' },
      ],
    },
    {
      termNumber: 3,
      title: 'TERM 3',
      floorLight: '#dcd3e6',
      floorDark: '#cbbfe0',
      boardTitle: 'TERM 3',
      subjects: [
        { code: 'MÔN 1', foodGoal: 11, monsters: 9, speedMult: 1.22, boss: false },
        { code: 'MÔN 2', foodGoal: 12, monsters: 10, speedMult: 1.27, boss: false },
        { code: 'MÔN 3', foodGoal: 13, monsters: 11, speedMult: 1.32, boss: false },
        { code: 'MÔN 4', foodGoal: 14, monsters: 12, speedMult: 1.36, boss: false },
        { code: 'MÔN 5', foodGoal: 12, monsters: 6, speedMult: 1.34, boss: true, bossHp: 9, bossTitle: 'BOSS THI CUỐI KÌ' },
      ],
    },
    {
      termNumber: 4,
      title: 'TERM 4',
      floorLight: '#e4d4cf',
      floorDark: '#d4beb7',
      boardTitle: 'TERM 4',
      subjects: [
        { code: 'MÔN 1', foodGoal: 13, monsters: 11, speedMult: 1.36, boss: false },
        { code: 'MÔN 2', foodGoal: 14, monsters: 12, speedMult: 1.42, boss: false },
        { code: 'MÔN 3', foodGoal: 15, monsters: 13, speedMult: 1.48, boss: false },
        { code: 'MÔN 4', foodGoal: 16, monsters: 14, speedMult: 1.54, boss: false },
        { code: 'MÔN 5', foodGoal: 14, monsters: 7, speedMult: 1.5, boss: true, bossHp: 12, bossTitle: 'BOSS THI CUỐI KÌ' },
      ],
    },
  ];

  const SMACK_QUOTES = [
    'PHANG LAPTOP!! 💥',
    'NỘP BÀI NÈ!! 💻',
    'BỐP!! QUA MÔN!!',
    'QUẬT TAN DEADLINE!!',
    'CƠ BẮP SWINBURNE!!',
  ];

  // DOM References
  const gameCanvas = document.getElementById('gameCanvas');
  const ctx = gameCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const termSelectOverlay = document.getElementById('termSelectOverlay');
  const termTabsContainer = document.getElementById('termTabsContainer');
  const selectedTermHeading = document.getElementById('selectedTermHeading');
  const subjectCardsContainer = document.getElementById('subjectCardsContainer');
  const btnSelectorBackClock = document.getElementById('btnSelectorBackClock');

  const gameOverlay = document.getElementById('gameOverlay');
  const modalBadge = document.getElementById('modalBadge');
  const modalTitle = document.getElementById('modalTitle');
  const modalDesc = document.getElementById('modalDesc');
  const btnStartMatch = document.getElementById('btnStartMatch');
  const btnModalPickTerm = document.getElementById('btnModalPickTerm');
  const btnModalBackClock = document.getElementById('btnModalBackClock');

  const hudStageInfo = document.getElementById('hudStageInfo');
  const hudHearts = document.getElementById('hudHearts');
  const hudSizeTier = document.getElementById('hudSizeTier');
  const hudFoodProgress = document.getElementById('hudFoodProgress');
  const hudMonstersLeft = document.getElementById('hudMonstersLeft');
  const hudScore = document.getElementById('hudScore');

  // Movement Keys Held
  const keys = new Set();

  // Cleared stages tracker ("termIdx-subjIdx")
  const clearedStages = new Set();

  // Game & Keyboard Menu Navigation State
  const game = {
    active: false,
    running: false,
    rafId: 0,
    screen: 'selector', // 'selector' | 'playing' | 'lost' | 'graduated'

    // 2D Keyboard Cursor inside Term/Subject Selector:
    // selectorRow: 0 = Term Row (4 cols), 1 = Subject Row (5 cols), 2 = Back to Clock button
    selectorRow: 0,
    selectedTermIdx: 0,
    selectedSubjIdx: 0,

    // 1D Keyboard Cursor inside Result Modal (0: Retry/Replay, 1: Pick Term, 2: Back to Clock)
    modalFocusIdx: 0,

    currentTermIdx: 0,
    currentSubjIdx: 0,
    doorOpen: false,
    doorSparkleTimer: 0,
    transitionFlashMs: 0,

    score: 0,
    lastFrameMs: 0,
    clockSec: 0,
    shakeTimer: 0,
    hitStopMs: 0,
    slowMonstersMs: 0,

    panda: null,
    desks: [],
    foods: [],
    monsters: [],
    projectiles: [],
    laptopSwings: [],
    particles: [],
    popups: [],
  };

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function pxRect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  }

  /* ========================================================================
     KEYBOARD-ONLY 4-TERM & 5-SUBJECT SELECTOR UI (Arrow Keys + Enter)
     ======================================================================== */

  function renderTermSelectorUI() {
    termTabsContainer.replaceChildren();
    subjectCardsContainer.replaceChildren();

    CURRICULUM.forEach((term, tIdx) => {
      const card = document.createElement('div');
      const isSelected = tIdx === game.selectedTermIdx;
      const isFocused = game.selectorRow === 0 && isSelected;
      card.className =
        'term-card-btn' +
        (isSelected ? ' is-selected' : '') +
        (isFocused ? ' is-kb-focus' : '');

      const numEl = document.createElement('span');
      numEl.className = 'term-card-num';
      numEl.textContent = isFocused
        ? `▶ PHẦN ${term.termNumber}: ${term.title}`
        : `PHẦN ${term.termNumber}: ${term.title}`;

      let clearedCount = 0;
      for (let s = 0; s < 5; s++) {
        if (clearedStages.has(`${tIdx}-${s}`)) clearedCount++;
      }

      const starsEl = document.createElement('span');
      starsEl.className = 'term-card-stars';
      starsEl.textContent = `Độ khó: ${'★'.repeat(tIdx + 1)}${'☆'.repeat(3 - tIdx)} • Qua: ${clearedCount}/5`;

      card.appendChild(numEl);
      card.appendChild(starsEl);
      termTabsContainer.appendChild(card);
    });

    const activeTerm = CURRICULUM[game.selectedTermIdx];
    selectedTermHeading.textContent = `${activeTerm.title} — DÙNG PHÍM MŨI TÊN CHỌN & NHẤN ENTER:`;

    activeTerm.subjects.forEach((subj, sIdx) => {
      const card = document.createElement('div');
      const isCleared = clearedStages.has(`${game.selectedTermIdx}-${sIdx}`);
      const isFocused = game.selectorRow === 1 && sIdx === game.selectedSubjIdx;
      card.className =
        'subject-card-btn' +
        (subj.boss ? ' is-boss' : '') +
        (isCleared ? ' is-cleared' : '') +
        (isFocused ? ' is-kb-focus' : '');

      const topTag = document.createElement('span');
      topTag.className = 'subject-top-tag';
      const prefix = isFocused ? '▶ ' : '';
      const stageTag = subj.boss ? 'MÀN BOSS' : `PHẦN ${sIdx + 1}`;
      topTag.textContent = isCleared
        ? `${prefix}${stageTag} ✓`
        : `${prefix}${stageTag}`;

      const nameEl = document.createElement('span');
      nameEl.className = 'subject-name';
      nameEl.textContent = subj.boss ? 'MÔN 5 • THI CUỐI KÌ' : subj.code;

      const metaEl = document.createElement('span');
      metaEl.className = 'subject-meta';
      metaEl.textContent = subj.boss
        ? `🔥 Đánh Boss (${subj.bossHp} lần quật Laptop)`
        : `Quái: ${subj.monsters} • Đồ ăn hóa cơ bắp: ${subj.foodGoal}`;

      card.appendChild(topTag);
      card.appendChild(nameEl);
      card.appendChild(metaEl);
      subjectCardsContainer.appendChild(card);
    });

    // Row 2: Back to Clock button focus state
    btnSelectorBackClock.classList.toggle('is-kb-focus', game.selectorRow === 2);
  }

  function renderModalFocusUI() {
    const items = [btnStartMatch, btnModalPickTerm, btnModalBackClock];
    items.forEach((el, idx) => {
      el.classList.toggle('is-kb-focus', idx === game.modalFocusIdx);
    });
  }

  function showTermSelector(defaultRow = 1) {
    game.running = false;
    game.screen = 'selector';
    keys.clear();
    game.selectorRow = defaultRow;
    gameOverlay.classList.add('is-hidden');
    termSelectOverlay.classList.remove('is-hidden');
    renderTermSelectorUI();
  }

  function handleSelectorKey(code, key) {
    if (code === 'ArrowLeft') {
      if (game.selectorRow === 0) {
        game.selectedTermIdx = (game.selectedTermIdx + CURRICULUM.length - 1) % CURRICULUM.length;
      } else if (game.selectorRow === 1) {
        game.selectedSubjIdx = (game.selectedSubjIdx + 5 - 1) % 5;
      }
      renderTermSelectorUI();
    } else if (code === 'ArrowRight') {
      if (game.selectorRow === 0) {
        game.selectedTermIdx = (game.selectedTermIdx + 1) % CURRICULUM.length;
      } else if (game.selectorRow === 1) {
        game.selectedSubjIdx = (game.selectedSubjIdx + 1) % 5;
      }
      renderTermSelectorUI();
    } else if (code === 'ArrowDown') {
      game.selectorRow = Math.min(2, game.selectorRow + 1);
      renderTermSelectorUI();
    } else if (code === 'ArrowUp') {
      game.selectorRow = Math.max(0, game.selectorRow - 1);
      renderTermSelectorUI();
    } else if (key === 'Enter') {
      if (game.selectorRow === 0) {
        // Confirming a Term moves cursor straight down to its 5 Subjects
        game.selectorRow = 1;
        renderTermSelectorUI();
      } else if (game.selectorRow === 1) {
        launchStage(game.selectedTermIdx, game.selectedSubjIdx);
      } else if (game.selectorRow === 2) {
        exitToClock();
      }
    }
  }

  function handleModalKey(code, key) {
    if (code === 'ArrowLeft' || code === 'ArrowUp') {
      game.modalFocusIdx = (game.modalFocusIdx + 3 - 1) % 3;
      renderModalFocusUI();
    } else if (code === 'ArrowRight' || code === 'ArrowDown') {
      game.modalFocusIdx = (game.modalFocusIdx + 1) % 3;
      renderModalFocusUI();
    } else if (key === 'Enter') {
      if (game.modalFocusIdx === 0) {
        launchStage(game.currentTermIdx, game.currentSubjIdx);
      } else if (game.modalFocusIdx === 1) {
        showTermSelector(1);
      } else {
        exitToClock();
      }
    }
  }

  /* ========================================================================
     CLASSROOM DESK OBSTACLES & STAGE INITIALIZATION
     ======================================================================== */

  function buildClassroomDesks(termIdx, subjIdx, isBoss) {
    game.desks = [];

    if (isBoss) {
      game.desks = [
        { x: 76, y: 92, w: 48, h: 20, prop: 1 },
        { x: 356, y: 92, w: 48, h: 20, prop: 2 },
        { x: 76, y: 196, w: 48, h: 20, prop: 0 },
        { x: 356, y: 196, w: 48, h: 20, prop: 3 },
      ];
      return;
    }

    const pattern = (termIdx + subjIdx) % 3;
    if (pattern === 0) {
      game.desks = [
        { x: 68, y: 90, w: 46, h: 20, prop: 0 },
        { x: 217, y: 84, w: 46, h: 20, prop: 1 },
        { x: 360, y: 92, w: 46, h: 20, prop: 2 },
        { x: 68, y: 194, w: 46, h: 20, prop: 3 },
        { x: 217, y: 202, w: 46, h: 20, prop: 0 },
        { x: 360, y: 194, w: 46, h: 20, prop: 1 },
      ];
    } else if (pattern === 1) {
      game.desks = [
        { x: 84, y: 88, w: 48, h: 20, prop: 2 },
        { x: 344, y: 92, w: 48, h: 20, prop: 1 },
        { x: 148, y: 144, w: 42, h: 19, prop: 0 },
        { x: 290, y: 144, w: 42, h: 19, prop: 3 },
        { x: 84, y: 202, w: 48, h: 20, prop: 1 },
        { x: 344, y: 202, w: 48, h: 20, prop: 2 },
      ];
    } else {
      game.desks = [
        { x: 72, y: 94, w: 46, h: 20, prop: 1 },
        { x: 174, y: 86, w: 44, h: 20, prop: 0 },
        { x: 262, y: 86, w: 44, h: 20, prop: 3 },
        { x: 356, y: 96, w: 46, h: 20, prop: 2 },
        { x: 120, y: 196, w: 48, h: 20, prop: 2 },
        { x: 312, y: 196, w: 48, h: 20, prop: 1 },
      ];
    }
  }

  function overlapsDesk(cx, cy, r) {
    for (const d of game.desks) {
      const nx = Math.max(d.x, Math.min(cx, d.x + d.w));
      const ny = Math.max(d.y, Math.min(cy, d.y + d.h));
      const dx = cx - nx;
      const dy = cy - ny;
      if (dx * dx + dy * dy < r * r) return d;
    }
    return null;
  }

  function resolveDeskCollisions(entity, radius) {
    let hit = false;
    for (const d of game.desks) {
      const nx = Math.max(d.x, Math.min(entity.x, d.x + d.w));
      const ny = Math.max(d.y, Math.min(entity.y, d.y + d.h));
      const dx = entity.x - nx;
      const dy = entity.y - ny;
      const distSq = dx * dx + dy * dy;

      if (distSq < radius * radius) {
        hit = true;
        if (distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          entity.x += (dx / dist) * push;
          entity.y += (dy / dist) * push;
        } else {
          const leftPen = entity.x - d.x;
          const rightPen = d.x + d.w - entity.x;
          const topPen = entity.y - d.y;
          const botPen = d.y + d.h - entity.y;
          const minPen = Math.min(leftPen, rightPen, topPen, botPen);
          if (minPen === leftPen) entity.x = d.x - radius;
          else if (minPen === rightPen) entity.x = d.x + d.w + radius;
          else if (minPen === topPen) entity.y = d.y - radius;
          else entity.y = d.y + d.h + radius;
        }
      }
    }
    return hit;
  }

  function findClassroomSpot(radius, avoidX, avoidY, minDist) {
    for (let tries = 0; tries < 45; tries++) {
      const x = randRange(34, WORLD_W - 34);
      const y = randRange(WALL_TOP + 24, WORLD_H - 26);
      if (Math.hypot(x - avoidX, y - avoidY) < minDist) continue;
      if (overlapsDesk(x, y, radius + 7)) continue;
      return { x, y };
    }
    return { x: 42, y: WALL_TOP + 28 };
  }

  function launchStage(termIdx, subjIdx) {
    game.currentTermIdx = termIdx;
    game.currentSubjIdx = subjIdx;
    game.selectedTermIdx = termIdx;
    game.selectedSubjIdx = subjIdx;
    game.doorOpen = false;
    game.doorSparkleTimer = 0;
    game.transitionFlashMs = 260;

    const subj = CURRICULUM[termIdx].subjects[subjIdx];
    buildClassroomDesks(termIdx, subjIdx, subj.boss);

    game.panda = {
      x: WORLD_W / 2,
      y: 154,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: 4,
      maxHp: 4,
      foodPoints: 0,
      foodGoal: subj.foodGoal,
      isBuff: false,
      invulnMs: 1400,
      speedBoostMs: 0,
      smackAnimMs: 0,
      smackCooldownMs: 0,
      walkPhase: 0,
      dustTimer: 0,
    };

    game.foods = [];
    game.monsters = [];
    game.projectiles = [];
    game.laptopSwings = [];
    game.particles = [];
    game.popups = [];
    game.shakeTimer = 0;
    game.hitStopMs = 0;
    game.slowMonstersMs = 0;

    for (let i = 0; i < 7; i++) {
      spawnFoodOrHealing();
    }

    const roster = ['mail', 'paper', 'clock', 'paper', 'mail', 'clock', 'calendar'];
    for (let i = 0; i < subj.monsters; i++) {
      spawnMonster(roster[i % roster.length], subj.speedMult);
    }

    if (subj.boss) {
      spawnFinalExamBoss(subj);
      addPopup(WORLD_W / 2, 88, `⚠️ ${subj.bossTitle} XUẤT HIỆN!`, '#ff4d6d');
    } else {
      addPopup(WORLD_W / 2, 128, `${CURRICULUM[termIdx].title} • ${subj.code}`, '#5eead4');
    }

    termSelectOverlay.classList.add('is-hidden');
    gameOverlay.classList.add('is-hidden');
    game.screen = 'playing';
    game.running = true;
    syncHud();
  }

  function spawnFoodOrHealing() {
    const items = [
      { kind: 'boba', value: 2, score: 35, label: '+2 TRÀ SỮA (TĂNG TỐC!)' },
      { kind: 'fries', value: 1, score: 20, label: '+1 KHOAI LẮC!' },
      { kind: 'chips', value: 2, score: 25, label: '+2 SNACK CAY!' },
      { kind: 'donut', value: 1, score: 20, label: '+1 BÁNH NGỌT!' },
      { kind: 'healclock', value: 1, score: 30, label: '⏱️ HEALING! +MÁU & LÀM CHẬM QUÁI!' },
    ];
    const spec = items[Math.floor(Math.random() * items.length)];
    const px = game.panda ? game.panda.x : WORLD_W / 2;
    const py = game.panda ? game.panda.y : 154;
    const spot = findClassroomSpot(10, px, py, 46);

    game.foods.push({
      x: spot.x,
      y: spot.y,
      kind: spec.kind,
      value: spec.value,
      score: spec.score,
      label: spec.label,
      bobOffset: Math.random() * Math.PI * 2,
    });
  }

  function spawnMonster(type, speedMult) {
    const baseSpecs = {
      mail: { speed: 42, radius: 11, score: 90, name: 'EMAIL DEADLINE', hp: 1, maxHp: 1 },
      paper: { speed: 37, radius: 12, score: 110, name: 'BÀI TẬP VỀ NHÀ', hp: 1, maxHp: 1 },
      clock: { speed: 45, radius: 13, score: 140, name: 'HẠN NỘP 23:59', hp: 1, maxHp: 1 },
      calendar: { speed: 34, radius: 14, score: 180, name: 'LỊCH THI ĐỎ', hp: 1, maxHp: 1 },
    };
    const s = baseSpecs[type] || baseSpecs.mail;
    const spot = findClassroomSpot(s.radius, WORLD_W / 2, 154, 95);
    const ang = Math.random() * Math.PI * 2;
    const spd = s.speed * speedMult;

    game.monsters.push({
      isBoss: false,
      type,
      name: s.name,
      baseSpeed: spd,
      radius: s.radius,
      score: s.score,
      hp: s.hp,
      maxHp: s.maxHp,
      x: spot.x,
      y: spot.y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      aiTimer: randRange(0.4, 1.1),
      armorMs: 0,
      hurtMs: 0,
      shootTimer: 0,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function spawnFinalExamBoss(subj) {
    const spd = 33 * subj.speedMult;
    game.monsters.push({
      isBoss: true,
      type: 'examBoss',
      name: subj.bossTitle || 'TRÙM THI CUỐI KÌ',
      baseSpeed: spd,
      radius: 21,
      score: 600 + game.currentTermIdx * 200,
      hp: subj.bossHp,
      maxHp: subj.bossHp,
      x: WORLD_W / 2,
      y: 80,
      vx: spd,
      vy: 0,
      aiTimer: 0.7,
      armorMs: 0,
      hurtMs: 0,
      shootTimer: 2.2,
      phase: 0,
    });
  }

  /* ========================================================================
     BUFF PANDA, LAPTOP SMACK & GLOWING EXIT DOOR UNLOCK!
     ======================================================================== */

  function addParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = randRange(30, 130);
      game.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: randRange(0.24, 0.56),
        size: Math.random() < 0.5 ? 3 : 4,
        color,
      });
    }
  }

  function addPopup(x, y, text, color = '#ffd166') {
    game.popups.push({ x, y, text, color, life: 1.1 });
  }

  function checkBuffTransformation() {
    const p = game.panda;
    if (!p.isBuff && p.foodPoints >= p.foodGoal) {
      p.isBuff = true;
      p.invulnMs = 1200;
      game.shakeTimer = 0.35;
      addParticles(p.x, p.y, '#ffd166', 32);
      addParticles(p.x, p.y, '#ff4d6d', 24);
      addPopup(p.x, p.y - 24, '💪 HÓA GẤU CƠ BẮP!! CẦM LAPTOP PHANG DEADLINE!', '#5eead4');
    }
  }

  /**
   * Unlocks & lights up the Classroom Exit Door once all Deadlines / Boss are defeated!
   */
  function unlockClassroomExitDoor() {
    if (game.doorOpen) return;
    game.doorOpen = true;
    game.projectiles = [];
    game.foods = [];
    clearedStages.add(`${game.currentTermIdx}-${game.currentSubjIdx}`);

    game.shakeTimer = 0.25;
    addParticles(DOOR_CENTER_X, WALL_TOP, '#ffd166', 28);
    addParticles(DOOR_CENTER_X, WALL_TOP, '#5eead4', 22);
    addPopup(WORLD_W / 2, 108, '✨ CỬA LỚP ĐÃ SÁNG! ĐI VÀO CỬA ĐỂ QUA MÀN! ➔', '#4ade80');
    syncHud();
  }

  /**
   * Triggered when Panda steps into the glowing Classroom Door!
   */
  function stepThroughExitDoor() {
    const term = CURRICULUM[game.currentTermIdx];
    const isLastTerm = game.currentTermIdx === CURRICULUM.length - 1;
    const isLastSubj = game.currentSubjIdx === term.subjects.length - 1;

    if (isLastTerm && isLastSubj) {
      // Completed all 4 Terms (all 20 subjects)!
      game.running = false;
      game.screen = 'graduated';
      game.modalFocusIdx = 1;
      modalBadge.textContent = '🎓 TỐT NGHIỆP ĐẠI HỌC SWINBURNE!';
      modalTitle.textContent = '🏆 PHÁ ĐẢO TOÀN BỘ 4 TERM!';
      modalDesc.textContent = `Chúc mừng! Gấu Trúc Cơ Bắp đã vượt qua cánh cửa cuối cùng và tốt nghiệp loại Xuất Sắc với ${game.score} điểm! Dùng Phím Mũi Tên & Enter để chọn tiếp.`;
      btnStartMatch.textContent = '▶ CHƠI LẠI MÀN BOSS';
      renderModalFocusUI();
      gameOverlay.classList.remove('is-hidden');
      return;
    }

    // Advance straight into the next Subject (or Term + 1, Subject 1)!
    if (game.currentSubjIdx < term.subjects.length - 1) {
      launchStage(game.currentTermIdx, game.currentSubjIdx + 1);
    } else {
      launchStage(game.currentTermIdx + 1, 0);
    }
  }

  function spawnLaptopSmackVisual(fromX, fromY, tx, ty) {
    const dir = tx >= fromX ? 1 : -1;
    game.laptopSwings.push({
      fromX,
      fromY,
      tx,
      ty,
      dir,
      elapsed: 0,
      duration: 0.34,
    });

    addParticles(tx, ty, '#38bdf8', 12);
    addParticles(tx, ty, '#ffd166', 14);
    addParticles(tx, ty, '#f8fafc', 10);

    const quote = SMACK_QUOTES[Math.floor(Math.random() * SMACK_QUOTES.length)];
    addPopup(tx, ty - 16, quote, '#ffd166');
  }

  function smackMonsterWithLaptop(index) {
    const p = game.panda;
    const m = game.monsters[index];
    if (!m || m.armorMs > 0) return;

    p.smackAnimMs = 280;
    p.facing = m.x >= p.x ? 1 : -1;
    game.shakeTimer = 0.24;
    game.hitStopMs = 42;

    spawnLaptopSmackVisual(p.x, p.y, m.x, m.y);

    m.hp -= 1;
    m.hurtMs = 220;

    if (m.hp <= 0) {
      addParticles(m.x, m.y, '#ff4d6d', 24);
      addParticles(m.x, m.y, '#4ade80', 18);
      game.score += m.score;

      if (m.isBoss) {
        addPopup(m.x, m.y - 24, `🏆 ĐẬP TAN ${m.name}! +${m.score}`, '#4ade80');
        game.monsters.splice(index, 1);
        for (const rem of game.monsters) {
          addParticles(rem.x, rem.y, '#ffd166', 12);
        }
        game.monsters = [];
        unlockClassroomExitDoor();
        return;
      }

      game.monsters.splice(index, 1);
      syncHud();
      if (game.monsters.length === 0) {
        unlockClassroomExitDoor();
      }
    } else {
      m.armorMs = 900;
      const dx = m.x - p.x;
      const dy = m.y - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      m.x = Math.max(38, Math.min(WORLD_W - 38, m.x + (dx / dist) * 42));
      m.y = Math.max(WALL_TOP + 26, Math.min(WORLD_H - 30, m.y + (dy / dist) * 42));
      resolveDeskCollisions(m, m.radius);

      p.x = Math.max(28, Math.min(WORLD_W - 28, p.x - (dx / dist) * 18));
      p.y = Math.max(WALL_TOP + 18, Math.min(WORLD_H - 22, p.y - (dy / dist) * 18));
      resolveDeskCollisions(p, 13);
      p.invulnMs = Math.max(p.invulnMs, 650);

      fireBossExamPapers(m, 6 + game.currentTermIdx);
      addPopup(m.x, m.y - 26, `BOSS CÒN ${m.hp}/${m.maxHp} MÁU!`, '#ff6b6b');
      syncHud();
    }
  }

  function fireBossExamPapers(boss, count) {
    const baseAngle = Math.atan2(game.panda.y - boss.y, game.panda.x - boss.x);
    for (let i = 0; i < count; i++) {
      const ang = baseAngle + (i / count) * Math.PI * 2;
      const spd = 82 + game.currentTermIdx * 10;
      game.projectiles.push({
        x: boss.x,
        y: boss.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 3.2,
      });
    }
  }

  function triggerActionButton() {
    if (!game.running || !game.panda) return;
    const p = game.panda;
    if (p.smackCooldownMs > 0) return;

    p.smackAnimMs = 260;
    p.smackCooldownMs = 420;

    const mag = Math.hypot(p.vx, p.vy);
    const dx = mag > 5 ? p.vx / mag : p.facing;
    const dy = mag > 5 ? p.vy / mag : 0;

    p.x = Math.max(WALL_LEFT + 14, Math.min(WORLD_W - WALL_RIGHT - 14, p.x + dx * 20));
    p.y = Math.max(WALL_TOP + 10, Math.min(WORLD_H - WALL_BOT - 14, p.y + dy * 20));
    resolveDeskCollisions(p, p.isBuff ? 13 : 10);

    if (p.isBuff && !game.doorOpen) {
      let hitAny = false;
      for (let i = game.monsters.length - 1; i >= 0; i--) {
        const m = game.monsters[i];
        if (Math.hypot(m.x - p.x, m.y - p.y) <= 44 + m.radius) {
          smackMonsterWithLaptop(i);
          hitAny = true;
          if (!game.running) return;
        }
      }
      if (!hitAny) {
        spawnLaptopSmackVisual(p.x, p.y, p.x + p.facing * 26, p.y);
      }
    } else {
      addParticles(p.x, p.y + 8, '#cbd5e1', 8);
    }
  }

  function syncHud() {
    if (!game.panda) return;
    const p = game.panda;
    const term = CURRICULUM[game.currentTermIdx];
    const subj = term.subjects[game.currentSubjIdx];

    hudStageInfo.textContent = `${term.title} • ${subj.code}`;
    hudHearts.textContent = '♥'.repeat(Math.max(0, p.hp)) + '♡'.repeat(Math.max(0, p.maxHp - p.hp));

    if (game.doorOpen) {
      hudSizeTier.textContent = '🚪 VÀO CỬA SÁNG QUA MÀN!';
    } else if (p.isBuff) {
      hudSizeTier.textContent = '💪 CƠ BẮP (PHANG LAPTOP!)';
    } else {
      hudSizeTier.textContent = 'SINH VIÊN (GOM ĐỒ ĂN!)';
    }

    hudFoodProgress.textContent = `${Math.min(p.foodPoints, p.foodGoal)} / ${p.foodGoal}`;
    hudMonstersLeft.textContent = game.doorOpen ? 'CỬA MỞ!' : String(game.monsters.length);
    hudScore.textContent = String(game.score);
  }

  function handleStageDefeat() {
    game.running = false;
    game.screen = 'lost';
    keys.clear();
    game.modalFocusIdx = 0;

    const term = CURRICULUM[game.currentTermIdx];
    const subj = term.subjects[game.currentSubjIdx];
    modalBadge.textContent = `${term.title} • ${subj.code}`;
    modalTitle.textContent = '💥 CHƯA QUA MÀN!';
    modalDesc.textContent =
      'Dùng Phím Mũi Tên Trái / Phải và nhấn ENTER để Chơi Lại hoặc Chọn Màn Khác!';
    btnStartMatch.textContent = '▶ CHƠI LẠI MÀN NÀY';
    renderModalFocusUI();
    gameOverlay.classList.remove('is-hidden');
  }

  /* ========================================================================
     MAIN CLASSROOM GAMEPLAY UPDATE
     ======================================================================== */

  function updateGame(dt) {
    if (game.transitionFlashMs > 0) {
      game.transitionFlashMs = Math.max(0, game.transitionFlashMs - dt * 1000);
    }

    if (game.hitStopMs > 0) {
      game.hitStopMs = Math.max(0, game.hitStopMs - dt * 1000);
      return;
    }

    game.clockSec += dt;
    const p = game.panda;
    if (!p) return;

    if (p.invulnMs > 0) p.invulnMs = Math.max(0, p.invulnMs - dt * 1000);
    if (p.speedBoostMs > 0) p.speedBoostMs = Math.max(0, p.speedBoostMs - dt * 1000);
    if (p.smackAnimMs > 0) p.smackAnimMs = Math.max(0, p.smackAnimMs - dt * 1000);
    if (p.smackCooldownMs > 0) p.smackCooldownMs = Math.max(0, p.smackCooldownMs - dt * 1000);
    if (game.slowMonstersMs > 0) game.slowMonstersMs = Math.max(0, game.slowMonstersMs - dt * 1000);
    if (game.shakeTimer > 0) game.shakeTimer = Math.max(0, game.shakeTimer - dt);

    // 1. Player Movement (Arrow Keys or WASD)
    let ix = 0;
    let iy = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) ix -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) ix += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) iy -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) iy += 1;

    if (ix !== 0 && iy !== 0) {
      const inv = 1 / Math.SQRT2;
      ix *= inv;
      iy *= inv;
    }

    if (ix !== 0) p.facing = ix > 0 ? 1 : -1;

    const baseSpeed = p.isBuff ? 110 : 94;
    const boostMult = p.speedBoostMs > 0 ? 1.26 : 1.0;
    p.vx = ix * baseSpeed * boostMult;
    p.vy = iy * baseSpeed * boostMult;

    const footR = p.isBuff ? 13 : 9.5;
    // Allow stepping slightly higher into the open doorway when game.doorOpen is true!
    const nearDoorX = Math.abs(p.x - DOOR_CENTER_X) <= 20;
    const minTopY = game.doorOpen && nearDoorX ? WALL_TOP + 2 : WALL_TOP + footR;

    p.x = Math.max(WALL_LEFT + footR, Math.min(WORLD_W - WALL_RIGHT - footR, p.x + p.vx * dt));
    p.y = Math.max(minTopY, Math.min(WORLD_H - WALL_BOT - footR, p.y + p.vy * dt));
    resolveDeskCollisions(p, footR);

    if (ix !== 0 || iy !== 0) {
      p.walkPhase += dt * 13;
      p.dustTimer -= dt;
      if (p.dustTimer <= 0) {
        p.dustTimer = 0.14;
        game.particles.push({
          x: p.x - p.facing * 7,
          y: p.y + 10,
          vx: randRange(-10, 10),
          vy: randRange(-8, 2),
          life: 0.22,
          size: p.isBuff ? 4 : 3,
          color: 'rgba(255, 255, 255, 0.5)',
        });
      }
    }

    // CHECK IF PANDA WALKED INTO THE GLOWING CLASSROOM EXIT DOOR!
    if (game.doorOpen) {
      game.doorSparkleTimer -= dt;
      if (game.doorSparkleTimer <= 0) {
        game.doorSparkleTimer = 0.12;
        game.particles.push({
          x: DOOR_X + randRange(2, DOOR_W - 2),
          y: WALL_TOP + randRange(-8, 12),
          vx: randRange(-12, 12),
          vy: randRange(-32, -10),
          life: 0.45,
          size: 3,
          color: Math.random() < 0.5 ? '#ffd166' : '#5eead4',
        });
      }

      if (Math.abs(p.x - DOOR_CENTER_X) <= 22 && p.y <= WALL_TOP + 22) {
        stepThroughExitDoor();
        return;
      }
    }

    // 2. Collect Food & Healing Items (while monsters remain)
    if (!game.doorOpen) {
      const pickupR = p.isBuff ? 19 : 13;
      for (let i = game.foods.length - 1; i >= 0; i--) {
        const f = game.foods[i];
        f.bobOffset += dt * 4.2;
        if (Math.hypot(f.x - p.x, f.y - p.y) <= pickupR + 9) {
          p.foodPoints += f.value;
          game.score += f.score;

          if (f.kind === 'boba') {
            p.speedBoostMs = 3500;
          } else if (f.kind === 'healclock') {
            p.hp = Math.min(p.maxHp, p.hp + 1);
            game.slowMonstersMs = 3200;
            addParticles(f.x, f.y, '#5eead4', 16);
          }

          addPopup(f.x, f.y - 10, f.label, f.kind === 'healclock' ? '#5eead4' : '#ffd166');
          addParticles(f.x, f.y, '#ffd166', 10);
          checkBuffTransformation();
          game.foods.splice(i, 1);
          syncHud();
        }
      }

      const targetFoods = p.isBuff ? 4 : 7;
      if (game.foods.length < targetFoods) {
        spawnFoodOrHealing();
      }
    }

    // 3. Boss Exam Paper Projectiles
    for (let i = game.projectiles.length - 1; i >= 0; i--) {
      const pr = game.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      if (
        pr.life <= 0 ||
        pr.x < WALL_LEFT ||
        pr.x > WORLD_W - WALL_RIGHT ||
        pr.y < WALL_TOP ||
        pr.y > WORLD_H - WALL_BOT ||
        overlapsDesk(pr.x, pr.y, 4)
      ) {
        addParticles(pr.x, pr.y, '#f8fafc', 4);
        game.projectiles.splice(i, 1);
        continue;
      }

      if (p.invulnMs <= 0 && Math.hypot(pr.x - p.x, pr.y - p.y) < (p.isBuff ? 14 : 11)) {
        p.hp -= 1;
        p.invulnMs = 1300;
        game.shakeTimer = 0.22;
        addParticles(p.x, p.y, '#ff4d6d', 14);
        addPopup(p.x, p.y - 16, 'TRÚNG ĐỀ THI KHÓ! -1♥', '#ff6b6b');
        game.projectiles.splice(i, 1);
        syncHud();
        if (p.hp <= 0) {
          handleStageDefeat();
          return;
        }
      }
    }

    // 4. Monsters & Final Exam Boss
    const slowFactor = game.slowMonstersMs > 0 ? 0.42 : 1.0;

    for (let i = game.monsters.length - 1; i >= 0; i--) {
      const m = game.monsters[i];
      m.phase += dt * 6;
      if (m.hurtMs > 0) m.hurtMs = Math.max(0, m.hurtMs - dt * 1000);
      if (m.armorMs > 0) m.armorMs = Math.max(0, m.armorMs - dt * 1000);

      if (m.isBoss) {
        m.shootTimer -= dt * slowFactor;
        if (m.shootTimer <= 0) {
          m.shootTimer = Math.max(1.5, 2.8 - game.currentTermIdx * 0.28);
          fireBossExamPapers(m, 5 + game.currentTermIdx);
        }
      }

      m.aiTimer -= dt;
      const dx = p.x - m.x;
      const dy = p.y - m.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (m.aiTimer <= 0) {
        m.aiTimer = randRange(0.35, 0.85);
        if (p.isBuff && !m.isBoss && dist < 185) {
          const fleeAng = Math.atan2(-dy, -dx) + randRange(-0.48, 0.48);
          m.vx = Math.cos(fleeAng) * m.baseSpeed * 0.86;
          m.vy = Math.sin(fleeAng) * m.baseSpeed * 0.86;
        } else if (dist < 210 || m.isBoss) {
          const chaseAng = Math.atan2(dy, dx) + randRange(-0.3, 0.3);
          m.vx = Math.cos(chaseAng) * m.baseSpeed;
          m.vy = Math.sin(chaseAng) * m.baseSpeed;
        } else {
          const ang = Math.random() * Math.PI * 2;
          m.vx = Math.cos(ang) * m.baseSpeed * 0.85;
          m.vy = Math.sin(ang) * m.baseSpeed * 0.85;
        }
      }

      m.x += m.vx * slowFactor * dt;
      m.y += m.vy * slowFactor * dt;

      if (m.x < WALL_LEFT + m.radius) {
        m.x = WALL_LEFT + m.radius;
        m.vx = Math.abs(m.vx);
      } else if (m.x > WORLD_W - WALL_RIGHT - m.radius) {
        m.x = WORLD_W - WALL_RIGHT - m.radius;
        m.vx = -Math.abs(m.vx);
      }
      if (m.y < WALL_TOP + m.radius) {
        m.y = WALL_TOP + m.radius;
        m.vy = Math.abs(m.vy);
      } else if (m.y > WORLD_H - WALL_BOT - m.radius) {
        m.y = WORLD_H - WALL_BOT - m.radius;
        m.vy = -Math.abs(m.vy);
      }

      if (resolveDeskCollisions(m, m.radius)) {
        const steer = Math.atan2(m.vy, m.vx) + (Math.random() < 0.5 ? 1.15 : -1.15);
        const spd = Math.hypot(m.vx, m.vy) || m.baseSpeed;
        m.vx = Math.cos(steer) * spd;
        m.vy = Math.sin(steer) * spd;
      }

      const pandaHitR = p.isBuff ? 17 : 11;
      if (Math.hypot(m.x - p.x, m.y - p.y) < pandaHitR + m.radius) {
        if (p.isBuff) {
          smackMonsterWithLaptop(i);
          if (!game.running) return;
        } else if (p.invulnMs <= 0) {
          p.hp -= 1;
          p.invulnMs = 1450;
          game.shakeTimer = 0.26;
          addParticles(p.x, p.y, '#ff4d6d', 16);
          addPopup(p.x, p.y - 16, 'BỊ DEADLINE DÍ! -1♥', '#ff6b6b');

          p.x = Math.max(26, Math.min(WORLD_W - 26, p.x + (dx / dist) * 20));
          p.y = Math.max(WALL_TOP + 16, Math.min(WORLD_H - 20, p.y + (dy / dist) * 20));
          resolveDeskCollisions(p, footR);
          syncHud();

          if (p.hp <= 0) {
            handleStageDefeat();
            return;
          }
        }
      }
    }

    // 5. Visual Effects Cleanup
    for (let i = game.laptopSwings.length - 1; i >= 0; i--) {
      game.laptopSwings[i].elapsed += dt;
      if (game.laptopSwings[i].elapsed >= game.laptopSwings[i].duration) {
        game.laptopSwings.splice(i, 1);
      }
    }

    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) game.particles.splice(i, 1);
    }

    for (let i = game.popups.length - 1; i >= 0; i--) {
      const pop = game.popups[i];
      pop.y -= 22 * dt;
      pop.life -= dt;
      if (pop.life <= 0) game.popups.splice(i, 1);
    }
  }

  /* ========================================================================
     16-BIT CLASSROOM & GLOWING EXIT DOOR RENDERING
     ======================================================================== */

  function drawClassroomEnvironment() {
    const term = CURRICULUM[game.currentTermIdx];
    const subj = term.subjects[game.currentSubjIdx];

    // 1. Classroom Tiled Floor
    ctx.fillStyle = term.floorLight;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    ctx.fillStyle = term.floorDark;
    const tile = 24;
    for (let y = WALL_TOP; y < WORLD_H; y += tile) {
      for (let x = 0; x < WORLD_W; x += tile) {
        if (((x / tile) + Math.floor(y / tile)) % 2 === 0) {
          ctx.fillRect(x, y, tile, tile);
        }
      }
    }

    // 2. Front Wall + Swinburne Banner + Chalkboard
    pxRect(0, 0, WORLD_W, WALL_TOP, '#3b3342');
    pxRect(0, WALL_TOP - 4, WORLD_W, 4, '#231e29');

    pxRect(26, 5, 42, 26, '#14161f');
    pxRect(28, 7, 38, 22, '#dc1e28');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 8px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SWIN', 47, 17);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`T${term.termNumber}`, 47, 26);

    // Chalkboard updates message when Exit Door is unlocked!
    pxRect(110, 4, 260, 29, '#5c3a21');
    pxRect(114, 7, 252, 23, game.doorOpen ? '#14532d' : subj.boss ? '#3b0d16' : '#184234');
    pxRect(126, 28, 28, 2, '#f8fafc');
    pxRect(190, 28, 16, 2, '#ffd166');

    ctx.fillStyle = game.doorOpen ? '#fef08a' : subj.boss ? '#ffd166' : '#e2f5ec';
    ctx.font = 'bold 9px Consolas, monospace';
    ctx.textAlign = 'center';
    if (game.doorOpen) {
      ctx.fillText('✅ HOÀN THÀNH! BƯỚC VÀO CỬA SÁNG BÊN PHẢI! ➔', 240, 21);
    } else {
      ctx.fillText(subj.boss ? `⚠️ ${term.boardTitle} — THI CUỐI KÌ ⚠️` : `${term.boardTitle} — ${subj.code}`, 240, 21);
    }

    // 3. THE CLASSROOM DOOR (Top-Right: Closed while fighting, GLOWING & OPEN when cleared!)
    if (!game.doorOpen) {
      // Closed wooden classroom door + red lock lamp above
      pxRect(DOOR_CENTER_X - 4, 1, 8, 3, '#ef4444');
      pxRect(DOOR_X, DOOR_Y, DOOR_W, DOOR_H, '#241409');
      pxRect(DOOR_X + 2, DOOR_Y + 2, DOOR_W - 4, DOOR_H - 2, '#8c5832');
      pxRect(DOOR_X + 6, DOOR_Y + 6, 16, 9, '#bae6fd');
      pxRect(DOOR_X + 21, DOOR_Y + 17, 3, 3, '#fbbf24');
    } else {
      // ✨ GLOWING UNLOCKED PORTAL DOOR! ✨
      const pulse = Math.round(Math.sin(game.clockSec * 9) * 3);

      // Outer golden-emerald wall aura around the door
      pxRect(DOOR_X - 6 - pulse, Math.max(0, DOOR_Y - 3), DOOR_W + 12 + pulse * 2, DOOR_H + 6, 'rgba(250, 204, 21, 0.42)');
      // Green EXIT lamp on top
      pxRect(DOOR_CENTER_X - 5, 1, 10, 3, '#4ade80');

      // Doorframe + Blazing Golden-White-Cyan Open Portal inside!
      pxRect(DOOR_X, DOOR_Y, DOOR_W, DOOR_H, '#fef08a');
      pxRect(DOOR_X + 2, DOOR_Y + 2, DOOR_W - 4, DOOR_H - 2, '#fde047');
      pxRect(DOOR_X + 5, DOOR_Y + 5, DOOR_W - 10, DOOR_H - 5, '#ffffff');
      pxRect(DOOR_X + 8, DOOR_Y + 8, DOOR_W - 16, DOOR_H - 8, '#5eead4');

      // Swung-open wooden door leaf angled to the right edge
      pxRect(DOOR_X + DOOR_W, DOOR_Y + 2, 7, DOOR_H - 1, '#5c3a21');
      pxRect(DOOR_X + DOOR_W + 1, DOOR_Y + 4, 5, DOOR_H - 4, '#a46b3f');

      // Radiant light beam spilling out onto the classroom floor!
      pxRect(DOOR_X - 6, WALL_TOP, DOOR_W + 12, 16 + pulse, 'rgba(254, 240, 138, 0.45)');
      pxRect(DOOR_X - 12, WALL_TOP + 12, DOOR_W + 24, 18 + pulse, 'rgba(94, 234, 212, 0.25)');

      // Bouncing Pixel Guidance Arrow pointing right into the Door!
      const arrowBob = Math.round(Math.sin(game.clockSec * 8) * 3);
      const ay = WALL_TOP + 22 + arrowBob;
      pxRect(DOOR_CENTER_X - 2, ay, 4, 8, '#0f172a');
      pxRect(DOOR_CENTER_X - 6, ay - 3, 12, 4, '#ffd166');
      pxRect(DOOR_CENTER_X - 3, ay - 6, 6, 3, '#ffd166');

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 8px Consolas, monospace';
      ctx.fillText('QUA MÀN!', DOOR_CENTER_X + 1, ay + 16);
      ctx.fillStyle = '#fef08a';
      ctx.fillText('QUA MÀN!', DOOR_CENTER_X, ay + 15);
    }

    // Side & Bottom Classroom Walls + Sunlit Windows
    pxRect(0, 0, WALL_LEFT, WORLD_H, '#2c2533');
    pxRect(WORLD_W - WALL_RIGHT, 0, WALL_RIGHT, WORLD_H, '#2c2533');
    pxRect(0, WORLD_H - WALL_BOT, WORLD_W, WALL_BOT, '#231e29');

    for (const wy of [74, 164]) {
      pxRect(2, wy, 12, 42, '#bae6fd');
      pxRect(2, wy + 20, 12, 2, '#334155');
      pxRect(16, wy + 4, 22, 36, 'rgba(255, 250, 220, 0.16)');
    }

    if (game.slowMonstersMs > 0) {
      pxRect(WALL_LEFT, WALL_TOP, WORLD_W - 32, WORLD_H - WALL_TOP - WALL_BOT, 'rgba(94, 234, 212, 0.1)');
    }
  }

  function drawClassroomDesk(d) {
    const { x, y, w, h, prop } = d;
    pxRect(x + 2, y + h - 1, w, 5, 'rgba(0, 0, 0, 0.28)');

    for (const cx of [x + 6, x + w - 18]) {
      pxRect(cx, y - 12, 12, 6, '#14161f');
      pxRect(cx + 1, y - 11, 10, 4, '#dc1e28');
    }

    pxRect(x + 3, y + h - 4, 3, 5, '#334155');
    pxRect(x + w - 6, y + h - 4, 3, 5, '#334155');

    pxRect(x, y - 7, w, h + 4, '#241409');
    pxRect(x + 1, y - 6, w - 2, h - 1, '#b87d4b');
    pxRect(x + 2, y - 5, w - 4, 3, '#ca915e');
    pxRect(x + 1, y + h - 6, w - 2, 4, '#7d4e27');

    if (prop === 0) {
      pxRect(x + 8, y - 4, 11, 8, '#f8fafc');
      pxRect(x + 13, y - 4, 1, 8, '#94a3b8');
      pxRect(x + 23, y - 2, 6, 2, '#2563eb');
    } else if (prop === 1) {
      pxRect(x + 28, y - 5, 11, 7, '#dc1e28');
      pxRect(x + 29, y - 3, 9, 2, '#ffffff');
    } else if (prop === 2) {
      pxRect(x + 9, y - 8, 5, 9, '#38bdf8');
      pxRect(x + 10, y - 10, 3, 2, '#1e293b');
      pxRect(x + 22, y - 4, 12, 7, '#fef08a');
    } else {
      pxRect(x + 14, y - 4, 8, 8, '#334155');
      pxRect(x + 15, y - 3, 6, 2, '#86efac');
    }
  }

  function drawFoodOrHealingItem(f) {
    const bob = Math.round(Math.sin(f.bobOffset) * 2.2);
    const x = Math.round(f.x);
    const y = Math.round(f.y + bob);

    pxRect(x - 7, f.y + 8, 14, 4, 'rgba(0, 0, 0, 0.28)');

    if (f.kind === 'boba') {
      pxRect(x + 1, y - 14, 3, 6, '#14161f');
      pxRect(x + 2, y - 13, 2, 5, '#ff4d6d');
      pxRect(x - 7, y - 9, 14, 17, '#14161f');
      pxRect(x - 8, y - 9, 16, 3, '#ffffff');
      pxRect(x - 6, y - 6, 12, 13, '#f3cfa4');
      pxRect(x - 4, y + 4, 2, 2, '#1c1917');
      pxRect(x - 1, y + 5, 2, 2, '#1c1917');
      pxRect(x + 2, y + 4, 2, 2, '#1c1917');
    } else if (f.kind === 'fries') {
      pxRect(x - 6, y - 10, 2, 6, '#facc15');
      pxRect(x - 3, y - 12, 2, 8, '#fde047');
      pxRect(x, y - 11, 2, 7, '#facc15');
      pxRect(x + 3, y - 10, 2, 6, '#fde047');
      pxRect(x - 7, y - 5, 14, 12, '#14161f');
      pxRect(x - 6, y - 4, 12, 10, '#dc2626');
      pxRect(x - 3, y - 1, 6, 3, '#ffd166');
    } else if (f.kind === 'chips') {
      pxRect(x - 7, y - 9, 14, 17, '#14161f');
      pxRect(x - 8, y - 9, 16, 2, '#fbbf24');
      pxRect(x - 6, y - 7, 12, 13, '#f97316');
      pxRect(x - 4, y - 3, 8, 5, '#fef3c7');
      pxRect(x - 8, y + 6, 16, 2, '#fbbf24');
    } else if (f.kind === 'donut') {
      pxRect(x - 8, y - 7, 16, 14, '#14161f');
      pxRect(x - 7, y - 6, 14, 12, '#d97706');
      pxRect(x - 7, y - 6, 14, 8, '#fb7185');
      pxRect(x - 2, y - 2, 4, 4, '#14161f');
      pxRect(x - 5, y - 4, 2, 1, '#ffffff');
      pxRect(x + 3, y - 3, 2, 1, '#fef08a');
    } else if (f.kind === 'healclock') {
      pxRect(x - 10, y - 10, 20, 20, 'rgba(94, 234, 212, 0.32)');
      pxRect(x - 8, y - 8, 16, 16, '#0f172a');
      pxRect(x - 7, y - 7, 14, 14, '#10b981');
      pxRect(x - 5, y - 5, 10, 10, '#ecfdf5');
      pxRect(x - 1, y - 4, 2, 5, '#047857');
      pxRect(x - 1, y - 1, 4, 2, '#047857');
      pxRect(x - 2, y - 11, 4, 3, '#5eead4');
    }
  }

  function drawMonsterOrBoss(m) {
    const p = game.panda;
    const canBeSmacked = p && p.isBuff;
    const bob = Math.round(Math.sin(m.phase) * 2.2);
    const x = Math.round(m.x);
    const y = Math.round(m.y + bob);
    const flash = m.hurtMs > 0;

    pxRect(x - m.radius, m.y + m.radius - 1, m.radius * 2, 5, 'rgba(0, 0, 0, 0.36)');

    if (m.isBoss) {
      const mainCol = flash ? '#ffffff' : canBeSmacked ? '#7c3aed' : '#991b1b';
      const pageCol = flash ? '#ffffff' : '#fff1f2';

      pxRect(x - 24, y - 26, 48, 5, '#0f172a');
      pxRect(x - 14, y - 22, 28, 5, '#1e293b');
      pxRect(x + 20, y - 22, 3, 9, '#fbbf24');

      const armWave = Math.round(Math.sin(m.phase * 2) * 3);
      pxRect(x - 27, y - 6 + armWave, 7, 15, '#0f172a');
      pxRect(x - 26, y - 5 + armWave, 5, 13, mainCol);
      pxRect(x + 20, y - 6 - armWave, 7, 15, '#0f172a');
      pxRect(x + 21, y - 5 - armWave, 5, 13, mainCol);

      pxRect(x - 20, y - 17, 40, 36, '#0f172a');
      pxRect(x - 19, y - 16, 38, 10, mainCol);
      pxRect(x - 19, y - 6, 38, 24, pageCol);

      pxRect(x - 13, y - 3, 8, 6, '#0f172a');
      pxRect(x + 5, y - 3, 8, 6, '#0f172a');
      pxRect(x - 10, y - 2, 4, 4, '#facc15');
      pxRect(x + 7, y - 2, 4, 4, '#facc15');

      pxRect(x - 13, y + 7, 26, 7, '#0f172a');
      for (const tx of [-11, -5, 1, 7]) {
        pxRect(x + tx, y + 7, 3, 3, '#ffffff');
      }

      if (canBeSmacked && m.armorMs <= 0) {
        const bounce = Math.round(Math.sin(m.phase * 3) * 2);
        pxRect(x - 7, y - 36 + bounce, 14, 4, '#4ade80');
        pxRect(x - 3, y - 32 + bounce, 6, 3, '#4ade80');
      }
      return;
    }

    if (m.type === 'mail') {
      const wingLift = Math.sin(m.phase * 2.2) > 0 ? -5 : 0;
      pxRect(x - 16, y - 3 + wingLift, 6, 7, '#312e81');
      pxRect(x + 10, y - 3 + wingLift, 6, 7, '#312e81');

      const bodyCol = flash ? '#ffffff' : canBeSmacked ? '#60a5fa' : '#f8fafc';
      pxRect(x - 11, y - 8, 22, 16, '#0f172a');
      pxRect(x - 10, y - 7, 20, 14, bodyCol);
      pxRect(x - 8, y - 5, 16, 3, '#94a3b8');
      pxRect(x - 3, y - 2, 6, 5, '#e11d48');
      pxRect(x - 7, y + 2, 3, 3, '#0f172a');
      pxRect(x + 4, y + 2, 3, 3, '#0f172a');
    } else if (m.type === 'paper') {
      const sheetCol = flash ? '#ffffff' : canBeSmacked ? '#7dd3fc' : '#f1f5f9';
      pxRect(x - 11, y - 13, 22, 24, '#0f172a');
      pxRect(x - 10, y - 12, 20, 22, sheetCol);
      pxRect(x - 8, y - 10, 6, 7, '#e11d48');
      pxRect(x + 1, y - 8, 7, 2, '#64748b');
      pxRect(x - 6, y + 1, 4, 4, '#0f172a');
      pxRect(x + 2, y + 1, 4, 4, '#0f172a');
    } else if (m.type === 'clock') {
      const jiggle = Math.round(Math.sin(m.phase * 3.5) * 1.5);
      pxRect(x - 12 + jiggle, y - 15, 6, 4, '#fbbf24');
      pxRect(x + 6 + jiggle, y - 15, 6, 4, '#fbbf24');

      const rimCol = flash ? '#ffffff' : canBeSmacked ? '#0284c7' : '#dc2626';
      pxRect(x - 12, y - 10, 24, 21, '#0f172a');
      pxRect(x - 11, y - 9, 22, 19, rimCol);
      pxRect(x - 8, y - 6, 16, 13, '#fff1f2');
      pxRect(x - 1, y - 5, 2, 6, '#0f172a');
      pxRect(x - 5, y + 2, 3, 3, '#dc2626');
      pxRect(x + 2, y + 2, 3, 3, '#dc2626');
    } else {
      const headCol = flash ? '#ffffff' : canBeSmacked ? '#2563eb' : '#b91c1c';
      pxRect(x - 14, y - 13, 28, 26, '#0f172a');
      pxRect(x - 13, y - 12, 26, 7, headCol);
      pxRect(x - 13, y - 5, 26, 17, '#f8fafc');
      pxRect(x - 8, y - 2, 4, 4, '#0f172a');
      pxRect(x + 4, y - 2, 4, 4, '#0f172a');
      pxRect(x - 8, y + 5, 16, 4, '#0f172a');
    }

    if (canBeSmacked) {
      const bounce = Math.round(Math.sin(m.phase * 2.5) * 2);
      pxRect(x - 4, y - m.radius - 10 + bounce, 8, 2, '#4ade80');
      pxRect(x - 2, y - m.radius - 8 + bounce, 4, 2, '#4ade80');
    }
  }

  function drawSwinburnePanda(p) {
    if (p.invulnMs > 0 && Math.floor(p.invulnMs / 85) % 2 === 1) {
      return;
    }

    const x = p.x;
    const y = p.y;
    const step = Math.sin(p.walkPhase) * 2.6;

    if (!p.isBuff) {
      pxRect(x - 11, y + 10, 22, 5, 'rgba(0, 0, 0, 0.35)');
      pxRect(x - 8, y + 7 + step * 0.5, 6, 6, '#0f1219');
      pxRect(x + 2, y + 7 - step * 0.5, 6, 6, '#0f1219');

      pxRect(x - 11, y - 4, 22, 13, '#0f1219');
      pxRect(x - 10, y - 3, 20, 11, '#dc1e28');
      pxRect(x - 4, y - 3, 8, 2, '#ffffff');
      pxRect(x + 3, y + 1, 4, 3, '#fbbf24');

      pxRect(x - 14, y - 2, 4, 5, '#dc1e28');
      pxRect(x + 10, y - 2, 4, 5, '#dc1e28');
      pxRect(x - 14, y + 3 - step * 0.4, 4, 4, '#141722');
      pxRect(x + 10, y + 3 + step * 0.4, 4, 4, '#141722');

      pxRect(x - 12, y - 21, 6, 6, '#0f1219');
      pxRect(x + 6, y - 21, 6, 6, '#0f1219');
      pxRect(x - 11, y - 17, 22, 14, '#0f1219');
      pxRect(x - 10, y - 16, 20, 12, '#ffffff');

      const look = p.facing * 1.2;
      pxRect(x - 8 + look, y - 12, 5, 5, '#141722');
      pxRect(x + 3 + look, y - 12, 5, 5, '#141722');
      pxRect(x - 6 + look, y - 11, 2, 2, '#ffffff');
      pxRect(x + 5 + look, y - 11, 2, 2, '#ffffff');
      pxRect(x - 1.5 + look, y - 8, 3, 2, '#0f1219');

      const ratio = Math.min(1, p.foodPoints / p.foodGoal);
      pxRect(x - 12, y - 26, 24, 4, '#0f172a');
      pxRect(x - 11, y - 25, Math.round(22 * ratio), 2, '#ffd166');
      return;
    }

    // BUFF MUSCULAR SWINBURNE PANDA
    const pulse = Math.round(Math.sin(game.clockSec * 12) * 2);
    pxRect(x - 24 - pulse, y - 26 - pulse, 48 + pulse * 2, 44 + pulse * 2, 'rgba(255, 209, 102, 0.28)');

    pxRect(x - 18, y + 14, 36, 6, 'rgba(0, 0, 0, 0.42)');
    pxRect(x - 13, y + 9 + step * 0.6, 9, 8, '#0f1219');
    pxRect(x + 4, y + 9 - step * 0.6, 9, 8, '#0f1219');

    pxRect(x - 18, y - 9, 36, 20, '#0f1219');
    pxRect(x - 17, y - 8, 34, 13, '#dc1e28');
    pxRect(x - 13, y + 4, 26, 6, '#b91c1c');

    pxRect(x - 14, y - 2, 12, 2, '#88131a');
    pxRect(x + 2, y - 2, 12, 2, '#88131a');
    pxRect(x - 1, y - 6, 2, 15, '#88131a');
    pxRect(x - 7, y + 2, 14, 1, '#f87171');
    pxRect(x - 7, y + 5, 14, 1, '#f87171');
    pxRect(x + 5, y - 6, 6, 4, '#ffffff');
    pxRect(x + 6, y - 5, 4, 2, '#fbbf24');

    pxRect(x - 27, y - 9, 10, 11, '#0f1219');
    pxRect(x - 26, y - 8, 8, 9, '#1e2433');
    pxRect(x - 24, y - 7, 4, 3, '#3b445e');
    pxRect(x - 28, y - 13, 7, 6, '#141722');

    pxRect(x + 17, y - 9, 10, 11, '#0f1219');
    pxRect(x + 18, y - 8, 8, 9, '#1e2433');
    pxRect(x + 20, y - 7, 4, 3, '#3b445e');
    pxRect(x + 21, y - 13, 7, 6, '#141722');

    pxRect(x - 13, y - 27, 6, 6, '#0f1219');
    pxRect(x + 7, y - 27, 6, 6, '#0f1219');
    pxRect(x - 12, y - 23, 24, 15, '#0f1219');
    pxRect(x - 11, y - 22, 22, 13, '#ffffff');
    pxRect(x - 11, y - 21, 22, 3, '#dc1e28');
    pxRect(x - 3, y - 21, 6, 3, '#ffd166');

    const look = p.facing * 1.5;
    pxRect(x - 8 + look, y - 17, 6, 5, '#0f1219');
    pxRect(x + 2 + look, y - 17, 6, 5, '#0f1219');
    pxRect(x - 6 + look, y - 16, 2, 2, '#ffd166');
    pxRect(x + 4 + look, y - 16, 2, 2, '#ffd166');
    pxRect(x - 2 + look, y - 12, 4, 2, '#0f1219');

    if (p.smackAnimMs <= 0) {
      const lx = x + p.facing * 23;
      const ly = y - 16;
      pxRect(lx - 7, ly - 5, 14, 10, '#0f172a');
      pxRect(lx - 6, ly - 4, 12, 8, '#cbd5e1');
      pxRect(lx - 4, ly - 3, 8, 5, '#38bdf8');
    }
  }

  function drawLaptopSmackEffects() {
    for (const sw of game.laptopSwings) {
      const t = Math.min(1, sw.elapsed / sw.duration);
      const midX = (sw.fromX + sw.tx) / 2;
      const midY = Math.min(sw.fromY, sw.ty) - 22;
      const curX = (1 - t) * (1 - t) * sw.fromX + 2 * (1 - t) * t * midX + t * t * sw.tx;
      const curY = (1 - t) * (1 - t) * (sw.fromY - 18) + 2 * (1 - t) * t * midY + t * t * sw.ty;

      pxRect(curX - sw.dir * 10, curY - 4, 16, 6, 'rgba(255, 209, 102, 0.65)');

      const lx = Math.round(curX);
      const ly = Math.round(curY);
      pxRect(lx - 12, ly - 11, 24, 15, '#0f172a');
      pxRect(lx - 11, ly - 10, 22, 13, '#e2e8f0');
      pxRect(lx - 9, ly - 8, 18, 9, '#38bdf8');
      pxRect(lx - 7, ly - 6, 10, 2, '#ffffff');
      pxRect(lx - 7, ly - 3, 13, 2, '#bae6fd');
      pxRect(lx - 14, ly + 3, 28, 6, '#0f172a');
      pxRect(lx - 13, ly + 4, 26, 4, '#94a3b8');

      if (t > 0.25 && t < 0.88) {
        const ix = Math.round(sw.tx);
        const iy = Math.round(sw.ty);
        pxRect(ix - 16, iy - 3, 32, 6, '#ffd166');
        pxRect(ix - 3, iy - 16, 6, 32, '#ffd166');
        pxRect(ix - 10, iy - 10, 20, 20, '#ffffff');
        pxRect(ix - 6, iy - 6, 12, 12, '#ff4d6d');
      }
    }
  }

  function drawBossHealthBarOnCanvas() {
    const boss = game.monsters.find((m) => m.isBoss);
    if (!boss) return;

    const barW = 220;
    const bx = Math.round((WORLD_W - barW) / 2);
    const by = 42;

    pxRect(bx - 3, by - 3, barW + 6, 14, '#0f172a');
    pxRect(bx, by, barW, 8, '#3f1d28');
    const fillW = Math.max(0, Math.round(barW * (boss.hp / boss.maxHp)));
    pxRect(bx, by, fillW, 8, '#ef4444');
    pxRect(bx, by, fillW, 3, '#fca5a5');

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 8px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${boss.name} (${boss.hp}/${boss.maxHp})`, WORLD_W / 2, by + 7);
  }

  function renderGame() {
    ctx.save();
    if (game.shakeTimer > 0) {
      ctx.translate(Math.round(randRange(-4, 4)), Math.round(randRange(-4, 4)));
    }

    drawClassroomEnvironment();

    const queue = [];
    for (const d of game.desks) {
      queue.push({ footY: d.y + d.h, draw: () => drawClassroomDesk(d) });
    }
    for (const f of game.foods) {
      queue.push({ footY: f.y + 8, draw: () => drawFoodOrHealingItem(f) });
    }
    for (const m of game.monsters) {
      queue.push({ footY: m.y + m.radius, draw: () => drawMonsterOrBoss(m) });
    }
    if (game.panda) {
      queue.push({
        footY: game.panda.y + (game.panda.isBuff ? 15 : 11),
        draw: () => drawSwinburnePanda(game.panda),
      });
    }

    queue.sort((a, b) => a.footY - b.footY);
    for (const item of queue) {
      item.draw();
    }

    for (const pr of game.projectiles) {
      pxRect(pr.x - 5, pr.y - 6, 10, 12, '#0f172a');
      pxRect(pr.x - 4, pr.y - 5, 8, 10, '#ffffff');
      pxRect(pr.x - 2, pr.y - 3, 4, 4, '#dc2626');
    }

    drawLaptopSmackEffects();

    for (const pt of game.particles) {
      pxRect(pt.x, pt.y, pt.size, pt.size, pt.color);
    }

    ctx.font = 'bold 9px Consolas, "Courier New", monospace';
    ctx.textAlign = 'center';
    for (const pop of game.popups) {
      const px = Math.round(pop.x);
      const py = Math.round(pop.y);
      ctx.fillStyle = '#07090f';
      ctx.fillText(pop.text, px - 1, py);
      ctx.fillText(pop.text, px + 1, py);
      ctx.fillText(pop.text, px, py - 1);
      ctx.fillText(pop.text, px, py + 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, px, py);
    }

    drawBossHealthBarOnCanvas();

    // Brief golden doorway flash when entering a new classroom!
    if (game.transitionFlashMs > 0) {
      const alpha = Math.min(0.65, game.transitionFlashMs / 260);
      pxRect(0, 0, WORLD_W, WORLD_H, `rgba(254, 240, 138, ${alpha.toFixed(2)})`);
    }

    ctx.restore();
  }

  function gameLoop(nowMs) {
    if (!game.active) return;

    const rawDt = game.lastFrameMs ? (nowMs - game.lastFrameMs) / 1000 : 0.016;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    game.lastFrameMs = nowMs;

    if (game.running) {
      updateGame(dt);
    }
    renderGame();

    game.rafId = window.requestAnimationFrame(gameLoop);
  }

  function exitToClock() {
    game.active = false;
    game.running = false;
    if (game.rafId) {
      window.cancelAnimationFrame(game.rafId);
      game.rafId = 0;
    }
    keys.clear();
    window.dispatchEvent(new CustomEvent('healingbox:exit-game'));
  }

  // Enter Game Mode -> Show 4-Term & 5-Subject Keyboard Selector!
  window.addEventListener('healingbox:enter-game', () => {
    if (game.rafId) {
      window.cancelAnimationFrame(game.rafId);
      game.rafId = 0;
    }
    game.active = true;
    game.lastFrameMs = 0;

    launchStage(game.selectedTermIdx, game.selectedSubjIdx);
    showTermSelector(0); // Focus starts on Row 0 (Term row) so user navigates with Arrow Keys + Enter
    renderGame();
    game.rafId = window.requestAnimationFrame(gameLoop);
  });

  // Pure Keyboard Controller (Arrow Keys + Enter + Space + Escape)
  window.addEventListener('keydown', (event) => {
    if (!game.active) return;

    if (game.screen === 'selector') {
      if (
        event.code === 'ArrowUp' ||
        event.code === 'ArrowDown' ||
        event.code === 'ArrowLeft' ||
        event.code === 'ArrowRight' ||
        event.key === 'Enter'
      ) {
        event.preventDefault();
        handleSelectorKey(event.code, event.key);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        exitToClock();
        return;
      }
      return;
    }

    if (game.screen === 'lost' || game.screen === 'graduated') {
      if (
        event.code === 'ArrowUp' ||
        event.code === 'ArrowDown' ||
        event.code === 'ArrowLeft' ||
        event.code === 'ArrowRight' ||
        event.key === 'Enter'
      ) {
        event.preventDefault();
        handleModalKey(event.code, event.key);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        showTermSelector(1);
        return;
      }
      return;
    }

    // Active Gameplay Controls
    if (event.code === 'Space' || event.key === 'Enter') {
      event.preventDefault();
      triggerActionButton();
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      showTermSelector(1);
      return;
    }

    if (
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight' ||
      event.code === 'KeyW' ||
      event.code === 'KeyA' ||
      event.code === 'KeyS' ||
      event.code === 'KeyD'
    ) {
      event.preventDefault();
      keys.add(event.code);
    }
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
  });
})();
