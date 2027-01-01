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
  const mpu = v => {
    if (v.how === 'line') { const [a, b] = v.ref, d = a && b ? hypot(a.x - b.x, a.y - b.y) : 0; return d && +v.known > 0 ? +v.known / d : null; }
    const mm = v.kind === 'img' ? 25.4 / +v.dpi : 1; return +v.scale > 0 && mm > 0 && isFinite(mm) ? mm * +v.scale / 1000 : null;
  };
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
  return { area, sides, inside, crosses, dented, toLine, mpu, deed, find };
})();
if (typeof module !== 'undefined') module.exports = NK;

/* ----- The tool ----- */
if (typeof TOOLS !== 'undefined') {
  const hid = (k, v, more) => ({ k, l: k, v, hide: true, ...more }), one = a => a.length === 1;
  const hill = m => E.ropani(m).join('-'), plain = m => E.bigha(m).join('-'), SCALES = [500, 1000, 1200, 1250, 2400, 2500, 4800];
  TOOLS.splice(TOOLS.findIndex(t => t.id === 'level'), 0, {
    id: 'naksa', group: 'Survey and site', name: 'Land area from a map', one: 'Open a PDF or photo of a naapi naksha (नापी नक्सा), mark the plot corners and read its area.', wide: true,
    fields: [pick('how', 'Get the size from', 'scale', [['scale', 'The scale printed on the map'], ['line', 'A line I know the length of']]),
      { ...num('scale', 'Map scale, 1 to', '', 500, 50, 50000), opt: true, list: SCALES, when: v => v.how === 'scale' }, { ...num('dpi', 'Scan resolution', 'dpi', 300, 50, 2400), when: v => v.how === 'scale' && v.kind === 'img' },
      { ...num('known', 'Real length of that line', 'm', '', .1, 10000), opt: true, when: v => v.how === 'line' },
      pick('deedU', 'Compare with the Lalpurja', 'no', [['no', 'No'], ['rapd', 'Ropani-aana-paisa-dam'], ['bkd', 'Bigha-kattha-dhur'], ['m2', 'Square metres'], ['sqft', 'Square feet']]), { k: 'deed', l: 'Area written there', v: '', txt: true, when: v => v.deedU !== 'no' },
      hid('kind', 'sample', { txt: true }), hid('file', '', { txt: true }), hid('pg', 1, { txt: true }), hid('W', 260, { txt: true }), hid('H', 180, { txt: true })],
    tables: [{ k: 'plots', l: 'Plots', hide: true, min: 0, max: 60, cols: [col('name', 'Name', 'txt')], rows: [{ name: 'Kitta 102' }], add: { name: '' } },
      { k: 'pts', l: 'Corners', hide: true, min: 0, max: 3000, cols: [col('p', 'Plot'), col('x', 'x'), col('y', 'y')], rows: [[71, 36], [119, 34], [122, 82], [73, 86]].map(([x, y]) => ({ p: 1, x, y })), add: { p: 1, x: 0, y: 0 } },
      { k: 'ref', l: 'Known line', hide: true, min: 0, max: 2, cols: [col('x', 'x'), col('y', 'y')], rows: [], add: { x: 0, y: 0 } }],
    presets: { 'Practice map': {} },
    run(v) {
      const k = NK.mpu(v), all = v.plots.map((q, i) => ({ name: q.name || `Plot ${i + 1}`, pts: v.pts.filter(a => a.p === i + 1).map(a => [a.x, a.y]) })), P = all.filter(q => q.pts.length > 2), none = say => ({ P, k, say, key: [], work: [['Nothing measured yet', 'Mark at least three corners of a plot.']] });
      if (!k) return none(v.how === 'line' ? (v.ref.length < 2 ? 'Press “Known line” above the map, then tap the two ends of a line you know the length of.' : 'Type the real length of the line you marked.') : 'Type the map scale, such as 500 or 2400. It is printed on the map.');
      if (!P.length) return none('Tap each corner of your plot on the map, in order.');
      P.forEach(q => { q.m2 = NK.area(q.pts) * k * k; q.s = NK.sides(q.pts).map(s => s * k); q.per = q.s.reduce((a, b) => a + b, 0); q.bad = NK.crosses(q.pts); });
      const A = P.reduce((s, q) => s + q.m2, 0), per = P.reduce((s, q) => s + q.per, 0), bad = P.filter(q => q.bad), paper = v.how === 'scale', off = paper ? per * .0002 * v.scale : 0;
      let D = null; if (v.deedU !== 'no' && String(v.deed).trim()) { D = NK.deed(v.deedU, v.deed); if (!(D > 0)) { const e = Error(`Area written there: type it like ${{ rapd: '0-8-2-1', bkd: '0-5-10', m2: '267.5', sqft: '2880' }[v.deedU]}.`); e.id = 'f-deed'; throw e; } }
      return {
        P, k, ok: bad.length ? false : null, say: bad.length ? `The sides of ${bad[0].name} cross each other. Put its corners in order round the plot.` : `${one(P) ? P[0].name : `${P.length} plots together`}: ${fmt(A, 1)} m², or ${hill(A)} in ropani-aana-paisa-dam.`,
        key: [['Area', fmt(A, 1), 'm²'], ['Square feet', fmt(A / .09290304, 0), 'sq ft'], ['Hill units', hill(A), 'ropani-aana-paisa-dam'], ['Terai units', plain(A), 'bigha-kattha-dhur'], ...(D ? [['Against the Lalpurja', `${A >= D ? '+' : '−'}${fmt(Math.abs(A - D), 1)} m²`, `${fmt(Math.abs(A - D) / D * 100, 1)}% ${A >= D ? 'more' : 'less'} than ${fmt(D, 1)} m²`]] : []), ...(paper ? [['Could be off by', `${fmt(off, off < 10 ? 1 : 0)} m²`, 'if every line is 0.2 mm out on paper']] : [])],
        tables: [{ h: 'Plots', head: ['Plot', 'm²', 'Sq ft', 'Ropani', 'Bigha', 'Boundary (m)'], rows: [...P.map(q => [q.name, fmt(q.m2, 1), fmt(q.m2 / .09290304, 0), hill(q.m2), plain(q.m2), fmt(q.per, 1)]), ...(one(P) ? [] : [['Together', fmt(A, 1), fmt(A / .09290304, 0), hill(A), plain(A), '']])] },
          { h: 'Length of each side', head: ['Plot', 'Sides in order (m)'], rows: P.flatMap(q => [[q.name, q.s.map(s => s.toFixed(2)).join(', ')], ...(q.pts.length > 3 && q.pts.length < 9 ? [[`${q.name}, diagonals`, (q.pts.length === 4 ? [[0, 2], [1, 3]] : q.pts.slice(2, -1).map((_, i) => [0, i + 2])).map(([a, b]) => `${a + 1} to ${b + 1}: ${(Math.hypot(q.pts[a][0] - q.pts[b][0], q.pts[a][1] - q.pts[b][1]) * k).toFixed(2)}`).join(', ')]] : [])]) }],
        send: bad.length ? [] : [{ to: 'plot', label: 'See what can be built here', v: one(P) && P[0].pts.length === 4 && !NK.dented(P[0].pts) ? { how: 'sides', u: 'm', ...Object.fromEntries('abcd'.split('').map((n, i) => [n, +P[0].s[i].toFixed(2)])), e: +(Math.hypot(P[0].pts[0][0] - P[0].pts[2][0], P[0].pts[0][1] - P[0].pts[2][1]) * k).toFixed(2) } : { how: 'area', area: +A.toFixed(2) } }],
        work: [['Size', v.how === 'line' ? `${v.known} m on the ground is ${fmt(v.known / k, 1)} ${v.kind === 'img' ? 'pixels' : 'mm'} on the map, so 1 ${v.kind === 'img' ? 'pixel' : 'mm'} = ${fmt(k, 4)} m` : v.kind === 'img' ? `1 pixel = 25.4 / ${v.dpi} mm on paper × ${v.scale} / 1000 = ${fmt(k, 4)} m` : `1 mm on paper × ${v.scale} / 1000 = ${fmt(k, 4)} m`], ['Area', 'Coordinate (shoelace) method: A = ½ |Σ (x₁y₂ − x₂y₁)|, times the square of the size above'], ['Land units', '1 ropani = 16 aana = 508.72 m². 1 bigha = 20 kattha = 6,772.63 m².'], ['Limit', 'A plot cut by the edge of the sheet shows only the part on this sheet. A measurement from a map is a guide. The Napi office and a site survey give the legal area.']]
      };
    },
    draw({ P, k }, v, w) {
      if (!k || !P.length) return svg(w, 8, '', 'No plot marked yet');
      const X = P.flatMap(q => q.pts.map(a => a[0])), Y = P.flatMap(q => q.pts.map(a => a[1])), x0 = Math.min(...X), y0 = Math.min(...Y), dx = Math.max(...X) - x0 || 1, dy = Math.max(...Y) - y0 || 1, m = 54, s = Math.min((w - 2 * m) / dx, 320 / dy), ox = (w - dx * s) / 2; let o = '';
      P.forEach(q => {
        const p = q.pts.map(a => [ox + (a[0] - x0) * s, 30 + (a[1] - y0) * s]), cx = p.reduce((a, b) => a + b[0], 0) / p.length, cy = p.reduce((a, b) => a + b[1], 0) / p.length; o += poly(p, 'land', 1);
        if (one(P) && p.length < 16) p.forEach((a, i) => { const b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 44) return; let nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (NK.inside(p, mx + nx * 4, my + ny * 4)) { nx = -nx; ny = -ny; } const off = Math.abs(nx) < .5 ? 12 + 26 * Math.abs(nx) : 14; o += text(mx + nx * off, my + ny * off + 5, `${q.s[i].toFixed(1)} m`, Math.abs(nx) < .5 ? 'middle' : nx > 0 ? 'start' : 'end'); });
        if (one(P) && p.length < 9) p.forEach((a, i) => { const L = Math.hypot(cx - a[0], cy - a[1]) || 1; o += text(a[0] + (cx - a[0]) / L * 20, a[1] + (cy - a[1]) / L * 20 + 5, i + 1); });
        o += text(cx, cy, q.name, 'middle', 'strong') + text(cx, cy + 18, `${fmt(q.m2, 1)} m²`);
      });
      return svg(w, dy * s + 62, o, 'Outline of the measured plots');
    },
    mount: (el, api) => mapView(el, api)
  });
}
