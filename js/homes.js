/* What the plant's energy means for homes. Uses the energy figure of the study, 30.77 GWh a year. */
(function () {
'use strict';
var K = window.KIT, $ = K.$, t = K.t, f = K.f; if (!$('homePic')) return;
var YEAR = 30.77e6, MW = 5.03, THINGS = [['LED bulb', 'LED बत्ती', 9], ['Rice cooker', 'राइस कुकर', 700], ['Induction stove', 'इन्डक्सन चुलो', 2000], ['Electric bus charger', 'विद्युतीय बस चार्जर', 60000]];
function paint() {
  var k; try { k = K.num('hoK', 5, 2000); } catch (e) { $('homePic').textContent = ''; return K.fail($('homeOut'), e.message); }
  var w = +$('hoW').value, n = Math.floor(YEAR / (12 * k)), each = K.nice(n / 150), c = Math.round(n / each), cols = 20, rows = Math.ceil(c / cols), g = 640 / cols, s = ''; for (var i = 0; i < c; i++) { var x = i % cols * g + g / 2, y = Math.floor(i / cols) * 30 + 22; s += '<path class="hm" d="M' + (x - 9) + ' ' + y + 'l9-9 9 9v10h-18z"/><path class="lt" d="M' + (x - 3) + ' ' + (y + 2) + 'h6v6h-6z"/>'; }
  $('homePic').setAttribute('viewBox', '0 0 640 ' + (rows * 30 + 14)); $('homePic').innerHTML = s;
  K.show($('homeOut'), t('Homes supplied for a year', 'वर्षभर बिजुली पुग्ने घर'), f(n, 0), [[t('One small house in the picture is', 'चित्रको एउटा सानो घर बराबर'), f(each, 0) + t(' homes', ' घर')], [t('At full power, running at once', 'पूर्ण क्षमतामा एकैपटक चल्ने'), f(Math.floor(MW * 1e6 / w), 0)]], '');
}
window.homesFor = function (k) { return Math.floor(YEAR / (12 * k)); };
function names() { var s = $('hoW'), v = s.value || '700'; s.textContent = ''; THINGS.forEach(function (x) { var o = document.createElement('option'); o.value = x[2]; o.textContent = t(x[0], x[1]) + ' (' + (x[2] >= 1000 ? x[2] / 1000 + ' kW' : x[2] + ' W') + ')'; s.append(o); }); s.value = v; paint(); }
K.on(['hoK', 'hoW'], paint); document.addEventListener('langchange', names); names();
})();
