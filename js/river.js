/* Hanumante River research page: the sketch map and the EC chart share one set of readings. null = left out, because it does not fit the TDS of the same sample. */
(function () {
'use strict';
var svg = document.getElementById('ec'), NS = 'http://www.w3.org/2000/svg'; if (!svg) return;
var S = [['Muhan Pokhari', 'मुहान पोखरी'], ['Jitpur', 'जितपुर'], ['Bramhayani', 'ब्रह्मायणी'], ['Lyosinkhel', 'ल्योसिंखेल'], ['Nikosera', 'निकोसेरा'], ['Radhe Radhe', 'राधे राधे'], ['Sundarbasti', 'सुन्दरबस्ती'], ['Lokhanthali', 'लोकन्थली'], ['Jadibuti', 'जडीबुटी']];
var R = [
  { n: ['Post-monsoon', 'मनसुनपछि'], c: '#1fb5a6', v: [102, 293, 333, 812, 1007, 856, 823, 773, 1041] },
  { n: ['Pre-monsoon', 'मनसुनअघि'], c: '#f2703a', v: [86, 297, 428, 866, 868, null, 984, 1015, 1314] },
  { n: ['Monsoon', 'मनसुन'], c: '#8d8ff0', v: [150, 373, 395, 1425, null, 1177, 1161, 1300, 1523] }
];
var on = 0, at = null, g, tip = document.getElementById('ecTip'), key = document.getElementById('ecKey'), table = document.getElementById('ecTable'), btns = [].slice.call(document.querySelectorAll('#rounds button'));
function tr(p) { return p[document.documentElement.lang === 'ne' ? 1 : 0]; }
function el(t, a, x) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (x != null) e.textContent = x; svg.appendChild(e); return e; }
function ink(v) { var k = Math.min(1, v / 1500), a = [38, 88, 94], b = [214, 255, 249]; return 'rgb(' + a.map(function (x, i) { return Math.round(x + (b[i] - x) * k); }) + ')'; }   // one hue, dark to light
function map() {
  [].forEach.call(document.querySelectorAll('#rmap .st'), function (s) {
    var v = R[on].v[s.dataset.i], c = s.querySelector('circle'); c.style.fill = v === null ? 'none' : ink(v); c.classList.toggle('none', v === null);
    var t = s.querySelector('.val') || s.querySelector('text').appendChild(document.createElementNS(NS, 'tspan')); t.setAttribute('class', 'val'); t.setAttribute('dx', 8); t.textContent = v === null ? '–' : v;
  });
}
function chart() {
  var W = svg.clientWidth, H = svg.clientHeight; if (!W) return; svg.textContent = ''; svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  var L = 50, E = W - 52, T = 30, B = H - 34, X = function (i) { return L + 8 + i / 8 * (E - L - 8); }, Y = function (v) { return B - v / 1600 * (B - T); }; g = { X: X, Y: Y, T: T, B: B, L: L, E: E };
  for (var q = 0; q <= 1600; q += 400) { el('line', { x1: L, x2: E, y1: Y(q), y2: Y(q), 'class': 'gl' }); el('text', { x: L - 8, y: Y(q) + 5, 'text-anchor': 'end' }, q); }
  el('text', { x: 0, y: 14 }, 'EC, µS/cm'); S.forEach(function (s, i) { el('text', { x: X(i), y: B + 24, 'text-anchor': 'middle' }, 'S' + (i + 1)); });
  [0, 1, 2].filter(function (r) { return r !== on; }).concat(on).forEach(function (r) {
    var d = '', gap = true, me = r === on;
    R[r].v.forEach(function (v, i) { if (v === null) { gap = true; return; } d += (gap ? 'M' : 'L') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); gap = false; });
    el('path', { d: d, 'class': 'sr', stroke: R[r].c, 'stroke-width': me ? 4 : 2, opacity: me ? 1 : .6 });
    R[r].v.forEach(function (v, i) { if (v !== null) el('circle', { cx: X(i), cy: Y(v), r: me ? 5.5 : 4, fill: R[r].c, 'class': 'ring' }); });
    el('text', { x: E + 10, y: Y(R[r].v[8]) + 5, 'class': me ? 'strong' : '' }, R[r].v[8]);
  });
}
function read(i) {
  [].forEach.call(svg.querySelectorAll('.cross'), function (e) { e.remove(); }); at = i;
  if (i === null) { tip.textContent = tr(['Touch or move over the chart to read values.', 'मान हेर्न चार्टमा छुनुहोस् वा माउस सार्नुहोस्।']); return; }
  svg.insertBefore(el('line', { x1: g.X(i), x2: g.X(i), y1: g.T, y2: g.B, 'class': 'cross' }), svg.querySelector('.sr'));
  tip.textContent = 'S' + (i + 1) + ' ' + tr(S[i]) + ' → ' + R.map(function (r) { return tr(r.n) + ': ' + (r.v[i] === null ? '–' : r.v[i]); }).join(', ') + ' µS/cm';
}
function words() {
  key.textContent = ''; R.forEach(function (r) { var li = document.createElement('li'), i = document.createElement('i'), s = document.createElement('span'); i.style.background = r.c; s.textContent = tr(r.n); li.append(i, s); key.appendChild(li); });
  table.textContent = ''; var h = table.insertRow(); [tr(['Point', 'ठाउँ'])].concat(R.map(function (r) { return tr(r.n); })).forEach(function (t) { var c = document.createElement('th'); c.scope = 'col'; c.textContent = t; h.appendChild(c); });
  S.forEach(function (s, i) { var w = table.insertRow(); ['S' + (i + 1) + ' ' + tr(s)].concat(R.map(function (r) { return r.v[i] === null ? '–' : r.v[i]; })).forEach(function (t) { w.insertCell().textContent = t; }); });
  read(null);
}
function pick(r) { on = r; btns.forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.r === r)); }); map(); chart(); if (at !== null) read(at); }
btns.forEach(function (b) { b.addEventListener('click', function () { pick(+b.dataset.r); }); });
svg.addEventListener('pointermove', function (e) { if (!g) return; var x = e.clientX - svg.getBoundingClientRect().left; read(Math.max(0, Math.min(8, Math.round((x - g.X(0)) / (g.X(8) - g.X(0)) * 8)))); });
svg.addEventListener('pointerdown', function (e) { if (!g) return; var x = e.clientX - svg.getBoundingClientRect().left; read(Math.max(0, Math.min(8, Math.round((x - g.X(0)) / (g.X(8) - g.X(0)) * 8)))); });
svg.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') read(null); }); svg.addEventListener('blur', function () { read(null); });
svg.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); read(at === null ? (d > 0 ? 0 : 8) : Math.max(0, Math.min(8, at + d))); } });
document.addEventListener('langchange', words); words(); map(); new ResizeObserver(function () { chart(); if (at !== null) read(at); }).observe(svg);
})();
