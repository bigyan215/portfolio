/* Small helpers shared by the work desk, the newer lab experiments and the homes picture. */
(function () {
'use strict';
var K = window.KIT = {
  $: function (id) { return document.getElementById(id); },
  t: function (en, ne) { return document.documentElement.lang === 'ne' ? ne : en; },
  f: function (v, d) { return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); },
  nice: function (x) { var p = Math.pow(10, Math.floor(Math.log10(x))), k = x / p; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 5 ? 5 : 10) * p; },
  calm: matchMedia('(prefers-reduced-motion: reduce)'),
  num: function (id, lo, hi) { var b = K.$(id), v = b.valueAsNumber; if (isFinite(v) && v >= lo && v <= hi) { b.removeAttribute('aria-invalid'); return v; } b.setAttribute('aria-invalid', 'true'); throw new Error(K.t('Enter a number from ' + lo + ' to ' + hi + ' in the box with the red edge.', 'रातो किनारा भएको कोठामा ' + lo + ' देखि ' + hi + ' सम्मको सङ्ख्या लेख्नुहोस्।')); },
  show: function (box, what, ans, rows, warn) {
    box.textContent = ''; var add = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; box.append(e); return e; };
    add('p', 'what', what); add('p', 'ans', ans); var ul = document.createElement('ul'); rows.forEach(function (r) { var li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = r[0]; b.textContent = r[1]; li.append(a, b); ul.append(li); }); box.append(ul); if (warn) add('p', 'warn', warn);
  },
  fail: function (box, text) { box.textContent = ''; var p = document.createElement('p'); p.className = 'warn'; p.textContent = text; box.append(p); },
  on: function (ids, fn) { ids.forEach(function (id) { K.$(id).addEventListener('input', fn); }); },
  save: function (name, text, type) { var a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: type })); a.href = u; a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); },
  // draws only while the picture is on the screen
  loop: function (el, fn) { var id = 0, seen = false, step = function (now) { fn(now); id = seen ? requestAnimationFrame(step) : 0; }; if (K.calm.matches) return; new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; if (seen && !id) id = requestAnimationFrame(step); }).observe(el); }
};
document.addEventListener('submit', function (e) { if (e.target.matches('.lab form,.desk form,.homes form')) e.preventDefault(); });
})();
