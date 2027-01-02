/* Pages, saved projects and the shared tool screen. */
{
const KEY = 'khaka-1', main = $('#main'), TOOL = Object.fromEntries(TOOLS.map(t => [t.id, t])), clone = x => JSON.parse(JSON.stringify(x));
const defaults = t => { const v = {}; t.fields.forEach(f => { v[f.k] = f.v; }); (t.tables || []).forEach(q => { v[q.k] = clone(q.rows); }); return v; };
const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ----- Saved state. Everything read from storage or a backup file goes through tidy(). ----- */
function tidyTool(t, raw) {
  const v = defaults(t); if (!raw || typeof raw !== 'object') return v;
  const cell = x => typeof x === 'number' && isFinite(x) ? x : String(x ?? '').slice(0, 200);
  t.fields.forEach(f => { if (!(f.k in raw)) return; const x = cell(raw[f.k]); v[f.k] = f.opts ? (f.opts.find(o => String(o[0]) === String(x)) || [f.v])[0] : x; });
  (t.tables || []).forEach(q => { if (!Array.isArray(raw[q.k])) return; const rows = raw[q.k].filter(r => r && typeof r === 'object').slice(0, q.max).map(r => Object.fromEntries(q.cols.map(c => { const x = cell(c.k in r ? r[c.k] : q.add[c.k]); return [c.k, c.type === 'sel' ? (c.opts.find(o => String(o[0]) === String(x)) || c.opts[0])[0] : x]; }))); if (rows.length >= (q.min ?? 1)) v[q.k] = rows; });
  return v;
}
function tidyProject(p) {
  const o = { name: String(p?.name || 'My project').slice(0, 80), place: String(p?.place || '').slice(0, 120), notes: String(p?.notes || '').slice(0, 5000), at: Number(p?.at) || Date.now(), tools: {}, checks: {}, rep: { by: String(p?.rep?.by || '').slice(0, 80), chk: String(p?.rep?.chk || '').slice(0, 80), on: {} } };
  TOOLS.forEach(t => { const x = p?.rep?.on?.[t.id]; if (typeof x === 'boolean') o.rep.on[t.id] = x; });
  TOOLS.forEach(t => { if (p?.tools && Object.hasOwn(p.tools, t.id)) o.tools[t.id] = tidyTool(t, p.tools[t.id]); });
  SITE.forEach((g, i) => g.items.forEach((_, j) => { const k = `${i}.${j}`; if (p?.checks?.[k]) o.checks[k] = String(p.checks[k]).slice(0, 10); })); return o;
}
function tidy(raw) {
  const s = { cur: '', projects: {}, best: {} };
  Object.entries(raw?.projects || {}).slice(0, 100).forEach(([k, p]) => { if (/^p[a-z0-9]{1,30}$/.test(k)) s.projects[k] = tidyProject(p); });
  if (!Object.keys(s.projects).length) s.projects.p1 = tidyProject({ name: 'My first project' });
  s.cur = Object.hasOwn(s.projects, raw?.cur) ? raw.cur : Object.keys(s.projects)[0];
  Object.entries(raw?.best || {}).forEach(([k, x]) => { if (+x >= 0 && +x <= 100) s.best[String(k).slice(0, 30)] = +x; }); return s;
}
let S, saved = true, saveT;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const write = () => { clearTimeout(saveT); saveT = 0; try { localStorage.setItem(KEY, JSON.stringify(S)); saved = true; } catch { saved = false; } };
const save = () => { P().at = Date.now(); clearTimeout(saveT); saveT = setTimeout(write, 250); };
addEventListener('pagehide', () => { if (saveT) write(); });
const P = () => S.projects[S.cur];
const vals = t => P().tools[t.id] ||= defaults(t);
const changed = t => { // has the person put in their own numbers? A new day's start date does not count
  const v = P().tools[t.id]; if (!v) return false; const a = clone(v), b = defaults(t); t.fields.filter(f => f.date).forEach(f => { delete a[f.k]; delete b[f.k]; }); return JSON.stringify(a) !== JSON.stringify(b);
};

/* ----- Turning typed text into checked numbers ----- */
function parse(t, raw) {
  const v = {}, bad = (id, m) => { const e = Error(m); e.id = id; throw e; };
  const n = (x, c, id, name) => { if (String(x).trim() === '') { if (c.opt) return ''; bad(id, `${name}: type a number.`); } const y = Number(String(x).replace(/,/g, '')); if (!isFinite(y)) bad(id, `${name}: type a number.`); if (c.min != null && y < c.min) bad(id, `${name}: use ${c.min} or more.`); if (c.max != null && y > c.max) bad(id, `${name}: use ${fmt(c.max, 3)} or less.`); if (c.step === 1 && y % 1) bad(id, `${name}: use a whole number.`); return y; };
  t.fields.forEach(f => { v[f.k] = f.opts || f.date || f.txt || !shows(f, raw) ? raw[f.k] : n(raw[f.k], f, `f-${f.k}`, f.l); });
  (t.tables || []).forEach(q => { v[q.k] = raw[q.k].map((r, i) => Object.fromEntries(q.cols.map(c => [c.k, c.type === 'txt' || c.type === 'sel' ? r[c.k] : c.off?.(r) ? '' : n(r[c.k], c, `t-${q.k}-${i}-${c.k}`, `${q.l}, row ${i + 1}, ${c.l.toLowerCase()}`)]))); });
  return v;
}

/* ----- Tool screen ----- */
const shows = (f, v) => !f.hide && (!f.when || f.when(v)); let map = null; // map: the live screen of a tool that has one
const undo = {}; let view = null, last = null, sizeW = 0;
const optsHtml = (opts, x) => opts.map(o => `<option value="${esc(o[0])}"${String(o[0]) === String(x) ? ' selected' : ''}>${esc(o[1])}</option>`).join('');
function fieldHtml(f, x) {
  const id = `f-${f.k}`; return `<label for="${id}"><span>${esc(f.l)}</span>${f.opts ? `<select id="${id}" data-f="${f.k}">${optsHtml(f.opts, x)}</select>` : `<span class="unit"><input id="${id}" data-f="${f.k}" ${f.date ? 'type="date"' : f.txt ? 'maxlength="40"' : 'inputmode="decimal" autocomplete="off"'}${f.list ? ` list="${id}-l"` : ''} value="${esc(x)}">${f.u ? `<i>${esc(f.u)}</i>` : ''}${f.list ? `<datalist id="${id}-l">${f.list.map(x => `<option value="${x}">`).join('')}</datalist>` : ''}</span>`}</label>`;
}
function tableHtml(t, q) {
  const rows = vals(t)[q.k];
  return `<div class="tb" data-tb="${q.k}"><h2>${esc(q.l)}</h2><table class="edit${q.cols.length > 3 ? ' many' : ''}"><thead><tr>${q.cols.map(c => `<th class="${c.grow ? 'grow' : ''}">${esc(c.l)}</th>`).join('')}<th><span class="sr">Row actions</span></th></tr></thead><tbody>${rows.map((r, i) => `<tr>${q.cols.map(c => {
    const id = `t-${q.k}-${i}-${c.k}`, at = `id="${id}" data-t="${q.k}" data-i="${i}" data-c="${c.k}" aria-label="${esc(c.l)}, row ${i + 1}"`, off = c.off?.(r);
    return `<td data-l="${esc(c.l)}"${off ? ' class="off"' : ''}>${c.type === 'sel' ? `<select ${at} style="--ch:${Math.min(17, Math.max(...c.opts.map(o => String(o[1]).length)))}ch">${optsHtml(c.opts, r[c.k])}</select>` : `<input ${at} ${c.type === 'txt' ? '' : 'inputmode="decimal"'} autocomplete="off" value="${off ? '' : esc(r[c.k])}"${off ? ' disabled' : ''}>`}</td>`; }).join('')}<td class="acts"><button type="button" data-ins="${q.k}" data-i="${i}" aria-label="Copy row ${i + 1} below" title="Copy this row below"><svg viewBox="0 0 20 20"><path d="M7 7h9v9H7zM4 13V4h9"/></svg></button><button type="button" data-del="${q.k}" data-i="${i}" aria-label="Remove row ${i + 1}" title="Remove this row"${rows.length <= (q.min ?? 1) ? ' disabled' : ''}><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5L5 15"/></svg></button></td></tr>`).join('')}</tbody></table><button type="button" class="btn" data-add="${q.k}"${rows.length >= q.max ? ' disabled' : ''}>${esc(q.addL)}</button></div>`;
}
const shapesFig = () => { // bar shapes with their letters
  const b = (x, n, d, labs) => `<g transform="translate(${x} 0)">${path(d, 'shape')}${labs.map(l => text(...l, 'middle', 'strong')).join('')}${text(45, 84, n)}</g>`;
  return `<div class="scroll">${svg(640, 94, b(0, 'Straight', 'M8 40H82', [[45, 32, 'A']]) + b(108, 'L bar', 'M10 14V54H82', [[45, 48, 'A'], [22, 30, 'B']]) + b(216, 'U bar', 'M10 16V54H80V16', [[45, 48, 'A'], [21, 32, 'B'], [69, 32, 'C']]) + b(324, 'Cranked', 'M4 24H28L46 54H86', [[70, 47, 'A'], [48, 38, 'B']]) + b(432, 'Stirrup', 'M22 22L30 30M22 10H72V60H22V10L32 20', [[47, 54, 'A'], [63, 38, 'B']]) + b(540, 'Circular tie', 'M45 10A25 25 0 1 1 44 10L50 22', [[45, 42, 'A']]), 'Bar shapes and the sizes to enter')}</div>`;
};
function showTool(t) {
  view = t; last = null; const tr = t.tr || (s => s);
  main.innerHTML = `<style>${PAPER('.tool')}</style><nav class="scroll row" aria-label="All tools">${TOOLS.map(q => `<a href="#${q.id}"${q === t ? ' aria-current="page"' : ''}${q.star ? ' class="star"' : ''}>${esc(q.name)}</a>`).join('')}</nav>
  <article class="tool${t.wide ? ' wide' : ''}"><header><div><h1>${esc(tr(t.name))}</h1><p>${esc(tr(t.one))}</p></div>
  <div class="bar"><label class="sr" for="preset">Load an example</label><select id="preset"><option value="">Load an example…</option>${Object.keys(t.presets).map(k => `<option>${esc(k)}</option>`).join('')}</select><button class="btn" id="undo" type="button">${esc(tr("Undo"))}</button><button class="btn" id="redo" type="button">${esc(tr("Redo"))}</button><button class="btn" id="copy" type="button">${esc(tr("Copy results"))}</button><button class="btn" id="csv" type="button">${esc(tr("Save CSV"))}</button>${framed ? '' : `<button class="btn" id="print" type="button">${esc(tr('Print'))}</button>`}</div></header>
  ${t.mount ? '<section id="map" aria-label="Map"></section>' : ''}<form class="in" id="inputs" autocomplete="off"></form><section class="out" aria-label="Results"><div id="say" role="status"></div><div id="fig"></div><div id="res"></div></section></article>`;
  map = t.mount ? t.mount($('#map'), { key: S.cur, live: () => view === t, v: () => vals(t), edit: (f, key = '', quiet) => { remember(key); f(vals(t)); save(); if (!quiet) drawInputs(); compute(quiet); }, again: () => showTool(t), reset: f => { f(vals(t)); delete undo[S.cur + t.id]; save(); drawInputs(); compute(); } }) : null;
  drawInputs(); $('#csv').hidden = framed; if (framed) saver.then(s => { const b = $('#csv'); if (b) b.hidden = !s; }); compute(); const c = $('.row [aria-current]'); if (c) c.parentNode.scrollLeft = c.offsetLeft - 60;
}
function drawInputs() {
  const t = view, v = vals(t), F = `<div class="fields">${t.fields.filter(f => shows(f, v)).map(f => fieldHtml(f, v[f.k])).join('')}</div>`, T = (t.tables || []).filter(q => !q.hide).map(q => tableHtml(t, q)).join('');
  $('#inputs').innerHTML = (t.sample ? `<p class="note">${esc(t.sample)}</p>` : '') + (t.wide ? T + (t.id === 'bbs' ? shapesFig() : '') + F : F + T); hist();
}
const H = () => undo[S.cur + view.id] ||= { back: [], fwd: [], key: '', at: 0 };
function hist() { const h = H(); $('#undo').disabled = !h.back.length; $('#redo').disabled = !h.fwd.length; }
function remember(key) { const h = H(), now = Date.now(); if (key && key === h.key && now - h.at < 1500) { h.at = now; return; } h.back.push(JSON.stringify(vals(view))); if (h.back.length > 60) h.back.shift(); h.fwd = []; h.key = key; h.at = now; hist(); }
function step(a, b) { const h = H(); if (!h[a].length) return; h[b].push(JSON.stringify(vals(view))); P().tools[view.id] = JSON.parse(h[a].pop()); h.key = ''; save(); drawInputs(); compute(); }
const tableOut = q => `<h2>${esc(q.h)}</h2><table class="stack"><thead><tr>${q.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${q.rows.map(r => `<tr>${r.map((c, i) => `<td data-l="${esc(q.head[i])}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
// The example menu names the example whose numbers are on the screen, or none once they are changed
const plain = (t, v) => JSON.stringify(t.fields.filter(f => !f.date).map(f => String(v[f.k])).concat((t.tables || []).map(q => v[q.k].map(r => q.cols.map(c => String(r[c.k] ?? ''))))));
function showExample() { const t = view, now = plain(t, vals(t)); $('#preset').value = Object.keys(t.presets).find(k => plain(t, { ...defaults(t), ...t.presets[k] }) === now) || ''; }
function compute(quiet) {
  const t = view, tr = t.tr || (s => s); showExample(); $$('[aria-invalid]', main).forEach(e => e.removeAttribute('aria-invalid'));
  try {
    const v = parse(t, vals(t)), o = t.run(v); last = { o, v };
    $('#say').className = o.ok === true ? 'good' : o.ok === false ? 'bad' : 'info'; $('#say').textContent = o.say; paint();
    $('#res').innerHTML = `<dl class="key">${o.key.map(([a, b, c]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd><dd class="sub">${esc(c)}</dd></div>`).join('')}</dl>`
      + (o.checks?.length ? `<h2>${tr('Checks')}</h2><ul class="checks">${o.checks.map(([k, n, d]) => `<li class="${k ? 'y' : 'n'}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${k ? 'M4 11l4 4 8-10' : 'M5 5l10 10M15 5L5 15'}"/></svg><span><span class="sr">${k ? 'Passes: ' : 'Fails: '}</span>${esc(n)}</span><b>${esc(d)}</b></li>`).join('')}</ul>` : '')
      + (o.tables || []).map(tableOut).join('') + (o.send?.length ? `<h2>${tr('Carry on with these numbers')}</h2><p class="send">${o.send.map((s, i) => `<button type="button" class="btn go" data-send="${i}">${esc(s.label)}</button>`).join('')}</p>` : '')
      + `<h2>${tr('Working')}</h2><dl class="work">${o.work.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl><div class="end"><p><b>${tr('Finished?')}</b> ${tr('Put these results in the project report, with the drawing, checks and working.')}</p><button type="button" class="btn go" id="mkrep">${tr('Make report')}</button></div>`;
  } catch (e) {
    last = null; $('#say').className = 'bad'; $('#say').textContent = e.message; $('#fig').innerHTML = ''; $('#res').innerHTML = ''; if (e.id) document.getElementById(e.id)?.setAttribute('aria-invalid', 'true'); if (!(e instanceof Error) || /TypeError|ReferenceError/.test(e.name)) console.error(e);
  }
  if (!quiet) map?.sync();
}
function paint() { if (!view || !last) return; const f = $('#fig'); sizeW = f.clientWidth; f.innerHTML = view.draw(last.o, last.v, Math.max(280, sizeW)); }
function edit(e) {
  if (!view) return; const d = e.target.dataset, v = vals(view), x = e.target.value;
  if (d.f) { remember('f' + d.f); const f = view.fields.find(q => q.k === d.f); v[d.f] = f.opts ? f.opts.find(o => String(o[0]) === x)[0] : x; if (f.opts && (view.mount || view.fields.some(q => q.when))) { drawInputs(); document.getElementById(e.target.id)?.focus(); } }
  else if (d.t) { remember(d.t + d.i + d.c); const c = view.tables.find(q => q.k === d.t).cols.find(q => q.k === d.c); v[d.t][d.i][d.c] = c.opts ? c.opts.find(o => String(o[0]) === x)[0] : x; if (c.opts) { const id = e.target.id; drawInputs(); document.getElementById(id)?.focus(); } }
  else return; save(); compute();
}
function rowsOf(o) { return [[view.name], [P().name], [], [o.say], [], ...o.key.map(k => [k[0], k[1], k[2]]), ...(o.checks?.length ? [[], ['Checks'], ...o.checks.map(c => [c[0] ? 'Passes' : 'Fails', c[1], c[2]])] : []), ...(o.tables || []).flatMap(q => [[], [q.h], q.head, ...q.rows])]; }

/* ----- Other pages ----- */
const groups = [...new Set(TOOLS.map(t => t.group))];
let sag = 6, ppl = 60;
function home() {
  main.innerHTML = `<section class="hero"><div id="scene"></div><div class="ht"><h1>Khaka, a civil engineering workbench</h1><p>Nineteen tools for land, design, quantities, survey and site, with a handbook and exam practice. Made for work in Nepal, to IS codes.</p><p class="send"><a class="btn go" href="#naksa">Measure land from a map</a><a class="btn" href="#tools">See all tools</a></p></div></section>
  <section class="band deep"><div class="ctl"><label for="sag"><span>Cable sag</span><input type="range" id="sag" min="3" max="12" step=".5" value="${sag}"></label><label for="ppl"><span>People on the bridge</span><input type="range" id="ppl" min="0" max="200" step="5" value="${ppl}"></label><dl id="read"></dl></div><p id="bsay" role="status"></p></section>
  <section class="band" id="list"><h2>Tools</h2>${TOOLS.filter(t => t.star).map(t => `<a class="feat" href="#${t.id}"><b>${esc(t.name)}</b><span>${esc(t.one)}</span><i>Open a map</i></a>`).join('')}<div class="groups">${groups.map(g => `<div><h3>${esc(g)}</h3><ul>${TOOLS.filter(t => t.group === g && !t.star).map(t => `<li><a href="#${t.id}"><b>${esc(t.name)}</b><span>${esc(t.one)}</span></a></li>`).join('')}</ul></div>`).join('')}</div></section>
  <section class="band pale"><h2>One job, carried through</h2><p class="lead">Each result can be sent to the next tool, so you type a number once.</p><ol class="flow">${[['beam', 'Analyse', 'Put loads on the floor beam and read the design moment and shear.'], ['rcbeam', 'Design', 'Those two numbers fill the RCC beam and give bars and stirrups.'], ['bbs', 'Order steel', 'The bars join the schedule, which counts the full lengths to buy.'], ['boq', 'Price', 'Concrete and steel land in the estimate, ready for your district rates.'], ['schedule', 'Plan', 'List the activities and see the finish date and the critical path.'], ['report', 'Report', 'Print or save every result, drawing and check as one document.']].map(([k, a, b]) => `<li><a href="#${k}"><b>${a}</b><span>${b}</span></a></li>`).join('')}</ol></section>
  <section class="band three"><div><h2>Handbook</h2><p>${BOOK.length} tables and formula sheets, from bar weights and cover to ropani and Manning’s n. Search finds the row you need.</p><a class="btn" href="#handbook">Open the handbook</a></div><div><h2>Exam practice</h2><p>${QUIZ.length} questions in seven subjects at engineering licence level, each with the reason for the answer.</p><a class="btn" href="#practice">Start a test</a></div><div><h2>Site checks</h2><p>${SITE.reduce((n, g) => n + g.items.length, 0)} checks from first digging to curing. Ticks are dated and kept with your project.</p><a class="btn" href="#checks">Open the checklists</a></div></section>`;
  bridge();
}
function bridge() {
  const el = $('#scene'); if (!el) return; const w = el.clientWidth, t = $('.ht'), top = t.offsetTop + t.offsetHeight + 44, h = top + 12 * Math.max(w * .75 / 120, 5.2) + (w < 700 ? 190 : 210);
  $('.hero').style.height = h + 'px'; el.innerHTML = scene(w, h, top, sag, ppl); const r = bridgeForces(sag, ppl), over = r.T > BR.allow;
  $('#read').innerHTML = [[fmt(sag, 1) + ' m', 'sag'], [ppl, 'people'], [fmt(r.H, 0) + ' kN', 'pull at mid-span'], [fmt(r.T, 0) + ' kN', 'pull at the towers']].map(([a, b]) => `<div><dd>${a}</dd><dt>${b}</dt></div>`).join('');
  $('#bsay').textContent = (over ? `Too tight: the cables may carry ${BR.allow} kN here. Let them sag more, or send people off.` : `Within the ${BR.allow} kN these cables may carry.`) + ' Made-up bridge: 2 kN/m own weight, 0.7 kN a person; each figure stands for five.'; $('#bsay').className = over ? 'over' : '';
}
let bookQ = '';
function handbook() {
  main.innerHTML = `<div class="page"><h1>Handbook</h1><p class="lead">Quick values for study and first sizing. Check the current code before final design.</p><label class="find" for="find"><span class="sr">Search the handbook</span><input id="find" type="search" placeholder="Search: cover, 16 mm, ropani, live load…" value="${esc(bookQ)}"></label><nav class="scroll row in" aria-label="Topics">${[...new Set(BOOK.map(b => b.g))].map(g => `<button type="button" class="btn" data-g="${esc(g)}">${esc(g)}</button>`).join('')}</nav><div id="book"></div></div>`; book();
}
function book() {
  const q = bookQ.toLowerCase().split(/\s+/).filter(Boolean), hit = s => q.every(w => s.toLowerCase().includes(w)); let n = 0;
  const out = BOOK.map(b => { const whole = hit(`${b.g} ${b.h}`), rows = whole ? b.rows : b.rows.filter(r => hit(`${b.g} ${b.h} ${b.head.join(' ')} ${r.join(' ')}`)); if (!rows.length) return ''; n++; return `<section id="b-${b.id}"><header><h2>${esc(b.h)}</h2><p>${esc(b.src)}</p></header><table class="stack"><thead><tr>${b.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td data-l="${esc(b.head[i])}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>${b.note ? `<p class="note">${esc(b.note)}</p>` : ''}</section>`; }).join('');
  $('#book').innerHTML = n ? out : `<p class="empty">Nothing matches “${esc(bookQ)}”. Try one word, such as “slab” or “sand”.</p>`;
}
let Q = null; const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const subj = ['All subjects', ...new Set(QUIZ.map(q => q[0]))], pool = s => QUIZ.map((q, i) => i).filter(i => s === subj[0] || QUIZ[i][0] === s);
function practice() {
  if (!Q) {
    main.innerHTML = `<div class="page"><h1>Exam practice</h1><p class="lead">Pick a subject. You see the answer and the reason after each question, and your weak subjects at the end.</p><ul class="subs">${subj.map(s => `<li><button type="button" data-quiz="${esc(s)}"><b>${esc(s)}</b><span>${s === subj[0] ? '20 mixed questions' : `${pool(s).length} questions`}</span><i>${S.best[s] == null ? 'not tried yet' : `best ${S.best[s]}%`}</i></button></li>`).join('')}</ul></div>`; return;
  }
  if (Q.i >= Q.list.length) {
    const right = Q.list.filter(x => x.pick === 0).length, pc = Math.round(100 * right / Q.list.length), by = {}; Q.list.forEach(x => { const s = QUIZ[x.q][0]; by[s] ||= [0, 0]; by[s][1]++; if (x.pick === 0) by[s][0]++; }); const wrong = Q.list.filter(x => x.pick !== 0);
    if (!(S.best[Q.s] >= pc)) { S.best[Q.s] = pc; save(); }
    main.innerHTML = `<div class="page"><h1>${right} of ${Q.list.length} right</h1><p class="lead">${esc(Q.s)}, finished in ${Math.floor(Q.time / 60)} min ${Q.time % 60} s.</p><div class="score">${Object.entries(by).map(([s, [a, b]]) => `<div><span>${esc(s)}</span><i><b style="width:${100 * a / b}%"></b></i><em>${a}/${b}</em></div>`).join('')}</div><p class="send"><button type="button" class="btn go" data-quiz="${esc(Q.s)}">Try again</button>${wrong.length ? '<button type="button" class="btn" id="redoq">Only the ones I missed</button>' : ''}<button type="button" class="btn" id="endq">Choose a subject</button></p>${wrong.length ? `<h2>Look at these again</h2><dl class="work">${wrong.map(x => `<dt>${esc(QUIZ[x.q][1])}</dt><dd><b>${esc(QUIZ[x.q][2][0])}.</b> ${esc(QUIZ[x.q][3])}</dd>`).join('')}</dl>` : ''}</div>`; return;
  }
  const x = Q.list[Q.i], q = QUIZ[x.q], done = x.pick != null;
  main.innerHTML = `<div class="page quiz"><div class="prog"><span>Question ${Q.i + 1} of ${Q.list.length}, ${esc(q[0].toLowerCase())}</span><button type="button" class="btn" id="endq">Stop</button></div><progress max="${Q.list.length}" value="${Q.i + (done ? 1 : 0)}" aria-label="Progress"></progress><h1 id="qh" tabindex="-1">${esc(q[1])}</h1><ol class="opts">${x.order.map(o => `<li><button type="button" data-o="${o}"${done ? ' disabled' : ''} class="${done ? (o === 0 ? 'right' : o === x.pick ? 'wrong' : '') : ''}">${esc(q[2][o])}${done && o === 0 ? '<i>right answer</i>' : done && o === x.pick ? '<i>your answer</i>' : ''}</button></li>`).join('')}</ol>${done ? `<p class="why" role="status">${x.pick === 0 ? 'Right.' : 'Not this time.'} ${esc(q[3])}</p><button type="button" class="btn go" id="nextq">${Q.i + 1 < Q.list.length ? 'Next question' : 'See my score'}</button>` : ''}</div>`;
}
function startQuiz(s, list) { Q = { s, i: 0, t0: Date.now(), time: 0, list: shuffle(list || pool(s)).slice(0, 20).map(q => ({ q, order: shuffle([0, 1, 2, 3]), pick: null })) }; practice(); scrollTo(0, 0); }
function checks() {
  const c = P().checks, all = SITE.reduce((n, g) => n + g.items.length, 0), done = Object.keys(c).length;
  main.innerHTML = `<div class="page"><h1>Site checks</h1><p class="lead"><b>${done} of ${all}</b> done for ${esc(P().name)}.</p><progress max="${all}" value="${done}" aria-label="Checks done"></progress><div class="cols">${SITE.map((g, i) => `<fieldset><legend>${esc(g.h)}</legend>${g.items.map((t, j) => { const k = `${i}.${j}`; return `<label class="tick" for="c-${i}-${j}"><input type="checkbox" id="c-${i}-${j}" data-k="${k}"${c[k] ? ' checked' : ''}><span>${esc(t)}${c[k] ? `<i>${esc(c[k])}</i>` : ''}</span></label>`; }).join('')}</fieldset>`).join('')}</div><p class="send"><button type="button" class="btn" id="cclear"${done ? '' : ' disabled'}>Clear all ticks</button></p></div>`;
}
let sure = '';
function projects() {
  const p = P(), used = TOOLS.filter(changed);
  main.innerHTML = `<div class="page"><h1>Projects</h1><p class="lead">Each project keeps its own numbers in every tool. They are saved in this browser only, so save a backup file before you change device or clear your history.</p>${saved ? '' : '<p class="note">This browser is not letting the page save. Your work will be lost when you close it.</p>'}
  <div class="proj"><section><h2>All projects</h2><ul class="plist">${Object.entries(S.projects).sort((a, b) => b[1].at - a[1].at).map(([k, q]) => `<li${k === S.cur ? ' class="on"' : ''}><button type="button" data-open="${k}"><b>${esc(q.name)}</b><span>${k === S.cur ? 'open now' : 'changed ' + day(new Date(q.at))}</span></button><button type="button" class="btn" data-kill="${k}">${sure === k ? 'Delete for good?' : 'Delete'}</button></li>`).join('')}</ul><p class="send"><button type="button" class="btn go" id="pnew">New project</button><button type="button" class="btn" id="pcopy">Copy this one</button></p>
  <h2>Backup</h2><p class="send"><button type="button" class="btn" id="psave">Save backup file</button><button type="button" class="btn" id="ptext">Copy backup text</button><label class="btn" for="pload">Load backup file<input type="file" id="pload" accept=".json,application/json"></label></p></section>
  <section><h2>Open project</h2><label for="pname"><span>Name</span><input id="pname" data-p="name" maxlength="80" value="${esc(p.name)}"></label><label for="pplace"><span>Place or client</span><input id="pplace" data-p="place" maxlength="120" value="${esc(p.place)}"></label><label for="pnotes"><span>Notes</span><textarea id="pnotes" data-p="notes" rows="6" maxlength="5000">${esc(p.notes)}</textarea></label><h3>Tools with your own numbers</h3>${used.length ? `<ul class="used">${used.map(t => `<li><a href="#${t.id}">${esc(t.name)}</a></li>`).join('')}</ul>` : '<p>None yet. Every tool still shows its example.</p>'}<p class="send"><a class="btn go" href="#report">Make report</a></p></section></div></div>`;
}
function about() {
  main.innerHTML = `<div class="page text"><h1>About Khaka</h1><p class="lead">Khaka (खाका) means outline or blueprint in Nepali. The site brings the everyday sums of a civil engineer into one place.</p><h2>What it follows</h2><p>RCC design follows IS 456:2000 in limit state, with SP 16 curves for shear strength and steel stress. Concrete mix follows IS 10262:2019. Rolled steel members follow IS 800:2007. Soil groups follow IS 1498. Analysis uses the stiffness method.</p><h2>How it was checked</h2><p>The calculations are kept apart from the page and have their own tests: beams against textbook formulas, shear strength against IS 456 Table 19, slabs against Table 26, steel sections against the plastic moduli in IS 800, mixes for closing volume, traverses for closing coordinates.</p><h2>What it does not do</h2><p>It does not replace a qualified engineer. It does not do earthquake analysis or ductile detailing to NBC 105, bending about two axes, or settlement. Have a registered engineer check any number before it is built.</p><h2>Your data</h2><p>Your numbers stay in your browser. The site has no account. Nothing is sent away unless you turn on the street or satellite map in the live map tool: then OpenStreetMap, or Google or Esri for satellite, sends the pictures and can see which area you look at. Your GPS corners stay in this browser. A map you open for its area also stays in this browser until you open another or delete the project. The fonts are kept on this site.</p><h2>Who made it</h2><p>Bigyan Budha, civil engineering student, Nepal. More work is at <a href="https://bigyanbudha.com.np">bigyanbudha.com.np</a>.</p></div>`;
}

/* ----- Project report ----- */
const inRep = t => P().rep.on[t.id] ?? changed(t);
function report() {
  const p = P();
  main.innerHTML = `<style>${REPORT_CSS}</style><div class="page rep"><div class="noprint"><h1>Report</h1><p class="lead">Tick what to include. Tools with your own numbers are ticked for you, and the report follows every change you make.</p><div class="proj"><section><h2>Include</h2><div class="picks">${TOOLS.map(t => `<label class="tick" for="r-${t.id}"><input type="checkbox" id="r-${t.id}" data-rt="${t.id}"${inRep(t) ? ' checked' : ''}><span>${esc(t.name)}${changed(t) ? '' : '<i>example numbers</i>'}</span></label>`).join('')}</div></section>
  <section><h2>Details</h2>${[['name', 'Project', p.name, 80, 'p'], ['place', 'Place or client', p.place, 120, 'p'], ['by', 'Prepared by', p.rep.by, 80, 'rp'], ['chk', 'Checked by', p.rep.chk, 80, 'rp']].map(([k, l, x, n, d]) => `<label for="rd-${k}"><span>${l}</span><input id="rd-${k}" data-${d}="${k}" maxlength="${n}" value="${esc(x)}"></label>`).join('')}</section></div>
  <p class="send" id="ract">${framed ? '' : '<button type="button" class="btn go" id="rprint">Print or save as PDF</button>'}<button type="button" class="btn${framed ? ' go' : ''}" id="rsave">Save report file</button></p><p id="rhow">${framed ? 'Open the saved file in your browser, then print it or save it as PDF.' : 'In the print window, choose “Save as PDF” to get a PDF.'}</p></div><div id="paper"></div></div>`; sheet();
  if (framed) saver.then(s => { const b = $('#rsave'); if (b && !s) { b.hidden = true; $('#rhow').textContent = 'This view cannot save files. Open the site itself to print or save the report.'; } });
}
function sheet() {
  const parts = TOOLS.filter(inRep).map(t => { const raw = vals(t), q = { t, raw, eg: !changed(t) }; try { q.v = parse(t, raw); q.o = t.run(q.v); } catch (e) { q.err = e.message; } return q; });
  $('#paper').innerHTML = parts.length ? `<article class="sheet">${reportHtml(P(), parts)}</article>` : '<p class="empty">Nothing is ticked yet. Tick at least one tool above to build the report.</p>'; $('#ract').hidden = $('#rhow').hidden = !parts.length;
}

/* ----- Moving between pages ----- */
const PAGES = { report, home, tools: home, handbook, practice, checks, projects, about };
function route() {
  const k = location.hash.slice(1) || 'home', t = Object.hasOwn(TOOL, k) && TOOL[k], pg = Object.hasOwn(PAGES, k) && PAGES[k]; view = null; sure = '';
  if (t) showTool(t); else (pg || home)();
  document.title = t ? `${t.name} | Khaka` : pg && k !== 'home' && k !== 'tools' ? `${k === 'checks' ? 'Site checks' : k[0].toUpperCase() + k.slice(1)} | Khaka` : 'Khaka civil workbench';
  $$('#nav a').forEach(a => a.getAttribute('href') === '#' + (t ? 'tools' : k) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); $('#pn').textContent = P().name;
  if (k === 'tools') $('#list').scrollIntoView(); else scrollTo(0, 0);
}
const on = (id, f) => { CLICK[id] = f; }, CLICK = {};
on('undo', () => step('back', 'fwd')); on('redo', () => step('fwd', 'back')); on('print', () => print());
on('mkrep', () => { P().rep.on[view.id] = true; save(); location.hash = 'report'; }); on('rprint', () => { const t = document.title; document.title = `${P().name || 'Project'} report`; print(); document.title = t; });
on('rsave', () => { const n = `${P().name || 'Project'} report`; saveFile(`${n.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase()}-${today()}.html`, reportFile($('.sheet'), n), 'text/html'); });
on('copy', () => last ? copy(rowsOf(last.o).map(r => r.join('\t')).join('\n')) : toast('Fix the marked input first.'));
on('csv', () => last ? saveFile(`${view.id}-${today()}.csv`, csv(rowsOf(last.o)), 'text/csv') : toast('Fix the marked input first.'));
on('nextq', () => { Q.i++; if (Q.i >= Q.list.length) Q.time = Math.round((Date.now() - Q.t0) / 1000); practice(); scrollTo(0, 0); $('#qh')?.focus({ preventScroll: true }); }); on('endq', () => { Q = null; practice(); });
on('redoq', () => startQuiz(Q.s, Q.list.filter(x => x.pick !== 0).map(x => x.q)));
on('cclear', b => { if (b.dataset.y) { P().checks = {}; save(); checks(); } else { b.dataset.y = 1; b.textContent = 'Yes, clear every tick'; } });
const addProject = p => { const k = uid(); S.projects[k] = tidyProject(p); S.cur = k; save(); $('#pn').textContent = P().name; projects(); };
on('pnew', () => { addProject({ name: `Project ${Object.keys(S.projects).length + 1}` }); $('#pname').select(); }); on('pcopy', () => addProject({ ...clone(P()), name: P().name + ', copy', at: Date.now() }));
on('psave', () => saveFile(`khaka-backup-${today()}.json`, JSON.stringify({ khaka: 1, ...S }, null, 1), 'application/json')); on('ptext', () => copy(JSON.stringify({ khaka: 1, ...S })));
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (CLICK[b.id]) return CLICK[b.id](b); const d = b.dataset;
  if (d.add || d.del || d.ins) {
    const k = d.add || d.del || d.ins, q = view.tables.find(x => x.k === k), rows = vals(view)[k]; if (!d.del && rows.length >= q.max) return toast(`${q.max} rows is the most.`); remember('');
    let at; if (d.del) rows.splice(+d.i, 1); else if (d.ins) rows.splice(at = +d.i + 1, 0, clone(rows[+d.i])); else rows.splice(at = q.addAt || view.id === 'level' ? rows.length - 1 : rows.length, 0, clone(q.add));
    save(); drawInputs(); compute(); if (at != null) document.getElementById(`t-${k}-${at}-${q.cols[0].k}`)?.focus();
  } else if (d.send) {
    const s = last.o.send[+d.send], t = TOOL[s.to], v = vals(t); (undo[S.cur + t.id] ||= { back: [], fwd: [], key: '', at: 0 }).back.push(JSON.stringify(v));
    if (s.v) Object.assign(v, s.v); if (s.add) Object.entries(s.add).forEach(([k, r]) => { const q = t.tables.find(x => x.k === k), same = JSON.stringify(v[k]) === JSON.stringify(q.rows); v[k] = [...(same ? [] : v[k]), ...r].slice(0, q.max); });
    save(); location.hash = t.id; toast(s.add ? 'Added. Press Undo there to take it back.' : 'Numbers carried over');
  } else if (d.quiz) startQuiz(d.quiz); else if (d.o) { Q.list[Q.i].pick = +d.o; practice(); $('#nextq').focus({ preventScroll: true }); }
  else if (d.g) { bookQ = ''; $('#find').value = ''; book(); $('#b-' + BOOK.find(x => x.g === d.g).id).scrollIntoView({ block: 'start' }); }
  else if (d.open) { S.cur = d.open; save(); $('#pn').textContent = P().name; projects(); }
  else if (d.kill) { if (sure !== d.kill) { sure = d.kill; return projects(); } delete S.projects[d.kill]; mapStore.drop(d.kill); sure = ''; S = tidy(S); write(); $('#pn').textContent = P().name; projects(); }
});
document.addEventListener('input', e => {
  const x = e.target; if (x.id === 'sag' || x.id === 'ppl') { sag = +$('#sag').value; ppl = +$('#ppl').value; return bridge(); }
  if (x.id === 'find') { bookQ = x.value; return book(); } if (x.dataset.p) { P()[x.dataset.p] = x.value; $('#pn').textContent = P().name || 'No name'; if ($('#paper')) sheet(); return save(); }
  if (x.dataset.rp) { P().rep[x.dataset.rp] = x.value; sheet(); return save(); } if (x.dataset.rt) { P().rep.on[x.dataset.rt] = x.checked; sheet(); return save(); }
  if (x.dataset.k) { if (x.checked) P().checks[x.dataset.k] = today(); else delete P().checks[x.dataset.k]; save(); const y = scrollY; checks(); scrollTo(0, y); return document.getElementById(x.id).focus({ preventScroll: true }); }
  if (x.id === 'preset') { if (!x.value) return showExample(); remember(''); P().tools[view.id] = { ...defaults(view), ...clone(view.presets[x.value]) }; save(); drawInputs(); return compute(); }
  if (x.id !== 'pload') edit(e);
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'pload' || !e.target.files[0]) return;
  try { const f = e.target.files[0]; if (f.size > 5e6) throw 0; const j = JSON.parse(await f.text()); if (j.khaka !== 1) throw 0; const got = Object.values(tidy(j).projects); got.forEach(p => { const k = uid(); S.projects[k] = p; S.cur = k; }); write(); route(); toast(`Loaded ${got.length} project${got.length > 1 ? 's' : ''}. Your others are still here.`); } catch { toast('That is not a Khaka backup file.'); e.target.value = ''; }
});
document.addEventListener('submit', e => e.preventDefault());
document.addEventListener('keydown', e => { if (view && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); step(...(e.shiftKey ? ['fwd', 'back'] : ['back', 'fwd'])); } });
let rw = innerWidth; const ro = new ResizeObserver(() => { if (innerWidth === rw && !(view && $('#fig')?.clientWidth !== sizeW)) return; rw = innerWidth; if (view) paint(); else if ($('#scene')) bridge(); }); ro.observe(main);
document.fonts?.ready.then(() => { if ($('#scene')) bridge(); });

const hot = window.claude?.hot;
const start = d => { S = tidy(d?.S || read()); if (d?.Q) Q = d.Q; addEventListener('hashchange', route); route(); };
hot?.snapshot?.(() => ({ S, Q })); if (hot?.ready) hot.ready(start); else start(hot?.data);
}
