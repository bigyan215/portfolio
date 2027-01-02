/* Run the Upper Tawa plant: river flow in, power out. Figures are the ones on this page. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); }, pic = $('plantPic'); if (!pic) return;
// Exceedance % and flow (m3/s) at station 602, the same numbers as the flow-duration chart
var EX = [5,10,15,20,25,30,35,40,45,50,55,60,65,70,75,80,85,90,95,100], V = [14.86,11.60,9.88,8.34,7.08,5.82,4.73,3.72,2.96,2.50,2.12,1.81,1.61,1.43,1.32,1.19,1.09,0.99,0.88,0.46];
var QD = 3.72, HG = 169, HN = 159.51, EFF = .8643, UNIT = QD / 2;
function t(en, ne) { return document.documentElement.lang === 'ne' ? ne : en; }
function river(x) { var i = Math.max(0, Math.min(EX.length - 2, Math.floor(x / 5) - 1)), k = (x - EX[i]) / 5; return V[i] + (V[i + 1] - V[i]) * k; }
function run(x, left, units) {
  var q = river(x), keep = Math.min(left, q), use = Math.min(q - keep, UNIT * units), on = use <= 0 ? 0 : Math.min(units, use > UNIT + 1e-9 ? 2 : 1);
  var h = HG - (HG - HN) * Math.pow(use / QD, 2);   // pipe losses fall with the square of the flow
  return { q: q, keep: keep, use: use, spill: q - keep - use, on: on, h: h, mw: 9.81 * EFF * use * h / 1000 };
}
window.plantRun = run;
var NS = 'http://www.w3.org/2000/svg', f = function (v) { return v.toFixed(2); };
function paint() {
  var x = +$('plantX').value, left = +$('plantLeft').value, r = run(x, left, +$('plantUnits').value), days = Math.round(x / 100 * 365);
  $('plantDay').textContent = t(f(r.q) + ' m³/s or more on about ' + days + ' days a year', 'वर्षमा करिब ' + days + ' दिन ' + f(r.q) + ' m³/s वा बढी'); $('plantLeftV').textContent = f(left) + ' m³/s';
  var w = function (q) { return q <= 0 ? 0 : 3 + Math.sqrt(q) * 9; }, svg = '';
  svg += '<path class="hl" d="M0 96 90 34 170 74 300 12 410 84 520 46 640 110V300H0Z"/><path class="hd" d="M0 120H232L470 252H640V300H0Z"/>';
  svg += '<path class="rv" style="stroke-width:' + w(r.q) + '" d="M0 112H150"/><path class="rv" style="stroke-width:' + w(r.keep + r.spill) + '" d="M150 112C210 128 190 210 260 246S420 284 640 284"/>';
  svg += '<path class="wr" d="M143 92H157L168 130H143Z"/><path class="pp" d="M157 110H262L448 226"/>' + (r.use > 0 ? '<path class="pf" style="animation-duration:' + (2.6 - 1.7 * r.use / QD).toFixed(2) + 's" d="M157 110H262L448 226"/><path class="rv" style="stroke-width:' + w(r.use) + '" d="M520 252V284"/>' : '');
  svg += '<path class="hs" d="M440 196 490 172 540 196V256H440Z"/>';
  [0, 1].forEach(function (i) { var on = i < r.on, cx = 468 + i * 44; svg += '<g transform="translate(' + cx + ' 226)"><g class="tb' + (on ? ' on' : '') + '" style="animation-duration:' + (on ? 1.1 : 0) + 's"><circle r="15"/><path d="M0-15V15M-15 0H15M-10.600-10.600 10.600 10.600M-10.600 10.600 10.600-10.600"/></g></g>'; });
  var lit = Math.round(r.mw / 5.03 * 8); svg += '<path class="ln" d="M540 190 574 150H640"/>'; for (var i = 0; i < 8; i++) svg += '<path class="lamp' + (i < lit ? ' on' : '') + '" d="M' + (572 + (i % 4) * 17) + ' ' + (190 + (i > 3 ? 20 : 0)) + 'h11v12h-11z"/>';
  svg += '<text x="8" y="86">' + t('River', 'नदी') + ' ' + f(r.q) + '</text><text x="300" y="118">' + t('To the turbines', 'टर्बाइनमा') + ' ' + f(r.use) + '</text><text x="8" y="282">' + t('Stays in the river', 'नदीमै रहने') + ' ' + f(r.keep + r.spill) + '</text>';
  pic.innerHTML = svg;
  $('plantMW').textContent = f(r.mw) + ' MW';
  var rows = [[t('Turbines running', 'चलिरहेका टर्बाइन'), r.on + t(' of 2', ' / 2')], [t('Water to the turbines', 'टर्बाइनमा जाने पानी'), f(r.use) + ' m³/s'], [t('Extra water over the weir', 'वियरमाथिबाट जाने थप पानी'), f(r.spill) + ' m³/s'], [t('Net head', 'खुद हेड'), f(r.h) + ' m'], [t('Share of full power', 'पूर्ण क्षमताको भाग'), Math.round(r.mw / 5.03 * 100) + '%']];
  $('plantRows').textContent = ''; rows.forEach(function (x) { var li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = x[0]; b.textContent = x[1]; li.append(a, b); $('plantRows').append(li); });
  $('plantSay').textContent = !r.use ? t('The river has nothing to spare, so the plant stops.', 'नदीमा थप पानी छैन, त्यसैले विद्युतगृह रोकिन्छ।') : r.spill > .005 ? (+$('plantUnits').value === 1 ? t('One turbine can take only half the design flow. The rest stays in the river.', 'एउटा टर्बाइनले डिजाइन प्रवाहको आधा मात्र लिन्छ। बाँकी नदीमै रहन्छ।') : t('Full power. The turbines cannot take more, so the extra water runs over the weir.', 'पूर्ण क्षमता। टर्बाइनले योभन्दा बढी लिँदैन, त्यसैले थप पानी वियरमाथिबाट जान्छ।')) : r.on === 1 ? t('A dry day. One turbine takes all the water and the other rests.', 'सुक्खा दिन। एउटा टर्बाइनले सबै पानी लिन्छ, अर्को आराम गर्छ।') : t('Both turbines share the water, below full power.', 'दुवै टर्बाइनले पानी बाँड्छन्, पूर्ण क्षमताभन्दा कम।');
}
['plantX', 'plantLeft', 'plantUnits'].forEach(function (id) { $(id).addEventListener('input', paint); }); document.addEventListener('langchange', paint); paint();
})();
