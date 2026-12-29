/* The start page picture: a footbridge whose cable force is worked out live. */
const BR = { L: 120, dead: 2, person: .7, allow: 800 }; // m, kN/m, kN each, kN for the cable group
function bridgeForces(sag, people) { return E.cable({ L: BR.L, sag, w: BR.dead + BR.person * people / BR.L }); }
function scene(w, h, top, sag, people) {
  const x1 = w * (w < 700 ? .1 : .13), x2 = w - x1, span = x2 - x1, k = Math.max(span / BR.L, 5.2), yT = top, yD = yT + 12 * k + 26, mid = w / 2, r = bridgeForces(sag, people), over = r.T > BR.allow;
  const cab = t => yT + 4 * sag * k * t * (1 - t), deck = t => yD + 16 * t * (1 - t); let s = '';
  s += `<defs><linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s1"/><stop offset="1" class="s2"/></linearGradient><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="r1"/><stop offset="1" class="r2"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#gs)"/>`;
  // Snow range, lit from the left
  const by = yD + 20, u = Math.min(w, 1500), peak = (x, H, W) => { const t = by - H; return `<path class="snow" d="M${x - W} ${by}L${x - W * .55} ${by - H * .42}L${x - W * .38} ${by - H * .5}L${x} ${t}L${x + W * .3} ${by - H * .62}L${x + W * .5} ${by - H * .5}L${x + W} ${by}Z"/><path class="shade" d="M${x} ${t}L${x + W * .3} ${by - H * .62}L${x + W * .5} ${by - H * .5}L${x + W} ${by}H${x + W * .1}L${x - W * .06} ${by - H * .3}L${x + W * .1} ${by - H * .5}L${x - W * .04} ${by - H * .72}Z"/>`; };
  const ph = w < 700 ? yD - top + 20 : (yD - 70);
  s += peak(w * .98, ph * .62, u * .2) + peak(w * .62, ph * .52, u * .19) + peak(w * .8, ph * .95, u * .24) + peak(w * .3, ph * (w < 700 ? .7 : .34), u * .22) + peak(w * .06, ph * (w < 700 ? .5 : .28), u * .2);
  // Hills with terraces
  s += `<path class="hill1" d="M0 ${yD - 40}C${w * .15} ${yD - 80} ${w * .28} ${yD - 10} ${w * .42} ${yD + 14}S${w * .7} ${yD - 34} ${w * .82} ${yD - 52}S${w * .95} ${yD - 60} ${w} ${yD - 70}V${h}H0Z"/><path class="hill2" d="M0 ${yD + 22}C${w * .2} ${yD - 6} ${w * .33} ${yD + 60} ${mid} ${yD + 74}S${w * .8} ${yD + 4} ${w} ${yD + 10}V${h}H0Z"/>`;
  for (let i = 0; i < 4; i++) s += `<path class="terr" d="M${w * .66 + i * 14} ${yD + 58 + i * 13}C${w * .76} ${yD + 34 + i * 13} ${w * .86} ${yD + 22 + i * 14} ${w} ${yD + 26 + i * 14}M0 ${yD + 38 + i * 14}C${w * .14} ${yD + 24 + i * 13} ${w * .24} ${yD + 44 + i * 12} ${w * .34 - i * 12} ${yD + 66 + i * 12}"/>`;
  // River in the gorge
  s += `<path fill="url(#gr)" d="M${mid - w * .05} ${yD + 78}C${mid + w * .06} ${yD + 96} ${mid - w * .1} ${yD + 118} ${w * .24} ${h}H${w * .8}C${mid + w * .16} ${yD + 130} ${mid + w * .16} ${yD + 98} ${mid + w * .03} ${yD + 78}Z"/>`;
  for (let i = 0; i < 6; i++) s += `<path class="foam" d="M${mid - 60 + i * 31 - i * i * 6} ${yD + 112 + i * 14}q18 -7 36 0t36 0"/>`;
  // Cliffs carrying the towers
  const cl = (m, f) => `<g transform="${f ? `translate(${w} 0) scale(-1 1)` : ''}"><path class="rock" d="M0 ${yD - 6}L${x1 * .5} ${yD - 2}L${x1 + 12} ${yD + 4}L${x1 + 22} ${yD + 34}L${x1 + 10} ${yD + 62}L${x1 + 46} ${yD + 104}L${x1 + 38} ${h}H0Z"/><path class="rock2" d="M${x1 + 12} ${yD + 4}L${x1 + 22} ${yD + 34}L${x1 + 10} ${yD + 62}L${x1 + 46} ${yD + 104}L${x1 + 38} ${h}H${x1 - 6}L${x1 + 6} ${yD + 96}L${x1 - 22} ${yD + 58}L${x1 - 4} ${yD + 30}Z"/><path class="grass" d="M0 ${yD - 14}C${x1 * .4} ${yD - 16} ${x1 * .8} ${yD - 4} ${x1 + 14} ${yD + 3}L${x1 + 8} ${yD + 11}C${x1 * .7} ${yD + 6} ${x1 * .4} ${yD + 4} 0 ${yD + 6}Z"/></g>`;
  s += cl(1) + cl(1, 1);
  // Cables, hangers, deck
  const N = 40, C = [], D = []; for (let i = 0; i <= N; i++) { C.push([x1 + span * i / N, cab(i / N)]); D.push([x1 + span * i / N, deck(i / N)]); }
  s += `<path class="stay" d="M${x1} ${yT}L${x1 * .12} ${yD - 10}M${x2} ${yT}L${w - x1 * .12} ${yD - 10}"/>`;
  C.forEach((c, i) => { if (i && i < N) s += `<line class="hang" x1="${c[0]}" y1="${c[1]}" x2="${D[i][0]}" y2="${D[i][1]}"/>`; });
  s += line(x1, yT, x2, yT, 'chord') + poly(C, over ? 'cable over' : 'cable');
  // Prayer flags on the hand rail
  const nf = Math.floor(span / 13), fl = ['#2f6fc1', '#ffffff', '#d3263c', '#2f9a55', '#f3c431']; for (let i = 1; i < nf; i++) { const t = i / nf, x = x1 + span * t, y = deck(t) - 19 + (i % 5 ? 1 : 0); s += `<rect x="${x - 4.5}" y="${y}" width="9" height="8" fill="${fl[i % 5]}" transform="skewX(0)"/>`; }
  s += poly(D.map(d => [d[0], d[1] - 19]), 'rail');
  const n = Math.round(people / 5), cols = ['#c8213b', '#f2b632', '#235f9c', '#7a2f63', '#e9e3d6', '#11484f']; for (let i = 0; i < n; i++) { const t = (i + 1) / (n + 1), x = x1 + span * t, y = deck(t), z = i % 3; s += `<g transform="translate(${x.toFixed(1)} ${(y - 1).toFixed(1)})"><path class="leg" d="M-1 -9L-${2 + z} 0M1 -9L${3} 0"/><path d="M-3.6 -18Q0 -20.5 3.6 -18L3.2 -8H-3.2Z" fill="${cols[i * 5 % 6]}"/><circle cy="-22.5" r="3.1" class="head"/>${z === 1 ? '<path d="M-7 -19L-3 -18V-10H-6.5Z" class="pack"/>' : ''}</g>`; }
  s += poly([...D, ...D.slice().reverse().map(d => [d[0], d[1] + 6])], 'plank', 1);
  // Towers
  [x1, x2].forEach(x => { s += `<path class="tower" d="M${x - 8} ${yD + 6}L${x - 5} ${yT - 7}H${x + 5}L${x + 8} ${yD + 6}Z"/><path class="tower2" d="M${x + 1} ${yT - 7}H${x + 5}L${x + 8} ${yD + 6}H${x + 2}Z"/>` + rect(x - 9, yT - 9, 18, 5, 'cap'); });
  s += line(mid, yT + 3, mid, cab(.5) - 3, 'sagl') + text(mid + 9, (yT + cab(.5)) / 2 + 5, `sag ${fmt(sag, 1)} m`, 'start', 'lab');
  s += text(x1 + 16, yT - 12, `${fmt(r.T, 0)} kN in the cables`, 'start', over ? 'lab bad' : 'lab') + (w > 560 ? text(x2 - 16, yT - 12, `span ${BR.L} m`, 'end', 'lab') : '');
  return svg(w, h, s, `Footbridge of ${BR.L} m span with ${people} people on it`);
}
