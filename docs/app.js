(() => {
  "use strict";

  const landingScreen = document.getElementById("landing-screen");
  const celebrationScreen = document.getElementById("celebration-screen");
  const portalFlash = document.getElementById("portal-flash");
  const birthdayBtn = document.getElementById("birthday-btn");
  const backBtn = document.getElementById("back-btn");
  const confettiBtn = document.getElementById("confetti-btn");
  const lightsBtn = document.getElementById("lights-btn");
  const soundBtn = document.getElementById("sound-btn");
  const flashingLights = document.getElementById("flashing-lights");
  const headlineLettersEl = document.getElementById("headline-letters");
  const balloonsBackEl = document.getElementById("balloons-back");
  const balloonsFrontEl = document.getElementById("balloons-front");
  const batlightCanvas = document.getElementById("batlight-canvas");
  const confettiCanvas = document.getElementById("confetti-canvas");

  let isCelebrating = false;
  let rafId = null;
  let autoBurstTimer = null;
  let lightsBright = true;
  let soundEnabled = true;
  let audioCtx = null;
  let musicTimeoutIds = [];

  /* =====================================================================
     1. COLOURFUL BOUNCY RAINBOW HEADLINE LETTERS
     ===================================================================== */
  const LETTER_PALETTE = [
    { color: "#ff4db8", glow: "rgba(255, 77, 184, 0.85)" },
    { color: "#ffe53b", glow: "rgba(255, 229, 59, 0.85)" },
    { color: "#2af5ff", glow: "rgba(42, 245, 255, 0.85)" },
    { color: "#5dff98", glow: "rgba(93, 255, 152, 0.85)" },
    { color: "#ff9233", glow: "rgba(255, 146, 51, 0.85)" },
    { color: "#c27dff", glow: "rgba(194, 125, 255, 0.88)" },
  ];

  function renderHeadlineLetters() {
    const text = "Happy Birthday to You!!!";
    headlineLettersEl.textContent = "";
    let colorIdx = 0;

    for (const ch of text) {
      if (ch === " ") {
        const space = document.createElement("span");
        space.className = "headline-space";
        space.innerHTML = "&nbsp;";
        headlineLettersEl.appendChild(space);
        continue;
      }

      const span = document.createElement("span");
      span.className = "headline-char";
      span.textContent = ch;
      const swatch = LETTER_PALETTE[colorIdx % LETTER_PALETTE.length];
      span.style.setProperty("--char-color", swatch.color);
      span.style.setProperty("--char-glow", swatch.glow);
      span.style.setProperty("--char-delay", `${(colorIdx * 0.085).toFixed(3)}s`);
      headlineLettersEl.appendChild(span);
      colorIdx += 1;
    }
  }

  /* =====================================================================
     2. FLOATING BALLOONS SURROUNDING THE UNICORN (WITH INTERACTIVE POP!)
     ===================================================================== */
  const BALLOON_THEMES = [
    { main: "#ff3b9a", hi: "#ffb8dc", dark: "#b50c61" },
    { main: "#23e6ff", hi: "#c7fbff", dark: "#008db3" },
    { main: "#ffd93b", hi: "#fff6bd", dark: "#c98b00" },
    { main: "#a955ff", hi: "#e6c7ff", dark: "#5f1bb8" },
    { main: "#3df58b", hi: "#c8ffdf", dark: "#0c9e4b" },
    { main: "#ff7a29", hi: "#ffd2b3", dark: "#c44200" },
    { main: "#ff4d5a", hi: "#ffc2c8", dark: "#b81120" },
    { main: "#4d7cff", hi: "#c7d8ff", dark: "#173eb8" },
  ];

  let balloonUid = 0;

  function createBalloonSvg(theme) {
    balloonUid += 1;
    const gradId = `bgrad-${balloonUid}`;
    return `
      <svg viewBox="0 0 90 155" aria-hidden="true">
        <defs>
          <radialGradient id="${gradId}" cx="34%" cy="28%" r="68%">
            <stop offset="0%" stop-color="${theme.hi}" />
            <stop offset="38%" stop-color="${theme.main}" />
            <stop offset="100%" stop-color="${theme.dark}" />
          </radialGradient>
        </defs>
        <path
          d="M45 96 Q 53 114, 41 128 T 47 154"
          fill="none"
          stroke="rgba(255,255,255,0.62)"
          stroke-width="2"
          stroke-linecap="round"
        />
        <polygon points="41,94 49,94 46,100 44,100" fill="${theme.dark}" />
        <path
          d="M45 6 C 72 6, 84 28, 82 52 C 80 74, 62 91, 45 95 C 28 91, 10 74, 8 52 C 6 28, 18 6, 45 6 Z"
          fill="url(#${gradId})"
        />
        <ellipse
          cx="30"
          cy="30"
          rx="9"
          ry="17"
          transform="rotate(-22 30 30)"
          fill="rgba(255,255,255,0.52)"
        />
        <circle cx="24" cy="48" r="3.2" fill="rgba(255,255,255,0.45)" />
      </svg>
    `;
  }

  function makeBalloonEl(opts) {
    const el = document.createElement("div");
    el.className = opts.orbit ? "balloon balloon--orbit" : "balloon";
    el.innerHTML = createBalloonSvg(opts.theme);
    el.style.setProperty("--x", `${opts.x}%`);
    el.style.setProperty("--size", `${opts.size}px`);
    el.style.setProperty("--delay", `${opts.delay}s`);
    el.style.setProperty("--sway-dur", `${opts.swayDur}s`);
    if (opts.orbit) {
      el.style.setProperty("--y", `${opts.y}%`);
      el.style.setProperty("--bob-dur", `${opts.bobDur}s`);
    } else {
      el.style.setProperty("--rise-dur", `${opts.riseDur}s`);
    }

    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (el.classList.contains("is-popped")) return;
      el.classList.add("is-popped");
      const rect = el.getBoundingClientRect();
      spawnConfettiExplosion(
        rect.left + rect.width / 2,
        rect.top + rect.height * 0.35,
        42,
        opts.theme.main
      );
      playPopSound();
      setTimeout(() => {
        el.classList.remove("is-popped");
      }, 2600);
    });

    return el;
  }

  function populateBalloons() {
    balloonsBackEl.innerHTML = "";
    balloonsFrontEl.innerHTML = "";

    // Surrounding ring of hovering balloons framing the unicorn on left, right & upper corners
    const orbitSpecs = [
      { x: 6, y: 18, size: 86, themeIdx: 0, bobDur: 3.4, swayDur: 4.6, delay: -0.4, front: true },
      { x: 14, y: 40, size: 96, themeIdx: 1, bobDur: 4.0, swayDur: 5.1, delay: -1.6, front: true },
      { x: 5, y: 63, size: 84, themeIdx: 2, bobDur: 3.6, swayDur: 4.2, delay: -2.2, front: true },
      { x: 22, y: 12, size: 68, themeIdx: 3, bobDur: 4.3, swayDur: 5.4, delay: -0.8, front: false },
      { x: 24, y: 54, size: 70, themeIdx: 4, bobDur: 3.9, swayDur: 4.7, delay: -2.9, front: false },
      { x: 86, y: 16, size: 88, themeIdx: 5, bobDur: 3.5, swayDur: 4.8, delay: -1.1, front: true },
      { x: 79, y: 39, size: 98, themeIdx: 6, bobDur: 4.1, swayDur: 5.0, delay: -2.4, front: true },
      { x: 88, y: 62, size: 84, themeIdx: 7, bobDur: 3.7, swayDur: 4.3, delay: -0.3, front: true },
      { x: 72, y: 11, size: 66, themeIdx: 2, bobDur: 4.2, swayDur: 5.3, delay: -1.8, front: false },
      { x: 70, y: 53, size: 68, themeIdx: 0, bobDur: 3.8, swayDur: 4.9, delay: -0.9, front: false },
    ];

    for (const s of orbitSpecs) {
      const el = makeBalloonEl({
        orbit: true,
        x: s.x,
        y: s.y,
        size: s.size,
        theme: BALLOON_THEMES[s.themeIdx % BALLOON_THEMES.length],
        bobDur: s.bobDur,
        swayDur: s.swayDur,
        delay: s.delay,
      });
      (s.front ? balloonsFrontEl : balloonsBackEl).appendChild(el);
    }

    // Continuous upward-floating balloons drifting past behind & around the unicorn
    const risingSpecs = [
      { x: 10, size: 62, riseDur: 13.5, delay: -2.0, front: false },
      { x: 28, size: 54, riseDur: 15.8, delay: -6.5, front: false },
      { x: 43, size: 50, riseDur: 17.0, delay: -10.2, front: false },
      { x: 58, size: 52, riseDur: 16.4, delay: -4.1, front: false },
      { x: 75, size: 58, riseDur: 14.5, delay: -8.6, front: false },
      { x: 92, size: 66, riseDur: 13.0, delay: -1.4, front: true },
      { x: 18, size: 72, riseDur: 14.2, delay: -9.8, front: true },
      { x: 82, size: 70, riseDur: 15.2, delay: -5.4, front: true },
    ];

    risingSpecs.forEach((s, idx) => {
      const el = makeBalloonEl({
        orbit: false,
        x: s.x,
        size: s.size,
        theme: BALLOON_THEMES[(idx + 3) % BALLOON_THEMES.length],
        riseDur: s.riseDur,
        swayDur: 3.6 + (idx % 3) * 0.7,
        delay: s.delay,
      });
      (s.front ? balloonsFrontEl : balloonsBackEl).appendChild(el);
    });
  }

  /* =====================================================================
     3. BAT-SIGNAL STYLE LIGHT BEAMS WITH UNICORN SILHOUETTE (CANVAS)
     ===================================================================== */
  const batCtx = batlightCanvas.getContext("2d");

  /**
   * Draws an unmistakable, crisp rearing/profile UNICORN silhouette centered at (0,0)
   * normalized roughly inside radius 100 (-100..100).
   */
  function drawUnicornSilhouette(ctx, scale, flipX) {
    ctx.save();
    ctx.scale(flipX ? -scale : scale, scale);

    ctx.beginPath();
    // Sleek heraldic unicorn head & arched neck silhouette
    ctx.moveTo(-44, 70);
    // Sweeping back of neck into flowing mane
    ctx.bezierCurveTo(-62, 54, -72, 28, -60, 4);
    // Lower flowing mane wave
    ctx.quadraticCurveTo(-78, 12, -84, 24);
    ctx.quadraticCurveTo(-78, -4, -54, -18);
    // Mid flowing mane wave
    ctx.quadraticCurveTo(-76, -16, -82, -2);
    ctx.quadraticCurveTo(-72, -30, -44, -36);
    // Upper flowing mane wave
    ctx.quadraticCurveTo(-64, -40, -66, -30);
    ctx.quadraticCurveTo(-52, -54, -24, -52);
    // Back ear
    ctx.lineTo(-26, -76);
    ctx.quadraticCurveTo(-16, -68, -10, -54);
    // Front ear
    ctx.lineTo(-5, -80);
    ctx.quadraticCurveTo(4, -67, 8, -50);
    // Forehead into iconic long pointed unicorn horn
    ctx.lineTo(16, -47);
    ctx.lineTo(78, -90);
    ctx.lineTo(26, -35);
    // Sleek equine nose bridge & rounded muzzle
    ctx.bezierCurveTo(38, -24, 54, -8, 66, 8);
    ctx.bezierCurveTo(71, 15, 67, 25, 58, 27);
    // Subtle lip & chin
    ctx.quadraticCurveTo(50, 29, 44, 24);
    ctx.quadraticCurveTo(40, 27, 32, 22);
    // Cheekbone & graceful arched throat
    ctx.bezierCurveTo(24, 16, 16, 12, 11, 20);
    ctx.bezierCurveTo(4, 32, 10, 52, 28, 70);
    // Smooth heraldic crest base
    ctx.bezierCurveTo(6, 76, -22, 76, -44, 70);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawBatlightBeam(
    ctx,
    originX,
    originY,
    targetX,
    targetY,
    discRx,
    discRy,
    hue,
    flipUnicorn
  ) {
    const dx = targetX - originX;
    const dy = targetY - originY;
    const dist = Math.hypot(dx, dy) || 1;
    const perpX = -dy / dist;
    const perpY = dx / dist;

    // 1. Volumetric searchlight cone shaft rising from horizon to sky disc
    const coneHalfWidthBase = 16;
    const coneHalfWidthTop = discRx * 1.02;

    const beamGrad = ctx.createLinearGradient(originX, originY, targetX, targetY);
    beamGrad.addColorStop(0, `hsla(${hue}, 100%, 76%, 0.44)`);
    beamGrad.addColorStop(0.55, `hsla(${hue}, 96%, 68%, 0.20)`);
    beamGrad.addColorStop(1, `hsla(${hue}, 100%, 78%, 0.34)`);

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.beginPath();
    ctx.moveTo(originX - perpX * coneHalfWidthBase, originY - perpY * coneHalfWidthBase);
    ctx.lineTo(targetX - perpX * coneHalfWidthTop, targetY - perpY * coneHalfWidthTop);
    ctx.lineTo(targetX + perpX * coneHalfWidthTop, targetY + perpY * coneHalfWidthTop);
    ctx.lineTo(originX + perpX * coneHalfWidthBase, originY + perpY * coneHalfWidthBase);
    ctx.closePath();
    ctx.fillStyle = beamGrad;
    ctx.fill();

    // Soft outer halo cone
    const outerGrad = ctx.createLinearGradient(originX, originY, targetX, targetY);
    outerGrad.addColorStop(0, `hsla(${hue}, 100%, 70%, 0.16)`);
    outerGrad.addColorStop(1, `hsla(${hue}, 100%, 70%, 0.03)`);
    ctx.beginPath();
    ctx.moveTo(originX - perpX * 32, originY - perpY * 32);
    ctx.lineTo(targetX - perpX * (coneHalfWidthTop * 1.38), targetY - perpY * (coneHalfWidthTop * 1.38));
    ctx.lineTo(targetX + perpX * (coneHalfWidthTop * 1.38), targetY + perpY * (coneHalfWidthTop * 1.38));
    ctx.lineTo(originX + perpX * 32, originY + perpY * 32);
    ctx.closePath();
    ctx.fillStyle = outerGrad;
    ctx.fill();

    // 2. Glowing Bat-Signal sky projection oval disc
    ctx.save();
    ctx.translate(targetX, targetY);
    const tilt = Math.atan2(dy, dx) + Math.PI / 2;
    ctx.rotate(tilt * 0.22);

    // Outer atmospheric bloom around disc
    const haloGrad = ctx.createRadialGradient(0, 0, discRx * 0.65, 0, 0, discRx * 1.5);
    haloGrad.addColorStop(0, `hsla(${hue}, 100%, 76%, 0.42)`);
    haloGrad.addColorStop(0.6, `hsla(${hue}, 100%, 66%, 0.14)`);
    haloGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, discRx * 1.48, discRy * 1.48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bright Bat-Signal searchlight disc itself
    const discGrad = ctx.createRadialGradient(0, 0, discRx * 0.1, 0, 0, discRx);
    discGrad.addColorStop(0, `hsla(${hue}, 100%, 93%, 0.92)`);
    discGrad.addColorStop(0.68, `hsla(${hue}, 100%, 72%, 0.72)`);
    discGrad.addColorStop(0.95, `hsla(${hue}, 96%, 58%, 0.42)`);
    discGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, discRx, discRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp luminous rim ring like a sky-projected spotlight
    ctx.strokeStyle = `hsla(${hue}, 100%, 88%, 0.62)`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, discRx * 0.95, discRy * 0.95, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 3. Sharp DARK UNICORN SILHOUETTE projected inside the Bat-Signal disc!
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(10, 5, 32, 0.88)";
    ctx.shadowColor = `hsla(${hue}, 100%, 90%, 0.55)`;
    ctx.shadowBlur = 6;
    drawUnicornSilhouette(ctx, (discRx * 0.74) / 100, flipUnicorn);

    ctx.restore();
    ctx.restore();
  }

  function renderBatlights(timeSec) {
    const w = batlightCanvas.clientWidth;
    const h = batlightCanvas.clientHeight;
    if (!w || !h) return;

    batCtx.clearRect(0, 0, w, h);

    // Sweeping ambient rainbow searchlight fan beams behind center stage
    batCtx.save();
    batCtx.globalCompositeOperation = "screen";
    const ambientBeams = [
      { ox: w * 0.12, oy: h * 1.05, angle: -0.95 + Math.sin(timeSec * 0.75) * 0.28, hue: (timeSec * 42 + 190) % 360 },
      { ox: w * 0.88, oy: h * 1.05, angle: -2.19 + Math.cos(timeSec * 0.68) * 0.28, hue: (timeSec * 42 + 315) % 360 },
      { ox: w * 0.5, oy: h * 1.08, angle: -1.57 + Math.sin(timeSec * 0.52 + 1.2) * 0.34, hue: (timeSec * 36 + 52) % 360 },
    ];

    for (const b of ambientBeams) {
      const len = Math.max(w, h) * 1.25;
      const ex = b.ox + Math.cos(b.angle) * len;
      const ey = b.oy + Math.sin(b.angle) * len;
      const spread = 0.12;
      const g = batCtx.createLinearGradient(b.ox, b.oy, ex, ey);
      g.addColorStop(0, `hsla(${b.hue}, 100%, 70%, 0.28)`);
      g.addColorStop(0.55, `hsla(${b.hue}, 100%, 64%, 0.11)`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      batCtx.fillStyle = g;
      batCtx.beginPath();
      batCtx.moveTo(b.ox, b.oy);
      batCtx.lineTo(b.ox + Math.cos(b.angle - spread) * len, b.oy + Math.sin(b.angle - spread) * len);
      batCtx.lineTo(b.ox + Math.cos(b.angle + spread) * len, b.oy + Math.sin(b.angle + spread) * len);
      batCtx.closePath();
      batCtx.fill();
    }
    batCtx.restore();

    // TWO PROMINENT BAT-SIGNAL UNICORN-SILHOUETTE LIGHT BEAMS (upper-left & upper-right sky)
    const minDim = Math.min(w, h);
    const discRx = Math.max(66, Math.min(138, minDim * 0.165));
    const discRy = discRx * 0.84;

    const leftTargetX = w * 0.21 + Math.sin(timeSec * 0.62) * (w * 0.055);
    const leftTargetY = h * 0.24 + Math.cos(timeSec * 0.52) * (h * 0.045);
    const leftHue = (46 + Math.sin(timeSec * 0.45) * 32 + 360) % 360; // Golden-yellow to warm amber/lime Bat-Signal glow

    const rightTargetX = w * 0.79 + Math.cos(timeSec * 0.58) * (w * 0.055);
    const rightTargetY = h * 0.24 + Math.sin(timeSec * 0.48) * (h * 0.045);
    const rightHue = (188 + Math.sin(timeSec * 0.42 + 1.5) * 58 + 360) % 360; // Electric cyan to neon violet Bat-Signal glow

    // Left Bat-Signal beam shoots from lower-left-center upward into upper-left sky
    drawBatlightBeam(
      batCtx,
      w * 0.06,
      h * 1.06,
      leftTargetX,
      leftTargetY,
      discRx,
      discRy,
      leftHue,
      false
    );

    // Right Bat-Signal beam shoots from lower-right upward into upper-right sky (mirrored unicorn silhouette!)
    drawBatlightBeam(
      batCtx,
      w * 0.94,
      h * 1.06,
      rightTargetX,
      rightTargetY,
      discRx,
      discRy,
      rightHue,
      true
    );
  }

  /* =====================================================================
     4. COLOURFUL CONFETTI EXPLOSIONS + CONTINUOUS RAINING CONFETTI ENGINE
     ===================================================================== */
  const confCtx = confettiCanvas.getContext("2d");
  const CONFETTI_COLORS = [
    "#ff3cac",
    "#ffe53b",
    "#2af5ff",
    "#4eff8f",
    "#ff7b29",
    "#b85cff",
    "#ff4d6d",
    "#ffffff",
    "#00d4ff",
  ];

  const particles = [];
  const MAX_PARTICLES = 560;

  function createParticle(x, y, vx, vy, opts = {}) {
    const shapes = ["rect", "ribbon", "circle", "star"];
    return {
      x,
      y,
      vx,
      vy,
      size: opts.size || 6 + Math.random() * 7,
      color:
        opts.color ||
        CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      shape: shapes[Math.floor(Math.random() * shapes.length)],
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.24,
      tilt: Math.random() * Math.PI * 2,
      tiltSpeed: 0.08 + Math.random() * 0.14,
      gravity: opts.gravity ?? 0.17,
      drag: opts.drag ?? 0.986,
      wobblePhase: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.05 + Math.random() * 0.06,
      life: 1,
      decay: opts.decay ?? 0.0042 + Math.random() * 0.003,
      isRain: Boolean(opts.isRain),
    };
  }

  function spawnConfettiExplosion(cx, cy, count = 88, accentColor = null) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3.2 + Math.random() * 12.5;
      const color =
        accentColor && Math.random() < 0.35
          ? accentColor
          : CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
      particles.push(
        createParticle(
          cx,
          cy,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed - 3.6,
          {
            color,
            gravity: 0.19,
            drag: 0.978,
            decay: 0.0055 + Math.random() * 0.004,
          }
        )
      );
    }

    if (particles.length > MAX_PARTICLES) {
      particles.splice(0, particles.length - MAX_PARTICLES);
    }
  }

  function launchOpeningSalvo() {
    const w = confettiCanvas.clientWidth || window.innerWidth;
    const h = confettiCanvas.clientHeight || window.innerHeight;

    // Twin cannon bursts from bottom-left & bottom-right plus center explosion!
    for (let i = 0; i < 95; i += 1) {
      const fromLeft = i % 2 === 0;
      const angle = fromLeft
        ? -Math.PI * (0.18 + Math.random() * 0.28)
        : -Math.PI * (0.54 + Math.random() * 0.28);
      const speed = 10 + Math.random() * 13;
      particles.push(
        createParticle(
          fromLeft ? w * 0.04 : w * 0.96,
          h * 0.9,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          { gravity: 0.22, drag: 0.985, decay: 0.0045 }
        )
      );
    }

    spawnConfettiExplosion(w * 0.5, h * 0.34, 110);
    setTimeout(() => {
      if (isCelebrating) {
        spawnConfettiExplosion(w * 0.26, h * 0.24, 70);
        spawnConfettiExplosion(w * 0.74, h * 0.24, 70);
      }
    }, 520);
  }

  function spawnConfettiRain() {
    const w = confettiCanvas.clientWidth || window.innerWidth;
    for (let i = 0; i < 3; i += 1) {
      if (particles.length >= MAX_PARTICLES) break;
      particles.push(
        createParticle(
          Math.random() * w,
          -14 - Math.random() * 20,
          (Math.random() - 0.5) * 1.4,
          1.4 + Math.random() * 2.4,
          {
            gravity: 0.035,
            drag: 0.996,
            decay: 0.0014,
            isRain: true,
          }
        )
      );
    }
  }

  function drawStar(ctx, r) {
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const a1 = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const a2 = a1 + Math.PI / 5;
      ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
      ctx.lineTo(Math.cos(a2) * (r * 0.45), Math.sin(a2) * (r * 0.45));
    }
    ctx.closePath();
    ctx.fill();
  }

  function updateAndRenderConfetti() {
    const w = confettiCanvas.clientWidth;
    const h = confettiCanvas.clientHeight;
    if (!w || !h) return;

    confCtx.clearRect(0, 0, w, h);
    spawnConfettiRain();

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.wobblePhase += p.wobbleSpeed;
      p.x += p.vx + Math.sin(p.wobblePhase) * (p.isRain ? 1.15 : 0.65);
      p.y += p.vy;
      p.rot += p.rotSpeed;
      p.tilt += p.tiltSpeed;
      p.life -= p.decay;

      if (p.life <= 0 || p.y > h + 40 || p.x < -60 || p.x > w + 60) {
        particles.splice(i, 1);
        continue;
      }

      confCtx.save();
      confCtx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
      confCtx.translate(p.x, p.y);
      confCtx.rotate(p.rot);
      confCtx.scale(1, Math.cos(p.tilt) || 0.15);
      confCtx.fillStyle = p.color;

      if (p.shape === "rect") {
        confCtx.fillRect(-p.size * 0.5, -p.size * 0.32, p.size, p.size * 0.64);
      } else if (p.shape === "ribbon") {
        confCtx.fillRect(-p.size * 0.72, -p.size * 0.22, p.size * 1.45, p.size * 0.42);
      } else if (p.shape === "circle") {
        confCtx.beginPath();
        confCtx.arc(0, 0, p.size * 0.38, 0, Math.PI * 2);
        confCtx.fill();
      } else {
        drawStar(confCtx, p.size * 0.58);
      }
      confCtx.restore();
    }
  }

  /* =====================================================================
     5. OPTIONAL WEB AUDIO BIRTHDAY FANFARE & BALLOON POP
     ===================================================================== */
  function ensureAudio() {
    if (!soundEnabled) return null;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    } catch {
      return null;
    }
  }

  function clearMusicTimeouts() {
    musicTimeoutIds.forEach((id) => clearTimeout(id));
    musicTimeoutIds = [];
  }

  function playNote(ctx, freq, startOffset, duration, gainPeak = 0.085) {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playHappyBirthdayChime() {
    clearMusicTimeouts();
    const ctx = ensureAudio();
    if (!ctx) return;

    // Cheerful sparkling "Happy Birthday to You" chime motif
    const melody = [
      [392.0, 0.0, 0.24],   // G4 Hap-
      [392.0, 0.26, 0.16],  // G4 -py
      [440.0, 0.44, 0.42],  // A4 Birth-
      [392.0, 0.90, 0.42],  // G4 -day
      [523.25, 1.36, 0.42], // C5 to
      [493.88, 1.82, 0.78], // B4 you!
      [392.0, 2.74, 0.24],  // G4 Hap-
      [392.0, 3.00, 0.16],  // G4 -py
      [440.0, 3.18, 0.42],  // A4 Birth-
      [392.0, 3.64, 0.42],  // G4 -day
      [587.33, 4.10, 0.42], // D5 to
      [523.25, 4.56, 0.85], // C5 you!
    ];

    for (const [freq, offset, dur] of melody) {
      playNote(ctx, freq, offset, dur, 0.075);
      // Magical sparkle octave overtone
      playNote(ctx, freq * 2, offset + 0.015, dur * 0.65, 0.022);
    }
  }

  function playPopSound() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /* =====================================================================
     6. CANVAS SIZING & MAIN ANIMATION LOOP
     ===================================================================== */
  function resizeCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const canvas of [batlightCanvas, confettiCanvas]) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function animate(nowMs) {
    if (!isCelebrating) return;
    const timeSec = nowMs * 0.001;
    renderBatlights(timeSec);
    updateAndRenderConfetti();
    rafId = requestAnimationFrame(animate);
  }

  function startCelebration() {
    if (isCelebrating) return;
    isCelebrating = true;

    portalFlash.classList.remove("is-flashing");
    void portalFlash.offsetWidth;
    portalFlash.classList.add("is-flashing");

    landingScreen.classList.remove("is-active");
    landingScreen.setAttribute("aria-hidden", "true");
    celebrationScreen.classList.add("is-active");
    celebrationScreen.setAttribute("aria-hidden", "false");

    resizeCanvases();
    populateBalloons();
    particles.length = 0;
    launchOpeningSalvo();
    playHappyBirthdayChime();

    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(animate);

    clearInterval(autoBurstTimer);
    autoBurstTimer = setInterval(() => {
      if (!isCelebrating) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const bx = w * (0.14 + Math.random() * 0.72);
      const by = h * (0.14 + Math.random() * 0.42);
      spawnConfettiExplosion(bx, by, 72);
    }, 2350);
  }

  function stopCelebration() {
    isCelebrating = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    clearInterval(autoBurstTimer);
    autoBurstTimer = null;
    clearMusicTimeouts();

    celebrationScreen.classList.remove("is-active");
    celebrationScreen.setAttribute("aria-hidden", "true");
    landingScreen.classList.add("is-active");
    landingScreen.setAttribute("aria-hidden", "false");
  }

  /* =====================================================================
     7. EVENT HANDLERS
     ===================================================================== */
  birthdayBtn.addEventListener("click", startCelebration);
  backBtn.addEventListener("click", stopCelebration);

  confettiBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const w = window.innerWidth;
    const h = window.innerHeight;
    spawnConfettiExplosion(w * 0.25, h * 0.28, 75);
    spawnConfettiExplosion(w * 0.75, h * 0.28, 75);
    spawnConfettiExplosion(w * 0.5, h * 0.22, 85);
    playPopSound();
  });

  lightsBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    lightsBright = !lightsBright;
    flashingLights.classList.toggle("is-gentle", !lightsBright);
    lightsBtn.textContent = lightsBright ? "Lights: Bright" : "Lights: Gentle";
    lightsBtn.setAttribute("aria-pressed", String(lightsBright));
  });

  soundBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? "Sound: On" : "Sound: Off";
    soundBtn.setAttribute("aria-pressed", String(soundEnabled));
    if (soundEnabled) {
      playHappyBirthdayChime();
    } else {
      clearMusicTimeouts();
    }
  });

  celebrationScreen.addEventListener("click", (ev) => {
    if (ev.target.closest(".party-controls")) return;
    spawnConfettiExplosion(ev.clientX, ev.clientY, 68);
    playPopSound();
  });

  window.addEventListener("resize", () => {
    if (isCelebrating) resizeCanvases();
  });

  // Preload unicorn image immediately so Screen 2 appears instantaneously!
  const preload = new Image();
  preload.src = "./assets/hp-unicorn.png";

  renderHeadlineLetters();
})();
