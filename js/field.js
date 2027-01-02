/* Field kit: river flow by the float method, a slope meter and a notebook. Nothing here needs the internet. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
function t(en, ne) { return document.documentElement.lang === 'ne' ? ne : en; }
function f(x, d) { return x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function num(id) { var v = $(id).value.trim(); return v === '' || !isFinite(+v) || +v <= 0 ? NaN : +v; }

/* ---------- river flow by float ---------- */
// Depths are at equal steps and the water is 0 deep at both edges, so the area is step × sum of depths.
function flow(w, L, c, depths, times) { var step = w / (depths.length + 1), A = step * depths.reduce(function (a, b) { return a + b; }, 0), T = times.reduce(function (a, b) { return a + b; }, 0) / times.length; return { A: A, T: T, vs: L / T, v: c * L / T, Q: c * A * L / T }; }
window.floatFlow = flow;
var S = load('field-float', null); if (!S || !Array.isArray(S.d) || !S.d.length || !Array.isArray(S.t)) S = { d: [0.25, 0.4, 0.45, 0.3], t: [] };
S.d = S.d.slice(0, 15).map(function (x) { return isFinite(+x) ? +x : 0; }); S.t = S.t.filter(function (x) { return isFinite(+x) && +x > 0; }).map(Number); ['w', 'L', 'c'].forEach(function (k, i) { if (isFinite(+S[k]) && +S[k] > 0) $(['fW', 'fL', 'fC'][i]).value = S[k]; });
var t0 = 0, tick = 0, res = null;
function depths() {
  var box = $('fD'); box.textContent = ''; S.d.forEach(function (x, i) { var l = el('label', '', t('Depth ', 'गहिराइ ') + (i + 1)), u = el('span', 'unit'), n = el('input'); n.type = 'number'; n.min = 0; n.step = 'any'; n.inputMode = 'decimal'; n.value = x; n.addEventListener('input', function () { S.d[i] = n.value.trim() === '' ? NaN : +n.value; draw(); }); u.append(n, el('i', '', 'm')); l.append(u); box.append(l); });
  $('fCut').disabled = S.d.length < 2; $('fAdd').disabled = S.d.length > 14;
}
function runs() {
  var ol = $('fRuns'); ol.textContent = ''; S.t.forEach(function (x, i) { var li = el('li', '', f(x, 1) + ' s'), b = el('button', '', t('Remove', 'हटाउनुहोस्')); b.type = 'button'; b.setAttribute('aria-label', t('Remove run ', 'हटाउनुहोस्, पटक ') + (i + 1)); b.addEventListener('click', function () { S.t.splice(i, 1); runs(); draw(); }); li.append(b); ol.append(li); });
}
function draw() {
  var w = num('fW'), L = num('fL'), c = +$('fC').value, out = $('floatOut'), ok = w > 0 && L > 0 && S.d.every(function (x) { return x >= 0; }) && S.d.some(function (x) { return x > 0; }); out.textContent = ''; res = null;
  store('field-float', { w: w || '', L: L || '', c: c, d: S.d, t: S.t }); var step = w / (S.d.length + 1);
  if (!ok) { out.append(el('p', 'warn', t('Type a width, a length and the depths, all above 0.', 'चौडाइ, दूरी र गहिराइ ० भन्दा माथि लेख्नुहोस्।'))); $('floatPic').innerHTML = ''; $('floatSave').disabled = true; return; }
  var mx = Math.max.apply(null, S.d), pts = [0].concat(S.d, 0).map(function (d, i, a) { return [20 + 280 * i / (a.length - 1), 34 + 80 * d / mx]; }), line = pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L');
  $('floatPic').innerHTML = '<path class="gnd" d="M0 24H14L' + line + 'L306 24H320V150H0Z"/><path class="wat" d="M' + line + 'Z"/>' + pts.slice(1, -1).map(function (p) { return '<path class="ink" d="M' + p[0] + ' 34V' + p[1] + '"/>'; }).join('') + '<path class="dim" d="M20 14H300M20 8v12M300 8v12"/><text class="mid" x="160" y="142">' + f(w, 2) + ' m × ' + f(mx, 2) + ' m</text>';
  var area = step * S.d.reduce(function (a, b) { return a + b; }, 0);
  if (!S.t.length) { out.append(el('p', 'what', t('Area of the water', 'पानीको क्षेत्रफल')), el('p', 'ans', f(area, 2) + ' m²'), el('p', 'warn', t('Now time the float to get the flow.', 'अब प्रवाह निकाल्न तैरने वस्तुको समय लिनुहोस्।'))); $('floatSave').disabled = true; return; }
  res = flow(w, L, c, S.d, S.t); var ul = el('ul'), lo = Math.min.apply(null, S.t), hi = Math.max.apply(null, S.t);
  [[t('Same in litres', 'लिटरमा'), f(res.Q * 1000, 0) + ' L/s'], [t('Area of the water', 'पानीको क्षेत्रफल'), f(res.A, 2) + ' m²'], [t('Average time', 'औसत समय'), f(res.T, 1) + ' s, ' + S.t.length + t(S.t.length > 1 ? ' runs' : ' run', ' पटक')], [t('Surface speed', 'सतहको वेग'), f(res.vs, 2) + ' m/s'], [t('Average speed', 'औसत वेग'), f(res.v, 2) + ' m/s']].forEach(function (x) { var li = el('li'); li.append(el('span', '', x[0]), el('b', '', x[1])); ul.append(li); });
  out.append(el('p', 'what', t('River flow', 'नदीको प्रवाह')), el('p', 'ans', f(res.Q, res.Q < 1 ? 3 : 2) + ' m³/s'), ul);
  if (S.t.length < 3) out.append(el('p', 'warn', t('Time at least three runs.', 'कम्तीमा तीन पटक समय लिनुहोस्।'))); else if (hi > 1.5 * lo) out.append(el('p', 'warn', t('The runs differ a lot. Remove any where the float got stuck, and time more.', 'समयमा धेरै फरक छ। अड्किएको पटक हटाएर फेरि नाप्नुहोस्।')));
  $('floatSave').disabled = false;
}
function clock() { $('fClock').textContent = f((performance.now() - t0) / 1000, 1) + ' s'; tick = requestAnimationFrame(clock); }
$('fGo').addEventListener('click', function () {
  if (!t0) { t0 = performance.now(); clock(); wake(true); } else { var s = Math.round((performance.now() - t0) / 100) / 10; cancelAnimationFrame(tick); t0 = 0; wake(false); if (s >= .5) { S.t.push(s); $('fClock').textContent = f(s, 1) + ' s'; } runs(); draw(); }
  this.textContent = t0 ? t('Stop', 'रोक्नुहोस्') : t('Start', 'सुरु');
});
var lock = null; function wake(on) { if (on && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { if (t0 || sensing) lock = l; else l.release(); }, function () {}); else if (lock) { lock.release(); lock = null; } }   // keep the screen on while measuring
$('fAdd').addEventListener('click', function () { S.d.push(S.d[S.d.length - 1] || 0); depths(); draw(); }); $('fCut').addEventListener('click', function () { S.d.pop(); depths(); draw(); });
['fW', 'fL', 'fC'].forEach(function (id) { $(id).addEventListener('input', draw); });
$('floatForm').addEventListener('submit', function (e) { e.preventDefault(); });
$('floatSave').addEventListener('click', function () { if (res) put(t('River flow', 'नदीको प्रवाह'), 'Q = ' + f(res.Q, 3) + ' m³/s, A = ' + f(res.A, 2) + ' m², v = ' + f(res.v, 2) + ' m/s, C = ' + $('fC').value + ', runs ' + S.t.join(', ') + ' s'); });

/* ---------- slope meter ---------- */
// How far a phone lying on its back is from level, whichever way it points.
function tilt(b, g) { var r = Math.PI / 180; return Math.acos(Math.min(1, Math.abs(Math.cos(b * r) * Math.cos(g * r)))) / r; }
window.slopeTilt = tilt;
var sensing = false, held = false, seenAt = 0, ang = null, live = null;
function slope(a) {
  ang = a; var out = $('slopeOut'), tan = Math.tan(a * Math.PI / 180); out.textContent = '';
  if (a == null) { out.append(el('p', 'warn', t('Type a rise and a run above 0.', 'उठाइ र तेर्सो दूरी ० भन्दा माथि लेख्नुहोस्।'))); $('slopePic').innerHTML = ''; $('slopeSave').disabled = true; return; }
  var ul = el('ul'); [[t('Gradient', 'ढाल'), tan > 50 ? '–' : f(tan * 100, 1) + ' %'], [t('Ratio', 'अनुपात'), tan < .002 ? t('level', 'समतल') : '1 : ' + f(1 / tan, 2)]].forEach(function (x) { var li = el('li'); li.append(el('span', '', x[0]), el('b', '', x[1])); ul.append(li); });
  out.append(el('p', 'what', sensing ? t('Slope from the phone', 'फोनबाट ढलान') : t('Slope from the distances', 'दूरीबाट ढलान')), el('p', 'ans', f(a, 1) + '°'), ul);
  var L = Math.min(250, 110 / Math.max(.01, Math.sin(a * Math.PI / 180))), x = 30 + L * Math.cos(a * Math.PI / 180), y = 130 - L * Math.sin(a * Math.PI / 180); $('slopePic').innerHTML = '<path class="gnd" d="M30 130H' + x.toFixed(1) + 'V' + y.toFixed(1) + 'Z"/><path class="big" d="M30 130L' + x.toFixed(1) + ' ' + y.toFixed(1) + '"/><path class="dim" d="M30 130H290"/>'; $('slopeSave').disabled = false;
}
function typed() { var r = num('sR'), n = num('sN'); slope(r > 0 && n > 0 ? Math.atan(r / n) * 180 / Math.PI : null); }
function sense(e) { if (e.beta == null || e.gamma == null) return; seenAt = Date.now(); if (held) return; var a = tilt(e.beta, e.gamma); live = live == null ? a : live + (a - live) * .15; if (!sense.q) sense.q = requestAnimationFrame(function () { sense.q = 0; if (sensing && !held) slope(live); }); }
function stop() { sensing = held = false; live = null; removeEventListener('deviceorientation', sense); wake(false); $('sHold').hidden = true; label(); typed(); }
function label() { $('sGo').textContent = sensing ? t('Stop', 'रोक्नुहोस्') : t('Start the slope meter', 'ढलान मिटर सुरु गर्नुहोस्'); $('sHold').textContent = held ? t('Measure again', 'फेरि नाप्नुहोस्') : t('Hold', 'रोकेर राख्नुहोस्'); $('sHold').setAttribute('aria-pressed', held); }
$('sGo').addEventListener('click', async function () {
  if (sensing) return stop(); var D = window.DeviceOrientationEvent, no = t('This device has no tilt sensor the browser can use. Type the two distances below.', 'यो उपकरणमा ब्राउजरले चलाउन मिल्ने सेन्सर छैन। तल दुई दूरी लेख्नुहोस्।'); $('sSay').textContent = '';
  if (!D) { $('sSay').textContent = no; return; }
  if (D.requestPermission) { try { if (await D.requestPermission() !== 'granted') throw 0; } catch (e) { $('sSay').textContent = t('The sensor is blocked. Allow motion access and try again.', 'सेन्सर रोकिएको छ। अनुमति दिएर फेरि प्रयास गर्नुहोस्।'); return; } }
  sensing = true; seenAt = 0; addEventListener('deviceorientation', sense); wake(true); $('sHold').hidden = false; label(); setTimeout(function () { if (sensing && !seenAt) { stop(); $('sSay').textContent = no; } }, 1500);
});
$('sHold').addEventListener('click', function () { held = !held; label(); });
['sR', 'sN'].forEach(function (id) { $(id).addEventListener('input', function () { if (sensing) stop(); else typed(); }); }); $('slopeForm').addEventListener('submit', function (e) { e.preventDefault(); });
$('slopeSave').addEventListener('click', function () { if (ang != null) put(t('Slope', 'ढलान'), f(ang, 1) + '°, ' + f(Math.tan(ang * Math.PI / 180) * 100, 1) + ' %'); });

/* ---------- notebook ---------- */
var N = load('field-notes', []), gone = null; if (!Array.isArray(N)) N = [];
function put(name, text, pos) {
  N.unshift({ id: Date.now(), at: new Date().toISOString(), name: name, text: text, lat: pos ? pos[0] : null, lon: pos ? pos[1] : null, acc: pos ? pos[2] : null }); gone = null;
  if (!store('field-notes', N)) { N.shift(); $('nSay').textContent = t('This device has no space for the note. Save the CSV file and delete old notes.', 'टिपोट राख्ने ठाउँ छैन। CSV फाइल राखेर पुराना मेटाउनुहोस्।'); return false; }
  notes(); var s = t('Saved in the notebook.', 'टिपोटमा राखियो।'); $('nSay').textContent = s; if (window.siteOffline) siteOffline.tell(s, 4); return true;
}
function notes() {
  $('nCount').textContent = N.length ? N.length + t(N.length > 1 ? ' notes on this device' : ' note on this device', ' टिपोट यो उपकरणमा') : t('No notes yet.', 'अहिलेसम्म टिपोट छैन।'); $('nCsv').disabled = !N.length; var ul = $('nList'); ul.textContent = '';
  if (gone) { var u = el('li', 'undo', t('Note deleted.', 'टिपोट मेटियो।')), ub = el('button', '', t('Undo', 'फिर्ता ल्याउनुहोस्')); ub.type = 'button'; ub.addEventListener('click', function () { N.splice(gone[0], 0, gone[1]); gone = null; store('field-notes', N); notes(); }); u.append(ub); ul.append(u); }
  N.forEach(function (n, i) {
    var li = el('li'), b = el('button', '', t('Delete', 'मेटाउनुहोस्')), d = new Date(n.at); b.type = 'button'; b.setAttribute('aria-label', t('Delete ', 'मेटाउनुहोस् ') + n.name);
    b.addEventListener('click', function () { gone = [i, N.splice(i, 1)[0]]; store('field-notes', N); notes(); });
    li.append(el('b', '', n.name), b, el('p', '', n.text), el('small', '', d.toLocaleString(t('en-GB', 'ne-NP'), { dateStyle: 'medium', timeStyle: 'short' }) + (n.lat != null ? ' · ' + n.lat.toFixed(6) + ', ' + n.lon.toFixed(6) + ' (± ' + Math.round(n.acc) + ' m)' : ''))); ul.append(li);
  });
}
var finding = false;
function locate(done) {   // listen for up to 20 seconds after the first reading gets good, and keep the best one
  var say = $('nSay'); if (!navigator.geolocation) { say.textContent = t('This browser cannot give a location. Save without GPS.', 'यो ब्राउजरले स्थान दिन सक्दैन। GPS बिना राख्नुहोस्।'); return; }
  finding = true; var best = null, id = null, timer = 0, end = function (msg) { clearTimeout(timer); navigator.geolocation.clearWatch(id); finding = false; if (best) done(best); else say.textContent = msg; };
  say.textContent = t('Finding your place. Stand still under open sky…', 'स्थान खोज्दै। खुला आकाशमुनि नचली उभिनुहोस्…'); timer = setTimeout(function () { end(t('No location came. Try again outside, or save without GPS.', 'स्थान आएन। बाहिर गएर फेरि प्रयास गर्नुहोस्, वा GPS बिना राख्नुहोस्।')); }, 90000);
  id = navigator.geolocation.watchPosition(function (p) { var c = p.coords; if (!best || c.accuracy < best[2]) { if (!best) { clearTimeout(timer); timer = setTimeout(end, 12000); } best = [c.latitude, c.longitude, c.accuracy]; say.textContent = t('Error about ', 'त्रुटि करिब ') + Math.round(c.accuracy) + ' m…'; } if (c.accuracy <= 5) end(); }, function (e) { if (e.code === 1) end(t('Location is blocked. Allow it for this site, or save without GPS.', 'स्थानको अनुमति छैन। अनुमति दिनुहोस् वा GPS बिना राख्नुहोस्।')); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 85000 });
}
function save(gps) {
  if (finding) return; var name = $('nName').value.trim(), text = $('nText').value.trim(); if (!name && !text) { $('nSay').textContent = t('Write a name or a note first.', 'पहिले नाम वा टिपोट लेख्नुहोस्।'); $('nName').focus(); return; }
  var go = function (pos) { if (put(name || t('Note', 'टिपोट'), text, pos)) { $('nName').value = $('nText').value = ''; } }; if (gps) locate(go); else go();
}
$('noteForm').addEventListener('submit', function (e) { e.preventDefault(); save(true); }); $('nPlain').addEventListener('click', function () { save(false); });
function csv() {   // a cell that starts like a formula gets a quote mark in front, so a spreadsheet never runs it
  var q = function (x) { x = x == null ? '' : String(x); if (/^[=+@\t\r]|^-(?![\d.])/.test(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
  return '\ufeff' + [['time', 'name', 'note', 'latitude', 'longitude', 'gps_error_m']].concat(N.slice().reverse().map(function (n) { return [n.at, n.name, n.text, n.lat, n.lon, n.acc == null ? '' : Math.round(n.acc)]; })).map(function (r) { return r.map(q).join(','); }).join('\r\n');
}
$('nCsv').addEventListener('click', function () { var a = el('a'); a.href = URL.createObjectURL(new Blob([csv()], { type: 'text/csv' })); a.download = 'field-notes-' + new Date().toISOString().slice(0, 10) + '.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); });

function all() { depths(); runs(); draw(); label(); if (sensing && live != null) slope(live); else typed(); notes(); $('fGo').textContent = t0 ? t('Stop', 'रोक्नुहोस्') : t('Start', 'सुरु'); }
all(); document.addEventListener('langchange', all);
})();
