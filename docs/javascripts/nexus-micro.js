/* nexus-micro.js: opt-in microinteractions for the Nexus sites. Source of truth: nexus-brand/dist. Sites carry a copy.
   No dependencies and no inline script (the sites' CSP only allows script-src 'self').
   Attributes:
     data-nx-reveal            fade/slide in when scrolled into view (siblings stagger)
     data-nx-magnetic          button leans toward the cursor (mouse only)
     data-nx-feedback          click draws a check (circle, then tick) in the button for 1.6 s
     data-nx-progress="ms"     click turns the bottom edge into a progress bar for ms (default 1800)
     data-nx-odometer          digits roll to the value; re-rolls when the site changes the text
     data-nx-decode            short text resolves from scrambled letters (once)
     data-nx-wipe              theme toggle: the new theme grows from the toggle as a circle
   API: NxMicro.collapse(el, done) closes a row and its gap before calling done().
   Movement is skipped under prefers-reduced-motion (the final state is shown at once). */
(function () {
  'use strict';
  if (window.NxMicro) return;

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  function motionOk() { return !reduce.matches; }
  root.classList.add('nx-js');

  /* ---- reveal ---- */
  var revealIO = 'IntersectionObserver' in window
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('nx-in'); revealIO.unobserve(e.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })
    : null;

  function initReveal(el) {
    if (el._nxR) return; el._nxR = true;
    var sibs = el.parentElement
      ? Array.prototype.filter.call(el.parentElement.children, function (c) { return c.hasAttribute('data-nx-reveal'); })
      : [el];
    el.style.setProperty('--nx-i', Math.min(sibs.indexOf(el), 6));
    if (!revealIO || !motionOk()) { el.classList.add('nx-in'); return; }
    var top = el.getBoundingClientRect().top;
    if (top < window.innerHeight * 0.92) { el.classList.add('nx-in'); return; }
    revealIO.observe(el);
  }

  /* ---- magnetic ---- */
  function initMagnetic(el) {
    if (el._nxM) return; el._nxM = true;
    el.addEventListener('pointermove', function (e) {
      if (!motionOk() || !fine.matches || e.pointerType !== 'mouse') return;
      var r = el.getBoundingClientRect();
      var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
      var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      el.style.setProperty('--nx-mx', (dx * 8).toFixed(1) + 'px');
      el.style.setProperty('--nx-my', (dy * 6).toFixed(1) + 'px');
    });
    el.addEventListener('pointerleave', function () {
      el.style.removeProperty('--nx-mx');
      el.style.removeProperty('--nx-my');
    });
  }

  /* ---- check feedback and progress (delegated) ---- */
  var CHECK = '<svg class="nx-check" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    '<circle cx="12" cy="12" r="9"></circle><path d="M7.5 12.5l3 3 6-6.5"></path></svg>';

  function feedback(btn) {
    var old = btn.querySelector(':scope > .nx-check');
    if (old) old.remove();
    clearTimeout(btn._nxFT);
    btn.insertAdjacentHTML('afterbegin', CHECK);
    btn._nxFT = setTimeout(function () {
      var c = btn.querySelector(':scope > .nx-check');
      if (c) c.remove();
    }, 1600);
  }

  function progress(btn) {
    if (btn.classList.contains('nx-busy')) return;
    var ms = parseInt(btn.getAttribute('data-nx-progress'), 10) || 1800;
    btn.style.setProperty('--nx-progress-ms', ms + 'ms');
    btn.classList.add('nx-busy');
    btn.setAttribute('aria-busy', 'true');
    setTimeout(function () {
      btn.classList.remove('nx-busy');
      btn.removeAttribute('aria-busy');
    }, ms + 150);
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-nx-feedback],[data-nx-progress]') : null;
    if (!t) return;
    if (t.hasAttribute('data-nx-feedback')) feedback(t);
    if (t.hasAttribute('data-nx-progress') && motionOk()) progress(t);
  });

  /* ---- theme wipe (capture phase: runs before the site's own toggle handler) ---- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-nx-wipe]') : null;
    if (!t || t._nxBypass) return;
    if (!document.startViewTransition || !motionOk()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    var rect = t.getBoundingClientRect();
    var x = rect.left + rect.width / 2;
    var y = rect.top + rect.height / 2;
    var radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    var vt = document.startViewTransition(function () {
      t._nxBypass = true;
      t.click();
      t._nxBypass = false;
    });
    vt.ready.then(function () {
      root.animate(
        { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(function (err) { console.error('[NxMicro.wipe] transition failed:', err); });
  }, true);

  /* ---- odometer ---- */
  var odoIO = 'IntersectionObserver' in window
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            odoIO.unobserve(e.target);
            requestAnimationFrame(function () { requestAnimationFrame(function () { e.target.classList.add('nx-go'); }); });
          }
        });
      }, { threshold: 0.2 })
    : null;

  function buildOdometer(el) {
    var text = el.textContent.trim();
    if (!text || !/\d/.test(text) || !motionOk()) return;
    var wrap = document.createElement('span');
    wrap.className = 'nx-odo';
    wrap.setAttribute('role', 'text');
    wrap.setAttribute('aria-label', text);
    var pos = 0;
    text.split('').forEach(function (ch) {
      if (/\d/.test(ch)) {
        var col = document.createElement('span');
        col.className = 'nx-odo-c';
        col.setAttribute('aria-hidden', 'true');
        var strip = document.createElement('span');
        strip.className = 'nx-odo-s';
        strip.style.setProperty('--nx-d', ch);
        strip.style.setProperty('--nx-p', pos++);
        for (var d = 0; d < 10; d++) {
          var cell = document.createElement('span');
          cell.textContent = d;
          strip.appendChild(cell);
        }
        col.appendChild(strip);
        wrap.appendChild(col);
      } else {
        var sep = document.createElement('span');
        sep.className = 'nx-odo-t';
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = ch;
        wrap.appendChild(sep);
      }
    });
    el.textContent = '';
    el.appendChild(wrap);
    // A live counter that polls the same value again must not roll from zero every time.
    var same = el._nxOdoLast === text;
    el._nxOdoLast = text;
    if (same) wrap.classList.add('nx-still', 'nx-go');
    else if (odoIO) odoIO.observe(wrap);
    else wrap.classList.add('nx-go');
  }

  function initOdometer(el) {
    if (el._nxO) return; el._nxO = true;
    buildOdometer(el);
    // The site may rewrite the text later (live counters): when our markup disappears, build it again.
    new MutationObserver(function () {
      if (!el.querySelector(':scope > .nx-odo')) buildOdometer(el);
    }).observe(el, { childList: true, characterData: true, subtree: false });
  }

  /* ---- decode ---- */
  var GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  function initDecode(el) {
    if (el._nxD) return; el._nxD = true;
    if (!motionOk() || el.children.length) return;
    var text = el.textContent;
    var n = text.length;
    if (!n || n > 40) return;
    el.setAttribute('aria-label', text);
    el.style.minWidth = el.getBoundingClientRect().width + 'px';
    var start = performance.now();
    var dur = Math.min(900, 300 + n * 45);
    (function tick(now) {
      var p = Math.min(1, (now - start) / dur);
      var fixed = Math.floor(p * n);
      var out = '';
      for (var i = 0; i < n; i++) {
        var ch = text.charAt(i);
        out += (i < fixed || /\s/.test(ch)) ? ch : GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length));
      }
      el.textContent = p < 1 ? out : text;
      if (p < 1) requestAnimationFrame(tick); else el.style.minWidth = '';
    })(start);
  }

  /* ---- collapse (row removal closes the gap) ---- */
  function collapse(el, done) {
    var finished = false;
    function end() { if (finished) return; finished = true; if (done) done(); }
    if (!motionOk()) { end(); return; }
    el.style.height = el.offsetHeight + 'px';
    el.style.overflow = 'hidden';
    el.style.transition = 'height .3s cubic-bezier(.22,1,.36,1), opacity .2s, margin .3s, padding .3s, border-width .3s';
    requestAnimationFrame(function () {
      el.style.height = '0';
      el.style.opacity = '0';
      el.style.marginTop = el.style.marginBottom = '0';
      el.style.paddingTop = el.style.paddingBottom = '0';
      el.style.borderTopWidth = el.style.borderBottomWidth = '0';
    });
    el.addEventListener('transitionend', function onEnd(e) {
      if (e.propertyName === 'height') { el.removeEventListener('transitionend', onEnd); end(); }
    });
    setTimeout(end, 500);
  }

  /* ---- bootstrap and observer for nodes added later (client rendering, instant navigation) ---- */
  var SEL = '[data-nx-reveal],[data-nx-magnetic],[data-nx-odometer],[data-nx-decode]';
  function bind(el) {
    if (el.hasAttribute('data-nx-reveal')) initReveal(el);
    if (el.hasAttribute('data-nx-magnetic')) initMagnetic(el);
    if (el.hasAttribute('data-nx-odometer')) initOdometer(el);
    if (el.hasAttribute('data-nx-decode')) initDecode(el);
  }
  function scan(node) {
    if (!node || node.nodeType !== 1) return;
    if (node.matches(SEL)) bind(node);
    Array.prototype.forEach.call(node.querySelectorAll(SEL), bind);
  }
  var queued = false;
  var pending = [];
  new MutationObserver(function (muts) {
    muts.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { pending.push(n); }); });
    if (queued || !pending.length) return;
    queued = true;
    requestAnimationFrame(function () {
      var batch = pending; pending = []; queued = false;
      batch.forEach(scan);
    });
  }).observe(root, { childList: true, subtree: true });

  function start() { scan(document.body); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.NxMicro = { collapse: collapse, scan: scan };
})();
