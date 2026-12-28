/* Civil engineering calculators with live drawings. Results update as you type. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var G = 9.81;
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
    throw new Error(o.max ? t('Enter ' + name.toLowerCase() + ' between 0 and ' + o.max + '.', name + ': ० देखि ' + o.max + ' सम्मको मान लेख्नुहोस्।')
      : o.whole ? t('Enter a whole number for ' + name.toLowerCase() + '.', name + ': पूर्ण सङ्ख्या लेख्नुहोस्।')
      : o.zero ? t('Enter ' + name.toLowerCase() + ', 0 or more.', name + ': ० वा सोभन्दा माथिको मान लेख्नुहोस्।')
      : t('Enter ' + name.toLowerCase() + ' above 0.', name + ': ० भन्दा माथिको मान लेख्नुहोस्।'));
  }
  box.removeAttribute('aria-invalid');
  return v;
}
// Smallest x where a rising function reaches the target.
function solve(fn, target, hi) {
  var lo = 0, mid;
  while (fn(hi) < target && hi < 1e6) hi *= 2;
  for (var k = 0; k < 200 && hi - lo > 1e-10 * hi; k++) { mid = (lo + hi) / 2; if (fn(mid) < target) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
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
    return { out: out, rows: rows, pic: function () {
      return [['path', 'gnd', 'M0 40H70L96 46 246 128H320V150H0Z'], ['path', 'wat', 'M0 28H70V40H0Z'], ['path', 'pipe', 'M70 36 96 42 232 118'], ['path', 'house', 'M228 102 250 90 272 102V128H228Z'], ['path', 'dim', 'M296 34V120M288 34h16M288 120h16M104 34H284'],
        ['text', '', 8, 20, 'Q = ' + fine(Q) + ' m³/s'], ['text', 'end', 286, 72, 'H = ' + fine(H) + ' m'], ['text', 'mid', 250, 145, power(P)]];
    } };
  },
  car: function () {
    var Q = get('cQ'), Ag = get('cG'), Au = get('cU'), n = get('cN'), r = Au / Ag;
    return { out: [t('Flow at your site', 'तपाईंको स्थानको प्रवाह'), fine(Q * Math.pow(r, n)) + ' m³/s'], rows: [[t('Area ratio', 'क्षेत्रफल अनुपात'), f(r, 3)]],
      warn: r < 0.5 || r > 1.5 ? t('The area ratio is outside 0.5 to 1.5, so treat this result with care.', 'क्षेत्रफल अनुपात ०.५ देखि १.५ भन्दा बाहिर छ, त्यसैले यो नतिजा सावधानीपूर्वक प्रयोग गर्नुहोस्।') : '',
      pic: function () {
        var m = Math.max(Ag, Au), a = 58 * Math.sqrt(Ag / m), b = 58 * Math.sqrt(Au / m), leaf = function (x, k) { return 'M' + x + ' ' + (62 + k) + 'C' + (x - k * 1.25) + ' ' + (62 + k * .3) + ' ' + (x - k * .9) + ' ' + (62 - k) + ' ' + x + ' ' + (62 - k) + 'S' + (x + k * 1.25) + ' ' + (62 + k * .3) + ' ' + x + ' ' + (62 + k) + 'Z'; };
        return [['path', 'gnd', leaf(85, a)], ['path', 'soft', leaf(235, b)], ['path', 'riv', 'M85 ' + (62 - a * .6) + 'V' + (62 + a)], ['path', 'riv', 'M235 ' + (62 - b * .6) + 'V' + (62 + b)],
          ['text', 'mid', 85, 142, t('Gauge ', 'मापन ') + fine(Ag) + ' km²'], ['text', 'mid', 235, 142, t('Site ', 'स्थान ') + fine(Au) + ' km²']];
      } };
  },
  weir: function () {
    var m = mode('weirMode'), L = get('wL'), C = get('wC', { max: 3 }), N = get('wN', { zero: true, whole: true }), k = 2 * (N * Number($('wKp').value) + Number($('wKa').value));
    var flow = function (h) { return C * (L - k * h) * Math.pow(h, 1.5); }, H, Q, steps = 0;
    var top = k ? 0.6 * L / k : Infinity;   // beyond this head the shrinking length would cut the flow
    if (m === 'q') {
      H = get('wH');
      if (H > top) throw new Error(t('The head is too large for this crest length.', 'यो क्रेस्ट लम्बाइका लागि हेड धेरै ठूलो भयो।'));
      Q = flow(H);
    } else {
      Q = get('wQ');
      if (k && Q > flow(top)) throw new Error(t('This crest is too short for that flow. Make it longer.', 'यो प्रवाहका लागि क्रेस्ट छोटो भयो। लम्बाइ बढाउनुहोस्।'));
      var lo = 0, hi = k ? top : Math.pow(Q / (C * L), 2 / 3) * 2;
      for (; steps < 200 && hi - lo > 1e-9 * hi; steps++) { H = (lo + hi) / 2; if (flow(H) < Q) lo = H; else hi = H; }
      H = (lo + hi) / 2;
    }
    var Le = L - k * H;
    return { out: m === 'q' ? [t('Flow over the weir', 'वियरमाथिको प्रवाह'), fine(Q) + ' m³/s'] : [t('Head needed', 'चाहिने हेड'), f(H, 3) + ' m'],
      rows: [[t('Effective length', 'प्रभावकारी लम्बाइ'), f(Le, 2) + ' m'], [t('Flow per metre of crest', 'प्रति मिटर क्रेस्ट प्रवाह'), fine(Q / Le) + ' m²/s'], [t('Crest shape (WES)', 'क्रेस्टको आकार (WES)'), 'y = ' + f(0.5 / Math.pow(H, 0.85), 3) + ' x^1.85']], pic: function () {
        var s = 26, d = 'M40 150V66', x, y;   // drawn in units of H, so the shape is always the true WES curve
        d += 'C40 56 50 52 60 52'; for (x = .1; (y = .5 * Math.pow(x, 1.85)) * s < 80; x += .1) d += 'L' + (60 + x * s * 1.6).toFixed(1) + ' ' + (52 + y * s * 1.6).toFixed(1);
        return [['path', 'wat', 'M0 20C40 20 60 22 84 34C120 52 140 86 168 128L172 150H0Z'], ['path', 'body', d + 'L190 150Z'], ['path', 'ink', 'M14 21V52M6 52h32'], ['text', 'end', 312, 40, 'H = ' + f(H, 2) + ' m'], ['text', 'end', 312, 60, 'Le = ' + f(Le, 2) + ' m'], ['text', 'end', 312, 80, 'Q = ' + fine(Q) + ' m³/s']];
      } };
  },
  penstock: function () {
    var Hg = get('pG'), Q = get('pQ'), D = get('pD'), L = get('pL'), K = get('pK', { zero: true }), e = Number($('pE').value) / 1000;
    var v = Q / (Math.PI * D * D / 4), Re = v * D / 1e-6, fr = Re < 2000 ? 64 / Re : 0.25 / Math.pow(Math.log10(e / (3.7 * D) + 5.74 / Math.pow(Re, 0.9)), 2);
    var vh = v * v / (2 * G), hf = fr * L / D * vh, hm = K * vh, net = Hg - hf - hm, lost = (hf + hm) / Hg * 100;
    if (net <= 0) throw new Error(t('The losses use up all the head. Try a larger pipe.', 'क्षतिले सबै हेड सकियो। ठूलो पाइप राखेर हेर्नुहोस्।'));
    netHead = { h: net, q: Q };
    return { out: [t('Net head', 'खुद हेड'), fine(net) + ' m'], rows: [[t('Friction loss', 'घर्षण क्षति'), fine(hf) + ' m'], [t('Bend and valve loss', 'मोड र भल्भ क्षति'), fine(hm) + ' m'], [t('Share of head lost', 'गुमेको हेडको अंश'), f(lost, 1) + ' %'], [t('Water speed', 'पानीको गति'), fine(v) + ' m/s'], [t('Friction factor f', 'घर्षण गुणाङ्क f'), f(fr, 4)]],
      warn: lost > 10 ? t('More than 10% of the head is lost. A larger pipe would save energy but cost more.', '१०% भन्दा बढी हेड गुमेको छ। ठूलो पाइपले ऊर्जा जोगाउँछ तर लागत बढाउँछ।') : v > 5 ? t('The water speed is above 5 m/s, which is high for a penstock.', 'पानीको गति ५ m/s भन्दा बढी छ, जुन पेनस्टकका लागि धेरै हो।') : '',
      pic: function () { var w = 300 * net / Hg; return [['rect', 'soft', 10, 50, w, 34], ['rect', 'house', 10 + w, 50, 300 - w, 34], ['path', 'dim', 'M10 104V116M310 104V116M10 110H310'], ['text', '', 10, 40, t('Net ', 'खुद ') + fine(net) + ' m'], ['text', 'end', 310, 40, t('Lost ', 'क्षति ') + fine(hf + hm) + ' m'], ['text', 'mid', 160, 136, t('Gross head ', 'कुल हेड ') + fine(Hg) + ' m']]; } };
  },
  runoff: function () {
    var A = get('rA'), C = get('rC', { max: 1 }), i = get('rI'), L = get('rL'), h = get('rH');
    if (h >= L) throw new Error(t('The drop must be smaller than the stream length.', 'उचाइको फरक खोलाको लम्बाइभन्दा कम हुनुपर्छ।'));
    var Q = C * i * A / 3.6, S = h / L, tc = 0.0195 * Math.pow(L, 0.77) * Math.pow(S, -0.385);
    return { out: [t('Peak flow', 'अधिकतम प्रवाह'), fine(Q) + ' m³/s'], rows: [[t('Time of concentration', 'सङ्केन्द्रण समय'), f(tc, 1) + ' min'], [t('Average stream slope', 'खोलाको औसत भिरालो'), f(S * 100, 2) + ' %']],
      warn: A > 25 ? t('This catchment is large for the rational method. Use a hydrograph or regional method.', 'यो जलाधार र्‍यासनल विधिका लागि ठूलो छ। हाइड्रोग्राफ वा क्षेत्रीय विधि प्रयोग गर्नुहोस्।') : '',
      pic: function () { return [['path', 'soft', 'M40 120 150 34 260 120Z'], ['path', 'dim', 'M40 20V120H310M150 34V120'], ['text', '', 158, 32, fine(Q) + ' m³/s'], ['text', 'mid', 150, 140, 'Tc = ' + f(tc, 1) + ' min'], ['text', 'end', 310, 140, t('Time', 'समय')]]; } };
  },
  channel: function () {
    var m = mode('channelMode'), b = get('mB', { zero: true }), z = get('mZ', { zero: true }), S = 1 / get('mS'), n = Number($('mN').value), y, Q;
    if (!b && !z) throw new Error(t('Enter a bottom width or a side slope.', 'तल्लो चौडाइ वा किनारको भिरालो लेख्नुहोस्।'));
    var area = function (d) { return (b + z * d) * d; }, rad = function (d) { return area(d) / (b + 2 * d * Math.sqrt(1 + z * z)); }, flow = function (d) { return d ? area(d) * Math.pow(rad(d), 2 / 3) * Math.sqrt(S) / n : 0; };
    if (m === 'q') { y = get('mY'); Q = flow(y); } else { Q = get('mQ'); y = solve(flow, Q, 1); }
    var A = area(y), v = Q / A, top = b + 2 * z * y, Fr = v / Math.sqrt(G * A / top);
    return { out: m === 'q' ? [t('Flow', 'प्रवाह'), fine(Q) + ' m³/s'] : [t('Water depth', 'पानीको गहिराइ'), f(y, 3) + ' m'], rows: [[t('Water speed', 'पानीको गति'), fine(v) + ' m/s'], [t('Flow area', 'प्रवाह क्षेत्रफल'), fine(A) + ' m²'], [t('Hydraulic radius', 'हाइड्रोलिक रेडियस'), f(rad(y), 3) + ' m'], [t('Froude number', 'फ्राउड नम्बर'), f(Fr, 2) + (Fr < 0.99 ? t(' (slow, subcritical)', ' (सबक्रिटिकल)') : Fr > 1.01 ? t(' (fast, supercritical)', ' (सुपरक्रिटिकल)') : t(' (critical)', ' (क्रिटिकल)'))]],
      pic: function () { return section(b, y, z, true, 'y = ' + f(y, 2) + ' m'); } };
  },
  beam: function () {
    var L = get('bL'), w = get('bW', { zero: true }), P = get('bP', { zero: true }), E = get('bE') * 1000, b = get('bB') / 1000, d = get('bD') / 1000;
    if (!w && !P) throw new Error(t('Enter a uniform load or a point load.', 'समान भार वा बिन्दु भार लेख्नुहोस्।'));
    var EI = E * b * d * d * d / 12, M = w * L * L / 8 + P * L / 4, V = (w * L + P) / 2, x = (5 * w * Math.pow(L, 4) / 384 + P * Math.pow(L, 3) / 48) / EI;
    return { out: [t('Largest moment', 'अधिकतम मोमेन्ट'), fine(M) + ' kN·m'], rows: [[t('Largest shear', 'अधिकतम सियर'), fine(V) + ' kN'], [t('Deflection at midspan', 'बीचको झुकाइ'), fine(x * 1000) + ' mm'], [t('Span ÷ deflection', 'स्प्यान ÷ झुकाइ'), f(L / x, 0)]],
      warn: L / x < 250 ? t('The deflection is more than span ÷ 250, a common limit. Try a deeper beam.', 'झुकाइ सामान्य सीमा स्प्यान ÷ २५० भन्दा बढी छ। गहिरो बिम राखेर हेर्नुहोस्।') : '',
      pic: function () {
        var o = [['rect', 'body', 30, 42, 260, 14], ['path', 'house', 'M30 56 20 72H40ZM290 56 280 72H300Z']], k, u, d2 = 'M30 88';
        if (w) for (k = 0; k <= 10; k++) o.push(['path', 'dim', 'M' + (30 + k * 26) + ' 20V38m-3 -5 3 5 3-5']); if (w) o.push(['path', 'dim', 'M30 20H290']);
        if (P) o.push(['path', 'big', 'M160 4V38m-6-9 6 9 6-9']);
        for (k = 0; k <= 40; k++) { u = k / 40; d2 += 'L' + (30 + 260 * u).toFixed(1) + ' ' + (88 + 40 * (w * L * L * u * (1 - u) / 2 + P * L * Math.min(u, 1 - u) / 2) / M).toFixed(1); }
        return o.concat([['path', 'soft', d2 + 'Z'], ['text', 'mid', 160, 146, 'M = ' + fine(M) + ' kN·m']]);
      } };
  },
  concrete: function () {
    var V = get('oL') * get('oB') * get('oT'), p = $('oM').value.split(',').map(Number), waste = get('oW', { zero: true, max: 100 }) / 100, wc = get('oR', { max: 1 });
    var part = V * 1.54 * (1 + waste) / (1 + p[0] + p[1]), bags = part / (50 / 1440), sum = 1 + p[0] + p[1];
    return { out: [t('Cement, 50 kg bags', 'सिमेन्ट, ५० केजीका बोरा'), String(Math.ceil(bags - 1e-9))], rows: [[t('Exact cement', 'ठ्याक्कै सिमेन्ट'), f(bags, 2) + t(' bags', ' बोरा')], [t('Sand', 'बालुवा'), fine(part * p[0]) + ' m³'], [t('Aggregate', 'गिटी'), fine(part * p[1]) + ' m³'], [t('Water', 'पानी'), f(bags * 50 * wc, 0) + t(' litres', ' लिटर')], [t('Finished concrete', 'तयार कंक्रिट'), fine(V) + ' m³']],
      pic: function () { var a = 300 / sum, b = 300 * p[0] / sum; return [['rect', 'house', 10, 46, a, 46], ['rect', 'sand', 10 + a, 46, b, 46], ['rect', 'gnd', 10 + a + b, 46, 300 - a - b, 46], ['text', '', 10, 36, t('Cement', 'सिमेन्ट')], ['text', 'mid', 10 + a + b / 2, 112, t('Sand', 'बालुवा')], ['text', 'end', 310, 36, t('Aggregate', 'गिटी')]]; } };
  },
  steel: function () {
    var d = Number($('sD').value), n = get('sN', { whole: true }), L = get('sL'), rate = get('sR', { optional: true }), u = d * d / 162, W = u * n * L, rows = [[t('Weight per metre', 'प्रति मिटर तौल'), f(u, 3) + ' kg/m'], [t('Weight of one bar', 'एउटा डण्डीको तौल'), fine(u * L) + ' kg'], [t('Total length', 'जम्मा लम्बाइ'), fine(n * L) + ' m']];
    if (rate !== null) rows.push([t('Cost', 'लागत'), 'NPR ' + f(W * rate, 0)]);
    return { out: [t('Total weight', 'जम्मा तौल'), W >= 1000 ? f(W / 1000, 3) + t(' tonnes', ' टन') : fine(W) + ' kg'], rows: rows,
      pic: function () { var o = [], c = Math.min(n, 24), k, g = 25; for (k = 0; k < c; k++) o.push(['circle', 'body', 22 + (k % 12) * g, k < 12 ? 40 : 78, 3 + d * .27]); o.push(['text', 'mid', 160, 130, n + ' × ' + d + ' mm']); return o; } };
  },
  earth: function () {
    var b = get('eB', { zero: true }), d = get('eD'), z = get('eZ', { zero: true }), L = get('eL'), s = get('eS', { zero: true, max: 100 }) / 100, T = get('eT');
    if (!b && !z) throw new Error(t('Enter a bottom width or a side slope.', 'तल्लो चौडाइ वा किनारको भिरालो लेख्नुहोस्।'));
    var A = (b + z * d) * d, V = A * L;
    return { out: [t('Digging volume', 'खन्ने आयतन'), fine(V) + ' m³'], rows: [[t('Loose soil to carry', 'बोक्नुपर्ने खुकुलो माटो'), fine(V * (1 + s)) + ' m³'], [t('Truck trips', 'ट्रकका खेप'), f(Math.ceil(V * (1 + s) / T - 1e-9), 0)], [t('Cross-section area', 'क्रस-सेक्सन क्षेत्रफल'), fine(A) + ' m²'], [t('Width at the top', 'माथिल्लो चौडाइ'), fine(b + 2 * z * d) + ' m']],
      pic: function () { return section(b, d, z, false, 'd = ' + f(d, 2) + ' m'); } };
  },
  brick: function () {
    var L = get('wBL'), H = get('wBH'), th = Number($('wBT').value), hole = get('wBO', { zero: true }), m = Number($('wBM').value), w = 1 + get('wBW', { zero: true, max: 100 }) / 100;
    if (hole >= L * H) throw new Error(t('Doors and windows must be smaller than the wall.', 'ढोका र झ्यालको क्षेत्रफल गारोभन्दा सानो हुनुपर्छ।'));
    var A = L * H - hole, V = A * th, n = V / (0.24 * 0.12 * 0.065), mortar = V - n * 0.23 * 0.11 * 0.055, dry = mortar * 1.33 * w, bags = dry / (1 + m) / (50 / 1440);
    return { out: [t('Bricks', 'इँटा'), f(Math.ceil(n * w - 1e-9), 0)], rows: [[t('Cement, 50 kg bags', 'सिमेन्ट, ५० केजीका बोरा'), f(bags, 1)], [t('Sand', 'बालुवा'), fine(dry * m / (1 + m)) + ' m³'], [t('Wet mortar', 'भिजेको मसला'), fine(mortar) + ' m³'], [t('Wall volume', 'गारोको आयतन'), fine(V) + ' m³']],
      pic: function () {
        var k = Math.min(280 / L, 100 / H), W = L * k, h = H * k, x = 160 - W / 2, y = 112 - h, o = [['rect', 'sand', x, y, W, h]], c = '', q, z, rh = 10;
        for (q = 0; q * rh < h; q++) { c += 'M' + x + ' ' + (112 - q * rh) + 'h' + W; for (z = (q % 2 ? 11 : 22); z < W; z += 22) c += 'M' + (x + z) + ' ' + (112 - q * rh) + 'v' + -Math.min(rh, h - q * rh); }
        o.push(['path', 'ink', c]); if (hole) { var g = Math.sqrt(hole / (L * H)); o.push(['rect', 'hole', 160 - W * g / 2, 112 - h * g, W * g, h * g]); }
        return o.concat([['text', 'mid', 160, 138, fine(L) + ' × ' + fine(H) + ' m']]);
      } };
  },
  bearing: function () {
    var sq = $('gT').value === 's', B = get('gB'), D = get('gD', { zero: true }), c = get('gC', { zero: true }), p = get('gP', { zero: true, max: 45 }) * Math.PI / 180, g = get('gG'), F = get('gF');
    if (!c && !p) throw new Error(t('Enter a soil cohesion or a friction angle.', 'माटोको कोहेजन वा घर्षण कोण लेख्नुहोस्।'));
    var Nq = Math.exp(Math.PI * Math.tan(p)) * Math.pow(Math.tan(Math.PI / 4 + p / 2), 2), Nc = p ? (Nq - 1) / Math.tan(p) : Math.PI + 2, Ng = 2 * (Nq + 1) * Math.tan(p);
    var qu = c * Nc * (sq ? 1 + Nq / Nc : 1) + g * D * Nq * (sq ? 1 + Math.tan(p) : 1) + 0.5 * g * B * Ng * (sq ? 0.6 : 1), qa = qu / F;
    return { out: [t('Safe bearing capacity', 'सुरक्षित भार क्षमता'), f(qa, 0) + ' kPa'], rows: [[t('Ultimate capacity', 'अन्तिम क्षमता'), f(qu, 0) + ' kPa'], [sq ? t('Safe load on the footing', 'फुटिङमा सुरक्षित भार') : t('Safe load per metre', 'प्रति मिटर सुरक्षित भार'), f(qa * B * (sq ? B : 1), 0) + (sq ? ' kN' : ' kN/m')], ['Nc, Nq, Nγ', f(Nc, 1) + ', ' + f(Nq, 1) + ', ' + f(Ng, 1)]],
      warn: F < 2.5 ? t('A safety factor of 2.5 to 3 is usual for footings.', 'फुटिङका लागि सामान्यतया २.५ देखि ३ सुरक्षा गुणाङ्क राखिन्छ।') : '',
      pic: function () { return [['rect', 'gnd', 0, 40, 320, 110], ['rect', 'body', 148, 14, 24, 76], ['rect', 'body', 110, 82, 100, 16], ['path', 'big', 'M160 0V12'], ['path', 'dim', 'M240 40V98M234 40h12M234 98h12M110 108H210M110 103v10M210 103v10M118 134V118m-3 5 3-5 3 5M146 134V118m-3 5 3-5 3 5M174 134V118m-3 5 3-5 3 5M202 134V118m-3 5 3-5 3 5'], ['text', '', 250, 74, 'D = ' + fine(D)], ['text', '', 222, 124, 'B = ' + fine(B)]]; } };
  },
  wall: function () {
    var H = get('kH'), g = get('kG'), p = get('kP', { max: 45 }) * Math.PI / 180, q = get('kQ', { zero: true });
    var Ka = Math.pow(Math.tan(Math.PI / 4 - p / 2), 2), P1 = 0.5 * Ka * g * H * H, P2 = Ka * q * H, P = P1 + P2, M = P1 * H / 3 + P2 * H / 2;
    return { out: [t('Push per metre of wall', 'प्रति मिटर गारोमा चाप बल'), fine(P) + ' kN/m'], rows: [[t('Pressure coefficient Ka', 'चाप गुणाङ्क Ka'), f(Ka, 3)], [t('Pressure at the base', 'फेदको चाप'), fine(Ka * (g * H + q)) + ' kPa'], [t('Acts above the base', 'फेदबाट लाग्ने उचाइ'), fine(M / P) + ' m'], [t('Overturning moment', 'पल्टाउने मोमेन्ट'), fine(M) + ' kN·m/m']],
      pic: function () { var a = 100 * q / (g * H + q), y = 130 - 110 * (M / P) / H; return [['rect', 'gnd', 120, 20, 200, 130], ['path', 'body', 'M92 20H120V130H72Z'], ['path', 'soft', 'M124 20h' + a.toFixed(1) + 'L224 130H124Z'], ['path', 'big', 'M190 ' + y.toFixed(1) + 'H126m9-6-9 6 9 6'], ['path', 'dim', 'M56 20V130M50 20h12M50 130h12'], ['text', '', 4, 146, 'H = ' + fine(H)], ['text', '', 232, 124, f(Ka * (g * H + q), 1) + ' kPa']]; } };
  },
  land: function () {
    var A = get('lA') * Number($('lU').value), split = function (unit, parts, names) {   // whole units, with the last one kept to 2 decimals
      var small = Math.round(A / unit * 100) / 100, v = [], k; for (k = parts.length - 1; k >= 0; k--) { v.unshift(small % parts[k]); small = Math.floor(small / parts[k]); } v.unshift(small);
      return v.map(function (x, i) { return x ? f(x, i === v.length - 1 && x % 1 ? 2 : 0) + ' ' + names[i] : ''; }).filter(Boolean).join(' ') || '0';
    }, ft = A / 0.09290304;
    return { out: [t('Area', 'क्षेत्रफल'), f(A, A < 100 ? 2 : 1) + ' m²'], rows: [[t('Hill units', 'पहाडी एकाइ'), split(508.73704704 / 256, [16, 4, 4], [t('ropani', 'रोपनी'), t('aana', 'आना'), t('paisa', 'पैसा'), t('daam', 'दाम')])], [t('Terai units', 'तराई एकाइ'), split(6772.631616 / 400, [20, 20], [t('bigha', 'बिघा'), t('kattha', 'कट्ठा'), t('dhur', 'धुर')])], [t('Square feet', 'वर्ग फिट'), f(ft, ft < 100 ? 2 : 0)], [t('Hectares', 'हेक्टर'), f(A / 10000, 4)], [t('Acres', 'एकर'), f(A / 4046.8564224, 4)]],
      pic: function () { var s = Math.sqrt(A); return [['rect', 'gnd', 110, 10, 100, 100], ['path', 'dim', 'M110 120H210M110 115v10M210 115v10'], ['text', 'mid', 160, 66, f(A, 1) + ' m²'], ['text', 'mid', 160, 145, t('Same as a square ', 'बराबरको वर्ग ') + fine(s) + ' m']]; } };
  }
};
var netHead = null;
// Channel or trench cross-section, drawn to scale.
function section(b, y, z, water, label) {
  var h = water ? y * 1.25 : y, top = b + 2 * z * h, k = Math.min(240 / top, 90 / h), X = function (v) { return (150 + v * k).toFixed(1); }, Y = function (v) { return (122 - v * k).toFixed(1); };
  var o = [['path', 'gnd', 'M0 ' + Y(h) + 'H' + X(-top / 2) + 'L' + X(-b / 2) + ' 122H' + X(b / 2) + 'L' + X(top / 2) + ' ' + Y(h) + 'H320V150H0Z']];
  if (water) o.push(['path', 'wat', 'M' + X(-b / 2 - z * y) + ' ' + Y(y) + 'L' + X(-b / 2) + ' 122H' + X(b / 2) + 'L' + X(b / 2 + z * y) + ' ' + Y(y) + 'Z']);
  return o.concat([['path', water ? 'ink' : 'dim', 'M150 122V' + Y(y)], ['text', 'mid', 150, 142, 'b = ' + f(b, 2) + ' m, ' + label]]);
}
var NS = 'http://www.w3.org/2000/svg';
function paint(id, shapes) {
  var svg = $(id + 'Pic'); svg.textContent = ''; svg.classList.toggle('none', !shapes);
  (shapes || []).forEach(function (s) {
    var e = document.createElementNS(NS, s[0]), names = { path: ['d'], rect: ['x', 'y', 'width', 'height'], circle: ['cx', 'cy', 'r'], text: ['x', 'y'] }[s[0]];
    e.setAttribute('class', s[1]); names.forEach(function (n, i) { e.setAttribute(n, s[i + 2]); }); if (s[0] === 'text') e.textContent = s[4]; svg.appendChild(e);
  });
}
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
    copy.disabled = false; paint(id, r.pic && r.pic());
  } catch (e) { box.append(line('p', 'warn', e.message)); last[id] = ''; copy.disabled = true; paint(id, null); }
}
function inputs(id) {
  return [].slice.call($(id + 'Form').querySelectorAll('input[type=number],select')).filter(function (e) { return !e.closest('[hidden]'); })
    .map(function (e) { var u = e.parentNode.querySelector('i'); return e.closest('label').firstChild.nodeValue.trim() + ': ' + (e.tagName === 'SELECT' ? e.selectedOptions[0].text : e.value ? e.value + (u && u.textContent ? ' ' + u.textContent : '') : '-'); }).join('\n');
}
function copyText(b, text, usable) {
  if (b.dataset.busy) return; b.dataset.busy = 1;
  var w = b.textContent, done = function (ok) { b.textContent = ok ? t('Copied', 'कपी भयो') : t('Could not copy', 'कपी भएन'); b.disabled = true; setTimeout(function () { b.textContent = w; b.disabled = !usable(); delete b.dataset.busy; }, 1500); };
  if (!navigator.clipboard) return done(false);
  navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
}
// A link that opens a calculator with the same numbers. Only changed fields go in it.
function link(id) {
  var q = new URLSearchParams();
  $(id + 'Form').querySelectorAll('input,select').forEach(function (e) {
    if (e.type === 'radio') { if (e.checked && !e.defaultChecked) q.set(e.name, e.value); }
    else if (e.tagName === 'SELECT') { var d = e.querySelector('option[selected]') || e.options[0]; if (e.value !== d.value) q.set(e.id, e.value); }
    else if (e.value !== e.defaultValue) q.set(e.id, e.value);
  });
  return location.origin + location.pathname + (String(q) ? '?' + q : '') + '#' + id;
}
function plain() { if (location.search) history.replaceState(null, '', location.pathname + location.hash); }
(function () {   // fill in the numbers from a shared link
  var form = TOOLS[location.hash.slice(1)] && $(location.hash.slice(1) + 'Form'); if (!form) return;
  new URLSearchParams(location.search).forEach(function (v, k) {
    [].forEach.call(form.elements, function (e) {
      if (e.type === 'radio') { if (e.name === k && e.value === v) e.checked = true; }
      else if (e.id !== k) return;
      else if (e.tagName === 'SELECT') { if ([].some.call(e.options, function (o) { return o.value === v; })) e.value = v; }
      else e.value = v;
    });
  });
})();
Object.keys(TOOLS).forEach(function (id) {
  var form = $(id + 'Form');
  form.addEventListener('input', function () { draw(id); });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  document.querySelector('[data-reset=' + id + ']').addEventListener('click', function () { form.reset(); draw(id); plain(); });
  document.querySelector('[data-link=' + id + ']').addEventListener('click', function () { copyText(this, link(id), function () { return true; }); });
  document.querySelector('[data-copy=' + id + ']').addEventListener('click', function () { copyText(this, inputs(id) + '\n\n' + last[id], function () { return last[id]; }); });
  draw(id);
});

// Show one calculator at a time. The address keeps its name, so a link such as tools.html#weir opens it.
var tabs = [].slice.call(document.querySelectorAll('.tnav a'));
function open(first) {
  var id = location.hash.slice(1); if (!TOOLS[id]) { if (!first) return; id = 'hydro'; }
  Object.keys(TOOLS).forEach(function (k) { $(k).hidden = k !== id; });
  tabs.forEach(function (a) { var on = a.hash === '#' + id; if (on) { a.setAttribute('aria-current', 'true'); var box = a.closest('.tnav'); box.scrollLeft = a.offsetLeft - 20; if (box.scrollHeight > box.clientHeight + 4) box.scrollTop = a.offsetTop - box.clientHeight / 2; } else a.removeAttribute('aria-current'); });
  if (!first || location.hash) document.querySelector('.tlay').scrollIntoView();
}
addEventListener('hashchange', function () { plain(); open(false); });
open(true);
// On phones the robot steps aside while reading down, so it does not cover an answer. It returns on the way up.
var fabBtn = $('chatFab'), wasY = scrollY;
addEventListener('scroll', function () { if (Math.abs(scrollY - wasY) < 8) return; fabBtn.classList.toggle('away', scrollY > wasY && fabBtn.getAttribute('aria-expanded') !== 'true'); wasY = scrollY; }, { passive: true });
document.querySelectorAll('[data-print]').forEach(function (b) { b.addEventListener('click', function () { print(); }); });
var opened = null;
addEventListener('beforeprint', function () {   // show the formula on paper, and where the sheet came from
  var d = document.querySelector('.tool:not([hidden]) details'); opened = d.open ? null : d; d.open = true;
  $('psheet').textContent = 'bigyanbudha.com.np/tools.html · ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + t('For study and early checks only.', 'अध्ययन र प्रारम्भिक जाँचका लागि मात्र।');
});
addEventListener('afterprint', function () { if (opened) opened.open = false; });
$('useHead').addEventListener('click', function () {
  if (!last.penstock) return;
  document.querySelector('input[name=hydroMode][value=p]').checked = true;
  $('hH').value = netHead.h.toFixed(2); $('hQ').value = netHead.q; draw('hydro'); location.hash = 'hydro';
});
document.addEventListener('langchange', function () { Object.keys(TOOLS).forEach(draw); });
})();
