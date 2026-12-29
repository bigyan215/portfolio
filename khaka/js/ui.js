/* Small shared helpers: text, numbers, SVG pieces, saving files. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const fmt = (x, d = 2) => x == null || Number.isNaN(x) ? '–' : !isFinite(x) ? '∞' : (Math.abs(x) < 10 ** -d / 2 ? 0 : x).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const npr = x => { // Nepali digit grouping: 12,34,567
  const s = Math.round(Math.abs(x)).toString(), last = s.slice(-3), rest = s.slice(0, -3).replace(/\B(?=(\d\d)+$)/g, ',');
  return (x < 0 ? '−' : '') + 'Rs ' + (rest ? rest + ',' : '') + last;
};
const today = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const day = t => t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;
const line = (x1, y1, x2, y2, c = 'ink') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${c}"/>`;
const rect = (x, y, w, h, c = 'conc') => `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" class="${c}"/>`;
const text = (x, y, t, a = 'middle', c = '') => `<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${esc(t)}</text>`;
const path = (d, c) => `<path d="${d}" class="${c}"/>`;
const dot = (x, y, r, c = 'bar') => `<circle cx="${x}" cy="${y}" r="${r}" class="${c}"/>`;
const poly = (pts, c, close) => path('M' + pts.map(p => p.map(v => +v.toFixed(1)).join(' ')).join('L') + (close ? 'Z' : ''), c);
// Dimension line with ticks; vertical when x1 === x2
const dimn = (x1, y1, x2, y2, t) => x1 === x2
  ? line(x1, y1, x2, y2, 'dim') + line(x1 - 4, y1, x1 + 4, y1, 'dim') + line(x1 - 4, y2, x1 + 4, y2, 'dim') + `<text x="${x1 - 7}" y="${(y1 + y2) / 2}" text-anchor="middle" transform="rotate(-90 ${x1 - 7} ${(y1 + y2) / 2})">${esc(t)}</text>`
  : line(x1, y1, x2, y2, 'dim') + line(x1, y1 - 4, x1, y1 + 4, 'dim') + line(x2, y1 - 4, x2, y1 + 4, 'dim') + text((x1 + x2) / 2, y1 + 17, t);
const niceTicks = (lo, hi, n = 5) => { const s = (hi - lo) / n || 1, m = 10 ** Math.floor(Math.log10(s)), q = [1, 2, 5, 10].find(k => k * m >= s) * m, out = []; for (let t = Math.ceil(lo / q) * q; t <= hi + q * 1e-6; t += q) out.push(+t.toFixed(10)); return out; };

/* Saving a file: a normal download on your own site, the viewer's save prompt inside Claude. */
const framed = window.top !== window || !!window.claude;
const saver = framed ? (window.claude?.use ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null)) : Promise.resolve('link');
async function saveFile(name, data, type = 'text/plain') {
  const s = await saver; if (!s) return toast('This view cannot save files. Use Copy instead.');
  try {
    if (s === 'link') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    else await s.save({ filename: name, data: new Blob([data], { type }) });
    toast(`Saved ${name}`);
  } catch { toast('The file was not saved.'); }
}
const copy = async t => { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { toast('Copying is blocked here.'); } };
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
const csv = rows => '\ufeff' + rows.map(r => r.map(c => { c = String(c ?? ''); if (/^[=+\-@]/.test(c) && isNaN(c)) c = "'" + c; return /[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c; }).join(',')).join('\r\n');
