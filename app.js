{
const R = Rules, $ = id => document.getElementById(id), KEY = 'backgammon-v1';
const die = () => { // 偏りのない1〜6
  const a = new Uint8Array(1);
  do crypto.getRandomValues(a); while (a[0] >= 252);
  return a[0] % 6 + 1;
};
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
  end() { Object.assign(G, { turn: 1 - G.turn, phase: 'roll', roll: [], dice: [], undo: [], opening: null }); select(null); },
  next() { G = freshGame(); select(null); },
  ask() { asking = true; },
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
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const pipsSvg = (x, v, p) => PIPS[v].map(k => `<circle cx="${x + (k % 3 - 1) * 18}" cy="${H / 2 + (Math.floor(k / 3) - 1) * 18}" r="6.5" fill="${INK[p]}"/>`).join('');
function dieSvg(x, v, p, used) {
  const y = H / 2;
  return `<g class="die" opacity="${used ? .35 : 1}"><rect x="${x - 32}" y="${y - 27}" width="66" height="66" rx="14" fill="#0004"/>
  <rect x="${x - 33}" y="${y - 33}" width="66" height="66" rx="14" fill="${FILL[p][0]}" stroke="${FILL[p][1]}" stroke-width="2"/>
  <g class="pips" data-x="${x}" data-p="${p}">${pipsSvg(x, v, p)}</g></g>`;
}
function drawDice() {
  const cx = barX() + BAR / 2 + COL * 3;
  // 先手決めでは、転がっている間も白と赤を1個ずつ見せる
  if (G.phase === 'opening' || (rolling && G.opening)) return G.opening ? dieSvg(cx - 40, G.opening[0], 0) + dieSvg(cx + 40, G.opening[1], 1) : '';
  if (!G.roll.length) return '';
  // ゾロ目でも転がすのは2個。止まってから4個にする
  const all = rolling ? G.roll : expand(G.roll), left = [...G.dice];
  return all.map((v, k) => {
    // ゾロ目は左から順に使用済みにする
    let used;
    if (all.length === 4) used = k < 4 - left.length;
    else { const j = left.indexOf(v); used = j < 0; if (!used) left.splice(j, 1); }
    return dieSvg(cx + (k - (all.length - 1) / 2) * 78, v, G.turn, used);
  }).join('');
}
// 盤の中央のボタン。向かい合った2人が読めるよう、文字を上下両方の向きで入れる
function button(act, label, x, w, fill, ink, size = 27) {
  const y = H / 2, t = `<text x="${x}" y="${y + 23}" font-size="${size}" fill="${ink}">${label}</text>`;
  return `<g data-act="${act}" role="button" tabindex="0" aria-label="${label}"><rect x="${x - w / 2}" y="${y - 42}" width="${w}" height="92" rx="24" fill="#0005"/>
  <rect class="hit" x="${x - w / 2}" y="${y - 47}" width="${w}" height="92" rx="24" fill="${fill}"/>
  <path d="M${x - w / 2 + 24} ${y - 1}h${w - 48}" stroke="${ink}" stroke-opacity=".25" stroke-width="2"/>
  <g aria-hidden="true">${t}<g transform="rotate(180 ${x} ${y - 1})">${t}</g></g></g>`;
}
function drawButtons(any) {
  const cx = FR + COL * 3, [f] = FILL[G.turn], ink = INK[G.turn], sub = ['#8fc0e6', '#102c47'];
  if (rolling) return '';
  if (asking) return button('next', '最初から', cx - 88, 168, '#ffd83d', '#3b0f1c') + button('cancel', '続ける', cx + 88, 168, ...sub);
  if (G.phase === 'opening') return button('open', G.opening ? '同じ目！もう一度' : '先手を決める', cx, 270, '#ffd83d', '#3b0f1c');
  if (G.phase === 'roll') return button('roll', 'サイコロを振る', cx, 270, f, ink);
  if (G.phase === 'over') return button('next', `${COLOR[G.winner]}の勝ち！もう一局`, cx, 330, '#ffd83d', '#3b0f1c');
  if (!G.undo.length) return any ? '' : button('end', '動けないので交代', cx, 270, f, ink);
  return any ? button('undo', '戻す', cx, 168, ...sub) : button('undo', '戻す', cx - 88, 168, ...sub) + button('end', '交代', cx + 88, 168, f, ink);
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
  if (G.phase !== 'opening' && G.phase !== 'over' && !asking && !rolling) s += `<g data-act="ask" role="button" tabindex="0" aria-label="最初からやり直す"><rect class="hit" x="${tx}" y="${mid - 31}" width="${TRAY}" height="62" rx="18" fill="#a4633a"/>
    <path d="M${tx + TRAY / 2 + 15} ${mid - 6}a16 16 0 1 0 0 12M${tx + TRAY / 2 + 17} ${mid - 18}v13h-13" fill="none" stroke="#ffe9c8" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></g>`;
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
    else if (n > 5) s += `<text x="${x}" y="${stackY(i, n - 1, n)}" font-size="25" fill="${INK[p]}"${n === 6 || n === 9 ? ' text-decoration="underline"' : ''}>${n}</text>`;
    s += '</g>';
  }
  for (const p of [0, 1]) if (b.bar[p]) {
    const at = R.barOf(p), can = movable.has(at) && p === G.turn;
    s += `<g ${can ? `data-at="${at}" role="button" tabindex="0"` : ''} aria-label="バー ${COLOR[p]}${b.bar[p]}個">${Array.from({ length: Math.min(7, b.bar[p]) }, (_, k, m = Math.min(7, b.bar[p])) => checker(bx, barY(p, k), p, '', can && k === m - 1)).join('')}</g>`;
  }
  const svg = $('board');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = s + drawDice() + drawButtons(movable.size);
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
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) { draw(); done?.(); return; }
  rolling = true;
  select(null);
  draw();
  const from = -(COL * 6 + BAR), TIME = 1000;
  $('board').querySelectorAll('.die').forEach((el, i) => {
    // 振った人の側から投げ入れ、はずみながら止める。先手決めは白が下、赤が上から
    const side = (G.opening ? i : G.turn) === 0 ? 1 : -1, spin = (i ? -1 : 1) * side;
    const at = (x, y, deg, size) => `translate(${x}px,${y}px) rotate(${deg * spin}deg) scale(${size})`;
    el.animate([
      { transform: at(from, side * 150, -900, 1.5), easing: 'ease-in' },
      { transform: at(from * .5, side * 20, -520, .95), offset: .3, easing: 'ease-out' },
      { transform: at(from * .24, side * -34, -280, 1.25), offset: .5, easing: 'ease-in' },
      { transform: at(from * .07, side * 8, -95, .95), offset: .72, easing: 'ease-out' },
      { transform: at(from * .02, side * -6, -30, 1.07), offset: .86, easing: 'ease-in' },
      { transform: at(0, 0, 0, 1) }
    ], { duration: TIME, fill: 'backwards' });
  });
  // 転がっている間は面を次々に変え、最後は本当の目で止める
  const faces = [...$('board').querySelectorAll('.pips')].map(el => ({ el, real: el.innerHTML, v: 0 }));
  const began = performance.now();
  const flip = setInterval(() => {
    const stop = performance.now() - began > TIME * .72;
    for (const f of faces) {
      f.v = (f.v + 1 + Math.floor(Math.random() * 5)) % 6;
      f.el.innerHTML = stop ? f.real : pipsSvg(+f.el.dataset.x, f.v + 1, +f.el.dataset.p);
    }
    if (stop) clearInterval(flip);
  }, 75);
  setTimeout(() => {
    clearInterval(flip);
    rolling = false;
    if (G.phase === 'move') autoSelect();
    draw();
    done?.();
  }, TIME + 150);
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
