/*
 * ITC pixel robot: the start-up animation and the waving hero mascot.
 *
 * Plain JavaScript port of the robot used on the 3D website. The sprite is
 * rasterised from simple shapes onto a 40x48 grid and drawn as SVG rects, so it
 * stays crisp at any size.
 *
 *   <svg data-robot></svg>          mounts a live robot (blinks, glances, waves on click
 *                                   when it sits inside a .robot-btn)
 *   The intro overlay plays once per browser session, on the first page opened.
 *   Add data-logo="<url of the ITC logo>" to the script tag for the logo in the intro.
 */
(function () {
  'use strict';

  var COLS = 40;
  var ROWS = 48;

  var RC = {
    outline: '#1a1030',
    shell: '#7c3aed',
    shellHi: '#c4b5fd',
    shellMid: '#a78bfa',
    shellShade: '#4c1d95',
    metal: '#a1a1b5',
    metalHi: '#e4e4ee',
    metalDark: '#5b5b73',
    screen: '#0b0618',
    scan: '#160d2c',
    cyan: '#67e8f9',
    magenta: '#f0abfc',
    white: '#ffffff',
    bulb: '#fde047',
    bulbLit: '#fffbe6',
    itc: '#a78bfa',
    itcLit: '#f5f3ff'
  };

  var GLYPHS = {
    I: ['###', '.#.', '.#.', '.#.', '###'],
    T: ['###', '.#.', '.#.', '.#.', '.#.'],
    C: ['###', '#..', '#..', '#..', '###']
  };

  // Arm angles in degrees from hanging straight down, swinging out and up.
  var ARM_ANGLES = [8, 45, 90, 132, 168];
  var SHOULDER = [8.5, 32];
  var ARM_LEN = 8.5;

  function armEnd(angle) {
    var t = (angle * Math.PI) / 180;
    return [SHOULDER[0] - Math.sin(t) * ARM_LEN, SHOULDER[1] + Math.cos(t) * ARM_LEN];
  }

  // ── Shapes ────────────────────────────────────────────────────────────────
  function ellipse(cx, cy, rx, ry) {
    return function (x, y) {
      var a = (x + 0.5 - cx) / rx;
      var b = (y + 0.5 - cy) / ry;
      return a * a + b * b <= 1;
    };
  }
  function box(x0, y0, x1, y1) {
    return function (x, y) { return x >= x0 && x <= x1 && y >= y0 && y <= y1; };
  }
  function anyOf() {
    var tests = arguments;
    return function (x, y) {
      for (var i = 0; i < tests.length; i++) if (tests[i](x, y)) return true;
      return false;
    };
  }
  function segment(x0, y0, x1, y1, r) {
    return function (x, y) {
      var px = x + 0.5;
      var py = y + 0.5;
      var dx = x1 - x0;
      var dy = y1 - y0;
      var t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy)));
      var ex = px - x0 - t * dx;
      var ey = py - y0 - t * dy;
      return ex * ex + ey * ey <= r * r;
    };
  }

  // ── Sprite layers ─────────────────────────────────────────────────────────
  // Each part is its own layer with its own outline, so the parts can bob
  // independently. a = { armAngle, eyesOn, blink, look, chatter, lit }
  function buildLayers(a) {
    var layers = {};
    var grid;
    function start() {
      grid = [];
      for (var y = 0; y < ROWS; y++) grid.push(new Array(COLS).fill(null));
    }
    function finish(name) { layers[name] = grid; }
    function dot(x, y, c) {
      if (x >= 0 && y >= 0 && x < COLS && y < ROWS) grid[y][x] = c;
    }
    function draw(test, color, outline) {
      if (outline === undefined) outline = true;
      var cells = [];
      var inShape = {};
      var x, y, i;
      for (y = 0; y < ROWS; y++) {
        for (x = 0; x < COLS; x++) {
          if (test(x, y)) { cells.push([x, y]); inShape[y * COLS + x] = true; }
        }
      }
      if (outline) {
        var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (i = 0; i < cells.length; i++) {
          for (var d = 0; d < 4; d++) {
            var nx = cells[i][0] + dirs[d][0];
            var ny = cells[i][1] + dirs[d][1];
            if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS && !inShape[ny * COLS + nx]) grid[ny][nx] = RC.outline;
          }
        }
      }
      for (i = 0; i < cells.length; i++) {
        grid[cells[i][1]][cells[i][0]] = typeof color === 'function' ? color(cells[i][0], cells[i][1]) : color;
      }
    }
    function shellShade(x0, y0, x1, y1) {
      return function (x, y) {
        if (y <= y0 + 1 || x <= x0 + 1) return RC.shellHi;
        if (y >= y1 - 1 || x >= x1 - 1) return RC.shellShade;
        return (x + y) % 9 === 0 ? RC.shellMid : RC.shell;
      };
    }

    // Thruster
    start();
    draw(box(15, 41, 24, 42), function (x) { return x <= 16 ? RC.metalHi : x >= 23 ? RC.metalDark : RC.metal; });
    draw(box(17, 43, 22, 43), RC.metalDark);
    finish('thruster');

    // Body: torso, ITC chest screen, shoulders, neck, wires
    start();
    draw(function (x, y) {
      return box(10, 29, 29, 40)(x, y) && !((x === 10 || x === 29) && (y === 29 || y === 40));
    }, shellShade(10, 29, 29, 40));
    draw(box(13, 31, 26, 37), function (x, y) { return y % 2 ? RC.scan : RC.screen; }, false);
    ['I', 'T', 'C'].forEach(function (ch, i) {
      GLYPHS[ch].forEach(function (row, gy) {
        row.split('').forEach(function (p, gx) {
          if (p === '#') dot(14 + i * 4 + gx, 32 + gy, a.lit ? RC.itcLit : RC.itc);
        });
      });
    });
    for (var bx = 14; bx <= 25; bx += 2) dot(bx, 39, RC.shellShade);
    draw(ellipse(9.5, 31, 2.8, 2.6), RC.shellMid);
    draw(ellipse(30.5, 31, 2.8, 2.6), RC.shellMid);
    dot(9, 31, RC.metalHi);
    dot(30, 31, RC.metalHi);
    draw(box(16, 27, 23, 28), function (x, y) { return y === 27 ? RC.metalHi : RC.metalDark; });
    [[11, 27], [10, 28], [9, 29]].forEach(function (p) { dot(p[0], p[1], RC.magenta); });
    [[28, 27], [29, 28], [30, 29]].forEach(function (p) { dot(p[0], p[1], RC.cyan); });
    finish('body');

    // Right claw arm (hangs down)
    start();
    draw(box(31, 33, 33, 37), function (x) { return x === 33 ? RC.metalDark : RC.metal; });
    draw(anyOf(box(30, 38, 34, 38), box(30, 39, 30, 40), box(34, 39, 34, 40)), RC.metalDark);
    finish('armR');

    // Head: ears, CRT, screen, eyes, grin
    start();
    draw(ellipse(4.5, 17.5, 2.2, 3.2), function (x) { return x <= 3 ? RC.metalHi : RC.metal; });
    draw(box(33, 16, 34, 20), RC.metal);
    draw(anyOf(box(35, 14, 35, 15), box(36, 12, 36, 13)), RC.magenta);
    draw(function (x, y) {
      return box(7, 10, 32, 26)(x, y) && !((x <= 8 || x >= 31) && (y === 10 || y === 26));
    }, shellShade(7, 10, 32, 26));
    [[9, 12], [30, 12], [9, 24], [30, 24]].forEach(function (p) { dot(p[0], p[1], RC.metalHi); });
    draw(box(10, 13, 29, 23), function (x, y) { return y % 2 ? RC.scan : RC.screen; }, false);
    if (a.eyesOn) {
      var lx = 15 + a.look;
      var rx = 25 + a.look;
      var x;
      if (a.blink) {
        for (x = lx - 3; x <= lx + 2; x++) dot(x, 18, RC.cyan);
        for (x = rx - 2; x <= rx + 1; x++) dot(x, 17, RC.magenta);
      } else {
        var outer = ellipse(lx, 17.5, 3.4, 3.4);
        var inner = ellipse(lx, 17.5, 1.8, 1.8);
        draw(function (px, py) { return outer(px, py) && !inner(px, py); }, RC.cyan, false);
        dot(lx - 1, 16, RC.white);
        dot(lx, 17, RC.white);
        draw(ellipse(rx, 17, 2.1, 2.1), RC.magenta, false);
        dot(rx, 16, RC.white);
      }
      var wide = a.armAngle >= 132;
      var m0 = wide ? 16 : 18;
      var m1 = wide ? 27 : 26;
      for (x = m0; x <= m1; x++) dot(x, 21 + ((x + a.chatter) % 2), RC.magenta);
      if (wide) { dot(11, 14, RC.white); dot(12, 14, RC.white); }
    }
    finish('head');

    // Antenna: lightning-bolt wire and the ITC lightbulb
    start();
    [[20, 9], [19, 8], [20, 7]].forEach(function (p) { dot(p[0], p[1], RC.metalHi); });
    draw(box(19, 5, 20, 6), function (x, y) { return y === 5 ? RC.metal : RC.metalDark; });
    draw(ellipse(20, 2.6, 2.4, 2.4), function (x, y) {
      return x <= 18 && y <= 2 ? RC.white : a.lit ? RC.bulbLit : RC.bulb;
    });
    finish('antenna');

    // Left claw arm, drawn along its current angle
    start();
    var end = armEnd(a.armAngle);
    draw(segment(SHOULDER[0], SHOULDER[1], end[0], end[1], 1.45), RC.metal);
    draw(ellipse(end[0], end[1], 1.9, 1.9), RC.metalDark);
    dot(Math.floor(end[0]), Math.floor(end[1]), RC.metalHi);
    finish('armL');

    return layers;
  }

  function rects(grid) {
    var out = '';
    for (var y = 0; y < ROWS; y++) {
      var row = grid[y];
      var x = 0;
      while (x < COLS) {
        var c = row[x];
        if (!c) { x++; continue; }
        var end = x;
        while (end + 1 < COLS && row[end + 1] === c) end++;
        out += '<rect x="' + x + '" y="' + y + '" width="' + (end - x + 1.02) + '" height="1.02" fill="' + c + '"/>';
        x = end + 1;
      }
    }
    return out;
  }

  var markupCache = {};

  function markup(a, key) {
    if (markupCache[key]) return markupCache[key];
    var layers = buildLayers(a);
    var end = armEnd(a.armAngle);
    var s = '';
    if (a.eyesOn) {
      s += '<circle cx="' + (15 + a.look) + '" cy="17.5" r="5" fill="#67e8f9" opacity="0.18" style="filter:blur(1.5px)"/>';
      s += '<circle cx="' + (25 + a.look) + '" cy="17" r="3.5" fill="#f0abfc" opacity="0.18" style="filter:blur(1.5px)"/>';
    }
    if (a.lit) {
      s += '<circle cx="20" cy="2.6" r="6" fill="#fde68a" opacity="0.45" style="filter:blur(2px)"/>';
      s += '<circle cx="20" cy="34" r="7" fill="#c4b5fd" opacity="0.35" style="filter:blur(2px)"/>';
      if (a.armAngle >= 132) {
        s += '<circle cx="' + end[0] + '" cy="' + end[1] + '" r="5" fill="#ddd6fe" class="rb-charge" style="filter:blur(1.6px);transform-box:fill-box;transform-origin:center"/>';
      }
    }
    s += '<g class="rb-thruster">' + rects(layers.thruster) + '</g>';
    s += '<g class="rb-flame-a"><rect x="17" y="44" width="6" height="1" fill="#8b5cf6"/><rect x="18" y="45" width="4" height="1" fill="#f0abfc"/><rect x="19" y="46" width="2" height="1" fill="#fff"/><rect x="19" y="44" width="2" height="1" fill="#fff"/></g>';
    s += '<g class="rb-flame-b"><rect x="17" y="44" width="6" height="1" fill="#a78bfa"/><rect x="18" y="45" width="4" height="2" fill="#8b5cf6"/><rect x="19" y="45" width="2" height="1" fill="#f0abfc"/><rect x="19" y="47" width="2" height="1" fill="#c4b5fd"/><rect x="19" y="44" width="2" height="1" fill="#fff"/></g>';
    s += '<g class="rb-body">' + rects(layers.body) + '</g>';
    s += '<g class="rb-arm-r">' + rects(layers.armR) + '</g>';
    s += '<g class="rb-head">' + rects(layers.head) + '<g class="rb-antenna">' + rects(layers.antenna) + '</g></g>';
    s += '<g' + (a.armAngle < 20 ? ' class="rb-arm-l"' : '') + '>' + rects(layers.armL) + '</g>';
    markupCache[key] = s;
    return s;
  }

  // ── Robot controller ──────────────────────────────────────────────────────
  function Robot(svg) {
    this.svg = svg;
    this.s = { armStep: 0, eyesOn: false, blink: false, look: 0, chatter: 0, lit: false };
    this.timeouts = [];
    this.intervals = [];
    this.armTimer = null;
    this.waving = false;
    this.key = '';
    svg.setAttribute('viewBox', '0 0 ' + COLS + ' ' + ROWS);
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.overflow = 'visible';
    this.render();
  }

  Robot.prototype.render = function () {
    var s = this.s;
    var a = {
      armAngle: ARM_ANGLES[s.armStep],
      eyesOn: s.eyesOn,
      blink: s.blink,
      look: s.lit ? 0 : s.look,
      chatter: s.lit ? s.chatter : 0,
      lit: s.lit
    };
    var key = JSON.stringify(a);
    if (key === this.key) return;
    this.key = key;
    this.svg.innerHTML = markup(a, key);
  };

  Robot.prototype.set = function (patch) {
    var changed = false;
    for (var k in patch) {
      if (this.s[k] !== patch[k]) { this.s[k] = patch[k]; changed = true; }
    }
    if (changed) this.render();
  };

  Robot.prototype.later = function (fn, ms) {
    this.timeouts.push(setTimeout(fn, ms));
  };

  // The screen flickers on as the robot boots up.
  Robot.prototype.boot = function () {
    var self = this;
    [[350, true], [430, false], [520, true], [570, false], [640, true]].forEach(function (step) {
      self.later(function () { self.set({ eyesOn: step[1] }); }, step[0]);
    });
  };

  // Blinks every couple of seconds, glances left and right, grin chatters while lit.
  Robot.prototype.idle = function () {
    var self = this;
    var alive = true;
    this.stopBlink = function () { alive = false; };
    (function blinkLoop() {
      self.later(function () {
        if (!alive) return;
        self.set({ blink: true });
        self.later(function () {
          if (!alive) return;
          self.set({ blink: false });
          blinkLoop();
        }, 130);
      }, 1500 + Math.random() * 1200);
    })();

    var seq = [0, -1, -1, 0, 1, 1, 0, 0];
    var i = 0;
    this.intervals.push(setInterval(function () {
      i = (i + 1) % seq.length;
      if (!self.s.lit) self.set({ look: seq[i] });
    }, 420));
    this.intervals.push(setInterval(function () {
      if (self.s.lit) self.set({ chatter: 1 - self.s.chatter });
    }, 110));
  };

  // Steps the arm through the in-between angles toward a pose.
  Robot.prototype.armTo = function (goal) {
    var self = this;
    clearInterval(this.armTimer);
    this.armTimer = setInterval(function () {
      var cur = self.s.armStep;
      if (cur === goal) { clearInterval(self.armTimer); return; }
      self.set({ armStep: cur + (goal > cur ? 1 : -1) });
    }, 75);
  };

  // Plays a list of arm steps, one every `ms` milliseconds.
  Robot.prototype.playArm = function (seq, ms, done) {
    var self = this;
    var i = 0;
    clearInterval(this.armTimer);
    this.armTimer = setInterval(function () {
      self.set({ armStep: seq[i] });
      i += 1;
      if (i >= seq.length) {
        clearInterval(self.armTimer);
        if (done) done();
      }
    }, ms);
  };

  // Lifts the arm and waves it a few times, then lowers it again.
  Robot.prototype.wave = function (done) {
    var self = this;
    if (this.waving) return;
    this.waving = true;
    this.set({ eyesOn: true });
    this.playArm([1, 2, 3, 4, 3, 4, 3, 4, 3, 4, 3, 2, 1, 0], 120, function () {
      self.waving = false;
      if (done) done();
    });
  };

  Robot.prototype.destroy = function () {
    this.timeouts.forEach(clearTimeout);
    this.intervals.forEach(clearInterval);
    clearInterval(this.armTimer);
    if (this.stopBlink) this.stopBlink();
  };

  // ── Starfield for the intro burst ─────────────────────────────────────────
  function Starfield(canvas) {
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0;
    var h = 0;
    var stars = [];
    var raf = 0;
    var stopped = false;

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = Math.min(Math.round((w * h) / 2600), 420);
      stars = [];
      for (var i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: Math.random() < 0.08 ? 1.2 + Math.random() * 1.4 : 0.3 + Math.random() * 0.9,
          hue: Math.random() < 0.7 ? 270 : Math.random() < 0.5 ? 200 : 320,
          phase: Math.random() * Math.PI * 2,
          speed: 0.6 + Math.random() * 1.8,
          drift: 0.02 + Math.random() * 0.08
        });
      }
    }

    function frame(t) {
      if (stopped) return;
      ctx.clearRect(0, 0, w, h);
      var cx = w / 2;
      var cy = h / 2;
      var time = t / 1000;
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        s.x += (s.x - cx) * s.drift * 0.016;
        s.y += (s.y - cy) * s.drift * 0.016;
        if (s.x < -10 || s.x > w + 10 || s.y < -10 || s.y > h + 10) {
          s.x = cx + (Math.random() - 0.5) * 80;
          s.y = cy + (Math.random() - 0.5) * 80;
        }
        var tw = 0.45 + 0.55 * Math.pow(Math.sin(time * s.speed + s.phase), 2);
        ctx.globalAlpha = tw;
        ctx.fillStyle = 'hsl(' + s.hue + ' 90% ' + (s.r > 1.2 ? 92 : 82) + '%)';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        if (s.r > 1.2) {
          ctx.globalAlpha = tw * 0.1;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }

    resize();
    raf = requestAnimationFrame(frame);
    window.addEventListener('resize', resize);
    this.stop = function () {
      stopped = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }

  // ── Intro overlay ─────────────────────────────────────────────────────────
  //  appear → raise → charge → burst → fade, then the overlay removes itself.
  //  Tap, click or any key skips straight to the fade.
  function runIntro(logoUrl) {
    var root = document.createElement('div');
    root.className = 'itc-intro';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-label', 'Loading the Institute Technical Council website');
    root.dataset.stage = 'appear';
    root.innerHTML =
      '<div class="itc-intro-void">' +
        '<div class="itc-intro-glow"></div>' +
        '<div class="itc-intro-nebula"></div>' +
        '<canvas class="itc-intro-stars" aria-hidden="true"></canvas>' +
        '<div class="itc-intro-ring"></div><div class="itc-intro-ring itc-intro-ring-2"></div>' +
        (logoUrl ? '<img class="itc-intro-logo" src="' + logoUrl + '" alt="">' : '') +
      '</div>' +
      '<div class="itc-intro-char"><div class="itc-intro-pop"><div class="itc-intro-float">' +
        '<svg class="itc-intro-robot" aria-hidden="true"></svg>' +
      '</div></div></div>' +
      '<div class="itc-intro-flash"></div>' +
      '<p class="itc-intro-skip">Tap to skip</p>';
    document.body.appendChild(root);

    var robot = new Robot(root.querySelector('.itc-intro-robot'));
    robot.boot();
    robot.idle();

    var stars = null;
    var timers = [];
    var finished = false;

    function stage(name) { root.dataset.stage = name; }
    function at(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function clearAll() { timers.forEach(clearTimeout); timers = []; }

    function finish() {
      if (finished) return;
      finished = true;
      clearAll();
      robot.destroy();
      if (stars) stars.stop();
      document.removeEventListener('keydown', skip);
      root.remove();
    }

    function skip() {
      if (root.dataset.stage === 'fade' || finished) return;
      clearAll();
      stage('fade');
      at(600, finish);
    }

    root.addEventListener('click', skip);
    root.addEventListener('touchstart', skip, { passive: true });
    document.addEventListener('keydown', skip);

    at(1700, function () { stage('raise'); robot.armTo(2); });
    at(2400, function () { stage('charge'); robot.set({ lit: true }); robot.armTo(4); });
    at(4000, function () {
      stage('burst');
      stars = new Starfield(root.querySelector('.itc-intro-stars'));
    });
    at(6600, function () { stage('fade'); });
    at(7500, finish);
  }

  // ── Hero mascot: floats, blinks, waves hi when tapped ─────────────────────
  function mountMascot(svg, reduced) {
    var robot = new Robot(svg);
    var btn = svg.closest('.robot-btn');
    if (reduced) {
      robot.set({ eyesOn: true });
    } else {
      robot.boot();
      robot.idle();
    }
    if (btn) {
      var hideTimer = null;
      btn.addEventListener('click', function () {
        btn.classList.add('is-waving');
        clearTimeout(hideTimer);
        robot.wave(function () {
          hideTimer = setTimeout(function () { btn.classList.remove('is-waving'); }, 500);
        });
      });
    }
    return robot;
  }

  // ── Start-up ──────────────────────────────────────────────────────────────
  var script = document.currentScript;
  var logoUrl = script && script.dataset ? script.dataset.logo : '';

  function init() {
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var svgs = document.querySelectorAll('svg[data-robot]');
    for (var i = 0; i < svgs.length; i++) mountMascot(svgs[i], reduced);

    if (reduced) return;
    var seen = false;
    try { seen = sessionStorage.getItem('itc-intro-seen') === '1'; } catch (e) { /* storage blocked */ }
    if (seen) return;
    try { sessionStorage.setItem('itc-intro-seen', '1'); } catch (e) { /* storage blocked */ }
    runIntro(logoUrl);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
