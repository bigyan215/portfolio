/* Hero terrain: images/dem-heightmap.png (light = high) drawn in raw WebGL2.
   Flow is really routed: sinks are filled (priority flood from the map edge), every cell drains
   to its steepest neighbour (D8), and the stream lines are the resulting flow accumulation. */
(function () {
'use strict';
var canvas = document.getElementById('terrain');
if (!canvas) return;
var hero = canvas.parentNode;
var gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
if (!gl) { hero.classList.add('no-gl'); return; }

var img = new Image();
img.onload = function () { try { build(); } catch (e) { console.error(e); hero.classList.add('no-gl'); } };
img.onerror = function () { hero.classList.add('no-gl'); };
img.src = 'images/dem-heightmap.png';

function build() {
var still = matchMedia('(prefers-reduced-motion: reduce)');
var small = Math.min(innerWidth, screen.width) < 700;
var NX = small ? 230 : 340, NZ = Math.round(NX * img.height / img.width), C = NX * NZ;
var EX = 1.36, EZ = EX * NZ / NX;      // half extents of the model
var i, j, k;

/* ---------- elevation: read the image, smooth away its 8-bit steps, resample ---------- */
var iw = img.width, ih = img.height, tmp = document.createElement('canvas'); tmp.width = iw; tmp.height = ih;
var tc = tmp.getContext('2d', { willReadFrequently: true }); tc.drawImage(img, 0, 0);
var px = tc.getImageData(0, 0, iw, ih).data, src = new Float32Array(iw * ih);
for (k = 0; k < src.length; k++) src[k] = px[k * 4] / 255;
function at(a, x, y) { return a[Math.max(0, Math.min(ih - 1, y)) * iw + Math.max(0, Math.min(iw - 1, x))]; }
for (var pass = 0; pass < 3; pass++) {
  var out = new Float32Array(src.length);
  for (j = 0; j < ih; j++) for (i = 0; i < iw; i++)
    out[j * iw + i] = (4 * at(src, i, j) + 2 * (at(src, i - 1, j) + at(src, i + 1, j) + at(src, i, j - 1) + at(src, i, j + 1)) + at(src, i - 1, j - 1) + at(src, i + 1, j - 1) + at(src, i - 1, j + 1) + at(src, i + 1, j + 1)) / 16;
  src = out;
}
var ground = new Float32Array(C), h, acc = new Float32Array(C), down = new Int32Array(C), order = new Int32Array(C);
for (j = 0; j < NZ; j++) for (i = 0; i < NX; i++) {
  var gx = i / (NX - 1) * (iw - 1), gy = j / (NZ - 1) * (ih - 1), x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0;
  ground[j * NX + i] = (at(src, x0, y0) * (1 - fx) + at(src, x0 + 1, y0) * fx) * (1 - fy) + (at(src, x0, y0 + 1) * (1 - fx) + at(src, x0 + 1, y0 + 1) * fx) * fy;
}
h = ground.slice();                    // copy with sinks filled, used for routing only

var DX = [-1, 0, 1, -1, 1, -1, 0, 1], DY = [-1, -1, -1, 0, 0, 1, 1, 1];
function each(c, fn) {
  var cx = c % NX, cy = (c / NX) | 0;
  for (var q = 0; q < 8; q++) { var a = cx + DX[q], b = cy + DY[q]; if (a >= 0 && b >= 0 && a < NX && b < NZ) fn(b * NX + a, q === 1 || q === 3 || q === 4 || q === 6 ? 1 : 1.414); }
}
function route() {
  var heap = [], seen = new Uint8Array(C), n = 0;
  function push(v) { var p = heap.length; heap.push(v); while (p) { var u = (p - 1) >> 1; if (h[heap[u]] <= h[v]) break; heap[p] = heap[u]; p = u; } heap[p] = v; }
  function pop() {
    var top = heap[0], v = heap.pop(), len = heap.length, p = 0;
    if (len) { for (;;) { var c = 2 * p + 1; if (c >= len) break; if (c + 1 < len && h[heap[c + 1]] < h[heap[c]]) c++; if (h[heap[c]] >= h[v]) break; heap[p] = heap[c]; p = c; } heap[p] = v; }
    return top;
  }
  for (k = 0; k < C; k++) if (k < NX || k >= C - NX || k % NX === 0 || k % NX === NX - 1) { seen[k] = 1; push(k); }
  while (heap.length) {
    var c = pop(); order[n++] = c;
    each(c, function (m) { if (!seen[m]) { seen[m] = 1; if (h[m] <= h[c]) h[m] = h[c] + 1e-5; push(m); } });
  }
  acc.fill(1);
  for (k = 0; k < C; k++) {
    var best = 0, to = -1;
    each(k, function (m, w) { var s = (h[k] - h[m]) / w; if (s > best) { best = s; to = m; } });
    down[k] = to;                      // -1 only where water leaves the map
  }
  for (k = C - 1; k > 0; k--) if (down[order[k]] >= 0) acc[down[order[k]]] += acc[order[k]];
}
route();

/* ---------- mesh ---------- */
var SY = .62, lo = Infinity, hi = -Infinity;
for (k = 0; k < C; k++) { lo = Math.min(lo, ground[k]); hi = Math.max(hi, ground[k]); }
var V = new Float32Array(C * 8), wet = new Float32Array(C);   // wet: stream size, widened so channels read as lines
for (k = 0; k < C; k++) wet[k] = Math.log(acc[k]) / Math.log(C);
for (k = 0; k < C; k++) if (acc[k] > C / 900) { var size = Math.log(acc[k]) / Math.log(C); each(k, function (m) { wet[m] = Math.max(wet[m], size * (size > .78 ? .92 : .74)); }); }
function P(c) { return [((c % NX) / (NX - 1) * 2 - 1) * EX, (ground[c] - lo) / (hi - lo) * SY, (((c / NX) | 0) / (NZ - 1) * 2 - 1) * EZ]; }
for (k = 0; k < C; k++) {
  var p = P(k), ci = k % NX, cj = (k / NX) | 0, e = 2 * EX / (NX - 1);
  var l = P(cj * NX + Math.max(0, ci - 1))[1], r = P(cj * NX + Math.min(NX - 1, ci + 1))[1];
  var u = P(Math.max(0, cj - 1) * NX + ci)[1], b = P(Math.min(NZ - 1, cj + 1) * NX + ci)[1];
  var nx = l - r, nz = u - b, m = Math.hypot(nx, 2 * e, nz);
  V.set([p[0], p[1], p[2], nx / m, 2 * e / m, nz / m, wet[k], 0], k * 8);
}
var I = new Uint32Array((NX - 1) * (NZ - 1) * 6), t = 0;
for (j = 0; j < NZ - 1; j++) for (i = 0; i < NX - 1; i++) { k = j * NX + i; I.set([k, k + NX, k + 1, k + 1, k + NX, k + NX + 1], t); t += 6; }

/* ---------- shaders ---------- */
var EDGE = 'max(abs(X.x)/' + EX.toFixed(4) + ',abs(X.z)/' + EZ.toFixed(4) + ')';
function program(vs, fs) {
  var pr = gl.createProgram();
  [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
    var o = gl.createShader(s[0]); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s[1]); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o));
    gl.attachShader(pr, o);
  });
  gl.bindAttribLocation(pr, 0, 'p'); gl.bindAttribLocation(pr, 1, 'n'); gl.bindAttribLocation(pr, 2, 'a');
  gl.linkProgram(pr);
  return { p: pr, u: function (n) { return gl.getUniformLocation(pr, n); } };
}
var land = program(
  'in vec3 p; in vec3 n; in float a; uniform mat4 M; out vec3 w; out vec3 nn; out float ac; void main(){ w=p; nn=n; ac=a; gl_Position=M*vec4(p,1.); }',
  'in vec3 w; in vec3 nn; in float ac; uniform float T; out vec4 o;\n' +
  'float line(float v,float t){ float d=fwidth(v); float f=abs(fract(v-.5)-.5)/d; return (1.-smoothstep(t-.5,t+.7,f))*(1.-smoothstep(.25,.7,d)); }\n' +
  'void main(){\n' +
  ' vec3 bg=vec3(.020,.145,.161), low=vec3(.027,.196,.212), high=vec3(.20,.47,.47), ice=vec3(.86,.97,.95), melt=vec3(.36,.93,.87), sig=vec3(1.,.44,.18);\n' +
  ' float y=w.y/.62; float lit=clamp(dot(normalize(nn),normalize(vec3(-.6,.62,.25))),0.,1.);\n' +
  ' vec3 c=mix(low,high,smoothstep(.05,1.,y))*(.35+.95*lit);\n' +
  ' c+=ice*smoothstep(.72,1.,y)*lit*.34;\n' +
  ' c=mix(c,ice,line(y*30.,.35)*.17); c=mix(c,ice,line(y*6.,.6)*.34);\n' +
  ' float s=smoothstep(.40,.62,ac); c=mix(c,melt,s); c+=vec3(.5,.35,.35)*smoothstep(.66,.95,ac);\n' +
  ' float z=mod(T*.2,3.4)-1.7, q=w.x-z; c+=sig*(exp(-abs(q)*150.)*1.1+exp(q*9.)*step(q,0.)*.16);\n' +
  ' float edge=' + EDGE.replace(/X/g, 'w') + '; c=mix(c,bg,smoothstep(.78,.995,edge));\n' +
  ' o=vec4(c,1.); }');
var drop = program(
  'in vec3 p; in vec3 n; uniform mat4 M; uniform float S; out float k; out float f; void main(){ gl_Position=M*vec4(p,1.); f=1.-smoothstep(.78,.97,' + EDGE.replace(/X/g, 'p') + '); k=n.y; gl_PointSize=S*n.x/gl_Position.w; }',
  'in float k; in float f; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=(1.-smoothstep(.2,1.,d))*f; o=vec4(mix(vec3(.80,1.,.97),vec3(1.,.62,.36),k)*a,a); }');

function vao(data, usage) {
  var v = gl.createVertexArray(), b = gl.createBuffer();
  gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
  [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(function (s) { gl.enableVertexAttribArray(s[0]); gl.vertexAttribPointer(s[0], s[1], gl.FLOAT, false, 32, s[2]); });
  return { v: v, b: b };
}
var landV = vao(V, gl.STATIC_DRAW), eb = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);

/* ---------- water ---------- */
var FLOW = small ? 500 : 1000, RAIN = 500, D = new Float32Array((FLOW + RAIN) * 8), drops = [], nextRain = 0;
function start(d) { d.c = (Math.random() * C) | 0; d.t = Math.random(); }
for (k = 0; k < FLOW + RAIN; k++) { var o = { c: -1, t: 0, air: 0, rain: k >= FLOW }; if (!o.rain) { start(o); for (i = (Math.random() * 90) | 0; i-- && down[o.c] >= 0;) o.c = down[o.c]; } drops.push(o); }
var dropV = vao(D, gl.DYNAMIC_DRAW);
function rainAt(c) {
  var cx = c % NX, cy = (c / NX) | 0, R = NX * .05;
  for (var q = 0; q < 110; q++) {
    var a = Math.random() * 6.283, s = Math.sqrt(Math.random()) * R;
    var x = Math.round(cx + Math.cos(a) * s), y = Math.round(cy + Math.sin(a) * s);
    if (x < 0 || y < 0 || x >= NX || y >= NZ) continue;
    var d = drops[FLOW + nextRain]; nextRain = (nextRain + 1) % RAIN;
    d.c = y * NX + x; d.t = 0; d.air = .35 + Math.random() * .7;
  }
}
function step(dt) {
  for (var q = 0; q < drops.length; q++) {
    var d = drops[q], at = q * 8;
    if (d.c < 0) { D[at + 3] = 0; continue; }
    if (d.air > 0) d.air -= dt * 1.1;
    else { d.t += dt * (small ? 7 : 10) * (.5 + 1.6 * V[d.c * 8 + 6]); while (d.t >= 1 && d.c >= 0) { d.t -= 1; d.c = down[d.c]; } }
    if (d.c < 0) { if (d.rain) { D[at + 3] = 0; continue; } start(d); }
    var a = d.c * 8, e = down[d.c] < 0 ? a : down[d.c] * 8, f = d.air > 0 ? 0 : Math.min(1, d.t);
    D[at] = V[a] + (V[e] - V[a]) * f; D[at + 1] = V[a + 1] + (V[e + 1] - V[a + 1]) * f + .006 + Math.max(0, d.air); D[at + 2] = V[a + 2] + (V[e + 2] - V[a + 2]) * f;
    D[at + 3] = d.rain ? 1.35 : .45 + V[a + 6]; D[at + 4] = d.rain ? 1 : 0;
  }
}

/* ---------- camera ---------- */
var yaw = .5, spin = 0, lift = 0, M = new Float32Array(16), W = 1, H = 1, dpr = 1;
function camera() {
  var wide = W / H > 1.05, dist = wide ? 2.95 : 3.15, pitch = .62 + lift * .5, F = 1 / Math.tan(.36), as = W / H;
  if (!wide) F *= Math.max(.62, Math.min(1, as * 1.45));
  var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  var R = [cy, sy * sp, -sy * cp, 0, cp, sp, sy, -cy * sp, cy * cp];   // columns: where the x, y, z axes land in view space
  var n = .1, f = 10, A = (f + n) / (n - f), B = 2 * f * n / (n - f), sx = wide ? .45 : .06, up = wide ? .17 : .42, ty = -.26;
  for (var c = 0; c < 4; c++) {
    var X, Y, Z;
    if (c < 3) { X = R[c * 3]; Y = R[c * 3 + 1]; Z = R[c * 3 + 2]; }
    else { X = 0; Y = cp * ty; Z = sp * ty - dist; }
    var w = -Z, s = c;
    M[s * 4] = X * F / as + sx * w; M[s * 4 + 1] = Y * F + up * w; M[s * 4 + 2] = A * Z + (c === 3 ? B : 0); M[s * 4 + 3] = w;
  }
}
function resize() {
  dpr = Math.min(devicePixelRatio || 1, small ? 2 : 1.6); W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
}
function draw(T) {
  camera();
  gl.depthMask(true);   // must precede clear, or the depth buffer keeps the last frame
  gl.clearColor(.020, .145, .161, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  gl.useProgram(land.p); gl.uniformMatrix4fv(land.M, false, M); gl.uniform1f(land.T, T);
  gl.bindVertexArray(landV.v); gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_INT, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  gl.useProgram(drop.p); gl.uniformMatrix4fv(drop.M, false, M); gl.uniform1f(drop.S, (small ? 11 : 15) * dpr);
  gl.bindVertexArray(dropV.v); gl.bindBuffer(gl.ARRAY_BUFFER, dropV.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D);
  gl.drawArrays(gl.POINTS, 0, drops.length);
}
land.M = land.u('M'); land.T = land.u('T'); drop.M = drop.u('M'); drop.S = drop.u('S');

/* ---------- loop: only runs while the hero is on screen ---------- */
var raf = 0, last = 0, clock = 4.4, visible = true, lost = false;
function frame(now) {
  raf = 0;
  var dt = Math.min(.05, (now - last) / 1000 || .016); last = now; clock += dt;
  yaw += spin + (dragging ? 0 : dt * .045 * Math.cos(clock * .12)); spin *= .93;
  lift += (Math.min(1, scrollY / (H || 1)) - lift) * .12;
  step(dt); draw(clock); wake();
}
function wake() { if (!raf && visible && !lost && !still.matches && !document.hidden) raf = requestAnimationFrame(frame); }
function once() { if (still.matches && !lost) draw(6.2); else wake(); }
new IntersectionObserver(function (en) { visible = en[0].isIntersecting; last = performance.now(); wake(); }).observe(canvas);
document.addEventListener('visibilitychange', wake);
still.addEventListener('change', once);
new ResizeObserver(function () { resize(); if (!lost) draw(still.matches ? 6.2 : clock); }).observe(canvas);
canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; hero.classList.add('no-gl'); });

/* ---------- drag to turn, tap to rain ---------- */
var dragging = false, px = 0, moved = 0;
canvas.addEventListener('pointerdown', function (e) { dragging = true; px = e.clientX; moved = 0; spin = 0; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', function (e) { if (!dragging) return; var d = (e.clientX - px) * .006; px = e.clientX; moved += Math.abs(d); yaw += d; spin = d * .35; if (still.matches) { spin = 0; once(); } });
canvas.addEventListener('pointercancel', function () { dragging = false; });
canvas.addEventListener('pointerup', function (e) {
  dragging = false; if (moved > .03 || still.matches) return;
  var r = canvas.getBoundingClientRect(), X = (e.clientX - r.left) / W * 2 - 1, Y = 1 - (e.clientY - r.top) / H * 2, best = 1e9, hit = -1;
  for (var c = 0; c < C; c++) {
    var a = c * 8, x = V[a], y = V[a + 1], z = V[a + 2], w = M[3] * x + M[7] * y + M[11] * z + M[15];
    var dx = ((M[0] * x + M[4] * y + M[8] * z + M[12]) / w - X) * W / 2, dy = ((M[1] * x + M[5] * y + M[9] * z + M[13]) / w - Y) * H / 2, q = dx * dx + dy * dy;
    if (q < 160 && q * .002 + w < best) { best = q * .002 + w; hit = c; }
  }
  if (hit >= 0) rainAt(hit);
});
var btn = document.getElementById('rainBtn');
if (btn) { btn.hidden = still.matches; btn.addEventListener('click', function () { for (var q = 0; q < 4; q++) rainAt(((.15 + Math.random() * .7) * NZ | 0) * NX + ((.15 + Math.random() * .7) * NX | 0)); }); }
resize(); step(.016); draw(clock); wake();
}
})();
