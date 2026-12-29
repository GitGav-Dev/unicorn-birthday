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
  let masterCompressor = null;
  let musicBusGain = null;
  let sfxBusGain = null;
  let reverbNode = null;
  let noiseBuffer = null;
  let musicSchedulerTimer = null;
  let isMusicPlaying = false;
  let songEvents = [];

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
    const words = "Happy Birthday to You!!!".split(" ");
    headlineLettersEl.textContent = "";
    let colorIdx = 0;

    for (const word of words) {
      const wordSpan = document.createElement("span");
      wordSpan.className = "headline-word";

      for (const ch of word) {
        const span = document.createElement("span");
        span.className = "headline-char";
        span.textContent = ch;
        const swatch = LETTER_PALETTE[colorIdx % LETTER_PALETTE.length];
        span.style.setProperty("--char-color", swatch.color);
        span.style.setProperty("--char-glow", swatch.glow);
        span.style.setProperty("--char-delay", `${(colorIdx * 0.085).toFixed(3)}s`);
        wordSpan.appendChild(span);
        colorIdx += 1;
      }

      headlineLettersEl.appendChild(wordSpan);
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

  let lastBalloonMode = null;

  function getLayoutMode() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (h > w && w <= 760) return "portrait-phone";
    if (w > h && h <= 520) return "landscape-phone";
    return "desktop";
  }

  function populateBalloons(force = false) {
    const mode = getLayoutMode();
    if (!force && mode === lastBalloonMode && balloonsFrontEl.childElementCount > 0) {
      return;
    }
    lastBalloonMode = mode;

    balloonsBackEl.innerHTML = "";
    balloonsFrontEl.innerHTML = "";

    let orbitSpecs;
    let risingSpecs;

    if (mode === "portrait-phone") {
      // Portrait phone: sleeker balloons framing left, right, top-sides & lower corners without hiding the unicorn or text
      orbitSpecs = [
        { x: 9, y: 24, size: 54, themeIdx: 0, bobDur: 3.4, swayDur: 4.5, delay: -0.4, front: true },
        { x: 8, y: 45, size: 58, themeIdx: 1, bobDur: 4.0, swayDur: 5.0, delay: -1.6, front: true },
        { x: 11, y: 74, size: 52, themeIdx: 2, bobDur: 3.7, swayDur: 4.3, delay: -2.2, front: true },
        { x: 24, y: 29, size: 44, themeIdx: 3, bobDur: 4.3, swayDur: 5.2, delay: -0.8, front: false },
        { x: 91, y: 23, size: 55, themeIdx: 5, bobDur: 3.5, swayDur: 4.7, delay: -1.1, front: true },
        { x: 92, y: 45, size: 58, themeIdx: 6, bobDur: 4.1, swayDur: 4.9, delay: -2.4, front: true },
        { x: 89, y: 74, size: 52, themeIdx: 7, bobDur: 3.6, swayDur: 4.4, delay: -0.3, front: true },
        { x: 76, y: 29, size: 44, themeIdx: 4, bobDur: 4.2, swayDur: 5.3, delay: -1.8, front: false },
      ];

      risingSpecs = [
        { x: 12, size: 44, riseDur: 13.0, delay: -2.0, front: false },
        { x: 30, size: 38, riseDur: 15.5, delay: -6.5, front: false },
        { x: 50, size: 36, riseDur: 16.8, delay: -10.2, front: false },
        { x: 70, size: 40, riseDur: 15.0, delay: -4.1, front: false },
        { x: 88, size: 45, riseDur: 13.6, delay: -8.6, front: false },
        { x: 16, size: 46, riseDur: 14.5, delay: -9.8, front: true },
        { x: 84, size: 46, riseDur: 14.8, delay: -5.4, front: true },
      ];
    } else if (mode === "landscape-phone") {
      // Short landscape phone: compact flanking balloons keeping unicorn + Bat-Signals wide open
      orbitSpecs = [
        { x: 7, y: 20, size: 54, themeIdx: 0, bobDur: 3.4, swayDur: 4.5, delay: -0.4, front: true },
        { x: 13, y: 55, size: 58, themeIdx: 1, bobDur: 3.9, swayDur: 4.9, delay: -1.6, front: true },
        { x: 24, y: 18, size: 44, themeIdx: 3, bobDur: 4.2, swayDur: 5.2, delay: -0.8, front: false },
        { x: 93, y: 20, size: 54, themeIdx: 5, bobDur: 3.5, swayDur: 4.7, delay: -1.1, front: true },
        { x: 87, y: 55, size: 58, themeIdx: 6, bobDur: 4.0, swayDur: 5.0, delay: -2.4, front: true },
        { x: 76, y: 18, size: 44, themeIdx: 2, bobDur: 4.1, swayDur: 5.1, delay: -1.8, front: false },
      ];

      risingSpecs = [
        { x: 11, size: 44, riseDur: 12.5, delay: -2.0, front: false },
        { x: 29, size: 38, riseDur: 14.8, delay: -6.5, front: false },
        { x: 71, size: 40, riseDur: 14.4, delay: -4.1, front: false },
        { x: 89, size: 44, riseDur: 12.8, delay: -8.6, front: false },
      ];
    } else {
      // Desktop / tablet: lush surrounding ring of full-size glossy balloons
      orbitSpecs = [
        { x: 8, y: 18, size: 86, themeIdx: 0, bobDur: 3.4, swayDur: 4.6, delay: -0.4, front: true },
        { x: 16, y: 40, size: 96, themeIdx: 1, bobDur: 4.0, swayDur: 5.1, delay: -1.6, front: true },
        { x: 8, y: 63, size: 84, themeIdx: 2, bobDur: 3.6, swayDur: 4.2, delay: -2.2, front: true },
        { x: 24, y: 12, size: 68, themeIdx: 3, bobDur: 4.3, swayDur: 5.4, delay: -0.8, front: false },
        { x: 26, y: 54, size: 70, themeIdx: 4, bobDur: 3.9, swayDur: 4.7, delay: -2.9, front: false },
        { x: 92, y: 16, size: 88, themeIdx: 5, bobDur: 3.5, swayDur: 4.8, delay: -1.1, front: true },
        { x: 84, y: 39, size: 98, themeIdx: 6, bobDur: 4.1, swayDur: 5.0, delay: -2.4, front: true },
        { x: 92, y: 62, size: 84, themeIdx: 7, bobDur: 3.7, swayDur: 4.3, delay: -0.3, front: true },
        { x: 76, y: 11, size: 66, themeIdx: 2, bobDur: 4.2, swayDur: 5.3, delay: -1.8, front: false },
        { x: 74, y: 53, size: 68, themeIdx: 0, bobDur: 3.8, swayDur: 4.9, delay: -0.9, front: false },
      ];

      risingSpecs = [
        { x: 10, size: 62, riseDur: 13.5, delay: -2.0, front: false },
        { x: 28, size: 54, riseDur: 15.8, delay: -6.5, front: false },
        { x: 43, size: 50, riseDur: 17.0, delay: -10.2, front: false },
        { x: 58, size: 52, riseDur: 16.4, delay: -4.1, front: false },
        { x: 75, size: 58, riseDur: 14.5, delay: -8.6, front: false },
        { x: 91, size: 66, riseDur: 13.0, delay: -1.4, front: true },
        { x: 18, size: 72, riseDur: 14.2, delay: -9.8, front: true },
        { x: 82, size: 70, riseDur: 15.2, delay: -5.4, front: true },
      ];
    }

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

    // TWO PROMINENT BAT-SIGNAL UNICORN-SILHOUETTE LIGHT BEAMS
    // Orientation-aware placement so both unicorn silhouettes are 100% visible on portrait & landscape phones
    const isPortrait = h > w;
    const minDim = Math.min(w, h);
    const discRx = isPortrait
      ? Math.max(54, Math.min(86, w * 0.19))
      : Math.max(62, Math.min(138, minDim * 0.17));
    const discRy = discRx * 0.84;

    const swayX = isPortrait ? w * 0.032 : w * 0.055;
    const swayY = isPortrait ? h * 0.022 : h * 0.042;
    const baseY = isPortrait ? h * 0.155 : h * 0.25;
    const leftBaseX = isPortrait ? w * 0.25 : w * 0.2;
    const rightBaseX = isPortrait ? w * 0.75 : w * 0.8;

    const leftTargetX = leftBaseX + Math.sin(timeSec * 0.62) * swayX;
    const leftTargetY = baseY + Math.cos(timeSec * 0.52) * swayY;
    const leftHue = (46 + Math.sin(timeSec * 0.45) * 32 + 360) % 360;

    const rightTargetX = rightBaseX + Math.cos(timeSec * 0.58) * swayX;
    const rightTargetY = baseY + Math.sin(timeSec * 0.48) * swayY;
    const rightHue = (188 + Math.sin(timeSec * 0.42 + 1.5) * 58 + 360) % 360;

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
     5. HIGH-FIDELITY LOOPING WEB AUDIO "HAPPY BIRTHDAY" ORCHESTRA + SFX
     ===================================================================== */
  const BEAT_SEC = 60 / 128; // Joyful 128 BPM celebratory waltz (~0.46875s/beat)
  const TOTAL_BEATS = 58;    // Two rich full verses (C major -> D major) + harp bridges (~27.2s seamless loop)

  let cycleStartTime = 0;
  let nextEventIdx = 0;

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function createReverbImpulse(ctx, seconds = 2.05, decay = 2.8) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i += 1) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        const white = Math.random() * 2 - 1;
        // Progressive high-frequency air absorption for warm concert-hall tail
        const alpha = 0.28 * (1 - t * 0.65) + 0.05;
        lp += alpha * (white - lp);
        data[i] = lp * env;
      }
    }
    return impulse;
  }

  function createNoiseBuffer(ctx) {
    const length = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function ensureAudio() {
    if (!soundEnabled) return null;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;

      if (!audioCtx) {
        audioCtx = new Ctx();

        // Master limiter/compressor prevents distortion across full chords + SFX
        masterCompressor = audioCtx.createDynamicsCompressor();
        masterCompressor.threshold.setValueAtTime(-14, audioCtx.currentTime);
        masterCompressor.knee.setValueAtTime(18, audioCtx.currentTime);
        masterCompressor.ratio.setValueAtTime(4, audioCtx.currentTime);
        masterCompressor.attack.setValueAtTime(0.004, audioCtx.currentTime);
        masterCompressor.release.setValueAtTime(0.18, audioCtx.currentTime);
        masterCompressor.connect(audioCtx.destination);

        // Music bus -> Dry + Stereo Concert Hall Reverb
        musicBusGain = audioCtx.createGain();
        musicBusGain.gain.setValueAtTime(0.82, audioCtx.currentTime);

        const dryGain = audioCtx.createGain();
        dryGain.gain.setValueAtTime(0.76, audioCtx.currentTime);
        musicBusGain.connect(dryGain);
        dryGain.connect(masterCompressor);

        reverbNode = audioCtx.createConvolver();
        reverbNode.buffer = createReverbImpulse(audioCtx, 2.05, 2.8);
        const wetGain = audioCtx.createGain();
        wetGain.gain.setValueAtTime(0.36, audioCtx.currentTime);
        musicBusGain.connect(reverbNode);
        reverbNode.connect(wetGain);
        wetGain.connect(masterCompressor);

        // Crisp SFX bus for balloon pops & confetti bursts
        sfxBusGain = audioCtx.createGain();
        sfxBusGain.gain.setValueAtTime(0.65, audioCtx.currentTime);
        sfxBusGain.connect(masterCompressor);

        noiseBuffer = createNoiseBuffer(audioCtx);
      }

      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  /* --- High-Fidelity Multi-Layer Instrument Voices --- */

  // Magical Harry-Potter-style Celesta / Bell-Grand-Piano Lead
  function playCelestaLead(ctx, time, midi, durSec, vel = 0.24) {
    const freq = midiToFreq(midi);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, time);
    out.gain.linearRampToValueAtTime(vel, time + 0.012);
    out.gain.exponentialRampToValueAtTime(vel * 0.52, time + Math.min(0.22, durSec * 0.55));
    out.gain.exponentialRampToValueAtTime(0.0001, time + durSec + 0.42);
    out.connect(musicBusGain);

    // Warm fundamental sine
    const osc1 = ctx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, time);
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.75, time);
    osc1.connect(g1);
    g1.connect(out);

    // Rich harmonic triangle slightly detuned for acoustic stereo sheen
    const osc2 = ctx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq, time);
    osc2.detune.setValueAtTime(3.2, time);
    const filter2 = ctx.createBiquadFilter();
    filter2.type = "lowpass";
    filter2.frequency.setValueAtTime(Math.min(5400, freq * 5.2), time);
    filter2.frequency.exponentialRampToValueAtTime(Math.min(1900, freq * 2.4), time + durSec + 0.25);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.32, time);
    osc2.connect(filter2);
    filter2.connect(g2);
    g2.connect(out);

    // Crystalline celesta octave & twelfth bell overtones (fast sparkly decay)
    const osc3 = ctx.createOscillator();
    osc3.type = "sine";
    osc3.frequency.setValueAtTime(freq * 2, time);
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.24, time);
    g3.gain.exponentialRampToValueAtTime(0.0001, time + Math.min(0.45, durSec * 0.85));
    osc3.connect(g3);
    g3.connect(out);

    const osc4 = ctx.createOscillator();
    osc4.type = "sine";
    osc4.frequency.setValueAtTime(freq * 3, time);
    const g4 = ctx.createGain();
    g4.gain.setValueAtTime(0.085, time);
    g4.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    osc4.connect(g4);
    g4.connect(out);

    // Soft felt-hammer transient for tactile realism
    if (noiseBuffer) {
      const hammer = ctx.createBufferSource();
      hammer.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(Math.min(4200, freq * 3.5), time);
      bp.Q.setValueAtTime(2.5, time);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(vel * 0.14, time);
      hg.gain.exponentialRampToValueAtTime(0.0001, time + 0.022);
      hammer.connect(bp);
      bp.connect(hg);
      hg.connect(musicBusGain);
      hammer.start(time);
      hammer.stop(time + 0.028);
    }

    const stopAt = time + durSec + 0.48;
    osc1.start(time);
    osc2.start(time);
    osc3.start(time);
    osc4.start(time);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);
    osc4.stop(stopAt);
  }

  // Warm Vibraphone / Bell Choir Counter-Harmony (Verse 2 richness)
  function playHarmonyBell(ctx, time, midi, durSec, vel = 0.11) {
    const freq = midiToFreq(midi);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, time);
    out.gain.linearRampToValueAtTime(vel, time + 0.024);
    out.gain.exponentialRampToValueAtTime(vel * 0.45, time + durSec * 0.7);
    out.gain.exponentialRampToValueAtTime(0.0001, time + durSec + 0.35);
    out.connect(musicBusGain);

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, time);
    osc.detune.setValueAtTime(-2.5, time);

    const overtone = ctx.createOscillator();
    overtone.type = "sine";
    overtone.frequency.setValueAtTime(freq * 2, time);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.16, time);
    og.gain.exponentialRampToValueAtTime(0.0001, time + 0.24);

    osc.connect(out);
    overtone.connect(og);
    og.connect(out);

    const stopAt = time + durSec + 0.4;
    osc.start(time);
    overtone.start(time);
    osc.stop(stopAt);
    overtone.stop(stopAt);
  }

  // Warm Rolled Electric-Piano / Rhodes Waltz Accompaniment
  function playWarmChord(ctx, time, midis, durSec, vel = 0.085, rollSec = 0.022) {
    midis.forEach((midi, idx) => {
      const t = time + idx * rollSec;
      const freq = midiToFreq(midi);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1950, t);
      filter.frequency.exponentialRampToValueAtTime(720, t + durSec + 0.2);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(vel, t + 0.018);
      env.gain.exponentialRampToValueAtTime(vel * 0.42, t + durSec * 0.65);
      env.gain.exponentialRampToValueAtTime(0.0001, t + durSec + 0.32);

      const oscA = ctx.createOscillator();
      oscA.type = "triangle";
      oscA.frequency.setValueAtTime(freq, t);
      oscA.detune.setValueAtTime(-2.5, t);

      const oscB = ctx.createOscillator();
      oscB.type = "sine";
      oscB.frequency.setValueAtTime(freq, t);
      oscB.detune.setValueAtTime(2.5, t);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(env);
      env.connect(musicBusGain);

      const stopAt = t + durSec + 0.38;
      oscA.start(t);
      oscB.start(t);
      oscA.stop(stopAt);
      oscB.stop(stopAt);
    });
  }

  // Deep Warm Acoustic-Style Bass Foundation
  function playWarmBass(ctx, time, midi, durSec, vel = 0.2) {
    const freq = midiToFreq(midi);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(380, time);
    filter.frequency.exponentialRampToValueAtTime(160, time + durSec);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel, time + 0.02);
    env.gain.exponentialRampToValueAtTime(vel * 0.58, time + durSec * 0.6);
    env.gain.exponentialRampToValueAtTime(0.0001, time + durSec + 0.24);

    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(freq, time);

    const body = ctx.createOscillator();
    body.type = "triangle";
    body.frequency.setValueAtTime(freq, time);
    const bodyG = ctx.createGain();
    bodyG.gain.setValueAtTime(0.35, time);

    sub.connect(filter);
    body.connect(bodyG);
    bodyG.connect(filter);
    filter.connect(env);
    env.connect(musicBusGain);

    const stopAt = time + durSec + 0.28;
    sub.start(time);
    body.start(time);
    sub.stop(stopAt);
    body.stop(stopAt);
  }

  // Lush Stereo Ethereal Strings Pad
  function playStringsPad(ctx, time, midis, durSec, vel = 0.036) {
    midis.forEach((midi) => {
      const freq = midiToFreq(midi);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(860, time);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vel, time + Math.min(0.45, durSec * 0.35));
      env.gain.setValueAtTime(vel, time + Math.max(0.46, durSec * 0.72));
      env.gain.exponentialRampToValueAtTime(0.0001, time + durSec + 0.45);

      const osc1 = ctx.createOscillator();
      osc1.type = "sawtooth";
      osc1.frequency.setValueAtTime(freq, time);
      osc1.detune.setValueAtTime(-5.5, time);

      const osc2 = ctx.createOscillator();
      osc2.type = "sawtooth";
      osc2.frequency.setValueAtTime(freq, time);
      osc2.detune.setValueAtTime(5.5, time);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env);
      env.connect(musicBusGain);

      const stopAt = time + durSec + 0.5;
      osc1.start(time);
      osc2.start(time);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
    });
  }

  // Shimmering Magical Harp Sparkle Pluck
  function playHarpSparkle(ctx, time, midi, vel = 0.095) {
    const freq = midiToFreq(midi);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.65);

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, time);

    const shimmer = ctx.createOscillator();
    shimmer.type = "triangle";
    shimmer.frequency.setValueAtTime(freq * 2, time);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.2, time);
    sg.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);

    osc.connect(env);
    shimmer.connect(sg);
    sg.connect(env);
    env.connect(musicBusGain);

    osc.start(time);
    shimmer.start(time);
    osc.stop(time + 0.7);
    shimmer.stop(time + 0.7);
  }

  // Soft Festive Waltz Shaker / Tambourine Brush (Verse 2)
  function playShaker(ctx, time, vel = 0.032) {
    if (!noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.frequency.setValueAtTime(7800, time);
    hp.Q.setValueAtTime(1.8, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);

    src.connect(hp);
    hp.connect(env);
    env.connect(musicBusGain);
    src.start(time);
    src.stop(time + 0.085);
  }

  /* --- Full 2-Verse "Happy Birthday to You" Musical Score --- */
  function buildHappyBirthdayScore() {
    const events = [];

    function addVerse(startBeat, transpose, richMode) {
      const T = (m) => m + transpose;

      // Complete 4-phrase traditional "Happy Birthday to You" melody + counter-harmony
      // [beatOffset, melodyMidi, durBeats, harmonyMidiOrNull]
      const phrases = [
        // Phrase 1: "Hap-py Birth-day to you"
        [0.0, 67, 0.72, null],
        [0.75, 67, 0.24, null],
        [1.0, 69, 0.96, 64],
        [2.0, 67, 0.96, 64],
        [3.0, 72, 0.96, 67],
        [4.0, 71, 1.92, 67],
        // Phrase 2: "Hap-py Birth-day to you"
        [6.0, 67, 0.72, null],
        [6.75, 67, 0.24, null],
        [7.0, 69, 0.96, 65],
        [8.0, 67, 0.96, 62],
        [9.0, 74, 0.96, 67],
        [10.0, 72, 1.92, 64],
        // Phrase 3: "Hap-py Birth-day, dear friend..."
        [12.0, 67, 0.72, null],
        [12.75, 67, 0.24, null],
        [13.0, 79, 0.96, 76],
        [14.0, 76, 0.96, 72],
        [15.0, 72, 0.96, 67],
        [16.0, 71, 0.96, 67],
        [17.0, 69, 1.82, 65],
        // Phrase 4: "Hap-py Birth-day to YOU!!!"
        [19.0, 77, 0.72, 72],
        [19.75, 77, 0.24, 72],
        [20.0, 76, 0.96, 72],
        [21.0, 72, 0.96, 67],
        [22.0, 74, 0.96, 71],
        [23.0, 72, 2.85, 67],
      ];

      for (const [b, midi, dur, harm] of phrases) {
        events.push({
          beat: startBeat + b,
          type: "lead",
          midi: T(midi),
          dur,
          vel: richMode ? 0.25 : 0.22,
        });
        if (richMode && harm !== null) {
          events.push({
            beat: startBeat + b,
            type: "harmony",
            midi: T(harm),
            dur,
            vel: 0.115,
          });
        }
      }

      // Waltz Bass + Warm Rolled Chords + Lush Strings Pad
      // [beatOffset, bassMidi, chordMidis, durBeats, waltzPulseBeats]
      const harmonyBars = [
        [1.0, 48, [60, 64, 67], 3.0, [2.0, 3.0]],       // C major
        [4.0, 43, [59, 62, 65], 3.0, [5.0]],             // G7
        [7.0, 43, [59, 62, 65], 3.0, [8.0, 9.0]],        // G7
        [10.0, 48, [60, 64, 67], 3.0, [11.0]],           // C major
        [13.0, 48, [60, 64, 67], 3.0, [14.0, 15.0]],     // C major (bright triumphant leap!)
        [16.0, 47, [59, 62, 67], 1.0, []],               // G/B smooth passing harmony under B4
        [17.0, 41, [57, 60, 65], 2.5, [18.0]],           // F major resolving warmly under A4
        [20.0, 43, [60, 64, 67], 2.0, [21.0]],           // C/G
        [22.0, 43, [59, 62, 65], 1.0, []],               // G7
        [23.0, 48, [60, 64, 67, 74], 3.0, [24.0, 25.0]], // Cadd9 grand resolution!
      ];

      for (const [b, bass, chord, dur, pulses] of harmonyBars) {
        events.push({
          beat: startBeat + b,
          type: "bass",
          midi: T(bass),
          dur: Math.min(dur, 2.2),
          vel: richMode ? 0.22 : 0.19,
        });
        events.push({
          beat: startBeat + b,
          type: "chord",
          midis: chord.map(T),
          dur: Math.min(dur, 1.4),
          vel: richMode ? 0.088 : 0.075,
        });
        events.push({
          beat: startBeat + b,
          type: "pad",
          midis: chord.slice(0, 3).map((m) => T(m)),
          dur,
          vel: richMode ? 0.036 : 0.026,
        });

        // Graceful waltz "oom-pah-pah" chord pulses + Verse 2 festive shaker
        for (const pb of pulses) {
          events.push({
            beat: startBeat + pb,
            type: "chord",
            midis: chord.map(T),
            dur: 0.72,
            vel: richMode ? 0.058 : 0.048,
          });
          if (richMode) {
            events.push({
              beat: startBeat + pb,
              type: "shaker",
              vel: 0.032,
            });
          }
        }
      }

      // Shimmering magical harp cascades at the ends of phrases 1, 2, and grand finale!
      const gliss1 = [67, 71, 74, 79];
      gliss1.forEach((m, i) => {
        events.push({ beat: startBeat + 5.0 + i * 0.18, type: "harp", midi: T(m), vel: 0.062 });
      });

      const gliss2 = [64, 67, 72, 76, 79];
      gliss2.forEach((m, i) => {
        events.push({ beat: startBeat + 11.0 + i * 0.16, type: "harp", midi: T(m), vel: 0.068 });
      });

      const finaleGliss = [60, 64, 67, 71, 72, 76, 79, 84];
      finaleGliss.forEach((m, i) => {
        events.push({
          beat: startBeat + 23.6 + i * 0.22,
          type: "harp",
          midi: T(m),
          vel: richMode ? 0.095 : 0.08,
        });
      });
    }

    // Verse 1: Bright, magical Harry Potter Celesta & Piano in C Major (beats 0..25)
    addVerse(0, 0, false);

    // Modulating Harp Turnaround (A7sus4 -> A7 lifting smoothly into D Major, beats 26..28)
    events.push({ beat: 26.0, type: "bass", midi: 45, dur: 2.6, vel: 0.18 });
    events.push({ beat: 26.0, type: "pad", midis: [57, 62, 67], dur: 1.5, vel: 0.03 });
    events.push({ beat: 27.5, type: "pad", midis: [57, 61, 67], dur: 1.4, vel: 0.032 });
    [57, 62, 64, 67, 69, 73, 76, 79].forEach((m, i) => {
      events.push({ beat: 26.15 + i * 0.3, type: "harp", midi: m, vel: 0.075 });
    });

    // Verse 2: Joyful Full-Harmony Party Orchestra in D Major (+2 semitones, beats 29..54)
    addVerse(29, 2, true);

    // Graceful Return Turnaround (G7sus4 -> G7 resolving smoothly back to C Major, beats 55..57)
    events.push({ beat: 55.0, type: "bass", midi: 43, dur: 2.6, vel: 0.18 });
    events.push({ beat: 55.0, type: "pad", midis: [55, 60, 65], dur: 1.5, vel: 0.03 });
    events.push({ beat: 56.5, type: "pad", midis: [55, 59, 65], dur: 1.4, vel: 0.032 });
    [55, 60, 62, 65, 67, 71, 74, 79].forEach((m, i) => {
      events.push({ beat: 55.15 + i * 0.3, type: "harp", midi: m, vel: 0.075 });
    });

    events.sort((a, b) => a.beat - b.beat);
    return events;
  }

  function dispatchMusicEvent(ctx, ev, time) {
    if (ev.type === "lead") {
      playCelestaLead(ctx, time, ev.midi, ev.dur * BEAT_SEC, ev.vel);
    } else if (ev.type === "harmony") {
      playHarmonyBell(ctx, time, ev.midi, ev.dur * BEAT_SEC, ev.vel);
    } else if (ev.type === "chord") {
      playWarmChord(ctx, time, ev.midis, ev.dur * BEAT_SEC, ev.vel);
    } else if (ev.type === "bass") {
      playWarmBass(ctx, time, ev.midi, ev.dur * BEAT_SEC, ev.vel);
    } else if (ev.type === "pad") {
      playStringsPad(ctx, time, ev.midis, ev.dur * BEAT_SEC, ev.vel);
    } else if (ev.type === "harp") {
      playHarpSparkle(ctx, time, ev.midi, ev.vel);
    } else if (ev.type === "shaker") {
      playShaker(ctx, time, ev.vel);
    }
  }

  function runMusicSchedulerTick() {
    if (!isMusicPlaying || !soundEnabled || !audioCtx) return;
    if (audioCtx.state === "suspended") return;

    const now = audioCtx.currentTime;
    const lookaheadUntil = now + 0.34;

    // If the browser throttled timers while tab was hidden, resync cleanly without note-pileups
    const currentEvTime = cycleStartTime + songEvents[nextEventIdx].beat * BEAT_SEC;
    if (currentEvTime < now - 0.55) {
      cycleStartTime = now + 0.08;
      nextEventIdx = 0;
    }

    let safety = 0;
    while (safety < 64) {
      safety += 1;
      const ev = songEvents[nextEventIdx];
      const evTime = cycleStartTime + ev.beat * BEAT_SEC;
      if (evTime > lookaheadUntil) break;

      dispatchMusicEvent(audioCtx, ev, Math.max(now + 0.006, evTime));
      nextEventIdx += 1;
      if (nextEventIdx >= songEvents.length) {
        nextEventIdx = 0;
        cycleStartTime += TOTAL_BEATS * BEAT_SEC;
      }
    }
  }

  function startHappyBirthdayLoop() {
    stopHappyBirthdayLoop(false);
    const ctx = ensureAudio();
    if (!ctx) return;

    if (!songEvents.length) {
      songEvents = buildHappyBirthdayScore();
    }

    const now = ctx.currentTime;
    if (musicBusGain) {
      musicBusGain.gain.cancelScheduledValues(now);
      musicBusGain.gain.setValueAtTime(Math.max(0.0001, musicBusGain.gain.value), now);
      musicBusGain.gain.linearRampToValueAtTime(0.82, now + 0.08);
    }

    isMusicPlaying = true;
    cycleStartTime = now + 0.08;
    nextEventIdx = 0;

    runMusicSchedulerTick();
    musicSchedulerTimer = setInterval(runMusicSchedulerTick, 100);
  }

  function stopHappyBirthdayLoop(fadeOut = true) {
    isMusicPlaying = false;
    if (musicSchedulerTimer) {
      clearInterval(musicSchedulerTimer);
      musicSchedulerTimer = null;
    }
    if (fadeOut && audioCtx && musicBusGain) {
      const now = audioCtx.currentTime;
      musicBusGain.gain.cancelScheduledValues(now);
      musicBusGain.gain.setValueAtTime(Math.max(0.0001, musicBusGain.gain.value), now);
      musicBusGain.gain.linearRampToValueAtTime(0.0001, now + 0.08);
    }
  }

  function playPopSound() {
    const ctx = ensureAudio();
    if (!ctx || !sfxBusGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(560, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.085);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(sfxBusGain);
    osc.start(now);
    osc.stop(now + 0.095);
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
    populateBalloons(true);
    particles.length = 0;
    launchOpeningSalvo();
    startHappyBirthdayLoop();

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
    stopHappyBirthdayLoop(true);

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
      if (isCelebrating) {
        startHappyBirthdayLoop();
      }
    } else {
      stopHappyBirthdayLoop(true);
    }
  });

  celebrationScreen.addEventListener("click", (ev) => {
    if (ev.target.closest(".party-controls")) return;
    spawnConfettiExplosion(ev.clientX, ev.clientY, 68);
    playPopSound();
  });

  function handleViewportChange() {
    if (!isCelebrating) return;
    resizeCanvases();
    populateBalloons(false);
  }

  window.addEventListener("resize", handleViewportChange);
  window.addEventListener("orientationchange", () => {
    setTimeout(handleViewportChange, 120);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", handleViewportChange);
  }

  window.addEventListener("pagehide", () => {
    stopHappyBirthdayLoop(false);
    if (audioCtx && audioCtx.state !== "closed") {
      audioCtx.close().catch(() => {});
    }
  });

  // Preload unicorn image immediately so Screen 2 appears instantaneously!
  const preload = new Image();
  preload.src = "./assets/hp-unicorn.png";

  renderHeadlineLetters();
})();
