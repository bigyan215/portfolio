/* Land area from a survey map (naapi naksha). First the sums, then the tool, then the map on the screen.
   Corners are kept in map units: millimetres on the sheet for a PDF, pixels for a photo. */
const NK = (() => {
  const hypot = Math.hypot, area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  const sides = p => p.map((a, i) => { const b = p[(i + 1) % p.length]; return hypot(a[0] - b[0], a[1] - b[1]); });
  const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const crosses = p => { const n = p.length; for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (!i && j === n - 1) continue; const a = p[i], b = p[i + 1], c = p[j], d = p[(j + 1) % n]; if (turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0) return true; } return false; };
  const dented = p => { const s = p.map((a, i) => turn(p[(i + p.length - 1) % p.length], a, p[(i + 1) % p.length])); return s.some(x => x > 0) && s.some(x => x < 0); }; // not every corner turns the same way
  const toLine = (p, a, b) => { const L = hypot(b[0] - a[0], b[1] - a[1]); return L ? Math.abs(turn(a, b, p)) / L : hypot(p[0] - a[0], p[1] - a[1]); };
  // Metres on the ground for one map unit, or null when the size is not set yet
  const FT = .3048, metres = (x, u) => +String(x).replace(/,/g, '') * (u === 'ft' ? FT : 1);
  const mpu = v => {
    if (v.how === 'line') { const [a, b] = v.ref, d = a && b ? hypot(a.x - b.x, a.y - b.y) : 0, m = metres(v.known, v.knownU); return d && m > 0 ? m / d : null; }
    if (v.how === 'plot') { const p = v.pts.filter(a => a.p === +v.refP).map(a => [a.x, a.y]), A = p.length > 2 ? area(p) : 0, D = deed(v.refU, v.refA); return A && D > 0 ? Math.sqrt(D / A) : null; }
    const n = +String(v.scale).replace(/,/g, ''), mm = v.kind === 'img' ? 25.4 / +v.dpi : 1; return n >= 50 && n <= 50000 && mm > 0 && isFinite(mm) ? mm * n / 1000 : null;
  };
  // A second known line: how long the map says it is, how long it really is, and how far out that is
  const second = (v, k) => { const [a, b] = v.chk, real = metres(v.chkL, v.chkU); if (!k || !b || !(real > 0)) return null; const got = hypot(a.x - b.x, a.y - b.y) * k, off = got / real - 1; return { got, real, off, ok: Math.abs(off) <= .02, area: (1 + off) ** 2 - 1 }; };

  /* Straightening a photo: the four paper corners, tapped in any order, are moved onto a true rectangle */
  const clockwise = q => { const cx = q.reduce((s, a) => s + a[0], 0) / 4, cy = q.reduce((s, a) => s + a[1], 0) / 4, p = [...q].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx)); let i = 0; p.forEach((a, j) => { if (a[0] + a[1] < p[i][0] + p[i][1]) i = j; }); return [...p.slice(i), ...p.slice(0, i)]; };
  const lens = (from, to) => { // the eight numbers that carry four points onto four others
    const M = []; from.forEach(([x, y], i) => { const [X, Y] = to[i]; M.push([x, y, 1, 0, 0, 0, -x * X, -y * X, X], [0, 0, 0, x, y, 1, -x * Y, -y * Y, Y]); });
    for (let c = 0; c < 8; c++) { let r = c; for (let i = c + 1; i < 8; i++) if (Math.abs(M[i][c]) > Math.abs(M[r][c])) r = i; if (Math.abs(M[r][c]) < 1e-12) return null; [M[c], M[r]] = [M[r], M[c]]; for (let i = 0; i < 8; i++) if (i !== c) { const f = M[i][c] / M[c][c]; for (let j = c; j < 9; j++) M[i][j] -= f * M[c][j]; } }
    return M.map((r, i) => r[8] / r[i]);
  };
  const carry = (h, [x, y]) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
  // "0-8-2-1" and the like, in square metres
  const UNIT = { rapd: [508.72, 508.72 / 16, 508.72 / 64, 508.72 / 256], bkd: [6772.63, 6772.63 / 20, 6772.63 / 400], m2: [1], sqft: [.09290304] };
  const deed = (u, t) => { const p = String(t).trim().replace(/,/g, '').split(/\s*-\s*/), k = UNIT[u]; if (!k || !p[0] || p.length > k.length || p.some(x => !/^\d+(\.\d+)?$/.test(x))) return null; return p.reduce((s, x, i) => s + x * k[i], 0); };

  /* Finding a boundary. g holds grey levels; the tapped point spreads out until it meets dark lines. */
  const darkMask = (g, w, h) => { // darker than the paper around it, so shadows and yellow paper do not matter
    const I = new Float64Array((w + 1) * (h + 1)), R = Math.max(12, Math.round(Math.min(w, h) / 40)), m = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.max(0, x - R), b = Math.min(w, x + R + 1), c = Math.max(0, y - R), d = Math.min(h, y + R + 1), M = (I[d * (w + 1) + b] - I[c * (w + 1) + b] - I[d * (w + 1) + a] + I[c * (w + 1) + a]) / ((b - a) * (d - c)); if (g[y * w + x] < M - Math.max(14, M * .1)) m[y * w + x] = 1; }
    return m;
  };
  const grow = (m, w, h, r) => { if (!r) return m; let a = m; for (const s of [1, w]) { const o = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) if (a[i]) { const x = s === 1 ? i % w : 0; for (let k = -r; k <= r; k++) { if (s === 1 && (x + k < 0 || x + k >= w)) continue; const j = i + k * s; if (j >= 0 && j < o.length) o[j] = 1; } } a = o; } return a; };
  const flood = (m, w, h, sx, sy) => {
    const f = new Uint8Array(w * h), st = [sy * w + sx]; f[st[0]] = 1; let n = 0, edge = false;
    while (st.length) { const i = st.pop(), x = i % w, y = (i - x) / w; n++; if (!x || !y || x === w - 1 || y === h - 1) { edge = true; break; } for (const j of [i - 1, i + 1, i - w, i + w]) if (!m[j] && !f[j]) { f[j] = 1; st.push(j); } }
    return { f, n, edge };
  };
  const outline = (f, w, h) => { // walk round the outside of the filled part
    let s = f.indexOf(1); const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && f[y * w + x]; let x = s % w, y = (s - x) / w, d = 0; const x0 = x, y0 = y, out = [];
    for (let guard = 0; guard < 8 * (w + h) * 20; guard++) { out.push([x, y]); let k = (d + 6) % 8, t = 0; for (; t < 8 && !at(x + D[k][0], y + D[k][1]); t++) k = (k + 1) % 8; if (t === 8) break; x += D[k][0]; y += D[k][1]; d = k; if (x === x0 && y === y0) break; }
    return out;
  };
  const thin = (p, eps) => { // Douglas-Peucker on a closed line
    const keep = new Uint8Array(p.length), far = a => p.reduce((b, q, i) => hypot(q[0] - p[a][0], q[1] - p[a][1]) > hypot(p[b][0] - p[a][0], p[b][1] - p[a][1]) ? i : b, a), a = far(0), b = far(a), n = p.length;
    const go = (i, j) => { const A = p[i % n], B = p[j % n]; let m = 0, k = -1; for (let q = i + 1; q < j; q++) { const d = toLine(p[q % n], A, B); if (d > m) { m = d; k = q; } } if (m > eps) { keep[k % n] = 1; go(i, k); go(k, j); } };
    keep[a] = keep[b] = 1; const [lo, hi] = [Math.min(a, b), Math.max(a, b)]; go(lo, hi); go(hi, lo + n); return p.filter((_, i) => keep[i]);
  };
  const meet = (a, b) => { const d = a[2] * b[3] - a[3] * b[2]; if (Math.abs(d) < .12) return null; const t = ((b[0] - a[0]) * b[3] - (b[1] - a[1]) * b[2]) / d; return [a[0] + a[2] * t, a[1] + a[3] * t]; };
  // Each side of the rough shape is moved onto the middle of the drawn line, then the sides are joined again
  const settle = (p, m, w, h, r) => {
    const s = p.reduce((q, a, i) => { const b = p[(i + 1) % p.length]; return q + a[0] * b[1] - b[0] * a[1]; }, 0) > 0 ? 1 : -1;
    const L = p.map((a, i) => {
      const b = p[(i + 1) % p.length], len = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], n = [u[1] * s, -u[0] * s], hit = [], K = Math.max(5, Math.min(60, Math.round(len / 3)));
      for (let k = 0; k < K; k++) { const t = len * (.1 + .8 * (k + .5) / K), x = a[0] + u[0] * t, y = a[1] + u[1] * t; let q0 = null, q1 = null; for (let q = -3; q <= r + 16; q += .5) { const X = Math.round(x + n[0] * q), Y = Math.round(y + n[1] * q), on = X >= 0 && Y >= 0 && X < w && Y < h && m[Y * w + X]; if (on) { q0 ??= q; q1 = q; } else if (q0 != null) break; } if (q0 != null && q1 - q0 < 14) hit.push([t, (q0 + q1) / 2]); }
      const med = a => a.sort((x, y) => x - y)[a.length >> 1]; let o = r + 1, g = 0;
      if (hit.length >= K * .3) { o = med(hit.map(q => q[1])); const ok = hit.filter(q => Math.abs(q[1] - o) < 3); if (ok.length > 7 && len > 30) { const mt = ok.reduce((z, q) => z + q[0], 0) / ok.length, mo = ok.reduce((z, q) => z + q[1], 0) / ok.length, den = ok.reduce((z, q) => z + (q[0] - mt) ** 2, 0); g = ok.reduce((z, q) => z + (q[0] - mt) * (q[1] - mo), 0) / den; o = mo - g * mt; } }
      return [a[0] + n[0] * o, a[1] + n[1] * o, u[0] + n[0] * g, u[1] + n[1] * g, len];
    });
    return p.map((a, i) => { const A = L[(i + p.length - 1) % p.length], B = L[i], x = meet(A, B), e = [A[0] + A[2] * A[4], A[1] + A[3] * A[4]], mid = [(e[0] + B[0]) / 2, (e[1] + B[1]) / 2]; return x && hypot(x[0] - mid[0], x[1] - mid[1]) < 14 + r * 2 ? x : mid; });
  };
  const tidy = p => { // drop tiny false sides at a corner, and corners that lie on a straight side
    for (let go = true; go && p.length > 3;) { go = false; for (let i = 0; i < p.length; i++) {
      const n = p.length, z = p[(i + n - 1) % n], a = p[i], b = p[(i + 1) % n], c = p[(i + 2) % n], L = hypot(a[0] - b[0], a[1] - b[1]);
      if (toLine(a, z, b) < 1.6) { p = p.filter((_, j) => j !== i); go = true; break; }
      if (L < 11) { const u = (s, e) => { const l = hypot(e[0] - s[0], e[1] - s[1]) || 1; return [s[0], s[1], (e[0] - s[0]) / l, (e[1] - s[1]) / l]; }, x = n > 3 && meet(u(z, a), u(b, c)), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], k = x && hypot(x[0] - m[0], x[1] - m[1]) < 14 ? x : m; p = p.map((q, j) => j === i ? k : q).filter((_, j) => j !== (i + 1) % n); go = true; break; }
    } } return p;
  };
  function find(g, w, h, sx, sy) {
    const m = darkMask(g, w, h); let why = 'open';
    for (const r of [1, 2, 4]) {
      const wall = grow(m, w, h, r); let x = Math.round(sx), y = Math.round(sy), best = null; // step off a number or line if the tap landed on one
      for (let R = 0; R <= 14 && !best; R++) for (let dy = -R; dy <= R && !best; dy++) for (let dx = -R; dx <= R; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== R) continue; const X = x + dx, Y = y + dy; if (X > 0 && Y > 0 && X < w - 1 && Y < h - 1 && !wall[Y * w + X]) { best = [X, Y]; break; } }
      if (!best) { why = 'dark'; break; } const q = flood(wall, w, h, ...best); if (q.edge) continue; if (q.n < Math.max(150, w * h * .0004)) { why = 'small'; break; }
      const P = outline(q.f, w, h), eps = Math.max(2.2, Math.sqrt(q.n) * .012); let p = thin(P, eps); if (p.length < 3) { why = 'small'; break; }
      p = settle(p, m, w, h, r); p = tidy(thin(p, eps * .6)); if (p.length < 3 || p.length > 120 || crosses(p)) { why = 'messy'; continue; } return { pts: p };
    }
    return { why };
  }
  /* The exact drawn corner nearest to a tap, so a finger and a mouse give the same point. g holds grey levels. */
  const corner = (g, w, h, x, y, R, keep = .2) => {
    const X = new Float32Array(w * h), Y = new Float32Array(w * h), r = 3; for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; X[k] = (g[k + 1] - g[k - 1]) / 2; Y[k] = (g[k + w] - g[k - w]) / 2; }
    const bend = (i, j) => { let a = 0, b = 0, c = 0; for (let q = j - r; q <= j + r; q++) for (let p = i - r; p <= i + r; p++) { const k = q * w + p; a += X[k] * X[k]; b += X[k] * Y[k]; c += Y[k] * Y[k]; } const m = (a + c) / 2, s = Math.sqrt((a - c) ** 2 / 4 + b * b); return m - s > .1 * (m + s) ? m - s : 0; }; // large only where edges run in two directions
    const M = new Float32Array(w * h); let top = 0; for (let j = r + 1; j < h - r - 1; j++) for (let i = r + 1; i < w - r - 1; i++) if (hypot(i - x, j - y) <= R) { const v = bend(i, j); M[j * w + i] = v; if (v > top) top = v; }
    if (top < 3000) return null; let best = null, d = Infinity;
    for (let j = 5; j < h - 5; j++) for (let i = 5; i < w - 5; i++) { const v = M[j * w + i]; if (v < top * keep) continue; const e = hypot(i - x, j - y); if (e >= d) continue; let peak = true; for (let q = -4; q <= 4 && peak; q++) for (let p = -4; p <= 4; p++) if (M[(j + q) * w + i + p] > v) { peak = false; break; } if (peak) { best = [i, j]; d = e; } }
    if (!best) return null; let [u, v] = best;
    for (let t = 0; t < 12; t++) { // the point that lies on all the edges around it, to a part of a pixel
      let a = 0, b = 0, c = 0, e = 0, f = 0; const s = 5, i0 = Math.round(u), j0 = Math.round(v); for (let j = Math.max(1, j0 - 9); j <= Math.min(h - 2, j0 + 9); j++) for (let i = Math.max(1, i0 - 9); i <= Math.min(w - 2, i0 + 9); i++) { const k = j * w + i, z = Math.exp(-((i - u) ** 2 + (j - v) ** 2) / (2 * s * s)), A = z * X[k] * X[k], B = z * X[k] * Y[k], C = z * Y[k] * Y[k]; a += A; b += B; c += C; e += A * i + B * j; f += B * i + C * j; }
      const D = a * c - b * b; if (D < 1e-6 * (a + c) ** 2) break; const U = (c * e - b * f) / D, V = (a * f - b * e) / D, go = hypot(U - u, V - v); if (hypot(U - best[0], V - best[1]) > 8) break; u = U; v = V; if (go < .005) break;
    }
    return [u, v];
  };
  return { corner, area, sides, inside, crosses, dented, toLine, mpu, deed, find, metres, second, clockwise, lens, carry };
})();
if (typeof module !== 'undefined') module.exports = NK;

/* ----- English and Nepali words for this tool ----- */
const NL = { on: false, set(x) { this.on = x; try { localStorage.setItem('khaka-lang', x ? 'ne' : 'en'); } catch { } } };
try { NL.on = (localStorage.getItem('khaka-lang') || localStorage.getItem('lang')) === 'ne'; } catch { }
// Nepali only on the tool's own screen, so the project report stays in one language
const L = (en, ne) => NL.on && document.getElementById('nk') ? ne : en;
const NE = {
  'Land area from a map': 'नक्साबाट जग्गाको क्षेत्रफल', 'Open a PDF or photo of a naapi naksha (नापी नक्सा), mark the plot corners and read its area.': 'नापी नक्साको PDF वा फोटो खोल्नुहोस्, कित्ताका कुना चिन्ह लगाउनुहोस् र क्षेत्रफल हेर्नुहोस्।',
  Undo: 'पछाडि', Redo: 'अगाडि', 'Copy results': 'नतिजा कपी', 'Save CSV': 'CSV सेभ', Print: 'प्रिन्ट', Checks: 'जाँच', Working: 'हिसाब', 'Carry on with these numbers': 'यही नापले अगाडि बढ्नुहोस्',
  'Finished?': 'सकियो?', 'Put these results in the project report, with the drawing, checks and working.': 'यो नतिजा, चित्र र हिसाब परियोजना प्रतिवेदनमा राख्नुहोस्।', 'Make report': 'प्रतिवेदन बनाउनुहोस्',
  'This file could not be opened. Use a PDF, JPG or PNG.': 'यो फाइल खुलेन। PDF, JPG वा PNG चलाउनुहोस्।', 'The PDF reader did not load. Check your internet and try again.': 'PDF पढ्ने भाग खुलेन। इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।',
  'This PDF has a password. Save a copy without one, then open that.': 'यो PDF मा पासवर्ड छ। पासवर्ड नभएको प्रति सेभ गरेर खोल्नुहोस्।', 'This PDF could not be read. Try a photo or a fresh scan.': 'यो PDF पढ्न सकिएन। फोटो वा नयाँ स्क्यान प्रयास गर्नुहोस्।', 'This page could not be read. Try a photo or a fresh scan.': 'यो पृष्ठ पढ्न सकिएन। फोटो वा नयाँ स्क्यान प्रयास गर्नुहोस्।'
};

/* ----- The tool ----- */
if (typeof TOOLS !== 'undefined') {
  const hid = (k, v, more) => ({ k, l: k, v, hide: true, ...more }), one = a => a.length === 1, say = (k, v) => hid(k, v, { txt: true }), menu = (k, v, o) => ({ ...pick(k, k, v, o), hide: true }), xy = [col('x', 'x'), col('y', 'y')];
  const hill = m => E.ropani(m).join('-'), plain = m => E.bigha(m).join('-');
  TOOLS.splice(TOOLS.findIndex(t => t.id === 'level'), 0, {
    id: 'naksa', group: 'Survey and site', name: 'Land area from a map', one: 'Open a PDF or photo of a naapi naksha (नापी नक्सा), mark the plot corners and read its area.', wide: true, tr: s => NL.on ? NE[s] || s : s,
    // Every input sits beside the map, in the step that needs it (mapview.js), so none is listed in the ordinary form
    fields: [menu('how', 'scale', ['scale', 'line', 'plot']), say('scale', 500), say('dpi', 300), say('known', ''), menu('knownU', 'm', ['m', 'ft']), say('refP', 1), menu('refU', 'rapd', ['rapd', 'bkd', 'm2', 'sqft']), say('refA', ''), say('chkL', ''), menu('chkU', 'm', ['m', 'ft']),
      menu('deedU', 'no', ['no', 'rapd', 'bkd', 'm2', 'sqft']), say('deed', ''), say('kind', 'sample'), say('file', ''), say('pg', 1), say('W', 260), say('H', 180), say('paper', '')],
    tables: [{ k: 'plots', l: 'Plots', hide: true, min: 0, max: 60, cols: [col('name', 'Name', 'txt')], rows: [{ name: 'Kitta 102' }], add: { name: '' } },
      { k: 'pts', l: 'Corners', hide: true, min: 0, max: 3000, cols: [col('p', 'Plot'), ...xy], rows: [[71, 36], [119, 34], [122, 82], [73, 86]].map(([x, y]) => ({ p: 1, x, y })), add: { p: 1, x: 0, y: 0 } },
      ...[['ref', 'Known line', 2], ['chk', 'Second known line', 2], ['quad', 'Paper corners', 4]].map(([k, l, max]) => ({ k, l, hide: true, min: 0, max, cols: xy, rows: [], add: { x: 0, y: 0 } }))],
    presets: { 'Practice map': {} },
    told: v => { const u = { rapd: 'ropani-aana-paisa-dam', bkd: 'bigha-kattha-dhur', m2: 'm²', sqft: 'sq ft' }; return [['Map', v.kind === 'sample' ? 'Practice map' : v.file], ['Size set from', v.how === 'line' ? `A line ${v.known} ${v.knownU} long` : v.how === 'plot' ? `The Lalpurja area of ${v.plots[v.refP - 1]?.name || 'one plot'}, ${v.refA} ${u[v.refU]}` : `The printed scale, 1:${v.scale}`], ...(v.kind === 'flat' ? [['Photo', `Straightened to ${v.paper}`]] : []), ...(v.chk.length > 1 && v.chkL ? [['Second known line', `${v.chkL} ${v.chkU}`]] : []), ...(v.deedU !== 'no' && v.deed ? [['Area on the Lalpurja', `${v.deed} ${u[v.deedU]}`]] : [])]; },
    run(v) {
      const px = v.kind === 'img', k = NK.mpu(v), all = v.plots.map((q, i) => ({ name: q.name || `${L('Plot', 'कित्ता')} ${i + 1}`, n: i + 1, pts: v.pts.filter(a => a.p === i + 1).map(a => [a.x, a.y]) })), P = all.filter(q => q.pts.length > 2);
      const none = say => ({ P, k, say, key: [], work: [[L('Nothing measured yet', 'अझै नापिएको छैन'), L('Mark at least three corners of a plot.', 'कित्ताका कम्तीमा तीन कुना चिन्ह लगाउनुहोस्।')]] });
      if (!k) return none(L('The size is not set yet. Go back to step 2.', 'नाप मिलाइएको छैन। चरण २ मा फर्कनुहोस्।'));
      if (!P.length) return none(L('No plot is marked yet. Go back to step 3.', 'कुनै कित्ता चिन्ह लगाइएको छैन। चरण ३ मा फर्कनुहोस्।'));
      P.forEach(q => { q.m2 = NK.area(q.pts) * k * k; q.s = NK.sides(q.pts).map(s => s * k); q.per = q.s.reduce((a, b) => a + b, 0); q.bad = NK.crosses(q.pts); });
      const by = v.how === 'plot' && P.find(q => q.n === +v.refP), only = by && one(P), rest = by ? P.filter(q => q !== by) : P, M = only ? P : rest; // the plot that set the size is not itself a result
      const A = M.reduce((s, q) => s + q.m2, 0), all2 = P.reduce((s, q) => s + q.m2, 0), per = P.reduce((s, q) => s + q.per, 0), bad = P.filter(q => q.bad), paper = v.how === 'scale', off = paper ? per * .0002 * String(v.scale).replace(/,/g, '') : 0, C = NK.second(v, k);
      let D = null; if (v.deedU !== 'no' && String(v.deed).trim() && rest.length) D = NK.deed(v.deedU, v.deed);
      const unit = px ? L('pixel', 'पिक्सेल') : 'mm', pc = x => fmt(Math.abs(x) * 100, 1), on = px ? '' : L(` The map is about 1:${fmt(k * 1000, 0)}.`, ` नक्साको स्केल लगभग 1:${fmt(k * 1000, 0)} हो।`), head = ['Plot', 'm²', 'Sq ft', 'Ropani', 'Bigha', 'Boundary (m)'];
      const area = only ? L(`The size is set from ${by.name}. Mark another plot to measure it.`, `${by.name} बाट नाप मिलाइयो। अर्को कित्ता नाप्न त्यसका कुना चिन्ह लगाउनुहोस्।`) : `${one(M) ? M[0].name : L(`${M.length} plots together`, `${M.length} कित्ता जम्मा`)}: ${fmt(A, 1)} m², ${L(`or ${hill(A)} in ropani-aana-paisa-dam.`, `अर्थात् ${hill(A)} (रोपनी-आना-पैसा-दाम)।`)}`;
      return {
        P, k, ok: bad.length || C && !C.ok ? false : null,
        say: bad.length ? L(`The sides of ${bad[0].name} cross each other. Put its corners in order round the plot.`, `${bad[0].name} का साइड एकअर्कामा काटिएका छन्। कुनाहरू क्रमैसँग राख्नुहोस्।`) : area + (C && !C.ok ? ' ' + L(`But your second line is ${pc(C.off)}% too ${C.off > 0 ? 'long' : 'short'}, so the area may be about ${pc(C.area)}% too ${C.off > 0 ? 'big' : 'small'}.`, `तर दोस्रो रेखा ${pc(C.off)}% ${C.off > 0 ? 'लामो' : 'छोटो'} आयो, त्यसैले क्षेत्रफल लगभग ${pc(C.area)}% ${C.off > 0 ? 'बढी' : 'कम'} हुन सक्छ।`) : ''),
        key: [[L('Area', 'क्षेत्रफल'), fmt(A, 1), 'm²'], [L('Square feet', 'वर्ग फिट'), fmt(A / .09290304, 0), 'sq ft'], [L('Hill units', 'पहाडी नाप'), hill(A), L('ropani-aana-paisa-dam', 'रोपनी-आना-पैसा-दाम')], [L('Terai units', 'तराई नाप'), plain(A), L('bigha-kattha-dhur', 'बिघा-कठ्ठा-धुर')],
          ...(D > 0 ? [[L('Against the Lalpurja', 'लालपुर्जासँग तुलना'), `${A >= D ? '+' : '−'}${fmt(Math.abs(A - D), 1)} m²`, L(`${pc((A - D) / D)}% ${A >= D ? 'more' : 'less'} than ${fmt(D, 1)} m²`, `${fmt(D, 1)} m² भन्दा ${pc((A - D) / D)}% ${A >= D ? 'बढी' : 'कम'}`) + (by ? L(`, without ${by.name}`, `, ${by.name} बाहेक`) : '')]] : []),
          ...(paper ? [[L('Could be off by', 'फरक पर्न सक्ने'), `${fmt(off, off < 10 ? 1 : 0)} m²`, L('if every line is 0.2 mm out on paper', 'हरेक रेखा कागजमा ०.२ mm फरक भए')]] : [])],
        checks: C ? [[C.ok, L('Second known line', 'थाहा भएको दोस्रो रेखा'), L(`${fmt(C.got)} m on the map, ${fmt(C.real)} m in real life`, `नक्सामा ${fmt(C.got)} m, वास्तविक ${fmt(C.real)} m`)]] : [],
        tables: [{ h: L('Plots', 'कित्ताहरू'), head: NL.on ? head.map((h, i) => L(h, ['कित्ता', 'm²', 'वर्ग फिट', 'रोपनी', 'बिघा', 'घेरा (m)'][i])) : head, rows: [...P.map(q => [q.name + (q === by ? L(' (from the Lalpurja)', ' (लालपुर्जाबाट)') : ''), fmt(q.m2, 1), fmt(q.m2 / .09290304, 0), hill(q.m2), plain(q.m2), fmt(q.per, 1)]), ...(one(P) ? [] : [[L('Together', 'जम्मा'), fmt(all2, 1), fmt(all2 / .09290304, 0), hill(all2), plain(all2), '']])] },
          { h: L('Length of each side', 'हरेक साइडको लम्बाइ'), head: [L('Plot', 'कित्ता'), L('Sides in order (m)', 'क्रमैसँग साइड (m)')], rows: P.flatMap(q => [[q.name, q.s.map(s => s.toFixed(2)).join(', ')], ...(q.pts.length > 3 && q.pts.length < 9 ? [[`${q.name}, ${L('diagonals', 'विकर्ण')}`, (q.pts.length === 4 ? [[0, 2], [1, 3]] : q.pts.slice(2, -1).map((_, i) => [0, i + 2])).map(([a, b]) => `${L(`${a + 1} to ${b + 1}`, `${a + 1} देखि ${b + 1}`)}: ${(Math.hypot(q.pts[a][0] - q.pts[b][0], q.pts[a][1] - q.pts[b][1]) * k).toFixed(2)}`).join(', ')]] : [])]) }],
        send: bad.length ? [] : [{ to: 'plot', label: L('See what can be built here', 'यहाँ के बनाउन सकिन्छ हेर्नुहोस्'), v: one(M) && M[0].pts.length === 4 && !NK.dented(M[0].pts) ? { how: 'sides', u: 'm', ...Object.fromEntries('abcd'.split('').map((n, i) => [n, +M[0].s[i].toFixed(2)])), e: +(Math.hypot(M[0].pts[0][0] - M[0].pts[2][0], M[0].pts[0][1] - M[0].pts[2][1]) * k).toFixed(2) } : { how: 'area', area: +A.toFixed(2) } }],
        work: [[L('Size', 'नाप'), (v.how === 'line' ? L(`${fmt(NK.metres(v.known, v.knownU))} m on the ground is ${fmt(NK.metres(v.known, v.knownU) / k, 1)} ${px ? 'pixels' : 'mm'} on the map, so 1 ${unit} = ${fmt(k, 4)} m.`, `जमिनको ${fmt(NK.metres(v.known, v.knownU))} m नक्सामा ${fmt(NK.metres(v.known, v.knownU) / k, 1)} ${unit} छ, त्यसैले 1 ${unit} = ${fmt(k, 4)} m।`)
          : by ? L(`${by.name} is ${fmt(by.m2, 1)} m² on the Lalpurja and ${fmt(by.m2 / k / k, 1)} square ${px ? 'pixels' : 'mm'} on the map, so 1 ${unit} = √(${fmt(by.m2, 1)} / ${fmt(by.m2 / k / k, 1)}) = ${fmt(k, 4)} m.`, `${by.name} लालपुर्जामा ${fmt(by.m2, 1)} m² र नक्सामा ${fmt(by.m2 / k / k, 1)} वर्ग ${unit} छ, त्यसैले 1 ${unit} = √(${fmt(by.m2, 1)} / ${fmt(by.m2 / k / k, 1)}) = ${fmt(k, 4)} m।`)
            : px ? `1 ${unit} = 25.4 / ${v.dpi} mm × ${v.scale} / 1000 = ${fmt(k, 4)} m.` : `1 mm × ${v.scale} / 1000 = ${fmt(k, 4)} m.`) + (paper ? '' : on)],
          ...(by ? [[L('What this can and cannot show', 'यसले के देखाउँछ, के देखाउँदैन'), L(`The size comes from the Lalpurja area of ${by.name}, so this cannot check ${by.name} itself. It can measure the other plots on the same map.`, `नाप ${by.name} को लालपुर्जाबाट लिइएको हो, त्यसैले यसले ${by.name} लाई नै जाँच्न सक्दैन। उही नक्साका अरू कित्ता नाप्न सक्छ।`)]] : []),
          ...(v.kind === 'flat' ? [[L('Photo', 'फोटो'), L(`Straightened from its four paper corners to ${v.paper}. This is right only if the paper was flat and really that size.`, `कागजका चार कुनाबाट ${v.paper} मा सिधा पारिएको। कागज समतल र साँच्चै त्यही साइजको भए मात्र यो ठीक हुन्छ।`)]] : []),
          ...(C && !C.ok ? [[L('Second line', 'दोस्रो रेखा'), L('Check both typed lengths and the ends of both lines. If they are right, the photo is tilted or the paper is not flat: straighten it in step 1, or take a new photo from straight above.', 'दुवै लम्बाइ र दुवै रेखाका छेउ जाँच्नुहोस्। ती ठीक भए फोटो ढल्किएको वा कागज समतल नभएको हो: चरण १ मा सिधा पार्नुहोस्, वा ठीक माथिबाट नयाँ फोटो खिच्नुहोस्।')]] : []),
          [L('Area', 'क्षेत्रफल'), L('Coordinate (shoelace) method: A = ½ |Σ (x₁y₂ − x₂y₁)|, times the square of the size above', 'निर्देशाङ्क (shoelace) विधि: A = ½ |Σ (x₁y₂ − x₂y₁)|, माथिको नापको वर्गले गुणन')], [L('Land units', 'जग्गाको एकाइ'), L('1 ropani = 16 aana = 508.72 m². 1 bigha = 20 kattha = 6,772.63 m².', '1 रोपनी = 16 आना = 508.72 m²। 1 बिघा = 20 कठ्ठा = 6,772.63 m²।')],
          [L('Limit', 'सीमा'), L('A plot cut by the edge of the sheet shows only the part on this sheet. A measurement from a map is a guide. The Napi office and a site survey give the legal area.', 'पानाको छेउमा काटिएको कित्ताको यही पानामा परेको भाग मात्र नापिन्छ। नक्साबाट नापेको क्षेत्रफल अनुमान हो। कानुनी क्षेत्रफल नापी कार्यालय र स्थलगत नापीले दिन्छ।')]]
      };
    },
    draw({ P, k }, v, w) {
      if (!k || !P.length) return svg(w, 8, '', L('No plot marked yet', 'कित्ता चिन्ह लगाइएको छैन'));
      const X = P.flatMap(q => q.pts.map(a => a[0])), Y = P.flatMap(q => q.pts.map(a => a[1])), x0 = Math.min(...X), y0 = Math.min(...Y), dx = Math.max(...X) - x0 || 1, dy = Math.max(...Y) - y0 || 1, m = 54, s = Math.min((w - 2 * m) / dx, 320 / dy), ox = (w - dx * s) / 2; let o = '';
      P.forEach(q => {
        const p = q.pts.map(a => [ox + (a[0] - x0) * s, 30 + (a[1] - y0) * s]), cx = p.reduce((a, b) => a + b[0], 0) / p.length, cy = p.reduce((a, b) => a + b[1], 0) / p.length; o += poly(p, 'land', 1);
        if (one(P) && p.length < 16) p.forEach((a, i) => { const b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 44) return; let nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (NK.inside(p, mx + nx * 4, my + ny * 4)) { nx = -nx; ny = -ny; } const off = Math.abs(nx) < .5 ? 12 + 26 * Math.abs(nx) : 14; o += text(mx + nx * off, my + ny * off + 5, `${q.s[i].toFixed(1)} m`, Math.abs(nx) < .5 ? 'middle' : nx > 0 ? 'start' : 'end'); });
        if (one(P) && p.length < 9) p.forEach((a, i) => { const L = Math.hypot(cx - a[0], cy - a[1]) || 1; o += text(a[0] + (cx - a[0]) / L * 20, a[1] + (cy - a[1]) / L * 20 + 5, i + 1); });
        o += text(cx, cy, q.name, 'middle', 'strong') + text(cx, cy + 18, `${fmt(q.m2, 1)} m²`);
      });
      return svg(w, dy * s + 62, o, L('Outline of the measured plots', 'नापिएका कित्ताको आकार'));
    },
    mount: (el, api) => mapView(el, api)
  });
}
