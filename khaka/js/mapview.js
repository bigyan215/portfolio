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
  if (!pdf) { let b; try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw Error('This file could not be opened. Use a PDF, JPG or PNG.'); } return { kind: 'img', bmp: b, fine: 1.5, name: file.name, file, W: b.width, H: b.height, pages: 1, async paint(c, s, ox, oy) { const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(b, -ox * s, -oy * s, b.width * s, b.height * s); }, close: () => b.close() }; }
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

/* A photo of paper taken at an angle, redrawn as if seen from straight above. Its units are then millimetres on the paper. */
const PAPER_MM = { A4: [297, 210], A3: [420, 297], A2: [594, 420], A1: [841, 594], A0: [1189, 841] };
function straighten(raw, quad, W, H, sig) {
  const q = NK.clockwise(quad), box = [[0, 0], [W, 0], [W, H], [0, H]], h = NK.lens(box, q); if (!h) throw Error('flat');
  const shrink = Math.min(1, Math.sqrt(9e6 / (raw.W * raw.H))), a = blank(raw.W * shrink, raw.H * shrink), g = a.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(raw.bmp, 0, 0, a.width, a.height);
  const A = g.getImageData(0, 0, a.width, a.height).data, aw = a.width, ah = a.height, fx = aw / raw.W, fy = ah / raw.H, side = (i, j) => Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1]) * shrink;
  const s = Math.min(Math.max(side(0, 1), side(2, 3)) / W * 1.1, 3000 / Math.max(W, H), Math.sqrt(6e6 / (W * H))), c = blank(W * s, H * s), cw = c.width, ch = c.height, o = c.getContext('2d'), out = o.createImageData(cw, ch), B = out.data;
  for (let y = 0, k = 0; y < ch; y++) { const Y = (y + .5) / ch * H; for (let x = 0; x < cw; x++, k += 4) {
    const X = (x + .5) / cw * W, w = h[6] * X + h[7] * Y + 1, u = (h[0] * X + h[1] * Y + h[2]) / w * fx - .5, v = (h[3] * X + h[4] * Y + h[5]) / w * fy - .5, x0 = Math.floor(u), y0 = Math.floor(v); B[k + 3] = 255;
    if (x0 < 0 || y0 < 0 || x0 >= aw - 1 || y0 >= ah - 1) { B[k] = B[k + 1] = B[k + 2] = 255; continue; } const p = u - x0, r = v - y0, i = (y0 * aw + x0) * 4, j = i + aw * 4;
    for (let n = 0; n < 3; n++) B[k + n] = (A[i + n] * (1 - p) + A[i + 4 + n] * p) * (1 - r) + (A[j + n] * (1 - p) + A[j + 4 + n] * p) * r;
  } }
  o.putImageData(out, 0, 0);
  return { kind: 'flat', sig, name: raw.name, file: raw.file, W, H, pages: 1, fine: s * 1.5, async paint(c, s, ox, oy) { const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(this.pic, -ox * s, -oy * s, W * s, H * s); }, pic: c };
}

const nkStep = {}; // the step each project was left at, for this visit
function mapView(el, api) {
  const q0 = s => el.querySelector(s);
  const tool = el.closest('.tool'); tool.classList.add('nkt'); tool.lang = NL.on ? 'ne' : 'en';
  el.innerHTML = `<div id="nk"></div>`; // L() gives Nepali only once this is on the page
  q0('#nk').innerHTML = `<div class="nktop"><ol id="nksteps" aria-label="${L('Steps', 'चरणहरू')}">${[L('Map', 'नक्सा'), L('Size', 'नाप'), L('Corners', 'कुना'), L('Area', 'क्षेत्रफल')].map((t, i) => `<li><button type="button" data-step="${i + 1}"><b>${i + 1}</b>${t}</button></li>`).join('')}</ol></div>
  <h2 id="nkh" tabindex="-1"></h2><div id="nkp"></div><p id="mhint" role="status"></p>
  <div class="mwrap"><canvas id="mcan" tabindex="0" role="application" aria-label="${L('Map. Arrow keys move the cross, Enter marks a point, plus and minus zoom.', 'नक्सा। एरो कीले क्रस सार्छ, Enter ले बिन्दु राख्छ, प्लस र माइनसले जुम गर्छ।')}"></canvas><form id="nkask" hidden></form><div class="mzoom"><button type="button" class="btn" id="mout" aria-label="${L('Zoom out', 'सानो')}">−</button><button type="button" class="btn" id="mfit" aria-label="${L('Show the whole map', 'पूरा नक्सा देखाउनुहोस्')}">${L('Fit', 'पूरा')}</button><button type="button" class="btn" id="min" aria-label="${L('Zoom in', 'ठूलो')}">+</button></div><p id="mbusy" hidden></p></div>
  <div id="nkb"></div><div class="nknav"><button type="button" class="btn" id="nkback">${L('Back', 'पछाडि')}</button><button type="button" class="btn go" id="nknext"></button></div>`;
  tool.querySelector('.bar').insertAdjacentHTML('afterbegin', `<button type="button" class="btn" id="nklang" lang="${NL.on ? 'en' : 'ne'}">${NL.on ? 'English' : 'नेपाली'}</button>`); $('#nklang').addEventListener('click', () => { NL.set(!NL.on); api.again(); $('#nklang').focus({ preventScroll: true }); });
  const q = s => el.querySelector(s), can = q('#mcan'), g = can.getContext('2d'), key = api.key, dpr = () => Math.min(2, devicePixelRatio || 1);
  let src = null, base = null, baseS = 1, hi = null, k = 1, ox = 0, oy = 0, mode = 'view', act = api.v().plots.length ? 1 : 0, ask = '', fresh = false, open = false, sel = -1, tape = [], cross = null, loupe = null, job = 0, hiT, raf, fitted = false, seen = '';
  const v = api.v, live = () => el.isConnected && api.live(), pts = p => v().pts.filter(a => a.p === p), snap = n => Math.round(n * 1000) / 1000, toMap = (x, y) => [ox + x / k, oy + y / k], toScr = (x, y) => [(x - ox) * k, (y - oy) * k], size = () => [can.clientWidth, can.clientHeight];
  const busy = t => { const b = q('#mbusy'); b.hidden = !t; b.textContent = t || ''; };
  const per = () => NK.mpu(v()), len = d => per() ? `${(d * per()).toFixed(2)} m` : `${d.toFixed(1)} ${v().kind === 'img' ? 'px' : 'mm'}`;
  const LINES = { line: 'ref', chk: 'chk', quad: 'quad' }, at2 = k => v()[LINES[k]].map(a => [a.x, a.y]), sigOf = t => t.kind === 'flat' ? JSON.stringify([t.quad, t.W, t.H]) : '', closed = p => pts(p).length > 2 && !(open && p === act), plotAsk = () => step === 2 && v().how === 'plot';
  const DEED = [['rapd', L('Ropani-aana-paisa-dam', 'रोपनी-आना-पैसा-दाम'), '0-8-2-1'], ['bkd', L('Bigha-kattha-dhur', 'बिघा-कठ्ठा-धुर'), '0-5-10'], ['m2', L('Square metres', 'वर्ग मिटर'), '267.5'], ['sqft', L('Square feet', 'वर्ग फिट'), '2880']];
  let step = nkStep[api.key] || (v().kind === 'sample' ? 1 : pts(1).length > 2 ? 4 : 2), html = '', html2 = '';

  /* ----- Drawing ----- */
  const shown = () => src && (src.kind === v().kind && (src.sig || '') === sigOf(v()) && (src.kind === 'sample' || src.name === v().file) && src.pg == (src.kind === 'pdf' ? v().pg : src.pg));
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
    [['line', '#b36b00', '#7a4900', v().how === 'line', v().known, v().knownU, L('known line', 'थाहा भएको रेखा')], ['chk', '#1f6f2f', '#14521f', true, v().chkL, v().chkU, L('second line', 'दोस्रो रेखा')]].forEach(([n, col, ink, on, x, u, word]) => {
      const p = at2(n); if (!on || !p.length) return; path(p); line(3, col); p.forEach(a => spot(a, 6, col)); if (p[1] && K === k) { const a = S(...p[0]), b = S(...p[1]); tag(+x > 0 ? `${x} ${u}` : word, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 10, ink); } });
    if (mode === 'quad') { const p = at2('quad'), o = p.length > 3 ? NK.clockwise(p) : p; if (p.length) { path(o, p.length > 3); line(3, '#1d5fc4'); p.forEach(a => spot(a, 8, '#1d5fc4')); } }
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
    const me = ++job, c = blank(1, 1); src = s; base = hi = null; busy(L('Drawing the map…', 'नक्सा देखाउँदै…')); baseS = Math.min(2400 / Math.max(s.W, s.H), Math.sqrt(4.5e6 / (s.W * s.H))); if (s.kind === 'img') baseS = Math.min(1, baseS); if (s.kind === 'flat') baseS = Math.min(s.fine / 1.5, baseS);
    c.width = Math.round(s.W * baseS); c.height = Math.round(s.H * baseS); try { await s.paint(c, baseS, 0, 0); } catch { if (me === job) { busy(''); toast(L('This page could not be drawn. Try a photo or a fresh scan.', 'यो पृष्ठ देखाउन सकिएन। फोटो वा नयाँ स्क्यान प्रयास गर्नुहोस्।')); } return; } if (src !== s || !live()) return; base = c; busy(''); bar(); fit();
  }

  /* ----- Which map belongs to these corners ----- */
  async function sync() {
    const t = v(), id = `${t.kind}|${t.file}|${t.pg}|${sigOf(t)}`; if (act > t.plots.length) { act = t.plots.length; open = false; } if (act && pts(act).length < 3) open = true; if (LINES[ask] && at2(ask).length < (ask === 'quad' ? 4 : 2) || ask === 'plot' && !closed(+t.refP)) ask = ''; sel = Math.min(sel, pts(act).length - 1); bar(); redraw(); if (id === seen) return; seen = id; tape = []; open = act > 0 && pts(act).length < 3;
    if (t.kind === 'sample') { use(practiceMap); return; }
    let s = mapSrc[key]; if (!s || s.name !== t.file) { busy(L('Opening…', 'खोल्दै…')); const r = await mapStore.get(key); if (r?.name === t.file && r.blob) try { s = mapSrc[key] = await openMap(r.blob.name ? r.blob : new File([r.blob], r.name, { type: r.blob.type }), +t.pg); } catch { s = null; } else s = null; }
    if (!live() || seen !== id) return; if (!s) { src = base = null; redraw(); return busy(L(`Open “${t.file}” again in step 1 to see the map. Your corners are still here.`, `नक्सा हेर्न चरण १ मा “${t.file}” फेरि खोल्नुहोस्। तपाईंका कुनाहरू यहीँ छन्।`)); }
    if (t.kind === 'flat') { const g = sigOf(t); if (s.flat?.sig !== g) { busy(L('Straightening…', 'सिधा पार्दै…')); await new Promise(r => setTimeout(r, 30)); try { s.flat = straighten(s, t.quad.map(a => [a.x, a.y]), +t.W, +t.H, g); } catch { busy(''); return toast(L('The photo could not be straightened.', 'फोटो सिधा पार्न सकिएन।')); } if (!live() || seen !== id) return; } s = s.flat; }
    if (s.kind === 'pdf' && s.pg !== +t.pg) Object.assign(s, await s.page(+t.pg)); if (seen === id) use(s);
  }
  async function load(file) {
    const t = v(); if (t.kind !== 'sample' && t.pts.length && !confirm(L('Open another map? The corners you marked on this one will be cleared.', 'अर्को नक्सा खोल्ने? यसमा लगाएका कुना हट्नेछन्।'))) return;
    busy(L('Opening…', 'खोल्दै…')); let s; try { s = await openMap(file); } catch (e) { busy(shown() ? '' : L('No map is open.', 'कुनै नक्सा खुलेको छैन।')); return toast(NL.on ? NE[e.message] || e.message : e.message); }
    if (!live()) return s.close?.(); mapSrc[key]?.close?.(); mapSrc[key] = s; mapStore.put(key, file); act = 0; open = false; sel = -1; fresh = false; ask = ''; html = html2 = ''; const img = s.kind === 'img'; step = nkStep[key] = img ? 1 : 2; mode = 'view';
    api.reset(t => Object.assign(t, { kind: s.kind, file: s.name.slice(0, 200), pg: s.pg || 1, W: +s.W.toFixed(1), H: +s.H.toFixed(1), plots: [], pts: [], ref: [], chk: [], quad: [], paper: '', how: img ? 'line' : 'scale', known: '', chkL: '', refA: '', refP: 1, deed: '', scale: s.scale || '' })); go(step);
    if (s.scale) toast(L(`Scale 1:${fmt(s.scale, 0)} read from the map. Check that it is right.`, `नक्साबाट स्केल 1:${fmt(s.scale, 0)} पढियो। ठीक छ कि छैन जाँच्नुहोस्।`));
  }
  const turnPage = async d => { const n = +v().pg + d; if (!src?.page || n < 1 || n > src.pages) return; const s = await src.page(n), had = v().pts.length; act = 0; sel = -1; ask = ''; api.edit(t => Object.assign(t, { pg: n, W: +s.W.toFixed(1), H: +s.H.toFixed(1), plots: [], pts: [], ref: [], chk: [], known: '', chkL: '', refA: '', refP: 1 })); if (had) toast(L('Corners cleared for this page. Undo brings them back.', 'यो पृष्ठका लागि कुना हटाइए। “पछाडि” थिचे फर्किन्छन्।')); };

  /* ----- The four steps ----- */
  const B = (id, t, more = '') => `<button type="button" class="btn" id="${id}"${more}>${t}</button>`, M = (m, t) => `<button type="button" class="btn" data-mode="${m}" aria-pressed="${mode === m}">${t}</button>`;
  const mark = () => `${M('corner', L('Mark corners myself', 'आफैँ कुना लगाउने'))}${M('find', L('Find the plot for me', 'कित्ता आफैँ खोज्ने'))}`;
  const MF = [['m', L('metres', 'मिटर')], ['ft', L('feet', 'फिट')]];
  function top(t) { // what stands above the map
    if (step === 1) return `<div class="mbar"><label class="btn${t.kind === 'sample' ? ' go' : ''}" for="mfile">${t.kind === 'sample' ? L('Open a photo or PDF', 'फोटो वा PDF खोल्नुहोस्') : L('Open another', 'अर्को खोल्नुहोस्')}<input type="file" id="mfile" accept="application/pdf,.pdf,image/*"></label><label class="btn cam" for="mcam">${L('Take a photo', 'फोटो खिच्नुहोस्')}<input type="file" id="mcam" accept="image/*" capture="environment"></label>${t.kind === 'sample' ? B('mtry', L('Try the practice map', 'अभ्यास नक्सा चलाउनुहोस्')) : ''}</div>`
      + (src?.pages > 1 ? `<div class="mbar" id="mpage">${B('mprev', '‹', ` aria-label="${L('Page before', 'अघिल्लो पृष्ठ')}"${+t.pg < 2 ? ' disabled' : ''}`)}<b>${L(`Page ${t.pg} of ${src.pages}`, `पृष्ठ ${t.pg} / ${src.pages}`)}</b>${B('mnext', '›', ` aria-label="${L('Next page', 'अर्को पृष्ठ')}"${+t.pg >= src.pages ? ' disabled' : ''}`)}</div>` : '')
      + (t.kind === 'img' ? `<div class="mbar">${M('quad', L('Straighten a tilted photo', 'ढल्किएको फोटो सिधा पार्नुहोस्'))}</div>` : t.kind === 'flat' ? `<div class="mbar"><b>${L('Straightened to', 'सिधा पारियो:')} ${esc(t.paper)}</b>${B('mback', L('Use the photo as it was', 'पहिलेकै फोटो चलाउनुहोस्'))}</div>` : '');
    if (step === 2) return `<div class="nkhow" role="group" aria-label="${L('How to set the size', 'नाप कसरी मिलाउने')}">${[['line', L('I know the length of one line', 'एउटा रेखाको लम्बाइ थाहा छ'), L('Such as one side of the plot', 'जस्तै कित्ताको एउटा साइड')], ['scale', L('The scale is printed', 'स्केल छापिएको छ'), L('Such as 1:500', 'जस्तै 1:500')], ['plot', L('I don’t know the scale', 'स्केल थाहा छैन'), L('Use the Lalpurja area of one plot', 'एउटा कित्ताको लालपुर्जाको क्षेत्रफल चलाउने')]].map(([k, a, b]) => `<button type="button" data-how="${k}" aria-pressed="${t.how === k}"><b>${a}</b><span>${b}</span></button>`).join('')}</div>`
      + (t.how === 'scale' ? `<div class="mbar"><label class="nkf" for="nks">${L('Map scale 1 :', 'नक्साको स्केल 1 :')}<input id="nks" data-nf="scale" inputmode="numeric" maxlength="7" autocomplete="off"></label>${[500, 1200, 2400, 2500, 4800].map(n => `<button type="button" class="btn" data-scale="${n}">${n}</button>`).join('')}</div>${t.kind === 'img' ? `<p class="note">${L('This is a photo, so a printed scale gives a wrong area unless it is a flat scan and you know its dpi. Straighten the photo in step 1, or use a known line instead.', 'यो फोटो हो, त्यसैले छापिएको स्केलले गलत क्षेत्रफल दिन्छ। समतल स्क्यान भए र dpi थाहा भए मात्र चल्छ। चरण १ मा फोटो सिधा पार्नुहोस्, वा थाहा भएको रेखा चलाउनुहोस्।')}</p><div class="mbar"><label class="nkf" for="nkd">${L('Scan dpi', 'स्क्यान dpi')}<input id="nkd" data-nf="dpi" inputmode="numeric" maxlength="4" autocomplete="off"></label></div>` : ''}`
        : t.how === 'plot' ? `<div class="mbar">${closed(+t.refP) ? `${refPick(t)}${B('mask', +NK.deed(t.refU, t.refA) > 0 ? L('Change its area', 'क्षेत्रफल बदल्नुहोस्') : L('Type its area', 'क्षेत्रफल लेख्नुहोस्'), ' data-ask="plot"')}${B('mredo', L('Mark it again', 'फेरि चिन्ह लगाउनुहोस्'))}` : mark() + finder()}</div>`
          : t.ref.length > 1 ? `<div class="mbar">${B('mask', +t.known > 0 ? L('Change the length', 'लम्बाइ बदल्नुहोस्') : L('Type the length', 'लम्बाइ लेख्नुहोस्'), ' data-ask="line"')}</div>` : '');
    if (step === 3) return `<div class="mbar">${mark()}${finder()}</div>`;
    return `<p id="nksay"></p><div class="mbar">${M('chk', L('Check with a second line', 'दोस्रो रेखाले जाँच्नुहोस्'))}${t.chk.length > 1 ? B('mask', L('Change its length', 'यसको लम्बाइ बदल्नुहोस्'), ' data-ask="chk"') : ''}${M('tape', L('Measure a length', 'लम्बाइ नाप्नुहोस्'))}</div>`;
  }
  const finder = () => shown() && src.words?.length ? `<form id="mfind"><label for="mkit">${L('Kitta number', 'कित्ता नम्बर')}</label><input id="mkit" inputmode="numeric" maxlength="6" autocomplete="off"><button class="btn">${L('Find it', 'खोज्नुहोस्')}</button></form>` : '';
  const refPick = t => t.plots.length > 1 ? `<label class="nkf" for="nkr">${L('Plot', 'कित्ता')}<select id="nkr" data-nf="refP">${t.plots.map((r, i) => closed(i + 1) ? `<option value="${i + 1}">${esc(r.name)}</option>` : '').join('')}</select></label>` : '';
  function under(t) { // what stands below the map
    const edits = `<div class="mbar">${B('mdone', L('Finish this plot', 'कित्ता सकियो'), open && pts(act).length > 2 ? '' : ' disabled')}${step === 3 ? B('mnew', L('New plot', 'नयाँ कित्ता'), open && !pts(act).length || !t.plots.length ? ' disabled' : '') : ''}${B('mdel', L('Remove this corner', 'यो कुना हटाउनुहोस्'), mode === 'corner' && sel >= 0 && pts(act).length ? '' : ' disabled')}</div>`;
    if (plotAsk()) return closed(+t.refP) && sel < 0 ? '' : edits; if (step === 3) return edits + '<ul id="mplots"></ul>';
    if (step === 4) return `<div class="mbar nkdeed"><label for="nkdu">${L('Compare with the Lalpurja', 'लालपुर्जासँग तुलना')}</label><select id="nkdu" data-nf="deedU"><option value="no">${L('No', 'नगर्ने')}</option>${DEED.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select>${t.deedU !== 'no' ? `<input data-nf="deed" aria-label="${L('Area written there', 'त्यहाँ लेखिएको क्षेत्रफल')}" placeholder="${DEED.find(o => o[0] === t.deedU)[2]}" maxlength="20" autocomplete="off">` : ''}</div>`; return '';
  }
  const sized = () => { const K = per(); if (!K) return ''; const u = v().kind === 'img' ? L('1 pixel', '1 पिक्सेल') : '1 mm'; return ` ${L('Size set:', 'नाप मिल्यो:')} ${u} = ${fmt(K, 3)} m${v().kind === 'img' ? '' : L(`, about 1:${fmt(K * 1000, 0)}`, `, लगभग 1:${fmt(K * 1000, 0)}`)}.`; };
  function hint(t) {
    const n = pts(act).length, hold = L('Zoom in and tap the corners in order. Each tap jumps to the nearest drawn corner. Hold your finger down to get a magnifier.', 'जुम गरेर कुनाहरू क्रमैसँग छुनुहोस्। हरेक ट्याप नजिकको कोरिएको कुनामा जान्छ। औँला थिचिराखे ठूलो देखिन्छ।'), sheet = t.kind === 'pdf' ? L(` This page is ${fmt(t.W, 0)} × ${fmt(t.H, 0)} mm.`, ` यो पृष्ठ ${fmt(t.W, 0)} × ${fmt(t.H, 0)} mm छ।`) : '';
    if (mode === 'quad') return t.quad.length < 4 ? L(`Tap the four corners of the paper. ${4 - t.quad.length} left.`, `कागजका चार कुना छुनुहोस्। ${4 - t.quad.length} बाँकी।`) : L('Drag a blue corner if it is not exactly on the paper’s corner.', 'निलो कुना कागजको कुनामा ठ्याक्कै नपरे तान्नुहोस्।');
    if (step === 1) return t.kind === 'sample' ? L('The map stays on your device and is not sent anywhere. For a photo, lay the paper flat and take it from straight above.', 'नक्सा तपाईंकै फोन वा कम्प्युटरमा रहन्छ, कतै पठाइँदैन। फोटो खिच्दा कागज समतल राखेर ठीक माथिबाट खिच्नुहोस्।') : t.kind === 'img' ? L('If the paper looks tilted and you know its size, such as A4, straighten it first. If it looks flat, go on.', 'कागज ढल्किएको देखिए र त्यसको साइज (जस्तै A4) थाहा भए पहिले सिधा पार्नुहोस्। समतल देखिए अगाडि बढ्नुहोस्।') : L('The map is open. Go on to set its size.', 'नक्सा खुल्यो। अब नाप मिलाउन अगाडि बढ्नुहोस्।') + sheet;
    if (mode === 'find') return L('Tap on clear paper inside the plot. Then check every corner it finds.', 'कित्ताभित्र खाली ठाउँमा छुनुहोस्। त्यसपछि भेटिएका सबै कुना जाँच्नुहोस्।');
    if (mode === 'line') return t.ref.length < 2 ? L('Tap the two ends of a line you know the length of. A long line gives a better answer.', 'लम्बाइ थाहा भएको रेखाका दुई छेउ छुनुहोस्। लामो रेखाले राम्रो नतिजा दिन्छ।') : per() ? sized() + L(' Drag the ends to correct them, or tap again for a new line.', ' छेउ तानेर मिलाउनुहोस्, वा नयाँ रेखाका लागि फेरि छुनुहोस्।') : L('Now type the real length of the orange line.', 'अब सुन्तला रेखाको वास्तविक लम्बाइ लेख्नुहोस्।');
    if (step === 2 && t.how === 'scale') return sized() + L(' Do not use the printed scale if this is a photocopy that may have been made bigger or smaller.', ' फोटोकपी गर्दा ठूलो वा सानो भएको हुन सक्छ भने छापिएको स्केल नचलाउनुहोस्।');
    if (plotAsk() && closed(+t.refP)) return per() ? sized() + L(' Next, mark the plot you want to measure.', ' अब नाप्न चाहेको कित्ता चिन्ह लगाउनुहोस्।') : L('Now type the area of this plot from its Lalpurja.', 'अब यो कित्ताको लालपुर्जामा लेखिएको क्षेत्रफल लेख्नुहोस्।');
    if (plotAsk() && !n) return L('Mark one plot on this map whose Lalpurja you have. ', 'यही नक्सामा लालपुर्जा भएको एउटा कित्ता चिन्ह लगाउनुहोस्। ') + hold;
    if (mode === 'chk') { const C = NK.second(t, per()); return t.chk.length < 2 ? L('Tap the two ends of another line you know. Choose one that runs in a different direction from the first.', 'थाहा भएको अर्को रेखाका दुई छेउ छुनुहोस्। पहिलोभन्दा फरक दिशाको रेखा छान्नुहोस्।') : !C ? L('Now type the real length of the green line.', 'अब हरियो रेखाको वास्तविक लम्बाइ लेख्नुहोस्।') : C.ok ? L(`It matches: ${fmt(C.got)} m on the map and ${fmt(C.real)} m in real life.`, `मिल्यो: नक्सामा ${fmt(C.got)} m, वास्तविक ${fmt(C.real)} m।`) : L(`It does not match: ${fmt(C.got)} m on the map but ${fmt(C.real)} m in real life. Check both lengths, or straighten the photo in step 1.`, `मिलेन: नक्सामा ${fmt(C.got)} m, वास्तविक ${fmt(C.real)} m। दुवै लम्बाइ जाँच्नुहोस्, वा चरण १ मा फोटो सिधा पार्नुहोस्।`); }
    if (mode === 'tape') return tape.length > 1 ? L(`${len(tape.slice(1).reduce((s, a, i) => s + Math.hypot(a[0] - tape[i][0], a[1] - tape[i][1]), 0))} along the purple line. Tap to go on, or press “Measure a length” to start again.`, `बैजनी रेखा ${len(tape.slice(1).reduce((s, a, i) => s + Math.hypot(a[0] - tape[i][0], a[1] - tape[i][1]), 0))} छ। अझै बिन्दु थप्न छुनुहोस्, वा “लम्बाइ नाप्नुहोस्” थिचेर नयाँ सुरु गर्नुहोस्।`) : L('Tap two or more points to measure between them.', 'बीचको लम्बाइ नाप्न दुई वा बढी बिन्दु छुनुहोस्।');
    if (step === 4) { const dv = t.deedU !== 'no' && String(t.deed).trim(); return dv && !(NK.deed(t.deedU, t.deed) > 0) ? L('Type the Lalpurja area like ', 'लालपुर्जाको क्षेत्रफल यसरी लेख्नुहोस्: ') + DEED.find(o => o[0] === t.deedU)[2] : L('The sides, units and working are below the map. To be surer, check it with a second line you know.', 'साइड, एकाइ र हिसाब नक्साको तल छन्। अझ पक्का हुन थाहा भएको दोस्रो रेखाले जाँच्नुहोस्।'); }
    if (fresh) return L('Tap the first corner of the new plot.', 'नयाँ कित्ताको पहिलो कुना छुनुहोस्।');
    return open && n > 2 ? L('Tap the next corner. After the last one, press “Finish this plot”.', 'अर्को कुना छुनुहोस्। अन्तिम कुनापछि “कित्ता सकियो” थिच्नुहोस्।') : open || !t.plots.length ? hold : L('Drag a red corner to move it, or a small white dot to add one. Tap outside to start another plot.', 'रातो कुना तानेर सार्नुहोस्, वा सेतो थोप्ला तानेर नयाँ कुना थप्नुहोस्। अर्को कित्ताका लागि बाहिर छुनुहोस्।');
  }
  // The question that opens on the map itself, next to the line or plot it is about
  function asking() {
    const f = q('#nkask'), t = v(), id = ask; if (f.dataset.ask === id && !f.hidden === !!id) return; f.dataset.ask = id; f.hidden = !id; if (!id) { f.innerHTML = ''; return; }
    const x = `<button type="button" class="btn" id="nkx" aria-label="${L('Close', 'बन्द')}">×</button>`, two = id === 'line' || id === 'chk';
    f.innerHTML = two ? `<label for="nka">${L('How long is this line in real life?', 'यो रेखा वास्तविकमा कति लामो छ?')}</label><div><input id="nka" inputmode="decimal" maxlength="10" autocomplete="off"><select id="nku" aria-label="${L('Unit', 'एकाइ')}">${MF.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select><button class="btn go">${L('OK', 'ठीक छ')}</button>${x}</div>`
      : id === 'plot' ? `<label for="nka">${L('What area does the Lalpurja give for this plot?', 'लालपुर्जामा यो कित्ताको क्षेत्रफल कति छ?')}</label><div><select id="nku" aria-label="${L('Unit', 'एकाइ')}">${DEED.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select><input id="nka" maxlength="20" autocomplete="off"><button class="btn go">${L('OK', 'ठीक छ')}</button>${x}</div>`
        : `<label for="nku">${L('What size is the paper?', 'कागजको साइज कति हो?')}</label><div><select id="nku">${Object.keys(PAPER_MM).map(k => `<option>${k}</option>`).join('')}<option value="">${L('Other', 'अर्को')}</option></select><span id="nkwh" hidden><input id="nkw" inputmode="decimal" aria-label="${L('Width in mm, left to right', 'चौडाइ mm मा, बायाँदेखि दायाँ')}" placeholder="${L('width mm', 'चौडाइ mm')}"><input id="nkh2" inputmode="decimal" aria-label="${L('Height in mm, top to bottom', 'उचाइ mm मा, माथिदेखि तल')}" placeholder="${L('height mm', 'उचाइ mm')}"></span><button class="btn go">${L('Straighten', 'सिधा पार्नुहोस्')}</button>${x}</div>`;
    const a = q('#nka'), u = q('#nku'), eg = () => { if (id === 'plot') a.placeholder = DEED.find(o => o[0] === u.value)[2]; if (id === 'quad') q('#nkwh').hidden = !!u.value; }; if (two) { a.value = id === 'line' ? t.known : t.chkL; u.value = id === 'line' ? t.knownU : t.chkU; } if (id === 'plot') { a.value = t.refA; u.value = t.refU; } u.onchange = eg; eg();
    const Y = (id === 'plot' ? pts(+t.refP).map(a => [a.x, a.y]) : at2(id)).map(a => toScr(...a)[1]), mid = Y.reduce((s, y) => s + y, 0) / (Y.length || 1); f.classList.toggle('low', mid < size()[1] / 2); a?.focus({ preventScroll: true }); f.insertAdjacentHTML('beforeend', '<p id="nkerr" role="alert"></p>'); f.scrollIntoView({ block: 'nearest' });
  }
  function answer() {
    const a = digits(q('#nka')?.value || '').trim(), u = q('#nku').value, id = ask, bad = m => { q('#nkerr').textContent = m; q('#nka')?.focus({ preventScroll: true }); };
    if (id === 'line' || id === 'chk') { if (!(NK.metres(a, u) > 0) || NK.metres(a, u) > 20000) return bad(L('Type the length as a number, such as 20 or 65.5.', 'लम्बाइ अङ्कमा लेख्नुहोस्, जस्तै 20 वा 65.5।')); ask = ''; return api.edit(t => Object.assign(t, id === 'line' ? { known: a.replace(/,/g, ''), knownU: u } : { chkL: a.replace(/,/g, ''), chkU: u })); }
    if (id === 'plot') { if (!(NK.deed(u, a) > 0)) return bad(L('Type the area like ', 'क्षेत्रफल यसरी लेख्नुहोस्: ') + DEED.find(o => o[0] === u)[2]); ask = ''; return api.edit(t => Object.assign(t, { refA: a, refU: u })); }
    const Q = NK.clockwise(at2('quad')), d = (i, j) => Math.hypot(Q[i][0] - Q[j][0], Q[i][1] - Q[j][1]), wide = d(0, 1) + d(2, 3) >= d(1, 2) + d(3, 0); let W, H;
    if (u) [W, H] = wide ? PAPER_MM[u] : [...PAPER_MM[u]].reverse(); else { W = +digits(q('#nkw').value); H = +digits(q('#nkh2').value); if (!(W >= 50 && H >= 50 && W <= 3000 && H <= 3000)) return bad(L('Type the width and height in mm, from 50 to 3000.', 'चौडाइ र उचाइ mm मा लेख्नुहोस्, 50 देखि 3000 सम्म।')); }
    if (NK.dented(Q) || NK.crosses(Q) || NK.area(Q) < src.W * src.H * .02) return bad(L('These four points do not make a sheet of paper. Drag them to its corners.', 'यी चार बिन्दुले कागजको आकार बनाएनन्। कागजका कुनामा तान्नुहोस्।'));
    const h = NK.lens(Q, [[0, 0], [W, 0], [W, H], [0, H]]); ask = ''; mode = 'view'; api.edit(t => { carryAll(t, h); Object.assign(t, { kind: 'flat', W, H, paper: u || `${W} × ${H} mm` }); }); toast(L('Photo straightened. Check that straight lines look straight.', 'फोटो सिधा पारियो। सिधा रेखा सिधै देखिन्छन् कि जाँच्नुहोस्।'));
  }
  const carryAll = (t, h) => ['pts', 'ref', 'chk'].forEach(k => { t[k] = t[k].map(a => { const [x, y] = NK.carry(h, [a.x, a.y]); return { ...a, x: snap(x), y: snap(y) }; }); });
  function unflat() { const t = v(), s = mapSrc[key]; if (!s) return; const h = NK.lens([[0, 0], [+t.W, 0], [+t.W, +t.H], [0, +t.H]], NK.clockwise(at2('quad'))); api.edit(t => { carryAll(t, h); Object.assign(t, { kind: 'img', W: s.W, H: s.H, paper: '' }); }); }
  function bar() {
    const t = v(); if (mode === 'line' && t.how !== 'line') mode = 'view'; tool.dataset.step = step;
    el.querySelectorAll('[data-step]').forEach(b => { const n = +b.dataset.step, done = n === 1 ? t.kind !== 'sample' : n === 2 ? !!per() : n === 3 ? t.plots.some((_, i) => closed(i + 1)) : false; b.classList.toggle('done', done && n !== step); if (n === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    const head = [L('Open your map', 'आफ्नो नक्सा खोल्नुहोस्'), L('Set the size', 'नाप मिलाउनुहोस्'), L('Mark the corners of your plot', 'कित्ताका कुना चिन्ह लगाउनुहोस्'), L('See the area', 'क्षेत्रफल हेर्नुहोस्')][step - 1]; if (q('#nkh').textContent !== head) q('#nkh').textContent = head;
    const a = top(t), b = under(t), foc = document.activeElement?.closest?.('#nkp,#nkb') && document.activeElement, back = foc && (foc.id ? '#' + foc.id : foc.dataset.mode ? `[data-mode="${foc.dataset.mode}"]` : foc.dataset.nf ? `[data-nf="${foc.dataset.nf}"]` : foc.dataset.how ? `[data-how="${foc.dataset.how}"]` : ''), kit = q('#mkit')?.value;
    if (a !== html) { q('#nkp').innerHTML = html = a; html = a; if (kit && q('#mkit')) q('#mkit').value = kit; } if (b !== html2) { q('#nkb').innerHTML = b; html2 = b; }
    const box = q('#mplots'), K = per(); if (box) { const plots = t.plots.map((r, i) => { const p = pts(i + 1).map(a => [a.x, a.y]), A = p.length > 2 && K ? `${fmt(NK.area(p) * K * K, 1)} m²` : L(`${p.length} corner${p.length === 1 ? '' : 's'}`, `${p.length} कुना`); return `<li class="${i + 1 === act ? 'on' : ''}"><button type="button" class="btn" id="ms${i}" data-plot="${i + 1}" aria-pressed="${i + 1 === act}">${esc(A)}</button><input id="mn${i}" data-name="${i}" maxlength="40" aria-label="${L(`Name of plot ${i + 1}`, `कित्ता ${i + 1} को नाम`)}" value="${esc(r.name)}"><button type="button" class="btn" id="mx${i}" data-drop="${i + 1}" aria-label="${L('Delete', 'हटाउनुहोस्')} ${esc(r.name || i + 1)}">${L('Delete', 'हटाउनुहोस्')}</button></li>`; }).join(''); if (!document.activeElement?.dataset?.name) box.innerHTML = plots; }
    el.querySelectorAll('[data-nf]').forEach(e => { if (e !== document.activeElement && e.value !== String(t[e.dataset.nf])) e.value = t[e.dataset.nf]; }); if (back && !document.activeElement?.closest?.('#nk')) q(back)?.focus({ preventScroll: true });
    const big = q('#nksay'); if (big) { big.textContent = $('#say').textContent; big.className = $('#say').className; }
    q('#mhint').textContent = hint(t).trim(); q('#nkback').hidden = step === 1; q('#nknext').textContent = [L('Next: set the size', 'अर्को: नाप मिलाउने'), L('Next: mark corners', 'अर्को: कुना लगाउने'), L('Next: see the area', 'अर्को: क्षेत्रफल हेर्ने'), L('Measure another plot', 'अर्को कित्ता नाप्नुहोस्')][step - 1]; asking();
  }
  function setMode(m) { mode = m; tape = []; loupe = null; ask = m === 'quad' && v().quad.length > 3 ? 'quad' : ''; if (m !== 'corner') { sel = -1; fresh = false; } bar(); redraw(); }
  function go(n) {
    step = nkStep[key] = n; fresh = false; const t = v(); if (n === 2 && t.how === 'plot' && closed(+t.refP)) { act = +t.refP; open = false; }
    setMode(n === 2 ? (t.how === 'scale' ? 'view' : t.how === 'line' ? 'line' : 'corner') : n === 3 ? 'corner' : 'view');
    if (n === 3 && t.how === 'plot' && t.plots.length === 1 && closed(1)) startNew(); if (tool.getBoundingClientRect().top < -40 || q('#nkh').getBoundingClientRect().top < 60) q('.nktop').scrollIntoView({ block: 'start' });
  }
  function startNew() { if (!room(1)) return; act = 0; open = false; sel = -1; fresh = true; mode = 'corner'; bar(); redraw(); }
  function next() {
    if (step === 4) { go(3); return startNew(); } if (step === 2 && !per()) { toast(L('Set the size first.', 'पहिले नाप मिलाउनुहोस्।')); if (v().how !== 'scale' && !ask) ask = v().how === 'line' ? at2('line').length > 1 ? 'line' : '' : closed(+v().refP) ? 'plot' : ''; return bar(); }
    if (step === 3) { if (open && pts(act).length > 2) finish(); if (!v().plots.some((_, i) => closed(i + 1))) return toast(L('Mark at least three corners first.', 'पहिले कम्तीमा तीन कुना चिन्ह लगाउनुहोस्।')); } go(step + 1);
  }
  const addPlot = t => { t.plots.push({ name: `${L('Plot', 'कित्ता')} ${t.plots.length + 1}` }); act = t.plots.length; };
  const setPts = (t, p, list) => { t.pts = [...t.pts.filter(a => a.p !== p), ...list.map(a => ({ p, x: snap(a[0]), y: snap(a[1]) }))]; };
  const room = n => v().pts.length + n <= 3000 && v().plots.length < 60 || (toast(L('That is the most this page can hold.', 'यो पृष्ठमा यति नै अटाउँछ।')), false);

  /* ----- Taps ----- */
  const near = (x, y, r, list) => { let b = -1, d = r; list.forEach((a, i) => { const s = toScr(...a), e = Math.hypot(s[0] - x, s[1] - y); if (e < d) { d = e; b = i; } }); return b; };
  // The tap jumps to the nearest corner drawn on the map. It reads the same picture on every screen, so the answer does not depend on the device.
  function exact(m, reach) { // the edge of a sheet of paper is rough in a photo, so there only a strong corner counts
    const R = Math.min(70, Math.max(7, reach / k * baseS)), n = Math.ceil(R) + 16, x0 = Math.round(m[0] * baseS) - n, y0 = Math.round(m[1] * baseS) - n, w = 2 * n + 1, c = blank(w, w), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.drawImage(base, -x0, -y0);
    const d = g.getImageData(0, 0, w, w).data, a = new Float32Array(w * w); for (let i = 0; i < a.length; i++) a[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
    const p = NK.corner(a, w, w, m[0] * baseS - x0 - .5, m[1] * baseS - y0 - .5, R, mode === 'quad' ? .6 : .2); if (!p) return m; const q = [(x0 + p[0] + .5) / baseS, (y0 + p[1] + .5) / baseS]; return q[0] < 0 || q[1] < 0 || q[0] > src.W || q[1] > src.H ? m : q;
  }
  function tap(x, y, m = toMap(x, y), reach = 14) {
    if (!shown() || !base) return; if (m[0] < 0 || m[1] < 0 || m[0] > src.W || m[1] > src.H || mode === 'view') return; const t = v(), draws = mode === 'quad' || mode === 'line' || mode === 'chk' || mode === 'tape'; if (draws) m = exact(m, reach); const P0 = { x: snap(m[0]), y: snap(m[1]) };
    if (mode === 'quad') { if (t.quad.length > 3) return; if (t.quad.length === 3) ask = 'quad'; return api.edit(t => { t.quad.push(P0); }); }
    if (mode === 'line' || mode === 'chk') { const n = LINES[mode], full = t[n].length > 1; if (!full && t[n].length && Math.hypot(t[n][0].x - P0.x, t[n][0].y - P0.y) * k < 12) return; ask = t[n].length === 1 ? mode : ''; return api.edit(t => { if (full) { t[n] = []; t[mode === 'line' ? 'known' : 'chkL'] = ''; } t[n].push(P0); }); } // a new line needs its own length
    if (fresh) { fresh = false; if (!room(1)) return; const all = t.pts.map(a => [a.x, a.y]), on = near(x, y, 12, all), c = on >= 0 ? all[on] : exact(m, reach); return api.edit(t => { addPlot(t); open = true; t.pts.push({ p: act, x: snap(c[0]), y: snap(c[1]) }); sel = 0; }); }
    if (mode === 'tape') { tape.push(m); bar(); return redraw(); } if (mode === 'find') return search(m);
    const P = pts(act).map(a => [a.x, a.y]), hit = near(x, y, 16, P); if (open && P.length > 2 && hit === 0) return finish(); if (hit >= 0) { sel = hit; bar(); return redraw(); }
    if (!open) { for (let i = t.plots.length; i; i--) { const p = pts(i).map(a => [a.x, a.y]); if (p.length > 2 && NK.inside(p, ...m)) { act = i; sel = -1; bar(); return redraw(); } } }
    if (plotAsk() && !open && closed(+t.refP)) return; if (!room(1)) return; const all = t.pts.filter(a => a.p !== act).map(a => [a.x, a.y]), on = near(x, y, 9, all); m = on >= 0 ? all[on] : exact(m, reach); // a shared corner lands exactly on its neighbour
    if (open && P.some(a => Math.hypot(a[0] - m[0], a[1] - m[1]) * k < 3)) return toast(L('That corner is already marked. Zoom in if two corners are close together.', 'यो कुना पहिले नै लागेको छ। दुई कुना नजिक भए जुम गर्नुहोस्।'));
    api.edit(t => { if (!open) { addPlot(t); open = true; if (plotAsk()) { t.refP = act; t.refA = ''; } } t.pts.push({ p: act, x: snap(m[0]), y: snap(m[1]) }); sel = pts(act).length - 1; });
  }
  function finish() { open = false; sel = -1; if (plotAsk()) { if (+v().refP !== act) v().refP = act; if (!per()) ask = 'plot'; } bar(); redraw(); }
  async function search(m, kitta, times) {
    if (!shown() || !room(120)) return; busy(L('Looking for the boundary…', 'सिमाना खोज्दै…')); await new Promise(r => setTimeout(r, 30)); const from = src;
    try {
      let r = {}, b, s; const big = Math.max(src.W, src.H);
      for (const half of [big / 24, big / 11, big / 5, big]) { // look close by first, then wider
        const x = Math.max(0, m[0] - half), y = Math.max(0, m[1] - half); b = { x, y, w: Math.min(src.W, m[0] + half) - x, h: Math.min(src.H, m[1] + half) - y }; s = Math.min(1500 / Math.max(b.w, b.h), src.fine || 20);
        const c = await part(b, s, true), w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
        if (!live() || from !== src) return; r = NK.find(a, w, h, (m[0] - b.x) * s, (m[1] - b.y) * s); if (r.pts || r.why === 'small' || r.why === 'dark') break;
      }
      if (!r.pts) { if (kitta) { const [w, h] = size(); k = Math.max(k, Math.min(w, h) / (big / 7)); ox = m[0] - w / 2 / k; oy = m[1] - h / 2 / k; fitted = false; moved(); } return toast(kitta ? L(`Here is ${kitta}. Its boundary is not clear enough, so mark the corners yourself.`, `${kitta} यहाँ छ। सिमाना प्रस्ट छैन, कुना आफैँ लगाउनुहोस्।`) : { open: L('The boundary has a gap. Mark the corners yourself.', 'सिमानामा खाली ठाउँ छ। कुना आफैँ लगाउनुहोस्।'), small: L('Tap on clear paper inside the plot, not on a number.', 'कित्ताभित्र खाली ठाउँमा छुनुहोस्, अङ्कमा होइन।'), dark: L('Tap on clear paper inside the plot.', 'कित्ताभित्र खाली ठाउँमा छुनुहोस्।'), messy: L('This boundary is not clear enough. Mark the corners yourself.', 'सिमाना प्रस्ट छैन। कुना आफैँ लगाउनुहोस्।') }[r.why]); }
      const list = r.pts.map(p => [b.x + (p[0] + .5) / s, b.y + (p[1] + .5) / s]), inIt = (src.words || []).filter(w => NK.inside(list, w.x, w.y)), name = kitta || (inIt.length === 1 ? inIt[0].t : ''), odd = NK.dented(list);
      api.edit(t => { if (!(open && act && !pts(act).length)) { if (open && pts(act).length < 3 && act) { t.pts = t.pts.filter(q => q.p !== act); } else addPlot(t); } if (name) t.plots[act - 1].name = `${L('Kitta', 'कित्ता')} ${name}`; if (plotAsk()) { t.refP = act; t.refA = ''; } setPts(t, act, list); open = false; sel = -1; }); setMode('corner'); fresh = false;
      if (kitta) { const X = list.map(a => a[0]), Y = list.map(a => a[1]), x0 = Math.min(...X), y0 = Math.min(...Y), dx = Math.max(...X) - x0, dy = Math.max(...Y) - y0, [w, h] = size(); k = Math.min(w / dx, h / dy) * .5; ox = x0 + dx / 2 - w / 2 / k; oy = y0 + dy / 2 - h / 2 / k; fitted = false; moved(); }
      if (plotAsk()) { ask = 'plot'; bar(); } if (!plotAsk() || odd) toast(odd && !src.words?.length ? L('This shape has a dent. A number or stain may be touching the line, so compare it with the map before you use the area.', 'यो आकार एकातिर भित्र पसेको छ। अङ्क वा दाग रेखामा छोएको हुन सक्छ, नक्सासँग दाँज्नुहोस्।') : L(`Found ${list.length} corners${times > 1 ? `. ${kitta} is written ${times} times here, and this is the first` : ''}. Check that it is the right plot and that each corner fits.`, `${list.length} कुना भेटिए${times > 1 ? `। ${kitta} यहाँ ${times} ठाउँमा लेखिएको छ, यो पहिलो हो` : ''}। सही कित्ता हो र हरेक कुना मिल्छ कि जाँच्नुहोस्।`));
    } catch { toast(L('The boundary could not be read. Mark the corners yourself.', 'सिमाना पढ्न सकिएन। कुना आफैँ लगाउनुहोस्।')); } finally { if (live()) busy(''); }
  }

  /* ----- Fingers, mouse and keys ----- */
  const P = new Map(); let G = null, holdT; const at = e => { const r = can.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  can.addEventListener('pointerdown', e => {
    if (!shown() || e.button > 0) return; can.setPointerCapture(e.pointerId); const [x, y] = at(e); P.set(e.pointerId, [x, y]); cross = null; clearTimeout(holdT);
    if (P.size === 2) { if (G?.type === 'drag') drop(); const [a, b] = [...P.values()]; loupe = null; G = { type: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; return; } if (P.size > 2) return;
    const fat = e.pointerType === 'mouse' ? 11 : 22, t = v(); G = { type: 'tap', x, y, x0: x, y0: y };
    if (mode === 'corner' && act) { const L = pts(act).map(a => [a.x, a.y]), i = near(x, y, fat, L); if (i >= 0) { const s = toScr(...L[i]); G = { ...G, type: 'grab', i, dx: s[0] - x, dy: s[1] - y, L }; }
      else if (!open && L.length > 2) { const M = L.map((a, j) => { const b = L[(j + 1) % L.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1]) * k]; }), j = near(x, y, fat * .8, M); if (j >= 0 && M[j][2] > 56) { const s = toScr(M[j][0], M[j][1]); G = { ...G, type: 'grab', i: j + 1, add: 1, dx: s[0] - x, dy: s[1] - y, L: [...L.slice(0, j + 1), [M[j][0], M[j][1]], ...L.slice(j + 1)] }; } } }
    if (LINES[mode] && at2(mode).length) { const L = at2(mode), i = near(x, y, fat, L); if (i >= 0) { const s = toScr(...L[i]); G = { ...G, type: 'grab', ref: LINES[mode], i, dx: s[0] - x, dy: s[1] - y, L }; } }
    if (G.type === 'tap' && e.pointerType !== 'mouse' && mode !== 'find' && mode !== 'view') holdT = setTimeout(() => { if (G?.type === 'tap') { G.type = 'aim'; aim(G.x, G.y); } }, 320);
  });
  const aim = (x, y) => { loupe = toMap(x, y - 46); redraw(); }; // the cross sits above the finger
  const drop = () => { const { i, L, ref } = G, m = L[i]; loupe = null; api.edit(t => { if (ref) t[ref] = L.map(a => ({ x: snap(a[0]), y: snap(a[1]) })); else { const keep = act; setPts(t, keep, L); sel = i; } }); };
  can.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId) || !G) return; const [x, y] = at(e); P.set(e.pointerId, [x, y]);
    if (G.type === 'pinch') { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2; ox -= (cx - G.x) / k; oy -= (cy - G.y) / k; zoom(d / (G.d || 1), cx, cy); Object.assign(G, { d, x: cx, y: cy }); return; }
    if (G.type === 'aim') { G.x = x; G.y = y; return aim(x, y); } const far = Math.hypot(x - G.x0, y - G.y0) > (e.pointerType === 'mouse' ? 4 : 9);
    if (G.type === 'tap' && far) { clearTimeout(holdT); G.type = 'pan'; } if (G.type === 'grab' && far) G.type = 'drag';
    if (G.type === 'pan') { ox -= (x - G.x) / k; oy -= (y - G.y) / k; G.x = x; G.y = y; fitted = false; moved(); }
    if (G.type === 'drag') { const m = toMap(x + G.dx, y + G.dy); G.L[G.i] = [Math.min(src.W, Math.max(0, m[0])), Math.min(src.H, Math.max(0, m[1]))]; loupe = Object.assign([...G.L[G.i]], { drag: 1 }); const t = v(), r = G.ref || 'ref', pv = t.pts, rv = t[r]; if (G.ref) t[r] = G.L.map(a => ({ x: a[0], y: a[1] })); else setPts(t, act, G.L); sel = G.ref ? -1 : G.i; cancelAnimationFrame(raf); draw(); t.pts = pv; t[r] = rv; }
  });
  const end = (e, ok) => {
    if (!P.delete(e.pointerId)) return; clearTimeout(holdT); const q = G; if (!q) return; if (q.type === 'pinch') { G = P.size ? { type: 'rest' } : null; return; } if (P.size) return; G = null; const l = loupe; loupe = null; redraw(); if (!ok) return;
    if (q.type === 'drag') { G = q; drop(); G = null; } else if (q.type === 'aim' && l) tap(...toScr(...l), [l[0], l[1]], 7); else if (q.type === 'grab' && !q.add && !q.ref) { if (open && q.i === 0 && q.L.length > 2) finish(); else { sel = q.i; bar(); } } else if (q.type === 'tap' || q.type === 'grab') tap(q.x0, q.y0);
  };
  can.addEventListener('pointerup', e => end(e, true)); can.addEventListener('pointercancel', e => end(e, false)); can.addEventListener('contextmenu', e => e.preventDefault());
  can.addEventListener('wheel', e => { if (!shown()) return; e.preventDefault(); const [x, y] = at(e); zoom(Math.exp(-Math.max(-80, Math.min(80, e.deltaY * (e.deltaMode ? 20 : 1))) * .004), x, y); }, { passive: false });
  can.addEventListener('keydown', e => {
    if (!shown() || e.ctrlKey || e.metaKey) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], [w, h] = size(); cross ||= d || e.key === 'Enter' ? toMap(w / 2, h / 2) : null;
    if (d) { const s = (e.shiftKey ? 1 : 12) / k; cross = [Math.min(src.W, Math.max(0, cross[0] + d[0] * s)), Math.min(src.H, Math.max(0, cross[1] + d[1] * s))]; const [x, y] = toScr(...cross); if (x < 20 || y < 20 || x > w - 20 || y > h - 20) { ox = cross[0] - w / 2 / k; oy = cross[1] - h / 2 / k; } moved(); }
    else if (e.key === 'Enter') tap(...toScr(...cross), cross, 7); else if (e.key === '+' || e.key === '=') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4); else if (e.key === 'Delete' || e.key === 'Backspace') q('#mdel').click(); else return; e.preventDefault();
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.step) go(+d.step); else if (d.ask) { ask = d.ask; bar(); } else if (d.scale) api.edit(t => { t.scale = d.scale; }); else if (d.how) { api.edit(t => { t.how = d.how; }); go(2); } else if (d.mode) { if (d.mode === 'quad' && mode === 'quad') setMode('view'); else setMode(d.mode); } else if (d.plot) { act = +d.plot; sel = -1; open = pts(act).length < 3; setMode('corner'); }
    else if (d.drop) { const n = +d.drop; if (act >= n) act = Math.max(act === n ? 0 : act - 1, 0); open = false; sel = -1; api.edit(t => { t.plots.splice(n - 1, 1); t.pts = t.pts.filter(a => a.p !== n).map(a => ({ ...a, p: a.p > n ? a.p - 1 : a.p })); if (+t.refP === n) { t.refP = 1; t.refA = ''; } else if (+t.refP > n) t.refP--; if (!act) act = t.plots.length; }); toast(L('Plot deleted. Undo brings it back.', 'कित्ता हटाइयो। “पछाडि” थिचे फर्किन्छ।')); }
    else ({ min: () => zoom(1.5), mout: () => zoom(1 / 1.5), mfit: fit, mprev: () => turnPage(-1), mnext: () => turnPage(1), mdone: finish, mnew: startNew, nknext: next, nkback: () => go(step - 1), nkx: () => { ask = ''; bar(); }, mback: unflat,
      mtry: () => { const p = $('#preset'); p.value = 'Practice map'; act = 1; open = false; p.dispatchEvent(new Event('input', { bubbles: true })); go(2); }, mredo: () => { const n = +v().refP; open = true; sel = -1; act = n; api.edit(t => { t.pts = t.pts.filter(a => a.p !== n); t.refA = ''; }); setMode('corner'); }, mdel: () => { if (sel < 0) return; const L = pts(act).map(a => [a.x, a.y]); L.splice(sel, 1); sel = Math.min(sel, L.length - 1); if (L.length < 3) open = true; api.edit(t => setPts(t, act, L)); } })[b.id]?.();
  });
  el.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'nkask') return answer(); const n = digits(q('#mkit').value).replace(/\D/g, ''), hit = n && src?.words ? src.words.filter(w => w.t === n) : []; if (!hit.length) return toast(n ? L(`Kitta ${n} is not written on this page.`, `कित्ता ${n} यो पृष्ठमा लेखिएको छैन।`) : L('Type a kitta number.', 'कित्ता नम्बर लेख्नुहोस्।')); q('#mkit').blur(); search([hit[0].x, hit[0].y], n, hit.length); });
  el.addEventListener('input', e => { const i = e.target.dataset.name; if (i != null) { e.stopPropagation(); api.edit(t => { t.plots[i].name = e.target.value; }, 'name' + i, true); }
    const f = e.target.dataset.nf; if (f) { e.stopPropagation(); const x = digits(e.target.value); api.edit(t => { t[f] = f === 'refP' ? +x : x; if (f === 'refP') { t.refA = ''; act = +x; } }, 'f' + f, true); bar(); redraw(); } });
  el.addEventListener('change', e => { if (e.target.type !== 'file') return; const f = e.target.files[0]; e.target.value = ''; if (f) load(f); });
  new ResizeObserver(() => { if (!live()) return; if (src && (fitted || !can.width)) fit(); else redraw(); }).observe(can);
  ['dragover', 'drop'].forEach(n => q('.mwrap').addEventListener(n, e => { e.preventDefault(); if (n === 'drop' && e.dataTransfer.files[0]) load(e.dataTransfer.files[0]); }));
  setMode(step === 2 ? (v().how === 'scale' ? 'view' : v().how === 'line' ? 'line' : 'corner') : step === 3 ? 'corner' : 'view'); return { sync };
}
