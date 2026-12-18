/*
 * Card reveal: cards marked data-reveal fade and rise into place one after
 * another as they scroll into view. Once a card has settled, data-reveal is
 * removed so its normal hover and press styles take over.
 *
 * The starting state is only applied when the page added the "motion-ok" class
 * (motion allowed), so without this script or with reduced motion nothing is hidden.
 */
(function () {
  'use strict';

  window.__motionReady = true;

  var cards = [].slice.call(document.querySelectorAll('[data-reveal]'));
  if (!cards.length) return;

  function settle(el) {
    setTimeout(function () {
      el.removeAttribute('data-reveal');
      el.classList.remove('is-in');
      el.style.removeProperty('--d');
    }, 1300);
  }

  function show(el, delay) {
    el.style.setProperty('--d', delay + 'ms');
    el.classList.add('is-in');
    settle(el);
  }

  if (!('IntersectionObserver' in window)) {
    cards.forEach(function (el) { show(el, 0); });
    return;
  }

  // On iOS, :active only fires when something listens for touches.
  document.addEventListener('touchstart', function () {}, { passive: true });

  var io = new IntersectionObserver(function (entries) {
    // Cards that arrive together cascade in DOM order.
    var batch = entries.filter(function (e) { return e.isIntersecting; });
    batch.sort(function (a, b) {
      return (a.target.compareDocumentPosition(b.target) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1;
    });
    batch.forEach(function (entry, i) {
      io.unobserve(entry.target);
      show(entry.target, Math.min(i, 7) * 80);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

  cards.forEach(function (el) { io.observe(el); });
})();
