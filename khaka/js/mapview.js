/* The map on the screen: opens a PDF or photo, moves and zooms it, and takes the corners. Nothing is sent anywhere. */
const mapStore = { // the last map of each project stays in this browser, so the corners still fit after a reload
  db: () => new Promise((ok, no) => { const r = indexedDB.open('khaka-maps', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }),
  async do(mode, f) { try { const d = await this.db(); return await new Promise((ok, no) => { const t = d.transaction('f', mode), q = f(t.objectStore('f')); t.oncomplete = () => { d.close(); ok(q.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }); } catch { return null; } },
  get(k) { return this.do('readonly', s => s.get(k)); }, put(k, file) { return this.do('readwrite', s => s.put({ name: file.name, blob: file }, k)); }, drop(k) { return this.do('readwrite', s => s.delete(k)); }
};
const digits = s => s.replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d));
const mapSrc = {}; // open maps of this visit, by project
const blank = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/* Each map can draw any part of itself: paint(canvas, pixels per unit, left, top) */
const practiceMap = { kind: 'sample', name: '', words: [[101, 46, 64], [102, 97, 61], [103, 149, 58], [104, 211, 54], [105, 46, 127], [106, 98, 123], [107, 158, 121], [108, 217, 115]].map(([t, x, y]) => ({ t: '' + t, x, y })), W: 260, H: 180, pages: 1, async paint(c, s, ox, oy, bare) {
  const g = c.getContext('2d'), L = (p, w = .35, close) => { g.beginPath(); p.forEach((a, i) => g[i ? 'lineTo' : 'moveTo'](...a)); if (close) g.closePath(); g.lineWidth = w; g.stroke(); }, T = (t, x, y, z = 5) => { if (bare) return; g.font = `${z}px Mukta,sans-serif`; g.fillText(t, x, y); };
  g.fillStyle = '#fbf8ee'; g.fillRect(0, 0, c.width, c.height); g.setTransform(s, 0, 0, s, -ox * s, -oy * s); g.strokeStyle = g.fillStyle = '#26221d'; g.textAlign = 'center'; L([[6, 6], [254, 6], [254, 174], [6, 174]], .6, 1);
  L([[20, 38], [71, 36], [119, 34], [176, 30], [240, 27]]); L([[22, 90], [73, 86], [122, 82], [180, 79], [243, 75]]); L([[20, 38], [22, 90]]); L([[71, 36], [73, 86]]); L([[119, 34], [122, 82]]); L([[176, 30], [180, 79]]); L([[240, 27], [243, 75]]);
  L([[22, 102], [74, 98], [123, 94], [181, 91], [244, 87]]); L([[22, 102], [26, 146], [60, 152], [98, 147], [142, 150], [190, 141], [247, 138], [244, 87]]); L([[74, 98], [70, 122], [60, 152]]); L([[123, 94], [130, 120], [142, 150]]); L([[181, 91], [190, 141]]);
  [['101', 46, 65], ['102', 97, 62], ['103', 149, 59], ['104', 211, 55], ['105', 46, 128], ['106', 98, 124], ['107', 158, 122], ['108', 217, 116]].forEach(a => T(...a)); T('Road (बाटो)', 132, 90.5, 4); T('Practice map, made up. Scale 1:500', 130, 167, 5);
} };
async function openMap(file, pg = 1) {
  const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (!pdf) { let b; try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw Error('This file could not be opened. Use a PDF, JPG or PNG.'); } return { kind: 'img', name: file.name, file, W: b.width, H: b.height, pages: 1, async paint(c, s, ox, oy) { const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(b, -ox * s, -oy * s, b.width * s, b.height * s); }, close: () => b.close() }; }
  let lib; try { lib = await import(new URL('lib/pdf.min.mjs', document.baseURI).href); } catch { throw Error('The PDF reader did not load. Check your internet and try again.'); }
  lib.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.mjs', document.baseURI).href;
  const task = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }); let doc;
  try { doc = await task.promise; } catch (e) { task.destroy(); throw Error(e?.name === 'PasswordException' ? 'This PDF has a password. Save a copy without one, then open that.' : 'This PDF could not be read. Try a photo or a fresh scan.'); }
  const src = { kind: 'pdf', name: file.name, file, pages: doc.numPages, close: () => task.destroy() };
  src.page = async n => { // a PDF says how big its paper is: 72 points to the inch
    const p = await doc.getPage(Math.min(Math.max(1, n), doc.numPages)), u = p.getViewport({ scale: 1 }), turned = p.rotate % 180 !== 0, pts = (turned ? p.view[3] - p.view[1] : p.view[2] - p.view[0]) * (p.userUnit || 1), mm = pts * 25.4 / 72 / u.width;
    let words = [], scale = ''; try { // numbers and the scale, when the PDF holds them as text
      (await p.getTextContent()).items.forEach(w => { const t = digits(w.str || '').trim(); if (!t) return; const [x, y] = u.convertToViewportPoint(w.transform[4] + w.width / 2, w.transform[5] + w.height * .35); words.push({ t, x: x * mm, y: y * mm }); });
      const all = [...new Set([...words.map(w => w.t).join('  ').matchAll(/(?:^|[^\d])1\s?:\s?(\d{1,3}(?:,\d{3})+|\d{3,5})(?!\d)/g)].map(m => +m[1].replace(/,/g, '')).filter(n => n >= 100 && n <= 20000))]; if (all.length === 1) scale = all[0];
    } catch { words = []; }
    // bare: the drawn lines only, without lettering or notes added on top, for finding a boundary
    return { pg: p.pageNumber, W: u.width * mm, H: u.height * mm, words: words.filter(w => /^\d{1,6}$/.test(w.t)), scale, paint: (c, s, ox, oy, bare) => { const g = c.getContext('2d'); if (bare) g.fillText = g.strokeText = () => {}; return p.render({ canvasContext: g, viewport: p.getViewport({ scale: s * mm, offsetX: -ox * s, offsetY: -oy * s }), background: '#fff', annotationMode: bare ? 0 : 1 }).promise; } };
  };
  try { Object.assign(src, await src.page(pg)); } catch { task.destroy(); throw Error('This page could not be read. Try a photo or a fresh scan.'); } return src;
}

function mapView(el, api) {
  el.innerHTML = `<div class="mbar"><label class="btn go" for="mfile">Open a map (PDF or photo)<input type="file" id="mfile" accept="application/pdf,.pdf,image/*"></label><form id="mfind" hidden><label for="mkit">Kitta number</label><input id="mkit" inputmode="numeric" maxlength="6" autocomplete="off"><button class="btn">Find it</button></form><span id="mpage" hidden><button type="button" class="btn" id="mprev" aria-label="Page before">‹</button><b></b><button type="button" class="btn" id="mnext" aria-label="Next page">›</button></span></div>
  <div class="mbar" role="group" aria-label="What a tap does">${[['corner', 'Mark corners'], ['find', 'Find the plot for me'], ['line', 'Known line'], ['tape', 'Measure a length']].map(([k, l]) => `<button type="button" class="btn" data-mode="${k}">${l}</button>`).join('')}</div>
  <p id="mhint" role="status"></p><div class="mwrap"><canvas id="mcan" tabindex="0" role="application" aria-label="Map. Arrow keys move the cross, Enter marks a point, plus and minus zoom."></canvas><div class="mzoom"><button type="button" class="btn" id="mout" aria-label="Zoom out">−</button><button type="button" class="btn" id="mfit" aria-label="Show the whole map">Fit</button><button type="button" class="btn" id="min" aria-label="Zoom in">+</button></div><p id="mbusy" hidden>Opening…</p></div>
  <div class="mbar"><button type="button" class="btn" id="mdone">Finish this plot</button><button type="button" class="btn" id="mnew">New plot</button><button type="button" class="btn" id="mdel">Remove this corner</button></div><ul id="mplots"></ul>`;
  const q = s => el.querySelector(s), can = q('#mcan'), g = can.getContext('2d'), key = api.key, dpr = () => Math.min(2, devicePixelRatio || 1);
  let src = null, base = null, baseS = 1, hi = null, k = 1, ox = 0, oy = 0, mode = 'corner', act = api.v().plots.length ? 1 : 0, open = false, sel = -1, tape = [], cross = null, loupe = null, job = 0, hiT, raf, fitted = false, seen = '';
  const v = api.v, live = () => el.isConnected && api.live(), pts = p => v().pts.filter(a => a.p === p), snap = n => Math.round(n * 1000) / 1000, toMap = (x, y) => [ox + x / k, oy + y / k], toScr = (x, y) => [(x - ox) * k, (y - oy) * k], size = () => [can.clientWidth, can.clientHeight];
  const busy = t => { const b = q('#mbusy'); b.hidden = !t; b.textContent = t || ''; };
  const per = () => NK.mpu(v()), len = d => per() ? `${(d * per()).toFixed(2)} m` : `${d.toFixed(1)} ${v().kind === 'img' ? 'px' : 'mm'}`;

  /* ----- Drawing ----- */
  const shown = () => src && (src.kind === v().kind && (src.kind === 'sample' || src.name === v().file) && src.pg == (src.kind === 'pdf' ? v().pg : src.pg));
  const pic = (c, K, X, Y) => { c.imageSmoothingQuality = 'high'; c.fillStyle = '#fff'; c.fillRect(-X * K, -Y * K, src.W * K, src.H * K); if (base) c.drawImage(base, -X * K, -Y * K, src.W * K, src.H * K); if (hi) c.drawImage(hi.c, (hi.x - X) * K, (hi.y - Y) * K, hi.w * K, hi.h * K); };
  function marks(c, K, X, Y) {
    const S = (x, y) => [(x - X) * K, (y - Y) * K], path = (p, close) => { c.beginPath(); p.forEach((a, i) => c[i ? 'lineTo' : 'moveTo'](...S(...a))); if (close) c.closePath(); }, line = (w, col) => { c.lineWidth = w + 3; c.strokeStyle = '#ffffffcc'; c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    const spot = (a, r, col, ring) => { c.beginPath(); c.arc(...S(...a), r, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = ring || '#fff'; c.stroke(); }, tag = (t, x, y, col = '#0f2529') => { c.font = '700 14px Mukta,sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#fff'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
    v().plots.forEach((r, i) => {
      const p = pts(i + 1).map(a => [a.x, a.y]), on = i + 1 === act, shut = p.length > 2 && !(on && open); if (!p.length) return; path(p, shut); if (p.length > 2) { c.fillStyle = on ? '#c0203a26' : '#0e6d7726'; c.fill(); } line(on ? 2.5 : 2, on ? '#c0203a' : '#0e6d77');
      if (on && open && p.length > 2) { c.setLineDash([6, 5]); path([p[p.length - 1], p[0]]); c.lineWidth = 2; c.strokeStyle = '#c0203a'; c.stroke(); c.setLineDash([]); }
      if (on && mode === 'corner') { if (shut) p.forEach((a, j) => { const b = p[(j + 1) % p.length]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) * K > 56) spot([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 4, '#fff', '#c0203a'); }); p.forEach((a, j) => spot(a, j === sel ? 9 : 6, '#c0203a', j === sel ? '#ffd23f' : '#fff')); }
      if (on && K === k) p.forEach((a, j) => { if (!shut && j === p.length - 1) return; const b = p[(j + 1) % p.length], A = S(...a), B = S(...b), L = Math.hypot(A[0] - B[0], A[1] - B[1]), d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (L > 84 && per()) { let nx = (B[1] - A[1]) / L, ny = (A[0] - B[0]) / L; const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2; if (NK.inside(p.map(z => S(...z)), mx + nx * 4, my + ny * 4)) { nx = -nx; ny = -ny; } const o = 13 + 22 * Math.abs(nx); tag(len(d), mx + nx * o, my + ny * o + 5); } });
      if (!on && shut && K === k) { const m = p.reduce((s, a) => [s[0] + a[0] / p.length, s[1] + a[1] / p.length], [0, 0]); tag(r.name || `Plot ${i + 1}`, ...S(...m), '#0b565e'); }
    });
    const ref = v().ref.map(a => [a.x, a.y]); if (v().how === 'line' && ref.length) { path(ref); line(3, '#b36b00'); ref.forEach(a => spot(a, 6, '#b36b00')); if (ref[1] && K === k) { const a = S(...ref[0]), b = S(...ref[1]); tag(+v().known > 0 ? `${v().known} m` : 'known line', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 10, '#7a4900'); } }
    if (tape.length) { path(tape); line(3, '#6a3fc4'); tape.forEach(a => spot(a, 5, '#6a3fc4')); }
  }
  function draw() {
    raf = 0; if (!live()) return; const [w, h] = size(), r = dpr(); if (can.width !== Math.round(w * r) || can.height !== Math.round(h * r)) { can.width = Math.round(w * r); can.height = Math.round(h * r); } g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); if (!shown()) return;
    pic(g, k, ox, oy); marks(g, k, ox, oy);
    const plus = (x, y, n) => [['#fff', 5], ['#0f2529', 2]].forEach(([c, t]) => { g.strokeStyle = c; g.lineWidth = t; g.beginPath(); g.moveTo(x - n, y); g.lineTo(x + n, y); g.moveTo(x, y - n); g.lineTo(x, y + n); g.stroke(); });
    if (cross) plus(...toScr(...cross), 13);
    if (loupe) { const R = Math.min(74, w / 4), [sx, sy] = toScr(...loupe), lx = sx < w / 2 ? w - R - 10 : R + 10, ly = R + 10, K = k * 3; g.save(); g.beginPath(); g.arc(lx, ly, R, 0, 7); g.clip(); g.fillStyle = '#dfe8e8'; g.fillRect(lx - R, ly - R, 2 * R, 2 * R); g.translate(lx, ly); pic(g, K, loupe[0], loupe[1]); g.restore(); g.beginPath(); g.arc(lx, ly, R, 0, 7); g.lineWidth = 3; g.strokeStyle = '#0c4f57'; g.stroke(); plus(lx, ly, 15); if (!loupe.drag) plus(sx, sy, 13); }
  }
  const redraw = () => { raf ||= requestAnimationFrame(draw); };
  const keepIn = () => { const [w, h] = size(); ox = Math.min(src.W - 40 / k, Math.max(40 / k - w / k, ox)); oy = Math.min(src.H - 40 / k, Math.max(40 / k - h / k, oy)); };
  const fitK = () => { const [w, h] = size(); return Math.min((w - 16) / src.W, (h - 16) / src.H); };
  const moved = () => { keepIn(); redraw(); clearTimeout(hiT); hiT = setTimeout(sharp, 220); };
  function fit() { if (!src) return; const [w, h] = size(); if (!w) return; k = fitK(); ox = src.W / 2 - w / 2 / k; oy = src.H / 2 - h / 2 / k; fitted = true; moved(); }
  function zoom(f, x, y) { if (!src) return; const [w, h] = size(); x ??= w / 2; y ??= h / 2; const [mx, my] = toMap(x, y), lo = fitK() * .6; k = Math.min(Math.max(lo, src.kind === 'img' ? 12 : 60), Math.max(lo, k * f)); ox = mx - x / k; oy = my - y / k; fitted = false; moved(); }
  const view = () => { const [w, h] = size(), x = Math.max(0, ox), y = Math.max(0, oy); return { x, y, w: Math.min(src.W, ox + w / k) - x, h: Math.min(src.H, oy + h / k) - y }; };
  async function part(b, s, bare) { const c = blank(b.w * s, b.h * s); await src.paint(c, s, b.x, b.y, bare); return c; }
  async function sharp() { // redraw only the part on the screen when it is zoomed past the first picture
    if (!live() || !shown() || k * dpr() < baseS * 1.1) { if (hi) { hi = null; redraw(); } return; } const me = ++job, from = src, b = view(); if (b.w <= 0 || b.h <= 0) return;
    try { const c = await part(b, Math.min(k * dpr(), Math.sqrt(5e6 / (b.w * b.h)))); if (me === job && from === src && live()) { hi = { c, ...b }; redraw(); } } catch { /* the first picture stays */ }
  }
  async function use(s) {
    const me = ++job, c = blank(1, 1); src = s; base = hi = null; busy('Drawing the map…'); baseS = Math.min(2400 / Math.max(s.W, s.H), Math.sqrt(4.5e6 / (s.W * s.H))); if (s.kind === 'img') baseS = Math.min(1, baseS);
    c.width = Math.round(s.W * baseS); c.height = Math.round(s.H * baseS); try { await s.paint(c, baseS, 0, 0); } catch { if (me === job) { busy(''); toast('This page could not be drawn. Try a photo or a fresh scan.'); } return; } if (src !== s || !live()) return; base = c; busy(''); bar(); fit();
  }

  /* ----- Which map belongs to these corners ----- */
  async function sync() {
    const t = v(), id = `${t.kind}|${t.file}|${t.pg}`; if (act > t.plots.length) { act = t.plots.length; open = false; } if (act && pts(act).length < 3) open = true; sel = Math.min(sel, pts(act).length - 1); bar(); redraw(); if (id === seen) return; seen = id; tape = []; open = act > 0 && pts(act).length < 3;
    if (t.kind === 'sample') { use(practiceMap); return; }
    let s = mapSrc[key]; if (!s || s.name !== t.file) { busy('Opening…'); const r = await mapStore.get(key); if (r?.name === t.file && r.blob) try { s = mapSrc[key] = await openMap(r.blob.name ? r.blob : new File([r.blob], r.name, { type: r.blob.type }), +t.pg); } catch { s = null; } else s = null; }
    if (!live() || seen !== id) return; if (!s) { src = base = null; redraw(); return busy(`Open “${t.file}” again to see the map. Your corners are still here.`); }
    if (s.kind === 'pdf' && s.pg !== +t.pg) Object.assign(s, await s.page(+t.pg)); if (seen === id) use(s);
  }
  async function load(file) {
    const t = v(); if (t.kind !== 'sample' && t.pts.length && !confirm('Open another map? The corners you marked on this one will be cleared.')) return;
    busy('Opening…'); let s; try { s = await openMap(file); } catch (e) { busy(shown() ? '' : 'No map is open.'); return toast(e.message); }
    if (!live()) return s.close?.(); mapSrc[key]?.close?.(); mapSrc[key] = s; mapStore.put(key, file); act = 0; open = false; sel = -1;
    api.reset(t => Object.assign(t, { kind: s.kind, file: s.name.slice(0, 200), pg: s.pg || 1, W: +s.W.toFixed(1), H: +s.H.toFixed(1), plots: [], pts: [], ref: [], how: s.kind === 'img' ? 'line' : 'scale', known: '', scale: s.scale || '' })); setMode(s.kind === 'img' ? 'line' : 'corner'); if (s.scale) toast(`Scale 1:${fmt(s.scale, 0)} read from the map. Check that it is right.`);
  }
  const turnPage = async d => { const n = +v().pg + d; if (!src?.page || n < 1 || n > src.pages) return; const s = await src.page(n), had = v().pts.length; act = 0; sel = -1; api.edit(t => Object.assign(t, { pg: n, W: +s.W.toFixed(1), H: +s.H.toFixed(1), plots: [], pts: [], ref: [] })); if (had) toast('Corners cleared for this page. Undo brings them back.'); };

  /* ----- Buttons and words ----- */
  function bar() {
    const t = v(), n = pts(act).length, line = t.how === 'line'; el.querySelectorAll('[data-mode]').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.mode === mode)); if (b.dataset.mode === 'line') b.hidden = !line; }); if (mode === 'line' && !line) return setMode('corner');
    q('#mfind').hidden = !(shown() && src.words?.length); q('#mpage').hidden = !(src?.pages > 1); q('#mpage b').textContent = `Page ${t.pg} of ${src?.pages || 1}`; q('#mprev').disabled = +t.pg < 2; q('#mnext').disabled = +t.pg >= (src?.pages || 1); q('#mdone').disabled = !(open && n > 2); q('#mnew').disabled = open && !n; q('#mdel').disabled = !(mode === 'corner' && sel >= 0 && n);
    const sheet = t.kind === 'pdf' ? ` This page is ${fmt(t.W, 0)} × ${fmt(t.H, 0)} mm.` : '';
    q('#mhint').textContent = mode === 'line' ? (t.ref.length < 2 ? 'Tap the two ends of a line you know the length of, such as a side with its length written on it.' : 'Type the real length of the orange line below the map. Tap again to mark a new line.')
      : mode === 'find' ? 'Tap on clear paper inside the plot. Then check every corner it finds.' : mode === 'tape' ? (tape.length > 1 ? `${len(tape.slice(1).reduce((s, a, i) => s + Math.hypot(a[0] - tape[i][0], a[1] - tape[i][1]), 0))} along the purple line. Tap to go on, or press “Measure a length” to start again.` : 'Tap two or more points to measure between them.')
        : open && n > 2 ? 'Tap the next corner. After the last one, press “Finish this plot”.' : open || !t.plots.length ? 'Zoom in and tap the corners in order. On a phone, hold your finger down to get a magnifier.' + sheet : 'Drag a red corner to move it, or a small white dot to add one. Tap outside to start another plot.' + sheet;
    const box = q('#mplots'), foc = document.activeElement?.closest?.('#mplots') && document.activeElement.id, K = per();
    box.innerHTML = t.plots.map((r, i) => { const p = pts(i + 1).map(a => [a.x, a.y]), A = p.length > 2 && K ? `${fmt(NK.area(p) * K * K, 1)} m²` : `${p.length} corner${p.length === 1 ? '' : 's'}`; return `<li class="${i + 1 === act ? 'on' : ''}"><button type="button" class="btn" id="ms${i}" data-plot="${i + 1}" aria-pressed="${i + 1 === act}">${esc(A)}</button><input id="mn${i}" data-name="${i}" maxlength="40" aria-label="Name of plot ${i + 1}" value="${esc(r.name)}"><button type="button" class="btn" id="mx${i}" data-drop="${i + 1}" aria-label="Delete ${esc(r.name || `plot ${i + 1}`)}">Delete</button></li>`; }).join(''); if (foc) document.getElementById(foc)?.focus();
  }
  function setMode(m) { mode = m; tape = []; loupe = null; if (m !== 'corner') sel = -1; bar(); redraw(); }
  const addPlot = t => { t.plots.push({ name: `Plot ${t.plots.length + 1}` }); act = t.plots.length; };
  const setPts = (t, p, list) => { t.pts = [...t.pts.filter(a => a.p !== p), ...list.map(a => ({ p, x: snap(a[0]), y: snap(a[1]) }))]; };
  const room = n => v().pts.length + n <= 3000 && v().plots.length < 60 || (toast('That is the most this page can hold.'), false);

  /* ----- Taps ----- */
  const near = (x, y, r, list) => { let b = -1, d = r; list.forEach((a, i) => { const s = toScr(...a), e = Math.hypot(s[0] - x, s[1] - y); if (e < d) { d = e; b = i; } }); return b; };
  function tap(x, y, m = toMap(x, y)) {
    if (!shown() || !base) return; if (m[0] < 0 || m[1] < 0 || m[0] > src.W || m[1] > src.H) return; const t = v();
    if (mode === 'line') return api.edit(t => { if (t.ref.length > 1) t.ref = []; t.ref.push({ x: snap(m[0]), y: snap(m[1]) }); });
    if (mode === 'tape') { tape.push(m); bar(); return redraw(); } if (mode === 'find') return search(m);
    const P = pts(act).map(a => [a.x, a.y]), hit = near(x, y, 16, P); if (open && P.length > 2 && hit === 0) return finish(); if (hit >= 0) { sel = hit; bar(); return redraw(); }
    if (!open) { for (let i = t.plots.length; i; i--) { const p = pts(i).map(a => [a.x, a.y]); if (p.length > 2 && NK.inside(p, ...m)) { act = i; sel = -1; bar(); return redraw(); } } }
    if (!room(1)) return; const all = t.pts.filter(a => a.p !== act).map(a => [a.x, a.y]), on = near(x, y, 9, all); if (on >= 0) m = all[on]; // a shared corner lands exactly on its neighbour
    api.edit(t => { if (!open) { addPlot(t); open = true; } t.pts.push({ p: act, x: snap(m[0]), y: snap(m[1]) }); sel = pts(act).length - 1; });
  }
  function finish() { open = false; sel = -1; bar(); redraw(); }
  async function search(m, kitta, times) {
    if (!shown() || !room(120)) return; busy('Looking for the boundary…'); await new Promise(r => setTimeout(r, 30)); const from = src;
    try {
      let r = {}, b, s; const big = Math.max(src.W, src.H);
      for (const half of [big / 24, big / 11, big / 5, big]) { // look close by first, then wider
        const x = Math.max(0, m[0] - half), y = Math.max(0, m[1] - half); b = { x, y, w: Math.min(src.W, m[0] + half) - x, h: Math.min(src.H, m[1] + half) - y }; s = Math.min(1500 / Math.max(b.w, b.h), src.kind === 'img' ? 1.5 : 20);
        const c = await part(b, s, true), w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
        if (!live() || from !== src) return; r = NK.find(a, w, h, (m[0] - b.x) * s, (m[1] - b.y) * s); if (r.pts || r.why === 'small' || r.why === 'dark') break;
      }
      if (!r.pts) { if (kitta) { const [w, h] = size(); k = Math.max(k, Math.min(w, h) / (big / 7)); ox = m[0] - w / 2 / k; oy = m[1] - h / 2 / k; fitted = false; moved(); } return toast(kitta ? `Here is ${kitta}. Its boundary is not clear enough, so mark the corners yourself.` : { open: 'The boundary has a gap. Mark the corners yourself.', small: 'Tap on clear paper inside the plot, not on a number.', dark: 'Tap on clear paper inside the plot.', messy: 'This boundary is not clear enough. Mark the corners yourself.' }[r.why]); }
      const list = r.pts.map(p => [b.x + (p[0] + .5) / s, b.y + (p[1] + .5) / s]), inIt = (src.words || []).filter(w => NK.inside(list, w.x, w.y)), name = kitta || (inIt.length === 1 ? inIt[0].t : ''), odd = NK.dented(list);
      api.edit(t => { if (!(open && act && !pts(act).length)) { if (open && pts(act).length < 3 && act) { t.pts = t.pts.filter(q => q.p !== act); } else addPlot(t); } if (name) t.plots[act - 1].name = `Kitta ${name}`; setPts(t, act, list); open = false; sel = -1; }); setMode('corner');
      if (kitta) { const X = list.map(a => a[0]), Y = list.map(a => a[1]), x0 = Math.min(...X), y0 = Math.min(...Y), dx = Math.max(...X) - x0, dy = Math.max(...Y) - y0, [w, h] = size(); k = Math.min(w / dx, h / dy) * .5; ox = x0 + dx / 2 - w / 2 / k; oy = y0 + dy / 2 - h / 2 / k; fitted = false; moved(); }
      toast(odd && !src.words?.length ? 'This shape has a dent. A number or stain may be touching the line, so compare it with the map before you use the area.' : `Found ${list.length} corners${times > 1 ? `. ${kitta} is written ${times} times here, and this is the first` : ''}. Check that it is the right plot and that each corner fits.`);
    } catch { toast('The boundary could not be read. Mark the corners yourself.'); } finally { if (live()) busy(''); }
  }

  /* ----- Fingers, mouse and keys ----- */
  const P = new Map(); let G = null, holdT; const at = e => { const r = can.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  can.addEventListener('pointerdown', e => {
    if (!shown() || e.button > 0) return; can.setPointerCapture(e.pointerId); const [x, y] = at(e); P.set(e.pointerId, [x, y]); cross = null; clearTimeout(holdT);
    if (P.size === 2) { if (G?.type === 'drag') drop(); const [a, b] = [...P.values()]; loupe = null; G = { type: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; return; } if (P.size > 2) return;
    const fat = e.pointerType === 'mouse' ? 11 : 22, t = v(); G = { type: 'tap', x, y, x0: x, y0: y };
    if (mode === 'corner' && act) { const L = pts(act).map(a => [a.x, a.y]), i = near(x, y, fat, L); if (i >= 0) { const s = toScr(...L[i]); G = { ...G, type: 'grab', i, dx: s[0] - x, dy: s[1] - y, L }; }
      else if (!open && L.length > 2) { const M = L.map((a, j) => { const b = L[(j + 1) % L.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1]) * k]; }), j = near(x, y, fat * .8, M); if (j >= 0 && M[j][2] > 56) { const s = toScr(M[j][0], M[j][1]); G = { ...G, type: 'grab', i: j + 1, add: 1, dx: s[0] - x, dy: s[1] - y, L: [...L.slice(0, j + 1), [M[j][0], M[j][1]], ...L.slice(j + 1)] }; } } }
    if (mode === 'line' && t.ref.length) { const L = t.ref.map(a => [a.x, a.y]), i = near(x, y, fat, L); if (i >= 0) { const s = toScr(...L[i]); G = { ...G, type: 'grab', ref: 1, i, dx: s[0] - x, dy: s[1] - y, L }; } }
    if (G.type === 'tap' && e.pointerType !== 'mouse' && mode !== 'find') holdT = setTimeout(() => { if (G?.type === 'tap') { G.type = 'aim'; aim(G.x, G.y); } }, 320);
  });
  const aim = (x, y) => { loupe = toMap(x, y - 46); redraw(); }; // the cross sits above the finger
  const drop = () => { const { i, L, ref } = G, m = L[i]; loupe = null; api.edit(t => { if (ref) t.ref = L.map(a => ({ x: snap(a[0]), y: snap(a[1]) })); else { const keep = act; setPts(t, keep, L); sel = i; } }); };
  can.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId) || !G) return; const [x, y] = at(e); P.set(e.pointerId, [x, y]);
    if (G.type === 'pinch') { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2; ox -= (cx - G.x) / k; oy -= (cy - G.y) / k; zoom(d / (G.d || 1), cx, cy); Object.assign(G, { d, x: cx, y: cy }); return; }
    if (G.type === 'aim') { G.x = x; G.y = y; return aim(x, y); } const far = Math.hypot(x - G.x0, y - G.y0) > (e.pointerType === 'mouse' ? 4 : 9);
    if (G.type === 'tap' && far) { clearTimeout(holdT); G.type = 'pan'; } if (G.type === 'grab' && far) G.type = 'drag';
    if (G.type === 'pan') { ox -= (x - G.x) / k; oy -= (y - G.y) / k; G.x = x; G.y = y; fitted = false; moved(); }
    if (G.type === 'drag') { const m = toMap(x + G.dx, y + G.dy); G.L[G.i] = [Math.min(src.W, Math.max(0, m[0])), Math.min(src.H, Math.max(0, m[1]))]; loupe = Object.assign([...G.L[G.i]], { drag: 1 }); const t = v(), pv = t.pts, rv = t.ref; if (G.ref) t.ref = G.L.map(a => ({ x: a[0], y: a[1] })); else setPts(t, act, G.L); sel = G.ref ? -1 : G.i; cancelAnimationFrame(raf); draw(); t.pts = pv; t.ref = rv; }
  });
  const end = (e, ok) => {
    if (!P.delete(e.pointerId)) return; clearTimeout(holdT); const q = G; if (!q) return; if (q.type === 'pinch') { G = P.size ? { type: 'rest' } : null; return; } if (P.size) return; G = null; const l = loupe; loupe = null; redraw(); if (!ok) return;
    if (q.type === 'drag') { G = q; drop(); G = null; } else if (q.type === 'aim' && l) tap(...toScr(...l), [l[0], l[1]]); else if (q.type === 'grab' && !q.add && !q.ref) { if (open && q.i === 0 && q.L.length > 2) finish(); else { sel = q.i; bar(); } } else if (q.type === 'tap' || q.type === 'grab') tap(q.x0, q.y0);
  };
  can.addEventListener('pointerup', e => end(e, true)); can.addEventListener('pointercancel', e => end(e, false)); can.addEventListener('contextmenu', e => e.preventDefault());
  can.addEventListener('wheel', e => { if (!shown()) return; e.preventDefault(); const [x, y] = at(e); zoom(Math.exp(-Math.max(-80, Math.min(80, e.deltaY * (e.deltaMode ? 20 : 1))) * .004), x, y); }, { passive: false });
  can.addEventListener('keydown', e => {
    if (!shown() || e.ctrlKey || e.metaKey) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], [w, h] = size(); cross ||= d || e.key === 'Enter' ? toMap(w / 2, h / 2) : null;
    if (d) { const s = (e.shiftKey ? 1 : 12) / k; cross = [Math.min(src.W, Math.max(0, cross[0] + d[0] * s)), Math.min(src.H, Math.max(0, cross[1] + d[1] * s))]; const [x, y] = toScr(...cross); if (x < 20 || y < 20 || x > w - 20 || y > h - 20) { ox = cross[0] - w / 2 / k; oy = cross[1] - h / 2 / k; } moved(); }
    else if (e.key === 'Enter') tap(...toScr(...cross), cross); else if (e.key === '+' || e.key === '=') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4); else if (e.key === 'Delete' || e.key === 'Backspace') q('#mdel').click(); else return; e.preventDefault();
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.mode) setMode(d.mode); else if (d.plot) { act = +d.plot; sel = -1; open = pts(act).length < 3; setMode('corner'); }
    else if (d.drop) { const n = +d.drop; if (act >= n) act = Math.max(act === n ? 0 : act - 1, 0); open = false; sel = -1; api.edit(t => { t.plots.splice(n - 1, 1); t.pts = t.pts.filter(a => a.p !== n).map(a => ({ ...a, p: a.p > n ? a.p - 1 : a.p })); if (!act) act = t.plots.length; }); toast('Plot deleted. Undo brings it back.'); }
    else ({ min: () => zoom(1.5), mout: () => zoom(1 / 1.5), mfit: fit, mprev: () => turnPage(-1), mnext: () => turnPage(1), mdone: finish, mnew: () => { if (!room(1)) return; act = 0; open = false; sel = -1; setMode('corner'); q('#mhint').textContent = 'Tap the first corner of the new plot.'; fresh = true; }, mdel: () => { if (sel < 0) return; const L = pts(act).map(a => [a.x, a.y]); L.splice(sel, 1); sel = Math.min(sel, L.length - 1); if (L.length < 3) open = true; api.edit(t => setPts(t, act, L)); } })[b.id]?.();
  });
  let fresh = false; const plainTap = tap; tap = (x, y, m) => { if (fresh && mode === 'corner') { fresh = false; const M = m || toMap(x, y); if (!shown() || !room(1)) return; const all = v().pts.map(a => [a.x, a.y]), on = near(x, y, 12, all), c = on >= 0 ? all[on] : M; return api.edit(t => { addPlot(t); open = true; t.pts.push({ p: act, x: snap(c[0]), y: snap(c[1]) }); sel = 0; }); } plainTap(x, y, m); };
  q('#mfind').addEventListener('submit', e => { e.preventDefault(); const n = digits(q('#mkit').value).replace(/\D/g, ''), hit = n && src?.words ? src.words.filter(w => w.t === n) : []; if (!hit.length) return toast(n ? `Kitta ${n} is not written on this page.` : 'Type a kitta number.'); q('#mkit').blur(); search([hit[0].x, hit[0].y], n, hit.length); });
  el.addEventListener('input', e => { const i = e.target.dataset.name; if (i != null) { e.stopPropagation(); api.edit(t => { t.plots[i].name = e.target.value; }, 'name' + i, true); } });
  q('#mfile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) load(f); });
  new ResizeObserver(() => { if (!live()) return; if (src && (fitted || !can.width)) fit(); else redraw(); }).observe(can);
  ['dragover', 'drop'].forEach(n => q('.mwrap').addEventListener(n, e => { e.preventDefault(); if (n === 'drop' && e.dataTransfer.files[0]) load(e.dataTransfer.files[0]); }));
  return { sync };
}
