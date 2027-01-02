/* Land area on a live map: corners by tapping, by phone GPS, by typing coordinates or from a file.
   Map pictures come from OpenStreetMap or a satellite service, and only after the person asks for them. */

/* Satellite pictures under the corners need a free key from location.arcgis.com. Limit the key to this website
   (Referrers) and to basemaps before you paste it between the quotes, because anyone can read this file.
   Without a key, the Satellite button shows Google's own satellite map in the same box, to look at only. */
const SATELLITE_KEY = 'AAPTa5MOEmRo4o-_4B4qluMJVwA..HDqaII5unlXk4CnX9RAdeFM8odg9O7-PCwXWbsRqk9lNYruCxB-vL63oS-fZeTiZNYl605N6C2-od_ziPlULexatyoMAqBQuSw2BZKIG3jfup7P9RRVGazRKFvxk0x-oQSv9v-txdugLi1BaGqSzHFxsYhik6uKF5nuJSa4TpwJ-iWG8HgfCeiEhMCYYXR3kQpQ_22VyHCT_ApC1gRiFh9Zd2TL_pLT6zaCtG0U8ygH_ro5s3jDxXWMSTpoyAT1_jJ171ZED';

const GEO = (() => {
  const rad = Math.PI / 180, A = 6378137, E2 = .00669437999014;
  const flat = p => { // latitude and longitude to metres east and north of the middle of the plot
    const la = p.reduce((s, q) => s + q[0], 0) / p.length, lo = p.reduce((s, q) => s + q[1], 0) / p.length, k = 1 - E2 * Math.sin(la * rad) ** 2, M = A * (1 - E2) / k ** 1.5, N = A / Math.sqrt(k);
    return p.map(q => [(q[1] - lo) * rad * N * Math.cos(la * rad), (q[0] - la) * rad * M]);
  };
  const px = (la, lo, z) => { const n = 256 * 2 ** z, s = Math.sin(la * rad); return [(lo + 180) / 360 * n, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };
  const un = (x, y, z) => { const n = 256 * 2 ** z; return [Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) / rad, x / n * 360 - 180]; };
  const mean = a => { let w = 0, la = 0, lo = 0; a.forEach(q => { const k = 1 / Math.max(1, q[2]) ** 2; w += k; la += q[0] * k; lo += q[1] * k; }); return [la / w, lo / w, Math.min(...a.map(q => q[2]))]; }; // better readings count more
  const ok = p => p.length && p.every(q => q.length > 1 && isFinite(q[0]) && isFinite(q[1]) && Math.abs(q[0]) <= 85 && Math.abs(q[1]) <= 180);
  function read(s) { // first shape in a GeoJSON or KML file, as [latitude, longitude]
    let c = null; if (/^\s*[{[]/.test(s)) { const dig = g => { if (!g || c) return; if (g.features) g.features.forEach(dig); else if (g.geometry) dig(g.geometry); else if (g.geometries) g.geometries.forEach(dig); else c = { Polygon: g.coordinates?.[0], MultiPolygon: g.coordinates?.[0]?.[0], LineString: g.coordinates, MultiPoint: g.coordinates }[g.type] || null; }; dig(JSON.parse(s)); }
    else { const m = s.match(/<(?:\w+:)?outerBoundaryIs>[\s\S]*?<(?:\w+:)?coordinates>([^<]+)</) || s.match(/<(?:\w+:)?coordinates>([^<]+)</); if (m) c = m[1].trim().split(/\s+/).map(q => q.split(',').map(Number)); }
    if (!c) return null; let p = c.map(q => [+q[1], +q[0]]); const a = p[0], b = p[p.length - 1]; if (p.length > 3 && a[0] === b[0] && a[1] === b[1]) p = p.slice(0, -1); return ok(p) && p.length > 2 && p.length <= 300 ? p : null;
  }
  return { flat, px, un, mean, read };
})();
if (typeof module !== 'undefined') module.exports = GEO;

if (typeof TOOLS !== 'undefined') {
  const pin = x => +x.toFixed(7), list = v => v.pts.map(q => [+q.lat, +q.lon]).filter(q => q.every(x => isFinite(x) && x !== ''));
  TOOLS.push({
    id: 'ground', group: 'Land', name: 'Land area on a live map', one: 'Tap the corners on a street or satellite map, or walk round the land with your phone and add each corner by GPS.', wide: true, sample: 'The corners below are a made-up practice plot. Press “Clear corners” to start your own.',
    fields: [], tables: [{ k: 'pts', l: 'Corners, in order round the land', max: 300, min: 0, cols: [col('lat', 'Latitude', 'num', { min: -85, max: 85 }), col('lon', 'Longitude', 'num', { min: -180, max: 180 }), col('acc', 'GPS error (m)', 'num', { opt: 1, min: 0 })], rows: [[27.70150, 85.31500], [27.70152, 85.31530], [27.70120, 85.31534], [27.70117, 85.31503]].map(([lat, lon]) => ({ lat, lon, acc: '' })), add: { lat: '', lon: '', acc: '' }, addL: 'Type a corner' }],
    presets: { 'Practice plot': {} },
    run(v) {
      const p = v.pts.map(q => [q.lat, q.lon]); if (p.length < 3) return { ok: null, m: [], say: p.length ? `${p.length} corner${p.length > 1 ? 's' : ''} so far. Add at least three.` : 'Tap the first corner on the map, stand on it and use GPS, or type its latitude and longitude.', key: [], work: [['Nothing measured yet', 'Add at least three corners, in order round the land.']] };
      const m = GEO.flat(p), a = NK.area(m), s = NK.sides(m), per = s.reduce((x, y) => x + y, 0), bad = NK.crosses(m), g = v.pts.map(q => q.acc).filter(x => x !== ''), worst = Math.max(...g), hill = E.ropani(a).join('-');
      if (per > 50000) throw Error('These corners are more than 50 km round. Check the latitude and longitude of each one.');
      return {
        m, ok: bad ? false : null, say: bad ? 'The sides cross each other. Put the corners in order round the land.' : `${fmt(a, 1)} m², or ${hill} in ropani-aana-paisa-dam.`,
        key: [['Area', fmt(a, 1), 'm²'], ['Square feet', fmt(a / .09290304, 0), 'sq ft'], ['Hill units', hill, 'ropani-aana-paisa-dam'], ['Terai units', E.bigha(a).join('-'), 'bigha-kattha-dhur'], ['Boundary', fmt(per, 1), 'm'], ...(g.length ? [['Weakest GPS corner', `± ${fmt(worst, 0)} m`, worst > 8 ? 'wait for a clearer sky and add it again' : 'as the phone reports it']] : [])],
        tables: [{ h: 'Length of each side', head: ['Side', 'Length (m)'], rows: s.map((x, i) => [`${i + 1} to ${(i + 1) % s.length + 1}`, fmt(x, 2)]) }],
        work: [['Area', 'Latitude and longitude are turned into metres on the WGS 84 shape of the earth, then the coordinate (shoelace) method is used'], ['Limit', 'A phone GPS is often 3 to 10 m out, and a corner tapped on a map can be just as far. Use this for large land and first checks. For a small plot, use the naapi naksha or a proper survey.']],
        send: bad ? [] : [{ to: 'plot', label: 'See what can be built here', v: { how: 'area', area: +a.toFixed(2) } }]
      };
    },
    draw({ m }, v, w) {
      if (m.length < 3) return svg(w, 8, '', 'No land marked yet'); const X = m.map(q => q[0]), Y = m.map(q => q[1]), x0 = Math.min(...X), y1 = Math.max(...Y), dx = Math.max(...X) - x0 || 1, dy = y1 - Math.min(...Y) || 1, s = Math.min((w - 90) / dx, 280 / dy), ox = (w - dx * s) / 2, q = m.map(a => [ox + (a[0] - x0) * s, 30 + (y1 - a[1]) * s]), cx = q.reduce((a, b) => a + b[0], 0) / q.length, cy = q.reduce((a, b) => a + b[1], 0) / q.length;
      return svg(w, dy * s + 60, poly(q, 'land', 1) + q.map((a, i) => { const L = Math.hypot(a[0] - cx, a[1] - cy) || 1; return dot(a[0], a[1], 4) + text(a[0] + (a[0] - cx) / L * 15, a[1] + (a[1] - cy) / L * 15 + 5, i + 1, 'middle', 'strong'); }).join(''), 'Outline of the land, north up');
    },
    mount: (el, api) => groundView(el, api)
  });

  /* Land tools come first, with the survey map one at the top */
  TOOLS.find(t => t.id === 'naksa').group = TOOLS.find(t => t.id === 'plot').group = 'Land';
  ['plot', 'ground', 'naksa'].forEach(id => TOOLS.unshift(TOOLS.splice(TOOLS.findIndex(t => t.id === id), 1)[0]));
  TOOLS[0].star = true;

  function groundView(el, api) {
    el.innerHTML = `<div class="mbar"><button type="button" class="btn" id="gtile" aria-pressed="false">Street map</button><button type="button" class="btn" id="gsatl" aria-pressed="false">Satellite</button><button type="button" class="btn" id="gadd">Add the corner where I stand</button><button type="button" class="btn" id="gme">Go to my place</button></div><p id="mhint">Tap the map to add the next corner. Drag a red corner to move it.</p>
    <div class="mwrap"><div id="gmap" tabindex="0" role="application" aria-label="Map. Arrow keys move it, plus and minus zoom. Corners can also be typed in the table below."><div id="gt"></div><svg id="gs" aria-hidden="true"></svg></div><div id="gsee" hidden></div><p id="gcr" hidden></p><p id="gbar"><i></i><span></span></p><p id="mbusy" role="status" hidden></p><div class="mzoom"><button type="button" class="btn" id="gout" aria-label="Zoom out">−</button><button type="button" class="btn" id="gfit">Fit</button><button type="button" class="btn" id="gin" aria-label="Zoom in">+</button></div></div>
    <div class="mbar"><button type="button" class="btn" id="gdel">Remove last corner</button><button type="button" class="btn" id="gclr">Clear corners</button><label class="btn">Open GeoJSON or KML<input type="file" id="gfile" accept=".geojson,.json,.kml"></label><button type="button" class="btn" id="gsave">Save GeoJSON</button><a class="btn" id="gsat" target="_blank" rel="noopener">Open in Google Maps</a></div><p class="soft" id="gpriv"></p>`;
    const q = s => el.querySelector(s), box = q('#gmap'), T = q('#gt'), V = q('#gs'), KEY = 'khaka-osm', look = () => on === 'sat' && !SATELLITE_KEY; let on = '', seen = '', la = 27.70135, lo = 85.31517, z = 18, me = null, fails = 0, watch = null, timer = 0; try { const m = localStorage.getItem(KEY); on = m === '1' ? 'osm' : ['osm', 'sat'].includes(m) ? m : ''; } catch { }
    const P = () => list(api.v()), W = () => [box.clientWidth, box.clientHeight], scr = (a, b) => { const c = GEO.px(la, lo, z), p = GEO.px(a, b, z), [w, h] = W(); return [p[0] - c[0] + w / 2, p[1] - c[1] + h / 2]; }, at = (x, y) => { const c = GEO.px(la, lo, z), [w, h] = W(); return GEO.un(c[0] + x - w / 2, c[1] + y - h / 2, z); };
    const noNet = () => !navigator.onLine;
    function grid() { // with no pictures, squares of a known size show how big things are; they stay fixed to the ground as the map moves
      const bare = !on || fails > 3 || noNet() && !T.querySelector('img:not([style*="hidden"])'), m = 156543.03392 * Math.cos(la * Math.PI / 180) / 2 ** z, step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6].find(x => x / m >= 56) || 2e6, px = step / m, c = GEO.px(la, lo, z), [w, h] = W(), mod = (a, b) => (a % b + b) % b;
      box.classList.toggle('bare', bare); box.style.setProperty('--g', px + 'px'); box.style.setProperty('--gx', mod(w / 2 - c[0], px) + 'px'); box.style.setProperty('--gy', mod(h / 2 - c[1], px) + 'px');
      const b = q('#gbar'); b.hidden = look(); b.firstChild.style.width = px + 'px'; b.lastChild.textContent = step < 1000 ? step + ' m' : step / 1000 + ' km'; return bare;
    }
    const busy = s => { q('#mbusy').hidden = !s; q('#mbusy').textContent = s || ''; };
    function tiles() {
      if (!on || look()) { T.textContent = ''; return; } const t = Math.max(2, Math.min(on === 'sat' ? 18 : 19, Math.round(z))), k = 2 ** (z - t), [w, h] = W(), c = GEO.px(la, lo, t), n = 2 ** t, s = 256 * k, x0 = c[0] - w / 2 / k, y0 = c[1] - h / 2 / k, keep = new Set();
      for (let x = Math.floor(x0 / 256); x <= Math.floor((x0 + w / k) / 256); x++) for (let y = Math.floor(y0 / 256); y <= Math.floor((y0 + h / k) / 256); y++) {
        if (y < 0 || y >= n) continue; const X = (x % n + n) % n, id = `${on}/${t}/${X}/${y}`; keep.add(id); let i = T.querySelector(`[data-id="${id}"]`);
        if (!i) { i = new Image(); i.alt = ''; i.draggable = false; i.dataset.id = id; i.referrerPolicy = 'strict-origin-when-cross-origin'; i.onload = () => { fails = 0; }; i.onerror = () => { i.style.visibility = 'hidden'; if (++fails === 4) { if (!noNet()) toast('No map pictures without internet. The grid, GPS and typed corners still work.'); paintMap(); } }; i.src = on === 'sat' ? `https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/${t}/${y}/${X}?token=${SATELLITE_KEY}` : `https://tile.openstreetmap.org/${t}/${X}/${y}.png`; T.append(i); }
        i.style.cssText += `;left:${(x * 256 - x0) * k}px;top:${(y * 256 - y0) * k}px;width:${s + .5}px;height:${s + .5}px`;
      }
      [...T.children].forEach(i => keep.has(i.dataset.id) || i.remove());
    }
    function see(again) { // Google's own map, shown in place of ours
      const w = q('#gsee'); w.hidden = !look(); q('.mzoom').hidden = look(); if (!look()) { w.textContent = ''; seen = ''; return; } const u = `https://www.google.com/maps?q=${la.toFixed(6)},${lo.toFixed(6)}&z=${Math.max(3, Math.min(19, Math.round(z)))}&t=k&output=embed`; if (seen && (!again || u === seen)) return; seen = u;
      w.innerHTML = `<iframe title="Google satellite map of this place" src="${esc(u)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
    }
    function paintMap() {
      if (!api.live()) return; const [w, h] = W(), p = P(), s = p.map(a => scr(...a)); tiles(); V.setAttribute('viewBox', `0 0 ${w} ${h}`);
      V.innerHTML = (s.length > 1 ? `<path class="gl" d="M${s.map(a => a.map(x => x.toFixed(1)).join(' ')).join('L')}${s.length > 2 ? 'Z' : ''}"/>` : '') + (me ? (() => { const c = scr(me[0], me[1]), e = scr(me[0], me[1] + me[2] / (111320 * Math.cos(me[0] * Math.PI / 180))); return `<circle class="ga" cx="${c[0]}" cy="${c[1]}" r="${Math.abs(e[0] - c[0])}"/><circle class="gm" cx="${c[0]}" cy="${c[1]}" r="7"/>`; })() : '') + s.map((a, i) => `<circle class="gc" cx="${a[0]}" cy="${a[1]}" r="8"/><text x="${a[0]}" y="${a[1] - 14}" text-anchor="middle">${i + 1}</text>`).join('');
      q('#gdel').disabled = q('#gclr').disabled = !api.v().pts.length; q('#gsave').disabled = p.length < 3; if (q('#gcr').dataset.on !== on) { q('#gcr').dataset.on = on; q('#gcr').innerHTML = on === 'sat' ? '<a href="https://www.esri.com" target="_blank" rel="noopener">Powered by Esri</a>. Sources: Esri, Vantor, Earthstar Geographics and the GIS User Community' : '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'; }
      q('#gcr').hidden = !on || look(); q('#gtile').setAttribute('aria-pressed', on === 'osm'); q('#gsatl').setAttribute('aria-pressed', on === 'sat'); see(); q('#mhint').textContent = look() ? 'This is Google’s own satellite map, to look at only. Press “Street map” to tap or drag corners. GPS and typed corners work here too.' : on === 'sat' ? 'Tap the picture to add the next corner. Drag a red corner to move it. Pictures can be some years old and a few metres out of place.' : 'Tap the map to add the next corner. Drag a red corner to move it.';
      const bare = grid(); if (bare && on && (noNet() || fails > 3)) q('#mhint').textContent = 'No internet, so there are no map pictures. Each square has the size shown at the bottom left. Tap to add a corner, use GPS, or type the corners.'; q('#gpriv').textContent = on ? `${on === 'osm' ? 'OpenStreetMap' : SATELLITE_KEY ? 'Esri' : 'Google'} sends the map, so it can see which area you look at. Your corners stay in this browser.` : 'Nothing is sent anywhere yet. Street map asks OpenStreetMap, and Satellite asks ' + (SATELLITE_KEY ? 'Esri' : 'Google') + ', for pictures of the area you look at.'; q('#gsat').href = `https://www.google.com/maps/@?api=1&map_action=map&center=${la.toFixed(6)},${lo.toFixed(6)}&zoom=${Math.min(20, Math.round(z))}&basemap=satellite`;
    }
    function fit() { const p = P(); if (!p.length) return paintMap(); const [w, h] = W(), a = p.map(c => GEO.px(...c, 0)), X = a.map(c => c[0]), Y = a.map(c => c[1]), dx = Math.max(...X) - Math.min(...X), dy = Math.max(...Y) - Math.min(...Y); z = Math.max(3, Math.min(20, Math.log2(Math.min((w - 110) / (dx || 1e-9), (h - 110) / (dy || 1e-9))))); [la, lo] = GEO.un((Math.max(...X) + Math.min(...X)) / 2, (Math.max(...Y) + Math.min(...Y)) / 2, 0); paintMap(); }
    function zoom(d, x = W()[0] / 2, y = W()[1] / 2) { const a = at(x, y); z = Math.max(3, Math.min(21, z + d)); const b = GEO.px(...a, z), [w, h] = W(); [la, lo] = GEO.un(b[0] - x + w / 2, b[1] - y + h / 2, z); paintMap(); }
    const add = (a, acc = '') => { if (api.v().pts.length >= 300) return toast('That is the most corners one piece of land can have.'); api.edit(t => { t.pts = t.pts.filter(r => String(r.lat).trim() && String(r.lon).trim()); t.pts.push({ lat: pin(a[0]), lon: pin(a[1]), acc }); }); };
    const stop = () => { clearTimeout(timer); if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; busy(''); q('#gadd').textContent = 'Add the corner where I stand'; };
    function locate(secs, done) { // collect readings for a while, then average them
      if (watch != null) return stop(); if (!navigator.geolocation) return toast('This browser cannot give a location.'); const got = []; busy('Finding you…'); q('#gadd').textContent = 'Stop';
      const end = () => { stop(); if (!api.live()) return; if (!got.length) return toast('No location came. Go outside, allow location, and try again.'); me = GEO.mean(got); done(me); };
      watch = navigator.geolocation.watchPosition(p => { if (!api.live()) return stop(); got.push([p.coords.latitude, p.coords.longitude, p.coords.accuracy]); busy(`Stand still. Error about ${Math.round(Math.min(...got.map(g => g[2])))} m…`); if (got.length === 1 && secs < 3) end(); }, e => { stop(); toast(e.code === 1 ? 'Location is blocked. Allow it for this site in your browser, then try again.' : 'No location came. Go outside, where the sky is clear, and try again.'); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
      timer = setTimeout(end, secs < 3 ? 21000 : secs * 1000);
    }
    /* fingers, mouse and keys */
    const F = new Map(); let grab = null, moved = false, was = 0, mid = null;
    const pos = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, two = () => { const [a, b] = [...F.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]; };
    box.addEventListener('pointerdown', e => { if (e.button) return; try { box.setPointerCapture(e.pointerId); } catch { } const a = pos(e); F.set(e.pointerId, a); if (F.size === 1) { moved = false; const s = P().map(c => scr(...c)), d = s.map(c => Math.hypot(c[0] - a[0], c[1] - a[1])), m = Math.min(...d); grab = m < (e.pointerType === 'touch' ? 24 : 13) ? { i: d.indexOf(m), a } : null; } else { grab = null; moved = true; [was, mid] = two(); } });
    box.addEventListener('pointermove', e => {
      const o = F.get(e.pointerId); if (!o) return; const a = pos(e); if (F.size === 1 && !moved && Math.hypot(a[0] - o[0], a[1] - o[1]) < 6) return; F.set(e.pointerId, a);
      if (F.size === 2) { const [d, m] = two(); const c = GEO.px(la, lo, z); [la, lo] = GEO.un(c[0] - m[0] + mid[0], c[1] - m[1] + mid[1], z); zoom(Math.log2(d / (was || d)), ...m); was = d; mid = m; return; }
      if (F.size > 2) return; moved = true; if (grab) { const c = at(...a); grab.to = c; const g = V.querySelectorAll('.gc')[grab.i]; if (g) { g.setAttribute('cx', a[0]); g.setAttribute('cy', a[1]); } return; }
      const c = GEO.px(la, lo, z); [la, lo] = GEO.un(c[0] - a[0] + o[0], c[1] - a[1] + o[1], z); paintMap();
    });
    const up = e => { const a = F.get(e.pointerId); if (!a) return; F.delete(e.pointerId); if (F.size) return; const g = grab; grab = null; if (e.type === 'pointercancel') return paintMap(); if (g) { if (g.to) api.edit(t => { Object.assign(t.pts[g.i], { lat: pin(g.to[0]), lon: pin(g.to[1]), acc: '' }); }); } else if (!moved) add(at(...a)); };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up); box.addEventListener('wheel', e => { e.preventDefault(); zoom(-Math.max(-.6, Math.min(.6, e.deltaY / 240)), ...pos(e)); }, { passive: false });
    box.addEventListener('keydown', e => { const d = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key]; if (d) { const c = GEO.px(la, lo, z); [la, lo] = GEO.un(c[0] + d[0], c[1] + d[1], z); paintMap(); } else if (e.key === '+' || e.key === '=') zoom(.5); else if (e.key === '-') zoom(-.5); else return; e.preventDefault(); });
    el.addEventListener('click', e => { const id = e.target.closest('button')?.id; if (!id) return;
      if (id === 'gtile' || id === 'gsatl') { const m = id === 'gtile' ? 'osm' : 'sat'; on = on === m ? '' : m; fails = 0; try { localStorage.setItem(KEY, on); } catch { } paintMap(); } else if (id === 'gin') zoom(1); else if (id === 'gout') zoom(-1); else if (id === 'gfit') fit();
      else if (id === 'gme') locate(1, m => { [la, lo] = m; z = 18; paintMap(); see(true); toast(`You are here, within about ${Math.round(m[2])} m.`); });
      else if (id === 'gadd') locate(8, m => { [la, lo] = m; z = Math.max(z, 18); add(m, +m[2].toFixed(1)); see(true); toast(`Corner ${api.v().pts.length} added. Error about ${Math.round(m[2])} m.`); });
      else if (id === 'gdel') api.edit(t => { t.pts.pop(); }); else if (id === 'gclr') { api.edit(t => { t.pts = []; }); toast('Corners cleared. Undo brings them back.'); }
      else if (id === 'gsave') { const p = P().map(c => [c[1], c[0]]); saveFile('land.geojson', JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: 'Land' }, geometry: { type: 'Polygon', coordinates: [[...p, p[0]]] } }] }), 'application/geo+json'); } });
    q('#gfile').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let p = null; try { if (f.size < 5e6) p = GEO.read(await f.text()); } catch { } if (!api.live()) return; if (!p) return toast('No land shape was found in this file. Use GeoJSON or KML with one shape of up to 300 corners.'); api.edit(t => { t.pts = p.map(c => ({ lat: pin(c[0]), lon: pin(c[1]), acc: '' })); }); fit(); });
    ['online', 'offline'].forEach(n => addEventListener(n, function r() { if (!box.isConnected) return removeEventListener(n, r); fails = 0; if (n === 'online') T.textContent = ''; paintMap(); }));
    addEventListener('resize', function r() { if (!box.isConnected) return removeEventListener('resize', r); paintMap(); }); addEventListener('hashchange', function r() { if (!box.isConnected) { stop(); removeEventListener('hashchange', r); } });
    requestAnimationFrame(fit); return { sync: paintMap };
  }
}
