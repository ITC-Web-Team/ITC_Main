/*
 * Pixel-art space behind every page.
 *
 *   - Three layers of pixel stars. Tilting the phone slides the layers by
 *     different amounts (near stars move most), and scrolling adds parallax plus
 *     a slight vertical warp while you move fast. Without a motion sensor the
 *     layers follow the mouse, and a slow idle drift keeps them alive.
 *   - A tiny ringed planet and a slow comet with a pixel trail.
 *
 * The scene is drawn on a small canvas (one art pixel = PX screen pixels) and
 * scaled up with crisp edges, so it stays cheap on phones. It runs at about 30fps,
 * pauses while the tab is hidden, and draws a single still frame for visitors
 * who prefer reduced motion.
 */
(function () {
  'use strict';

  var root = document.querySelector('.nebula-bg');
  if (!root) return;

  var canvas = document.createElement('canvas');
  canvas.className = 'space-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  root.appendChild(canvas);
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  var PX = 3; // screen pixels per art pixel
  var W = 0;
  var H = 0;
  var lastW = 0;
  var lastH = 0;

  // Palette taken from the robot and the site theme.
  var STAR_COLORS = ['#ddd6fe', '#c4b5fd', '#a78bfa', '#f0abfc', '#67e8f9', '#ffffff'];

  // Depth layers: 0 = far, 2 = near. depth scales how far a layer shifts.
  var LAYERS = [
    { depth: 0.18, count: 70, size: 1, alpha: 0.55 },
    { depth: 0.5, count: 34, size: 1, alpha: 0.85 },
    { depth: 1.0, count: 10, size: 2, alpha: 0.75 }
  ];
  var stars = [];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function buildStars() {
    stars = [];
    var area = (W * H) / (130 * 282); // counts are tuned for a 390x844 phone
    LAYERS.forEach(function (layer, li) {
      var n = Math.max(6, Math.round(layer.count * area));
      for (var i = 0; i < n; i++) {
        stars.push({
          u: Math.random(),
          v: Math.random(),
          layer: li,
          color: STAR_COLORS[Math.floor(Math.random() * (li === 0 ? 3 : STAR_COLORS.length))],
          phase: Math.random() * 6.28,
          speed: rand(0.6, 2.2),
          sparkle: li === 2 && Math.random() < 0.45
        });
      }
    });
  }

  // ── Planet sprite ───────────────────────────────────────────────────────
  // A small gas giant with dithered shading, bands and a ring, drawn once.
  var planet = (function () {
    var w = 44;
    var h = 28;
    var cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    var c = cv.getContext('2d');
    var cx = 22;
    var cy = 14;
    var r = 10;
    var tones = ['#2e1065', '#5b21b6', '#7c3aed', '#a78bfa', '#ddd6fe'];
    var bayer = [[0, 2], [3, 1]];

    function put(x, y, color) { c.fillStyle = color; c.fillRect(x, y, 1, 1); }

    // Back half of the ring (behind the planet)
    function ringPixel(x, y) {
      var dx = (x + 0.5 - cx) / 20;
      var dy = (y + 0.5 - cy) / 4.6;
      var d = dx * dx + dy * dy;
      return d <= 1 && d >= 0.62;
    }
    var x;
    var y;
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        var dxp = x + 0.5 - cx;
        var dyp = y + 0.5 - cy;
        var inPlanet = dxp * dxp + dyp * dyp <= r * r;
        if (!inPlanet && y < cy && ringPixel(x, y)) put(x, y, x % 3 === 0 ? '#c4b5fd' : '#8b5cf6');
      }
    }
    // Planet body
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        var ddx = x + 0.5 - cx;
        var ddy = y + 0.5 - cy;
        if (ddx * ddx + ddy * ddy > r * r) continue;
        // Light comes from the top left; the dither softens the terminator.
        var nx = ddx / r;
        var ny = ddy / r;
        var nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        var light = clamp(-0.55 * nx - 0.6 * ny + 0.55 * nz, 0, 1);
        var band = Math.sin(ddy * 0.9 + Math.sin(ddx * 0.25) * 1.3) * 0.07;
        var level = (light + band) * 4 + (bayer[y % 2][x % 2] - 1.5) * 0.28;
        put(x, y, tones[clamp(Math.floor(level), 0, 4)]);
      }
    }
    // Front half of the ring (over the planet)
    for (y = Math.ceil(cy); y < h; y++) {
      for (x = 0; x < w; x++) {
        if (ringPixel(x, y)) put(x, y, x % 3 === 0 ? '#f0abfc' : '#a78bfa');
      }
    }
    return { cv: cv, w: w, h: h };
  })();

  // ── Comet ───────────────────────────────────────────────────────────────
  var comet = null;
  var nextComet = 4000;

  var docStyle = document.documentElement.style;
  var glowTick = 0;
  var lastGx = null;
  var lastGy = null;

  function spawnComet() {
    var fromLeft = Math.random() < 0.5;
    var speed = rand(30, 42); // art pixels per second: slow
    var angle = rand(0.35, 0.7); // radians below the horizontal
    comet = {
      x: fromLeft ? -6 : W + 6,
      y: rand(H * 0.05, H * 0.55),
      vx: (fromLeft ? 1 : -1) * Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed
    };
  }

  // ── Input: tilt, pointer, scroll ───────────────────────────────────────
  var tiltX = 0;
  var tiltY = 0;
  var targetX = 0;
  var targetY = 0;
  var sensorActive = false;
  var scrollY = window.pageYOffset || 0;
  var lastScrollY = scrollY;
  var scrollVel = 0;

  function onOrientation(e) {
    if (e.gamma === null || e.gamma === undefined) return;
    sensorActive = true;
    var angle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    var g = e.gamma;
    var b = (e.beta || 0) - 45; // 45deg is a natural way to hold a phone
    var x = g;
    var y = b;
    if (angle === 90) { x = b; y = -g; }
    else if (angle === 270 || angle === -90) { x = -b; y = g; }
    targetX = clamp(x / 22, -1, 1);
    targetY = clamp(y / 22, -1, 1);
  }

  function listenForTilt() {
    if (typeof window.DeviceOrientationEvent === 'undefined') return;
    // Listening is harmless before permission: events simply start once it is granted.
    window.addEventListener('deviceorientation', onOrientation);
    if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
      // iOS only hands out motion data after a tap, so ask on the first one.
      var ask = function () {
        window.removeEventListener('touchend', ask);
        window.removeEventListener('click', ask);
        try {
          var result = window.DeviceOrientationEvent.requestPermission();
          if (result && result.catch) result.catch(function () { /* declined: the idle drift still runs */ });
        } catch (e) { /* ignore */ }
      };
      window.addEventListener('touchend', ask, { passive: true });
      window.addEventListener('click', ask);
    }
  }

  function onPointer(e) {
    if (sensorActive || e.pointerType === 'touch') return;
    targetX = clamp((e.clientX / window.innerWidth) * 2 - 1, -1, 1);
    targetY = clamp((e.clientY / window.innerHeight) * 2 - 1, -1, 1);
  }

  function onScroll() { scrollY = window.pageYOffset || 0; }

  // ── Drawing ─────────────────────────────────────────────────────────────
  function wrap(v, size) { return ((v % size) + size) % size; }

  function draw(t) {
    var time = t / 1000;
    ctx.clearRect(0, 0, W, H);

    // Idle drift keeps the depth visible even without a sensor or a pointer.
    var ix = tiltX + Math.sin(time * 0.35) * 0.22;
    var iy = tiltY + Math.cos(time * 0.27) * 0.16;
    // Share the tilt with the page so card glows can follow it (every other frame is plenty).
    glowTick = (glowTick + 1) % 2;
    if (glowTick === 0) {
      var gx = Math.round(clamp(ix, -1, 1) * 100) / 100;
      var gy = Math.round(clamp(iy, -1, 1) * 100) / 100;
      if (gx !== lastGx || gy !== lastGy) {
        lastGx = gx;
        lastGy = gy;
        docStyle.setProperty('--tilt-x', gx);
        docStyle.setProperty('--tilt-y', gy);
      }
    }
    var amp = 16; // art pixels the nearest layer can shift
    var scrollArt = scrollY / PX;
    var warp = clamp(Math.abs(scrollVel) / PX, 0, 60);
    var dir = scrollVel >= 0 ? 1 : -1;

    var i;
    for (i = 0; i < stars.length; i++) {
      var s = stars[i];
      var layer = LAYERS[s.layer];
      var d = layer.depth;
      var x = Math.floor(wrap(s.u * W + ix * amp * d, W));
      var y = Math.floor(wrap(s.v * H + iy * amp * 0.7 * d - scrollArt * d * 0.22, H));
      var tw = 0.55 + 0.45 * Math.sin(time * s.speed + s.phase);
      ctx.globalAlpha = layer.alpha * (layer.size === 1 ? 0.45 + 0.55 * tw : 0.8 + 0.2 * tw);
      ctx.fillStyle = s.color;
      var streak = Math.round(warp * d * 0.11);
      if (streak > 0) {
        // Moving fast: the star stretches into a short vertical streak.
        ctx.fillRect(x, dir > 0 ? y : y - streak, layer.size, layer.size + streak);
      } else {
        ctx.fillRect(x, y, layer.size, layer.size);
      }
      if (s.sparkle && tw > 0.85) {
        // The brightest near stars flash a little cross.
        ctx.globalAlpha = 0.7;
        ctx.fillRect(x - 1, y, 1, 2);
        ctx.fillRect(x + 2, y, 1, 2);
        ctx.fillRect(x, y - 1, 2, 1);
        ctx.fillRect(x, y + 2, 2, 1);
      }
    }

    // Planet: mid depth, drifts upward as you scroll and comes round again.
    var pd = 0.55;
    var span = H * 2.4;
    var px = Math.round(W * 0.76 - planet.w / 2 + ix * amp * pd);
    var py = Math.round(wrap(H * 0.098 + iy * amp * 0.7 * pd - scrollArt * pd * 0.22 + planet.h, span) - planet.h);
    if (py < H && py > -planet.h) {
      ctx.globalAlpha = 0.55; // dim, so text passing over it stays readable
      ctx.drawImage(planet.cv, px, py);
    }

    // Comet
    if (comet) {
      var cd = 0.6;
      var cx = Math.round(comet.x + ix * amp * cd);
      var cy = Math.round(comet.y + iy * amp * 0.7 * cd);
      var len = 22;
      var mag = Math.sqrt(comet.vx * comet.vx + comet.vy * comet.vy);
      var ux = comet.vx / mag;
      var uy = comet.vy / mag;
      for (i = len; i >= 1; i--) {
        var f = 1 - i / len;
        ctx.globalAlpha = f * 0.75;
        ctx.fillStyle = f > 0.66 ? '#f0abfc' : f > 0.33 ? '#a78bfa' : '#6d28d9';
        var tx = Math.round(cx - ux * i * 1.4);
        var ty = Math.round(cy - uy * i * 1.4);
        ctx.fillRect(tx, ty, f > 0.5 ? 2 : 1, f > 0.5 ? 2 : 1);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx, cy, 2, 2);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#ddd6fe';
      ctx.fillRect(cx - 1, cy, 4, 2);
      ctx.fillRect(cx, cy - 1, 2, 4);
    }
    ctx.globalAlpha = 1;
  }

  // ── Loop ────────────────────────────────────────────────────────────────
  var raf = 0;
  var last = 0;
  var clock = 0;

  function frame(t) {
    raf = requestAnimationFrame(frame);
    var dt = t - last;
    if (dt < 32) return; // about 30fps is plenty for pixel art
    last = t;
    clock += dt;

    tiltX += (targetX - tiltX) * 0.08;
    tiltY += (targetY - tiltY) * 0.08;
    var dy = scrollY - lastScrollY;
    lastScrollY = scrollY;
    scrollVel += (dy * (1000 / dt) / 60 - scrollVel) * 0.25; // smoothed px per frame-ish

    if (comet) {
      comet.x += comet.vx * dt / 1000;
      comet.y += comet.vy * dt / 1000;
      if (comet.x < -40 || comet.x > W + 40 || comet.y > H + 40) {
        comet = null;
        nextComet = clock + rand(9000, 16000);
      }
    } else if (clock >= nextComet) {
      spawnComet();
    }
    draw(t);
  }

  function start() { if (!raf && !reduced) { last = 0; raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  function resize() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    // Phones resize the viewport as the address bar hides; only rebuild on real changes.
    if (lastW && Math.abs(w - lastW) < 2 && Math.abs(h - lastH) / lastH < 0.25) {
      if (reduced) draw(0);
      return;
    }
    lastW = w;
    lastH = h;
    PX = w < 700 ? 3 : 4;
    W = Math.ceil(w / PX);
    H = Math.ceil(h / PX);
    canvas.width = W;
    canvas.height = H;
    buildStars();
    if (reduced) draw(0);
  }

  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop(); else start();
  });

  if (!reduced) {
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointer, { passive: true });
    listenForTilt();
    start();
  } else {
    draw(0);
  }
})();
