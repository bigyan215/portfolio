/* Khaka calculation engine. Pure functions: no page code here, so every one can be tested in Node.
   Units unless a name says otherwise: kN, m for analysis; N, mm, MPa inside section design. */
const E = (() => {
  const PI = Math.PI, { min, max, sqrt, abs, ceil, floor, log10, hypot } = Math;
  const upTo = (x, step) => ceil(x / step - 1e-9) * step;
  const downTo = (x, step) => floor(x / step + 1e-9) * step;
  const barArea = d => PI * d * d / 4;
  const barWeight = d => barArea(d) * 7850e-6; // kg per metre

  /* ---------- Continuous beam: direct stiffness on a fine mesh, banded solver ---------- */
  function beam({ spans, left = 'pin', right = 'pin', loads = [], EI = 1e4, w0 = 0 }) {
    const ends = [0]; spans.forEach(L => ends.push(ends[ends.length - 1] + L));
    const total = ends[ends.length - 1], n = spans.length;
    const pts = new Set(ends);
    const P = [], U = [];
    if (w0) U.push({ a: 0, b: total, w: w0 });
    loads.forEach(l => {
      const s = l.span - 1; if (!(s >= 0 && s < n)) throw Error(`Load on span ${l.span}: there are only ${n} span${n > 1 ? 's' : ''}.`);
      if (l.a < 0 || l.a > spans[s] + 1e-9) throw Error(`A load on span ${l.span} starts outside the span.`);
      if (l.type === 'point') { P.push({ x: ends[s] + l.a, p: l.w }); pts.add(ends[s] + l.a); }
      else {
        if (!(l.b > l.a) || l.b > spans[s] + 1e-9) throw Error(`A spread load on span ${l.span} must end after it starts and inside the span.`);
        U.push({ a: ends[s] + l.a, b: ends[s] + l.b, w: l.w }); pts.add(ends[s] + l.a); pts.add(ends[s] + l.b);
      }
    });
    const keys = [...pts]; // keep mesh points clear of loads and supports, so no element is tiny
    spans.forEach((L, s) => { for (let i = 1; i < 40; i++) { const x = ends[s] + L * i / 40; if (keys.every(k => abs(k - x) > L / 200)) pts.add(x); } });
    let xs = [...pts].sort((a, b) => a - b); xs = xs.filter((x, i) => !i || x - xs[i - 1] > .002 || ends.includes(x));
    xs = xs.filter((x, i) => ends.includes(x) || !(i + 1 < xs.length && xs[i + 1] - x <= .002));
    const at = x => { let k = 0; for (let i = 1; i < xs.length; i++) if (abs(xs[i] - x) < abs(xs[k] - x)) k = i; return k; };
    const N = xs.length * 2, K = Array.from({ length: N }, () => new Float64Array(4)), F = new Float64Array(N);
    const els = [];
    for (let i = 0; i < xs.length - 1; i++) {
      const L = xs[i + 1] - xs[i], mid = (xs[i] + xs[i + 1]) / 2, k = EI / L ** 3;
      const w = U.reduce((s, u) => s + (mid > u.a && mid < u.b ? u.w : 0), 0);
      const ke = [[12, 6 * L, -12, 6 * L], [6 * L, 4 * L * L, -6 * L, 2 * L * L], [-12, -6 * L, 12, -6 * L], [6 * L, 2 * L * L, -6 * L, 4 * L * L]].map(r => r.map(v => v * k));
      const fe = [-w * L / 2, -w * L * L / 12, -w * L / 2, w * L * L / 12];
      for (let a = 0; a < 4; a++) { F[2 * i + a] += fe[a]; for (let b = a; b < 4; b++) K[2 * i + a][b - a] += ke[a][b]; }
      els.push({ L, w, ke, fe, i });
    }
    P.forEach(p => { F[2 * at(p.x)] -= p.p; });
    const fixed = new Set(), sup = [];
    ends.forEach((x, j) => {
      const type = j === 0 ? left : j === n ? right : 'pin'; if (type === 'free') return;
      const k = at(x); fixed.add(2 * k); if (type === 'fixed') fixed.add(2 * k + 1); sup.push({ x, type, k });
    });
    if (!(sup.length > 1 || sup.some(s => s.type === 'fixed'))) throw Error('This beam would fall: it needs two supports, or one fixed end.');
    const A = K.map(r => Float64Array.from(r)), u = Float64Array.from(F);
    fixed.forEach(d => { for (let j = 0; j < 4; j++) { A[d][j] = 0; if (d - j >= 0) A[d - j][j] = 0; } A[d][0] = 1; u[d] = 0; });
    for (let i = 0; i < N; i++) for (let j = 1; j < 4 && i + j < N; j++) {
      const f = A[i][j] / A[i][0]; if (!f) continue;
      for (let m = j; m < 4; m++) A[i + j][m - j] -= f * A[i][m];
      u[i + j] -= f * u[i];
    }
    for (let i = N - 1; i >= 0; i--) { for (let j = 1; j < 4 && i + j < N; j++) u[i] -= A[i][j] * u[i + j]; u[i] /= A[i][0]; }
    const V = [], M = [], D = xs.map((x, i) => [x, u[2 * i]]), nodeF = new Float64Array(N);
    els.forEach(e => {
      const f = e.ke.map((r, a) => r.reduce((s, v, b) => s + v * u[2 * e.i + b], 0) - e.fe[a]);
      f.forEach((v, a) => { nodeF[2 * e.i + a] += v; });
      const x0 = xs[e.i], x1 = xs[e.i + 1];
      V.push([x0, f[0]], [x1, -f[2]]); M.push([x0, -f[1]], [x1, f[3]]);
      if (f[0] * -f[2] < 0 && e.w) { const z = f[0] / e.w; M.splice(M.length - 1, 0, [x0 + z, -f[1] + f[0] * z - e.w * z * z / 2]); }
    });
    const Pn = {}; P.forEach(p => { const k = at(p.x); Pn[k] = (Pn[k] || 0) + p.p; });
    const reactions = sup.map(s => ({ x: s.x, type: s.type, R: nodeF[2 * s.k] + (Pn[s.k] || 0), M: s.type === 'fixed' ? nodeF[2 * s.k + 1] : 0 }));
    const ext = (arr, f) => arr.reduce((b, p) => f(p[1], b[1]) ? p : b);
    return {
      V, M, D, ends, total, reactions, P, U,
      Mmax: ext(M, (a, b) => a > b + 1e-9), Mmin: ext(M, (a, b) => a < b - 1e-9),
      Vmax: ext(V, (a, b) => abs(a) > abs(b) + 1e-9), Dmax: ext(D, (a, b) => abs(a) > abs(b)),
      load: P.reduce((s, p) => s + p.p, 0) + U.reduce((s, q) => s + q.w * (q.b - q.a), 0)
    };
  }

  /* ---------- IS 456 material rules ---------- */
  const xuMaxRatio = fy => 700 / (1100 + 0.87 * fy);
  const CURVE = {
    415: [[0, 0], [.00144, 288.7], [.00163, 306.7], [.00192, 324.8], [.00241, 342.8], [.00276, 351.8], [.0038, 360.9]],
    500: [[0, 0], [.00174, 347.8], [.00195, 369.6], [.00226, 391.3], [.00277, 413], [.00312, 423.9], [.00417, 434.8]]
  };
  function steelStress(e, fy) {
    const s = Math.sign(e); e = abs(e);
    const c = CURVE[fy]; if (!c) return s * min(e * 2e5, .87 * fy);
    for (let i = 1; i < c.length; i++) if (e <= c[i][0]) return s * (c[i - 1][1] + (c[i][1] - c[i - 1][1]) * (e - c[i - 1][0]) / (c[i][0] - c[i - 1][0]));
    return s * c[c.length - 1][1];
  }
  function tauC(pt, fck) { // SP 16 expression behind IS 456 Table 19
    const f = min(fck, 40); pt = min(max(pt, .15), 3);
    const b = max(1, .8 * f / (6.89 * pt));
    return .85 * sqrt(.8 * f) * (sqrt(1 + 5 * b) - 1) / (6 * b);
  }
  const tauCmax = fck => fck >= 40 ? 4 : fck >= 35 ? 3.7 : fck >= 30 ? 3.5 : fck >= 25 ? 3.1 : fck >= 20 ? 2.8 : 2.5;
  const tauBd = (fck, deformed = true) => (fck >= 40 ? 1.9 : fck >= 35 ? 1.7 : fck >= 30 ? 1.5 : fck >= 25 ? 1.4 : 1.2) * (deformed ? 1.6 : 1);
  const devLength = (d, fy, fck) => d * .87 * fy / (4 * tauBd(fck, fy > 250));
  const kt = (pt, fs) => { const q = .225 + .00322 * fs + .625 * log10(max(pt, .05)); return q <= .5 ? 2 : min(2, 1 / q); };
  function astFor(Mu, b, d, fck, fy) { // Mu in N·mm
    const q = 1 - 4.6 * Mu / (fck * b * d * d); return q < 0 ? NaN : .5 * fck / fy * (1 - sqrt(q)) * b * d;
  }
  const muLim = (b, d, fck, fy) => { const x = xuMaxRatio(fy) * d; return .36 * fck * b * x * (d - .42 * x); };

  const layerPitch = dia => dia + max(25, dia); // centre to centre of bar layers, mm
  function rcBeam(o) { // more than one layer of bars lowers the effective depth, so repeat until the layout settles
    let shift = 0, r;
    for (let k = 0; k < 12; k++) {
      r = beamSection(o, shift); let sum = 0, left = r.nb;
      for (let i = 0; left > 0; i++) { const n = min(left, r.perRow); sum += n * i; left -= n; }
      const s = sum / r.nb * layerPitch(o.dia); if (s <= shift + 1e-9 || o.D - o.dc - s < o.D * .3) break; shift = s;
    }
    return r;
  }
  function beamSection({ b, D, dc, fck, fy, Mu, Vu, L, type, dia, sdia, fys, diaC = 16, cover = 25 }, shift) {
    const d = D - dc - shift, xum = xuMaxRatio(fy) * d, Ml = muLim(b, d, fck, fy), M = Mu * 1e6;
    const doubly = M > Ml; let AstReq, AscReq = 0, fsc = 0;
    if (!doubly) AstReq = astFor(M, b, d, fck, fy);
    else {
      fsc = steelStress(.0035 * (1 - dc / xum), fy);
      AscReq = (M - Ml) / ((fsc - .446 * fck) * (d - dc));
      AstReq = .36 * fck * b * xum / (.87 * fy) + AscReq * (fsc - .446 * fck) / (.87 * fy);
    }
    const AstMin = .85 * b * d / fy, AstMax = .04 * b * D, need = max(AstReq, AstMin);
    const nb = max(2, ceil(need / barArea(dia) - 1e-9)), Ast = nb * barArea(dia), pt = 100 * Ast / (b * d);
    const room = b - 2 * (cover + sdia), gap = max(dia, 25);
    const perRow = max(1, floor((room + gap) / (dia + gap))), rows = ceil(nb / perRow);
    const nc = doubly ? max(2, ceil(AscReq / barArea(diaC) - 1e-9)) : 2, Asc = nc * barArea(diaC);
    const tv = Vu * 1e3 / (b * d), tc = tauC(pt, fck), tm = tauCmax(fck);
    const Asv = 2 * barArea(sdia), Vus = max(0, Vu * 1e3 - tc * b * d), fv = min(fys, 415);
    const sReq = Vus > 0 ? .87 * fv * Asv * d / Vus : Infinity, sMin = .87 * fv * Asv / (.4 * b);
    const sv = downTo(min(sReq, sMin, .75 * d, 300), 5), svMid = downTo(min(sMin, .75 * d, 300), 5);
    const base = type === 'cantilever' ? 7 : type === 'continuous' ? 26 : 20;
    const fs = .58 * fy * min(1, AstReq / Ast), F1 = kt(pt, fs), pc = doubly ? 100 * Asc / (b * d) : 0, F2 = min(1.5, 1 + pc / (3 + pc));
    const allow = base * F1 * F2 * (type !== 'cantilever' && L > 10 ? 10 / L : 1), actual = L * 1000 / d;
    const xu = doubly ? xum : .87 * fy * AstReq / (.36 * fck * b);
    return { d, shift, xum, xu, Mlim: Ml / 1e6, doubly, AstReq, AstMin, AstMax, AscReq, need, nb, Ast, pt, perRow, rows, nc, Asc, tv, tc, tm, Vus: Vus / 1e3, sv, svMid, base, F1, F2, allow, actual, Ld: devLength(dia, fy, fck), fsc,
      kg: (nb * barWeight(dia) + nc * barWeight(diaC) + (1000 / sv) * barWeight(sdia) * 2 * (b + D - 4 * cover) / 1000) / (b * D / 1e6) };
  }

  /* ---------- Slab: IS 456 Annex D Table 26, or one-way strip with Table 12 ---------- */
  const R26 = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.75, 2];
  const T26 = [
    { n: 'All four edges continuous', neg: [.032, .037, .043, .047, .051, .053, .060, .065], pos: [.024, .028, .032, .036, .039, .041, .045, .049], ny: .032, py: .024, e: [1, 1, 1, 1] },
    { n: 'One short edge at wall end', neg: [.037, .043, .048, .051, .055, .057, .064, .068], pos: [.028, .032, .036, .039, .041, .044, .048, .052], ny: .037, py: .028, e: [1, 1, 1, 0] },
    { n: 'One long edge at wall end', neg: [.037, .044, .052, .057, .063, .067, .077, .085], pos: [.028, .033, .039, .044, .047, .051, .059, .065], ny: .037, py: .028, e: [1, 0, 1, 1] },
    { n: 'Corner panel (two adjacent edges at wall ends)', neg: [.047, .053, .060, .065, .071, .075, .084, .091], pos: [.035, .040, .045, .049, .053, .056, .063, .069], ny: .047, py: .035, e: [1, 0, 1, 0] },
    { n: 'Two short edges at wall ends', neg: [.045, .049, .052, .056, .059, .060, .065, .069], pos: [.035, .037, .040, .043, .044, .045, .049, .052], ny: 0, py: .035, e: [1, 1, 0, 0] },
    { n: 'Two long edges at wall ends', neg: null, pos: [.035, .043, .051, .057, .063, .068, .080, .088], ny: .045, py: .035, e: [0, 0, 1, 1] },
    { n: 'Three edges at wall ends, one long edge continuous', neg: [.057, .064, .071, .076, .080, .084, .091, .097], pos: [.043, .048, .053, .057, .060, .064, .069, .073], ny: 0, py: .043, e: [1, 0, 0, 0] },
    { n: 'Three edges at wall ends, one short edge continuous', neg: null, pos: [.043, .051, .059, .065, .071, .076, .087, .096], ny: .057, py: .043, e: [0, 0, 1, 0] },
    { n: 'Single panel, all edges at wall ends', neg: null, pos: [.056, .064, .072, .079, .085, .089, .100, .107], ny: 0, py: .056, e: [0, 0, 0, 0] }];
  const lerp = (xs, ys, x) => { if (x <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[ys.length - 1]; };
  function slab({ lx, ly, kase, D, cover, dia, fck, fy, ll, ff }) {
    if (ly < lx) [lx, ly] = [ly, lx];
    const c = T26[kase], r = ly / lx, two = r <= 2, dl = 25 * D / 1000 + ff, wu = 1.5 * (dl + ll);
    const dx = D - cover - dia / 2, dy = dx - dia, S = [];
    const add = (name, M, d, main = true) => {
      const As = M > 0 ? astFor(M * 1e6, 1000, d, fck, fy) : 0, mn = (fy > 250 ? .0012 : .0015) * 1000 * D, need = max(As, mn);
      const s = downTo(min(1000 * barArea(dia) / need, main ? min(3 * d, 300) : min(5 * d, 450)), 10);
      S.push({ name, M, d, As, need, s, given: 1000 * barArea(dia) / s, okM: M * 1e6 <= muLim(1000, d, fck, fy) });
    };
    if (two) {
      const ax = lerp(R26, c.pos, r), W = wu * lx * lx;
      add('Short span, bottom', ax * W, dx);
      if (c.neg) add('Short span, top at supports', lerp(R26, c.neg, r) * W, dx);
      add('Long span, bottom', c.py * W, dy);
      if (c.ny) add('Long span, top at supports', c.ny * W, dy);
    } else {
      const cont = c.e[0] || c.e[1], W1 = 1.5 * dl * lx * lx, W2 = 1.5 * ll * lx * lx;
      add('Short span, bottom', cont ? W1 / 12 + W2 / 10 : (W1 + W2) / 8, dx);
      if (cont) add('Short span, top at supports', W1 / 10 + W2 / 9, dx);
      add('Long span, distribution', 0, dy, false);
    }
    const p = S[0], pt = p.given / (10 * dx), fs = .58 * fy * min(1, p.As / p.given);
    const cont = c.e[0] || c.e[1], F1 = kt(pt, fs), base = cont ? 26 : 20, allow = base * F1, actual = lx * 1000 / dx;
    const V = wu * lx / 2 * (two ? 1 : cont ? 1.2 : 1), tv = V * 1e3 / (1000 * dx), ks = D >= 300 ? 1 : D <= 150 ? 1.3 : 1.6 - .002 * D, tc = ks * tauC(pt, fck);
    const kg = S.reduce((s, q) => { return s + q.given / 1e6 * 7850 * (/top/.test(q.name) ? .5 : 1); }, 0);
    return { lx, ly, r, two, dl, wu, dx, dy, strips: S, F1, base, allow, actual, tv, tc, pt, edges: c.e, concrete: lx * ly * D / 1000, kg: kg * lx * ly };
  }

  /* ---------- Column: strain compatibility P–M curve ---------- */
  function columnBars({ b, D, dc, dia, face, side }) {
    const out = [], a = barArea(dia), rows = side + 2;
    for (let i = 0; i < rows; i++) out.push({ y: dc + (D - 2 * dc) * i / (rows - 1), n: i === 0 || i === rows - 1 ? face : 2, a });
    return out;
  }
  function columnPoint(xu, { b, D, fck, fy }, rows) {
    let C, yc, eps;
    if (xu <= D) { C = .36 * fck * b * xu; yc = .416 * xu; eps = y => .0035 * (xu - y) / xu; }
    else { const g = (4 / (7 * xu / D - 3)) ** 2; C = .446 * fck * b * D * (1 - 4 * g / 21); yc = D * (.5 - 8 * g / 49) / (1 - 4 * g / 21); eps = y => .002 * (xu - y) / (xu - 3 * D / 7); }
    let P = C, M = C * (D / 2 - yc);
    rows.forEach(r => {
      const e = eps(r.y); let f = steelStress(e, fy);
      if (e > 0 && r.y < xu) f -= e >= .002 ? .446 * fck : 446 * fck * e * (1 - 250 * e);
      P += f * r.n * r.a; M += f * r.n * r.a * (D / 2 - r.y);
    });
    return [P / 1e3, M / 1e6];
  }
  function columnCurve(o, rows, P0) {
    const pts = [];
    for (let k = .06; k < 1; k += .02) pts.push(columnPoint(k * o.D, o, rows));
    for (let k = 1; k < 6; k *= 1.08) pts.push(columnPoint(k * o.D, o, rows));
    pts.push([P0, 0]); return pts;
  }
  const capacityAt = (pts, Pu) => { let m = 0; for (let i = 1; i < pts.length; i++) { const [p1, m1] = pts[i - 1], [p2, m2] = pts[i]; if ((Pu - p1) * (Pu - p2) <= 0 && p1 !== p2) m = max(m, m1 + (m2 - m1) * (Pu - p1) / (p2 - p1)); } return m; };
  function column(o) {
    const { b, D, dc, fck, fy, dia, face, side, Pu, Mu, le } = o, rows = columnBars(o), nb = 2 * face + 2 * side;
    const Asc = nb * barArea(dia), Ag = b * D, p = 100 * Asc / Ag;
    const P0 = (.446 * fck * (Ag - Asc) + steelStress(.002, fy) * Asc) / 1e3, pts = columnCurve(o, rows, P0);
    const lam = le * 1000 / D, lamB = le * 1000 / b, slender = lam > 12 || lamB > 12;
    const emin = max(20, le * 1000 / 500 + D / 30), Me = Pu * emin / 1000, Ma = lam > 12 ? Pu * D / 1000 * lam * lam / 2000 : 0;
    const Md = max(Mu, Me) + Ma;
    const Mcap = capacityAt(pts, Pu);
    // The other axis: at least the least eccentricity, plus the slenderness moment on that side
    const weakBars = columnBars({ b: D, D: b, dc, dia, face: side + 2, side: face - 2 }), wo = { b: D, D: b, fck, fy };
    const emin2 = max(20, le * 1000 / 500 + b / 30), Me2 = Pu * emin2 / 1000, Ma2 = lamB > 12 ? Pu * b / 1000 * lamB * lamB / 2000 : 0, Md2 = Me2 + Ma2;
    const Mcap2 = capacityAt(columnCurve(wo, weakBars, P0), Pu);
    const Puz = (.45 * fck * (Ag - Asc) + .75 * fy * Asc) / 1e3, an = min(2, max(1, 1 + (Pu / Puz - .2) / .6));
    const both = lamB > 12 && Mu > 0 ? (Mcap > 0 && Mcap2 > 0 ? (Md / Mcap) ** an + (Md2 / Mcap2) ** an : Infinity) : null;
    const use2 = Mcap2 > 0 ? Md2 / Mcap2 : Infinity;
    const tie = max(8, upTo(dia / 4, 2)), pitch = downTo(min(b, D, 16 * dia, 300), 5);
    return { rows, nb, Asc, p, pts, P0, lam, lamB, slender, emin, Me, Ma, Md, Mcap, use: Mcap > 0 ? Md / Mcap : Infinity, tie, pitch,
      Pshort: (.4 * fck * (Ag - Asc) + .67 * fy * Asc) / 1e3, emin2, Me2, Ma2, Md2, Mcap2, use2, Puz, an, both, okP: Pu <= P0, ok: Pu <= P0 && Md <= Mcap && Md2 <= Mcap2 && (both == null || both <= 1) };
  }

  /* ---------- Isolated footing ---------- */
  function footing({ P, M, cb, cD, sbc, fck, fy, dia, cover, ratio }) {
    let B = .6, L, q1, q0;
    for (; B < 12; B += .05) { L = upTo(B * ratio, .05); const A = B * L; q1 = 1.1 * P / A + 6 * M / (B * L * L); q0 = 1.1 * P / A - 6 * M / (B * L * L); if (q1 <= sbc && q0 >= 0) break; }
    B = +B.toFixed(2); L = +L.toFixed(2);
    if (B >= 11.95) throw Error('No sensible pad size works. Raise the bearing capacity or use a raft or piles.');
    const qu = 1.5 * (P / (B * L) + 6 * M / (B * L * L)), sides = (d, As, W) => 100 * As / (W * 1000 * d);
    const b = cb / 1000, c = cD / 1000; let R;
    for (let D = 300; D <= 2500; D += 25) {
      const d = D - cover - dia, dm = d / 1000; // average of the two layers
      const aL = (L - c) / 2, aB = (B - b) / 2;
      const ML = qu * B * aL * aL / 2, MB = qu * L * aB * aB / 2;
      const steel = (M, W) => { const req = astFor(M * 1e6, W * 1000, d, fck, fy), mn = (fy > 250 ? .0012 : .0015) * W * 1000 * D, need = max(req, mn); let n = max(3, ceil(need / barArea(dia))); const clear = W * 1000 - 2 * cover - dia; n = max(n, ceil(clear / 300) + 1); return { M, req, need, n, As: n * barArea(dia), s: floor(clear / (n - 1)) }; };
      const sL = steel(ML, B), sB = steel(MB, L);
      const V1 = max(0, qu * B * (aL - dm)), t1 = V1 * 1e3 / (B * 1000 * d), c1 = tauC(sides(d, sL.As, B), fck);
      const V1b = max(0, qu * L * (aB - dm)), t1b = V1b * 1e3 / (L * 1000 * d), c1b = tauC(sides(d, sB.As, L), fck);
      const u = 2 * (cb + cD + 2 * d), V2 = max(0, qu * (B * L - (b + dm) * (c + dm))), t2 = V2 * 1e3 / (u * d), c2 = min(1, .5 + min(cb, cD) / max(cb, cD)) * .25 * sqrt(fck);
      const Ld = devLength(dia, fy, fck), have = min(aL, aB) * 1000 - cover;
      R = { B, L, D, d, q1, q0, qu, sL, sB, t1, c1, t1b, c1b, t2, c2, u, Ld, have, vol: B * L * D / 1000, okLd: have >= Ld };
      R.kg = (sL.n * (L - 2 * cover / 1000) + sB.n * (B - 2 * cover / 1000)) * barWeight(dia);
      const flex = max(ML * 1e6 / (B * 1000), MB * 1e6 / (L * 1000)) <= muLim(1, d, fck, fy);
      if (t1 <= c1 && t1b <= c1b && t2 <= c2 && flex) {
        // IS 456 cl. 34.4: pressure where the column stands on the pad, spreading at 1 across to 2 down
        const Ac = cb * cD, spread = min(2, B / b, L / c, 1 + 4 * D / cb, 1 + 4 * D / cD), Pu = 1.5 * P;
        const fb = Pu * 1e3 / Ac, fbPad = .45 * fck * spread, fbCol = .45 * fck; // column face: no spread
        const starter = max(.005 * Ac, (fb - fbCol) * Ac / (.67 * fy));
        return Object.assign(R, { fb, fbPad, fbCol, spread, starter, starterPct: 100 * starter / Ac, extra: fb > fbCol, okBear: starter <= .04 * Ac });
      }
    }
    throw Error('The pad would be more than 2.5 m thick. Use a stronger mix or another foundation type.');
  }

  /* ---------- Concrete mix, IS 10262:2019 ---------- */
  const EXPO = { Mild: [.55, 300, 20], Moderate: [.5, 300, 25], Severe: [.45, 320, 30], 'Very severe': [.45, 340, 35], Extreme: [.4, 360, 40] };
  function mix({ fck, expo, wc, agg, zone, slump, pump, red, gc, gca, gfa, mca, mfa, aca, afa, vol }) {
    const s = fck <= 15 ? 3.5 : fck <= 25 ? 4 : 5, X = fck <= 15 ? 5 : fck <= 25 ? 5.5 : 6.5;
    const target = max(fck + 1.65 * s, fck + X), [wmax, cbase, gmin] = EXPO[expo], w = min(wc, wmax), cadd = { 10: 40, 20: 0, 40: -30 }[agg], cmin = cbase + cadd; // IS 456 Tables 5 and 6
    const W0 = { 10: 208, 20: 186, 40: 165 }[agg], W = W0 * (1 + .03 * (slump - 50) / 25) * (1 - red / 100);
    let C = W / w; const byMin = C < cmin; C = min(450, max(C, cmin)); const wcReal = W / C;
    const v0 = { 10: [.48, .5, .52, .54], 20: [.6, .62, .64, .66], 40: [.69, .71, .72, .73] }[agg][zone - 1];
    let vca = v0 + (.5 - wcReal) / .05 * .01; if (pump) vca *= .9;
    const air = { 10: .015, 20: .01, 40: .008 }[agg], Va = 1 - air - C / (gc * 1000) - W / 1000;
    const CA = Va * vca * gca * 1000, FA = Va * (1 - vca) * gfa * 1000;
    const CAs = CA * (1 + mca / 100), FAs = FA * (1 + mfa / 100), Ws = W - CA * (mca - aca) / 100 - FA * (mfa - afa) / 100;
    return { s, target, wmax, cmin, cbase, cadd, gmin, w, W, C, byMin, capped: W / w > 450, wcReal, vca, air, Va, CA, FA, CAs, FAs, Ws, vol: { C: C * vol, W: Ws * vol, CA: CAs * vol, FA: FAs * vol, bags: ceil(C * vol / 50) }, per: [1, FA / C, CA / C] };
  }

  /* ---------- Bar schedule and cutting plan ---------- */
  const SHAPES = {
    straight: { n: 'Straight', dims: 'A', len: (a, b, c, d) => a },
    L: { n: 'L bar', dims: 'AB', len: (a, b, c, d) => a + b - 2 * d },
    U: { n: 'U bar', dims: 'ABC', len: (a, b, c, d) => a + b + c - 4 * d },
    crank: { n: 'Cranked', dims: 'AB', len: (a, b, c, d) => a + .84 * b - 4 * d },
    stirrup: { n: 'Stirrup', dims: 'AB', len: (a, b, c, d) => 2 * (a + b) + 2 * max(10 * d, 75) - 12 * d },
    ring: { n: 'Circular tie', dims: 'A', len: (a, b, c, d) => PI * (a - d) + 2 * max(10 * d, 75) - 6 * d }
  };
  function bbs(rows, stock = 12, lap = 50) {
    const out = rows.map(r => {
      const S = SHAPES[r.shape]; let L = S.len(+r.a || 0, +r.b || 0, +r.c || 0, r.dia) / 1000, laps = 0;
      if (!(L > 0)) throw Error(`Bar ${r.mark}: the sizes give no length.`);
      const eff = stock - lap * r.dia / 1000;
      if (L > stock) { laps = ceil((L - stock) / eff - 1e-9); L += laps * lap * r.dia / 1000; }
      const n = r.mem * r.per; return { ...r, L, laps, n, tot: L * n, kg: L * n * barWeight(r.dia) };
    });
    const by = {};
    out.forEach(r => {
      const g = by[r.dia] ||= { dia: r.dia, len: 0, kg: 0, cuts: new Map(), full: 0 }; g.len += r.tot; g.kg += r.kg;
      let rest = r.L; while (rest > stock + 1e-9) { g.full += r.n; rest -= stock; }
      const k = rest.toFixed(3); g.cuts.set(k, (g.cuts.get(k) || 0) + r.n);
    });
    const groups = Object.values(by).sort((a, b) => a.dia - b.dia).map(g => {
      // First-fit decreasing, one repeated cutting pattern at a time
      const left = [...g.cuts].map(([l, n]) => [+l, n]).sort((a, b) => b[0] - a[0]), pats = []; let bars = g.full;
      if (g.full) pats.push({ cut: [[stock, 1]], times: g.full, waste: 0 });
      while (left.some(c => c[1] > 0)) {
        let room = stock; const cut = [];
        left.forEach(c => { const k = min(c[1], floor((room + 1e-9) / c[0])); if (k > 0) { cut.push([c[0], k]); room -= k * c[0]; } });
        let times = Infinity; cut.forEach(([l, k]) => { times = min(times, floor(left.find(c => c[0] === l)[1] / k)); });
        cut.forEach(([l, k]) => { left.find(c => c[0] === l)[1] -= k * times; });
        pats.push({ cut, times, waste: room }); bars += times;
      }
      const buy = bars * stock * barWeight(g.dia); return { dia: g.dia, len: g.len, kg: g.kg, bars, buy, waste: 100 * (buy - g.kg) / buy, pats };
    });
    return { rows: out, groups, kg: out.reduce((s, r) => s + r.kg, 0), buy: groups.reduce((s, g) => s + g.buy, 0) };
  }

  /* ---------- Survey ---------- */
  function angle(t) {
    if (typeof t === 'number') return t; const p = String(t).trim().split(/[^\d.]+/).filter(Boolean).map(Number);
    if (!p.length || p.some(isNaN) || p[1] >= 60 || p[2] >= 60) return NaN; return p[0] + (p[1] || 0) / 60 + (p[2] || 0) / 3600;
  }
  const dms = a => { a = ((a % 360) + 360) % 360; let s = Math.round(a * 3600) % 1296000; return `${floor(s / 3600)}° ${String(floor(s % 3600 / 60)).padStart(2, '0')}′ ${String(s % 60).padStart(2, '0')}″`; };
  function traverse(legs, { E0 = 0, N0 = 0, method = 'bowditch' } = {}) {
    if (legs.length < 3) throw Error('A closed traverse needs at least three lines.');
    const R = legs.map((l, i) => { const a = angle(l.brg); if (!(a >= 0 && a <= 360)) throw Error(`Line ${l.from || i + 1}: write the bearing as degrees-minutes-seconds, such as 128-15-30.`); if (!(l.len > 0)) throw Error(`Line ${l.from || i + 1}: enter a length.`); const r = a * PI / 180; return { ...l, a, lat: l.len * Math.cos(r), dep: l.len * Math.sin(r) }; });
    const sum = (k, f = x => x) => R.reduce((s, r) => s + f(r[k]), 0), P = sum('len'), eN = sum('lat'), eE = sum('dep'), aN = sum('lat', abs), aE = sum('dep', abs);
    let x = E0, y = N0; const pts = [];
    R.forEach(r => {
      r.cN = -eN * (method === 'bowditch' ? r.len / P : abs(r.lat) / aN); r.cE = -eE * (method === 'bowditch' ? r.len / P : abs(r.dep) / aE);
      pts.push([x, y]); r.E = x; r.N = y; x += r.dep + r.cE; y += r.lat + r.cN;
    });
    const err = hypot(eN, eE); let A = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; A += p[0] * q[1] - q[0] * p[1]; });
    return { rows: R, P, eN, eE, err, prec: err > 1e-6 ? P / err : Infinity, dir: (Math.atan2(eE, eN) * 180 / PI + 360) % 360, pts, area: abs(A) / 2 };
  }
  function ropani(m2) { // 1 ropani = 16 aana = 64 paisa = 256 dam = 508.72 m²
    let d = Math.round(m2 / (508.72 / 256) * 100) / 100; const r = floor(d / 256); d -= r * 256; const a = floor(d / 16); d -= a * 16; const p = floor(d / 4); d -= p * 4; return [r, a, p, +d.toFixed(2)];
  }
  function bigha(m2) { let d = Math.round(m2 / (6772.63 / 400) * 100) / 100; const b = floor(d / 400); d -= b * 400; const k = floor(d / 20); d -= k * 20; return [b, k, +d.toFixed(2)]; }
  function level(rows, start, close) {
    const num = v => v === '' || v == null || isNaN(v) ? null : +v; let hi = null, rl = start, sB = 0, sF = 0; const out = [];
    rows.forEach((r, i) => {
      const bs = num(r.bs), is = num(r.is), fs = num(r.fs);
      if (i === 0) { if (bs == null) throw Error('The first reading must be a back sight on the bench mark.'); }
      else { const read = fs ?? is; if (read == null) throw Error(`Row ${i + 1} (${r.st || 'no name'}) needs an intermediate or fore sight.`); rl = hi - read; if (fs != null) sF += fs; }
      if (bs != null) { if (i && fs == null) throw Error(`Row ${i + 1}: a change point needs a fore sight as well as a back sight.`); hi = rl + bs; sB += bs; }
      out.push({ ...r, rl, hi: bs != null ? hi : null, ch: num(r.ch) });
    });
    if (num(rows[rows.length - 1].fs) == null) throw Error('The last reading must be a fore sight, so the book can be checked.');
    const last = out[out.length - 1].rl, d = sB - sF, km = max(...out.map(r => r.ch || 0)) / 1000;
    return { rows: out, sB, sF, d, last, okMath: abs(d - (last - start)) < 1e-6, mis: num(close) == null ? null : last - close, allow: .012 * sqrt(km || .001), km };
  }

  /* ---------- Critical path ---------- */
  function cpm(acts) {
    const by = new Map(); acts.forEach(a => { const id = String(a.id).trim().toUpperCase(); if (!id) throw Error('Every activity needs a code.'); if (by.has(id)) throw Error(`Code ${id} is used twice.`); if (!(a.dur >= 0)) throw Error(`Activity ${id} needs a duration.`); by.set(id, { ...a, id, pre: [], next: [] }); });
    by.forEach(a => { a.pre = String(a.after || '').toUpperCase().split(/[\s,;]+/).filter(Boolean); a.pre.forEach(p => { if (!by.has(p)) throw Error(`${a.id} follows ${p}, but there is no activity ${p}.`); by.get(p).next.push(a.id); }); });
    const deg = new Map([...by.values()].map(a => [a.id, a.pre.length])), q = [...by.keys()].filter(k => !deg.get(k)), order = [];
    while (q.length) { const k = q.shift(); order.push(k); by.get(k).next.forEach(m => { deg.set(m, deg.get(m) - 1); if (!deg.get(m)) q.push(m); }); }
    if (order.length < by.size) throw Error(`These activities wait for each other in a loop: ${[...by.keys()].filter(k => !order.includes(k)).join(', ')}.`);
    order.forEach(k => { const a = by.get(k); a.es = max(0, ...a.pre.map(p => by.get(p).ef)); a.ef = a.es + a.dur; });
    const T = max(0, ...[...by.values()].map(a => a.ef));
    [...order].reverse().forEach(k => { const a = by.get(k); a.lf = min(T, ...a.next.map(m => by.get(m).ls)); a.ls = a.lf - a.dur; a.tf = a.ls - a.es; a.ff = min(T, ...a.next.map(m => by.get(m).es)) - a.ef; a.crit = a.tf < 1e-9; });
    return { acts: [...by.values()], T, path: order.filter(k => by.get(k).crit) };
  }
  // Date on which working day number n (0 = first) falls; weekly holiday 0–6, or -1 for none
  function workDate(startIso, n, off = 6) {
    const [y, m, d] = startIso.split('-').map(Number), t = new Date(y, m - 1, d); const skip = () => { while (t.getDay() === off) t.setDate(t.getDate() + 1); };
    skip(); for (let i = 0; i < n; i++) { t.setDate(t.getDate() + 1); skip(); } return t;
  }

  /* ---------- Soil classification, IS 1498 ---------- */
  function soil(rows, pan, LL, PL) {
    const R = rows.filter(r => r.size > 0).map(r => ({ size: r.size, w: +r.w || 0 })).sort((a, b) => b.size - a.size);
    const T = R.reduce((s, r) => s + r.w, 0) + pan; if (!(T > 0)) throw Error('Enter the mass kept on each sieve.');
    if (R.length < 2) throw Error('Enter at least two sieves.');
    let c = 0; R.forEach(r => { c += r.w; r.ret = 100 * r.w / T; r.pass = 100 * (1 - c / T); });
    const pass = s => { if (s >= R[0].size) return s === R[0].size ? R[0].pass : 100; for (let i = 1; i < R.length; i++) if (s >= R[i].size) { const a = R[i - 1], b = R[i], t = (log10(s) - log10(b.size)) / (log10(a.size) - log10(b.size)); return b.pass + t * (a.pass - b.pass); } return R[R.length - 1].pass; };
    const D = p => { for (let i = 1; i < R.length; i++) { const a = R[i - 1], b = R[i]; if (a.pass >= p && b.pass <= p && a.pass !== b.pass) return 10 ** (log10(b.size) + (p - b.pass) / (a.pass - b.pass) * (log10(a.size) - log10(b.size))); } return null; };
    const fines = pass(.075), sandUp = pass(4.75), G = 100 - sandUp, S = sandUp - fines, d10 = D(10), d30 = D(30), d60 = D(60);
    const Cu = d10 && d60 ? d60 / d10 : null, Cc = d10 && d30 && d60 ? d30 * d30 / (d10 * d60) : null;
    const PI_ = max(0, LL - PL), A = .73 * (LL - 20), clay = PI_ > 7 && PI_ >= A, dual = PI_ >= 4 && PI_ <= 7 && PI_ >= A, lv = LL < 35 ? 'L' : LL <= 50 ? 'I' : 'H';
    let sym;
    if (fines > 50) sym = dual ? 'ML-CL' : (clay ? 'C' : 'M') + lv;
    else { const t = G > S ? 'G' : 'S', f = clay ? t + 'C' : dual ? `${t}M-${t}C` : t + 'M', well = Cu != null && Cu > (t === 'G' ? 4 : 6) && Cc >= 1 && Cc <= 3, g = t + (well ? 'W' : 'P'); sym = fines < 5 ? g : fines <= 12 ? `${g}-${dual ? t + 'M' : f}` : f; }
    const W = { G: 'gravel', S: 'sand', M: 'silt', C: 'clay' };
    const word = s => { if (/^[GS]/.test(s)) return { W: 'well-graded ', P: 'poorly graded ', M: 'silty ', C: 'clayey ' }[s[1]] + W[s[0]]; return `${W[s[0]]} of ${{ L: 'low', I: 'medium', H: 'high' }[s[1]]} plasticity`; };
    const name = sym.split('-').map(word).join(' / ');
    return { rows: R, T, pan: 100 * pan / T, fines, G, S, d10, d30, d60, Cu, Cc, PI: PI_, A, sym, name: name[0].toUpperCase() + name.slice(1) };
  }

  /* ---------- Suspended cable under level load ---------- */
  function cable({ L, sag, w }) { const H = w * L * L / (8 * sag); return { H, T: H * sqrt(1 + (4 * sag / L) ** 2), len: L * (1 + 8 / 3 * (sag / L) ** 2) }; }

  return { beam, rcBeam, layerPitch, slab, T26, column, footing, mix, EXPO, SHAPES, bbs, traverse, angle, dms, ropani, bigha, level, cpm, workDate, soil, cable, barArea, barWeight, tauC, tauCmax, tauBd, devLength, muLim, astFor, kt, steelStress };
})();
if (typeof module !== 'undefined') module.exports = E;
