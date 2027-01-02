/* Slide show of the project, for an interview or a class. Without this script the slides simply follow each other down the page. */
(function () {
'use strict';
var deck = document.getElementById('deck'); if (!deck) return;
var S = [].slice.call(deck.querySelectorAll('.slide')), at = 0, began = 0, $ = function (id) { return document.getElementById(id); };
function t(en, ne) { return document.documentElement.lang === 'ne' ? ne : en; }
function go(i, quiet) { at = Math.max(0, Math.min(S.length - 1, i)); S.forEach(function (s, k) { s.hidden = k !== at; }); $('showAt').textContent = (at + 1) + ' / ' + S.length; $('showPrev').disabled = !at; $('showNext').disabled = at === S.length - 1; $('showBar').style.width = (at + 1) / S.length * 100 + '%'; if (!quiet) { if (!began && at) began = Date.now(); history.replaceState(null, '', '#' + (at + 1)); } }
deck.classList.add('live'); $('showCtl').hidden = false; go((parseInt(location.hash.slice(1), 10) || 1) - 1, true);
$('showPrev').addEventListener('click', function () { go(at - 1); }); $('showNext').addEventListener('click', function () { go(at + 1); });
addEventListener('hashchange', function () { var n = parseInt(location.hash.slice(1), 10); if (n) go(n - 1, true); });
var full = $('showFull'), wide = false;
function label() { full.textContent = wide ? t('Leave full screen', 'पूरा पर्दाबाट बाहिर') : t('Full screen', 'पूरा पर्दा'); }
// iPhones have no full screen for pages, so there the slides fill the window instead
function fill(on) { wide = on; document.body.classList.toggle('showing', on); label(); }
full.addEventListener('click', function () { if (wide) { if (document.fullscreenElement) document.exitFullscreen(); fill(false); } else { fill(true); if (deck.requestFullscreen) deck.requestFullscreen().catch(function () {}); } });
document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && wide) fill(false); });
document.addEventListener('keydown', function (e) {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(e.target.nodeName)) return; var k = e.key;
  if (k === 'ArrowRight' || k === 'PageDown' || k === ' ' && e.target.nodeName !== 'BUTTON' && e.target.nodeName !== 'A') { go(at + 1); e.preventDefault(); } else if (k === 'ArrowLeft' || k === 'PageUp') { go(at - 1); e.preventDefault(); } else if (k === 'Home') { go(0); e.preventDefault(); } else if (k === 'End') { go(S.length - 1); e.preventDefault(); } else if (k === 'f' || k === 'F') full.click(); else if (k === 'Escape' && wide) fill(false);
});
var x0 = null, y0 = 0; deck.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
deck.addEventListener('touchend', function (e) { if (x0 === null) return; var d = e.changedTouches[0].clientX - x0, v = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(d) > 50 && Math.abs(d) > 1.5 * Math.abs(v)) go(at + (d < 0 ? 1 : -1)); });
function tick() { var s = began ? Math.floor((Date.now() - began) / 1000) : 0; $('showTime').textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); } setInterval(tick, 1000); tick();
$('showTime').addEventListener('click', function () { began = Date.now(); tick(); });
addEventListener('beforeprint', function () { S.forEach(function (s) { s.hidden = false; }); }); addEventListener('afterprint', function () { go(at, true); });
document.addEventListener('langchange', label); label();
})();
