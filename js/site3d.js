/* Project site in 3D, on upper-tawa.html. images/tawa-site.png is a simplified 6 m grid made from the site's topographic survey map:
   red * 256 + green = height above LO in quarter metres, plus 1 (0 = not surveyed); blue = distance to the water's edge, 128 + 3 per metre.
   RIVER runs downstream, one point every 40 m: grid column, grid row, water level in metres. */
(function () {
'use strict';
var box = document.getElementById('site3d');
if (!box) return;
var CELL = 6, LO = 1099, STEP = 40, INTAKE = 637, HOUSE = 3536;
var RIVER = [[561.2,89.6,1337.8],[554.6,89.7,1336.5],[548.6,86.9,1334.4],[542.9,83.5,1332.0],[536.4,82.0,1330.2],[529.7,81.9,1328.1],[523.4,80.0,1325.8],[517.3,77.5,1324.2],[510.6,77.5,1322.4],[504.8,80.7,1320.1],[499.7,85.0,1317.7],[495.0,89.7,1315.2],[490.3,94.4,1312.7],[485.6,99.1,1309.9],[480.8,103.8,1306.6],[475.0,106.9,1304.4],[468.8,109.2,1303.0],[462.5,110.7,1301.3],[455.8,110.7,1299.0],[449.2,111.3,1297.0],[442.7,113.1,1295.4],[436.6,115.7,1293.3],[430.2,117.5,1290.6],[424.1,120.1,1287.6],[417.9,122.6,1284.4],[412.4,126.3,1281.7],[407.7,131.0,1279.5],[402.4,135.0,1276.8],[396.3,137.7,1274.0],[390.4,140.7,1270.8],[385.5,145.2,1266.6],[380.1,149.0,1262.6],[373.6,150.3,1259.0],[367.6,153.2,1255.7],[362.0,156.8,1253.6],[356.2,160.1,1252.1],[350.4,163.4,1250.4],[345.5,167.9,1248.6],[339.1,169.6,1246.7],[332.6,171.0,1245.2],[326.7,174.0,1243.9],[320.2,175.3,1242.0],[313.6,174.7,1239.4],[307.8,171.5,1236.3],[302.5,167.5,1233.3],[297.6,162.9,1230.4],[292.8,158.3,1227.5],[286.8,156.0,1224.7],[280.1,156.0,1221.9],[273.4,156.0,1218.5],[266.8,156.2,1214.7],[261.2,159.5,1211.4],[256.1,163.8,1208.9],[250.8,167.9,1206.9],[246.1,172.6,1205.1],[241.4,177.3,1202.8],[237.2,182.5,1200.6],[234.3,188.4,1198.8],[234.0,195.1,1196.7],[234.0,201.8,1193.9],[234.0,208.4,1191.2],[234.0,215.1,1188.3],[233.0,221.6,1186.0],[228.7,226.7,1184.9],[224.0,231.4,1183.6],[219.2,236.0,1180.8],[213.2,238.6,1177.0],[206.6,238.7,1173.4],[199.9,238.6,1170.0],[193.7,236.4,1167.4],[187.7,233.5,1165.5],[181.1,233.3,1163.2],[174.4,233.7,1161.0],[167.8,234.0,1159.1],[161.3,232.8,1157.4],[155.1,230.3,1156.0],[148.9,227.9,1154.6],[142.3,227.3,1152.6],[135.6,227.5,1150.6],[129.7,230.5,1149.2],[124.9,235.1,1147.9],[120.2,239.8,1146.5],[115.5,244.6,1145.2],[111.6,250.0,1143.3],[107.5,255.2,1140.8],[107.7,261.6,1138.2],[111.9,266.8,1136.0],[114.9,272.7,1134.1],[115.1,279.3,1132.6],[112.8,285.5,1131.1],[108.3,290.4,1129.4],[103.6,295.1,1127.6],[98.0,298.6,1126.0],[91.6,300.6,1124.5],[85.8,303.6,1123.3],[80.5,307.7,1122.1],[75.3,311.9,1120.8],[68.8,312.1,1119.2],[63.2,308.6,1117.2],[57.1,306.1,1115.1],[50.5,306.7,1113.2],[44.2,308.5,1111.5],[37.5,308.7,1109.5],[30.8,308.7,1107.6],[24.2,309.4,1105.8],[17.6,310.4,1103.9],[11.2,312.3,1102.4]];
// The scheme, traced from the project's AutoCAD layout: grid column, grid row
var SCHEME = {"pipe":[[461.44,102.56],[458.86,105.49],[449.69,107.99],[437.19,107.99],[432.19,106.32],[429.69,109.65],[424.69,112.15],[415.53,112.99],[407.19,116.32],[403.86,115.49],[393.86,123.82],[392.19,132.15],[387.19,134.65],[378.86,133.82],[368.03,137.15],[362.19,143.82],[360.53,149.65],[358.03,152.15],[341.36,144.65],[334.69,138.82],[325.53,133.82],[314.69,133.82],[306.36,131.32],[300.53,132.15],[278.03,130.49],[273.03,132.99],[259.69,132.99],[249.69,139.65],[238.86,150.49],[228.86,145.49],[223.03,146.32],[219.69,144.65],[186.36,163.82],[182.19,170.49],[180.53,174.65],[183.03,179.65],[188.03,182.15],[189.69,186.32],[186.36,193.82],[186.36,198.82],[179.69,211.32],[171.36,214.65],[164.69,211.32],[160.53,205.49],[154.69,210.49],[149.69,207.15],[138.86,212.99],[126.36,212.99],[113.86,218.82],[107.19,218.82],[103.03,217.15]],"penstock":[[103.03,217.15],[95.94,247.57],[103.78,269.9],[103.78,272.94]],"tail":[[106.26,272.2],[109.94,275.07],[115.78,279.07]],"walls":[[[470.99,101.09],[469.49,102.16],[463.25,103.26],[462.0,102.88]],[[470.93,100.73],[469.16,100.27],[462.92,101.37],[461.87,102.14]],[[462.09,103.38],[461.6,103.46],[461.28,101.66],[461.77,101.57],[462.09,103.38]],[[104.63,276.15],[106.26,276.15],[106.26,270.65],[104.63,270.65],[104.63,276.15]]],"weir":[[473.21,104.8],[474.54,108.9]],"pins":{"weir":[473.88,106.85],"basin":[466.28,101.74],"surge":[103.03,217.15],"house":[105.44,273.4]}};
var $ = function (id) { return document.getElementById(id); };
var canvas = $('siteMap'), walk = $('siteWalk'), read = $('siteRead'), dot = $('siteDot');
var still = matchMedia('(prefers-reduced-motion: reduce)'), END = (RIVER.length - 1) * STEP;
function tr(en, ne) { return document.documentElement.lang === 'ne' ? ne : en; }
function on(d) {   // point on the river, d metres below the upstream end
  var f = Math.max(0, Math.min(RIVER.length - 1.0001, d / STEP)), i = f | 0, a = RIVER[i], b = RIVER[i + 1]; f -= i;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
var img = new Image();
img.onload = function () { try { build(); } catch (e) { console.error(e); box.classList.add('flat'); } };
img.onerror = function () { box.classList.add('flat'); };
new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); img.src = 'images/tawa-site.png'; } }, { rootMargin: '700px' }).observe(box);

function build() {
var NX = img.width, NZ = img.height, C = NX * NZ, i, j, k;
var t = document.createElement('canvas'); t.width = NX; t.height = NZ;
var c2 = t.getContext('2d', { willReadFrequently: true }); c2.drawImage(img, 0, 0);
var px = c2.getImageData(0, 0, NX, NZ).data, high = new Float32Array(C), wet = new Float32Array(C), top = 0;
for (k = 0; k < C; k++) { var q = px[k * 4] * 256 + px[k * 4 + 1]; high[k] = q ? LO + (q - 1) / 4 : NaN; wet[k] = (px[k * 4 + 2] - 128) / 3; if (q) top = Math.max(top, high[k]); }
function height(x, y) {   // metres at a grid position, NaN outside the survey
  var a = x | 0, b = y | 0; if (x < 0 || y < 0 || a >= NX - 1 || b >= NZ - 1) return NaN;
  k = b * NX + a; x -= a; y -= b;
  return (high[k] * (1 - x) + high[k + 1] * x) * (1 - y) + (high[k + NX] * (1 - x) + high[k + NX + 1] * x) * y;
}

/* ---------- charts: river profile and valley cross-section ---------- */
var NS = 'http://www.w3.org/2000/svg', prof = $('siteProfile'), sect = $('siteSection'), geo = null;
function put(svg, tag, at, text) { var e = document.createElementNS(NS, tag); for (var a in at) e.setAttribute(a, at[a]); if (text != null) e.textContent = text; svg.appendChild(e); return e; }
function profile() {
  var W = prof.clientWidth, H = prof.clientHeight; if (!W) return;
  var L = 52, R = W - 8, T = 24, B = H - 46, X = function (d) { return L + d / END * (R - L); }, Y = function (z) { return B - (z - 1080) / 280 * (B - T); };
  prof.setAttribute('viewBox', '0 0 ' + W + ' ' + H); prof.textContent = '';
  for (var z = 1100; z <= 1350; z += 50) { put(prof, 'line', { x1: L, x2: R, y1: Y(z), y2: Y(z), 'class': 'gl' }); put(prof, 'text', { x: L - 9, y: Y(z) + 5, 'text-anchor': 'end' }, z); }
  for (var d = 0; d <= 4; d++) put(prof, 'text', { x: X(d * 1000), y: B + 20, 'text-anchor': 'middle' }, d);
  put(prof, 'text', { x: (L + R) / 2, y: B + 41, 'text-anchor': 'middle' }, tr('Distance along the river, km', 'नदीमा दूरी, किमी'));
  put(prof, 'text', { x: L, y: 13 }, tr('Water level, m', 'पानीको सतह, मि'));
  var line = RIVER.map(function (p, n) { return (n ? 'L' : 'M') + X(n * STEP).toFixed(1) + ' ' + Y(p[2]).toFixed(1); }).join('');
  put(prof, 'path', { d: line + 'L' + R + ' ' + B + 'L' + L + ' ' + B + 'Z', 'class': 'under' }); put(prof, 'path', { d: line, 'class': 'bed' });
  var hx = X(HOUSE);
  put(prof, 'path', { d: 'M' + X(INTAKE) + ' ' + Y(1303.09) + 'H' + (hx + 6) + 'M' + hx + ' ' + Y(1303.09) + 'V' + Y(1132.01), 'class': 'drop' });
  put(prof, 'text', { x: hx - 9, y: Y(1258), 'text-anchor': 'end', 'class': 'strong' }, '171.08 m'); put(prof, 'text', { x: hx - 9, y: Y(1258) + 19, 'text-anchor': 'end' }, tr('gross head', 'कुल हेड'));
  geo = { L: L, R: R, X: X, Y: Y, B: B, T: T, rule: put(prof, 'line', { y1: T, y2: B, 'class': 'rule' }), at: put(prof, 'circle', { r: 6, 'class': 'here' }) };
}
function section(d) {   // 400 m across the valley, looking downstream, same scale both ways
  var W = sect.clientWidth, H = sect.clientHeight; if (!W) return;
  var p = on(d), a = on(Math.max(0, d - 60)), b = on(Math.min(END, d + 60)), tx = b[0] - a[0], ty = b[1] - a[1], m = Math.hypot(tx, ty); tx /= m; ty /= m;
  var S = W / 400, B = H - 28, base = p[2] - 14, X = function (s) { return W / 2 + s * S; }, Y = function (z) { return B - (z - base) * S; };
  var run = [], runs = [], s, z;
  for (s = -200; s <= 200; s += 4) { z = height(p[0] - ty * s / CELL, p[1] + tx * s / CELL); if (z === z) run.push([X(s), Y(z)]); else if (run.length) { runs.push(run); run = []; } }
  if (run.length) runs.push(run);
  sect.setAttribute('viewBox', '0 0 ' + W + ' ' + H); sect.textContent = '';
  var gap = S < 1.1 ? 50 : 25, marks = []; for (z = Math.ceil(base / gap) * gap; Y(z) > 24; z += gap) { marks.push(z); put(sect, 'line', { x1: 0, x2: W, y1: Y(z), y2: Y(z), 'class': 'gl' }); }
  runs.forEach(function (r) {
    if (r.length < 2) return; var line = r.map(function (v, n) { return (n ? 'L' : 'M') + v[0].toFixed(1) + ' ' + v[1].toFixed(1); }).join('');
    put(sect, 'path', { d: line + 'L' + r[r.length - 1][0] + ' ' + B + 'L' + r[0][0] + ' ' + B + 'Z', 'class': 'soil' }); put(sect, 'path', { d: line, 'class': 'ground' });
  });
  marks.forEach(function (m) { put(sect, 'text', { x: 6, y: Y(m) - 5, 'class': 'on' }, m + ' m'); });
  put(sect, 'circle', { cx: W / 2, cy: Y(p[2]), r: 6, 'class': 'here' });
  put(sect, 'text', { x: 0, y: H - 6 }, tr('Left bank', 'बायाँ किनारा')); put(sect, 'text', { x: W, y: H - 6, 'text-anchor': 'end' }, tr('Right bank', 'दायाँ किनारा'));
  put(sect, 'text', { x: W / 2, y: H - 6, 'text-anchor': 'middle' }, tr('400 m wide', '४०० मि चौडा'));
}
function show() {
  var d = +walk.value, z = on(d)[2].toFixed(0), g = d - INTAKE, km = (Math.abs(g) / 1000).toFixed(2);
  var say = Math.abs(g) < 15 ? tr('At the intake level.', 'इन्टेकको सतहमा।') : g > 0 ? tr(km + ' km downstream of the intake level.', 'इन्टेकको सतहबाट ' + km + ' किमी तल।') : tr(km + ' km upstream of the intake level.', 'इन्टेकको सतहबाट ' + km + ' किमी माथि।');
  read.textContent = say + ' ' + tr('Water level about ' + z + ' m.', 'पानीको सतह करिब ' + z + ' मि।'); walk.setAttribute('aria-valuetext', read.textContent);
  if (geo) { geo.rule.setAttribute('x1', geo.X(d)); geo.rule.setAttribute('x2', geo.X(d)); geo.at.setAttribute('cx', geo.X(d)); geo.at.setAttribute('cy', geo.Y(on(d)[2])); }
  section(d); wake();
}
walk.max = END; walk.value = Math.round(INTAKE / 10) * 10; walk.addEventListener('input', show);
var held = false;
function pick(e) { if (!geo) return; var r = prof.getBoundingClientRect(); walk.value = (e.clientX - r.left - geo.L) / (geo.R - geo.L) * END; show(); }
prof.addEventListener('pointerdown', function (e) { held = true; prof.setPointerCapture(e.pointerId); pick(e); });
prof.addEventListener('pointermove', function (e) { if (held) pick(e); });
['pointerup', 'pointercancel'].forEach(function (n) { prof.addEventListener(n, function () { held = false; }); });
function charts() { profile(); show(); }
document.addEventListener('langchange', charts); new ResizeObserver(charts).observe(prof);

/* ---------- 3D: one unit is 1 km, x east, y up, z south, heights not exaggerated ---------- */
var gl = canvas.getContext('webgl2', { antialias: true, alpha: true }), wake = function () {};
charts();
if (!gl) { box.classList.add('flat'); return; }
var U = CELL / 1000, MID = 1290;
function place(x, y, z) { return [(x - NX / 2) * U, (z - MID) / 1000, (y - NZ / 2) * U]; }
var id = new Int32Array(C).fill(-1), V = [], I = [], n = 0;
function h0(x, y, or) { var v = x < 0 || y < 0 || x >= NX || y >= NZ ? NaN : high[y * NX + x]; return v === v ? v : or; }
for (j = 0; j < NZ; j++) for (i = 0; i < NX; i++) {
  k = j * NX + i; if (high[k] !== high[k]) continue;
  var p = place(i, j, high[k]), a = (h0(i - 1, j, high[k]) - h0(i + 1, j, high[k])), b = (h0(i, j - 1, high[k]) - h0(i, j + 1, high[k])), m = Math.hypot(a, 2 * CELL, b);
  V.push(p[0], p[1], p[2], a / m, 2 * CELL / m, b / m, wet[k]); id[k] = n++;
}
var edges = {};
function tri(a, b, c) { I.push(a, b, c); [[a, b], [b, c], [c, a]].forEach(function (e) { var r = e[1] + ':' + e[0]; if (edges[r]) delete edges[r]; else edges[e[0] + ':' + e[1]] = e; }); }
for (j = 0; j < NZ - 1; j++) for (i = 0; i < NX - 1; i++) {
  k = j * NX + i; var A = id[k], B = id[k + 1], D = id[k + NX], E = id[k + NX + 1];
  if (A >= 0 && D >= 0 && B >= 0) tri(A, D, B); else if (A >= 0 && D >= 0 && E >= 0) { tri(A, D, E); continue; }
  if (B >= 0 && D >= 0 && E >= 0) tri(B, D, E); else if (A >= 0 && B >= 0 && E >= 0 && D < 0) tri(A, E, B);
}
for (k in edges) {   // a cut face around the edge, so the ground reads as a solid slab
  var e = edges[k], s = V.length / 7; [e[0], e[1]].forEach(function (v) { v *= 7; V.push(V[v], V[v + 1], V[v + 2], 0, 0, 0, 99, V[v], V[v + 1] - .035, V[v + 2], 0, 0, 0, 99); });
  I.push(s, s + 1, s + 2, s + 2, s + 1, s + 3);
}
function program(vs, fs) {
  var pr = gl.createProgram();
  [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (x) { var o = gl.createShader(x[0]); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + x[1]); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(pr, o); });
  gl.bindAttribLocation(pr, 0, 'p'); gl.bindAttribLocation(pr, 1, 'n'); gl.bindAttribLocation(pr, 2, 'a'); gl.linkProgram(pr); return pr;
}
var land = program('in vec3 p; in vec3 n; in float a; uniform mat4 M; out vec3 w; out vec3 nn; out float ac; void main(){ w=p; nn=n; ac=a; gl_Position=M*vec4(p,1.); }',
  'in vec3 w; in vec3 nn; in float ac; uniform float Z; out vec4 o;\n' +
  'float line(float v,float t){ float d=fwidth(v); float f=abs(fract(v-.5)-.5)/d; return (1.-smoothstep(t-.5,t+.7,f))*(1.-smoothstep(.2,.6,d)); }\n' +
  'void main(){ float z=w.y*1000.+' + MID + '.; if(dot(nn,nn)<.1){ o=vec4(.10,.31,.33,1.); return; }\n' +
  ' float y=clamp((z-1100.)/480.,0.,1.); vec3 v=normalize(nn); float lit=clamp(dot(v,normalize(vec3(-.62,.6,-.42))),0.,1.);\n' +
  ' vec3 c=mix(vec3(.07,.33,.34),vec3(.30,.57,.50),smoothstep(0.,.45,y)); c=mix(c,vec3(.86,.93,.86),smoothstep(.4,1.,y));\n' +
  ' c*=.34+.95*lit+.12*v.y;\n' +
  ' c=mix(c,vec3(.87,.97,.95),line(z/10.,.3)*.2); c=mix(c,vec3(.87,.97,.95),line(z/50.,.6)*.45);\n' +
  ' float r=1.-smoothstep(-Z,Z,ac-1.5); c=mix(c,vec3(.44,.93,.87),r); o=vec4(c,1.); }');
var drop = program('in vec3 p; in vec3 n; in float a; uniform mat4 M; uniform float S; void main(){ gl_Position=M*vec4(p,1.); gl_PointSize=clamp(S/gl_Position.w,2.,14.); }',
  'out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=1.-smoothstep(.3,1.,d); o=vec4(vec3(1.)*a,a); }');
function vao(data, usage) {
  var v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
  [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(function (s) { gl.enableVertexAttribArray(s[0]); gl.vertexAttribPointer(s[0], s[1], gl.FLOAT, false, 28, s[2]); }); return [v, b];
}
V = new Float32Array(V); var landV = vao(V, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW);
// Scheme lines: laid on the ground, a few pixels wide at any zoom
function onLand(q, up) { return place(q[0], q[1], (height(q[0], q[1]) || LO) + up); }
function drape(line) {
  var o = [], a, b, m, u; for (var q = 1; q < line.length; q++) { a = line[q - 1]; b = line[q]; m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))); for (u = q > 1 ? 1 : 0; u <= m; u++) o.push(onLand([a[0] + (b[0] - a[0]) * u / m, a[1] + (b[1] - a[1]) * u / m], 5)); }
  return o;
}
function ribbon(lists, w) { var o = []; lists.forEach(function (l) { for (var q = 1; q < l.length; q++) { var a = l[q - 1], b = l[q]; [[a, b, w], [a, b, -w], [b, a, -w], [b, a, -w], [a, b, -w], [b, a, w]].forEach(function (v) { o.push(v[0][0], v[0][1], v[0][2], v[1][0], v[1][1], v[1][2], v[2]); }); } }); return [vao(new Float32Array(o), gl.STATIC_DRAW)[0], o.length / 7]; }
var pipe = drape(SCHEME.pipe), way = pipe.concat(drape(SCHEME.penstock), drape(SCHEME.tail)), sp = SCHEME.pins.surge;
var LINES = [[ribbon([way], 2.2), [1, .48, .24]], [ribbon(SCHEME.walls.concat([SCHEME.weir]).map(drape).concat([[place(sp[0], sp[1], 1298.11), place(sp[0], sp[1], 1326.11)]]), 1.8), [.94, 1, .98]]];
var wire = program('in vec3 p; in vec3 n; in float a; uniform mat4 M; uniform vec2 S; void main(){ vec4 g=M*vec4(p,1.), h=M*vec4(n,1.); vec2 d=normalize((h.xy/h.w-g.xy/g.w)*S+1e-6); g.xy+=vec2(-d.y,d.x)*a/S*g.w; g.z-=.0008*g.w; gl_Position=g; }', 'uniform vec3 K; out vec4 o; void main(){ o=vec4(K,1.); }');
var wM = gl.getUniformLocation(wire, 'M'), wS = gl.getUniformLocation(wire, 'S'), wK = gl.getUniformLocation(wire, 'K');
var pins = [['pinWeir', 'weir', 9], ['pinBasin', 'basin', 2.2, 1], ['pinSurge', 'surge', 9, 1], ['pinHouse', 'house', 9]].map(function (x) { return [$(x[0]), onLand(SCHEME.pins[x[1]], 0), x[2], x[3]]; });
var DROPS = 90, PD = 70, F = new Float32Array((DROPS + PD) * 7), flowV = vao(F, gl.DYNAMIC_DRAW), flow = 0;
var uM = gl.getUniformLocation(land, 'M'), uZ = gl.getUniformLocation(land, 'Z'), dM = gl.getUniformLocation(drop, 'M'), dS = gl.getUniformLocation(drop, 'S');

/* ---------- camera ---------- */
var W = 1, H = 1, dpr = 1, M = new Float32Array(16), FOC = 1 / Math.tan(.3), cam, goal, name = 'all', ease = 0;
function matrix(c) {
  var cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), as = W / H, R = [cy, sy * sp, -sy * cp, 0, cp, sp, sy, -cy * sp, cy * cp];
  var tx = -(R[0] * c.x + R[3] * c.y + R[6] * c.z), ty = -(R[1] * c.x + R[4] * c.y + R[7] * c.z), tz = -(R[2] * c.x + R[5] * c.y + R[8] * c.z) - c.far, nr = c.far * .08, fr = c.far + 8, a = (fr + nr) / (nr - fr), b = 2 * fr * nr / (nr - fr);
  for (var q = 0; q < 4; q++) { var X = q < 3 ? R[q * 3] : tx, Y = q < 3 ? R[q * 3 + 1] : ty, Z = q < 3 ? R[q * 3 + 2] : tz; M[q * 4] = X * FOC / as; M[q * 4 + 1] = Y * FOC; M[q * 4 + 2] = a * Z + (q === 3 ? b : 0); M[q * 4 + 3] = -Z; }
}
function screen(p) { var w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15]; return [((M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12]) / w + 1) * W / 2, (1 - (M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13]) / w) * H / 2, w]; }
function look(which) {
  var c, p; name = which;
  if (which === 'all') {   // step back until the whole survey fits the frame, and centre it
    c = { x: 0, y: -.05, z: 0, yaw: W / H > 1.1 ? .02 : .62, pitch: .85, far: 4 };
    for (var r = 0; r < 12; r++) {
      matrix(c); var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (var v = 0; v < n; v += 23) { p = screen([V[v * 7], V[v * 7 + 1], V[v * 7 + 2]]); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      var u = c.far / FOC * 2 / H, mx = (x0 + x1 - W) / 2 * u, my = (y0 + y1 - H) / 2 * u / Math.sin(c.pitch); c.x += mx * Math.cos(c.yaw) - my * Math.sin(c.yaw); c.z += mx * Math.sin(c.yaw) + my * Math.cos(c.yaw);
      c.far *= Math.max((x1 - x0) / (W * .92), (y1 - y0) / (H * .78));
    }
  } else { p = which === 'in' ? pins[0][1] : pins[3][1]; c = { x: p[0], y: p[1] + .03, z: p[2], yaw: which === 'in' ? .3 : .55, pitch: .62, far: W / H > 1.1 ? 1.35 : 1.7 }; }
  goal = c; if (!cam || still.matches) cam = Object.assign({}, c); wake();
}
function resize() { dpr = Math.min(devicePixelRatio || 1, 2) * Math.pow(.75, ease); W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height); }
function pin(e, at, far, left) { var s = screen(at), out = cam.far > far || s[0] < 0 || s[0] > W || s[1] < 30 || s[1] > H; e.style.visibility = out ? 'hidden' : 'visible'; e.style.transform = 'translate(' + s[0].toFixed(1) + 'px,' + s[1].toFixed(1) + 'px)'; if (e !== dot) e.classList.toggle('left', left && s[0] > e.offsetWidth + 4 || s[0] > W - e.offsetWidth - 8); }
function draw() {
  matrix(cam); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  gl.useProgram(land); gl.uniformMatrix4fv(uM, false, M); gl.uniform1f(uZ, Math.max(1.2, cam.far * 1.1)); gl.bindVertexArray(landV[0]); gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_INT, 0);
  for (var q = 0; q < DROPS; q++) { var g = on((q / DROPS * END + flow) % END), p = place(g[0], g[1], g[2] + 3); F[q * 7] = p[0]; F[q * 7 + 1] = p[1]; F[q * 7 + 2] = p[2]; }
  for (q = 0; q < PD; q++) { var f = (q / PD * (way.length - 1) + flow * .35) % (way.length - 1), v = f | 0; f -= v; for (var u = 0; u < 3; u++) F[(DROPS + q) * 7 + u] = way[v][u] + (way[v + 1][u] - way[v][u]) * f + (u === 1 ? .003 : 0); }
  gl.useProgram(wire); gl.uniformMatrix4fv(wM, false, M); gl.uniform2f(wS, canvas.width / 2 / dpr, canvas.height / 2 / dpr); LINES.forEach(function (l) { gl.uniform3fv(wK, l[1]); gl.bindVertexArray(l[0][0]); gl.drawArrays(gl.TRIANGLES, 0, l[0][1]); });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.useProgram(drop); gl.uniformMatrix4fv(dM, false, M); gl.uniform1f(dS, 10 * dpr);
  gl.bindVertexArray(flowV[0]); gl.bindBuffer(gl.ARRAY_BUFFER, flowV[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F); gl.drawArrays(gl.POINTS, 0, DROPS + PD);
  pins.forEach(function (x) { pin(x[0], x[1], x[2], x[3]); }); var here = on(+walk.value); pin(dot, place(here[0], here[1], here[2]), 9);
}
var raf = 0, last = 0, pace = .016, seen = 0, visible = true, lost = false;
function frame(now) {
  raf = 0; var gap = (now - last) / 1000 || .016, dt = Math.min(.05, gap); last = now; if (lost) return;
  if (gap < .4) { pace += (gap - pace) * .08; if (++seen > 30 && pace > .042 && ease < 4) { ease++; seen = 0; pace = .016; resize(); } }   // slow device: fewer pixels
  for (var q in goal) cam[q] += (goal[q] - cam[q]) * (still.matches ? 1 : 1 - Math.exp(-dt * 6)); flow += dt * 45; draw(); if (!still.matches) wake();
}
wake = function () { if (!raf && visible && !lost && !document.hidden) raf = requestAnimationFrame(frame); };
new IntersectionObserver(function (e) { visible = e[0].isIntersecting; wake(); }).observe(canvas);
document.addEventListener('visibilitychange', wake); still.addEventListener('change', wake);
new ResizeObserver(function () { resize(); if (name) { look(name); cam = Object.assign({}, goal); } if (!lost) draw(); wake(); }).observe(canvas);
canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; box.classList.add('flat'); });

/* ---------- turn, tilt, zoom ---------- */
function turn(a, b) { goal.yaw += a; goal.pitch = Math.max(.25, Math.min(1.5, goal.pitch + b)); name = ''; wake(); }
function zoom(f) { goal.far = Math.max(.22, Math.min(8.9, goal.far * f)); name = ''; wake(); }
var down = null;
canvas.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', function (e) { if (!down) return; turn((e.clientX - down[0]) * .006, (e.clientY - down[1]) * .005); down = [e.clientX, e.clientY]; });
['pointerup', 'pointercancel'].forEach(function (x) { canvas.addEventListener(x, function () { down = null; }); });
canvas.addEventListener('keydown', function (e) {
  var k = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key];
  if (k) turn(k[0], k[1]); else if (e.key === '+' || e.key === '=') zoom(.8); else if (e.key === '-') zoom(1.25); else return; e.preventDefault();
});
$('siteIn').addEventListener('click', function () { zoom(.75); }); $('siteOut').addEventListener('click', function () { zoom(1.33); });
[].forEach.call(box.querySelectorAll('[data-look]'), function (b) { b.addEventListener('click', function () { look(b.dataset.look); if (b.dataset.look !== 'all') { walk.value = Math.round((b.dataset.look === 'in' ? INTAKE : HOUSE) / 10) * 10; show(); } }); });
box.classList.add('live');
}
})();
