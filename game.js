(() => {
  'use strict';

  // --- Canvas & DOM Setup ---
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const W = 960;
  const H = 620;

  const scoreValueEl = document.getElementById('scoreValue');
  const comboValueEl = document.getElementById('comboValue');
  const comboPillEl = document.getElementById('comboPill');
  const timerValueEl = document.getElementById('timerValue');
  const timerPillEl = document.getElementById('timerPill');
  const bestValueEl = document.getElementById('bestValue');
  const modeToggleBtn = document.getElementById('modeToggleBtn');
  const soundToggleBtn = document.getElementById('soundToggleBtn');
  const restartBtn = document.getElementById('restartBtn');

  const overlayEl = document.getElementById('overlay');
  const overlayBadgeEl = document.getElementById('overlayBadge');
  const overlayTitleEl = document.getElementById('overlayTitle');
  const overlayDescEl = document.getElementById('overlayDesc');
  const overlaySummaryEl = document.getElementById('overlaySummary');
  const finalScoreEl = document.getElementById('finalScore');
  const finalCatchesEl = document.getElementById('finalCatches');
  const finalStreakEl = document.getElementById('finalStreak');
  const playBtn = document.getElementById('playBtn');
  const modeChips = Array.from(document.querySelectorAll('.mode-chip'));

  // Setup crisp HiDPI backing store
  function configureCanvasDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  configureCanvasDPI();
  window.addEventListener('resize', configureCanvasDPI);

  // --- Audio Engine (Pure Web Audio API) ---
  const audio = {
    ctx: null,
    master: null,
    enabled: true,
    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.master = this.ctx.createGain();
          this.master.gain.value = 1.85;
          this.master.connect(this.ctx.destination);
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        return this.ctx.resume().catch(() => {});
      }
      return Promise.resolve();
    },
    withCtx(fn) {
      if (!this.enabled) return;
      const p = this.init();
      if (!this.ctx || !this.master) return;
      if (this.ctx.state === 'running') {
        fn(this.ctx, this.master, this.ctx.currentTime);
      } else {
        p.then(() => {
          if (this.enabled && this.ctx && this.ctx.state === 'running') {
            fn(this.ctx, this.master, this.ctx.currentTime);
          }
        });
      }
    },
    playJump(isSuper = false) {
      this.withCtx((c, dest, now) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(isSuper ? 220 : 270, now);
        osc.frequency.exponentialRampToValueAtTime(isSuper ? 620 : 490, now + (isSuper ? 0.16 : 0.11));

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(isSuper ? 0.18 : 0.13, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (isSuper ? 0.18 : 0.13));

        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + 0.2);

        if (isSuper) {
          // Cute little cat "prrrp!" chirp
          const chirp = c.createOscillator();
          const cg = c.createGain();
          chirp.type = 'sine';
          chirp.frequency.setValueAtTime(520, now + 0.02);
          chirp.frequency.exponentialRampToValueAtTime(840, now + 0.14);
          cg.gain.setValueAtTime(0.001, now + 0.02);
          cg.gain.linearRampToValueAtTime(0.11, now + 0.06);
          cg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          chirp.connect(cg);
          cg.connect(dest);
          chirp.start(now + 0.02);
          chirp.stop(now + 0.17);
        }
      });
    },
    playLand() {
      this.withCtx((c, dest, now) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(65, now + 0.07);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + 0.09);
      });
    },
    playCatch(streak, isSuper) {
      this.withCtx((c, dest, now) => {
        const baseFreq = 460 + Math.min(streak, 8) * 55;

        // Happy chime arpeggio
        const notes = isSuper ? [baseFreq, baseFreq * 1.25, baseFreq * 1.5] : [baseFreq, baseFreq * 1.25];
        notes.forEach((freq, i) => {
          const osc = c.createOscillator();
          const gain = c.createGain();
          const t = now + i * 0.055;
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(0.16, t + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
          osc.connect(gain);
          gain.connect(dest);
          osc.start(t);
          osc.stop(t + 0.24);
        });

        // Playful tiny meow inflection on high streak or super pounce
        if (isSuper || streak >= 3) {
          const meow = c.createOscillator();
          const mg = c.createGain();
          meow.type = 'sine';
          meow.frequency.setValueAtTime(620, now + 0.04);
          meow.frequency.exponentialRampToValueAtTime(880, now + 0.11);
          meow.frequency.exponentialRampToValueAtTime(660, now + 0.21);
          mg.gain.setValueAtTime(0.001, now + 0.04);
          mg.gain.linearRampToValueAtTime(0.09, now + 0.08);
          mg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          meow.connect(mg);
          mg.connect(dest);
          meow.start(now + 0.04);
          meow.stop(now + 0.23);
        }
      });
    },
    playLaserZip() {
      this.withCtx((c, dest, now) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(980, now);
        osc.frequency.exponentialRampToValueAtTime(1450, now + 0.06);
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + 0.08);
      });
    },
    playToyBat() {
      this.withCtx((c, dest, now) => {
        for (let i = 0; i < 3; i++) {
          const t = now + i * 0.045;
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(340 + i * 90, t);
          osc.frequency.exponentialRampToValueAtTime(190, t + 0.035);
          gain.gain.setValueAtTime(0.06, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
          osc.connect(gain);
          gain.connect(dest);
          osc.start(t);
          osc.stop(t + 0.045);
        }
      });
    },
    playGameOver() {
      this.withCtx((c, dest, now) => {
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          const t = now + i * 0.1;
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(0.15, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
          osc.connect(gain);
          gain.connect(dest);
          osc.start(t);
          osc.stop(t + 0.37);
        });
      });
    },
  };

  // Unlock Web Audio on any first user gesture (keyboard, mouse, or touch)
  const unlockAudio = () => {
    audio.init();
  };
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });
  window.addEventListener('touchstart', unlockAudio, { passive: true });

  // --- Living Room Geometry (Inspired by the Photo!) ---
  const ROOM = {
    padX: 34,
    topWall: 56,
    bottomWall: H - 30,
    rug: { x: 52, y: 214, w: W - 104, h: H - 246 },
  };

  const TABLE = {
    x: 495,
    y: 152,
    radius: 106,
    height: 30, // jump elevation height
    legRadius: 11,
    legs: [
      { x: 495 - 70, y: 152 - 42 },
      { x: 495 + 70, y: 152 - 42 },
      { x: 495 - 66, y: 152 + 54 },
      { x: 495 + 66, y: 152 + 54 },
    ],
  };

  const TOY = {
    x: 240,
    y: 446,
    radius: 44,
    batCooldown: 0,
    wobble: 0,
    balls: [
      { tier: 0, angle: 1.35, speed: 0.45, color: '#ecd257', highlight: '#fff3a8', orbitR: 20, yOff: -24 }, // Yellow (top/mid)
      { tier: 1, angle: 0.22, speed: -0.35, color: '#213456', highlight: '#4a689c', orbitR: 28, yOff: -12 }, // Navy blue
      { tier: 2, angle: 5.85, speed: 0.3, color: '#ea5b8b', highlight: '#ffa5c3', orbitR: 35, yOff: 1 }, // Pink bottom
    ],
  };

  // --- Pre-rendered Living Room Floor + Vintage Area Rug ---
  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = W;
  bgCanvas.height = H;
  const bgCtx = bgCanvas.getContext('2d');

  // Deterministic pseudo-random for rich rug motif
  function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function buildRoomBackground() {
    const rand = seededRandom(4219);

    // 1. Light cool-taupe hardwood planks (matching the photo!)
    bgCtx.fillStyle = '#b9afa2';
    bgCtx.fillRect(0, 0, W, H);

    const plankW = 88;
    for (let x = 0; x < W; x += plankW) {
      const shade = (rand() - 0.5) * 14;
      const r = Math.round(182 + shade);
      const g = Math.round(172 + shade);
      const b = Math.round(160 + shade);
      bgCtx.fillStyle = `rgb(${r},${g},${b})`;
      bgCtx.fillRect(x, 0, plankW, H);

      // Subtle vertical wood grain lines
      bgCtx.strokeStyle = 'rgba(92, 80, 68, 0.08)';
      bgCtx.lineWidth = 1;
      for (let gLine = 0; gLine < 6; gLine++) {
        const gx = x + 6 + rand() * (plankW - 12);
        bgCtx.beginPath();
        bgCtx.moveTo(gx, 0);
        bgCtx.bezierCurveTo(
          gx + (rand() - 0.5) * 8,
          H * 0.33,
          gx + (rand() - 0.5) * 8,
          H * 0.66,
          gx + (rand() - 0.5) * 4,
          H
        );
        bgCtx.stroke();
      }

      // Plank seams
      bgCtx.strokeStyle = 'rgba(72, 62, 54, 0.22)';
      bgCtx.beginPath();
      bgCtx.moveTo(x, 0);
      bgCtx.lineTo(x, H);
      bgCtx.stroke();

      // Horizontal plank joints
      const jointY = 80 + rand() * 240;
      bgCtx.beginPath();
      bgCtx.moveTo(x, jointY);
      bgCtx.lineTo(x + plankW, jointY);
      bgCtx.stroke();
    }

    // Subtle wall baseboard at top
    const wallGrad = bgCtx.createLinearGradient(0, 0, 0, 44);
    wallGrad.addColorStop(0, '#8f867d');
    wallGrad.addColorStop(0.75, '#a89f95');
    wallGrad.addColorStop(1, '#7a7066');
    bgCtx.fillStyle = wallGrad;
    bgCtx.fillRect(0, 0, W, 38);
    bgCtx.fillStyle = 'rgba(40, 32, 26, 0.2)';
    bgCtx.fillRect(0, 38, W, 6);

    // 2. Cozy Vintage Cream Area Rug (inspired by the photo!)
    const { x: rx, y: ry, w: rw, h: rh } = ROOM.rug;

    // Soft drop shadow under rug
    bgCtx.save();
    bgCtx.fillStyle = 'rgba(42, 34, 28, 0.22)';
    roundRect(bgCtx, rx + 3, ry + 5, rw, rh, 10);
    bgCtx.fill();

    // Rug base cream fabric
    const rugGrad = bgCtx.createLinearGradient(rx, ry, rx, ry + rh);
    rugGrad.addColorStop(0, '#ebe7df');
    rugGrad.addColorStop(0.5, '#f2eee7');
    rugGrad.addColorStop(1, '#e5dfd5');
    bgCtx.fillStyle = rugGrad;
    roundRect(bgCtx, rx, ry, rw, rh, 8);
    bgCtx.fill();

    // Clip to rug bounds for woven pattern
    bgCtx.clip();

    // Fine woven texture speckle
    for (let i = 0; i < 3400; i++) {
      const px = rx + rand() * rw;
      const py = ry + rand() * rh;
      bgCtx.fillStyle = rand() > 0.5 ? 'rgba(130, 122, 112, 0.14)' : 'rgba(255, 255, 255, 0.35)';
      bgCtx.fillRect(px, py, 2 + rand() * 3, 1.5);
    }

    // Distressed vintage border frame
    bgCtx.strokeStyle = 'rgba(112, 118, 124, 0.24)';
    bgCtx.lineWidth = 10;
    bgCtx.strokeRect(rx + 22, ry + 20, rw - 44, rh - 40);
    bgCtx.strokeStyle = 'rgba(164, 142, 112, 0.26)';
    bgCtx.lineWidth = 2;
    bgCtx.strokeRect(rx + 34, ry + 32, rw - 68, rh - 64);

    // Vintage botanical/floral medallions (slate-blue, warm taupe, charcoal accents like photo)
    const palette = [
      'rgba(78, 92, 104, 0.34)',   // slate blue-grey
      'rgba(156, 134, 100, 0.34)', // warm khaki-gold
      'rgba(96, 92, 86, 0.28)',    // muted charcoal
      'rgba(136, 114, 90, 0.3)',   // warm brown
    ];

    const cols = 8;
    const rows = 4;
    const cellW = (rw - 80) / cols;
    const cellH = (rh - 72) / rows;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const cx = rx + 40 + cellW * (col + 0.5) + (row % 2 === 0 ? 0 : 12);
        const cy = ry + 36 + cellH * (row + 0.5);
        drawRugMotif(bgCtx, cx, cy, 16 + rand() * 9, palette[(row + col) % palette.length], palette[(row * 2 + col + 1) % palette.length], rand);
      }
    }

    // Subtle distressed cream overlay so motifs look soft & woven
    for (let i = 0; i < 420; i++) {
      const px = rx + rand() * rw;
      const py = ry + rand() * rh;
      bgCtx.fillStyle = 'rgba(242, 238, 231, 0.36)';
      bgCtx.beginPath();
      bgCtx.ellipse(px, py, 5 + rand() * 14, 2 + rand() * 5, rand() * Math.PI, 0, Math.PI * 2);
      bgCtx.fill();
    }

    bgCtx.restore();

    // Rug edge binding
    bgCtx.strokeStyle = 'rgba(155, 145, 132, 0.55)';
    bgCtx.lineWidth = 2;
    roundRect(bgCtx, rx, ry, rw, rh, 8);
    bgCtx.stroke();

    // Warm diagonal afternoon sunbeam across the right side of the rug
    const sunGrad = bgCtx.createLinearGradient(W * 0.55, 120, W * 0.96, H * 0.85);
    sunGrad.addColorStop(0, 'rgba(255, 245, 214, 0.0)');
    sunGrad.addColorStop(0.45, 'rgba(255, 245, 214, 0.14)');
    sunGrad.addColorStop(1, 'rgba(255, 245, 214, 0.03)');
    bgCtx.fillStyle = sunGrad;
    bgCtx.beginPath();
    bgCtx.moveTo(W * 0.58, 0);
    bgCtx.lineTo(W, 0);
    bgCtx.lineTo(W, H * 0.9);
    bgCtx.lineTo(W * 0.44, H * 0.72);
    bgCtx.closePath();
    bgCtx.fill();
  }

  function drawRugMotif(c, cx, cy, r, primary, secondary, rand) {
    c.save();
    c.translate(cx, cy);
    c.rotate((rand() - 0.5) * 0.4);
    c.fillStyle = primary;
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      c.beginPath();
      c.ellipse(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.36, r * 0.2, a, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = secondary;
    c.beginPath();
    c.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  buildRoomBackground();

  // --- Game State ---
  const STORAGE_KEY = 'laser_pounce_best_score_v1';
  let bestScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
  bestValueEl.textContent = bestScore;

  const game = {
    mode: 'arcade', // 'arcade' (60s) | 'cozy' (endless)
    state: 'title', // 'title' | 'playing' | 'gameover'
    score: 0,
    catches: 0,
    streak: 1,
    maxStreak: 1,
    streakTimer: 0,
    timeLeft: 60,
    shakeTime: 0,
    shakeIntensity: 0,
    elapsed: 0,
  };

  // --- Cat Entity (Modeled on the User's Fluffy Grey-Brown Tabby!) ---
  const cat = {
    x: 495,
    y: 365,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    groundZ: 0,
    facing: Math.PI * 0.25,
    radius: 21,
    animTime: 0,
    stridePhase: 0,
    crouching: false,
    charge: 0, // 0..1 wiggle-butt charge
    wigglePhase: 0,
    isPouncing: false,
    isSuperPounce: false,
    jumpBuffer: 0,
    catchFreeze: 0,
    squashX: 1,
    squashY: 1,
    earTwitch: 0,
    tailWag: 0,
    pawsDownFx: 0,
  };

  // --- Laser Dot Entity ---
  const laser = {
    x: 680,
    y: 420,
    vx: 0,
    vy: 0,
    onTable: false,
    state: 'tease', // 'tease' | 'pause' | 'zip' | 'hidden'
    stateTimer: 1.2,
    targetX: 680,
    targetY: 420,
    teaseCenterX: 680,
    teaseCenterY: 420,
    teasePhase: 0,
    evadeCooldown: 0,
    pulse: 0,
    trail: [],
  };

  // --- Particles & Floating Popups ---
  const particles = [];
  const popups = [];
  const dustMotes = Array.from({ length: 18 }, () => ({
    x: W * 0.45 + Math.random() * W * 0.52,
    y: 40 + Math.random() * (H - 80),
    r: 1.1 + Math.random() * 1.8,
    phase: Math.random() * Math.PI * 2,
    speed: 6 + Math.random() * 10,
  }));

  // --- Input Handling ---
  const keys = new Set();
  const pointer = { x: W / 2, y: H / 2, active: false };

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (!keys.has(code)) {
      keys.add(code);
      if (code === 'Space') {
        if (game.state === 'playing') {
          cat.jumpBuffer = 0.14;
        } else if (game.state === 'title' || game.state === 'gameover') {
          startGame();
        }
      }
      if (code === 'KeyR' && game.state === 'playing') {
        startGame();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    const code = e.code;
    keys.delete(code);
    // Releasing Shift while crouched triggers the Wiggle Super-Pounce!
    if ((code === 'ShiftLeft' || code === 'ShiftRight') && game.state === 'playing') {
      if (cat.crouching && cat.charge > 0.16 && cat.z <= cat.groundZ + 1) {
        triggerPounce(true);
      }
      cat.crouching = false;
      cat.charge = 0;
    }
  });

  window.addEventListener('blur', () => {
    keys.clear();
    cat.crouching = false;
    cat.charge = 0;
  });

  function getCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
    };
  }

  canvas.addEventListener('mousemove', (e) => {
    const pt = getCanvasCoords(e.clientX, e.clientY);
    pointer.x = pt.x;
    pointer.y = pt.y;
    pointer.active = true;
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (game.state !== 'playing') return;
    audio.init();
    const pt = getCanvasCoords(e.clientX, e.clientY);
    const dx = pt.x - cat.x;
    const dy = pt.y - cat.y;
    if (Math.hypot(dx, dy) > 8) {
      cat.facing = Math.atan2(dy, dx);
    }
    cat.jumpBuffer = 0.14;
  });

  // --- UI Controls ---
  function setMode(newMode) {
    game.mode = newMode;
    modeToggleBtn.textContent = newMode === 'arcade' ? 'Mode: 60s' : 'Mode: Cozy';
    timerPillEl.style.display = newMode === 'arcade' ? 'flex' : 'none';
    modeChips.forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.mode === newMode);
    });
  }

  modeChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      setMode(chip.dataset.mode);
    });
  });

  modeToggleBtn.addEventListener('click', () => {
    modeToggleBtn.blur();
    setMode(game.mode === 'arcade' ? 'cozy' : 'arcade');
    if (game.state === 'playing') {
      startGame();
    }
  });

  soundToggleBtn.addEventListener('click', () => {
    soundToggleBtn.blur();
    audio.enabled = !audio.enabled;
    soundToggleBtn.textContent = audio.enabled ? 'Sound: On' : 'Sound: Off';
  });

  restartBtn.addEventListener('click', () => {
    restartBtn.blur();
    startGame();
  });
  playBtn.addEventListener('click', () => {
    playBtn.blur();
    startGame();
  });

  // --- Helpers ---
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + diff * t;
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function addPopup(x, y, text, color = '#fff', size = 18) {
    popups.push({
      x,
      y,
      text,
      color,
      size,
      life: 0.95,
      maxLife: 0.95,
      vy: -42,
    });
  }

  function spawnParticles(x, y, count, color, opts = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (opts.minSpd ?? 35) + Math.random() * ((opts.maxSpd ?? 140) - (opts.minSpd ?? 35));
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd + (opts.vyBias ?? -18),
        r: (opts.minR ?? 2.5) + Math.random() * ((opts.maxR ?? 5.5) - (opts.minR ?? 2.5)),
        color: Array.isArray(color) ? color[i % color.length] : color,
        life: (opts.life ?? 0.45) * (0.7 + Math.random() * 0.6),
        maxLife: opts.life ?? 0.45,
        star: !!opts.star,
      });
    }
  }

  function triggerShake(intensity, duration = 0.16) {
    game.shakeIntensity = Math.max(game.shakeIntensity, intensity);
    game.shakeTime = Math.max(game.shakeTime, duration);
  }

  // --- Start / Reset ---
  function startGame() {
    audio.init();
    game.state = 'playing';
    game.score = 0;
    game.catches = 0;
    game.streak = 1;
    game.maxStreak = 1;
    game.streakTimer = 0;
    game.timeLeft = 60;
    game.shakeTime = 0;

    cat.x = 495;
    cat.y = 375;
    cat.vx = 0;
    cat.vy = 0;
    cat.z = 0;
    cat.vz = 0;
    cat.groundZ = 0;
    cat.facing = 0.25;
    cat.crouching = false;
    cat.charge = 0;
    cat.isPouncing = false;
    cat.isSuperPounce = false;
    cat.jumpBuffer = 0;
    cat.catchFreeze = 0;

    particles.length = 0;
    popups.length = 0;

    spawnLaserAtNewSpot(false);
    updateHud();
    overlayEl.classList.add('hidden');
  }

  function endGame() {
    game.state = 'gameover';
    audio.playGameOver();

    if (game.score > bestScore) {
      bestScore = game.score;
      localStorage.setItem(STORAGE_KEY, String(bestScore));
      bestValueEl.textContent = bestScore;
    }

    overlayBadgeEl.textContent = game.score >= bestScore && game.score > 0 ? 'New High Score!' : 'Time Up!';
    overlayTitleEl.textContent = game.catches >= 18 ? 'Supreme Laser Hunter!' : game.catches >= 10 ? 'Mighty Tabby Pouncer!' : 'Good Chase, Kitty!';
    overlayDescEl.textContent = 'Your tabby had a blast tearing up the living room rug. Ready for another round?';
    finalScoreEl.textContent = String(game.score);
    finalCatchesEl.textContent = String(game.catches);
    finalStreakEl.textContent = `x${game.maxStreak}`;
    overlaySummaryEl.classList.remove('hidden');
    playBtn.textContent = 'Play Again';
    overlayEl.classList.remove('hidden');
  }

  function updateHud() {
    if (game.score > bestScore) {
      bestScore = game.score;
      localStorage.setItem(STORAGE_KEY, String(bestScore));
    }
    scoreValueEl.textContent = String(game.score);
    comboValueEl.textContent = `x${game.streak}`;
    comboPillEl.classList.toggle('hot', game.streak >= 3);
    if (game.mode === 'arcade') {
      timerValueEl.textContent = `${Math.ceil(game.timeLeft)}s`;
    }
    bestValueEl.textContent = String(bestScore);
  }

  // --- Laser Spawning & AI ---
  function pickRandomRoomPoint(allowTable = true) {
    // ~16% chance to tease on top of the coffee table!
    if (allowTable && Math.random() < 0.16) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * (TABLE.radius - 30);
      return {
        x: TABLE.x + Math.cos(a) * r,
        y: TABLE.y + Math.sin(a) * r,
        onTable: true,
      };
    }

    for (let tries = 0; tries < 25; tries++) {
      const x = ROOM.padX + 26 + Math.random() * (W - (ROOM.padX + 26) * 2);
      const y = ROOM.topWall + 24 + Math.random() * (ROOM.bottomWall - ROOM.topWall - 44);
      // Avoid spawning right inside the pink ball tower or directly on top of cat
      if (dist(x, y, TOY.x, TOY.y) < TOY.radius + 26) continue;
      if (dist(x, y, cat.x, cat.y) < 140) continue;
      // Avoid table legs
      let hitsLeg = false;
      for (const leg of TABLE.legs) {
        if (dist(x, y, leg.x, leg.y) < TABLE.legRadius + 16) hitsLeg = true;
      }
      if (hitsLeg) continue;
      return { x, y, onTable: false };
    }
    return { x: W * 0.7, y: H * 0.65, onTable: false };
  }

  function spawnLaserAtNewSpot(allowTable = true) {
    const pt = pickRandomRoomPoint(allowTable);
    laser.x = pt.x;
    laser.y = pt.y;
    laser.onTable = pt.onTable;
    laser.teaseCenterX = pt.x;
    laser.teaseCenterY = pt.y;
    laser.targetX = pt.x;
    laser.targetY = pt.y;
    laser.state = 'tease';
    laser.stateTimer = 0.9 + Math.random() * 1.1;
    laser.evadeCooldown = 0.5;
    laser.trail = [];
    spawnParticles(laser.x, laser.y - (laser.onTable ? TABLE.height : 0), 7, '#ff3a4d', {
      minSpd: 20,
      maxSpd: 65,
      life: 0.25,
    });
  }

  function updateLaser(dt) {
    laser.pulse += dt * 9;
    laser.evadeCooldown = Math.max(0, laser.evadeCooldown - dt);

    if (laser.state === 'hidden') {
      laser.stateTimer -= dt;
      if (laser.stateTimer <= 0) {
        spawnLaserAtNewSpot(true);
        audio.playLaserZip();
      }
      return;
    }

    const dToCat = dist(laser.x, laser.y, cat.x, cat.y);
    const sameLevel = (laser.onTable && cat.groundZ >= TABLE.height - 2) || (!laser.onTable && cat.groundZ < TABLE.height - 2);
    const difficultyBoost = Math.min(game.catches * 0.04, 0.75);

    // Cheeky laser evasion when cat walks up slowly on the floor without pouncing!
    if (
      laser.state !== 'zip' &&
      laser.evadeCooldown <= 0 &&
      sameLevel &&
      !cat.isPouncing &&
      !cat.crouching &&
      dToCat < 86 &&
      Math.random() < (0.045 + difficultyBoost * 0.04)
    ) {
      startLaserZip();
    }

    laser.stateTimer -= dt;

    if (laser.state === 'tease') {
      laser.teasePhase += dt * (4.2 + difficultyBoost * 1.6);
      const radX = laser.onTable ? 22 : 34;
      const radY = laser.onTable ? 16 : 24;
      const desiredX = laser.teaseCenterX + Math.sin(laser.teasePhase) * radX;
      const desiredY = laser.teaseCenterY + Math.sin(laser.teasePhase * 1.8) * radY;
      laser.x = lerp(laser.x, desiredX, Math.min(1, dt * 11));
      laser.y = lerp(laser.y, desiredY, Math.min(1, dt * 11));

      if (laser.stateTimer <= 0) {
        if (Math.random() < 0.58) {
          laser.state = 'pause';
          laser.stateTimer = 0.75 + Math.random() * 0.55;
        } else {
          startLaserZip();
        }
      }
    } else if (laser.state === 'pause') {
      // Tiny nervous laser-hand micro-tremble (inviting a pounce!)
      laser.x += (Math.random() - 0.5) * 18 * dt;
      laser.y += (Math.random() - 0.5) * 18 * dt;
      if (laser.stateTimer <= 0) {
        startLaserZip();
      }
    } else if (laser.state === 'zip') {
      const speed = 510 + difficultyBoost * 180;
      const dx = laser.targetX - laser.x;
      const dy = laser.targetY - laser.y;
      const d = Math.hypot(dx, dy);
      if (d <= speed * dt + 4) {
        laser.x = laser.targetX;
        laser.y = laser.targetY;
        laser.teaseCenterX = laser.x;
        laser.teaseCenterY = laser.y;
        laser.state = Math.random() < 0.45 ? 'pause' : 'tease';
        laser.stateTimer = 0.75 + Math.random() * 0.9;
      } else {
        laser.x += (dx / d) * speed * dt;
        laser.y += (dy / d) * speed * dt;
      }
    }

    // Clamp laser cleanly
    if (laser.onTable) {
      const dx = laser.x - TABLE.x;
      const dy = laser.y - TABLE.y;
      const d = Math.hypot(dx, dy);
      if (d > TABLE.radius - 16) {
        laser.x = TABLE.x + (dx / d) * (TABLE.radius - 16);
        laser.y = TABLE.y + (dy / d) * (TABLE.radius - 16);
      }
    } else {
      laser.x = clamp(laser.x, ROOM.padX + 12, W - ROOM.padX - 12);
      laser.y = clamp(laser.y, ROOM.topWall + 12, ROOM.bottomWall - 12);
    }

    // Record fading laser trail
    const drawY = laser.y - (laser.onTable ? TABLE.height : 0);
    laser.trail.push({ x: laser.x, y: drawY });
    if (laser.trail.length > 13) laser.trail.shift();
  }

  function startLaserZip() {
    const pt = pickRandomRoomPoint(true);
    laser.targetX = pt.x;
    laser.targetY = pt.y;
    laser.onTable = pt.onTable;
    laser.state = 'zip';
    laser.stateTimer = 2.0;
    laser.evadeCooldown = 0.65;
    audio.playLaserZip();
  }

  // --- Pounce & Cat Physics ---
  function triggerPounce(isSuper = false) {
    const chargeBonus = isSuper ? 0.45 + cat.charge * 0.55 : 0;
    const lungeSpeed = isSuper ? 380 + chargeBonus * 170 : 305;
    const liftSpeed = isSuper ? 365 + chargeBonus * 75 : 315;

    // Gentle pounce magnetism if laser is roughly ahead within pounce range!
    let pounceAngle = cat.facing;
    if (laser.state !== 'hidden') {
      const toLaser = Math.atan2(laser.y - cat.y, laser.x - cat.x);
      const dLaser = dist(cat.x, cat.y, laser.x, laser.y);
      let angleDiff = Math.abs(((toLaser - cat.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (dLaser < (isSuper ? 260 : 175) && angleDiff < 0.72) {
        pounceAngle = lerpAngle(cat.facing, toLaser, 0.58);
        cat.facing = pounceAngle;
      }
    }

    cat.vx = Math.cos(pounceAngle) * lungeSpeed;
    cat.vy = Math.sin(pounceAngle) * lungeSpeed;
    cat.vz = liftSpeed;
    cat.isPouncing = true;
    cat.isSuperPounce = isSuper;
    cat.crouching = false;
    cat.charge = 0;
    cat.jumpBuffer = 0;
    cat.squashX = 1.24;
    cat.squashY = 0.8;

    audio.playJump(isSuper);
    spawnParticles(cat.x, cat.y - cat.z, isSuper ? 12 : 6, isSuper ? ['#f5c969', '#f1a7bd', '#fff'] : '#e8dfd4', {
      minSpd: 35,
      maxSpd: isSuper ? 140 : 85,
      life: 0.35,
      star: isSuper,
    });
  }

  function updateCat(dt) {
    cat.animTime += dt;
    cat.jumpBuffer = Math.max(0, cat.jumpBuffer - dt);
    cat.pawsDownFx = Math.max(0, cat.pawsDownFx - dt);
    cat.squashX = lerp(cat.squashX, 1, Math.min(1, dt * 11));
    cat.squashY = lerp(cat.squashY, 1, Math.min(1, dt * 11));

    // Brief cute paw-pin pause right after catching the laser
    if (cat.catchFreeze > 0) {
      cat.catchFreeze -= dt;
      cat.vx *= Math.pow(0.05, dt);
      cat.vy *= Math.pow(0.05, dt);
    }

    // Directional input
    let ix = 0;
    let iy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    const hasInput = ix !== 0 || iy !== 0;
    if (hasInput) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
    }

    const onGround = cat.z <= cat.groundZ + 0.5;
    const shiftHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');

    // Crouch / Wiggle-Butt Super Pounce charging
    if (onGround && shiftHeld && cat.catchFreeze <= 0) {
      cat.crouching = true;
      cat.charge = Math.min(1, cat.charge + dt * 1.45);
      cat.wigglePhase += dt * (18 + cat.charge * 16);
      // Aim toward laser if not actively steering with WASD
      if (hasInput) {
        cat.facing = lerpAngle(cat.facing, Math.atan2(iy, ix), Math.min(1, dt * 14));
      } else if (laser.state !== 'hidden') {
        cat.facing = lerpAngle(cat.facing, Math.atan2(laser.y - cat.y, laser.x - cat.x), Math.min(1, dt * 10));
      }
    } else if (!shiftHeld) {
      cat.crouching = false;
      cat.charge = 0;
    }

    // Handle jump / pounce trigger
    if (cat.jumpBuffer > 0 && onGround && cat.catchFreeze <= 0) {
      if (hasInput) {
        cat.facing = Math.atan2(iy, ix);
      }
      const doSuper = cat.crouching && cat.charge > 0.25;
      triggerPounce(doSuper);
    }

    // Horizontal movement
    if (onGround && cat.catchFreeze <= 0) {
      const maxSpeed = cat.crouching ? 95 : 275;
      const accel = cat.crouching ? 9 : 13;
      const targetVx = ix * maxSpeed;
      const targetVy = iy * maxSpeed;
      cat.vx = lerp(cat.vx, targetVx, Math.min(1, dt * accel));
      cat.vy = lerp(cat.vy, targetVy, Math.min(1, dt * accel));

      const spd = Math.hypot(cat.vx, cat.vy);
      if (hasInput) {
        cat.facing = lerpAngle(cat.facing, Math.atan2(iy, ix), Math.min(1, dt * 14));
      }
      if (spd > 20) {
        cat.stridePhase += dt * (spd * 0.068);
        // Occasional rug dust puff when sprinting fast
        if (spd > 220 && Math.random() < dt * 8) {
          particles.push({
            x: cat.x - Math.cos(cat.facing) * 14,
            y: cat.y - cat.z + 4,
            vx: -cat.vx * 0.14 + (Math.random() - 0.5) * 24,
            vy: -cat.vy * 0.14 - 8,
            r: 2 + Math.random() * 2.2,
            color: 'rgba(235, 227, 214, 0.75)',
            life: 0.25,
            maxLife: 0.25,
            star: false,
          });
        }
      }
    } else if (!onGround) {
      // Gentle air control while pouncing
      cat.vx += ix * 240 * dt;
      cat.vy += iy * 240 * dt;
      cat.vx *= Math.pow(0.52, dt);
      cat.vy *= Math.pow(0.52, dt);
    }

    // Integrate XY
    cat.x += cat.vx * dt;
    cat.y += cat.vy * dt;

    // Room bounds
    cat.x = clamp(cat.x, ROOM.padX, W - ROOM.padX);
    cat.y = clamp(cat.y, ROOM.topWall, ROOM.bottomWall);

    // Coffee Table 2.5D Elevation & Leg Collisions
    const dTable = dist(cat.x, cat.y, TABLE.x, TABLE.y);
    const overTable = dTable < TABLE.radius - 6;

    if (overTable && cat.z >= TABLE.height - 6) {
      cat.groundZ = TABLE.height;
    } else {
      cat.groundZ = 0;
      // Slide around the 4 cylindrical table legs when underneath on the floor
      for (const leg of TABLE.legs) {
        const dx = cat.x - leg.x;
        const dy = cat.y - leg.y;
        const d = Math.hypot(dx, dy);
        const minDist = cat.radius + TABLE.legRadius - 4;
        if (d < minDist && d > 0.001) {
          const push = minDist - d;
          cat.x += (dx / d) * push;
          cat.y += (dy / d) * push;
        }
      }
    }

    // Pink 3-Tier Ball-Track Toy Collision & Fun Batting Interaction!
    const dToy = dist(cat.x, cat.y, TOY.x, TOY.y);
    const toyMinDist = cat.radius + TOY.radius - 6;
    if (dToy < toyMinDist && cat.z < 36) {
      if (dToy > 0.001) {
        const nx = (cat.x - TOY.x) / dToy;
        const ny = (cat.y - TOY.y) / dToy;
        cat.x = TOY.x + nx * toyMinDist;
        cat.y = TOY.y + ny * toyMinDist;
      }
      if (TOY.batCooldown <= 0 && (Math.hypot(cat.vx, cat.vy) > 95 || cat.isPouncing)) {
        TOY.batCooldown = 1.6;
        TOY.wobble = 1.0;
        TOY.balls.forEach((b, idx) => {
          b.speed = (idx % 2 === 0 ? 1 : -1) * (6.5 + Math.random() * 4.5);
        });
        audio.playToyBat();
        game.score += 5;
        updateHud();
        addPopup(TOY.x, TOY.y - 46, '+5 Toy Bat!', '#f8b9cb', 15);
        spawnParticles(TOY.x, TOY.y - 20, 8, ['#ecd257', '#f1a7bd', '#4a689c'], {
          minSpd: 40,
          maxSpd: 110,
          life: 0.4,
        });
      }
    }

    // Vertical physics (Jump / Pounce gravity)
    const wasAirborne = cat.z > cat.groundZ + 0.5;
    if (cat.z > cat.groundZ || cat.vz > 0) {
      cat.z += cat.vz * dt;
      cat.vz -= 980 * dt;

      if (cat.z <= cat.groundZ) {
        cat.z = cat.groundZ;
        const landedFromPounce = cat.isPouncing;
        const wasSuper = cat.isSuperPounce;
        cat.vz = 0;
        cat.isPouncing = false;
        cat.isSuperPounce = false;

        if (wasAirborne) {
          cat.squashX = 1.24;
          cat.squashY = 0.78;
          cat.pawsDownFx = 0.24;
          audio.playLand();
          spawnParticles(cat.x, cat.y - cat.z + 4, landedFromPounce ? 7 : 4, '#dfd6ca', {
            minSpd: 25,
            maxSpd: 75,
            life: 0.28,
          });
          // Generous landing slap check for laser catch!
          checkLaserCatch(true, wasSuper);
        }
      }
    }

    // Continuous catch check (mid-pounce swoop or quick ground swipe)
    checkLaserCatch(false, cat.isSuperPounce);
  }

  function checkLaserCatch(isPounceLand, isSuper) {
    if (game.state !== 'playing' || laser.state === 'hidden') return;

    const d = dist(cat.x, cat.y, laser.x, laser.y);
    const catOnTable = cat.groundZ >= TABLE.height - 2;
    const sameLevel = laser.onTable === catOnTable;

    // Also allow catching a table laser if jumping right across its top!
    const nearTableHeight = laser.onTable && Math.abs(cat.z - TABLE.height) < 26;
    const nearFloorHeight = !laser.onTable && cat.z < 20;
    const heightMatches = (sameLevel && cat.z - cat.groundZ < 24) || nearTableHeight || nearFloorHeight;

    if (!heightMatches) return;

    let caught = false;
    let catchType = 'swipe';

    if (isPounceLand && d < (isSuper ? 64 : 52)) {
      caught = true;
      catchType = isSuper ? 'super' : 'pounce';
    } else if (cat.isPouncing && cat.vz < 40 && d < (isSuper ? 48 : 38)) {
      caught = true;
      catchType = isSuper ? 'super' : 'pounce';
    } else if (!cat.isPouncing && d < 27 && laser.state !== 'zip') {
      caught = true;
      catchType = 'swipe';
    }

    if (!caught) return;

    // Award catch!
    game.catches += 1;
    if (game.streakTimer > 0) {
      game.streak = Math.min(8, game.streak + 1);
    } else {
      game.streak = 1;
    }
    game.maxStreak = Math.max(game.maxStreak, game.streak);
    game.streakTimer = 4.6;

    const basePts = catchType === 'super' ? 40 : catchType === 'pounce' ? 25 : 15;
    const earned = basePts * game.streak;
    game.score += earned;
    if (game.score > bestScore) {
      bestScore = game.score;
      localStorage.setItem(STORAGE_KEY, String(bestScore));
    }
    updateHud();

    // Snap cat paws happily over the caught dot
    cat.catchFreeze = 0.22;
    cat.squashX = 1.2;
    cat.squashY = 0.84;

    const fxY = laser.y - (laser.onTable ? TABLE.height : 0);
    const label =
      catchType === 'super'
        ? `MEGA POUNCE! +${earned}`
        : catchType === 'pounce'
        ? `POUNCE! +${earned}`
        : `GOT IT! +${earned}`;
    const popColor = catchType === 'super' ? '#f5c969' : catchType === 'pounce' ? '#ff6a78' : '#ffffff';

    addPopup(laser.x, fxY - 24, label, popColor, catchType === 'super' ? 21 : 17);
    if (Math.random() < 0.45) {
      addPopup(cat.x + 18, cat.y - cat.z - 42, '?!', '#fff4d4', 15);
    }

    spawnParticles(laser.x, fxY, catchType === 'super' ? 22 : 14, ['#ff3648', '#f5c969', '#ffffff', '#f1a7bd'], {
      minSpd: 55,
      maxSpd: catchType === 'super' ? 210 : 160,
      life: 0.55,
      star: true,
    });

    triggerShake(catchType === 'super' ? 7 : 4, catchType === 'super' ? 0.18 : 0.11);
    audio.playCatch(game.streak, catchType === 'super');

    // Dot disappears under the cat's paws, then reappears elsewhere!
    laser.state = 'hidden';
    laser.stateTimer = 0.36;
    laser.trail = [];
  }

  // --- Update Loop ---
  function update(dt) {
    game.elapsed += dt;

    // Update toy balls & wobble
    TOY.batCooldown = Math.max(0, TOY.batCooldown - dt);
    TOY.wobble = Math.max(0, TOY.wobble - dt * 3.5);
    TOY.balls.forEach((b) => {
      b.angle += b.speed * dt;
      // Gentle friction down to slow idle drift
      const sign = b.speed >= 0 ? 1 : -1;
      if (Math.abs(b.speed) > 0.28) {
        b.speed *= Math.pow(0.28, dt);
        if (Math.abs(b.speed) < 0.28) b.speed = sign * 0.22;
      }
    });

    // Update ambient dust motes
    for (const m of dustMotes) {
      m.phase += dt * 1.1;
      m.y -= m.speed * dt * 0.25;
      m.x += Math.sin(m.phase) * 6 * dt;
      if (m.y < 30) m.y = H - 30;
    }

    // Screen shake decay
    if (game.shakeTime > 0) {
      game.shakeTime = Math.max(0, game.shakeTime - dt);
      if (game.shakeTime === 0) game.shakeIntensity = 0;
    }

    if (game.state === 'playing') {
      // Timer & Streak decay
      if (game.mode === 'arcade') {
        game.timeLeft -= dt;
        if (game.timeLeft <= 0) {
          game.timeLeft = 0;
          updateHud();
          endGame();
          return;
        }
        timerValueEl.textContent = `${Math.ceil(game.timeLeft)}s`;
      }

      if (game.streakTimer > 0) {
        game.streakTimer -= dt;
        if (game.streakTimer <= 0 && game.streak > 1) {
          game.streak = 1;
          updateHud();
        }
      }

      updateCat(dt);
      updateLaser(dt);
    } else {
      // Cute idle demo animation on title / game over screen
      cat.animTime += dt;
      laser.pulse += dt * 7;
      laser.teasePhase += dt * 2.2;
      laser.x = 675 + Math.cos(laser.teasePhase) * 58;
      laser.y = 420 + Math.sin(laser.teasePhase * 1.7) * 36;
      laser.onTable = false;
      laser.trail.push({ x: laser.x, y: laser.y });
      if (laser.trail.length > 10) laser.trail.shift();
      cat.facing = lerpAngle(cat.facing, Math.atan2(laser.y - cat.y, laser.x - cat.x), dt * 4);
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.18, dt);
      p.vy *= Math.pow(0.18, dt);
    }

    // Update floating text popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= Math.pow(0.25, dt);
    }
  }

  // --- Rendering ---
  function drawTableLegsAndShadow() {
    // Soft table shadow on floor/rug
    ctx.save();
    ctx.fillStyle = 'rgba(34, 26, 20, 0.26)';
    ctx.beginPath();
    ctx.ellipse(TABLE.x + 8, TABLE.y + 18, TABLE.radius * 0.98, TABLE.radius * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4 sturdy cylindrical dark espresso wooden legs (like in the photo!)
    for (const leg of TABLE.legs) {
      // Leg shadow
      ctx.fillStyle = 'rgba(28, 20, 16, 0.35)';
      ctx.beginPath();
      ctx.ellipse(leg.x + 4, leg.y + 7, TABLE.legRadius + 2, TABLE.legRadius * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();

      // Leg cylinder
      const legGrad = ctx.createLinearGradient(leg.x - TABLE.legRadius, leg.y, leg.x + TABLE.legRadius, leg.y);
      legGrad.addColorStop(0, '#2a201c');
      legGrad.addColorStop(0.4, '#4c3c35');
      legGrad.addColorStop(1, '#201815');
      ctx.fillStyle = legGrad;
      ctx.fillRect(leg.x - TABLE.legRadius, leg.y - TABLE.height, TABLE.legRadius * 2, TABLE.height + 2);

      // Leg bottom rounded foot
      ctx.beginPath();
      ctx.ellipse(leg.x, leg.y + 2, TABLE.legRadius, TABLE.legRadius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTableTop() {
    const catUnderTable = dist(cat.x, cat.y, TABLE.x, TABLE.y) < TABLE.radius + 14 && cat.groundZ < TABLE.height - 2 && cat.z < TABLE.height - 4;
    const laserUnderTable = !laser.onTable && laser.state !== 'hidden' && dist(laser.x, laser.y, TABLE.x, TABLE.y) < TABLE.radius + 10;
    const makeTranslucent = catUnderTable || laserUnderTable;

    ctx.save();
    ctx.globalAlpha = makeTranslucent ? 0.38 : 1;

    const topY = TABLE.y - TABLE.height;

    // Tabletop rim thickness (3D depth edge)
    ctx.fillStyle = '#251c19';
    ctx.beginPath();
    ctx.ellipse(TABLE.x, topY + 7, TABLE.radius, TABLE.radius * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tabletop dark espresso surface
    const topGrad = ctx.createRadialGradient(
      TABLE.x - 28,
      topY - 26,
      10,
      TABLE.x,
      topY,
      TABLE.radius
    );
    topGrad.addColorStop(0, '#5a4a42');
    topGrad.addColorStop(0.55, '#3e322c');
    topGrad.addColorStop(1, '#2d231f');
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.ellipse(TABLE.x, topY, TABLE.radius, TABLE.radius * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle sheen highlight arc
    ctx.strokeStyle = 'rgba(255, 240, 226, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(TABLE.x, topY, TABLE.radius - 3, TABLE.radius * 0.9 - 3, 0, Math.PI * 1.05, Math.PI * 1.85);
    ctx.stroke();

    // Subtle border ring
    ctx.strokeStyle = 'rgba(20, 14, 12, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(TABLE.x, topY, TABLE.radius, TABLE.radius * 0.9, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  function drawPinkBallTower() {
    ctx.save();
    const wobX = Math.sin(game.elapsed * 32) * TOY.wobble * 3.5;
    ctx.translate(TOY.x + wobX, TOY.y);

    // Shadow on rug
    ctx.fillStyle = 'rgba(42, 30, 34, 0.24)';
    ctx.beginPath();
    ctx.ellipse(3, 9, TOY.radius + 3, (TOY.radius + 3) * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3 stacked pink tiers (bottom -> middle -> top, matching the photo!)
    const tiers = [
      { rx: 44, ry: 31, y: 2, depth: 11, ballIdx: 2 },
      { rx: 35, ry: 24, y: -11, depth: 10, ballIdx: 1 },
      { rx: 25, ry: 17, y: -23, depth: 9, ballIdx: 0 },
    ];

    for (let t = 0; t < tiers.length; t++) {
      const tier = tiers[t];
      const ball = TOY.balls[tier.ballIdx];

      // Lower side wall of tier
      const wallGrad = ctx.createLinearGradient(-tier.rx, tier.y, tier.rx, tier.y);
      wallGrad.addColorStop(0, '#d88ca4');
      wallGrad.addColorStop(0.45, '#f4b7c9');
      wallGrad.addColorStop(1, '#c97892');
      ctx.fillStyle = wallGrad;
      ctx.beginPath();
      ctx.ellipse(0, tier.y + tier.depth * 0.5, tier.rx, tier.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Inner dark pink track recess
      ctx.fillStyle = '#c87e96';
      ctx.beginPath();
      ctx.ellipse(0, tier.y, tier.rx - 3, tier.ry - 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rolling ball peeking inside the track!
      const bx = Math.cos(ball.angle) * (tier.rx - 8);
      const by = tier.y + Math.sin(ball.angle) * (tier.ry - 6);
      ctx.fillStyle = ball.color;
      ctx.beginPath();
      ctx.arc(bx, by, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ball.highlight;
      ctx.beginPath();
      ctx.arc(bx - 1.8, by - 2, 2, 0, Math.PI * 2);
      ctx.fill();

      // Glossy pastel pink top lip with oval track cut-out slots
      const topGrad = ctx.createRadialGradient(-tier.rx * 0.3, tier.y - tier.ry * 0.3, 2, 0, tier.y, tier.rx);
      topGrad.addColorStop(0, '#fbd6e1');
      topGrad.addColorStop(0.65, '#f0a6bc');
      topGrad.addColorStop(1, '#dd8ba4');
      ctx.strokeStyle = topGrad;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.ellipse(0, tier.y - 2, tier.rx - 3.5, tier.ry - 2.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Little oval cutouts around rim like the real toy!
      ctx.fillStyle = 'rgba(155, 82, 106, 0.45)';
      for (let s = 0; s < 5; s++) {
        const sa = (s / 5) * Math.PI * 2 + 0.3;
        const sx = Math.cos(sa) * (tier.rx - 4);
        const sy = tier.y - 2 + Math.sin(sa) * (tier.ry - 3);
        ctx.beginPath();
        ctx.ellipse(sx, sy, 4, 1.8, sa + Math.PI * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Center hollow funnel of top tier
    ctx.fillStyle = '#bd6f89';
    ctx.beginPath();
    ctx.ellipse(0, -24, 11, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawLaser() {
    if (laser.state === 'hidden') return;
    const drawY = laser.y - (laser.onTable ? TABLE.height : 0);

    ctx.save();
    // Fading motion trail
    if (laser.trail.length > 1) {
      for (let i = 1; i < laser.trail.length; i++) {
        const a = laser.trail[i - 1];
        const b = laser.trail[i];
        const alpha = (i / laser.trail.length) * 0.42;
        ctx.strokeStyle = `rgba(255, 36, 56, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 2 + (i / laser.trail.length) * 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    const pulseScale = 1 + Math.sin(laser.pulse) * 0.18;

    // Outer crimson bloom glow
    const glowR = 24 * pulseScale;
    const grad = ctx.createRadialGradient(laser.x, drawY, 1, laser.x, drawY, glowR);
    grad.addColorStop(0, 'rgba(255, 40, 60, 0.92)');
    grad.addColorStop(0.32, 'rgba(255, 25, 45, 0.45)');
    grad.addColorStop(1, 'rgba(255, 20, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(laser.x, drawY, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Pause target ring (subtle visual cue that it's a great moment to pounce!)
    if (laser.state === 'pause') {
      ctx.strokeStyle = 'rgba(255, 80, 95, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(laser.x, drawY, 11 + Math.sin(laser.pulse * 1.4) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Hot crimson core & bright center pinpoint
    ctx.fillStyle = '#ff1c30';
    ctx.beginPath();
    ctx.arc(laser.x, drawY, 4.8 * pulseScale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffd6dc';
    ctx.beginPath();
    ctx.arc(laser.x, drawY, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // --- Detailed Animated Tabby Cat Renderer (Faithful to User's Photo!) ---
  function drawCat() {
    const spd = Math.hypot(cat.vx, cat.vy);
    const heightAboveGround = Math.max(0, cat.z - cat.groundZ);
    const airborne = heightAboveGround > 1.5;

    // 1. Soft shadow on the current surface (floor or tabletop)
    ctx.save();
    const shadowScale = clamp(1 - heightAboveGround / 130, 0.58, 1);
    const shadowY = cat.y - cat.groundZ + 8;
    ctx.fillStyle = `rgba(34, 28, 24, ${(0.28 * shadowScale).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(cat.x, shadowY, 24 * shadowScale, 15 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wiggle-butt charge indicator ring on ground
    if (cat.crouching && cat.charge > 0.05) {
      ctx.strokeStyle = cat.charge > 0.75 ? '#f5c969' : '#ff6a78';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cat.x, shadowY, 29, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * cat.charge);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Cat Body & Head (drawn elevated by cat.z!)
    ctx.save();
    const bob = !airborne && spd > 22 ? Math.abs(Math.sin(cat.stridePhase * 2)) * 3.2 : Math.sin(cat.animTime * 3) * 0.9;
    const crouchDrop = cat.crouching ? 4 : 0;
    const drawX = cat.x;
    const drawY = cat.y - cat.z - bob + crouchDrop;

    ctx.translate(drawX, drawY);

    // Subtle squash & stretch (scaled up slightly so the tabby's markings pop!)
    const catScale = 1.18;
    const sx = cat.squashX * (cat.crouching ? 1.1 : 1) * catScale;
    const sy = cat.squashY * (cat.crouching ? 0.88 : 1) * catScale;
    ctx.scale(sx, sy);

    const dirX = Math.cos(cat.facing);
    const dirY = Math.sin(cat.facing);
    const wiggleOffset = cat.crouching ? Math.sin(cat.wigglePhase) * (3.5 + cat.charge * 4.5) : 0;

    // Perpendicular vector for butt-wiggle and paw offsets
    const perpX = -dirY;
    const perpY = dirX;

    // --- Fluffy Ringed Tabby Tail (trails behind rump) ---
    const rumpX = -dirX * 13 + perpX * wiggleOffset;
    const rumpY = -dirY * 11 + perpY * wiggleOffset + 2;
    const tailWag = Math.sin(cat.animTime * (spd > 80 ? 9 : 4.2)) * (cat.crouching ? 0.55 : 0.42);
    const tailAngle = cat.facing + Math.PI + tailWag;
    const tMidX = rumpX + Math.cos(tailAngle) * 16;
    const tMidY = rumpY + Math.sin(tailAngle) * 14 - (airborne ? 6 : 3);
    const tTipX = tMidX + Math.cos(tailAngle + tailWag * 0.7) * 14;
    const tTipY = tMidY + Math.sin(tailAngle + tailWag * 0.7) * 11 - (cat.catchFreeze > 0 ? 12 : 4);

    // Outer fluffy dark-grey tabby tail
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#332f2e';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(rumpX, rumpY);
    ctx.quadraticCurveTo(tMidX, tMidY, tTipX, tTipY);
    ctx.stroke();

    // Lighter tabby rings along the tail
    ctx.strokeStyle = '#6c655f';
    ctx.lineWidth = 6.5;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(rumpX, rumpY);
    ctx.quadraticCurveTo(tMidX, tMidY, tTipX, tTipY);
    ctx.stroke();
    ctx.setLineDash([]);

    // --- Animated Paws (4 tabby paws) ---
    const stride = spd > 18 && !airborne ? Math.sin(cat.stridePhase * 2) * 7 : 0;
    const pounceReach = airborne ? 11 : cat.pawsDownFx > 0 ? 8 : 0;

    // Back paws
    drawPaw(rumpX + perpX * 8 - dirX * (2 + stride * 0.5), rumpY + perpY * 7 + 7, '#4c4642', '#e8e3dc');
    drawPaw(rumpX - perpX * 8 + dirX * (stride * 0.5 - 2), rumpY - perpY * 7 + 7, '#4c4642', '#e8e3dc');

    // --- Fluffy Tabby Body / Torso ---
    ctx.save();
    ctx.translate(rumpX * 0.35, rumpY * 0.35 + 2);
    ctx.rotate(cat.facing);

    // Soft fluffy body silhouette
    const bodyGrad = ctx.createRadialGradient(-2, -3, 3, 0, 0, 22);
    bodyGrad.addColorStop(0, '#6a625c');
    bodyGrad.addColorStop(0.55, '#4c4643');
    bodyGrad.addColorStop(1, '#312d2c');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, airborne ? 21 : 19, airborne ? 13.5 : 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy side fur tufts
    ctx.fillStyle = '#534c48';
    ctx.beginPath();
    ctx.ellipse(-7, -11, 6, 3.5, -0.3, 0, Math.PI * 2);
    ctx.ellipse(-7, 11, 6, 3.5, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Characteristic dark charcoal tabby mackerel stripes across back
    ctx.strokeStyle = '#221f1e';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (const sxOff of [-10, -4, 2]) {
      ctx.beginPath();
      ctx.moveTo(sxOff, -10.5);
      ctx.quadraticCurveTo(sxOff + 2.5, 0, sxOff, 10.5);
      ctx.stroke();
    }
    // Dark dorsal spine stripe
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-15, 0);
    ctx.lineTo(7, 0);
    ctx.stroke();

    // Distinct bright fluffy WHITE CHEST BIB (just like the user's cat!)
    ctx.fillStyle = '#f3f1ec';
    ctx.beginPath();
    ctx.ellipse(11.5, 0, 7.5, 8.8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Little feathery white chest ruff tufts
    ctx.fillStyle = '#fbfaf7';
    ctx.beginPath();
    ctx.ellipse(13, -3.5, 3.5, 2.5, 0.3, 0, Math.PI * 2);
    ctx.ellipse(13, 3.5, 3.5, 2.5, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Front paws (stretched eagerly forward during pounce!)
    const chestX = dirX * (9 + pounceReach);
    const chestY = dirY * (8 + pounceReach);
    drawPaw(chestX + perpX * 8 + dirX * stride * 0.6, chestY + perpY * 6 + 6 - (airborne ? 4 : 0), '#554f4a', '#ece8e1');
    drawPaw(chestX - perpX * 8 - dirX * stride * 0.6, chestY - perpY * 6 + 6 - (airborne ? 4 : 0), '#554f4a', '#ece8e1');

    // --- Expressive Tabby Head (always slightly angled toward viewer + looking at laser!) ---
    const headX = dirX * 12;
    const headY = dirY * 8 - 10;

    ctx.save();
    ctx.translate(headX, headY);

    // Fluffy cheek ruff
    ctx.fillStyle = '#5a534e';
    ctx.beginPath();
    ctx.ellipse(-11.5, 2.5, 5.2, 4.2, -0.25, 0, Math.PI * 2);
    ctx.ellipse(11.5, 2.5, 5.2, 4.2, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Pointed Ears with tiny dark lynx tips (signature look from photo!)
    const earPerk = cat.crouching ? -0.18 : airborne ? 0.14 : Math.sin(cat.animTime * 2.5) * 0.04;
    drawCatEar(-9.5, -9, -0.22 + earPerk, true);
    drawCatEar(9.5, -9, 0.22 - earPerk, false);

    // Main rounded head
    const headGrad = ctx.createRadialGradient(0, -3, 2, 0, 0, 15);
    headGrad.addColorStop(0, '#726962');
    headGrad.addColorStop(0.65, '#4f4945');
    headGrad.addColorStop(1, '#332f2e');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 12.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Classic Tabby Forehead "M" stripes
    ctx.strokeStyle = '#201d1c';
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4.8, -4.5);
    ctx.lineTo(-3.2, -9.2);
    ctx.lineTo(0, -6.2);
    ctx.lineTo(3.2, -9.2);
    ctx.lineTo(4.8, -4.5);
    ctx.stroke();

    // Subtle cheek tabby stripes
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-12.5, 0.5);
    ctx.lineTo(-8, 1.5);
    ctx.moveTo(12.5, 0.5);
    ctx.lineTo(8, 1.5);
    ctx.stroke();

    // Soft white chin & muzzle pads (matching the photo!)
    ctx.fillStyle = '#f2efe9';
    ctx.beginPath();
    ctx.ellipse(-3.1, 4.8, 4.2, 3.1, 0, 0, Math.PI * 2);
    ctx.ellipse(3.1, 4.8, 4.2, 3.1, 0, 0, Math.PI * 2);
    ctx.ellipse(0, 6.4, 4.5, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes tracking the laser dot!
    const laserDrawY = laser.y - (laser.onTable ? TABLE.height : 0);
    const lookAngle = Math.atan2(laserDrawY - (drawY + headY), laser.x - (drawX + headX));
    const lookDist = laser.state === 'hidden' ? 999 : dist(cat.x, cat.y, laser.x, laser.y);
    const pupilShiftX = Math.cos(lookAngle) * 1.15;
    const pupilShiftY = Math.sin(lookAngle) * 0.9;
    // Dilated "attack mode" pupils when crouched, pouncing, or close to laser!
    const attackEyes = cat.crouching || airborne || lookDist < 175;
    const pupilR = attackEyes ? 2.65 : 1.75;

    for (const ex of [-5.1, 5.1]) {
      // Dark eyeliner border
      ctx.fillStyle = '#1e1b1a';
      ctx.beginPath();
      ctx.ellipse(ex, -0.8, 3.7, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pale sage-green / hazel iris (from the photo!)
      ctx.fillStyle = '#b4c7a6';
      ctx.beginPath();
      ctx.ellipse(ex, -0.8, 3.1, 2.7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pupil
      ctx.fillStyle = '#141212';
      ctx.beginPath();
      ctx.arc(ex + pupilShiftX, -0.8 + pupilShiftY, pupilR, 0, Math.PI * 2);
      ctx.fill();

      // Bright glossy eye catchlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 1.1, -1.9, 1.05, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cute dark charcoal triangle nose
    ctx.fillStyle = '#2c2524';
    ctx.beginPath();
    ctx.moveTo(-2.1, 2.6);
    ctx.lineTo(2.1, 2.6);
    ctx.lineTo(0, 4.7);
    ctx.closePath();
    ctx.fill();

    // Little ':3' cat mouth
    ctx.strokeStyle = '#3d3432';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 4.7);
    ctx.quadraticCurveTo(-1.7, 6.4, -3.2, 5.7);
    ctx.moveTo(0, 4.7);
    ctx.quadraticCurveTo(1.7, 6.4, 3.2, 5.7);
    ctx.stroke();

    // Delicate long white whiskers
    ctx.strokeStyle = 'rgba(248, 245, 240, 0.82)';
    ctx.lineWidth = 1;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 5.2, 4.0);
      ctx.lineTo(side * 16.5, 2.2);
      ctx.moveTo(side * 5.4, 5.0);
      ctx.lineTo(side * 17.5, 5.2);
      ctx.moveTo(side * 4.8, 5.9);
      ctx.lineTo(side * 15.5, 8.2);
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
  }

  function drawPaw(x, y, furColor, tipColor) {
    ctx.fillStyle = furColor;
    ctx.beginPath();
    ctx.ellipse(x, y, 5.2, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tipColor;
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 2.7, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCatEar(x, y, rot, isLeft) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    // Outer dark tabby ear
    ctx.fillStyle = '#342f2d';
    ctx.beginPath();
    ctx.moveTo(-5.2, 4.5);
    ctx.lineTo(isLeft ? -1.2 : 1.2, -7.8);
    ctx.lineTo(5.2, 4.5);
    ctx.closePath();
    ctx.fill();

    // Tiny pointed lynx-like dark ear tuft tip
    ctx.strokeStyle = '#221f1e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(isLeft ? -1.2 : 1.2, -7.2);
    ctx.lineTo(isLeft ? -1.8 : 1.8, -10.2);
    ctx.stroke();

    // Soft dusty pink inner ear
    ctx.fillStyle = '#caa2a8';
    ctx.beginPath();
    ctx.moveTo(-2.7, 3.2);
    ctx.lineTo(isLeft ? -0.8 : 0.8, -4.4);
    ctx.lineTo(2.7, 3.2);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawParticlesAndPopups() {
    // Sunlit ambient floating dust motes
    ctx.save();
    for (const m of dustMotes) {
      ctx.fillStyle = 'rgba(255, 248, 224, 0.34)';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Burst particles
    for (const p of particles) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.star) {
        drawTinyStar(p.x, p.y, p.r * 1.45);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating score popups
    for (const pop of popups) {
      const alpha = clamp(pop.life / pop.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${pop.size}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(26, 20, 18, 0.85)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  function drawTinyStar(cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rad = i % 2 === 0 ? r : r * 0.42;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawOnTableHint() {
    if (laser.state === 'hidden' || !laser.onTable || cat.groundZ >= TABLE.height - 2) return;
    ctx.save();
    const bob = Math.sin(game.elapsed * 7) * 3;
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 244, 224, 0.92)';
    ctx.strokeStyle = 'rgba(30, 22, 18, 0.75)';
    ctx.lineWidth = 3;
    const tx = TABLE.x;
    const ty = TABLE.y - TABLE.height - TABLE.radius * 0.9 - 10 + bob;
    ctx.strokeText('Jump up! [Space]', tx, ty);
    ctx.fillText('Jump up! [Space]', tx, ty);
    ctx.restore();
  }

  function render() {
    ctx.save();

    // Subtle micro-shake on big pounces
    if (game.shakeTime > 0) {
      const sx = (Math.random() - 0.5) * game.shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * game.shakeIntensity * 2;
      ctx.translate(sx, sy);
    }

    // 1. Pre-rendered hardwood floor + vintage patterned area rug
    ctx.drawImage(bgCanvas, 0, 0);

    // 2. Coffee table shadow & cylindrical legs
    drawTableLegsAndShadow();

    // 3. Layering for 2.5D depth:
    //    - Entities on the FLOOR (underneath table) draw BEFORE tabletop
    //    - Tabletop draws next
    //    - Entities ON TOP OF THE TABLE (or jumping high over it) draw AFTER tabletop!
    const catAboveTable = cat.groundZ >= TABLE.height - 2 || cat.z >= TABLE.height - 2;

    // Floor laser (if not on table)
    if (!laser.onTable) {
      drawLaser();
    }

    // Y-sort floor entities (Cat on floor vs Pink Ball Tower)
    if (!catAboveTable) {
      if (cat.y < TOY.y) {
        drawCat();
        drawPinkBallTower();
      } else {
        drawPinkBallTower();
        drawCat();
      }
    } else {
      drawPinkBallTower();
    }

    // Coffee tabletop (automatically becomes translucent if cat/laser is underneath!)
    drawTableTop();

    // Tabletop laser
    if (laser.onTable) {
      drawLaser();
    }

    // Cat on top of table or high mid-jump
    if (catAboveTable) {
      drawCat();
    }

    // Helpful hint when laser hops onto coffee table
    drawOnTableHint();

    // 4. Particles, dust motes, and popups
    drawParticlesAndPopups();

    ctx.restore();
  }

  // --- Main Animation Loop ---
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  setMode('arcade');
  requestAnimationFrame(loop);
})();
