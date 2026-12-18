/*
 * Live nebula background (the Spline scene from the 3D website's main page).
 *
 * Every device gets the pre-rendered still in .nebula-still. On capable phones
 * the live scene is loaded afterwards, once the page has finished loading and the
 * browser is idle, and fades in over the still. The heavy runtime is skipped on
 * data-saver, slow connections, reduced motion and low-end hardware, and it
 * pauses while the tab is hidden. If anything fails, the still stays.
 */
(function () {
  'use strict';

  var SCENE = 'https://prod.spline.design/DeRwt5-Ygauh9zYX/scene.splinecode';
  var script = document.currentScript;
  var runtimeUrl = script && script.dataset ? script.dataset.runtime : '';
  var root = document.querySelector('.nebula-bg');
  if (!root || !runtimeUrl) return;

  var nav = navigator;
  var conn = nav.connection || {};
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var slow = conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
  var cores = nav.hardwareConcurrency || 4;
  var memory = nav.deviceMemory; // Chromium only; undefined elsewhere
  var capable = !reduced && !slow && cores >= 6 && (memory === undefined || memory >= 4);
  if (!capable) return;

  function whenIdle(fn) {
    if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 4000 });
    else setTimeout(fn, 1500);
  }

  function startScene() {
    var runtime = window.SplineRuntime;
    if (!runtime || !runtime.Application) return;
    var canvas = document.createElement('canvas');
    canvas.className = 'nebula-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    // Cap the render resolution at about 1.5x so 2x and 3x phones don't draw
    // that many extra pixels: the canvas is laid out smaller and scaled up by CSS.
    var dpr = window.devicePixelRatio || 1;
    var shrink = dpr > 1.5 ? 1.5 / dpr : 1;
    if (shrink < 1) {
      canvas.style.width = (100 * shrink) + '%';
      canvas.style.height = (100 * shrink) + '%';
      canvas.style.transformOrigin = '0 0';
      canvas.style.transform = 'scale(' + (1 / shrink) + ')';
    }
    root.appendChild(canvas);

    var app;
    try {
      app = new runtime.Application(canvas);
    } catch (e) {
      canvas.remove();
      return;
    }

    app.load(SCENE).then(function () {
      root.classList.add('is-live');

      document.addEventListener('visibilitychange', function () {
        try {
          if (document.hidden) app.stop();
          else app.play();
        } catch (e) { /* ignore */ }
      });
    }).catch(function () {
      canvas.remove();
    });
  }

  function loadRuntime() {
    var el = document.createElement('script');
    el.src = runtimeUrl;
    el.async = true;
    el.onload = startScene;
    document.head.appendChild(el);
  }

  function begin() { whenIdle(loadRuntime); }
  if (document.readyState === 'complete') begin();
  else window.addEventListener('load', begin);
})();
