{
const R = Rules, $ = id => document.getElementById(id), KEY = 'backgammon-v1';
const die = Dice.roll;
const COLOR = ['白', '赤'];

let G, sel = null, dests = new Map(), anim = null, asking = false, rolling = false;

// phase: opening（先手決め） → roll → move → … → over
const freshGame = () => ({
  board: R.initial(), turn: 0, phase: 'opening', opening: null, roll: [], dice: [], undo: [], winner: null
});
function save() { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch {} }
function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
// 得点つきだった前の版の保存データも読めるようにする
function restore(d) {
  if (!d?.board) return freshGame();
  const g = freshGame();
  for (const k in g) if (d[k] !== undefined) g[k] = d[k];
  if (d.phase === 'double') g.phase = 'roll';
  if (d.result) g.winner = d.result.winner;
  return g;
}

/* ---- 進行 ---- */
const legal = () => (!rolling && G.phase === 'move' && G.dice.length ? R.legalMoves(G.board, G.turn, G.dice) : []);
const expand = r => (r[0] === r[1] ? [r[0], r[0], r[0], r[0]] : [...r]);

function select(from) {
  sel = from;
  dests = from === null ? new Map() : R.destinations(G.board, G.turn, G.dice, from);
}
function autoSelect() {
  const bar = R.barOf(G.turn);
  select(legal().some(m => m.from === bar) ? bar : null);
}
function startMove(roll) {
  Object.assign(G, { roll, dice: expand(roll), phase: 'move', undo: [] });
  autoSelect();
}
function play(path) {
  const from = spot(sel, G.turn);
  G.undo.push({ board: G.board, dice: G.dice });
  for (const m of path) {
    G.board = R.apply(G.board, G.turn, m);
    G.dice = R.without(G.dice, m.die);
  }
  anim = { from, to: path.at(-1).to, player: G.turn };
  if (G.board.off[G.turn] === 15) { Object.assign(G, { phase: 'over', winner: G.turn, undo: [] }); select(null); }
  else autoSelect();
}
const acts = {
  open() {
    const r = [die(), die()];
    G.opening = r;
    if (r[0] !== r[1]) { G.turn = r[0] > r[1] ? 0 : 1; startMove(r); }
  },
  roll() { G.opening = null; startMove([die(), die()]); },
  undo() { const u = G.undo.pop(); G.board = u.board; G.dice = u.dice; autoSelect(); },
  end() { tilt = [0, 0]; Object.assign(G, { turn: 1 - G.turn, phase: 'roll', roll: [], dice: [], undo: [], opening: null }); select(null); },
  next() { G = freshGame(); select(null); },
  ask() { asking = true; },
  home() { location.href = '../index.html'; },
  cancel() {}
};

/* ---- 寸法（画面の縦横比に合わせて layout() が決める） ---- */
const FR = 14, BAR = 64, TRAY = 74, GAP = 10, BAND = 58;
let W = 900, H = 560, COL = 60, RAD = 27;
function layout() {
  const el = $('board'), ratio = (el.clientWidth || 16) / (el.clientHeight || 10);
  if (ratio > 900 / 560) { H = 560; W = H * ratio; } else { W = 900; H = W / ratio; }
  COL = (W - FR * 2 - BAR - GAP - TRAY) / 12;
  RAD = Math.min(34, COL / 2 - 2);
}
const barX = () => FR + COL * 6 + BAR / 2, trayX = () => W - FR - TRAY;
const colX = c => FR + COL * c + COL / 2 + (c > 5 ? BAR : 0);
const isTop = i => i > 11;
const ptX = i => colX(isTop(i) ? i - 12 : 11 - i);
const triLen = () => H / 2 - FR - BAND;

// 積み重なった駒 k 番目の中心
function stackY(i, k, n) {
  const step = Math.min(RAD * 2, (triLen() - RAD * 2) / Math.max(1, n - 1));
  const d = FR + RAD + k * step;
  return isTop(i) ? d : H - d;
}
const barY = (p, k) => H / 2 + (p === 0 ? 1 : -1) * (RAD + 8 + k * 30);
const offY = (p, k) => (p === 0 ? H - FR - 12 - k * 12.5 : FR + 12 + k * 12.5);
// 一番上の駒の位置
function spot(at, p) {
  if (at === R.barOf(p)) return [barX(), barY(p, G.board.bar[p] - 1)];
  if (at === R.offOf(p)) return [trayX() + TRAY / 2, offY(p, G.board.off[p] - 1)];
  const n = R.own(G.board, p, at);
  return [ptX(at), stackY(at, n - 1, n)];
}

/* ---- 部品 ---- */
const FILL = [['#fff4da', '#d8bd8c', '#fffdf5'], ['#c9303c', '#7f1522', '#ea6a6c']];
const INK = ['#3b0f1c', '#fff'];
function checker(x, y, p, cls = '', lit = false) {
  const [f, e, l] = FILL[p], q = RAD - 7;
  return `<g class="${cls}"><circle cx="${x + 2}" cy="${y + 4}" r="${RAD}" fill="#0005"/>
  <circle cx="${x}" cy="${y}" r="${RAD - 1}" fill="${f}" stroke="${e}" stroke-width="2"/>
  <circle cx="${x}" cy="${y}" r="${RAD - 10}" fill="none" stroke="${e}" stroke-width="2.5"/>
  <path d="M${x - q * .9} ${y - q * .43}A${q} ${q} 0 0 1 ${x + q * .2} ${y - q * .98}" fill="none" stroke="${l}" stroke-width="3" stroke-linecap="round"/>
  ${lit ? `<circle cx="${x}" cy="${y}" r="${RAD - 2}" fill="none" stroke="#ffb300" stroke-width="7"/>` : ''}</g>`;
}
const DIE = [[...FILL[0].slice(0, 2), INK[0]], [...FILL[1].slice(0, 2), INK[1]]];
const faceSvg = (v, p) => Dice.face(v, DIE[p]);
const dieSvg = (x, v, p, used, deg) => Dice.still(x, H / 2, v, DIE[p], used, deg);
let tilt = [0, 0]; // 2個のサイコロが止まった角度
const diceX = () => barX() + BAR / 2 + COL * 3;
// 振った直後の2個: [x, 目, 色]。先手決めは白と赤を1個ずつ
const pair = () => (G.opening || G.roll).map((v, k) => [diceX() + (k ? 45 : -45), v, G.opening ? k : G.turn]);
function drawDice() {
  if (rolling) return '<g id="rolling"></g>';
  if (G.phase === 'opening') return G.opening ? pair().map(([x, v, p], k) => dieSvg(x, v, p, false, tilt[k])).join('') : '';
  if (!G.roll.length) return '';
  const all = expand(G.roll), left = [...G.dice];
  if (all.length === 4) return all.map((v, k) => dieSvg(diceX() + (k - 1.5) * 78, v, G.turn, k < 4 - left.length)).join('');
  return all.map((v, k) => {
    const j = left.indexOf(v);
    if (j >= 0) left.splice(j, 1);
    return dieSvg(diceX() + (k ? 45 : -45), v, G.turn, j < 0, tilt[k]);
  }).join('');
}
// 盤の中央のボタン。文字でなく絵で示す（label は読み上げ用）
const at = (x, y, inner, more = '') => `<g transform="translate(${x} ${y})${more}">${inner}</g>`;
const line = (d, color, w = 8) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const DARK = '#3b0f1c';
const ICON = {
  die: p => at(0, 0, faceSvg(5, p), ' rotate(-10)'),
  // 先手決め用。左半分が白、右半分が赤
  both: () => at(0, 0, `${faceSvg(5, 0)}<clipPath id="half"><path d="M0 -33H33V33H0Z"/></clipPath><g clip-path="url(#half)">${faceSvg(5, 1)}</g>`, ' rotate(-10)'),
  undo: () => line('M-22 -10H8a17 17 0 0 1 0 34H-12M-8 -25L-23 -10L-8 5', '#102c47'),
  again: () => line('M20 -9a22 22 0 1 0 0 18M23 -25v17h-17', DARK),
  home: () => line('M-25 -1L0 -24L25 -1M-17 -6V22H17V-6', '#102c47'),
  close: () => line('M-17 -17L17 17M17 -17L-17 17', '#102c47'),
  piece: p => at(0, 0, checker(0, 0, p), ` scale(${28 / RAD})`),
  check: () => line('M-24 2L-7 19L25 -17', DARK, 11),
  stop: () => `<circle r="25" fill="#fff" stroke="#c9303c" stroke-width="8"/>` + line('M-17 -17L17 17', '#c9303c'),
  star: () => `<path d="${Array.from({ length: 10 }, (_, k) => { const r = k % 2 ? 13 : 30, t = Math.PI * (k / 5 - .5); return (k ? 'L' : 'M') + (r * Math.cos(t)).toFixed(1) + ' ' + (r * Math.sin(t)).toFixed(1); }).join('')}Z" fill="#fff" stroke="${DARK}" stroke-width="4" stroke-linejoin="round"/>`
};
// 赤の人は盤の上側に座るので、赤に見せるものは180度回す
const facing = () => (G.phase === 'over' ? G.winner : G.phase === 'opening' ? 0 : G.turn);
const face = (p, x, y, svg) => (p ? `<g transform="rotate(180 ${x} ${y})">${svg}</g>` : svg);
function button(act, label, x, w, icons, fill = '#ffd83d') {
  const y = H / 2;
  return `<g data-act="${act}" role="button" tabindex="0" aria-label="${label}"><rect x="${x - w / 2}" y="${y - (facing() ? 52 : 40)}" width="${w}" height="92" rx="46" fill="#0005"/>
  <rect class="hit" x="${x - w / 2}" y="${y - 46}" width="${w}" height="92" rx="46" fill="${fill}"/>
  <g aria-hidden="true">${icons.map(([dx, svg]) => at(x + dx, y, svg)).join('')}</g></g>`;
}
function drawButtons(any) {
  if (rolling) return '';
  const cx = FR + COL * 3, sub = '#8fc0e6';
  if (asking) return button('home', 'ホームに戻る', cx - 120, 108, [[0, ICON.home()]], sub) + button('next', '最初からやり直す', cx, 108, [[0, ICON.again()]]) + button('cancel', '続ける', cx + 120, 108, [[0, ICON.close()]], sub);
  if (G.phase === 'opening') return button('open', G.opening ? '同じ目なのでもう一度振る' : '先手を決める', cx, 130, [[0, ICON.both()]]);
  if (G.phase === 'roll') return button('roll', 'サイコロを振る', cx, 130, [[0, ICON.die(G.turn)]]);
  if (G.phase === 'over') return button('next', `${COLOR[G.winner]}の勝ち。もう一局`, cx, 270, [[-82, ICON.star()], [-8, at(0, 0, ICON.piece(G.winner), ' scale(1.25)')], [78, ICON.again()]]);
  if (!G.undo.length) return any ? '' : button('end', '動ける駒がないので交代', cx, 190, [[-42, ICON.stop()], [40, ICON.check()]]);
  const undo = x => button('undo', '1手戻す', x, 100, [[0, ICON.undo()]], sub);
  return any ? undo(cx) : undo(cx - 72) + button('end', '交代', cx + 58, 130, [[0, ICON.check()]]);
}

/* ---- 盤の描画 ---- */
function draw() {
  layout();
  const b = G.board, movable = new Set(legal().map(m => m.from)), T = triLen(), mid = H / 2, bx = barX(), tx = trayX();
  let s = `<rect width="${W}" height="${H}" fill="#7a4326"/>`;
  for (const x of [FR, bx + BAR / 2]) s += `<rect x="${x}" y="${FR}" width="${COL * 6}" height="${H - FR * 2}" fill="#1b456d"/><rect x="${x}" y="${FR}" width="${COL * 6}" height="6" fill="#0004"/>`;
  s += `<path d="M${bx} 0V${H}" stroke="#4f2814" stroke-width="3"/>`;
  for (const p of [1, 0]) {
    const y = p ? FR : mid + 36, h = mid - 36 - FR, at = R.offOf(p), on = dests.has(at) && p === G.turn;
    s += `<g ${on ? `data-at="${at}" role="button" tabindex="0"` : ''} aria-label="${COLOR[p]}のゴール ${b.off[p]}個"><rect class="hit" x="${tx}" y="${y}" width="${TRAY}" height="${h}" rx="8" fill="${on ? '#ffd83d' : '#43200f'}"/>
    ${Array.from({ length: b.off[p] }, (_, k) => `<rect x="${tx + 6}" y="${offY(p, k) - 6}" width="${TRAY - 12}" height="11.5" rx="4" fill="${FILL[p][0]}" stroke="${FILL[p][1]}" stroke-width="2"/>`).join('')}</g>`;
  }
  if (!asking && !rolling) s += `<g data-act="ask" role="button" tabindex="0" aria-label="メニュー"><rect class="hit" x="${tx}" y="${mid - 31}" width="${TRAY}" height="62" rx="18" fill="#a4633a"/>
    ${at(tx + TRAY / 2, mid, line('M-17 -13H17M-17 0H17M-17 13H17', '#ffe9c8', 5))}</g>`;
  for (let i = 0; i < 24; i++) {
    const x = ptX(i), top = isTop(i), y0 = top ? FR : H - FR, y1 = top ? FR + T : H - FR - T, w = COL / 2 - 2;
    const p = b.points[i] > 0 ? 0 : 1, n = Math.abs(b.points[i]);
    const go = dests.has(i), can = movable.has(i);
    s += `<g ${go || can ? `data-at="${i}" role="button" tabindex="0"` : ''} aria-label="${i + 1}番 ${n ? COLOR[p] + n + '個' : '空き'}${go ? ' ここへ動かせます' : ''}">
    <rect class="hit" x="${x - COL / 2}" y="${top ? FR : mid + BAND - 4}" width="${COL}" height="${T + 4}" fill="transparent"/>
    <path d="M${x - w} ${y0}L${x} ${y1}L${x + w} ${y0}Z" fill="${go ? '#ffd83d' : i % 2 ? '#d0a765' : '#4f86b0'}"/>`;
    for (let k = 0; k < n; k++) {
      const last = k === n - 1;
      s += checker(x, stackY(i, k, n), p, last && anim?.to === i ? 'moving' : '', last && can && (sel === null || sel === i));
    }
    if (go) s += `<circle cx="${x}" cy="${stackY(i, Math.max(0, n - 1), n)}" r="12" fill="#fff" stroke="#3b0f1c" stroke-width="4"/>`;
    else if (n > 5) s += face(p, x, stackY(i, n - 1, n), `<text x="${x}" y="${stackY(i, n - 1, n)}" font-size="25" fill="${INK[p]}"${n === 6 || n === 9 ? ' text-decoration="underline"' : ''}>${n}</text>`);
    s += '</g>';
  }
  for (const p of [0, 1]) if (b.bar[p]) {
    const at = R.barOf(p), can = movable.has(at) && p === G.turn;
    s += `<g ${can ? `data-at="${at}" role="button" tabindex="0"` : ''} aria-label="バー ${COLOR[p]}${b.bar[p]}個">${Array.from({ length: Math.min(7, b.bar[p]) }, (_, k, m = Math.min(7, b.bar[p])) => checker(bx, barY(p, k), p, '', can && k === m - 1)).join('')}</g>`;
  }
  const svg = $('board');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = s + drawDice() + face(facing(), FR + COL * 3, mid, drawButtons(movable.size));
  const el = svg.querySelector('.moving');
  if (el && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const [x, y] = spot(anim.to, anim.player);
    svg.append(el.parentNode); // 手前に出す
    el.animate([{ transform: `translate(${anim.from[0] - x}px,${anim.from[1] - y}px)` }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }
  anim = null;
  if (!rolling) $('status').textContent = G.phase === 'over' ? `${COLOR[G.winner]}の勝ちです` : G.phase === 'opening' ? '先手を決めてください' : `${COLOR[G.turn]}の番です${G.phase === 'move' ? `。出た目は${G.roll.join('と')}` : ''}`;
}

/* ---- サイコロを転がす ---- */
function rollDice(done) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) { tilt = [0, 0]; draw(); done?.(); return; }
  rolling = true;
  select(null);
  const dice = pair().map(([, v, p], k) => {
    const side = p === 0 ? 1 : -1; // 白は下側、赤は上側から投げる
    // 進む向き＝止まったときの傾き
    return Dice.thrown(v, DIE[p], -side * (3 + Math.random() * 8), Math.max(5, Math.round((COL * 6 + BAR) / Dice.SIZE)) + Math.random() * .8, 1450 - k * 130);
  });
  tilt = dice.map(d => d.deg);
  draw();
  const began = performance.now();
  const frame = now => {
    const t = Math.max(0, now - began);
    const goal = pair();
    $('rolling').innerHTML = dice.map((d, k) => Dice.frame(d, t, goal[k][0], H / 2)).join('');
    if (t < dice[0].time + 200) { requestAnimationFrame(frame); return; }
    rolling = false;
    if (G.phase === 'move') autoSelect();
    draw();
    done?.();
  };
  requestAnimationFrame(frame);
}

/* ---- 操作 ---- */
function press(g, done) {
  if (rolling) return;
  const act = g.dataset.act;
  if (act) { asking = false; acts[g.dataset.act](); }
  else {
    const at = +g.dataset.at;
    asking = false;
    if (dests.has(at)) play(dests.get(at));
    else select(at === sel || !legal().some(m => m.from === at) ? null : at);
  }
  save();
  if (act === 'open' || act === 'roll') rollDice(done); else { draw(); done?.(); }
}
$('board').addEventListener('click', e => {
  const g = e.target.closest('[role=button]');
  if (g) press(g);
  else if (sel !== null && !rolling) { autoSelect(); draw(); }
});
$('board').addEventListener('keydown', e => {
  const g = e.target.closest('[role=button]');
  if (!g || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  const q = s => $('board').querySelector(s);
  press(g, () => ((g.dataset.at && q(`[data-at="${g.dataset.at}"]`)) || q('[data-at]') || q('[data-act]:not([data-act=ask])'))?.focus());
});

function start(data) {
  G = restore(data?.board ? data : load());
  autoSelect();
  draw();
  const ro = new ResizeObserver(draw);
  ro.observe($('board'));
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => G);
if (hot?.ready) hot.ready(start); else start(hot?.data);
}
