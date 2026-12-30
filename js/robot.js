/* The chat robot in 3D: drawn with plain WebGL, no library. Without WebGL the picture in the button stays.
   It breathes, looks at the pointer and does one short activity at a time. Other code calls window.robot.play('dance'), .think(), .talk(), .calm(). */
(function () {
'use strict';
var fab = document.getElementById('chatFab'); if (!fab) return;
var cv = document.createElement('canvas'); cv.className = 'bot3d'; cv.setAttribute('aria-hidden', 'true');
var gl = cv.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' }); if (!gl) return;
var less = matchMedia('(prefers-reduced-motion: reduce)'), PI = Math.PI, sin = Math.sin, cos = Math.cos;

/* ---------- shaders ---------- */
function sh(t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }
var P = gl.createProgram();
gl.attachShader(P, sh(gl.VERTEX_SHADER, '#version 300 es\nlayout(location=0) in vec3 p;layout(location=1) in vec3 n;uniform mat4 M,V;uniform vec2 px;uniform float edge;out vec3 N,W;' +
  'void main(){N=normalize(transpose(inverse(mat3(M)))*n);vec4 w=M*vec4(p,1);W=w.xyz;gl_Position=V*w;if(edge>0.){vec2 d=(V*vec4(N,0)).xy;gl_Position.xy+=normalize(d+1e-5)*px*edge*gl_Position.w;}}'));
gl.attachShader(P, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;in vec3 N,W;uniform vec3 C,eye;uniform float glow,shine,edge,soft;out vec4 o;' +
  'void main(){if(soft>0.){float r=length(W.xz)/soft;float a=pow(max(0.,1.-r),1.6)*glow;o=vec4(C*a,a);return;}if(edge>0.){o=vec4(.02,.15,.17,1);return;}' +
  'vec3 n=normalize(N),v=normalize(eye-W),l=normalize(vec3(-.45,.8,.65));float d=max(dot(n,l),0.),k=smoothstep(0.,.55,d);' +
  'vec3 c=C*mix(vec3(.36,.55,.6),vec3(1.06),k)+C*max(n.y,0.)*.1;float s=pow(max(dot(n,normalize(l+v)),0.),60.);c+=s*shine;c+=mix(vec3(.25,.75,.72),C,.6)*pow(1.-max(dot(n,v),0.),3.)*.35;' +
  'o=vec4(mix(c,C,glow),1);}'));
gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return;
gl.useProgram(P); var u = {}; ['M', 'V', 'px', 'edge', 'C', 'eye', 'glow', 'shine', 'soft'].forEach(function (k) { u[k] = gl.getUniformLocation(P, k); });

/* ---------- shapes ---------- */
function mesh(nu, nv, f) {   // f(u, v) gives a point; the normals come from its slopes
  var a = [], ix = [], e = 1e-3, i, j;
  for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) {
    var x = i / nu, y = Math.min(1 - 2e-3, Math.max(2e-3, j / nv)), p = f(x, j / nv), q = f(x, y), A = f(x + e, y), B = f(x, y + e);
    var r = [A[0] - q[0], A[1] - q[1], A[2] - q[2]], s = [B[0] - q[0], B[1] - q[1], B[2] - q[2]];
    var n = [r[2] * s[1] - r[1] * s[2], r[0] * s[2] - r[2] * s[0], r[1] * s[0] - r[0] * s[1]], m = Math.hypot(n[0], n[1], n[2]) || 1;
    a.push(p[0], p[1], p[2], n[0] / m, n[1] / m, n[2] / m);
    if (i < nu && j < nv) { var k = j * (nu + 1) + i; ix.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2); }
  }
  var o = gl.createVertexArray(); gl.bindVertexArray(o);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
  return { o: o, n: ix.length };
}
function pw(x, e) { return (x < 0 ? -1 : 1) * Math.pow(Math.abs(x), e); }
function ball(e) { return mesh(36, 20, function (x, y) { var a = x * 2 * PI, b = (y - .5) * PI, c = pw(cos(b), e); return [c * pw(cos(a), e), pw(sin(b), e), c * pw(sin(a), e)]; }); }
function turn(r) { return mesh(24, 14, function (x, y) { var a = x * 2 * PI, q = r(y); return [q[0] * cos(a), q[1], q[0] * sin(a)]; }); }
function ring(from, to, w) { return mesh(18, 10, function (x, y) { var a = from + (to - from) * x, b = y * 2 * PI, r = 1 + w * cos(b); return [r * cos(a), r * sin(a), w * sin(b)]; }); }
var BALL = ball(1), BOX = ball(.62), TUBE = turn(function (y) { return y < .25 ? [sin(y * 2 * PI), -1 - cos(y * 2 * PI) * 0 + (1 - cos(y * 2 * PI)) * .12 - .12] : y > .75 ? [sin((1 - y) * 2 * PI), .12 - (1 - cos((1 - y) * 2 * PI)) * .12] : [1, -1 + (y - .25) * 2]; }),
  EAR = turn(function (y) { return [Math.pow(1 - y, .75), y]; }), SMILE = ring(PI * 1.14, PI * 1.86, .13), HAPPY = ring(PI * .08, PI * .92, .2),
  HAT = turn(function (y) { return y < .3 ? [1.32 * Math.min(1, y / .12), y < .12 ? 0 : (y - .12) * .4] : [Math.pow(Math.max(0, cos((y - .3) / .7 * PI / 2)), .8) * (y < .36 ? 1.3 - (y - .3) * 5 : 1), .08 + sin((y - .3) / .7 * PI / 2) * .72]; }),
  RIDGE = ring(0, PI, .12), DISC = mesh(24, 1, function (x, y) { return [y * cos(x * 2 * PI), 0, -y * sin(x * 2 * PI)]; });

/* ---------- small matrix kit, column by column ---------- */
function mul(a, b) { var o = new Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
function T(x, y, z) { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]; }
function Z(x, y, z) { return [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]; }
function RX(a) { var c = cos(a), s = sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }
function RY(a) { var c = cos(a), s = sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }
function RZ(a) { var c = cos(a), s = sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
function M() { var m = arguments[0]; for (var i = 1; i < arguments.length; i++) m = mul(m, arguments[i]); return m; }

/* ---------- the body ---------- */
var SHELL = [.74, .93, .91], TEAL = [.25, .72, .7], DARK = [.05, .2, .23], GLASS = [.03, .13, .16], LIT = [.5, 1, .95], WHITE = [1, 1, 1], YELLOW = [1, .77, .16], WOOD = [.72, .47, .26];
var parts = [];
function put(s, m, c, shine, glow, bare) { parts.push([s, m, c, shine || 0, glow || 0, bare]); }
var REST = { y: 0, yaw: 0, tip: 0, lean: 0, hy: 0, hp: 0, hr: 0, lo: .28, ro: .28, ls: 0, rs: 0, le: .35, re: .35, lz: 0, rz: 0, ll: 0, rl: 0, lk: 0, rk: 0, lw: .05, rw: .05, hat: 0, joy: 0, mouth: 0, sq: 1, fly: 1 };
var pose = Object.assign({}, REST), blink = 0;
function limb(at, len, r, c) { put(TUBE, M(at, Z(r, len / 1.12, r)), c, .3); }
function build(t) {
  parts = []; var p = pose, up = p.y + p.fly * (.13 + sin(t * 2) * .05);
  var root = M(T(0, up, 0), RY(p.yaw), RZ(p.tip), RX(p.lean), Z(2 - p.sq, p.sq, 2 - p.sq)), body = M(root, T(0, .74, 0));
  put(BOX, M(body, Z(.35, .35, .27)), SHELL, .4); put(BALL, M(body, T(0, .05, .2), Z(.15, .15, .1)), TEAL, .6); put(BALL, M(body, T(0, .05, .285), Z(.07, .07, .04)), LIT, 0, .9, 1);
  put(BOX, M(body, T(0, -.27, 0), Z(.27, .11, .22)), TEAL, .3); limb(M(root, T(0, 1.17, 0)), .1, .12, DARK);
  [-1, 1].forEach(function (s) {
    var L = s < 0;   // the robot's own right hand is on the left of the screen
    var a = M(body, T(s * .39, .2, 0), RZ(s * (L ? p.lo : p.ro)), RX(-(L ? p.ls : p.rs)));
    put(BALL, M(a, Z(.13, .13, .13)), TEAL, .5); limb(a, .23, .075, DARK);
    var f = M(a, T(0, -.23, 0), RZ(s * (L ? p.lz : p.rz)), RX(-(L ? p.le : p.re)));
    put(TUBE, M(f, T(0, -.03, 0), Z(.11, .19, .11)), SHELL, .4); var h = M(f, T(0, -.27, 0)); put(BALL, M(h, Z(.115, .125, .115)), TEAL, .5);
    if (L && p.hat > .05) { var g = M(h, RX(PI / 2), Z(p.hat, p.hat, p.hat)); put(TUBE, M(g, T(0, .12, 0), Z(.035, .5, .035)), WOOD, .1); put(BOX, M(g, T(0, -.42, 0), Z(.08, .08, .19)), DARK, .8); }
    var l = M(root, T(s * .17, .47, 0), RZ(s * (L ? p.lw : p.rw)), RX(-(L ? p.ll : p.rl))); limb(l, .2, .085, DARK);
    var k = M(l, T(0, -.19, 0), RX(L ? p.lk : p.rk)); put(TUBE, M(k, Z(.115, .16, .115)), SHELL, .4); put(BOX, M(k, T(0, -.21, .05), Z(.14, .085, .2)), TEAL, .5);
  });
  var H = M(root, T(0, 1.68, 0), RY(p.hy), RX(p.hp), RZ(p.hr));
  put(ball9, M(H, Z(.64, .56, .55)), SHELL, .6); put(ball8, M(H, T(0, .03, .2), Z(.51, .31, .4)), GLASS, .9);
  [-1, 1].forEach(function (s) {
    put(EAR, M(H, T(s * .36, .38, 0), RZ(-s * .32), Z(.2, .36, .13)), SHELL, .4); put(EAR, M(H, T(s * .36, .42, .075), RZ(-s * .32), Z(.11, .22, .07)), TEAL, .2, 0, 1);
    put(BALL, M(H, T(s * .64, -.02, 0), Z(.11, .22, .22)), TEAL, .6); put(TUBE, M(H, T(s * .72, .44, -.02), RZ(-s * .12), Z(.024, .36, .024)), DARK, .2, 0, 1); put(BALL, M(H, T(s * .745, .5, -.02), Z(.065, .065, .065)), LIT, .4, .35);
    var e = M(H, T(s * .2, .03, .565), RY(s * .2));
    if (p.joy > .5) put(HAPPY, M(e, T(0, -.05, .03), Z(.1, .11, .08)), LIT, 0, 1, 1);
    else { var o = Math.max(.08, 1 - blink); put(BALL, M(e, Z(.105, .135 * o, .035)), LIT, 0, .95, 1); put(BALL, M(e, T(0, -.012 * o, .022), Z(.062, .085 * o, .025)), [.04, .33, .36], 0, .8, 1); if (o > .5) put(BALL, M(e, T(.03, .045, .045), Z(.027, .03, .015)), WHITE, 0, 1, 1); }
  });
  if (p.mouth > .06) put(BALL, M(H, T(0, -.385, .43), RX(.55), Z(.085, .02 + p.mouth * .06, .03)), DARK, 0, .4, 1); else put(SMILE, M(H, T(0, -.31, .475), RX(.62), Z(.11, .09, .1)), DARK, 0, .4, 1);
  if (p.hat > .05) { var q = M(H, T(0, .33, 0), Z(.47 * p.hat, .5 * p.hat, .47 * p.hat)); put(HAT, q, YELLOW, .6); put(RIDGE, M(q, T(0, .1, 0), RY(PI / 2), Z(.98, .72, 1)), YELLOW, .5, 0, 1); }
  return up;
}
var ball9 = ball(.88), ball8 = ball(.8);

/* ---------- activities: what the body aims for at t seconds ---------- */
function wave01(t, f) { return .5 + .5 * sin(t * f); }
var ACT = {
  wave: [2.8, function (p, t) { p.lo = 1.85; p.lz = .3 + sin(t * 11) * .45; p.ls = -.1; p.le = 0; p.hr = .12; p.tip = -.04; p.joy = 1; }],
  jump: [2.4, function (p, t) { var k = t % .8 / .8, j = Math.max(0, sin((k - .25) / .75 * PI)); if (k < .25) j = 0; p.fly = 0; p.y = j * .26; p.sq = k < .25 ? 1 - sin(k * 4 * PI) * .13 : 1 + j * .05; p.lo = p.ro = .4 + j * 1.55; p.lk = p.rk = j * .9; p.ll = p.rl = j * .5; p.joy = 1; }],
  dance: [5, function (p, t) { var b = t * 7; p.fly = 0; p.y = Math.abs(sin(b)) * .07; p.tip = sin(b) * .12; p.yaw = sin(b / 2) * .55; p.hr = -sin(b) * .2; p.lo = 1.5 + sin(b) * .9; p.ro = 1.5 - sin(b) * .9; p.lz = p.rz = .7; p.le = p.re = 0; p.ll = Math.max(0, sin(b)) * .6; p.rl = Math.max(0, -sin(b)) * .6; p.lk = p.ll * 1.5; p.rk = p.rl * 1.5; p.joy = 1; }],
  spin: [1.7, function (p, t) { var k = Math.min(1, t / 1.3); k = k * k * (3 - 2 * k); p.yaw = k * 2 * PI; p.y = sin(k * PI) * .2; p.lo = p.ro = .3 + sin(k * PI) * 1.2; p.joy = 1; }],
  exercise: [4.2, function (p, t) { var j = wave01(t, 7.5); p.fly = 0; p.y = Math.abs(sin(t * 7.5)) * .12; p.lo = p.ro = .25 + j * 1.75; p.lw = p.rw = .03 + j * .4; p.le = p.re = .1; }],
  build: [5, function (p, t) { var j = wave01(t, 8); p.hat = 1; p.fly = 0; p.yaw = .5; p.lo = .75; p.ls = .15 + j * .85; p.le = .45 + j * .55; p.ro = .5; p.rs = .5; p.re = .9; p.lean = .08 - j * .05; p.hp = .16; p.y = 0; }],
  look: [3.4, function (p, t) { p.hy = sin(t * 1.9) * .75; p.hp = -.08; p.ro = .55; p.rs = 1.75; p.re = 1.5; p.rz = -.5; }],
  walk: [7, function (p, t) {   // out to the left, a turn, and back
    var s = t < .4 ? 0 : t < 3 ? (t - .4) / 2.6 : t < 3.7 ? 1 : t < 6.3 ? 1 - (t - 3.7) / 2.6 : 0, go = t > .4 && t < 3 || t > 3.7 && t < 6.3, b = t * 9;
    side = -s * (innerWidth > 820 ? 110 : 80); p.fly = 0; p.yaw = t < .2 || t > 6.4 ? 0 : t < 3.2 ? -1.15 : 1.15;
    if (go) { p.ll = sin(b) * .6; p.rl = -p.ll; p.lk = Math.max(0, -cos(b)) * .8; p.rk = Math.max(0, cos(b)) * .8; p.ls = -sin(b) * .7; p.rs = -p.ls; p.y = Math.abs(cos(b)) * .04; p.tip = 0; }
  }],
  think: [1e9, function (p, t) { p.ro = .25; p.rs = 1.5; p.re = 1.75; p.rz = -.5; p.hr = -.14; p.hp = -.14; p.hy = sin(t * 1.4) * .3; p.tip = sin(t * 1.4) * .03; }],
  talk: [3.2, function (p, t) { p.mouth = Math.abs(sin(t * 9)) * (.6 + .4 * sin(t * 3.7)); p.lo = .5 + wave01(t, 4) * .4; p.ro = .5 + wave01(t, 3.1) * .4; p.le = p.re = 1.1; p.ls = p.rs = .35; p.hp = sin(t * 5) * .06; }]
};
var TURN = ['walk', 'dance', 'build', 'jump', 'look', 'exercise', 'spin', 'wave'], nth = 0;
var act = '', at = 0, side = 0, shown = 0, next = 2.5, rest = false, hover = false, gx = 0, gy = 0, now = 0, last = 0, asked = false, blinkAt = 2;
try { rest = localStorage.getItem('robotRest') === '1'; } catch (x) {}
function quiet() { return less.matches || rest; }
function play(a) { if (!ACT[a]) return; if (act === 'spin') pose.yaw = 0; act = a; at = 0; if (a !== 'walk') side = 0; wake(); }
function stop() { if (act === 'spin') pose.yaw -= 2 * PI; act = ''; side = 0; next = now + 3.5 + Math.random() * 3; }

/* ---------- drawing ---------- */
var FOV = .3, EYE = [0, 1.32, 10.2], V, W = 0, HH = 0;
function size() {
  var d = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d); if (!w || !h) return false;
  if (w !== W || h !== HH) { cv.width = W = w; cv.height = HH = h; var f = 1 / Math.tan(FOV / 2), n = 5, r = 16; V = mul([f * h / w, 0, 0, 0, 0, f, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0], T(-EYE[0], -EYE[1], -EYE[2])); }
  return true;
}
function draw(t) {
  if (!size()) return; var up = build(t);
  gl.viewport(0, 0, W, HH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(u.V, false, V); gl.uniform3fv(u.eye, EYE); gl.uniform2f(u.px, 2 / W, 2 / HH);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1f(u.edge, 0); gl.uniform1f(u.soft, .85); gl.uniform1f(u.glow, .75 - up * .7); gl.uniform3f(u.C, .43, .89, .84); gl.uniformMatrix4fv(u.M, false, M(T(0, -.06, 0), Z(.85, 1, .85))); gl.bindVertexArray(DISC.o); gl.drawElements(gl.TRIANGLES, DISC.n, gl.UNSIGNED_SHORT, 0);
  gl.uniform1f(u.soft, 0); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  for (var pass = 0; pass < 2; pass++) {
    if (pass) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); }
    gl.uniform1f(u.edge, pass ? 0 : 1.1 * HH / 136);
    parts.forEach(function (q) { if (!pass && q[5]) return; gl.uniformMatrix4fv(u.M, false, q[1]); gl.uniform3fv(u.C, q[2]); gl.uniform1f(u.shine, q[3]); gl.uniform1f(u.glow, q[4]); gl.bindVertexArray(q[0].o); gl.drawElements(gl.TRIANGLES, q[0].n, gl.UNSIGNED_SHORT, 0); });
  }
}
function step(dt) {
  now += dt; var p = Object.assign({}, REST), k = 1 - Math.exp(-dt * 13), open = fab.getAttribute('aria-expanded') === 'true';
  if (!act && now > next && !open) play(TURN[nth++ % TURN.length]);
  if (act) { if (!(act === 'walk' && hover)) at += dt; if (at > ACT[act][0]) stop(); else if (!(act === 'walk' && hover)) ACT[act][1](p, at); }
  if (!act || act === 'talk' || act === 'wave') { p.hy += gx * .5; p.hp += gy * .3; p.yaw += gx * .22; }
  if (!act) { p.lo += sin(now * 2) * .05; p.ro += sin(now * 2) * .05; }
  for (var n in p) pose[n] += (p[n] - pose[n]) * k;
  if (act === 'spin') pose.yaw = p.yaw;
  if (now > blinkAt + .16) blinkAt = now + 2 + Math.random() * 3; blink = now > blinkAt ? sin((now - blinkAt) / .16 * PI) : 0;
  shown += (side - shown) * Math.min(1, dt * 14); fab.style.setProperty('--walk', shown.toFixed(1) + 'px');
}
function still() { Object.assign(pose, REST); ACT.wave[1](pose, .1); pose.yaw = .12; blink = 0; act = ''; side = shown = 0; fab.style.setProperty('--walk', '0px'); draw(.4); }
var id = 0, away = false;
function loop(ms) {
  id = 0; if (quiet()) return still(); if (document.hidden || away) { last = 0; return; }
  if (ms - last >= (act ? 15 : 30)) { var dt = last ? Math.min(.05, (ms - last) / 1000) : .016; last = ms; step(dt); draw(now); }
  id = requestAnimationFrame(loop);
}
function wake() { if (!id) { last = 0; id = requestAnimationFrame(loop); } }

fab.insertBefore(cv, fab.firstChild); fab.classList.add('is3d');
document.addEventListener('visibilitychange', wake); less.addEventListener('change', wake);
new ResizeObserver(function () { if (quiet()) still(); else wake(); }).observe(cv);
if (window.IntersectionObserver) new IntersectionObserver(function (e) { away = !e[e.length - 1].isIntersecting; wake(); }).observe(fab);
cv.addEventListener('webglcontextlost', function () { fab.classList.remove('is3d'); cv.remove(); cancelAnimationFrame(id); id = 1; });
addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; var r = fab.getBoundingClientRect(); gx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 500)); gy = Math.max(-1, Math.min(1, (e.clientY - r.top - 40) / 400)); }, { passive: true });
fab.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'mouse') return; hover = true; if (!act && !quiet()) play('wave'); });
fab.addEventListener('pointerleave', function () { hover = false; });
fab.addEventListener('focus', function () { if (fab.matches(':focus-visible')) hover = true; }); fab.addEventListener('blur', function () { hover = false; });
window.robot = {
  moves: TURN, play: function (a) { if (!quiet()) play(a || TURN[nth++ % TURN.length]); }, think: function () { if (!quiet()) play('think'); }, talk: function () { if (!quiet()) play('talk'); }, end: stop,
  resting: function () { return rest; }, calm: function (v) { rest = v; try { localStorage.setItem('robotRest', v ? '1' : '0'); } catch (x) {} if (!v) play('jump'); else wake(); },
  now: function () { return act; }, pose: function (a, t) { cancelAnimationFrame(id); id = 1; Object.assign(pose, REST); if (a) ACT[a][1](pose, t); draw(t); }
};
wake();
})();
