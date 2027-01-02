/* Reading settings: bigger text, stronger contrast, still pages. Loaded first, so the page opens the way the reader chose. */
(function () {
'use strict';
var KEY = 'reading', root = document.documentElement, now = { size: 0, strong: 0, still: 0 };
try { var old = JSON.parse(localStorage.getItem(KEY)) || {}; now = { size: +old.size || 0, strong: +old.strong || 0, still: +old.still || 0 }; } catch (e) {}
function paint() { root.classList.toggle('big1', now.size === 1); root.classList.toggle('big2', now.size === 2); root.classList.toggle('strong', !!now.strong); root.classList.toggle('still-page', !!now.still); }
paint();
// The moving parts of this site all ask matchMedia if the reader wants less motion. Answer yes for them.
if (now.still && window.matchMedia) { var ask = window.matchMedia.bind(window); window.matchMedia = function (q) { return /prefers-reduced-motion:\s*reduce/.test(q) ? { matches: true, media: q, addEventListener: function () {}, removeEventListener: function () {}, addListener: function () {}, removeListener: function () {} } : ask(q); }; }
function t(en, ne) { return root.lang === 'ne' ? ne : en; }
addEventListener('DOMContentLoaded', function () {
  var foot = document.querySelector('footer .in'), btn = document.createElement('button'), box = document.createElement('dialog'); if (!foot) return;
  btn.type = 'button'; btn.id = 'readBtn'; box.id = 'readBox'; document.body.append(box); foot.insertBefore(btn, foot.children[1]);
  function words() { btn.textContent = t('Reading settings', 'पढ्ने सेटिङ'); if (box.open) draw(); }
  function row(head, name, opts) {
    var f = document.createElement('fieldset'), l = document.createElement('legend'); f.className = 'seg'; l.textContent = head; f.append(l);
    opts.forEach(function (o, i) { var a = document.createElement('label'), r = document.createElement('input'), b = document.createElement('b'); r.type = 'radio'; r.name = 'read-' + name; r.checked = now[name] === i; b.textContent = o; a.append(r, b); f.append(a);
      r.addEventListener('change', function () { var was = now.still; now[name] = i; try { localStorage.setItem(KEY, JSON.stringify(now)); } catch (e) {} paint(); if (was !== now.still) note.hidden = false; }); });
    return f;
  }
  var note = document.createElement('p');
  function draw() {
    box.textContent = ''; var h = document.createElement('h2'), c = document.createElement('button'), again = document.createElement('button'), act = document.createElement('p'); h.id = 'readHead'; h.textContent = t('Reading settings', 'पढ्ने सेटिङ'); box.setAttribute('aria-labelledby', 'readHead');
    note.className = 'note'; note.textContent = t('Movement changes when the page opens again.', 'पाना फेरि खोल्दा चाल बदलिन्छ।') + ' '; again.type = c.type = 'button'; again.className = 'link'; again.textContent = t('Open it again now', 'अहिले फेरि खोल्नुहोस्'); again.addEventListener('click', function () { location.reload(); }); note.append(again);
    c.className = 'btn'; c.textContent = t('Done', 'भयो'); c.addEventListener('click', function () { box.close(); }); act.className = 'btns'; act.append(c);
    box.append(h, row(t('Text size', 'अक्षरको आकार'), 'size', [t('Normal', 'सामान्य'), t('Bigger', 'ठूलो'), t('Biggest', 'सबैभन्दा ठूलो')]), row(t('Colours', 'रङ'), 'strong', [t('Normal', 'सामान्य'), t('Stronger contrast', 'बढी कन्ट्रास्ट')]), row(t('Movement', 'चाल'), 'still', [t('On', 'चालु'), t('Off', 'बन्द')]), note, act);
  }
  note.hidden = true;
  btn.addEventListener('click', function () { draw(); box.showModal(); }); box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
  document.addEventListener('langchange', words); words();
});
})();
