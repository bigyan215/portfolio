/* Run "node build-offline.js" after changing the site. It
   1. gives every script and style a new ?v= number when its content changes,
   2. makes the word list for the site search (js/search-index.js),
   3. lists the files that are saved for use without internet (offline-files.json and sw.js).
   Small edits made on github.com without running this still work: the site fetches fresh copies by itself. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
process.chdir(__dirname);
const read = f => fs.readFileSync(f, 'utf8'), hash = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 8);
const write = (f, s) => { if (!fs.existsSync(f) || read(f) !== s) { fs.writeFileSync(f, s); console.log('wrote', f); } };
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
const PAGES = ['index.html', 'upper-tawa.html', 'hanumante.html', 'tools.html', 'field.html', 'lab.html', 'desk.html', 'words.html', 'show.html', 'sheet.html', 'khaka/index.html'], ALL = [...PAGES, '404.html'];

/* 2. search index: [page, page name, [[#id, heading, text], ...]] */
const ent = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', rsquo: '’' }, plain = s => s.replace(/<(script|style|svg|select|form)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, '\n').replace(/&(\w+);/g, (m, k) => ent[k] || m).replace(/[ \t]+/g, ' ').split('\n').map(x => x.trim()).filter(x => x.length > 1);
const names = { 'index.html': 'Home', 'upper-tawa.html': 'Upper Tawa project', 'hanumante.html': 'Hanumante River research', 'tools.html': 'Calculators', 'field.html': 'Field kit', 'lab.html': 'Learning lab', 'desk.html': 'Work desk', 'words.html': 'Engineering words', 'show.html': 'Project slide show' };
const index = Object.keys(names).map(f => {
  const main = read(f).replace(/^[\s\S]*?<main[^>]*>|<\/main>[\s\S]*$/g, ''), out = [], re = /<section\b([^>]*)>([\s\S]*?)(?=<section\b|$)/g; let m;
  while ((m = re.exec(main))) { const id = (/\bid="([^"]+)"/.exec(m[1]) || [])[1] || '', h = /<h[123][^>]*>([\s\S]*?)<\/h[123]>/.exec(m[2]); if (!h) continue; const head = plain(h[1]).join(' '); out.push([id ? '#' + id : '', head, plain(m[2]).filter(x => x !== head)]); }
  return [f === 'index.html' ? './' : f, names[f], out];
});
{ // Khaka draws its pages with scripts, so read its own lists of tools and handbook tables
  const box = { console, document: { addEventListener() {}, querySelector() { return null; } }, addEventListener() {}, window: {}, navigator: {} }; vm.createContext(box);
  vm.runInContext(['engine', 'ui', 'tools', 'naksa', 'mapview', 'more', 'ground', 'data'].map(n => read(`khaka/js/${n}.js`).replace(/if \(typeof module[^\n]*\n/g, '\n')).join('\n;') + '\n;this.OUT={t:TOOLS.map(t=>[t.id,t.name,t.one]),b:BOOK.map(b=>[b.h,b.g,b.rows.map(r=>r[0]).join(", ")])}', box);
  index.push(['khaka/', 'Khaka workbench', [...box.OUT.t.map(([id, n, one]) => ['#' + id, n, [one]]), ...box.OUT.b.map(([h, g, r]) => ['#handbook', h, [g + ' handbook table', r.slice(0, 400)]])]]);
}
write('js/search-index.js', '/* Made by build-offline.js: do not edit. */\nwindow.SITE_INDEX=' + JSON.stringify(index) + ';\n');

/* 1. ?v= numbers. Styles first, because they are only named in pages. */
const stamp = f => { const dir = path.dirname(f); write(f, read(f).replace(/((?:src|href)=")(\/?)([^":?]+\.(?:js|css))(?:\?v=\w+)?"/g, (m, a, slash, p) => { const at = slash ? p : path.join(dir, p); return fs.existsSync(at) ? `${a}${slash}${p}?v=${hash(at)}"` : m; })); };
// offline.js loads the search index by name, so its number goes in there before the pages are stamped
write('js/site.js', read('js/site.js').replace(/search-index\.js\?v=\w+/, 'search-index.js?v=' + hash('js/search-index.js')));
ALL.forEach(stamp);

/* 3. what to save */
const refs = f => [...read(f).matchAll(/(?:src|href)="(?!https?:|data:|#|mailto:|tel:)([^"#]+\.(?:js|css|mjs)\?v=\w+)"/g)].map(m => m[1][0] === '/' ? m[1].slice(1) : path.posix.join(path.posix.dirname(f), m[1]));
const core = [...new Set([...ALL, ...ALL.flatMap(refs), 'js/search-index.js?v=' + hash('js/search-index.js'), 'manifest.webmanifest', ...walk('fonts').filter(f => /woff2$/.test(f)), 'images/app/icon-192.png', 'images/chatbot.webp'])];
const video = (/videos\/[\w-]+\.mp4\?v=\d+/.exec(read('upper-tawa.html')) || [''])[0], vtt = [...read('upper-tawa.html').matchAll(/videos\/[\w.-]+\.vtt\?v=\d+/g)].map(m => m[0]);
const inPage = PAGES.map(read).join('\n') + read('css/site.css'), ver = f => { const m = new RegExp(f.replace(/[.\/]/g, '\\$&') + '\\?v=\\d+').exec(inPage); return m ? m[0] : f; };
const pics = walk('images').filter(f => !/og\.jpg$|images\/app\//.test(f) && f !== 'images/chatbot.webp'), small = f => /\.webp$/.test(f) && fs.existsSync(f.replace(/\.webp$/, '-s.webp')) || f === 'images/bigyan-portrait.webp';
const pack = l => l.map(u => { const f = u.replace(/\?.*/, ''); return [encodeURI(u), fs.statSync(f).size, hash(f)]; });
const lists = { more: pack([...pics.filter(f => !small(f)).map(ver), ...vtt, 'CV - Bigyan Budha.pdf', 'bigyan-budha.vcf', 'khaka/lib/pdf.min.mjs', 'khaka/lib/pdf.worker.min.mjs']), big: pack(pics.filter(small).map(ver)), video: pack([video])[0] };
const coreHash = crypto.createHash('sha256').update(core.map(u => u + hash(u.replace(/\?.*/, ''))).join() + read('sw.src.js')).digest('hex').slice(0, 10);
write('offline-files.json', JSON.stringify({ core: core.reduce((n, u) => n + fs.statSync(u.replace(/\?.*/, '')).size, 0), ...lists }) + '\n');
write('sw.js', read('sw.src.js').replace(/^\/\*[\s\S]*?\*\//, '/* Made by build-offline.js from sw.src.js: do not edit. */').replace('__VERSION__', coreHash).replace('__CORE__', JSON.stringify(core)));
const mb = l => (l.reduce((n, x) => n + x[1], 0) / 1e6).toFixed(1) + ' MB';
console.log('core', core.length, 'files; more', lists.more.length, mb(lists.more), '; full-size pictures', lists.big.length, mb(lists.big), '; video', mb([lists.video]));
