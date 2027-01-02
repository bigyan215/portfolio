/* Learning lab: a storm and the river, a building in an earthquake, and the shape of an ogee weir. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); }; if (!$('stormPic')) return;
function t(en, ne) { return document.documentElement.lang === 'ne' ? ne : en; }
function f(v, d) { return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
function num(id, lo, hi) { var b = $(id), v = b.valueAsNumber, ok = isFinite(v) && v >= lo && v <= hi; if (ok) b.removeAttribute('aria-invalid'); else { b.setAttribute('aria-invalid', 'true'); throw new Error(t('Enter a number from ' + lo + ' to ' + hi + ' in the box with the red edge.', 'रातो किनारा भएको कोठामा ' + lo + ' देखि ' + hi + ' सम्मको सङ्ख्या लेख्नुहोस्।')); } return v; }
function show(box, what, ans, rows, warn) {
  box.textContent = ''; var add = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; box.append(e); return e; };
  add('p', 'what', what); add('p', 'ans', ans); var ul = document.createElement('ul'); rows.forEach(function (r) { var li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = r[0]; b.textContent = r[1]; li.append(a, b); ul.append(li); }); box.append(ul); if (warn) add('p', 'warn', warn);
}
function fail(box, e) { box.textContent = ''; var p = document.createElement('p'); p.className = 'warn'; p.textContent = e.message; box.append(p); }
function nice(x) { var p = Math.pow(10, Math.floor(Math.log10(x))), k = x / p; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 5 ? 5 : 10) * p; }

/* ---------- 1. storm: curve number losses, then the SCS triangular unit hydrograph ---------- */
function storm(P, D, A, Tc, CN) {
  var S = 25400 / CN - 254, Ia = .2 * S, lost = function (p) { return p <= Ia ? 0 : Math.pow(p - Ia, 2) / (p - Ia + S); };
  var dt = Math.min(D, Tc) / 24, n = Math.round(D / dt), Tp = dt / 2 + .6 * Tc, Tb = 2.67 * Tp, qp = .208 * A / Tp, end = D + Tb + dt, q = [], ex = [], i, k;
  for (i = 0; i < n; i++) ex.push(lost(P * (i + 1) / n) - lost(P * i / n));
  var u = function (x) { return x <= 0 || x >= Tb ? 0 : x < Tp ? qp * x / Tp : qp * (Tb - x) / (Tb - Tp); }, m = Math.ceil(end / dt), peak = 0, at = 0, vol = 0;
  for (i = 0; i <= m; i++) { var s = 0; for (k = 0; k < n; k++) if (ex[k]) s += ex[k] * u((i - k) * dt); q.push(s); vol += s * dt * 3600; if (s > peak) { peak = s; at = i * dt; } }
  return { q: q, dt: dt, peak: peak, at: at, vol: vol, run: lost(P), end: m * dt, P: P, D: D };
}
window.labStorm = storm;
var kept = null, cur = null;
function stormPaint() {
  try { cur = storm(num('rP', 1, 1000), num('rD', .25, 72), num('rA', .1, 500), num('rT', .1, 48), +$('rC').value); } catch (e) { cur = null; $('stormPic').textContent = ''; $('rKeep').disabled = true; return fail($('stormOut'), e); }
  $('rKeep').disabled = false; var c = cur, W = 640, H = 340, L = 56, R = 16, T = 70, B = 40, end = Math.max(c.end, kept ? kept.end : 0), top = nice(Math.max(c.peak, kept ? kept.peak : 0, .01) * 1.02), X = function (x) { return L + x / end * (W - L - R); }, Y = function (y) { return H - B - y / top * (H - B - T - 10); };
  var line = function (r) { return 'M' + r.q.map(function (y, i) { return X(i * r.dt).toFixed(1) + ' ' + Y(y).toFixed(1); }).join('L'); }, s = '', i;
  for (i = 0; i <= 4; i++) s += '<path class="gl" d="M' + L + ' ' + Y(top * i / 4) + 'H' + (W - R) + '"/><text class="end" x="' + (L - 8) + '" y="' + (Y(top * i / 4) + 5) + '">' + +(top * i / 4).toPrecision(3) + '</text>';
  var step = nice(end / 5); for (i = 0; i <= end + 1e-9; i += step) s += '<text class="mid" x="' + X(i) + '" y="' + (H - 16) + '">' + +i.toFixed(2) + '</text>';
  var rate = c.P / c.D, bh = Math.max(8, Math.min(52, rate * 1.1)); s += '<path class="rain" d="M' + X(0) + ' 8H' + X(c.D) + 'V' + (8 + bh) + 'H' + X(0) + 'Z"/><text x="' + Math.min(X(c.D) + 10, 380) + '" y="24">' + t('Rain', 'वर्षा') + ' ' + f(rate, 1) + ' mm/h</text>';
  if (kept) s += '<path class="old" d="' + line(kept) + '"/>';
  if (c.peak > 0) s += '<path class="wat" d="' + line(c) + 'V' + Y(0) + 'H' + X(0) + 'Z"/><path class="new" d="' + line(c) + '"/><circle class="dot1" cx="' + X(c.at) + '" cy="' + Y(c.peak) + '" r="6"/>';
  s += '<text class="end" x="' + (W - R) + '" y="' + (H - 1) + '">' + t('Hours after the rain begins', 'वर्षा सुरु भएपछिको घण्टा') + '</text><text x="4" y="' + (T - 2) + '">m³/s</text>'; $('stormPic').innerHTML = s;
  var rows = [[t('Highest flow comes after', 'सबैभन्दा बढी प्रवाह आउने समय'), c.peak ? f(c.at, 1) + ' h' : '–'], [t('Rain that runs off', 'बगेर जाने वर्षा'), f(c.run, 1) + ' mm ' + t('of ', '/ ') + f(c.P, 0) + ' mm'], [t('Water in the flood', 'बाढीको पानी'), f(c.vol, 0) + ' m³']]; if (kept) rows.push([t('Kept curve (dashed)', 'राखिएको रेखा (टुटेको)'), f(kept.peak, 1) + ' m³/s']);
  show($('stormOut'), t('Highest flow from the storm', 'वर्षाबाट सबैभन्दा बढी प्रवाह'), f(c.peak, 1) + ' m³/s', rows, !c.peak ? t('The ground takes in all of this rain.', 'यो सबै वर्षा जमिनले सोस्छ।') : '');
}
['rP', 'rD', 'rA', 'rT', 'rC'].forEach(function (id) { $(id).addEventListener('input', stormPaint); });
$('rKeep').addEventListener('click', function () { kept = cur; stormPaint(); });

/* ---------- 2. a concrete frame building shaking ---------- */
var calm = matchMedia('(prefers-reduced-motion: reduce)'), DAMP = .05, play = 0, t0 = 0, PLATEAU = { A: .5, B: .7, C: 1, D: 2 };
function period(h) { return 1.25 * .075 * Math.pow(h, .75); }   // NBC 105:2020, 5.1.2 and 5.1.3
function sway(T, Tg) { var r = T / Tg, c = 2 * DAMP * r; return Math.sqrt((1 + c * c) / (Math.pow(1 - r * r, 2) + c * c)); }   // steady shaking of one mass
window.labShake = { period: period, sway: sway };
function house(n, hh, x0, xr) {
  var W = 640, base = 300, scale = Math.min(250 / (n * hh), 22), w = Math.max(70, Math.min(150, 9 * scale)), s = '<path class="gnd" d="M0 300H640V340H0Z"/>', i, pts = [];
  for (i = 0; i <= n; i++) { var k = i / n; pts.push([W / 2 + x0 + (xr - x0) * k, base - i * hh * scale]); }
  for (i = 0; i < n; i++) { var a = pts[i], b = pts[i + 1]; s += '<path class="wall" d="M' + (a[0] - w / 2) + ' ' + a[1] + 'L' + (b[0] - w / 2) + ' ' + b[1] + 'H' + (b[0] + w / 2) + 'L' + (a[0] + w / 2) + ' ' + a[1] + 'Z"/>'; [-.25, .0, .25].forEach(function (o) { var q = hh * scale, ww = w * .13, mx = (a[0] + b[0]) / 2 + o * w, my = (a[1] + b[1]) / 2; s += '<path class="win" d="M' + (mx - ww / 2) + ' ' + (my - q * .22) + 'h' + ww + 'v' + q * .44 + 'h-' + ww + 'Z"/>'; }); s += '<path class="slab" d="M' + (b[0] - w / 2 - 4) + ' ' + b[1] + 'h' + (w + 8) + '"/>'; }
  s += '<path class="foot1" d="M' + (W / 2 + x0 - w / 2 - 12) + ' 300h' + (w + 24) + 'v10h-' + (w + 24) + 'z"/><path class="gl2" d="M' + W / 2 + ' 20V300"/>'; return s;
}
function shakeNow() { var n = +$('qN').value, hh = num('qH', 2, 6), Tg = +$('qG').value, T = period(n * hh); return { n: n, hh: hh, Tg: Tg, T: T, k: sway(T, Tg) }; }
function still() { try { var v = shakeNow(); $('shakePic').innerHTML = house(v.n, v.hh, 0, calm.matches ? Math.min(90, 9 * v.k) : 0); } catch (e) { $('shakePic').textContent = ''; } }
function shakePaint() {
  $('qNv').textContent = $('qN').value; $('qGv').textContent = f(+$('qG').value, 2) + ' s'; var v; try { v = shakeNow(); } catch (e) { stop(); $('shakePic').textContent = ''; $('qGo').disabled = true; return fail($('shakeOut'), e); } $('qGo').disabled = false;
  var Tc = PLATEAU[$('qS').value], in1 = v.T <= Tc, near = Math.abs(v.T / v.Tg - 1) < .2;
  show($('shakeOut'), t('The building sways back and forth once in', 'भवन एकपटक यताउता हल्लिन लाग्ने समय'), f(v.T, 2) + ' s', [[t('Height', 'उचाइ'), f(v.n * v.hh, 1) + ' m'], [t('The roof moves', 'छानाको चाल'), f(v.k, 1) + t(' × the ground', ' × जमिन')], [t('Strongest part of the code curve ends at', 'संहिताको वक्रको सबैभन्दा बलियो भाग सकिने'), f(Tc, 1) + ' s']],
    (near ? t('Resonance: the ground pushes at nearly the same beat as the building. ', 'रेजोनेन्स: जमिनले भवनकै जस्तो तालमा धकेलिरहेको छ। ') : '') + (in1 ? t('On this soil the building is in the strongest part of the curve, so the code asks for the full force.', 'यो माटोमा भवन वक्रको सबैभन्दा बलियो भागमा पर्छ, त्यसैले संहिताले पूरा बल लिन भन्छ।') : t('On this soil the building is past the strongest part of the curve, so the code force is lower.', 'यो माटोमा भवन वक्रको सबैभन्दा बलियो भागभन्दा पर पर्छ, त्यसैले संहिताको बल कम हुन्छ।')));
  if (!play) still();
}
function stop() { cancelAnimationFrame(play); play = 0; $('qGo').textContent = t('Shake it', 'हल्लाउनुहोस्'); }
function frame(now) {
  if (!t0) t0 = now; var s = (now - t0) / 1000; if (s > 14) { stop(); still(); return; } var v; try { v = shakeNow(); } catch (e) { return stop(); }
  // ease in, hold, ease out. The phase lag is the one for steady shaking.
  var env = Math.min(1, s / 3, (14 - s) / 3), w = 2 * Math.PI / v.Tg, r = v.T / v.Tg, lag = Math.atan2(2 * DAMP * r * r * r, 1 - r * r + Math.pow(2 * DAMP * r, 2)), g = 9 * env;
  $('shakePic').innerHTML = house(v.n, v.hh, g * Math.sin(w * s), Math.min(95, g * v.k) * Math.sin(w * s - lag)); play = requestAnimationFrame(frame);
}
$('qGo').addEventListener('click', function () { if (play) { stop(); still(); } else if (!calm.matches) { t0 = 0; $('qGo').textContent = t('Stop', 'रोक्नुहोस्'); play = requestAnimationFrame(frame); } });
if (calm.matches) $('qGo').hidden = true;
['qN', 'qH', 'qG', 'qS'].forEach(function (id) { $(id).addEventListener('input', shakePaint); });

/* ---------- 3. ogee weir: WES shape for an upright upstream face ---------- */
function ogee(P, Hd, m) {   // x downstream, y up from the crest; m = run / rise of the downstream face
  var pts = [], i, N = 24, a = .27 * Hd; pts.push([-a, -P]);
  for (i = 0; i <= 12; i++) { var k = i / 12, X = a * k * k, y = .724 * Math.pow(X, 1.85) / Math.pow(Hd, .85) + .126 * Hd - .4315 * Math.pow(Hd, .375) * Math.pow(X, .625); pts.push([X - a, i === 12 ? 0 : -y]); }
  var xt = Hd * Math.pow(2 / (1.85 * m), 1 / .85), yt = Math.pow(xt, 1.85) / (2 * Math.pow(Hd, .85)), cut = yt >= P, xe = cut ? Math.pow(2 * Math.pow(Hd, .85) * P, 1 / 1.85) : xt;
  for (i = 1; i <= N; i++) { var x = xe * i / N; pts.push([x, -Math.pow(x, 1.85) / (2 * Math.pow(Hd, .85))]); }
  if (!cut) pts.push([xt + (P - yt) * m, -P]);
  var A = 0; pts.forEach(function (p, j) { var q = pts[(j + 1) % pts.length]; A += p[0] * q[1] - q[0] * p[1]; });
  return { pts: pts, area: Math.abs(A) / 2, base: pts[pts.length - 1][0] + a, xt: xt, yt: yt, cut: cut };
}
window.labOgee = ogee;
function dxf(o) { var s = ['0', 'SECTION', '2', 'ENTITIES', '0', 'POLYLINE', '8', 'WEIR', '66', '1', '70', '1', '10', '0.0', '20', '0.0', '30', '0.0']; o.pts.forEach(function (p) { s.push('0', 'VERTEX', '8', 'WEIR', '10', p[0].toFixed(4), '20', p[1].toFixed(4), '30', '0.0'); }); s.push('0', 'SEQEND', '8', 'WEIR', '0', 'ENDSEC', '0', 'EOF'); return s.join('\r\n') + '\r\n'; }
window.labDxf = dxf; var weir = null;
function weirPaint() {
  try { var P = num('oP', .2, 200), Hd = num('oH', .1, 50), m = num('oM', .5, 2); if (.126 * Hd >= P) throw new Error(t('The weir is too low for this design head.', 'यो डिजाइन हेडका लागि वियर धेरै होचो छ।')); weir = ogee(P, Hd, m); } catch (e) { weir = null; $('weirPic').textContent = ''; $('oDxf').disabled = $('oCsv').disabled = true; return fail($('weirOut'), e); }
  $('oDxf').disabled = $('oCsv').disabled = false; var o = weir, W = 640, H = 360, tall = P + Hd * 1.15, wide = o.base + 2.6 * Hd, k = Math.min((W - 90) / wide, (H - 50) / tall), ox = 60 + (1.3 * Hd + .27 * Hd) * k + ((W - 90) - wide * k) / 2, oy = 24 + Hd * 1.15 * k, X = function (x) { return (ox + x * k).toFixed(1); }, Y = function (y) { return (oy - y * k).toFixed(1); };
  var s = '<path class="wat" d="M0 ' + Y(Hd) + 'H' + X(-1.1 * Hd) + 'C' + X(-.3 * Hd) + ' ' + Y(Hd) + ' ' + X(.2 * Hd) + ' ' + Y(.72 * Hd) + ' ' + X(.9 * Hd) + ' ' + Y(.05 * Hd) + 'L' + X(.9 * Hd) + ' ' + Y(-.41 * Hd) + 'L' + X(0) + ' ' + Y(0) + 'L' + X(-.27 * Hd) + ' ' + Y(-.126 * Hd) + 'V' + Y(-P) + 'H0Z"/><path class="gnd" d="M0 ' + Y(-P) + 'H640V360H0Z"/><path class="conc" d="M' + o.pts.map(function (p) { return X(p[0]) + ' ' + Y(p[1]); }).join('L') + 'Z"/>';
  s += '<path class="dim" d="M20 ' + Y(0) + 'V' + Y(-P) + 'M12 ' + Y(0) + 'H' + X(0) + 'M12 ' + Y(-P) + 'h16M' + X(-1.0 * Hd) + ' ' + Y(Hd) + 'V' + Y(0) + '"/><text x="28" y="' + ((+Y(0) + +Y(-P)) / 2 + 6) + '">' + f(P, 2) + ' m</text><text x="' + (+X(-1.0 * Hd) + 8) + '" y="' + ((+Y(Hd) + +Y(0)) / 2 + 6) + '">Hd ' + f(Hd, 2) + ' m</text>'; if (!o.cut) s += '<circle class="dot1" cx="' + X(o.xt) + '" cy="' + Y(-o.yt) + '" r="5"/>'; $('weirPic').innerHTML = s;
  show($('weirOut'), t('Concrete in one metre of weir', 'एक मिटर वियरमा लाग्ने कंक्रिट'), f(o.area, 2) + ' m³', [[t('Width at the base', 'आधारको चौडाइ'), f(o.base, 2) + ' m'], [t('The curve meets the straight face at', 'वक्र सिधा सतहमा जोडिने ठाउँ'), o.cut ? '–' : 'x ' + f(o.xt, 2) + ', y −' + f(o.yt, 2) + ' m'], [t('Points in the file', 'फाइलमा भएका बिन्दु'), String(o.pts.length)]],
    o.cut ? t('The weir is low, so the curve reaches the ground before it becomes straight.', 'वियर होचो छ, त्यसैले वक्र सिधा हुनुअघि नै जमिनमा पुग्छ।') : P / Hd < 1.33 ? t('The weir is low for this head (P/Hd is under 1.33). The water arrives fast, and the true shape is a little different.', 'यो हेडका लागि वियर होचो छ (P/Hd १.३३ भन्दा कम)। पानी छिटो आउँछ, त्यसैले वास्तविक आकार केही फरक हुन्छ।') : '');
}
['oP', 'oH', 'oM'].forEach(function (id) { $(id).addEventListener('input', weirPaint); });
function save(name, text, type) { var a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: type })); a.href = u; a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); }
$('oDxf').addEventListener('click', function () { if (weir) save('ogee-weir.dxf', dxf(weir), 'application/dxf'); });
$('oCsv').addEventListener('click', function () { if (weir) save('ogee-weir.csv', 'x (m),y (m)\r\n' + weir.pts.map(function (p) { return p[0].toFixed(3) + ',' + p[1].toFixed(3); }).join('\r\n') + '\r\n', 'text/csv'); });
function all() { stormPaint(); stop(); shakePaint(); weirPaint(); }
document.querySelectorAll('.lab form').forEach(function (x) { x.addEventListener('submit', function (e) { e.preventDefault(); }); });
document.addEventListener('langchange', all); all();
})();
