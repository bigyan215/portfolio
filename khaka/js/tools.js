/* The twelve tools. Each one lists its inputs and turns them into results; app.js draws the page.
   run(v) returns { ok, say, key, checks, tables, work, send }, draw(r, v, w) returns SVG at width w. */
const num = (k, l, u, v, min, max, step) => ({ k, l, u, v, min, max, step });
const pick = (k, l, v, opts) => ({ k, l, v, opts: opts.map(o => Array.isArray(o) ? o : [o, o]) });
const DIA = [6, 8, 10, 12, 16, 20, 25, 28, 32], MAIN = DIA.slice(2), FCK = [[20, 'M20'], [25, 'M25'], [30, 'M30'], [35, 'M35'], [40, 'M40']], FY = [[250, 'Fe 250'], [415, 'Fe 415'], [500, 'Fe 500']];
const fckF = v => pick('fck', 'Concrete', v, FCK), fyF = (v, k = 'fy', l = 'Steel') => pick(k, l, v, FY), diaF = (k, l, v, o = MAIN) => pick(k, l, v, o.map(d => [d, d + ' mm']));
const col = (k, l, type = 'num', more = {}) => ({ k, l, type, ...more });
const barsRow = (mark, member, shape, dia, mem, per, a, b = '', c = '') => ({ mark, member, shape, dia, mem, per, a, b, c });

const TOOLS = [
{
  id: 'beam', group: 'Analyse', name: 'Continuous beam', one: 'Shear, moment and deflection for up to eight spans with any mix of loads.',
  fields: [pick('left', 'Left end', 'pin', [['pin', 'Simple support'], ['fixed', 'Fixed'], ['free', 'Free (overhang)']]), pick('right', 'Right end', 'pin', [['pin', 'Simple support'], ['fixed', 'Fixed'], ['free', 'Free (overhang)']]),
    num('b', 'Beam width', 'mm', 230, 100, 3000), num('D', 'Beam depth', 'mm', 400, 100, 4000), num('Ec', 'Elastic modulus', 'GPa', 25, 1, 250), num('lf', 'Load factor on results', '', 1.5, 1, 3),
    pick('sw', 'Self weight', 'yes', [['yes', 'Add at 25 kN/m³'], ['no', 'Leave out']])],
  tables: [{ k: 'spans', l: 'Spans', max: 8, cols: [col('L', 'Length (m)', 'num', { min: .1, max: 60 })], rows: [{ L: 4 }, { L: 5 }, { L: 3.5 }], add: { L: 4 }, addL: 'Add span' },
    { k: 'loads', l: 'Loads', max: 40, min: 0, cols: [col('span', 'Span no.', 'num', { min: 1, max: 8 }), col('type', 'Type', 'sel', { opts: [['full', 'Spread, whole span'], ['udl', 'Spread, part'], ['point', 'Point']] }), col('w', 'Load (kN/m or kN)'), col('a', 'From left (m)', 'num', { off: r => r.type === 'full', min: 0 }), col('z', 'Ends at (m)', 'num', { off: r => r.type !== 'udl', min: 0 })],
      rows: [{ span: 1, type: 'full', w: 18, a: '', z: '' }, { span: 2, type: 'full', w: 18, a: '', z: '' }, { span: 2, type: 'point', w: 30, a: 2.5, z: '' }, { span: 3, type: 'full', w: 18, a: '', z: '' }, { span: 3, type: 'udl', w: 12, a: 0, z: 2 }], add: { span: 1, type: 'full', w: 10, a: '', z: '' }, addL: 'Add load' }],
  presets: { 'Three-span floor beam': {}, 'Simple beam, 6 m': { spans: [{ L: 6 }], loads: [{ span: 1, type: 'full', w: 20, a: '', z: '' }] }, 'Cantilever, 2 m': { left: 'fixed', right: 'free', spans: [{ L: 2 }], loads: [{ span: 1, type: 'full', w: 12, a: '', z: '' }, { span: 1, type: 'point', w: 8, a: 2, z: '' }] }, 'Beam with overhang': { right: 'free', spans: [{ L: 5 }, { L: 1.5 }], loads: [{ span: 1, type: 'full', w: 15, a: '', z: '' }, { span: 2, type: 'full', w: 15, a: '', z: '' }, { span: 2, type: 'point', w: 10, a: 1.5, z: '' }] } },
  run(v) {
    const I = v.b * v.D ** 3 / 12 / 1e12, sw = v.sw === 'yes' ? 25 * v.b * v.D / 1e6 : 0, spans = v.spans.map(s => s.L);
    const loads = v.loads.map(l => ({ span: l.span, type: l.type === 'point' ? 'point' : 'udl', w: l.w, a: l.type === 'full' ? 0 : l.a, b: l.type === 'full' ? spans[l.span - 1] : l.z }));
    loads.forEach((l, i) => { if (Number.isNaN(l.a) || Number.isNaN(l.b)) throw Error(`Load ${i + 1} needs its position.`); });
    const r = E.beam({ spans, left: v.left, right: v.right, loads, EI: v.Ec * 1e6 * I, w0: sw }), f = v.lf, sum = r.reactions.reduce((s, q) => s + q.R, 0);
    const Mg = Math.max(r.Mmax[1], -r.Mmin[1]) * f, L = Math.max(...spans);
    const where = r.D.findIndex(p => p[0] === r.Dmax[0]), sp = Math.max(0, r.ends.findIndex(e => e >= r.D[where][0] - 1e-9) - 1), Ls = spans[sp], canti = (sp === 0 && v.left === 'free') || (sp === spans.length - 1 && v.right === 'free'), lim = Ls * 1000 / (canti ? 125 : 250), df = Math.abs(r.Dmax[1]) * 1000, up = r.reactions.findIndex(q => q.R < -1e-6), upN = up < 0 ? '' : String.fromCharCode(65 + up);
    return {
      r, sw, ok: df <= lim && up < 0, say: up >= 0 ? `Support ${upN} is pulled up by ${fmt(-r.reactions[up].R, 1)} kN. Hold it down, or change the spans or loads.` : df <= lim ? `Largest design moment ${fmt(Mg, 1)} kN·m. Deflection is within span/${canti ? 125 : 250}.` : `Deflection ${fmt(df, 1)} mm is more than span/${canti ? 125 : 250} (${fmt(lim, 1)} mm). Use a deeper beam.`,
      key: [['Most sagging', fmt(Math.max(0, r.Mmax[1]) * f, 1), `kN·m at ${fmt(r.Mmax[0])} m`], ['Most hogging', fmt(Math.min(0, r.Mmin[1]) * f, 1), `kN·m at ${fmt(r.Mmin[0])} m`], ['Largest shear', fmt(Math.abs(r.Vmax[1]) * f, 1), `kN at ${fmt(r.Vmax[0])} m`], ['Deflection', fmt(df, 1), `mm at ${fmt(r.Dmax[0])} m, unfactored`]],
      checks: [[Math.abs(sum - r.load) < 1e-3 * Math.max(1, r.load), 'Vertical forces balance', `loads ${fmt(r.load)} kN, reactions ${fmt(sum)} kN`], [up < 0, 'Every support is pressed down', up < 0 ? 'no uplift' : `${upN} lifts by ${fmt(-r.reactions[up].R, 1)} kN`], [df <= lim, `Deflection on uncracked section`, `${fmt(df, 1)} of ${fmt(lim, 1)} mm`]],
      tables: [{ h: 'Reactions, without load factor', head: ['Support', 'At (m)', 'Upward (kN)', 'Fixing moment (kN·m)'], rows: r.reactions.map((q, i) => [String.fromCharCode(65 + i) + ', ' + (q.type === 'fixed' ? 'fixed' : 'simple'), fmt(q.x), fmt(q.R), q.type === 'fixed' ? fmt(Math.abs(q.M)) : '–']) }],
      work: [['Second moment of area', `I = bD³/12 = ${fmt(I * 1e12 / 1e6, 0)} × 10⁶ mm⁴`], ['Self weight', sw ? `25 × ${v.b / 1000} × ${v.D / 1000} = ${fmt(sw)} kN/m` : 'left out'], ['Method', 'Direct stiffness, with 40 elements in each span. Moments and shears are multiplied by the load factor; reactions and deflection are not.']],
      send: [{ to: 'rcbeam', label: 'Design this section', v: { Mu: +Mg.toFixed(1), Vu: +(Math.abs(r.Vmax[1]) * f).toFixed(1), b: v.b, D: v.D, L, type: canti && spans.length === 1 ? 'cantilever' : spans.length > 1 ? 'continuous' : 'simple' } }]
    };
  },
  draw({ r }, v, w) {
    const m = 34, X = x => m + x / r.total * (w - 2 * m), f = v.lf; let s = '', y = 74;
    const top = Math.max(1, ...r.U.map(u => u.w));
    r.U.forEach(u => { const h = 12 + 22 * u.w / top; s += `<rect x="${X(u.a)}" y="${y - h}" width="${X(u.b) - X(u.a)}" height="${h}" class="load"/>`; });
    r.P.forEach(p => { const x = X(p.x); s += line(x, y - 52, x, y - 3, 'force') + poly([[x - 5, y - 11], [x + 5, y - 11], [x, y - 1]], 'forcehead', 1) + text(x, y - 57, fmt(p.p, 1) + ' kN'); });
    s += rect(m, y, w - 2 * m, 7, 'beamline');
    r.reactions.forEach((q, i) => { const x = X(q.x); s += q.type === 'fixed' ? rect(x - (q.x ? 0 : 7), y - 18, 7, 42, 'support') : poly([[x, y + 7], [x - 9, y + 23], [x + 9, y + 23]], 'support', 1); s += text(x, y + 40, String.fromCharCode(65 + i), 'middle', 'strong'); });
    v.spans.forEach((q, i) => { s += text((X(r.ends[i]) + X(r.ends[i + 1])) / 2, y + 40, fmt(q.L) + ' m'); });
    const plot = (arr, k, name, c, flip, y0, h, marks) => {
      const vals = arr.map(p => p[1] * k), hi = Math.max(0, ...vals), lo = Math.min(0, ...vals), sc = h / (hi - lo || 1), Y = q => flip ? y0 + (q - lo) * sc : y0 + (hi - q) * sc;
      let o = text(m, y0 - 27, name, 'start', 'strong') + poly([[X(arr[0][0]), Y(0)], ...arr.map((p, i) => [X(p[0]), Y(vals[i])]), [X(arr[arr.length - 1][0]), Y(0)]], c, 1) + line(m, Y(0), w - m, Y(0));
      const seen = []; marks.forEach(([x, q]) => { if (Math.abs(q * k) < (hi - lo) * .02) return; const px = Math.min(w - m - 22, Math.max(m + 22, X(x))), up = flip ? q * k < 0 : q * k > 0, py = Y(q * k) + (up ? -6 : 15); if (seen.some(t => Math.abs(t[0] - px) < 50 && Math.abs(t[1] - py) < 14)) return; seen.push([px, py]); o += text(px, py, fmt(q * k, 1)); });
      return o;
    };
    const spanExt = r.ends.slice(1).flatMap((e, i) => { const seg = r.M.filter(p => p[0] >= r.ends[i] - 1e-9 && p[0] <= e + 1e-9); return [seg.reduce((a, p) => p[1] > a[1] ? p : a), seg[0], seg[seg.length - 1]]; });
    const vm = r.ends.flatMap(e => r.V.filter(p => Math.abs(p[0] - e) < 1e-6));
    s += plot(r.V, f, 'Shear (kN)', 'vfill', false, 182, 96, vm) + plot(r.M, f, 'Moment (kN·m), drawn on the tension side', 'mfill', true, 352, 116, spanExt) + plot(r.D, 1000, 'Deflected shape (mm)', 'dfill', false, 538, 52, [r.Dmax]);
    return svg(w, 614, s, 'Beam with loads, then shear, moment and deflection diagrams');
  }
},
{
  id: 'rcbeam', group: 'Design', name: 'RCC beam', one: 'Bending steel, stirrups and span/depth check to IS 456, singly or doubly reinforced.',
  fields: [num('Mu', 'Design moment', 'kN·m', 95, 0, 1e5), num('Vu', 'Design shear', 'kN', 110, 0, 1e5), num('b', 'Width', 'mm', 230, 100, 3000), num('D', 'Overall depth', 'mm', 400, 150, 4000), num('cover', 'Clear cover', 'mm', 25, 15, 100), num('L', 'Span', 'm', 5, .3, 40),
    pick('type', 'Beam type', 'continuous', [['simple', 'Simply supported'], ['continuous', 'Continuous'], ['cantilever', 'Cantilever']]), fckF(25), fyF(500), diaF('dia', 'Main bar', 16), diaF('diaC', 'Other face bar', 12), diaF('sdia', 'Stirrup', 8, [6, 8, 10, 12]), fyF(415, 'fys', 'Stirrup steel')],
  presets: { 'Floor beam, 230 × 400': {}, 'Main frame beam, 300 × 500': { Mu: 210, Vu: 185, b: 300, D: 500, L: 6, dia: 20, diaC: 16 }, 'Balcony cantilever': { Mu: 42, Vu: 48, b: 230, D: 350, L: 1.8, type: 'cantilever', dia: 12 }, 'Heavily loaded (doubly reinforced)': { Mu: 190, Vu: 150, b: 230, D: 450, dia: 20, diaC: 16, fck: 20, type: 'simple' } },
  run(v) {
    const dc = v.cover + v.sdia + v.dia / 2, o = { ...v, dc }, r = E.rcBeam(o);
    if (r.d < v.D * .5) throw Error('Cover and bars leave too little depth.');
    const two = r.rows > 2, C = [[r.AstReq <= r.AstMax && r.Ast <= r.AstMax, 'Steel is not more than 4%', `${fmt(r.Ast, 0)} of ${fmt(r.AstMax, 0)} mm²`], [r.AscReq <= r.AstMax, 'Compression steel is not more than 4%', `${fmt(r.AscReq, 0)} of ${fmt(r.AstMax, 0)} mm²`], [!two, 'Bars fit in two layers', `${r.nb} bars, ${r.perRow} to a layer`], [r.tv <= r.tm, 'Concrete can take the shear', `${fmt(r.tv)} of ${fmt(r.tm)} MPa`], [r.sv >= 75, 'Stirrups are not too close to pour', `${r.sv} mm`], [r.actual <= r.allow, 'Span/depth ratio', `${fmt(r.actual, 1)} of ${fmt(r.allow, 1)}`]];
    const bad = C.find(c => !c[0]), L = v.L * 1000;
    const face = v.type === 'cantilever' ? 'top' : 'main face';
    return {
      r, dc, ok: !bad, say: bad ? `Not adequate: ${bad[1].toLowerCase().replace('is not', 'must not be').replace('are not', 'must not be')} (${bad[2]}).` : `${r.nb} bars of ${v.dia} mm on the ${face === 'top' ? 'top' : 'tension face'}, ${v.sdia} mm stirrups every ${r.sv} mm.`,
      key: [['Tension steel', `${r.nb} × ${v.dia}`, `mm, ${fmt(r.Ast, 0)} mm² for ${fmt(r.need, 0)} needed`], ['Other face', `${r.nc} × ${v.diaC}`, r.doubly ? `mm, ${fmt(r.AscReq, 0)} mm² needed` : 'mm, to hold the stirrups'], ['Stirrups', `${v.sdia} at ${r.sv}`, `mm near supports, ${r.svMid} mm at mid-span`], ['Steel in concrete', fmt(r.kg, 0), 'kg/m³']],
      checks: C,
      work: [['Effective depth', `d = ${v.D} − ${v.cover} − ${v.sdia} − ${v.dia}/2${r.shift ? ` − ${fmt(r.shift, 0)} (to the centre of ${r.rows} layers of bars)` : ''} = ${fmt(r.d, 0)} mm`], ['Limiting moment (Annex G)', `Mu,lim = 0.36 fck b xu,max (d − 0.42 xu,max) = ${fmt(r.Mlim, 1)} kN·m, with xu,max = ${fmt(r.xum, 0)} mm`], ['Section type', r.doubly ? `Mu is more than Mu,lim, so compression steel is needed: Asc = ${fmt(r.AscReq, 0)} mm² at fsc = ${fmt(r.fsc, 0)} MPa` : `Mu is less than Mu,lim, so tension steel alone is enough`], ['Tension steel', `Ast = ${fmt(r.AstReq, 0)} mm²; the least allowed is 0.85bd/fy = ${fmt(r.AstMin, 0)} mm²`], ['Shear', `τv = ${fmt(r.tv)} MPa, τc = ${fmt(r.tc)} MPa at pt = ${fmt(r.pt)}%. Stirrups carry ${fmt(r.Vus, 1)} kN`], ['Span/depth', `${r.base} × ${fmt(r.F1)} (tension steel) × ${fmt(r.F2)} (compression steel) = ${fmt(r.allow, 1)}`], ['Development length', `Ld = ${fmt(r.Ld, 0)} mm for a ${v.dia} mm bar in tension`], ['Not covered', 'Ductile detailing to NBC 105 or IS 13920, torsion and side-face bars. Seismic frames need closer stirrups near the joints.']],
      send: [{ to: 'bbs', label: 'Add bars to the schedule', add: { rows: [barsRow('B1', 'Beam, tension', 'U', v.dia, 1, r.nb, L, 300, 300), barsRow('B2', 'Beam, other face', 'U', v.diaC, 1, r.nc, L, 300, 300), barsRow('B3', 'Beam, stirrups', 'stirrup', v.sdia, 1, Math.ceil(L / r.sv) + 1, v.b - 2 * v.cover, v.D - 2 * v.cover)] } }, { to: 'boq', label: 'Add concrete to the estimate', add: { rows: [{ d: `RCC M${v.fck} in beam`, u: 'm³', n: 1, l: v.L, b: v.b / 1000, h: v.D / 1000, r: '' }] } }]
    };
  },
  draw({ r, dc }, v, w) {
    const H = 300, s = Math.min((H - 70) / v.D, Math.min(w * .42, 260) / v.b), bw = v.b * s, bh = v.D * s, x = w > 520 ? 70 : 56, y = 24, c = v.cover * s, t = v.sdia * s, cant = v.type === 'cantilever';
    let o = rect(x, y, bw, bh) + `<rect x="${x + c + t / 2}" y="${y + c + t / 2}" width="${bw - 2 * c - t}" height="${bh - 2 * c - t}" rx="6" class="stir" style="stroke-width:${Math.max(2, t)}"/>`;
    const row = (n, dia, fromTop, layer) => { const R = dia * s / 2, x0 = x + c + t + R, x1 = x + bw - c - t - R, yy = fromTop ? y + c + t + R + layer * E.layerPitch(dia) * s : y + bh - c - t - R - layer * E.layerPitch(dia) * s; for (let i = 0; i < n; i++) o += dot(n === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (n - 1), yy, Math.max(3, R)); return yy; };
    let left = r.nb, yt; for (let k = 0; left > 0 && k < 4; k++) { const n = Math.min(left, r.perRow), q = row(n, v.dia, cant, k); if (!k) yt = q; left -= n; }
    const yc = row(r.nc, v.diaC, !cant, 0), lx = x + bw + 18;
    o += line(x + bw - c, yt, lx, yt, 'dim') + text(lx + 5, yt + 5, `${r.nb} × ${v.dia} mm`, 'start', 'strong') + line(x + bw - c, yc, lx, yc, 'dim') + text(lx + 5, yc + 5, `${r.nc} × ${v.diaC} mm`, 'start', 'strong') + text(lx + 5, y + bh / 2 + 5, `${v.sdia} mm at ${r.sv} mm`, 'start', 'strong');
    o += dimn(x - 16, y, x - 16, y + bh, `${v.D} mm`) + dimn(x, y + bh + 16, x + bw, y + bh + 16, `${v.b} mm`);
    const sx = lx + 150; if (sx + 150 < w) { // strain and stress blocks
      const k = bh / v.D, xu = r.xu * k, dd = r.d * k, Y = q => cant ? y + bh - q : y + q;
      o += line(sx, Y(0), sx, Y(dd), 'ink') + poly([[sx, Y(0)], [sx + 40, Y(0)], [sx, Y(xu)], [sx - 34, Y(dd)], [sx, Y(dd)]], 'mfill', 1) + text(sx + 4, Y(0) + (cant ? 17 : -8), '0.0035', 'start') + text(sx + 7, Y(xu) + 5, `xu ${fmt(r.xu, 0)} mm`, 'start') + text(sx + 6, Y(dd) + 5, 'Strain', 'start', 'strong');
    }
    return svg(w, bh + 66, o, 'Beam cross-section with bars, stirrups and sizes');
  }
},
{
  id: 'slab', group: 'Design', name: 'RCC slab', one: 'One-way or two-way panels with IS 456 edge conditions, bar spacing and thickness check.',
  fields: [num('lx', 'Short span', 'm', 3.6, .5, 12), num('ly', 'Long span', 'm', 4.5, .5, 40), pick('kase', 'Edges', 3, E.T26.map((c, i) => [i, c.n])), num('D', 'Thickness', 'mm', 125, 75, 600), num('cover', 'Clear cover', 'mm', 20, 15, 75), diaF('dia', 'Bar', 10, [8, 10, 12, 16]), fckF(25), fyF(500), num('ll', 'Live load', 'kN/m²', 2, 0, 50), num('ff', 'Finishes and partitions', 'kN/m²', 1.5, 0, 20)],
  presets: { 'Bedroom, corner panel': {}, 'Classroom, inside panel': { lx: 4, ly: 6, kase: 0, D: 150, ll: 3 }, 'Corridor, one-way': { lx: 2.2, ly: 7, kase: 5, D: 110, ll: 3, dia: 8 }, 'Single room, 4 × 4 m': { lx: 4, ly: 4, kase: 8, D: 150 } },
  run(v) {
    const r = E.slab({ ...v, kase: +v.kase }); if (r.dy < 40) throw Error('The slab is too thin for this cover and bar.');
    const C = [[r.strips.every(s => s.okM), 'Thickness carries the moment', `most ${fmt(Math.max(...r.strips.map(s => s.M)), 1)} kN·m per metre`], [r.actual <= r.allow, 'Span/depth ratio', `${fmt(r.actual, 1)} of ${fmt(r.allow, 1)}`], [r.tv <= r.tc, 'Shear without links', `${fmt(r.tv)} of ${fmt(r.tc)} MPa`], [r.strips.every(s => s.s >= 75), 'Bars are not too close', `closest ${Math.min(...r.strips.map(s => s.s))} mm`]], bad = C.find(c => !c[0]);
    const sb = r.strips[0], lb = r.strips.find(s => s.name.startsWith('Long'));
    return {
      r, ok: !bad, say: bad ? `Make the slab thicker: ${bad[1].toLowerCase()} fails (${bad[2]}).` : `${r.two ? 'Two-way' : 'One-way'} slab. ${v.dia} mm bars every ${sb.s} mm along the short span and every ${lb.s} mm along the long span.`,
      key: [['Design load', fmt(r.wu, 1), 'kN/m², factored'], ['Long/short ratio', fmt(r.r), r.two ? 'two-way' : 'over 2, so one-way'], ['Concrete', fmt(r.concrete), 'm³ for the panel'], ['Steel, about', fmt(r.kg, 0), 'kg for the panel']],
      checks: C,
      tables: [{ h: 'Steel in each strip', head: ['Strip', 'Moment (kN·m/m)', 'Needed (mm²/m)', `${v.dia} mm bars at`], rows: r.strips.map(s => [s.name, s.M ? fmt(s.M, 2) : '–', fmt(s.need, 0), `${s.s} mm`]) }],
      work: [['Dead load', `25 × ${v.D / 1000} + ${v.ff} = ${fmt(r.dl)} kN/m²`], ['Design load', `1.5 × (${fmt(r.dl)} + ${v.ll}) = ${fmt(r.wu)} kN/m²`], ['Moments', r.two ? 'M = α wu lx², with α from IS 456 Table 26 (corners held down)' : 'IS 456 Table 12 coefficients for a continuous end span, or wl²/8 when no edge is continuous'], ['Effective depths', `${fmt(r.dx, 0)} mm along the short span, ${fmt(r.dy, 0)} mm along the long span`], ['Span/depth', `${r.base} × ${fmt(r.F1)} = ${fmt(r.allow, 1)}`], ['Remember', 'Add corner steel at discontinuous corners (Annex D-1.8). Do not cut the bottom bars at supports by more than half.']],
      send: [{ to: 'bbs', label: 'Add bars to the schedule', add: { rows: [barsRow('S1', 'Slab, short way', 'straight', v.dia, 1, Math.ceil(r.ly * 1000 / sb.s) + 1, Math.round(r.lx * 1000)), barsRow('S2', 'Slab, long way', 'straight', v.dia, 1, Math.ceil(r.lx * 1000 / lb.s) + 1, Math.round(r.ly * 1000))] } }, { to: 'boq', label: 'Add concrete to the estimate', add: { rows: [{ d: `RCC M${v.fck} in slab`, u: 'm³', n: 1, l: r.ly, b: r.lx, h: v.D / 1000, r: '' }] } }]
    };
  },
  draw({ r }, v, w) {
    const m = 58, s = Math.min((w - 2 * m) / r.ly, 260 / r.lx), W = r.ly * s, H = r.lx * s, x = (w - W) / 2, y = 34, [e1, e2, e3, e4] = r.edges; // long top, long bottom, short left, short right
    let o = rect(x, y, W, H); const sb = r.strips[0], lb = r.strips.find(q => q.name.startsWith('Long'));
    for (let q = sb.s / 2000; q < r.ly; q += sb.s / 1000) o += line(x + q * s, y + 5, x + q * s, y + H - 5, 'barx');
    for (let q = lb.s / 2000; q < r.lx; q += lb.s / 1000) o += line(x + 5, y + q * s, x + W - 5, y + q * s, 'bary');
    const edge = (on, x1, y1, x2, y2) => line(x1, y1, x2, y2, on ? 'edgeC' : 'edgeS');
    o += edge(e1, x, y, x + W, y) + edge(e2, x, y + H, x + W, y + H) + edge(e3, x, y, x, y + H) + edge(e4, x + W, y, x + W, y + H);
    o += text(x + W / 2, y - 12, e1 ? 'continuous' : 'wall end') + `<text transform="translate(${x + W + 18} ${y + H / 2}) rotate(-90)" text-anchor="middle">${e4 ? 'continuous' : 'wall end'}</text>`;
    o += dimn(x, y + H + 18, x + W, y + H + 18, `${fmt(r.ly)} m`) + dimn(x - 18, y, x - 18, y + H, `${fmt(r.lx)} m`);
    return svg(w, y + H + 48, o, 'Plan of the slab showing bar spacing both ways');
  }
},
{
  id: 'column', group: 'Design', name: 'RCC column', one: 'Load and moment curve from strain compatibility, with slenderness, ties and steel limits.',
  fields: [num('Pu', 'Design axial load', 'kN', 1100, 0, 1e5), num('Mu', 'Design moment', 'kN·m', 90, 0, 1e5), num('b', 'Width', 'mm', 350, 200, 3000), num('D', 'Depth, in bending direction', 'mm', 400, 200, 3000), num('le', 'Effective length', 'm', 3, .5, 20), num('cover', 'Clear cover', 'mm', 40, 25, 100), diaF('dia', 'Main bar', 20, [12, 16, 20, 25, 28, 32]), num('face', 'Bars on each end face', '', 3, 2, 12, 1), num('side', 'Rows between the faces', '', 1, 0, 10, 1), fckF(25), fyF(500)],
  presets: { 'House column, 350 × 400': {}, 'Small house, 300 × 300': { Pu: 550, Mu: 45, b: 300, D: 300, dia: 16, side: 1 }, 'Six-storey, 500 × 500': { Pu: 3000, Mu: 220, b: 500, D: 500, dia: 25, face: 4, side: 2, fck: 30 }, 'Tall and slender': { Pu: 800, Mu: 40, b: 300, D: 350, dia: 25, le: 5.5 } },
  run(v) {
    const dc = v.cover + 8 + v.dia / 2, r = E.column({ ...v, dc }), gap = (v.b - 2 * dc) / (v.face - 1) - v.dia;
    const C = [[r.okP, 'Axial load', `${fmt(v.Pu, 0)} of ${fmt(r.P0, 0)} kN`], [r.Md <= r.Mcap, 'Moment at this load', `${fmt(r.Md, 1)} of ${fmt(r.Mcap, 1)} kN·m`], [r.Md2 <= r.Mcap2, 'Moment about the other axis', `${fmt(r.Md2, 1)} of ${fmt(r.Mcap2, 1)} kN·m`], ...(r.both == null ? [] : [[r.both <= 1, 'Both axes together', `${fmt(r.both)} of 1`]]), [r.p >= .8 && r.p <= 6, 'Steel is 0.8% to 6%', `${fmt(r.p)}%${r.p > 4 ? ', over 4% is hard to place at laps' : ''}`], [gap >= 40, 'Room between bars', `${fmt(gap, 0)} mm on the end face`], [r.lamB <= 60, 'Slenderness limit', `le/b = ${fmt(r.lamB, 1)}`], [v.b >= 300, 'Width suits an earthquake zone', `${v.b} mm; NBC 105 asks for at least 300`]], bad = C.find(c => !c[0]), use = Math.max(r.use, r.use2, r.both ?? 0), how = r.both != null && use === r.both ? 'limit for both axes together' : use === r.use2 && r.use2 > r.use ? 'moment capacity about the other axis' : 'moment capacity';
    return {
      r, dc, ok: !bad, say: bad ? `Not adequate: ${bad[1].toLowerCase()} (${bad[2]}).` : `Safe, using ${fmt(100 * use, 0)}% of the ${how}. ${r.nb} bars of ${v.dia} mm with ${r.tie} mm ties every ${r.pitch} mm.`,
      key: [['Capacity used', Number.isFinite(use) ? fmt(100 * use, 0) + '%' : 'over', use === r.use ? 'at this axial load' : `of the ${how}`], ['Main steel', `${r.nb} × ${v.dia}`, `mm, ${fmt(r.p)}%`], ['Ties', `${r.tie} at ${r.pitch}`, 'mm, outside the joint zones'], ['Most axial load', fmt(r.P0, 0), 'kN with no moment']],
      checks: C,
      work: [['Least eccentricity', `greater of 20 mm and le/500 + D/30 = ${fmt(r.emin, 1)} mm, which gives ${fmt(r.Me, 1)} kN·m`], ['Slenderness', r.lam > 12 ? `le/D = ${fmt(r.lam, 1)} is over 12, so add Ma = PuD/2000 (le/D)² = ${fmt(r.Ma, 1)} kN·m, with no reduction factor` : `le/D = ${fmt(r.lam, 1)}, so ${r.slender ? 'it is short in this direction' : 'this is a short column'}`], ['Design moment', `${fmt(r.Md, 1)} kN·m`], ['The other axis', `Least eccentricity ${fmt(r.emin2, 1)} mm gives ${fmt(r.Me2, 1)} kN·m. ${r.Ma2 ? `le/b = ${fmt(r.lamB, 1)} is over 12, so add Ma = PuB/2000 (le/b)² = ${fmt(r.Ma2, 1)} kN·m, with no reduction factor` : `le/b = ${fmt(r.lamB, 1)}, so nothing is added for slenderness`}`], ...(r.both == null ? [] : [['Both axes together (cl. 39.6)', `(${fmt(r.Md, 1)}/${fmt(r.Mcap, 1)})^αn + (${fmt(r.Md2, 1)}/${fmt(r.Mcap2, 1)})^αn = ${Number.isFinite(r.both) ? fmt(r.both) : 'over 1'}, with αn = ${fmt(r.an)}. The full moment about the other axis is used, which is on the safe side`]]), ['Curve', 'Concrete strain 0.0035, parabola-rectangle stress block, SP 16 steel curve, less the concrete the bars replace.'], ['Short column with small eccentricity (cl. 39.3)', `0.4 fck Ac + 0.67 fy Asc = ${fmt(r.Pshort, 0)} kN`], ['Not covered', 'Applied moments about both axes, strong-column checks and joint shear. Near joints use closer ties to NBC 105.']],
      send: [{ to: 'footing', label: 'Design its footing', v: { P: +(v.Pu / 1.5).toFixed(0), M: 0, cb: v.b, cD: v.D } }, { to: 'bbs', label: 'Add bars to the schedule', add: { rows: [barsRow('C1', 'Column, main', 'L', v.dia, 1, r.nb, 3000 + 50 * v.dia, 300), barsRow('C2', 'Column, ties', 'stirrup', r.tie, 1, Math.ceil(3000 / r.pitch) + 1, v.b - 2 * v.cover, v.D - 2 * v.cover)] } }]
    };
  },
  draw({ r, dc }, v, w) {
    const wide = w > 560, cw = wide ? 210 : 150, s = cw / Math.max(v.b, v.D), y = 24, x = 44; let o = rect(x, y, v.b * s, v.D * s), c = v.cover * s;
    o += `<rect x="${x + c}" y="${y + c}" width="${v.b * s - 2 * c}" height="${v.D * s - 2 * c}" rx="5" class="stir"/>`;
    r.rows.forEach(q => { for (let i = 0; i < q.n; i++) o += dot(x + (dc + (v.b - 2 * dc) * i / (q.n - 1)) * s, y + q.y * s, Math.max(3, v.dia * s / 2)); });
    o += dimn(x, y + v.D * s + 14, x + v.b * s, y + v.D * s + 14, `${v.b} mm`) + dimn(x - 14, y, x - 14, y + v.D * s, `${v.D} mm`);
    const gx = wide ? x + cw + 80 : 58, gy = wide ? 24 : y + v.D * s + 60, gw = w - gx - 20, gh = 270, Mx = Math.max(...r.pts.map(p => p[1]), r.Md) * 1.1, Px = Math.max(r.P0, v.Pu) * 1.05, X = q => gx + q / Mx * gw, Y = q => gy + gh - q / Px * gh;
    niceTicks(0, Mx, gw > 320 ? 5 : 3).forEach(t => { o += line(X(t), gy, X(t), gy + gh, 'grid') + text(X(t), gy + gh + 18, fmt(t, 0)); }); niceTicks(0, Px, 5).forEach(t => { o += line(gx, Y(t), gx + gw, Y(t), 'grid') + text(gx - 7, Y(t) + 5, fmt(t, 0), 'end'); });
    const pts = r.pts.filter(p => p[0] >= 0); const i0 = r.pts.findIndex(p => p[0] >= 0); if (i0 > 0) { const [a, b] = [r.pts[i0 - 1], r.pts[i0]]; pts.unshift([0, a[1] + (b[1] - a[1]) * -a[0] / (b[0] - a[0])]); }
    o += poly([[X(0), Y(0)], ...pts.map(p => [X(p[1]), Y(p[0])])], 'mfill', 1) + line(X(0), Y(v.Pu), X(r.Md), Y(v.Pu), 'dim') + dot(X(r.Md), Y(v.Pu), 7, r.ok ? 'mark' : 'mark badm');
    o += text(gx + gw / 2, gy + gh + 38, 'Moment (kN·m)') + text(gx + 6, gy - 8, 'Axial load (kN)', 'start') + text(X(r.Md) + (X(r.Md) > gx + gw * .6 ? -12 : 12), Y(v.Pu) - 10, 'This column', X(r.Md) > gx + gw * .6 ? 'end' : 'start', 'strong');
    return svg(w, gy + gh + 48, o, 'Column section and its load and moment curve');
  }
},
{
  id: 'footing', group: 'Design', name: 'Isolated footing', one: 'Pad size from soil pressure, thickness from shear, and steel both ways.',
  fields: [num('P', 'Column load, unfactored', 'kN', 750, 1, 20000), num('M', 'Moment, unfactored', 'kN·m', 0, 0, 5000), num('cb', 'Column width', 'mm', 350, 150, 2000), num('cD', 'Column depth', 'mm', 400, 150, 2000), num('sbc', 'Safe bearing capacity', 'kN/m²', 150, 20, 5000), num('ratio', 'Length ÷ width', '', 1, 1, 3), fckF(25), fyF(500), diaF('dia', 'Bar', 12, [10, 12, 16, 20]), num('cover', 'Clear cover', 'mm', 50, 40, 100)],
  presets: { 'House column, 750 kN': {}, 'Soft soil, 100 kN/m²': { P: 500, sbc: 100 }, 'With moment': { P: 600, M: 60, ratio: 1.3, sbc: 180 }, 'Heavy column on gravel': { P: 2200, sbc: 300, cb: 500, cD: 500, dia: 16, fck: 30 } },
  run(v) {
    const r = E.footing(v), C = [[r.q1 <= v.sbc, 'Soil pressure', `${fmt(r.q1, 0)} of ${fmt(v.sbc, 0)} kN/m²`], [r.q0 >= 0, 'No uplift under the pad', `least ${fmt(r.q0, 0)} kN/m²`], [r.t2 <= r.c2, 'Punching shear at d/2', `${fmt(r.t2)} of ${fmt(r.c2)} MPa`], [r.t1 <= r.c1 && r.t1b <= r.c1b, 'One-way shear at d', `${fmt(Math.max(r.t1, r.t1b))} of ${fmt(r.t1 > r.t1b ? r.c1 : r.c1b)} MPa`], [r.okLd, 'Bars long enough to anchor', `${fmt(r.have, 0)} mm for Ld ${fmt(r.Ld, 0)} mm`], [r.okBear, 'Column pressing on the pad', r.extra ? `${fmt(r.fb, 1)} MPa, concrete takes ${fmt(r.fbCol, 1)}; starter bars ${fmt(r.starterPct, 1)}% of the column, limit 4%` : `${fmt(r.fb, 1)} of ${fmt(r.fbCol, 1)} MPa`]], bad = C.find(c => !c[0]);
    return {
      r, ok: !bad, say: bad ? `Pad ${fmt(r.L)} × ${fmt(r.B)} m works, except: ${bad[1].toLowerCase()} (${bad[2]}). ${bad === C[4] ? 'Use thinner bars or bend the ends up.' : bad === C[5] ? 'Use a bigger column or a stronger mix.' : ''}` : `Pad ${fmt(r.L)} × ${fmt(r.B)} m and ${r.D} mm thick.`,
      key: [['Pad', `${fmt(r.L)} × ${fmt(r.B)}`, 'm'], ['Thickness', fmt(r.D, 0), `mm, effective ${fmt(r.d, 0)}`], ['Concrete', fmt(r.vol), 'm³'], ['Steel', fmt(r.kg, 0), 'kg']], checks: C,
      tables: [{ h: 'Bottom steel', head: ['Direction', 'Moment (kN·m)', 'Needed (mm²)', 'Provide'], rows: [['Along the length', fmt(r.sL.M, 1), fmt(r.sL.need, 0), `${r.sL.n} × ${v.dia} mm at ${r.sL.s} mm`], ['Along the width', fmt(r.sB.M, 1), fmt(r.sB.need, 0), `${r.sB.n} × ${v.dia} mm at ${r.sB.s} mm`]] }],
      work: [['Area', `1.1 × ${v.P} kN${v.M ? ' plus the effect of the moment' : ''} on ${v.sbc} kN/m². The extra 10% is for the pad and soil`], ['Net design pressure', `${fmt(r.qu, 0)} kN/m², factored${v.M ? '. The highest edge pressure is used over the whole pad, which is on the safe side' : ''}`], ['Punching', `on a perimeter of ${fmt(r.u, 0)} mm at d/2 from the column. Limit 0.25√fck`], ['Thickness', 'raised in 25 mm steps until both shear checks and bending pass'], ['Column on the pad (cl. 34.4)', `1.5 × ${v.P} kN on ${v.cb} × ${v.cD} mm = ${fmt(r.fb, 1)} MPa. Concrete may take 0.45 fck = ${fmt(r.fbCol, 1)} MPa at the column foot, with the column in the same grade as the pad, and ${fmt(r.fbPad, 1)} MPa in the pad, where the load spreads`], ['Starter bars', `at least ${fmt(r.starter, 0)} mm² and 4 bars across the joint. ${r.extra ? 'They carry what the concrete cannot, at 0.67 fy' : 'This is the least allowed, 0.5% of the column'}`], ['Not covered', 'Anchorage of the starter bars, column moment at the joint, settlement, sloped pads, combined footings and tie beams.']],
      send: [{ to: 'bbs', label: 'Add bars to the schedule', add: { rows: [barsRow('F1', 'Footing, length', 'U', v.dia, 1, r.sL.n, Math.round(r.L * 1000 - 2 * v.cover), 150, 150), barsRow('F2', 'Footing, width', 'U', v.dia, 1, r.sB.n, Math.round(r.B * 1000 - 2 * v.cover), 150, 150)] } }, { to: 'boq', label: 'Add concrete to the estimate', add: { rows: [{ d: `RCC M${v.fck} in footing`, u: 'm³', n: 1, l: r.L, b: r.B, h: r.D / 1000, r: '' }] } }]
    };
  },
  draw({ r }, v, w) {
    const wide = w > 560, half = wide ? w / 2 : w, s = Math.min((half - 110) / r.L, 250 / r.B); let x = 58, y = 24, L = r.L * s, B = r.B * s, o = rect(x, y, L, B);
    const cx = x + L / 2, cy = y + B / 2, c = v.cD / 1000 * s, b = v.cb / 1000 * s, d = r.d / 1000 * s, e = v.cover / 1000 * s;
    for (let i = 0; i < r.sL.n; i++) { const q = y + e + (B - 2 * e) * i / (r.sL.n - 1); o += line(x + e, q, x + L - e, q, 'bary'); } for (let i = 0; i < r.sB.n; i++) { const q = x + e + (L - 2 * e) * i / (r.sB.n - 1); o += line(q, y + e, q, y + B - e, 'barx'); }
    o += `<rect x="${cx - c / 2 - d / 2}" y="${cy - b / 2 - d / 2}" width="${c + d}" height="${b + d}" class="punch"/>` + rect(cx - c / 2, cy - b / 2, c, b, 'colm') + dimn(x, y + B + 14, x + L, y + B + 14, `${fmt(r.L)} m`) + dimn(x - 16, y, x - 16, y + B, `${fmt(r.B)} m`);
    const sx = wide ? w / 2 + 40 : 58, sy = wide ? 60 : y + B + 60, t = Math.max(18, r.D / 1000 * s), k = sx + L / 2, by = sy + 70;
    o += rect(k - c / 2, sy, c, 70, 'colm') + rect(sx, by, L, t) + line(sx + e, by + t - 6, sx + L - e, by + t - 6, 'barx thick'); for (let i = 0; i < r.sB.n; i++) o += dot(sx + e + (L - 2 * e) * i / (r.sB.n - 1), by + t - 10, 2.5);
    const n = 9, pa = r.q1, pb = r.q0; for (let i = 0; i <= n; i++) { const q = sx + L * i / n, h = 10 + 26 * (pa + (pb - pa) * (1 - i / n)) / pa; o += line(q, by + t + 4 + h, q, by + t + 5, 'force'); }
    o += text(k, by + t + 60, `soil pushes up ${fmt(pb, 0)}${pb.toFixed(0) !== pa.toFixed(0) ? ' to ' + fmt(pa, 0) : ''} kN/m²`) + text(sx + L + 8 > w - 60 ? sx + 4 : sx + 4, by - 8, `${r.D} mm`, 'start', 'strong') + text(k + c / 2 + 8, sy + 14, `${fmt(v.P, 0)} kN`, 'start', 'strong');
    return svg(w, Math.max(y + B + 46, by + t + 72), o, 'Plan and section of the footing');
  }
},
{
  id: 'mix', group: 'Design', name: 'Concrete mix', one: 'Trial mix to IS 10262:2019 with moisture correction and batch weights.',
  fields: [pick('fck', 'Grade', 25, [20, 25, 30, 35, 40, 45, 50].map(x => [x, 'M' + x])), pick('expo', 'Exposure', 'Moderate', Object.keys(E.EXPO)), num('wc', 'Water/cement ratio to try', '', .48, .28, .6, .01), pick('agg', 'Largest aggregate', 20, [[10, '10 mm'], [20, '20 mm'], [40, '40 mm']]), pick('zone', 'Sand zone', 2, [[1, 'Zone I, coarse'], [2, 'Zone II'], [3, 'Zone III'], [4, 'Zone IV, fine']]), num('slump', 'Slump', 'mm', 100, 25, 200), pick('pump', 'Placing', 'no', [['no', 'By hand or crane'], ['yes', 'Pumped']]), num('red', 'Water saved by admixture', '%', 10, 0, 35),
    num('gc', 'Cement specific gravity', '', 3.15, 2.5, 3.4, .01), num('gca', 'Coarse aggregate specific gravity', '', 2.7, 2, 3.5, .01), num('gfa', 'Sand specific gravity', '', 2.65, 2, 3.5, .01), num('aca', 'Coarse absorption', '%', .5, 0, 10, .1), num('afa', 'Sand absorption', '%', 1, 0, 10, .1), num('mca', 'Coarse moisture on site', '%', .5, 0, 10, .1), num('mfa', 'Sand moisture on site', '%', 4, 0, 15, .1), num('vol', 'Concrete to make', 'm³', 5, .01, 1e5)],
  presets: { 'M25 for a house frame': {}, 'M20 plain work': { fck: 20, expo: 'Mild', wc: .52, slump: 75, red: 0 }, 'M30 pumped slab': { fck: 30, expo: 'Severe', wc: .43, slump: 120, pump: 'yes', red: 20 }, 'M40 for a bridge': { fck: 40, expo: 'Severe', wc: .38, slump: 100, red: 25 } },
  run(v) {
    const r = E.mix({ ...v, pump: v.pump === 'yes' }), C = [[v.fck >= r.gmin, 'Grade suits this exposure', `M${v.fck}; reinforced work needs M${r.gmin}`], [v.wc <= r.wmax, 'Water/cement ratio', `${v.wc}; limit ${r.wmax}`], [!r.capped, 'Cement is under 450 kg/m³', r.capped ? 'more is needed: use more admixture' : `${fmt(r.C, 0)} kg`]], bad = C.find(c => !c[0]);
    return {
      r, ok: !bad, say: bad ? `${bad[1]} does not pass (${bad[2]}).${v.wc > r.wmax ? ` The sums below use ${r.wmax}.` : ''}` : `Per bag of cement: ${fmt(50 * r.per[1], 0)} kg sand, ${fmt(50 * r.per[2], 0)} kg coarse aggregate, dry basis.`,
      key: [['Target strength', fmt(r.target, 1), 'MPa at 28 days'], ['Cement', fmt(r.C, 0), 'kg/m³'], ['Mix by weight', `1 : ${fmt(r.per[1])} : ${fmt(r.per[2])}`, `w/c ${fmt(r.wcReal)}`], [`Bags for ${fmt(v.vol)} m³`, fmt(r.vol.bags, 0), 'of 50 kg']], checks: C,
      tables: [{ h: 'Weights to batch', head: ['Material', 'Dry, per m³', 'As on site, per m³', `For ${fmt(v.vol)} m³`], rows: [['Cement', fmt(r.C, 0) + ' kg', fmt(r.C, 0) + ' kg', fmt(r.vol.C, 0) + ' kg'], ['Sand', fmt(r.FA, 0) + ' kg', fmt(r.FAs, 0) + ' kg', fmt(r.vol.FA, 0) + ' kg'], ['Coarse aggregate', fmt(r.CA, 0) + ' kg', fmt(r.CAs, 0) + ' kg', fmt(r.vol.CA, 0) + ' kg'], ['Water to add', fmt(r.W, 0) + ' L', fmt(r.Ws, 0) + ' L', fmt(r.vol.W, 0) + ' L']] }],
      work: [['Target strength', `greater of fck + 1.65 × ${r.s} and fck + X (IS 10262 Tables 1 and 2) = ${fmt(r.target, 2)} MPa`], ['Water', `${fmt(r.W, 0)} L after slump and admixture. The base value is for angular aggregate and 50 mm slump`], ['Cement', r.byMin ? `raised to the least allowed for ${v.expo.toLowerCase()} exposure, ${r.cmin} kg/m³${r.cadd ? ` (${r.cbase} ${r.cadd > 0 ? '+' : '−'} ${Math.abs(r.cadd)} for ${v.agg} mm aggregate, IS 456 Table 6)` : ''}` : `water ÷ ${fmt(r.w)} = ${fmt(r.C, 0)} kg/m³`], ['Coarse share', `${fmt(r.vca, 3)} of the total aggregate volume`], ['Volumes', `aggregate fills ${fmt(r.Va, 3)} m³ of each cubic metre, with ${fmt(r.air * 100, 1)}% air`], ['Before you use it', 'Cast trial cubes. The water/cement ratio must come from your own cement and trial results, not from this page.']],
      send: []
    };
  },
  draw({ r }, v, w) {
    const parts = [['Air', r.air, 'p0'], ['Water', r.W / 1000, 'p1'], ['Cement', r.C / v.gc / 1000, 'p2'], ['Sand', r.FA / v.gfa / 1000, 'p3'], ['Coarse aggregate', r.CA / v.gca / 1000, 'p4']], x = 20, bw = Math.min(210, w * .42), H = 280; let y = 16, o = '';
    let ly = 0; parts.forEach(([n, q, c]) => { const h = q * H; o += rect(x, y, bw, h, c); const t = Math.max(ly + 20, y + h / 2 + 5); ly = t; o += line(x + bw, y + h / 2, x + bw + 16, t - 5, 'dim') + text(x + bw + 22, t, `${n}, ${fmt(q * 100, 1)}%`, 'start', 'strong'); y += h; });
    return svg(w, H + 56, o + text(x, H + 42, 'Share of one cubic metre by solid volume', 'start'), 'Volumes of each material in the mix');
  }
},
{
  id: 'bbs', group: 'Quantities', name: 'Bar bending schedule', one: 'Cutting lengths, weights and a cutting plan that shows how many full bars to buy.', wide: true,
  fields: [num('stock', 'Full bar length', 'm', 12, 3, 18), num('lap', 'Lap length', '× bar size', 50, 20, 80)],
  tables: [{ k: 'rows', l: 'Bars', max: 200, cols: [col('mark', 'Mark', 'txt'), col('member', 'Member', 'txt', { grow: 1 }), col('shape', 'Shape', 'sel', { opts: Object.entries(E.SHAPES).map(([k, s]) => [k, s.n]) }), col('dia', 'Size (mm)', 'sel', { opts: DIA.map(d => [d, d]), n: 1 }), col('mem', 'Members', 'num', { min: 1, max: 9999, step: 1 }), col('per', 'Bars in each', 'num', { min: 1, max: 9999, step: 1 }), col('a', 'A (mm)', 'num', { min: 1 }), col('b', 'B (mm)', 'num', { off: r => !E.SHAPES[r.shape].dims.includes('B'), min: 1 }), col('c', 'C (mm)', 'num', { off: r => !E.SHAPES[r.shape].dims.includes('C'), min: 1 })],
    rows: [barsRow('C1', 'Column, main', 'L', 16, 9, 8, 3800, 300), barsRow('C2', 'Column, ties', 'stirrup', 8, 9, 24, 220, 220), barsRow('B1', 'Beam, bottom', 'U', 16, 12, 3, 4200, 300, 300), barsRow('B2', 'Beam, top', 'U', 12, 12, 2, 4200, 300, 300), barsRow('B3', 'Beam, stirrups', 'stirrup', 8, 12, 28, 180, 350), barsRow('S1', 'Slab, short way', 'straight', 10, 4, 30, 3700)], add: barsRow('', '', 'straight', 12, 1, 1, 1000), addL: 'Add bar' }],
  presets: { 'Small house frame': {}, 'One stirrup size': { rows: [barsRow('T1', 'Stirrups', 'stirrup', 8, 1, 100, 200, 350)] }, 'Long bars with laps': { rows: [barsRow('W1', 'Raft, bottom', 'straight', 16, 1, 40, 27000), barsRow('W2', 'Raft, top', 'straight', 12, 1, 40, 27000)] } },
  run(v) {
    const r = E.bbs(v.rows, v.stock, v.lap), waste = r.buy ? 100 * (r.buy - r.kg) / r.buy : 0;
    return {
      r, ok: null, say: `Buy ${r.groups.map(g => `${fmt(g.bars, 0)} of ${g.dia} mm`).join(', ')}.`,
      key: [['Steel in the work', fmt(r.kg, 0), 'kg'], ['Steel to buy', fmt(r.buy, 0), `kg in ${v.stock} m bars`], ['Offcuts', fmt(waste, 1) + '%', `${fmt(r.buy - r.kg, 0)} kg`], ['Bars to cut', fmt(r.rows.reduce((s, q) => s + q.n, 0), 0), 'pieces']],
      tables: [{ h: 'Schedule', head: ['Mark', 'Member', 'Size', 'Cut length (m)', 'Number', 'Total (m)', 'Weight (kg)'], rows: r.rows.map(q => [q.mark || '–', (q.member || '–') + (q.laps ? `, ${q.laps} lap${q.laps > 1 ? 's' : ''}` : ''), q.dia + ' mm', fmt(q.L, 3), fmt(q.n, 0), fmt(q.tot, 1), fmt(q.kg, 1)]) },
        { h: 'Order by size', head: ['Size', 'Needed (kg)', 'Full bars', 'Buy (kg)', 'Offcuts'], rows: r.groups.map(g => [g.dia + ' mm', fmt(g.kg, 1), fmt(g.bars, 0), fmt(g.buy, 1), fmt(g.waste, 1) + '%']) },
        { h: 'Cutting plan', head: ['Size', 'Take', 'Cut each into', 'Left over'], rows: r.groups.flatMap(g => g.pats.map(p => [g.dia + ' mm', `${fmt(p.times, 0)} bar${p.times > 1 ? 's' : ''}`, p.cut.map(([l, k]) => `${k} × ${fmt(l, 3)} m`).join(' + '), fmt(p.waste, 2) + ' m'])) }],
      work: [['Bend deductions', '1d at 45°, 2d at 90°, 3d at 135°. Sizes A, B and C are outside to outside'], ['Stirrups', '2(A + B) + two hooks of 10d (at least 75 mm) − 3 × 2d − 2 × 3d'], ['Cranked bar', 'A is the length along the bar line, B is the crank height: A + 2 × 0.42B − 4d'], ['Weight', 'd²/162.2 kg per metre, from 7850 kg/m³'], ['Cutting plan', 'Longest pieces first, then the best fill of what is left. It is close to the least waste but not proved to be the least.']],
      send: [{ to: 'boq', label: 'Add steel to the estimate', add: { rows: [{ d: 'Reinforcement steel, cut, bent and placed', u: 'kg', n: Math.round(r.kg), l: '', b: '', h: '', r: '' }] } }],
    };
  },
  draw({ r }, v, w) { // one bar of each cutting pattern
    let y = 22, o = ''; const x = 66, W = w - x - 76, P = r.groups.flatMap(g => g.pats.map(p => ({ g, p }))).sort((a, b) => b.p.times - a.p.times).slice(0, 9);
    o += text(8, y, `Most used cuts from a ${v.stock} m bar`, 'start', 'strong'); y += 16;
    P.forEach(({ g, p }) => { let q = x; p.cut.forEach(([l, k]) => { for (let i = 0; i < k; i++) { const t = l / v.stock * W; o += rect(q, y, t - 1.5, 20, 'piece'); if (t > 44) o += text(q + t / 2, y + 15, fmt(l, 2), 'middle', 'onp'); q += t; } }); o += rect(q, y, x + W - q, 20, 'off') + text(8, y + 15, g.dia + ' mm', 'start') + text(w - 8, y + 15, `× ${fmt(p.times, 0)}`, 'end'); y += 28; });
    return svg(w, y + 6, o, 'Cutting patterns for full-length bars');
  }
},
{
  id: 'boq', group: 'Quantities', name: 'Estimate and BOQ', one: 'Measure, price and total a bill of quantities with contingency and VAT.', wide: true,
  fields: [num('cont', 'Contingency', '%', 4, 0, 50), num('vat', 'VAT', '%', 13, 0, 50)],
  tables: [{ k: 'rows', l: 'Items', max: 300, cols: [col('d', 'Description', 'txt', { grow: 1 }), col('u', 'Unit', 'sel', { opts: ['m³', 'm²', 'm', 'kg', 'nos', 'job'].map(x => [x, x]) }), col('n', 'Number', 'num', { neg: 1 }), col('l', 'Length', 'num', { opt: 1 }), col('b', 'Width', 'num', { opt: 1 }), col('h', 'Height', 'num', { opt: 1 }), col('r', 'Rate (Rs)', 'num', { opt: 1, min: 0 })],
    rows: [{ d: 'Earthwork in foundation trench', u: 'm³', n: 1, l: 24, b: .9, h: 1, r: 650 }, { d: 'Stone soling under foundation', u: 'm³', n: 1, l: 24, b: .9, h: .15, r: 4200 }, { d: 'PCC 1:3:6 in foundation', u: 'm³', n: 1, l: 24, b: .9, h: .075, r: 11500 }, { d: 'Brick masonry 1:6 in walls', u: 'm³', n: 1, l: 24, b: .23, h: 3, r: 15500 }, { d: 'Less: door and window openings', u: 'm³', n: -4, l: 1.2, b: .23, h: 1.5, r: 15500 }, { d: 'RCC M20 in slab', u: 'm³', n: 1, l: 6.5, b: 6, h: .125, r: 15000 }, { d: 'Reinforcement steel', u: 'kg', n: 390, l: '', b: '', h: '', r: 125 }, { d: 'Formwork for slab', u: 'm²', n: 1, l: 6.5, b: 6, h: '', r: 800 }, { d: 'Cement plaster 12.5 mm, 1:4', u: 'm²', n: 2, l: 24, b: '', h: 3, r: 420 }], add: { d: '', u: 'm³', n: 1, l: '', b: '', h: '', r: '' }, addL: 'Add item' }],
  presets: { 'One-room building': {}, 'Blank bill': { rows: [{ d: '', u: 'm³', n: 1, l: '', b: '', h: '', r: '' }] } }, sample: 'The rates here are samples. Type your own district rates before you use any total.',
  run(v) {
    const R = v.rows.map(r => { const q = [r.l, r.b, r.h].reduce((s, x) => x === '' || x == null || Number.isNaN(x) ? s : s * x, r.n), rate = r.r === '' || Number.isNaN(r.r) ? null : r.r; return { ...r, q, amt: q * (rate || 0), rate }; });
    const sub = R.reduce((s, r) => s + r.amt, 0), c = sub * v.cont / 100, t = (sub + c) * v.vat / 100, total = sub + c + t, none = R.filter(r => r.rate == null).length;
    return {
      R, sub, ok: none ? false : null, say: none ? `${none} item${none > 1 ? 's have' : ' has'} no rate yet, so the total is too low.` : `Total with contingency and VAT: ${npr(total)}.`,
      key: [['Works', npr(sub), `${R.length} items`], ['Contingency', npr(c), `${v.cont}%`], ['VAT', npr(t), `${v.vat}%`], ['Total', npr(total), 'all in']],
      tables: [{ h: 'Abstract of cost', head: ['No.', 'Description', 'Quantity', 'Unit', 'Rate (Rs)', 'Amount (Rs)'], rows: R.map((r, i) => [i + 1, r.d || '–', fmt(r.q, 3), r.u, r.rate == null ? 'needed' : fmt(r.rate, 2), npr(r.amt).replace('Rs ', '')]) }],
      work: [['Quantity', 'Number × length × width × height. Leave a size empty if the item does not need it'], ['Openings', 'Use a negative number to take away doors, windows and overlaps']], send: []
    };
  },
  draw({ R, sub }, v, w) {
    const T = R.filter(r => r.amt > 0).sort((a, b) => b.amt - a.amt).slice(0, 8), top = T[0]?.amt || 1; let y = 24, o = text(8, y, 'Where the money goes', 'start', 'strong'); y += 10;
    T.forEach(r => { const n = Math.floor(w / 9); o += text(8, y + 18, r.d.length > n ? r.d.slice(0, n - 1) + '…' : r.d || 'No name', 'start') + rect(8, y + 25, (w - 86) * r.amt / top, 13, 'piece') + text(16 + (w - 86) * r.amt / top, y + 37, fmt(100 * r.amt / sub, 0) + '%', 'start', 'strong'); y += 44; });
    return svg(w, y + 8, o, 'Largest items in the estimate');
  }
},
{
  id: 'traverse', group: 'Survey and site', name: 'Traverse adjustment', one: 'Closing error, corrected coordinates, plot and area in ropani and bigha.', wide: true,
  fields: [pick('method', 'Adjust by', 'bowditch', [['bowditch', 'Bowditch rule'], ['transit', 'Transit rule']]), num('E0', 'Easting of first station', 'm', 1000, -1e7, 1e7), num('N0', 'Northing of first station', 'm', 1000, -1e8, 1e8), num('want', 'Precision needed, 1 in', '', 2000, 100, 1e6)],
  tables: [{ k: 'legs', l: 'Lines, in order around the loop', max: 100, min: 3, cols: [col('from', 'Station', 'txt'), col('len', 'Length to next (m)', 'num', { min: .001 }), col('brg', 'Whole circle bearing (D-M-S)', 'txt')], rows: [{from: 'A',len: 86.44,brg: '62-17-00'},{from: 'B',len: 74.19,brg: '141-46-55'},{from: 'C',len: 92.1,brg: '241-44-35'},{from: 'D',len: 74.25,brg: '326-12-00'}], add: { from: '', len: '', brg: '' }, addL: 'Add line' }],
  presets: { 'Four-sided plot': {}, 'Five stations': { legs: [{from: 'A',len: 60.47,brg: '44-32-05'},{from: 'B',len: 55.97,brg: '109-18-10'},{from: 'C',len: 62.74,brg: '190-00-20'},{from: 'D',len: 64.25,brg: '272-08-10'},{from: 'E',len: 40.2,brg: '329-59-40'}] } },
  run(v) {
    const r = E.traverse(v.legs, v), ok = r.prec >= v.want, [ro, a, p, d] = E.ropani(r.area), [bi, ka, dh] = E.bigha(r.area);
    return {
      r, ok, say: ok ? `Closes to 1 in ${fmt(r.prec, 0)}, better than the 1 in ${fmt(v.want, 0)} needed.` : `Closes to only 1 in ${fmt(r.prec, 0)}. Check the readings before you adjust: 1 in ${fmt(v.want, 0)} is needed.`,
      key: [['Closing error', fmt(r.err, 3), `m, towards ${E.dms(r.dir)}`], ['Precision', r.prec === Infinity ? 'exact' : '1 in ' + fmt(r.prec, 0), `over ${fmt(r.P, 2)} m`], ['Area', fmt(r.area, 1), 'm²'], ['Hill units', `${ro}-${a}-${p}-${d}`, 'ropani-aana-paisa-dam'], ['Terai units', `${bi}-${ka}-${dh}`, 'bigha-kattha-dhur']],
      tables: [{ h: 'Corrected coordinates', head: ['Station', 'Easting (m)', 'Northing (m)'], rows: r.rows.map((q, i) => [q.from || i + 1, fmt(q.E, 3), fmt(q.N, 3)]) }, { h: 'Latitudes and departures', head: ['Line', 'Latitude (m)', 'Departure (m)', 'Lat. correction', 'Dep. correction'], rows: r.rows.map((q, i) => [`${q.from || i + 1}–${r.rows[(i + 1) % r.rows.length].from || (i + 1) % r.rows.length + 1}`, fmt(q.lat, 3), fmt(q.dep, 3), fmt(q.cN, 4), fmt(q.cE, 4)]) }],
      work: [['Latitude and departure', 'L cos θ and L sin θ from the whole circle bearing'], ['Closing error', `√(ΣLat² + ΣDep²) = √(${fmt(r.eN, 3)}² + ${fmt(r.eE, 3)}²)`], ['Correction', v.method === 'bowditch' ? 'error × length of line ÷ perimeter' : 'error × size of the latitude (or departure) ÷ sum of all of them'], ['Area', 'from the corrected coordinates']], send: []
    };
  },
  draw({ r }, v, w) {
    const xs = r.pts.map(p => p[0]), ys = r.pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0 || 1, H = Math.max(...ys) - y0 || 1, m = 46, h = Math.min(420, Math.max(260, w * H / W)), s = Math.min((w - 2 * m) / W, (h - 2 * m) / H), X = x => (w - W * s) / 2 + (x - x0) * s, Y = y => h - (h - H * s) / 2 - (y - y0) * s, P = r.pts.map(p => [X(p[0]), Y(p[1])]), cx = P.reduce((q, p) => q + p[0], 0) / P.length, cy = P.reduce((q, p) => q + p[1], 0) / P.length;
    let o = poly(P, 'land', 1); P.forEach((p, i) => { const q = P[(i + 1) % P.length], k = Math.hypot(p[0] - cx, p[1] - cy) || 1; o += dot(...p, 5, 'mark') + text(p[0] + (p[0] - cx) / k * 20, p[1] + (p[1] - cy) / k * 20 + 5, r.rows[i].from || i + 1, 'middle', 'strong') + text((p[0] + q[0]) / 2 + (cx - (p[0] + q[0]) / 2) * .16, (p[1] + q[1]) / 2 + (cy - (p[1] + q[1]) / 2) * .16 + 4, fmt(r.rows[i].len, 2)); });
    o += line(28, 58, 28, 24, 'force') + poly([[23, 26], [33, 26], [28, 12]], 'forcehead', 1) + text(28, 76, 'N', 'middle', 'strong') + text(cx, cy + 5, `${fmt(r.area, 1)} m²`, 'middle', 'strong');
    return svg(w, h, o, 'Plot of the adjusted traverse');
  }
},
{
  id: 'level', group: 'Survey and site', name: 'Level book', one: 'Reduced levels by height of instrument, with the arithmetic check and a ground profile.', wide: true,
  fields: [num('start', 'Bench mark level', 'm', 1335, -500, 9000), { k: 'close', l: 'Known closing level', u: 'm, if any', v: '', opt: 1 }],
  tables: [{ k: 'rows', l: 'Readings', max: 300, min: 2, cols: [col('st', 'Point', 'txt'), col('ch', 'Chainage (m)', 'num', { opt: 1 }), col('bs', 'Back sight', 'num', { opt: 1 }), col('is', 'Intermediate', 'num', { opt: 1 }), col('fs', 'Fore sight', 'num', { opt: 1 })], rows: [{ st: 'BM 1', ch: 0, bs: 1.425, is: '', fs: '' }, { st: 'P1', ch: 20, bs: '', is: 1.86, fs: '' }, { st: 'P2', ch: 40, bs: '', is: 2.315, fs: '' }, { st: 'CP 1', ch: 60, bs: .985, is: '', fs: 2.74 }, { st: 'P3', ch: 80, bs: '', is: 1.62, fs: '' }, { st: 'P4', ch: 100, bs: '', is: 1.105, fs: '' }, { st: 'TBM', ch: 120, bs: '', is: '', fs: .56 }], add: { st: '', ch: '', bs: '', is: '', fs: '' }, addL: 'Add reading', addAt: 1 }],
  presets: { '120 m road line': {} },
  run(v) {
    const r = E.level(v.rows, v.start, v.close), miss = r.mis != null, ok = r.okMath && (!miss || Math.abs(r.mis) <= r.allow);
    return {
      r, ok, say: !miss ? `The arithmetic checks. The last point is at ${fmt(r.last, 3)} m.` : ok ? `Closes within ${fmt(Math.abs(r.mis) * 1000, 0)} mm; ${fmt(r.allow * 1000, 1)} mm is allowed.` : `Misses the known level by ${fmt(r.mis * 1000, 0)} mm; only ${fmt(r.allow * 1000, 1)} mm is allowed.`,
      key: [['Last level', fmt(r.last, 3), 'm'], ['Rise or fall', (r.d > 0 ? '+' : '') + fmt(r.d, 3), 'm from start'], ['Highest', fmt(Math.max(...r.rows.map(q => q.rl)), 3), 'm'], ['Lowest', fmt(Math.min(...r.rows.map(q => q.rl)), 3), 'm']],
      checks: [[r.okMath, 'ΣBS − ΣFS = last − first', `${fmt(r.sB, 3)} − ${fmt(r.sF, 3)} = ${fmt(r.d, 3)}`]].concat(miss ? [[ok, 'Closing error, 12√K mm', `${fmt(r.mis * 1000, 1)} mm over ${fmt(r.km, 3)} km`]] : []),
      tables: [{ h: 'Reduced levels', head: ['Point', 'Chainage (m)', 'Height of instrument', 'Reduced level (m)'], rows: r.rows.map(q => [q.st || '–', q.ch == null ? '–' : fmt(q.ch), q.hi == null ? '–' : fmt(q.hi, 3), fmt(q.rl, 3)]) }],
      work: [['Height of instrument', 'level of the point + back sight'], ['Reduced level', 'height of instrument − intermediate or fore sight'], ['Change point', 'write the fore sight and the new back sight in the same row']], send: []
    };
  },
  draw({ r }, v, w) {
    const P = r.rows.filter(q => q.ch != null); if (P.length < 2) return svg(w, 60, text(12, 34, 'Add chainages to see the ground profile.', 'start'), 'No profile yet');
    const m = 62, h = 270, a = P.map(q => q.ch), b = P.map(q => q.rl), x0 = Math.min(...a), x1 = Math.max(...a), lo = Math.min(...b), hi = Math.max(...b), pad = (hi - lo || 1) * .2, X = x => m + (x - x0) / (x1 - x0 || 1) * (w - m - 26), Y = y => 40 + (hi + pad - y) / (hi - lo + 2 * pad || 1) * (h - 90);
    let o = ''; niceTicks(lo - pad, hi + pad, 4).forEach(t => { o += line(m, Y(t), w - 26, Y(t), 'grid') + text(m - 8, Y(t) + 5, fmt(t, 2), 'end'); });
    o += poly([...P.map(q => [X(q.ch), Y(q.rl)]), [X(x1), h - 40], [X(x0), h - 40]], 'ground', 1); let last = -99, lastX = -99; P.forEach(q => { const x = X(q.ch); o += dot(x, Y(q.rl), 4, 'mark'); if (x - last > 48) { o += text(x, Y(q.rl) - 11, q.st); last = x; } if (x - lastX > 40) { o += text(x, h - 20, fmt(q.ch, 0)); lastX = x; } });
    return svg(w, h + 8, o + text(m, 20, 'Ground profile, heights stretched', 'start', 'strong') + text(w / 2, h - 2, 'Chainage (m)'), 'Ground profile');
  }
},
{
  id: 'schedule', group: 'Survey and site', name: 'Work schedule', one: 'Critical path, floats and a dated bar chart from a list of activities.', wide: true,
  fields: [{ k: 'start', l: 'Start date', v: today(), date: 1 }, pick('off', 'Weekly holiday', 6, [[6, 'Saturday'], [0, 'Sunday'], [-1, 'None']])],
  tables: [{ k: 'acts', l: 'Activities', max: 150, cols: [col('id', 'Code', 'txt'), col('n', 'Activity', 'txt', { grow: 1 }), col('dur', 'Working days', 'num', { min: 0, step: 1 }), col('after', 'Comes after', 'txt')],
    rows: [['A', 'Site clearing and layout', 3, ''], ['B', 'Excavation', 6, 'A'], ['C', 'Bar cutting and bending', 8, 'A'], ['D', 'PCC and footing', 7, 'B, C'], ['E', 'Column to plinth', 5, 'D'], ['F', 'Plinth beam and backfill', 8, 'E'], ['G', 'Ground floor columns', 6, 'F'], ['H', 'Slab formwork and steel', 12, 'G'], ['I', 'Slab casting and curing', 15, 'H'], ['J', 'Brickwork', 14, 'I'], ['K', 'Doors and windows, made off site', 20, 'F'], ['L', 'Plaster and finishes', 18, 'J, K']].map(([id, n, dur, after]) => ({ id, n, dur, after })), add: { id: '', n: '', dur: 1, after: '' }, addL: 'Add activity' }],
  presets: { 'One-storey house': {}, 'Culvert': { acts: [['A', 'Set out and divert stream', 4, ''], ['B', 'Excavate foundation', 5, 'A'], ['C', 'Order and bend steel', 7, 'A'], ['D', 'Base slab', 6, 'B, C'], ['E', 'Walls', 10, 'D'], ['F', 'Top slab', 9, 'E'], ['G', 'Cure', 14, 'F'], ['H', 'Wing walls', 8, 'D'], ['I', 'Backfill and road', 6, 'G, H']].map(([id, n, dur, after]) => ({ id, n, dur, after })) } },
  run(v) {
    if (!/^\d{4}-\d\d-\d\d$/.test(v.start)) throw Error('Choose a start date.'); const r = E.cpm(v.acts), D = n => E.workDate(v.start, n, +v.off), end = D(Math.max(0, r.T - 1));
    return {
      r, D, ok: null, say: `${fmt(r.T, 0)} working days. Work ends on ${day(end)}.`,
      key: [['Working days', fmt(r.T, 0), `from ${day(D(0))}`], ['Finish', day(end), v.off == 6 ? 'Saturdays off' : v.off == 0 ? 'Sundays off' : 'no weekly holiday'], ['Critical path', r.path.join(' → '), 'a delay here delays the end']],
      tables: [{ h: 'Dates and floats', head: ['Code', 'Activity', 'Starts', 'Ends', 'Total float', 'Free float'], rows: r.acts.map(a => [a.id, a.n || '–', day(D(a.es)), a.dur ? day(D(a.ef - 1)) : day(D(a.es)), a.crit ? 'critical' : fmt(a.tf, 0) + ' days', fmt(a.ff, 0) + ' days']) }],
      work: [['Links', 'Each activity starts when every one it comes after is finished. Separate codes with commas'], ['Total float', 'days it can slip without moving the end date'], ['Free float', 'days it can slip without moving the next activity'], ['Holidays', 'Only the weekly holiday is left out. Add days for festivals and rain.']], send: []
    };
  },
  draw({ r, D }, v, w) {
    const lab = w > 620 ? 230 : 40, h = 30, top = 34, X = d => lab + d / (r.T || 1) * (w - lab - 14); let o = '';
    niceTicks(0, r.T, w > 620 ? 7 : 3).forEach(t => { if (t < r.T) o += line(X(t), top - 6, X(t), top + r.acts.length * h, 'grid') + text(X(t) + 3, 20, D(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), 'start'); });
    const pos = {}; r.acts.forEach((a, i) => { pos[a.id] = top + i * h + 15; });
    r.acts.forEach(a => a.pre.forEach(p => { const q = r.acts.find(z => z.id === p), x = X(q.ef), y1 = pos[p], y2 = pos[a.id]; o += path(`M${x} ${y1}V${y2 > y1 ? y2 - 10 : y2 + 10}`, a.crit && q.crit && a.es === q.ef ? 'linkc' : 'link'); }));
    r.acts.forEach((a, i) => { const y = top + i * h, n = `${a.id}  ${a.n}`; o += text(6, y + 20, lab > 100 ? (n.length > 30 ? n.slice(0, 29) + '…' : n) : a.id, 'start', a.crit ? 'strong' : '') + (a.tf > 0 ? rect(X(a.ef), y + 11, X(a.lf) - X(a.ef), 8, 'float') : '') + `<rect x="${X(a.es)}" y="${y + 5}" width="${Math.max(3, X(a.ef) - X(a.es))}" height="20" rx="3" class="${a.crit ? 'crit' : 'piece'}"/>`; });
    const y = top + r.acts.length * h + 22; o += rect(lab, y - 11, 14, 12, 'crit') + text(lab + 20, y, 'Critical', 'start') + rect(lab + 86, y - 11, 14, 12, 'piece') + text(lab + 106, y, 'Has float', 'start') + rect(lab + 180, y - 7, 14, 6, 'float') + text(lab + 200, y, 'Float', 'start');
    return svg(w, y + 12, o, 'Bar chart of the schedule');
  }
},
{
  id: 'soil', group: 'Survey and site', name: 'Soil classification', one: 'Sieve curve, plasticity chart and the IS 1498 group symbol.',
  fields: [num('pan', 'Mass in the pan', 'g', 62, 0, 1e6), num('LL', 'Liquid limit', '%', 32, 0, 200), num('PL', 'Plastic limit', '%', 21, 0, 200)],
  tables: [{ k: 'rows', l: 'Sieves', max: 20, min: 2, cols: [col('size', 'Sieve (mm)', 'num', { min: .001 }), col('w', 'Kept on it (g)', 'num', { min: 0 })], rows: [[10, 0], [4.75, 58], [2, 96], [1, 88], [.6, 70], [.425, 52], [.3, 34], [.15, 26], [.075, 14]].map(([size, w]) => ({ size, w })), add: { size: '', w: '' }, addL: 'Add sieve' }],
  presets: { 'Sand with some clay': {}, 'Clean river sand': { pan: 6, LL: 0, PL: 0, rows: [[10, 0], [4.75, 24], [2, 110], [1, 130], [.6, 95], [.425, 60], [.3, 45], [.15, 22], [.075, 8]].map(([size, w]) => ({ size, w })) }, 'High-plasticity clay': { pan: 430, LL: 58, PL: 27, rows: [[4.75, 0], [2, 4], [.425, 16], [.075, 50]].map(([size, w]) => ({ size, w })) } },
  run(v) {
    if (v.PL > v.LL) throw Error('The plastic limit cannot be more than the liquid limit.'); const r = E.soil(v.rows, v.pan, v.LL, v.PL);
    return {
      r, ok: null, say: `${r.sym}: ${r.name}.`, key: [['Group', r.sym, 'IS 1498'], ['Gravel, sand, fines', `${fmt(r.G, 0)} / ${fmt(r.S, 0)} / ${fmt(r.fines, 0)}`, '%'], ['Uniformity Cu', fmt(r.Cu, 1), r.Cu ? '' : 'D10 is finer than the last sieve'], ['Curvature Cc', fmt(r.Cc, 2), ''], ['Plasticity index', fmt(r.PI, 0), `A-line is at ${fmt(Math.max(0, r.A), 1)}`]],
      tables: [{ h: 'Sieve analysis', head: ['Sieve (mm)', 'Kept (g)', 'Kept (%)', 'Finer (%)'], rows: r.rows.map(q => [fmt(q.size, 3), fmt(q.w, 1), fmt(q.ret, 1), fmt(q.pass, 1)]) }],
      work: [['Fine or coarse', r.fines > 50 ? 'more than half passes 75 microns, so it is a fine soil' : 'half or less passes 75 microns, so it is a coarse soil'], ['A-line', `PI = 0.73 (LL − 20) = ${fmt(r.A, 1)}`], ['Sizes', `D10 ${fmt(r.d10, 3)}, D30 ${fmt(r.d30, 3)}, D60 ${fmt(r.d60, 3)} mm`], ['Organic soil', 'is not detected here. Judge it by colour, smell and the oven-dry liquid limit.']], send: []
    };
  },
  draw({ r }, v, w) {
    const m = 48, gw = w - m - 16, h = 230, lo = Math.log10(.01), hi = Math.log10(100), X = s => m + (hi - Math.log10(s)) / (hi - lo) * gw, Y = p => 30 + (100 - p) / 100 * h; let o = '';
    [100, 10, 1, .1, .01].forEach((d, i) => { o += line(X(d), 30, X(d), 30 + h, 'grid') + text(X(d), 48 + h, d); }); [0, 25, 50, 75, 100].forEach(p => { o += line(m, Y(p), m + gw, Y(p), 'grid') + text(m - 8, Y(p) + 5, p, 'end'); });
    [[4.75, 'Gravel', 40], [.075, 'Sand', 0]].forEach(([d]) => { o += line(X(d), 30, X(d), 30 + h, 'dim'); }); o += text(X(20), 24, 'gravel') + text(X(.6), 24, 'sand') + text(X(.027), 24, 'fines');
    o += poly(r.rows.map(q => [X(q.size), Y(q.pass)]), 'curve'); r.rows.forEach(q => { o += dot(X(q.size), Y(q.pass), 4, 'mark'); });
    o += text(m + gw / 2, 70 + h, 'Grain size (mm), finer than (%)'); const t = 112 + h, H = 190, A = q => m + q / 100 * gw, B = q => t + H - q / 60 * H;
    [0, 20, 40, 60].forEach(q => { o += line(m, B(q), m + gw, B(q), 'grid') + text(m - 8, B(q) + 5, q, 'end'); }); [0, 20, 35, 50, 80, 100].forEach(q => { o += text(A(q), t + H + 18, q); });
    o += line(A(35), t, A(35), t + H, 'grid') + line(A(50), t, A(50), t + H, 'grid') + line(A(20), B(0), A(100), B(58.4), 'force') + text(A(78), B(48) - 4, 'A-line', 'end', 'strong'); [['CL', 29, 13], ['CI', 42, 24], ['CH', 62, 42], ['MH', 72, 14], ['MI', 43, 7]].forEach(([s, a, b]) => { o += text(A(a), B(b), s); });
    if (v.LL <= 100 && r.PI <= 60) o += dot(A(v.LL), B(r.PI), 7, 'mark'); o += text(m, t - 10, 'Plasticity chart: this soil is the dot', 'start', 'strong') + text(m + gw / 2, t + H + 38, 'Liquid limit (%)');
    return svg(w, t + H + 46, o, 'Grading curve and plasticity chart');
  }
}];
