/* Wiki glue for nexus-micro.js: marks Material's light/dark toggle so the new theme grows from the button. */
(function () {
  'use strict';
  function mark() {
    document.querySelectorAll('[data-md-component="palette"] label').forEach(function (label) {
      label.setAttribute('data-nx-wipe', '');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mark); else mark();
})();
