/* Check a water sample against Nepal's drinking water limits. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); }, form = $('waterForm'); if (!form) return;
function t(en, ne) { return document.documentElement.lang === 'ne' ? ne : en; }
// id, name, lowest, highest, unit, what it means when it is over
var L = [
  ['wPh', ['pH', 'pH'], 6.5, 8.5, '', ['Outside this range, water can eat pipes or leave scale, and chlorine works less well.', 'यो सीमाबाहिर पानीले पाइप खियाउन वा पत्र जमाउन सक्छ, र क्लोरिनले राम्रो काम गर्दैन।']],
  ['wEc', ['EC', 'EC'], 0, 1500, 'µS/cm', ['Much dissolved salt.', 'धेरै घुलित लवण।']],
  ['wTds', ['TDS', 'TDS'], 0, 1000, 'mg/L', ['Much dissolved matter. The water may taste salty or bitter.', 'धेरै घुलित पदार्थ। पानी नुनिलो वा तीतो हुन सक्छ।']],
  ['wTu', ['Turbidity', 'धमिलोपन'], 0, 5, 'NTU', ['Cloudy water protects germs from chlorine. Filter it first.', 'धमिलो पानीले जीवाणुलाई क्लोरिनबाट जोगाउँछ। पहिले छान्नुहोस्।']],
  ['wFe', ['Iron', 'फलाम'], 0, .3, 'mg/L', ['Brown stains and a metal taste. Air and a sand filter can remove much of it.', 'खैरो दाग र धातुको स्वाद। हावा खेलाएर बालुवा फिल्टरले धेरै हटाउन सक्छ।']],
  ['wNo', ['Nitrate', 'नाइट्रेट'], 0, 50, 'mg/L', ['Dangerous for babies. It often comes from sewage or fertiliser, and boiling does not remove it.', 'शिशुका लागि खतरनाक। यो प्रायः ढल वा मलबाट आउँछ, र उमालेर हट्दैन।']],
  ['wCl', ['Chloride', 'क्लोराइड'], 0, 250, 'mg/L', ['A salty taste. In the hills it can be a sign of sewage.', 'नुनिलो स्वाद। पहाडमा यो ढल मिसिएको सङ्केत हुन सक्छ।']],
  ['wHa', ['Hardness', 'कडापन'], 0, 500, 'mg/L', ['Scale in pots and pipes, and soap does not foam well.', 'भाँडा र पाइपमा पत्र जम्छ, साबुनको फिँज कम आउँछ।']],
  ['wAs', ['Arsenic', 'आर्सेनिक'], 0, .05, 'mg/L', ['A slow poison. Do not drink it. Boiling does not remove it.', 'बिस्तारै असर गर्ने विष। नपिउनुहोस्। उमालेर हट्दैन।']],
  ['wEco', ['E. coli', 'ई. कोलाई'], 0, 0, t('in 100 mL', '१०० mL मा'), ['Human or animal waste is in the water. Boil or treat it before drinking.', 'पानीमा मान्छे वा जनावरको मल मिसिएको छ। पिउनुअघि उमाल्नुहोस् वा शुद्ध गर्नुहोस्।']]
];
function judge(l, v) { return v < l[2] || v > l[3]; }
window.waterJudge = function (id, v) { return judge(L.filter(function (l) { return l[0] === id; })[0], v); };
function paint() {
  var out = $('waterOut'), n = 0, over = 0, bad = false, ul = document.createElement('ul'); ul.className = 'wrows'; out.textContent = '';
  L.forEach(function (l) {
    var box = $(l[0]), raw = box.value.trim(), v = +raw, wrong = box.validity.badInput || raw !== '' && (!isFinite(v) || v < 0 || l[0] === 'wPh' && v > 14); box.toggleAttribute('aria-invalid', false); if (wrong) { box.setAttribute('aria-invalid', 'true'); bad = true; return; } if (raw === '') return;
    n++; var no = judge(l, v), li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'), bar = document.createElement('i'), s = document.createElement('small'); if (no) { over++; li.className = 'over'; }
    a.textContent = t(l[1][0], l[1][1]) + ' ' + raw; b.textContent = no ? t('Outside the limit', 'सीमाबाहिर') : t('Within the limit', 'सीमाभित्र');
    var share = l[0] === 'wPh' ? v / 14 : l[3] ? Math.min(1, v / (l[3] * 1.5)) : v ? 1 : 0, from = l[0] === 'wPh' ? l[2] / 14 : 0, to = l[0] === 'wPh' ? l[3] / 14 : l[3] ? 1 / 1.5 : .03; bar.className = 'bar'; bar.setAttribute('aria-hidden', 'true'); bar.style.setProperty('--a', from * 100 + '%'); bar.style.setProperty('--b', to * 100 + '%'); bar.style.setProperty('--v', share * 100 + '%');
    var unit = l[0] === 'wEco' ? t('in 100 mL', '१०० mL मा') : l[4]; s.textContent = t('Limit: ', 'सीमा: ') + (l[0] === 'wPh' ? t('6.5 to 8.5', '६.५ देखि ८.५') : l[3] + ' ' + unit) + '. ' + (no ? t(l[5][0], l[5][1]) : l[0] === 'wAs' && v > .01 ? t('It is above the 0.01 mg/L guideline of the World Health Organization.', 'यो विश्व स्वास्थ्य सङ्गठनको ०.०१ mg/L मार्गदर्शनभन्दा माथि छ।') : '');
    li.append(a, b, bar, s); ul.append(li);
  });
  var p = document.createElement('p'), h = document.createElement('p'); p.className = 'what'; h.className = 'ans'; p.textContent = t('Result', 'नतिजा');
  if (bad) { h.className = 'warn'; h.textContent = t('Check the box with the red edge. It needs a number, 0 or more, and pH cannot be above 14.', 'रातो किनारा भएको कोठा हेर्नुहोस्। ० वा बढीको सङ्ख्या चाहिन्छ, र pH १४ भन्दा बढी हुँदैन।'); out.append(p, h); return; }
  if (!n) { h.className = ''; h.textContent = t('Type at least one reading.', 'कम्तीमा एउटा मापन लेख्नुहोस्।'); out.append(p, h); return; }
  h.textContent = over ? t(over + ' of ' + n + ' outside', n + ' मध्ये ' + over + ' सीमाबाहिर') : t('All ' + n + ' within', 'सबै ' + n + ' सीमाभित्र'); out.append(p, h, ul);
  if (!over && $('wEco').value.trim() === '') { var w = document.createElement('p'); w.className = 'warn'; w.textContent = t('E. coli was not tested, so this does not show that the water is safe to drink.', 'ई. कोलाई जाँचिएको छैन, त्यसैले यसले पानी पिउन सुरक्षित छ भन्ने देखाउँदैन।'); out.append(w); }
}
form.addEventListener('input', paint); form.addEventListener('submit', function (e) { e.preventDefault(); });
$('waterClear').addEventListener('click', function () { form.querySelectorAll('input').forEach(function (i) { i.value = ''; }); paint(); $('wPh').focus(); });
document.addEventListener('langchange', paint); paint();
})();
