{
const R = Rules, $ = id => document.getElementById(id), KEY = 'backgammon-v1';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const die = () => { // 偏りのない1〜6
  const a = new Uint8Array(1);
  do crypto.getRandomValues(a); while (a[0] >= 252);
  return a[0] % 6 + 1;
};
const KIND = ['', '通常の勝ち', 'ギャモン', 'バックギャモン'];
const COLOR = ['白', '赤'];

let G, sel = null, dests = new Map(), anim = null;

const freshGame = () => ({
  board: R.initial(), turn: 0, phase: 'opening', opening: null, roll: [], dice: [], undo: [],
  cube: 1, owner: null, result: null
});
const freshMatch = (target, names, wins) => ({
  ...freshGame(), names, wins, target, score: [0, 0], crawford: target === 1 ? 'now' : 'no'
});
function save() { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch {} }
function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }

/* ---- 進行 ---- */
const legal = () => (G.phase === 'move' && G.dice.length ? R.legalMoves(G.board, G.turn, G.dice) : []);
const expand = r => (r[0] === r[1] ? [r[0], r[0], r[0], r[0]] : [...r]);
const canDouble = () => G.phase === 'roll' && G.crawford !== 'now' &&
  (G.owner === null || G.owner === G.turn) && G.cube < 64 && G.score[G.turn] + G.cube < G.target;

function select(from) {
  sel = from;
  dests = from === null ? new Map() : R.destinations(G.board, G.turn, G.dice, from);
}
function startMove(roll) {
  Object.assign(G, { roll, dice: expand(roll), phase: 'move', undo: [] });
  autoSelect();
}
function autoSelect() {
  const bar = R.barOf(G.turn);
  select(legal().some(m => m.from === bar) ? bar : null);
}
function finish(winner, kind, note) {
  const pts = G.cube * kind;
  G.score[winner] += pts;
  const match = G.score[winner] >= G.target;
  if (match) G.wins[winner]++;
  Object.assign(G, { phase: 'over', undo: [], result: { winner, kind, pts, match, note } });
  select(null);
}
function play(path) {
  const from = spot(sel, G.turn);
  G.undo.push({ board: G.board, dice: G.dice });
  for (const m of path) {
    G.board = R.apply(G.board, G.turn, m);
    G.dice = R.without(G.dice, m.die);
  }
  anim = { from, to: path.at(-1).to, player: G.turn };
  if (G.board.off[G.turn] === 15) finish(G.turn, R.winKind(G.board, G.turn));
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
  double() { G.phase = 'double'; },
  take() { G.cube *= 2; G.owner = 1 - G.turn; G.phase = 'roll'; },
  drop() { finish(G.turn, 1, 'ダブルを降りました'); },
  resign() {
    $('kinds').innerHTML = [1, 2, 3].map(k => `<button data-kind="${k}">${k === 1 ? '通常の負け' : KIND[k] + '負け'}（${k * G.cube}点）</button>`).join('');
    $('resign').showModal();
  },
  next() {
    if (G.result.match) { G = freshMatch(G.target, G.names, G.wins); return; }
    if (G.crawford === 'now') G.crawford = 'done';
    else if (G.crawford === 'no' && G.score.some(s => s === G.target - 1)) G.crawford = 'now';
    Object.assign(G, freshGame());
  }
};

/* ---- 盤の描画 ---- */
const COL = 60, FR = 22, BAR = 58, RAD = 27, TRAY = 66, W = FR * 2 + COL * 12 + BAR + 12 + TRAY;
let H = 690;
const barX = FR + COL * 6 + BAR / 2, trayX = FR + COL * 12 + BAR + 12;
const colX = c => FR + COL * c + COL / 2 + (c > 5 ? BAR : 0);
const isTop = i => i > 11;
const ptX = i => colX(isTop(i) ? i - 12 : 11 - i);
const triLen = () => (H - FR * 2) * .42;

// 積み重なった駒 k 番目の中心
function stackY(i, k, n) {
  const step = Math.min(RAD * 2, (triLen() + 8 - RAD * 2) / Math.max(1, n - 1));
  const d = FR + RAD + 2 + k * step;
  return isTop(i) ? d : H - d;
}
const barY = (p, k) => H / 2 + (p === 0 ? 1 : -1) * (62 + k * 26);
const offY = (p, k) => (p === 0 ? H - FR - 12 - k * 15 : FR + 12 + k * 15);
// 一番上の駒の位置
function spot(at, p) {
  if (at === R.barOf(p)) return [barX, barY(p, G.board.bar[p] - 1)];
  if (at === R.offOf(p)) return [trayX + TRAY / 2, offY(p, G.board.off[p] - 1)];
  const n = R.own(G.board, p, at);
  return [ptX(at), stackY(at, n - 1, n)];
}
const FILL = [['#fff4da', '#d8bd8c', '#fffdf5'], ['#c9303c', '#7f1522', '#ea6a6c']];
function checker(x, y, p, cls = '', lit = false) {
  const [f, e, l] = FILL[p];
  return `<g class="${cls}"><ellipse cx="${x + 2}" cy="${y + 4}" rx="${RAD}" ry="${RAD}" fill="#0005"/>
  <circle cx="${x}" cy="${y}" r="${RAD - 1}" fill="${f}" stroke="${e}" stroke-width="2"/>
  <circle cx="${x}" cy="${y}" r="${RAD - 9}" fill="none" stroke="${e}" stroke-width="2.5"/>
  <path d="M${x - 19} ${y - 9}A21 21 0 0 1 ${x + 5} ${y - 21}" fill="none" stroke="${l}" stroke-width="3" stroke-linecap="round"/>
  ${lit ? `<circle cx="${x}" cy="${y}" r="${RAD - 1}" fill="none" stroke="#ffb300" stroke-width="7"/>` : ''}</g>`;
}
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function dieSvg(x, y, v, p, used) {
  return `<g opacity="${used ? .38 : 1}"><rect x="${x - 25}" y="${y - 21}" width="52" height="52" rx="11" fill="#0004"/>
  <rect x="${x - 26}" y="${y - 26}" width="52" height="52" rx="11" fill="${FILL[p][0]}" stroke="${FILL[p][1]}" stroke-width="2"/>
  ${PIPS[v].map(k => `<circle cx="${x + (k % 3 - 1) * 14}" cy="${y + (Math.floor(k / 3) - 1) * 14}" r="5" fill="${p ? '#fff' : '#3b0f1c'}"/>`).join('')}</g>`;
}
function drawDice() {
  if (G.phase === 'opening') return G.opening ? dieSvg(colX(2) + 30, H / 2, G.opening[0], 0) + dieSvg(colX(8) + 30, H / 2, G.opening[1], 1) : '';
  if (!G.roll.length) return '';
  const all = expand(G.roll), left = [...G.dice];
  return all.map((v, k) => {
    // ゾロ目は左から順に使用済みにする
    let used;
    if (all.length === 4) used = k < 4 - left.length;
    else { const j = left.indexOf(v); used = j < 0; if (!used) left.splice(j, 1); }
    return dieSvg(colX(8) + 30 + (k - (all.length - 1) / 2) * 62, H / 2, v, G.turn, used);
  }).join('');
}
function draw() {
  const narrow = $('board').clientWidth < 560;
  H = narrow ? 1120 : 690;
  const b = G.board, moves = legal(), movable = new Set(moves.map(m => m.from)), T = triLen();
  const mid = H / 2;
  let s = `<rect width="${W}" height="${H}" fill="#7a4326"/><path d="M0 0H${W}L${W - 8} 8H8V${H - 8}L0 ${H}Z" fill="#a4633a"/>
  <rect x="${FR}" y="${FR}" width="${COL * 6}" height="${H - FR * 2}" fill="#1b456d"/><rect x="${FR + COL * 6 + BAR}" y="${FR}" width="${COL * 6}" height="${H - FR * 2}" fill="#1b456d"/>
  <path d="M${FR} ${FR}h${COL * 6}v7h-${COL * 6}zM${FR + COL * 6 + BAR} ${FR}h${COL * 6}v7h-${COL * 6}z" fill="#0004"/>
  <path d="M${barX} 8V${H - 8}" stroke="#4f2814" stroke-width="3"/>`;
  for (const p of [1, 0]) {
    const y = p ? FR : mid + 12, at = R.offOf(p), on = p === G.turn && dests.has(at);
    s += `<g ${on ? `data-at="${at}" role="button" tabindex="0"` : ''} aria-label="${COLOR[p]}のゴール ${b.off[p]}個"><rect class="hit" x="${trayX}" y="${y}" width="${TRAY}" height="${mid - 12 - FR}" rx="6" fill="${on ? '#b98a12' : '#43200f'}" ${on ? 'stroke="#ffd83d" stroke-width="4"' : ''}/>
    ${Array.from({ length: b.off[p] }, (_, k) => `<rect x="${trayX + 6}" y="${offY(p, k) - 6}" width="${TRAY - 12}" height="13" rx="4" fill="${FILL[p][0]}" stroke="${FILL[p][1]}" stroke-width="2"/>`).join('')}
    <text x="${trayX + TRAY / 2}" y="${p ? mid - 32 : mid + 32}" font-size="22" fill="#ffe9c8">${b.off[p] || 'ゴール'}</text></g>`.replace('font-size="22" fill="#ffe9c8">ゴール', 'font-size="20" fill="#ffe9c8">ゴール');
  }
  for (let i = 0; i < 24; i++) {
    const x = ptX(i), top = isTop(i), y0 = top ? FR : H - FR, y1 = top ? FR + T : H - FR - T;
    const p = b.points[i] > 0 ? 0 : 1, n = Math.abs(b.points[i]);
    const go = dests.has(i), can = movable.has(i), hot = go || can;
    s += `<g ${hot ? `data-at="${i}" role="button" tabindex="0"` : ''} aria-label="${i + 1}番 ${n ? COLOR[p] + n + '個' : '空き'}${go ? ' ここへ動かせます' : ''}">
    <rect class="hit" x="${x - 30}" y="${top ? FR : mid + 34}" width="60" height="${mid - 34 - FR}" fill="transparent"/>
    <path d="M${x - 28} ${y0}L${x} ${y1}L${x + 28} ${y0}Z" fill="${go ? '#ffd83d' : i % 2 ? '#d0a765' : '#4f86b0'}"/>`;
    for (let k = 0; k < n; k++) {
      const last = k === n - 1;
      const moving = last && anim && anim.to === i;
      s += checker(x, stackY(i, k, n), p, moving ? 'moving' : '', last && can && (sel === null || sel === i));
    }
    if (n > 5) s += `<text x="${x}" y="${stackY(i, n - 1, n)}" font-size="22" fill="${p ? '#fff' : '#3b0f1c'}">${n}</text>`;
    if (go) { const y = stackY(i, Math.min(n, 5), Math.max(6, n + 1)); s += `<circle cx="${x}" cy="${n ? y + (top ? 26 : -26) : y}" r="10" fill="#fff" stroke="#3b0f1c" stroke-width="3"/>`; }
    s += '</g>';
  }
  for (const p of [0, 1]) if (b.bar[p]) {
    const at = R.barOf(p), can = p === G.turn && movable.has(at);
    s += `<g ${can ? `data-at="${at}" role="button" tabindex="0"` : ''} aria-label="バー ${COLOR[p]}${b.bar[p]}個">${Array.from({ length: b.bar[p] }, (_, k) => k < 6 ? checker(barX, barY(p, k), p, '', can && k === b.bar[p] - 1) : '').join('')}</g>`;
  }
  if (G.target > 1) {
    const y = G.owner === null ? mid : G.owner === 0 ? H - 52 : 52;
    s += `<g aria-label="ダブリングキューブ ${G.cube}"><rect x="${barX - 22}" y="${y - 22}" width="44" height="44" rx="8" fill="#fff" stroke="#3b0f1c" stroke-width="2"/><text x="${barX}" y="${y + 1}" font-size="24" fill="#3b0f1c">${G.cube === 1 ? 64 : G.cube}</text></g>`;
  }
  const svg = $('board');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = s + drawDice();
  const el = svg.querySelector('.moving');
  if (el && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const [x, y] = spot(anim.to, anim.player);
    el.parentNode.parentNode.append(el.parentNode); // 手前に出す
    el.animate([{ transform: `translate(${anim.from[0] - x}px,${anim.from[1] - y}px)` }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }
  anim = null;
}

/* ---- 文字とボタン ---- */
function panel() {
  const me = G.names[G.turn], you = G.names[1 - G.turn];
  const B = (a, t, q) => `<button data-act="${a}" id="act-${a}"${q ? ' class="quiet"' : ''}>${t}</button>`;
  const resign = B('resign', '降参', 1);
  let t, a;
  if (G.phase === 'opening') {
    t = G.opening ? `同じ目でした。もう一度振ってください` : 'サイコロを1個ずつ振って、大きい目の人から始めます';
    a = B('open', '先手を決める');
  } else if (G.phase === 'roll') {
    t = `${me}の番です`;
    a = B('roll', 'サイコロを振る') + (canDouble() ? B('double', `${G.cube * 2}倍にダブル`, 1) : '') + resign;
  } else if (G.phase === 'double') {
    t = `${me}がダブルを提案。${you}は受けますか？`;
    a = B('take', `受ける（${G.cube * 2}倍で続行）`) + B('drop', `降りる（${G.cube}点を渡す）`, 1);
  } else if (G.phase === 'move') {
    const any = legal().length, start = G.opening && !G.undo.length ? `${me}が先手です。` : '';
    t = any ? start + (sel === null ? `${me}、動かす駒をタップ` : '光っている場所へ動かせます')
      : G.undo.length ? (G.dice.length ? 'もう動かせる駒がありません' : `${me}の手はこれでいいですか？`)
      : `${me}は動かせる駒がありません`;
    a = (any ? '' : B('end', `${you}に交代`)) + (G.undo.length ? B('undo', '1手戻す', 1) : '') + (any ? resign : '');
  } else {
    const r = G.result, w = G.names[r.winner];
    t = (r.match ? `${w}がマッチに勝ちました！` : `${w}の勝ち！`) + `${r.note ? G.names[1 - r.winner] + 'が' + r.note : KIND[r.kind]}、${r.pts}点`;
    a = B('next', r.match ? 'もう一度マッチ' : '次の局へ');
  }
  $('status').textContent = t;
  $('actions').innerHTML = a.replaceAll(you + 'に交代', esc(you) + 'に交代');
  $('players').innerHTML = [0, 1].map(p => {
    const on = G.phase === 'over' ? G.result.winner === p : G.phase === 'opening' ? true : (G.phase === 'double' ? 1 - G.turn : G.turn) === p;
    return `<div class="pl p${p}${on ? ' on' : ''}"><i></i><b>${esc(G.names[p])}</b><small>残り${R.pips(G.board, p)}</small><strong aria-label="${G.score[p]}点、${G.target}点先取">${G.score[p]}</strong></div>`;
  }).join('');
}
function render() { panel(); draw(); }
function commit() { save(); render(); }

/* ---- 操作 ---- */
function tap(at) {
  if (dests.has(at)) play(dests.get(at));
  else select(at === sel || !legal().some(m => m.from === at) ? null : at);
  commit();
}
$('board').addEventListener('click', e => {
  const g = e.target.closest('[data-at]');
  if (g) tap(+g.dataset.at);
  else if (sel !== null) { autoSelect(); render(); }
});
$('board').addEventListener('keydown', e => {
  const g = e.target.closest('[data-at]');
  if (!g || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  tap(+g.dataset.at);
  ($('board').querySelector(`[data-at="${g.dataset.at}"]`) || $('board').querySelector('[data-at]') || $('actions').querySelector('button'))?.focus();
});
$('actions').addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  acts[b.dataset.act]();
  commit();
  if (!document.querySelector('dialog[open]')) $('actions').querySelector('button')?.focus({ preventScroll: true });
});
$('kinds').addEventListener('click', e => {
  const b = e.target.closest('[data-kind]');
  if (!b) return;
  $('resign').close();
  finish(1 - G.turn, +b.dataset.kind, '降参しました');
  commit();
});
$('help').onclick = () => $('rules').showModal();
$('menu').onclick = () => {
  $('n0').value = G.names[0]; $('n1').value = G.names[1]; $('target').value = G.target;
  $('tally').textContent = `通算マッチ成績：${G.names[0]} ${G.wins[0]}勝、${G.names[1]} ${G.wins[1]}勝`;
  $('settings').showModal();
};
const readNames = () => [0, 1].map(p => $('n' + p).value.trim() || G.names[p]);
$('saveNames').onclick = () => { G.names = readNames(); $('settings').close(); commit(); };
$('newMatch').onclick = () => { G = freshMatch(+$('target').value, readNames(), G.wins); select(null); $('settings').close(); commit(); };
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => {
  if (e.target === d || e.target.closest('[data-close]')) d.close();
});

function start(data) {
  const saved = data?.board ? data : load();
  G = saved?.board ? saved : freshMatch(3, ['わたし', 'だんな'], [0, 0]);
  if (G.phase === 'move') autoSelect();
  render();
  const ro = new ResizeObserver(() => { if (($('board').clientWidth < 560) !== (H === 1120)) draw(); });
  ro.observe($('board'));
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => G);
if (hot?.ready) hot.ready(start); else start(hot?.data);
}
