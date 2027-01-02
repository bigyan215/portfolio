/* Word list: find a word, or test yourself with cards. The words themselves are in words.html. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); }, find = $('wFind'); if (!find) return;
function t(en, ne) { return document.documentElement.lang === 'ne' ? ne : en; }
var all = [].slice.call(document.querySelectorAll('.gloss>div')), count = $('wCount'), ten = function (n) { return document.documentElement.lang === 'ne' ? String(n).replace(/\d/g, function (d) { return '०१२३४५६७८९'[d]; }) : n; };
function sift() { var q = find.value.trim().toLowerCase(), n = 0; all.forEach(function (d) { var ok = !q || d.textContent.toLowerCase().indexOf(q) > -1; d.hidden = !ok; if (ok) n++; }); document.querySelectorAll('.glossary').forEach(function (s) { s.hidden = !s.querySelector('.gloss>div:not([hidden])'); }); count.textContent = n ? t(n + ' words', ten(n) + ' शब्द') : t('No word found. Try a shorter one.', 'शब्द भेटिएन। छोटो शब्द प्रयास गर्नुहोस्।'); }
find.addEventListener('input', sift);
// cards: words you miss come back until you know them
var pile = [], known = 0, total = 0, now = null;
function mix(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
function start() { pile = mix(all.slice()).slice(0, 10); known = 0; total = pile.length; next(); }
function next() { now = pile.shift() || null; card(false); }
function card(open) {
  var box = $('wCard'); box.textContent = ''; var np = document.documentElement.lang === 'ne', p = document.createElement('p'), act = document.createElement('p'); p.className = 'what'; act.className = 'btns';
  function btn(text, plain, fn) { var b = document.createElement('button'); b.type = 'button'; b.className = plain ? 'btn line' : 'btn'; b.textContent = text; b.addEventListener('click', fn); act.append(b); return b; }
  if (!total) { p.textContent = t('Ten words, in any order. Say the meaning to yourself, then turn the card.', 'दस शब्द, जुनसुकै क्रममा। अर्थ आफैँ भन्नुहोस्, अनि कार्ड पल्टाउनुहोस्।'); btn(t('Start', 'सुरु गर्नुहोस्'), 0, start); box.append(p, act); return; }
  if (!now) { var d = document.createElement('p'); d.className = 'ans'; d.textContent = t('All ten known', 'दसै शब्द थाहा भयो'); p.textContent = t('Well done.', 'स्याबास।'); btn(t('Ten more', 'थप दस'), 0, start); box.append(p, d, act); act.firstChild.focus(); return; }
  p.textContent = t(known + ' of ' + total + ' known', ten(total) + ' मध्ये ' + ten(known) + ' थाहा भयो'); var w = document.createElement('p'); w.className = 'ans'; w.textContent = now.querySelector(np ? '.np' : 'dt').textContent; box.append(p, w);
  if (open) { var o = document.createElement('p'), m = document.createElement('p'); o.className = 'other'; o.textContent = now.querySelector(np ? 'dt' : '.np').textContent; m.textContent = now.querySelector(np ? '.mne' : '.men').textContent; box.append(o, m); btn(t('I knew it', 'मलाई थाहा थियो'), 0, function () { known++; next(); }); btn(t('Show it again later', 'पछि फेरि देखाउनुहोस्'), 1, function () { pile.push(now); next(); }); }
  else btn(t('Turn the card', 'कार्ड पल्टाउनुहोस्'), 0, function () { card(true); });
  box.append(act); act.firstChild.focus({ preventScroll: true });
}
document.addEventListener('langchange', function () { sift(); card(false); }); sift(); card(false);
if (document.activeElement && $('wCard').contains(document.activeElement)) document.activeElement.blur();
})();
