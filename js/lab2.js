/* Learning lab, second part: sand in a settling basin, water hammer, a hillside in the rain, and a truss bridge. */
(function () {
'use strict';
var K = window.KIT, $ = K.$, t = K.t, f = K.f; if (!$('sandPic')) return;

/* ---------- 1. settling basin: two bays, 5 m wide and 38 m long, as in the project ---------- */
var NU = 1.31e-6, grains = [], sand = null;   // water at 10 degrees C
function fall(d) { var R = 1.65, g = 9.81; return R * g * d * d / (18 * NU + Math.sqrt(.75 * R * g * d * d * d)); }   // Ferguson and Church (2004), d in m
function basin(Q, mm, bays) { var A = 5 * 38 * bays, w = fall(mm / 1000), k = w * A / Q, lo = 1e-5, hi = .02, i; for (i = 0; i < 60; i++) { var m = (lo + hi) / 2; if (fall(m) * A / Q < Math.log(10)) lo = m; else hi = m; } return { w: w, k: k, got: 1 - Math.exp(-k), d90: hi * 1000 }; }
window.labSand = basin;
function sandPaint() {
  var Q = +$('sQ').value, mm = +$('sD').value, bays = +$('sB').value; sand = basin(Q, mm, bays); $('sQv').textContent = f(Q, 2) + ' m³/s'; $('sDv').textContent = f(mm, 2) + ' mm';
  K.show($('sandOut'), t('Sand of this size caught', 'समातिएको यो आकारको बालुवा'), f(sand.got * 100, 0) + '%', [[t('The grain sinks', 'कण डुब्ने गति'), f(sand.w * 1000, 1) + ' mm/s'], [t('Plan area in use', 'प्रयोगमा रहेको क्षेत्रफल'), 190 * bays + ' m²'], [t('90% caught from this size up', '९०% समातिने सबैभन्दा सानो आकार'), f(sand.d90, 2) + ' mm']],
    bays === 1 && Q > 1.9 ? t('All the water goes through one bay, so it moves faster and more sand gets away.', 'सबै पानी एउटै खण्डबाट जान्छ, त्यसैले छिटो बग्छ र बढी बालुवा उम्कन्छ।') : ''); if (K.calm.matches) sandStill();
}
function grain(now, x) { return { x: x || 0, y0: Math.random(), land: -Math.log(1 - Math.random()) / sand.k, r: 1.6 + Math.sqrt(+$('sD').value) * 3.2, rest: 0 }; }
function sandDraw() {
  var s = '<path class="wat" d="M0 70H80L130 70H520L580 70H640V150H580L520 260H130L80 150H0Z"/><path class="gnd" d="M0 150H80L130 260H520L580 150H640V300H0Z"/><path class="flowline" d="M10 110H60m-12-8 12 8-12 8M584 110h46m-12-8 12 8-12 8"/>';
  grains.forEach(function (g) { var p = place(g); s += '<circle class="sand' + (g.rest ? ' down' : '') + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + g.r.toFixed(1) + '"/>'; });
  $('sandPic').innerHTML = s + '<text x="14" y="52">' + t('Water and sand in', 'पानी र बालुवा भित्र') + '</text><text class="end" x="628" y="52">' + t('To the turbine', 'टर्बाइनतिर') + '</text><text class="mid" x="325" y="288">38 m</text>';
}
function place(g) { var a = Math.min(g.x, g.land), q = Math.min(1, a / g.land), top = 84 + g.y0 * 40, x = 130 + a * 390, y; if (g.x <= 0) { var k = 1 + g.x / .25; return [k * 130, top]; } if (g.x > 1 && g.land > 1) { var o = Math.min(1, (g.x - 1) / .25), e = top + (254 - top) * (1 / g.land); return [520 + o * 120, e + (Math.min(e, 135) - e) * Math.min(1, o * 2)]; } y = top + (254 - top) * q; return [x, y]; }
var then = 0;
function sandStep(now) { var dt = Math.min(.05, (now - then) / 1000); then = now; if (!sand) return; var v = .12 * (+$('sQ').value / 3.72) * 2 / +$('sB').value + .03; if (grains.length < 130 && Math.random() < .55) grains.push(grain(now, -.25)); grains.forEach(function (g) { if (g.rest) g.rest += dt; else { g.x += v * dt; if (g.land < 1 && g.x >= g.land) g.rest = dt; } }); grains = grains.filter(function (g) { return g.rest < 5 && g.x < 1.25; }); sandDraw(); }
function sandStill() { grains = []; for (var i = 0; i < 90; i++) { var g = grain(0, 0); g.x = Math.random() * 1.2; if (g.land < 1 && g.x > g.land) g.rest = 1; grains.push(g); } sandDraw(); }
K.on(['sQ', 'sD', 'sB'], sandPaint); K.loop($('sandPic'), sandStep);

/* ---------- 2. water hammer in the penstock: 395 m long, 1.4 m wide, 169 m gross head. No friction ---------- */
var LEN = 395, AREA = Math.PI * .49, HEAD = 169, ham = null, clock = -1, last = 0;
function hammer(Q, T, a) {
  var V = Q / AREA, th = 2 * LEN / a, dt = th / 400, F = [], n = Math.ceil((Math.max(8, T + 3 * th)) / dt), i, peak = 0;
  for (i = 0; i <= n; i++) { var shut = T <= 0 ? V : V * Math.min(1, i * dt / T); F.push(a / 9.81 * shut - (i >= 400 ? F[i - 400] : 0)); peak = Math.max(peak, F[i] - (i >= 400 ? F[i - 400] : 0)); }
  var at = function (s) { if (s < 0) return 0; var q = s / dt, k = Math.floor(q); return k >= n ? F[n] : F[k] + (F[k + 1] - F[k]) * (q - k); };
  return { V: V, th: th, peak: peak, end: n * dt, rise: function (s, x) { return at(s - x / a) - at(s - th + x / a); } };   // x is measured up the pipe from the valve
}
window.labHammer = hammer;
function hamPaint() {
  var Q = +$('hmQ').value, T = +$('hmT').value, a = +$('hmA').value; $('hmQv').textContent = f(Q, 2) + ' m³/s'; $('hmTv').textContent = f(T, 1) + ' s'; ham = hammer(Q, T, a); ham.T = T;
  K.show($('hamOut'), t('Highest head at the valve', 'भल्भमा सबैभन्दा बढी हेड'), f(HEAD + ham.peak, 0) + ' m', [[t('Extra head from the closing', 'बन्द गर्दा थपिने हेड'), f(ham.peak, 0) + ' m'], [t('Speed of the water before', 'पहिलेको पानीको वेग'), f(ham.V, 2) + ' m/s'], [t('The wave goes up and back in', 'तरङ्ग माथि गएर फर्किने समय'), f(ham.th, 2) + ' s']],
    T <= ham.th ? t('The valve shuts before the wave comes back, so the pipe takes the full shock.', 'तरङ्ग फर्किनुअघि नै भल्भ बन्द हुन्छ, त्यसैले पाइपले पूरै झट्का खप्छ।') + (ham.peak > HEAD ? ' ' + t('When the wave swings back the head falls below zero, and real water would break apart and could crush the pipe.', 'तरङ्ग फर्किँदा हेड शून्यभन्दा तल झर्छ, र वास्तविक पानी टुक्रिएर पाइप च्याप्पिन सक्छ।') : '') : ham.peak / HEAD > .3 ? t('The extra head is over 30% of the normal head. Close more slowly.', 'थपिएको हेड सामान्य हेडको ३०% भन्दा बढी छ। अझ बिस्तारै बन्द गर्नुहोस्।') : ''); hamDraw(clock < 0 ? ham.end : clock);
}
function hamDraw(now) {
  var s = '', i, top = Math.ceil((HEAD + ham.peak) * 1.05 / 50) * 50, low = Math.min(0, HEAD - ham.peak * 1.1), X = function (x) { return 62 + x / ham.end * 560; }, Y = function (h) { return 330 - (h - low) / (top - low) * 150; };
  s += '<path class="wat" d="M0 24H70V60H0Z"/><path class="gnd" d="M0 60H70L470 140H640V156H0Z"/>'; for (i = 0; i < 40; i++) { var x = (i + .5) / 40 * LEN, h = ham.rise(now, LEN - x), u = Math.max(-1, Math.min(1, h / Math.max(30, ham.peak))), col = u >= 0 ? 'rgb(' + Math.round(111 + 144 * u) + ',' + Math.round(227 - 125 * u) + ',' + Math.round(214 - 153 * u) + ')' : 'rgb(' + Math.round(111 * (1 + u)) + ',' + Math.round(227 + 120 * u) + ',' + Math.round(214 + 20 * u) + ')', A = function (k) { return (70 + 400 * k).toFixed(1) + ' ' + (48 + 80 * k).toFixed(1); }; s += '<path class="seg1" stroke="' + col + '" d="M' + A(i / 40) + 'L' + A((i + 1) / 40 + .002) + '"/>'; }
  s += '<path class="slab" d="M474 112V146"/><text x="484" y="126">' + t('Valve', 'भल्भ') + '</text><text x="80" y="34">' + t('Surge pipe end', 'सर्ज पाइपतिर') + '</text>';
  [low, HEAD, top].forEach(function (h) { s += '<path class="' + (h === HEAD ? 'gl2' : 'gl') + '" d="M62 ' + Y(h) + 'H622"/><text class="end" x="54" y="' + (Y(h) + 5) + '">' + Math.round(h) + '</text>'; });
  var d = []; for (i = 0; i <= 400; i++) { var tm = ham.end * i / 400; if (tm > now) break; d.push(X(tm).toFixed(1) + ' ' + Y(HEAD + ham.rise(tm, 0)).toFixed(1)); } if (d.length > 1) s += '<path class="new" d="M' + d.join('L') + '"/>';
  $('hamPic').innerHTML = s + '<text x="62" y="174">' + t('Head at the valve, m', 'भल्भमा हेड, m') + '</text><text class="end" x="622" y="350">' + f(ham.end, 1) + ' s</text>';
}
$('hmGo').addEventListener('click', function () { if (K.calm.matches) return hamDraw(ham.end); clock = 0; last = 0; requestAnimationFrame(function go(now) { if (clock < 0) return; if (last) clock += Math.min(.05, (now - last) / 1000) * (ham.end > 12 ? 2 : 1); last = now; if (clock >= ham.end) { clock = -1; hamDraw(ham.end); return; } hamDraw(clock); requestAnimationFrame(go); }); });
K.on(['hmQ', 'hmT', 'hmA'], function () { clock = -1; hamPaint(); });

/* ---------- 3. hillside in the rain: infinite slope ---------- */
var slid = 0;
function slope(b, z, c, phi, m) { var r = Math.PI / 180, cb = Math.cos(b * r), sb = Math.sin(b * r), y = 19, yw = 9.81; return (c + (y - yw * m) * z * cb * cb * Math.tan(phi * r)) / (y * z * sb * cb); }
window.labSlope = slope;
function slopePaint() {
  var out = $('slipOut'), b, z, c, p, m = +$('lM').value / 100; $('lMv').textContent = Math.round(m * 100) + '%';
  try { b = K.num('lB', 5, 60); z = K.num('lZ', .5, 20); c = K.num('lC', 0, 100); p = K.num('lP', 5, 45); } catch (e) { $('slipPic').textContent = ''; return K.fail(out, e.message); } if ($('lR').checked) c += 5;
  var F = slope(b, z, c, p, m), dry = slope(b, z, c, p, 0), wet = slope(b, z, c, p, 1), crit = (dry - 1) / (dry - wet), word = F < 1 ? t('The hillside slides', 'पाखो चिप्लन्छ') : F < 1.3 ? t('Standing, but only just', 'अडेको छ, तर मुस्किलले') : t('Standing', 'अडेको छ');
  K.show(out, t('Factor of safety', 'सुरक्षा गुणांक'), f(F, 2), [[t('State', 'अवस्था'), word], [t('When the soil is dry', 'माटो सुक्खा हुँदा'), f(dry, 2)], [t('When the soil is full of water', 'माटो पानीले भरिँदा'), f(wet, 2)]], crit <= 0 ? t('This slope is not stable even when it is dry.', 'यो पाखो सुक्खा हुँदा पनि स्थिर छैन।') : crit < 1 ? t('It slides when water fills ' + Math.ceil(crit * 100) + '% of the soil depth.', 'माटोको गहिराइको ' + Math.ceil(crit * 100) + '% पानीले भरिँदा यो चिप्लन्छ।') : t('It stands even when the soil is full of water.', 'माटो पानीले भरिँदा पनि यो अड्छ।'));
  // picture: soil layer on rock, drawn at the true angle
  var a = Math.tan(b * Math.PI / 180), k = Math.min(1, 210 / (a * 560)), w = 560 * k, x0 = 320 - w / 2, x1 = x0 + w, yb = 290, yt = yb - a * w, th = 44, s = '', move = F < 1 ? 26 : 0, dx = move, dy = move * a, pt = function (x, y) { return x.toFixed(1) + ' ' + y.toFixed(1); };
  s += '<path class="rock" d="M' + pt(x0 - 40, yb) + 'L' + pt(x1, yt) + 'H640V340H' + (x0 - 40).toFixed(1) + 'Z"/><path class="rock" d="M0 ' + yb + 'H' + (x0 + 2).toFixed(1) + 'V340H0Z"/><path class="soil1' + (F < 1 ? ' go' : '') + '" d="M' + pt(x0 - dx, yb + dy * .15) + 'L' + pt(x1 - dx, yt + dy) + 'V' + (yt + dy - th).toFixed(1) + 'L' + pt(x0 - dx, yb + dy * .15 - th) + 'Z"/>';
  if (m > 0) s += '<path class="wet1" d="M' + pt(x0 - dx, yb + dy * .15) + 'L' + pt(x1 - dx, yt + dy) + 'V' + (yt + dy - th * m).toFixed(1) + 'L' + pt(x0 - dx, yb + dy * .15 - th * m) + 'Z"/>';
  if ($('lR').checked) for (var i = 1; i < 7; i++) { var q = i / 7, tx = x0 + q * w - dx, ty = yb - q * a * w + dy * (.15 + .85 * q) - th; s += '<path class="tree" d="M' + pt(tx, ty) + 'v-16m-11 2 11-26 11 26z"/>'; }
  if (m > .05) for (i = 0; i < 26 * m; i++) s += '<path class="drop1" d="M' + (20 + i * 97 % 600) + ' ' + (14 + i * 53 % 70) + 'l-5 15"/>'; $('slipPic').innerHTML = s + '<text x="14" y="326">' + b + '°</text><text class="end" x="628" y="326">' + t('Rock', 'चट्टान') + '</text>';
}
K.on(['lB', 'lZ', 'lC', 'lP', 'lM', 'lR'], slopePaint);

/* ---------- 4. truss bridge, solved joint by joint ---------- */
function solve(A, b) { var n = b.length, i, j, k; for (i = 0; i < n; i++) { var p = i; for (j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; var s = A[i]; A[i] = A[p]; A[p] = s; s = b[i]; b[i] = b[p]; b[p] = s; for (j = i + 1; j < n; j++) { var q = A[j][i] / A[i][i]; if (q) { for (k = i; k < n; k++) A[j][k] -= q * A[i][k]; b[j] -= q * b[i]; } } } for (i = n - 1; i >= 0; i--) { for (k = i + 1; k < n; k++) b[i] -= A[i][k] * b[k]; b[i] /= A[i][i]; } return b; }
function truss(type, span, h, P, x, w) {   // P: one wheel load in kN at x, w: dead load in kN per m, all on the bottom joints
  var n = 6, p = span / n, N = [], M = [], i; for (i = 0; i <= n; i++) N.push([i * p, 0]);
  if (type === 'warren') { for (i = 0; i < n; i++) N.push([(i + .5) * p, h]); for (i = 0; i < n; i++) { M.push([i, i + 1]); M.push([i, n + 1 + i]); M.push([n + 1 + i, i + 1]); if (i < n - 1) M.push([n + 1 + i, n + 2 + i]); } }
  else { for (i = 1; i < n; i++) N.push([i * p, h]); var T = function (k) { return n + k; }; for (i = 0; i < n; i++) M.push([i, i + 1]); for (i = 1; i < n - 1; i++) M.push([T(i), T(i + 1)]); for (i = 1; i < n; i++) M.push([i, T(i)]); M.push([0, T(1)], [n, T(n - 1)]); for (i = 1; i < n - 1; i++) { var left = i < n / 2; M.push((type === 'pratt') === left ? [T(i), i + 1] : [i, T(i + 1)]); } }
  var c = 2 * N.length, A = [], b = [], load = N.map(function () { return 0; }); for (i = 0; i <= n; i++) load[i] += w * p * (i && i < n ? 1 : .5); var k = Math.min(n - 1, Math.floor(x / p)), u = x / p - k; load[k] += P * (1 - u); load[k + 1] += P * u;
  for (i = 0; i < c; i++) { A.push(new Array(c).fill(0)); b.push(0); } M.forEach(function (m, j) { var d = [N[m[1]][0] - N[m[0]][0], N[m[1]][1] - N[m[0]][1]], L = Math.hypot(d[0], d[1]); A[2 * m[0]][j] += d[0] / L; A[2 * m[0] + 1][j] += d[1] / L; A[2 * m[1]][j] -= d[0] / L; A[2 * m[1] + 1][j] -= d[1] / L; });
  A[0][M.length] = 1; A[1][M.length + 1] = 1; A[2 * n + 1][M.length + 2] = 1; load.forEach(function (v, i) { b[2 * i + 1] = v; }); var r = solve(A, b); return { N: N, M: M, F: r.slice(0, M.length), R: [r[M.length + 1], r[M.length + 2]], H: r[M.length] };   // plus is pull, minus is push
}
window.labTruss = truss;
function trussPaint() {
  var out = $('trussOut'), S, h, P, w, x; try { S = K.num('bS', 6, 100); h = K.num('bH', 1, 20); P = K.num('bP', 0, 2000); w = K.num('bW', 0, 100); } catch (e) { $('trussPic').textContent = ''; return K.fail(out, e.message); }
  x = +$('bX').value / 100 * S; $('bXv').textContent = f(x, 1) + ' m'; var r = truss($('bT').value, S, h, P, x, w), k = Math.min(540 / S, 190 / h), ox = 320 - S * k / 2, oy = 250, big = Math.max.apply(0, r.F.map(Math.abs)) || 1, X = function (v) { return (ox + v * k).toFixed(1); }, Y = function (v) { return (oy - v * k).toFixed(1); }, s = '', hi = 0, lo = 0;
  r.M.forEach(function (m, i) { var F = r.F[i], a = r.N[m[0]], b = r.N[m[1]], none = Math.abs(F) < big * .004; if (F > r.F[hi]) hi = i; if (F < r.F[lo]) lo = i; s += '<path class="' + (none ? 'zero' : F > 0 ? 'pull' : 'push') + '" style="stroke-width:' + (none ? 2 : 3 + 9 * Math.abs(F) / big).toFixed(1) + '" d="M' + X(a[0]) + ' ' + Y(a[1]) + 'L' + X(b[0]) + ' ' + Y(b[1]) + '"/>'; });
  r.N.forEach(function (q) { s += '<circle class="joint" cx="' + X(q[0]) + '" cy="' + Y(q[1]) + '" r="5"/>'; }); [lo, hi].forEach(function (i) { var m = r.M[i], a = r.N[m[0]], b = r.N[m[1]]; if (Math.abs(r.F[i]) > .5) s += '<text class="mid" x="' + X((a[0] + b[0]) / 2) + '" y="' + (+Y((a[1] + b[1]) / 2) + (a[1] === 0 && b[1] === 0 ? 30 : -12)) + '">' + f(Math.abs(r.F[i]), 0) + ' kN</text>'; });
  s += '<path class="foot1" d="M' + X(0) + ' 256l-13 22h26zM' + X(S) + ' 256l-13 22h26z"/><path class="slab" d="M' + X(x) + ' 214v24m-8-9 8 11 8-11"/><text class="mid" x="' + X(x) + '" y="206">' + f(P, 0) + ' kN</text>'; $('trussPic').innerHTML = s;
  K.show(out, t('Largest force in any bar', 'कुनै एक बारमा सबैभन्दा ठूलो बल'), f(big, 0) + ' kN', [[t('Largest pull (tension)', 'सबैभन्दा ठूलो तान (टेन्सन)'), f(Math.max(0, r.F[hi]), 0) + ' kN'], [t('Largest push (compression)', 'सबैभन्दा ठूलो थिचाइ (कम्प्रेसन)'), f(Math.max(0, -r.F[lo]), 0) + ' kN'], [t('Left and right support', 'बायाँ र दायाँ आड'), f(r.R[0], 0) + ' + ' + f(r.R[1], 0) + ' kN']], S / h > 12 ? t('This truss is shallow for its span. The top and bottom bars carry very large forces.', 'स्प्यानको तुलनामा यो ट्रस होचो छ। माथि र तलका बारमा धेरै ठूलो बल पर्छ।') : '');
}
K.on(['bT', 'bS', 'bH', 'bP', 'bW', 'bX'], trussPaint);
function all() { sandPaint(); if (!K.calm.matches) sandDraw(); hamPaint(); slopePaint(); trussPaint(); }
document.addEventListener('langchange', all); all();
})();
