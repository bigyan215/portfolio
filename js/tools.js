/* Calculators: hydropower, catchment-area ratio, broad-crested weir. Results update as you type. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var G = 9.81, WEIR = Math.pow(2 / 3, 1.5) * Math.sqrt(G);   // 1.705 in metric units
function np() { return document.documentElement.lang === 'ne'; }
function t(en, ne) { return np() ? ne : en; }
function f(x, d) { return x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
function fine(x) { return f(x, x >= 100 ? 1 : x >= 1 ? 2 : 4); }
function mode(name) { return document.querySelector('input[name="' + name + '"]:checked').value; }

// Read a field. A blank, zero, negative or too-large value stops the calculation with a clear message.
function get(id, o) {
  o = o || {};
  var box = $(id), raw = box.value.trim(), v = Number(raw), name = box.closest('label').firstChild.nodeValue.trim();
  if (raw === '' && o.optional && !box.validity.badInput) { box.removeAttribute('aria-invalid'); return null; }
  var bad = raw === '' || !isFinite(v) || v < 0 || (v === 0 && !o.zero) || (o.max && v > o.max) || (o.whole && v % 1);
  if (bad) {
    box.setAttribute('aria-invalid', 'true');
    throw new Error(o.max ? t('Enter ' + name.toLowerCase() + ' above 0 and up to ' + o.max + '.', name + ': ० भन्दा माथि र ' + o.max + ' सम्मको मान लेख्नुहोस्।')
      : o.whole ? t('Enter a whole number of piers, 0 or more.', name + ': ० वा सोभन्दा माथिको पूर्ण सङ्ख्या लेख्नुहोस्।')
      : t('Enter ' + name.toLowerCase() + ' above 0.', name + ': ० भन्दा माथिको मान लेख्नुहोस्।'));
  }
  box.removeAttribute('aria-invalid');
  return v;
}
function power(kw) { return kw >= 1000 ? fine(kw / 1000) + ' MW' : fine(kw) + ' kW'; }

var TOOLS = {
  hydro: function () {
    var m = mode('hydroMode'), P = m === 'p' ? 0 : get('hP') * 1000, Q = m === 'q' ? 0 : get('hQ'), H = m === 'h' ? 0 : get('hH');
    var e = get('hE', { max: 100 }) / 100, pf = get('hF', { max: 100 }) / 100, rate = get('hT', { optional: true }), out;
    if (m === 'p') { P = G * Q * H * e; out = [t('Power', 'विद्युत क्षमता'), power(P)]; }
    else if (m === 'q') { Q = P / (G * H * e); out = [t('Flow needed', 'चाहिने प्रवाह'), fine(Q) + ' m³/s']; }
    else { H = P / (G * Q * e); out = [t('Net head needed', 'चाहिने खुद हेड'), fine(H) + ' m']; }
    var kwh = P * 8760 * pf, rows = [[t('Energy in a year', 'वार्षिक ऊर्जा'), kwh >= 1e6 ? fine(kwh / 1e6) + ' GWh' : fine(kwh / 1e3) + ' MWh']];
    if (rate !== null) rows.push([t('Income in a year', 'वार्षिक आम्दानी'), 'NPR ' + (kwh * rate >= 1e6 ? fine(kwh * rate / 1e6) + t(' million', ' मिलियन') : f(kwh * rate, 0))]);
    if (m !== 'p') rows.push([t('Power', 'विद्युत क्षमता'), power(P)]);
    return { out: out, rows: rows };
  },
  car: function () {
    var Q = get('cQ'), Ag = get('cG'), Au = get('cU'), n = get('cN'), r = Au / Ag;
    return { out: [t('Flow at your site', 'तपाईंको स्थानको प्रवाह'), fine(Q * Math.pow(r, n)) + ' m³/s'], rows: [[t('Area ratio', 'क्षेत्रफल अनुपात'), f(r, 3)]],
      warn: r < 0.5 || r > 1.5 ? t('The area ratio is outside 0.5 to 1.5, so treat this result with care.', 'क्षेत्रफल अनुपात ०.५ देखि १.५ भन्दा बाहिर छ, त्यसैले यो नतिजा सावधानीपूर्वक प्रयोग गर्नुहोस्।') : '' };
  },
  weir: function () {
    var m = mode('weirMode'), L = get('wL'), C = get('wC', { max: 1.5 }), N = get('wN', { zero: true, whole: true }), k = 2 * (N * Number($('wKp').value) + Number($('wKa').value));
    var flow = function (h) { return WEIR * C * (L - k * h) * Math.pow(h, 1.5); }, H, Q, steps = 0;
    var top = k ? 0.6 * L / k : Infinity;   // beyond this head the shrinking length would cut the flow
    if (m === 'q') {
      H = get('wH');
      if (H > top) throw new Error(t('The head is too large for this crest length.', 'यो क्रेस्ट लम्बाइका लागि हेड धेरै ठूलो भयो।'));
      Q = flow(H);
    } else {
      Q = get('wQ'); 
      if (k && Q > flow(top)) throw new Error(t('This crest is too short for that flow. Make it longer.', 'यो प्रवाहका लागि क्रेस्ट छोटो भयो। लम्बाइ बढाउनुहोस्।'));
      var lo = 0, hi = k ? top : Math.pow(Q / (WEIR * C * L), 2 / 3) * 2;
      for (; steps < 200 && hi - lo > 1e-9 * hi; steps++) { H = (lo + hi) / 2; if (flow(H) < Q) lo = H; else hi = H; }
      H = (lo + hi) / 2;
    }
    var Le = L - k * H;
    return { out: m === 'q' ? [t('Flow over the weir', 'वियरमाथिको प्रवाह'), fine(Q) + ' m³/s'] : [t('Head needed', 'चाहिने हेड'), f(H, 3) + ' m'],
      rows: [[t('Effective length', 'प्रभावकारी लम्बाइ'), f(Le, 2) + ' m'], [t('Flow per metre of crest', 'प्रति मिटर क्रेस्ट प्रवाह'), fine(Q / Le) + ' m²/s'], [t('Critical depth', 'क्रिटिकल गहिराइ'), f(Math.pow(Q * Q / (Le * Le * G), 1 / 3), 2) + ' m']] };
  }
};
var last = {};
function line(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; }
function draw(id) {
  var form = $(id + 'Form'), box = $(id + 'Out'), pick = form.querySelector('input[type=radio]:checked'), copy = document.querySelector('[data-copy=' + id + ']');
  if (pick) form.querySelectorAll('[data-not]').forEach(function (l) { l.hidden = l.dataset.not === pick.value; });
  form.querySelectorAll('[aria-invalid]').forEach(function (e) { e.removeAttribute('aria-invalid'); });
  box.textContent = '';
  try {
    var r = TOOLS[id]();
    box.append(line('p', 'what', r.out[0]), line('p', 'ans', r.out[1]));
    var ul = line('ul', '', '');
    r.rows.forEach(function (x) { var li = document.createElement('li'); li.append(line('span', '', x[0]), line('b', '', x[1])); ul.append(li); });
    box.append(ul);
    if (r.warn) box.append(line('p', 'warn', r.warn));
    last[id] = [r.out].concat(r.rows).map(function (x) { return x.join(': '); }).join('\n');
    copy.disabled = false;
  } catch (e) { box.append(line('p', 'warn', e.message)); last[id] = ''; copy.disabled = true; }
}
function inputs(id) {
  return [].slice.call($(id + 'Form').querySelectorAll('input[type=number],select')).filter(function (e) { return !e.closest('[hidden]'); })
    .map(function (e) { var u = e.parentNode.querySelector('i'); return e.closest('label').firstChild.nodeValue.trim() + ': ' + (e.tagName === 'SELECT' ? e.selectedOptions[0].text : e.value ? e.value + (u && u.textContent ? ' ' + u.textContent : '') : '-'); }).join('\n');
}
Object.keys(TOOLS).forEach(function (id) {
  var form = $(id + 'Form');
  form.addEventListener('input', function () { draw(id); });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  document.querySelector('[data-reset=' + id + ']').addEventListener('click', function () { form.reset(); draw(id); });
  document.querySelector('[data-copy=' + id + ']').addEventListener('click', function () {
    var b = this, done = function (ok) { var w = b.textContent; b.textContent = ok ? t('Copied', 'कपी भयो') : t('Could not copy', 'कपी भएन'); b.disabled = true; setTimeout(function () { b.textContent = w; b.disabled = !last[id]; }, 1500); };
    if (!navigator.clipboard) return done(false);
    navigator.clipboard.writeText(inputs(id) + '\n\n' + last[id]).then(function () { done(true); }, function () { done(false); });
  });
  draw(id);
});
document.addEventListener('langchange', function () { Object.keys(TOOLS).forEach(draw); });
})();
