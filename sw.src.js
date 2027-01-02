/* Keeps the site working without internet. build-offline.js writes sw.js from this file: edit this one, not sw.js.
   - Pages and the CV: the internet first, then the saved copy.
   - Everything else: the saved copy at once, and a fresh one is fetched quietly for next time.
   - The 3D video: only if the visitor saved it. Other websites are never touched. */
'use strict';
const VERSION = '__VERSION__', CORE = __CORE__;
const SITE = 'bb-site', VIDEO = 'bb-video', ROOT = new URL('./', self.location).pathname;

// One name for each page, whatever the address looks like: "/", "/index.html" and "/?x=1" are the same page.
const pageKey = url => { let p = url.pathname; if (p.endsWith('/')) p += 'index.html'; return url.origin + p; };
const isPage = (req, url) => req.mode === 'navigate' || /(\.html|\.pdf|\/)$/.test(url.pathname);

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const box = await caches.open(SITE);
    await Promise.all(CORE.map(async u => {
      const url = new URL(u, self.location), r = await fetch(url, { cache: 'no-cache' });
      if (!r.ok) throw new Error(u + ' ' + r.status);
      await box.put(isPage({}, url) ? pageKey(url) : url.href, r);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {   // drop old numbered copies such as site.js?v=1 when site.js?v=2 is here
    const box = await caches.open(SITE), now = new Map(CORE.map(u => { const x = new URL(u, self.location); return [x.pathname, x.href]; }));
    for (const r of await box.keys()) { const x = new URL(r.url), want = now.get(x.pathname); if (want && x.search && x.href !== want) await box.delete(r); }
    await self.clients.claim();
  })());
});

const keep = async (key, res) => { if (res.ok && res.status === 200 && res.type === 'basic' && !res.redirected) { try { await (await caches.open(SITE)).put(key, res.clone()); } catch (x) { /* storage is full: carry on without saving */ } } return res; };

async function page(req, url) {
  const key = pageKey(url), box = await caches.open(SITE), old = await box.match(key);
  const net = fetch(req).then(r => keep(key, r));
  if (!old) return net.catch(async () => await box.match(url.origin + url.pathname + '/index.html') || (req.mode === 'navigate' && await box.match(new URL('404.html', self.location).href)) || Response.error());
  // A weak signal can hang for a long time, so the saved copy is shown after 4 seconds.
  let t; const slow = new Promise(done => { t = setTimeout(() => done(old), 4000); });
  return Promise.race([net.then(r => r.status >= 500 ? old : r, () => old), slow]).finally(() => clearTimeout(t));
}

async function file(e, req, url) {
  const box = await caches.open(SITE), old = await box.match(url.href);
  const net = fetch(req).then(r => keep(url.href, r));
  if (old) { e.waitUntil(net.catch(() => {})); return old; }
  return net.catch(async () => await box.match(url.href, { ignoreSearch: true })
    || (/\.webp$/.test(url.pathname) && await box.match(url.href.replace(/\.webp(\?.*)?$/, '-s.webp'), { ignoreSearch: true }))   // the small picture is better than none
    || Response.error());
}

// Players ask for a video piece by piece, so cut the piece they want out of the saved file.
async function video(req, url) {
  const box = await caches.open(VIDEO), exact = await box.match(url.href);
  let hit = exact;
  if (!hit) { try { return await fetch(req); } catch (x) { hit = await box.match(url.href, { ignoreSearch: true }); if (!hit) return Response.error(); } }
  const all = await hit.blob(), m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || ''), head = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes' };
  if (!m || (!m[1] && !m[2])) return new Response(all, { headers: { ...head, 'Content-Length': all.size } });
  const from = m[1] ? +m[1] : Math.max(0, all.size - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], all.size - 1) : all.size - 1;
  if (from >= all.size || to < from) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${all.size}` } });
  return new Response(all.slice(from, to + 1, 'video/mp4'), { status: 206, headers: { ...head, 'Content-Range': `bytes ${from}-${to}/${all.size}`, 'Content-Length': to - from + 1 } });
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(ROOT) || url.pathname.startsWith(ROOT + 'api/')) return;
  if (/offline-files\.json$|\/sw\.js$/.test(url.pathname)) return;
  if (url.pathname.endsWith('.mp4')) return e.respondWith(video(req, url));
  e.respondWith(isPage(req, url) ? page(req, url) : file(e, req, url));
});
