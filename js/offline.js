/* Works without internet: saves the site on this device, shows when you are offline, installs the site as an app
   and keeps the 3D video if asked. Used by every page, Khaka included, so it brings its own styles. */
(function () {
'use strict';
var ROOT = new URL('../', document.currentScript.src).href, NET = /^https?:$/.test(location.protocol), CAN = NET && 'serviceWorker' in navigator && 'caches' in window;
function np() { return document.documentElement.lang === 'ne'; }
function t(en, ne) { return np() ? ne : en; }
function make(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function mb(n) { return (n / 1e6 < 10 ? (n / 1e6).toFixed(1) : Math.round(n / 1e6)) + ' MB'; }

var css = make('style'); css.textContent =
  '.ofl-say{position:fixed;left:16px;bottom:16px;z-index:35;display:flex;align-items:center;gap:6px;max-width:min(430px,calc(100vw - 110px));padding:4px 4px 4px 16px;background:#dff5f0;color:#052529;font:500 1rem/1.4 "IBM Plex Sans","IBM Plex Sans Devanagari",Mukta,system-ui,sans-serif;box-shadow:0 8px 28px #0007}' +
  '.ofl-say[hidden]{display:none}.ofl-say p{margin:0;padding:8px 0}.ofl-say button{flex:none;min-width:44px;min-height:44px;border:0;background:none;color:inherit;font:inherit;font-size:1.4rem;cursor:pointer}' +
  '.ofl{box-sizing:border-box;width:min(560px,calc(100vw - 28px));max-height:calc(100dvh - 28px);overflow:auto;padding:24px;border:1px solid #6fe3d6;background:#0b3a40;color:#dff5f0;color-scheme:dark;font:400 1rem/1.5 "IBM Plex Sans","IBM Plex Sans Devanagari",Mukta,system-ui,sans-serif}' +
  '.ofl::backdrop{background:#021416cc}.ofl h2{margin:0 0 8px;font:400 1.6rem/1.2 Saira,"IBM Plex Sans Devanagari",Mukta,sans-serif;color:inherit}.ofl p{margin:0;color:#a9cbc8}' +
  '.ofl ul{list-style:none;margin:20px 0 0;padding:0}.ofl li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 16px;align-items:center;padding:14px 0;border-top:1px solid #2a5f64}' +
  '.ofl b{display:block;font-weight:600;color:#dff5f0}.ofl button{min-height:44px;padding:0 18px;border:0;border-radius:0;background:#dff5f02e;color:#dff5f0;font:600 1rem/1.2 inherit;font-family:inherit;cursor:pointer}.ofl button.go{background:#ff7a3d;color:#21100a}.ofl button:hover{background:#dff5f0;color:#052529}.ofl button:disabled{opacity:.55;cursor:default}' +
  '.ofl progress{grid-column:1/-1;width:100%;height:8px;accent-color:#6fe3d6}.ofl progress[hidden]{display:none}.ofl .ok{color:#6fe3d6;font-weight:600}.ofl .end{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;margin-top:20px}.ofl .say{margin-top:12px;color:#dff5f0}.ofl .say:empty{display:none}' +
  '.ofl :focus-visible,.ofl-say :focus-visible{outline:3px solid #ff7a3d;outline-offset:2px}@media print{.ofl,.ofl-say{display:none!important}}';
document.head.appendChild(css);

/* ---------- a short message at the bottom left ---------- */
var say = make('div', 'ofl-say'), sayText = make('p'), sayX = make('button', '', '×'), sayT; say.hidden = true; sayText.setAttribute('role', 'status'); sayX.type = 'button'; sayX.setAttribute('aria-label', 'Close');
say.append(sayText, sayX); document.body.appendChild(say); sayX.addEventListener('click', function () { say.hidden = true; });
function tell(text, secs) { clearTimeout(sayT); say.hidden = false; sayText.textContent = text; sayT = setTimeout(function () { say.hidden = true; }, (secs || 7) * 1000); }

/* ---------- saving files ---------- */
var files = null, have = { site: false, more: false, big: false, video: false }, busy = {}, at = {};
async function list() { if (!files) { var r = await fetch(ROOT + 'offline-files.json', { cache: 'no-cache' }); if (!r.ok) throw new Error('list ' + r.status); files = await r.json(); try { localStorage.setItem('offline-files', JSON.stringify(files)); } catch (x) {} } return files; }
function known() { if (!files) try { files = JSON.parse(localStorage.getItem('offline-files')); } catch (x) {} return files; }
function marks() { try { return JSON.parse(localStorage.getItem('offline-marks')) || {}; } catch (x) { return {}; } }   // address -> content number of the copy we hold
function mark(u, h) { var m = marks(); if (h) m[u] = h; else delete m[u]; try { localStorage.setItem('offline-marks', JSON.stringify(m)); } catch (x) {} }
async function check() {
  if (!CAN) return; var box = await caches.open('bb-site'), m = marks(), f = known();
  have.site = !!(await box.match(ROOT + 'index.html')) && !!(await box.match(ROOT + 'khaka/index.html'));
  if (!f) return;
  var keys = new Set((await box.keys()).map(function (r) { return r.url; })), all = function (l) { return l.every(function (x) { return keys.has(new URL(x[0], ROOT).href); }); };
  have.more = all(f.more); have.big = all(f.big);
  have.video = !!(await (await caches.open('bb-video')).match(new URL(f.video[0], ROOT).href, { ignoreSearch: true })); have.oldVideo = have.video && m[f.video[0]] !== f.video[2];
}
async function pull(name, quiet) {   // download a list, four files at a time, skipping what is already here and unchanged
  if (busy[name]) return busy[name];
  return busy[name] = (async function () {
    try {
      var l = (await list())[name], box = await caches.open('bb-site'), m = marks(), total = 0, got = 0, next = 0, bad = 0;
      l.forEach(function (x) { total += x[1]; }); at[name] = 0; paint();
      await Promise.all([0, 1, 2, 3].map(async function () {
        while (next < l.length) {
          var x = l[next++], u = new URL(x[0], ROOT).href;
          try { if (m[x[0]] !== x[2] || !(await box.match(u))) { var r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); await box.put(u, r); mark(x[0], x[2]); } }
          catch (e) { if (e.name === 'QuotaExceededError') throw e; bad++; }
          got += x[1]; at[name] = got / total; paint();
        }
      }));
      if (bad) throw new Error(bad + ' files');
    } catch (e) { if (!quiet) { note.textContent = full(e) || t('The download stopped. Check your internet and press the button again. It carries on from where it stopped.', 'डाउनलोड रोकियो। इन्टरनेट जाँचेर बटन फेरि थिच्नुहोस्। रोकिएको ठाउँबाट सुरु हुन्छ।'); } }
    delete busy[name]; await check(); paint();
  })();
}
function full(e) { return e.name === 'QuotaExceededError' ? t('This device has no space left for it. Free some space and try again.', 'यो उपकरणमा ठाउँ पुगेन। केही ठाउँ खाली गरेर फेरि प्रयास गर्नुहोस्।') : ''; }
var stopVideo = null;
async function saveVideo() {
  if (busy.video) { stopVideo.abort(); return; }
  note.textContent = ''; busy.video = true; at.video = 0; stopVideo = new AbortController(); paint();
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    var v = (await list()).video, r = await fetch(new URL(v[0], ROOT).href + '&save=1', { signal: stopVideo.signal }), got = 0, parts = [], rd;
    if (!r.ok) throw new Error(r.status); rd = r.body.getReader();
    for (;;) { var c = await rd.read(); if (c.done) break; parts.push(c.value); got += c.value.length; at.video = Math.min(1, got / v[1]); paint(); }
    if (got !== v[1]) throw new Error('size');
    var box = await caches.open('bb-video'); for (var k of await box.keys()) await box.delete(k);
    await box.put(new URL(v[0], ROOT).href, new Response(new Blob(parts, { type: 'video/mp4' }), { headers: { 'Content-Type': 'video/mp4' } })); mark(v[0], v[2]);
  } catch (e) { if (e.name !== 'AbortError') note.textContent = full(e) || t('The video did not finish downloading. Check your internet and try again.', 'भिडियो पूरा डाउनलोड भएन। इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।'); }
  delete busy.video; await check(); paint();
}
async function dropVideo() { await caches.delete('bb-video'); if (files) mark(files.video[0]); await check(); paint(); }
async function saveBig() { note.textContent = ''; if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); await pull('more'); await pull('big'); }

/* ---------- the "Works offline" window ---------- */
var box = make('dialog', 'ofl'), h = make('h2'), lead = make('p'), ul = make('ul'), note = make('p', 'say'), end = make('div', 'end'), wipe = make('button'), shut = make('button', 'go'), rows = {}, ask = null, sure = false;
note.setAttribute('role', 'status'); wipe.type = shut.type = 'button'; end.append(wipe, shut); box.append(h, lead, ul, note, end); document.body.appendChild(box);
['site', 'big', 'video', 'app'].forEach(function (k) {
  var li = make('li'), d = make('div'), r = rows[k] = { li: li, b: make('b'), p: make('p'), go: make('button'), bar: make('progress') };
  r.go.type = 'button'; r.bar.max = 1; r.bar.hidden = true; d.append(r.b, r.p); li.append(d, r.go, r.bar); ul.appendChild(li);
});
rows.site.go.addEventListener('click', function () { note.textContent = ''; start(true); });
rows.big.go.addEventListener('click', saveBig);
rows.video.go.addEventListener('click', function () { if (!busy.video && have.video && !have.oldVideo) dropVideo(); else saveVideo(); });
rows.app.go.addEventListener('click', function () { if (ask) { ask.prompt(); ask.userChoice.then(function () { ask = null; paint(); }); } });
shut.addEventListener('click', function () { box.close(); }); box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
box.addEventListener('close', function () { sure = false; });
wipe.addEventListener('click', async function () {
  if (!sure) { sure = true; paint(); return; } sure = false; if (stopVideo) stopVideo.abort();
  await caches.delete('bb-site'); await caches.delete('bb-video'); try { localStorage.removeItem('offline-marks'); localStorage.setItem('offline-off', '1'); } catch (x) {}
  (await navigator.serviceWorker.getRegistrations()).forEach(function (r) { r.unregister(); });
  await check(); note.textContent = t('The saved copy is deleted. Your Khaka projects and field notes are still here.', 'सुरक्षित प्रति मेटियो। तपाईंका खाका परियोजना र फिल्ड टिपोट यहीँ छन्।'); paint();
});
var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ask = e; paint(); });
addEventListener('appinstalled', function () { ask = null; standalone = true; paint(); });
function row(k, title, text, button, on, main) { var r = rows[k], p = at[k === 'site' ? 'more' : k], b = busy[k === 'site' ? 'more' : k]; r.b.textContent = title; r.p.textContent = text; r.go.textContent = button || ''; r.go.hidden = !button; r.go.disabled = !on; r.go.className = main ? 'go' : ''; r.bar.hidden = !b; if (b) r.bar.value = p || 0; }
function paint() {
  var f = known(), off = !navigator.onLine, pc = function (k) { return Math.round((at[k] || 0) * 100) + '%'; };
  btns.forEach(function (b) { b.textContent = have.site ? t('Saved for offline', 'अफलाइनका लागि सुरक्षित') : t('Use without internet', 'इन्टरनेटबिना चलाउनुहोस्'); });
  films.forEach(function (b) { b.disabled = off && !have.video; b.textContent = busy.video ? t('Saving… ' + pc('video') + '. Stop', 'सुरक्षित हुँदै… ' + pc('video') + '। रोक्नुहोस्') : have.video && !have.oldVideo ? t('Video saved. Watch it without internet', 'भिडियो सुरक्षित भयो। इन्टरनेटबिना हेर्नुहोस्') : t('Save the video for offline', 'अफलाइनका लागि भिडियो सुरक्षित गर्नुहोस्') + (f ? ' (' + mb(f.video[1]) + ')' : ''); });
  if (!box.open) return;
  h.textContent = t('This site works without internet', 'यो साइट इन्टरनेटबिना चल्छ');
  lead.textContent = !CAN ? t('This browser cannot save the site. Open it in Chrome, Edge, Safari or Firefox, in a normal window.', 'यो ब्राउजरले साइट सुरक्षित गर्न सक्दैन। Chrome, Edge, Safari वा Firefox को सामान्य विन्डोमा खोल्नुहोस्।')
    : t('Open it once with internet and it saves itself on your device. After that every page, calculator and tool opens with no signal.', 'एक पटक इन्टरनेटसहित खोलेपछि यो तपाईंको उपकरणमा आफैँ सुरक्षित हुन्छ। त्यसपछि सिग्नल नभए पनि सबै पृष्ठ र उपकरण खुल्छन्।');
  ul.hidden = wipe.hidden = !CAN;
  row('site', t('Pages, calculators and tools', 'पृष्ठ, क्याल्कुलेटर र उपकरण'), busy.more ? t('Saving… ', 'सुरक्षित हुँदै… ') + pc('more') : have.site && have.more ? t('Saved on this device', 'यो उपकरणमा सुरक्षित छ') : have.site ? t('Saved. Small pictures are still to come.', 'सुरक्षित छ। साना तस्बिर आउन बाँकी छ।') : t('Not saved yet', 'अझै सुरक्षित छैन') + (f ? ', ' + mb(f.core + f.more.reduce(function (n, x) { return n + x[1]; }, 0)) : ''), have.site && have.more || busy.more ? '' : t('Save', 'सुरक्षित गर्नुहोस्'), !off, true);
  row('big', t('Full-size photos and maps', 'ठूला तस्बिर र नक्सा'), busy.big ? t('Saving… ', 'सुरक्षित हुँदै… ') + pc('big') : have.big ? t('Saved on this device', 'यो उपकरणमा सुरक्षित छ') : t('Smaller copies are used until you save these', 'यी सुरक्षित नगरेसम्म साना प्रति देखिन्छन्') + (f ? ', ' + mb(f.big.reduce(function (n, x) { return n + x[1]; }, 0)) : ''), have.big || busy.big ? '' : t('Save', 'सुरक्षित गर्नुहोस्'), !off && !busy.more);
  row('video', t('3D project video', 'आयोजनाको थ्रीडी भिडियो'), busy.video ? t('Saving… ', 'सुरक्षित हुँदै… ') + pc('video') : have.video ? have.oldVideo && !off ? t('Saved, but a newer one is ready', 'सुरक्षित छ, तर नयाँ भिडियो आएको छ') : t('Saved on this device', 'यो उपकरणमा सुरक्षित छ') : f ? mb(f.video[1]) + t(', better on Wi-Fi', ', वाइफाइमा गर्नु राम्रो') : '', busy.video ? t('Stop', 'रोक्नुहोस्') : have.video && !(have.oldVideo && !off) ? t('Delete', 'मेटाउनुहोस्') : t('Save', 'सुरक्षित गर्नुहोस्'), have.video || !off);
  row('app', t('Use it like an app', 'एप जस्तै चलाउनुहोस्'), standalone ? t('You are using the app now', 'तपाईं अहिले एप चलाउँदै हुनुहुन्छ') : ask ? t('Puts an icon on your home screen or desktop', 'होम स्क्रिन वा डेस्कटपमा आइकन राख्छ') : ios ? t('In Safari, press Share, then Add to Home Screen. Do this to keep it for good: Safari can clear a site you have not opened for 7 days.', 'Safari मा Share थिचेर Add to Home Screen छान्नुहोस्। ७ दिन नखोलेको साइट Safari ले मेटाउन सक्छ, त्यसैले यसो गर्नु राम्रो।') : t('Open your browser’s menu and choose Install or Add to Home screen', 'ब्राउजरको मेनुबाट Install वा Add to Home screen छान्नुहोस्'), ask && !standalone ? t('Install', 'राख्नुहोस्') : '', true, true);
  wipe.textContent = sure ? t('Yes, delete it', 'हो, मेटाउनुहोस्') : t('Delete the saved copy', 'सुरक्षित प्रति मेटाउनुहोस्'); wipe.hidden = !CAN || !have.site; shut.textContent = t('Done', 'भयो');
}
function open() { note.textContent = ''; box.showModal(); paint(); check().then(paint); if (CAN && navigator.onLine) list().then(check).then(paint, function () {}); }

/* ---------- buttons on the page ---------- */
var btns = [], films = [];
(function () {
  var foot = document.querySelector('footer .in') || document.querySelector('footer>div'); if (foot) { var b = make('button'); b.type = 'button'; b.id = 'offBtn'; b.addEventListener('click', open); foot.insertBefore(b, foot.children[1] || null); btns.push(b); }
  document.querySelectorAll('[data-offline]').forEach(function (b) { b.addEventListener('click', open); });
  document.querySelectorAll('[data-save-video]').forEach(function (b) { b.hidden = !CAN; films.push(b); b.addEventListener('click', function () { if (!busy.video && have.video && !have.oldVideo) { var v = document.querySelector('video'); v.scrollIntoView({ block: 'center' }); v.play().catch(function () {}); } else { saveVideo(); if (!have.video) open(); } }); });
})();
document.addEventListener('langchange', paint);

/* ---------- with and without internet ---------- */
function state(first) {
  var off = !navigator.onLine; document.documentElement.classList.toggle('no-net', off);
  var g = !off && !first && document.querySelector('.map iframe'); if (g) g.src = g.src;   // load the Google map again once internet is back
  if (off) tell(t('You are offline. The saved pages and tools still work.', 'तपाईं अफलाइन हुनुहुन्छ। सुरक्षित पृष्ठ र उपकरण चल्छन्।')); else if (!first) tell(t('You are back online.', 'इन्टरनेट फेरि आयो।'), 4);
  paint();
}
addEventListener('online', function () { state(); }); addEventListener('offline', function () { state(); });
document.addEventListener('click', function (e) {   // a link to another website would only show an error page
  var a = e.target.closest && e.target.closest('a[href]'); if (!a || navigator.onLine || !/^https?:$/.test(a.protocol) || a.origin === location.origin) return;
  e.preventDefault(); tell(/mail\.google|whatsapp/.test(a.href) ? t('This needs internet. Without it you can call, or send an SMS from the contact form.', 'यसलाई इन्टरनेट चाहिन्छ। इन्टरनेटबिना फोन गर्न वा सम्पर्क फारामबाट SMS पठाउन सकिन्छ।') : t('This link goes to another website, so it needs internet.', 'यो लिङ्क अर्को वेबसाइटको हो, त्यसैले इन्टरनेट चाहिन्छ।'));
}, true);

async function start(asked) {
  if (!CAN) return; try { if (asked) localStorage.removeItem('offline-off'); else if (localStorage.getItem('offline-off')) return; } catch (x) {}
  try { await navigator.serviceWorker.register(ROOT + 'sw.js', { scope: new URL(ROOT).pathname }); await navigator.serviceWorker.ready; } catch (x) { if (asked) { note.textContent = t('Could not save the site. Check your internet and try again.', 'साइट सुरक्षित गर्न सकिएन। इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।'); } return; }
  await check(); paint(); if (!navigator.onLine) return;
  var c = navigator.connection || {}; if (!asked && (c.saveData || /2g/.test(c.effectiveType || ''))) return;   // on a slow or limited connection, wait to be asked
  await pull('more', !asked); var m = marks(); if (have.big && files && files.big.some(function (x) { return m[x[0]] !== x[2]; })) pull('big', true);
}
window.siteOffline = { open: open, tell: tell, ready: function () { return have; } };
check().then(paint, function () {}); state(true);
if (document.readyState === 'complete') start(); else addEventListener('load', function () { setTimeout(start, 1200); });
})();
