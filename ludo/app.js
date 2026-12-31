{
const L = Ludo, $ = id => document.getElementById(id), KEY = 'ludo-v1';
const NAME = ['赤', '緑', '黄', '青'];
const C = [ // [色, 濃い色, 明るい色]
  ['#d3343f', '#8a1822', '#f28a8c'], ['#3f9d5a', '#1f6236', '#94d3a5'],
  ['#f2b92f', '#a87508', '#ffe39a'], ['#2f82c8', '#164f82', '#92c4ee']];
const CREAM = '#fff4da', DARK = '#3b0f1c';
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// phase: start（席を決める） → roll → move → … → over
let G, busy = false, asking = false, shown = null, thrown = null;
// tries は、駒を出すためにこの番で振った回数
// kinds は席ごとの担当（human / bot / none）
const blank = () => ({ phase: 'start', seats: [], turn: 0, tokens: L.initial(), die: 0, tries: 0, tilt: 0, rule: { ...L.DEFAULTS, ...G?.rule }, kinds: G?.kinds ?? ['human', 'bot', 'human', 'bot'] });
function save() { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch {} }
function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
const RULES = { // 設定の選択肢 [値, 表示]
  start: [['three', '3回振れる'], ['one', '1回だけ'], ['out', '1個出てる']],
  block: [[false, 'なし'], [true, 'あり']],
  exact: [[true, 'ぴったり'], [false, '余ってOK']]
};
const RULE_NAME = { start: 'スタート', block: 'ブロック', exact: 'ゴール' };
const me = () => G.seats[G.turn] ?? 2;
const isBot = c => G.kinds[c] === 'bot';
const playing = () => [0, 1, 2, 3].filter(c => G.kinds[c] !== 'none');
// 画面を見せる相手。ロボットの番なら人のほうを向ける
const viewer = () => (isBot(me()) ? G.seats.find(c => !isBot(c)) ?? 2 : me());

/* ---- 進行 ---- */
function nextTurn() { Object.assign(G, { turn: (G.turn + 1) % G.seats.length, phase: 'roll', tries: 0 }); }
// コースに駒がないとき、あと何回振れるか（3回ルール）
const triesLeft = () => (G.rule.start === 'three' && !L.onCourse(G.tokens, me()) ? 3 - G.tries : 0);
async function roll() {
  G.die = Dice.roll();
  G.tries++;
  G.phase = 'move';
  // 盤の外の広いほうから投げ入れる。縦長の画面では上下から、横長では左右から
  const c = me(), from = tall ? (c < 2 ? 90 : -90) : (c === 0 || c === 3 ? 0 : 180);
  G.tilt = from + (Math.random() - .5) * 24;
  save();
  await throwDie();
  await resolve();
}
// 出た目で動かせる駒を調べる。選ぶ余地がなければ自動で進める
async function resolve() {
  const color = me(), bot = isBot(color), can = L.movable(G.tokens, color, G.die, G.rule);
  if (!can.length) {
    draw();
    const more = triesLeft() > 0;
    await sleep(more ? 450 : bot ? 550 : 850);
    if (more) G.phase = 'roll'; else nextTurn();
  } else if (bot || new Set(can.map(i => G.tokens[color][i])).size === 1) {
    draw();
    await sleep(350);
    await walk(bot ? L.choose(G.tokens, color, G.die, G.rule, G.seats) : can[0]);
  }
}
// 時間のかかる処理はここを通す。終わったら保存し、次がロボットなら続ける
async function work(fn) {
  busy = true;
  await fn();
  busy = false;
  save(); draw();
  go();
}
function go() {
  if (busy || asking || G.phase !== 'roll' || !isBot(me())) return;
  work(async () => {
    draw();
    await sleep(350);
    if (!asking) await roll(); // メニューを開いている間は待つ
  });
}
async function walk(i) {
  const color = me(), from = G.tokens[color][i], r = L.move(G.tokens, color, i, G.die);
  shown = G.tokens.map(t => [...t]);
  for (let p = from + 1; p <= r.to; p++) {
    const old = spot(color, i);
    shown[color][i] = p;
    draw();
    await hop(color, i, old, 150);
  }
  if (r.hits.length) {
    const olds = r.hits.map(([c, k]) => spot(c, k));
    for (const [c, k] of r.hits) shown[c][k] = L.HOME;
    draw();
    await Promise.all(r.hits.map(([c, k], n) => hop(c, k, olds[n], 420)));
  }
  shown = null;
  G.tokens = r.tokens;
  if (r.won) G.phase = 'over';
  else if (r.again) G.phase = 'roll';
  else nextTurn();
}
const acts = {
  seat(c) { G.kinds[c] = { human: 'bot', bot: 'none', none: 'human' }[G.kinds[c]]; },
  begin() {
    const seats = playing();
    if (seats.length < 2) return;
    G = { ...blank(), phase: 'roll', seats, turn: Dice.random(seats.length) };
    if (G.rule.start === 'out') for (const c of G.seats) G.tokens[c][0] = 0;
  },
  rule(key) {
    const list = RULES[key].map(r => r[0]);
    G.rule[key] = list[(list.indexOf(G.rule[key]) + 1) % list.length];
  },
  roll,
  token: i => walk(+i),
  next() { G = blank(); },
  ask() { asking = true; },
  home() { location.href = '../index.html'; },
  cancel() {}
};

/* ---- 動き ---- */
function hop(color, i, [x0, y0], time) {
  const el = $('board').querySelector(`[data-tok="${color}-${i}"]`), [x, y] = spot(color, i);
  if (calm() || !el) return Promise.resolve();
  el.parentNode.append(el);
  const mid = `translate(${(x0 - x) / 2}px,${(y0 - y) / 2 - 12}px)`;
  const a = el.animate([{ transform: `translate(${x0 - x}px,${y0 - y}px)` }, { transform: mid }, { transform: 'none' }], { duration: time, easing: 'ease-in-out' });
  return Promise.race([a.finished.catch(() => {}), sleep(time + 100)]);
}
function throwDie() {
  if (calm()) return Promise.resolve();
  thrown = Dice.thrown(G.die, dieColor(me()), G.tilt, 5 + Math.random() * .8, isBot(me()) ? 850 : 1250);
  draw();
  return new Promise(done => {
    const began = performance.now();
    const step = now => {
      const t = Math.max(0, now - began), el = $('thrown');
      if (el) el.innerHTML = Dice.frame(thrown, t, 0, 0);
      if (t < thrown.time + 120) requestAnimationFrame(step);
      else { thrown = null; done(); }
    };
    requestAnimationFrame(step);
  });
}

/* ---- 寸法 ---- */
const U = 40, S = U * 15, EDGE = 14, RAIL = 74; // 1マス、盤、ふち、メニューを置く帯
let W, H, ox, oy, tall;
function layout() {
  const el = $('board'), ratio = (el.clientWidth || 10) / (el.clientHeight || 16), full = S + EDGE * 2;
  tall = ratio < 1;
  if (tall) { W = full; H = W / ratio; if (H < full + RAIL * 2) { H = full + RAIL * 2; W = H * ratio; } }
  else { H = full; W = H * ratio; if (W < full + RAIL * 2) { W = full + RAIL * 2; H = W / ratio; } }
  ox = (W - S) / 2; oy = (H - S) / 2;
}
const turnBy = (x, y, k) => { for (; k > 0; k--) [x, y] = [-y, x]; return [x, y]; }; // 中央を軸に90度ずつ
const yard = c => turnBy(-4.5 * U, -4.5 * U, c).map((v, k) => v + S / 2 + (k ? oy : ox));
// 駒の中心と大きさ
function spot(c, i) {
  const all = shown || G.tokens, pos = all[c][i];
  if (pos === L.HOME) { const [x, y] = yard(c); return [x + (i % 2 ? 1 : -1) * 1.62 * U, y + (i > 1 ? 1 : -1) * 1.62 * U, 1]; }
  if (pos === L.GOAL) { const [x, y] = turnBy(-1.08 * U, (i - 1.5) * .46 * U, c); return [ox + S / 2 + x, oy + S / 2 + y, .5]; }
  const [cx, cy] = L.cell(c, pos), x = ox + (cx + .5) * U, y = oy + (cy + .5) * U;
  // 同じマスの駒は少しずつずらす
  const here = [];
  for (const k of G.seats) all[k].forEach((p, n) => { if (p >= 0 && p < L.GOAL && String(L.cell(k, p)) === `${cx},${cy}`) here.push(`${k}-${n}`); });
  if (here.length < 2) return [x, y, 1];
  const a = 2 * Math.PI * here.indexOf(`${c}-${i}`) / here.length + Math.PI / 4;
  return [x + Math.cos(a) * 9.5, y + Math.sin(a) * 9.5, here.length > 4 ? .55 : .68];
}

/* ---- 絵 ---- */
const dieColor = c => [C[c][0], C[c][1], c === 2 ? DARK : '#fff'];
const at = (x, y, svg, more = '') => `<g transform="translate(${x} ${y})${more}">${svg}</g>`;
// 赤と緑は盤の上側に座るので、その人に見せるものは180度回す
const face = c => (c < 2 && G.phase !== 'start' ? ' rotate(180)' : '');
const line = (d, color, w = 8) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const pawn = (c, lit) => `<circle cx="1.5" cy="4" r="17" fill="#0005"/><circle r="16" fill="${C[c][0]}" stroke="${lit ? '#fff' : C[c][1]}" stroke-width="${lit ? 4 : 2.5}"/><circle r="8.5" fill="${C[c][2]}" stroke="${C[c][1]}" stroke-width="2"/><path d="M-4 -2.5A5 5 0 0 1 1 -5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`;
const star = (r, fill, edge, w) => `<path d="${Array.from({ length: 10 }, (_, k) => { const q = k % 2 ? r * .44 : r, t = Math.PI * (k / 5 - .5); return (k ? 'L' : 'M') + (q * Math.cos(t)).toFixed(1) + ' ' + (q * Math.sin(t)).toFixed(1); }).join('')}Z" fill="${fill}" stroke="${edge}" stroke-width="${w}" stroke-linejoin="round"/>`;
const ICON = {
  home: line('M-25 -1L0 -24L25 -1M-17 -6V22H17V-6', '#102c47'),
  again: line('M20 -9a22 22 0 1 0 0 18M23 -25v17h-17', DARK),
  human: `<circle cy="-20" r="17" fill="${DARK}"/><path d="M-32 32a32 30 0 0 1 64 0Z" fill="${DARK}"/>`,
  bot: `<path d="M0 -26V-38" stroke="${DARK}" stroke-width="6"/><circle cy="-40" r="6" fill="${DARK}"/><rect x="-31" y="-27" width="62" height="52" rx="13" fill="${DARK}"/><path d="M-39 -8V10M39 -8V10" stroke="${DARK}" stroke-width="7" stroke-linecap="round"/><circle cx="-13" cy="-7" r="7.5" fill="#fff"/><circle cx="13" cy="-7" r="7.5" fill="#fff"/><path d="M-12 13H12" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`,
  none: line('M-15 -15L15 15M15 -15L-15 15', '#a08a72', 7),
  play: `<path d="M-15 -25L27 0L-15 25Z" fill="${DARK}" stroke="${DARK}" stroke-width="6" stroke-linejoin="round"/>`,
  close: line('M-17 -17L17 17M17 -17L-17 17', '#102c47')
};
const button = (act, v, label, x, w, svg, fill = '#ffd83d') => `<g data-act="${act}" data-v="${v}" role="button" tabindex="0" aria-label="${label}" transform="translate(${x} 0)"><rect x="${-w / 2}" y="-41" width="${w}" height="96" rx="48" fill="#0006"/><rect class="hit" x="${-w / 2}" y="-48" width="${w}" height="96" rx="48" fill="${fill}"/>${svg}</g>`;

function ruleButton(key, x) {
  const value = RULES[key].find(r => r[0] === G.rule[key])[1];
  return `<g data-act="rule" data-v="${key}" role="button" tabindex="0" aria-label="${RULE_NAME[key]}：${value}" transform="translate(${x} 0)"><rect class="hit" x="-76" y="-44" width="152" height="88" rx="24" fill="#8fc0e6"/>
  <text y="-17" font-size="20" fill="#102c47">${RULE_NAME[key]}</text><text y="14" font-size="26" fill="#102c47">${value}</text></g>`;
}
function boardSvg() {
  const sq = (x, y, fill) => `<rect x="${x * U}" y="${y * U}" width="${U}" height="${U}" fill="${fill}" stroke="#c9a877" stroke-width="1.5"/>`;
  let s = `<rect x="${-EDGE}" y="${-EDGE + 8}" width="${S + EDGE * 2}" height="${S + EDGE * 2}" rx="20" fill="#0004"/><rect x="${-EDGE}" y="${-EDGE}" width="${S + EDGE * 2}" height="${S + EDGE * 2}" rx="20" fill="#a4633a"/><rect width="${S}" height="${S}" fill="${CREAM}"/>`;
  L.RING.forEach(([x, y], i) => {
    s += sq(x, y, i % 13 ? CREAM : C[i / 13][0]);
    if (i % 13 === 0) s += at((x + .5) * U, (y + .5) * U, line('M-10 0H9M1 -8L9 0L1 8', '#fff', 4.5), ` rotate(${i / 13 * 90})`);
  });
  for (let c = 0; c < 4; c++) {
    for (let p = 51; p < 56; p++) s += sq(...L.cell(c, p), C[c][0]);
    const [x, y] = turnBy(-4.5 * U, -4.5 * U, c).map(v => v + S / 2), on = G.phase === 'start' ? G.kinds[c] !== 'none' : G.seats.includes(c);
    const now = G.phase !== 'start' && G.phase !== 'over' && me() === c;
    s += `<g opacity="${on ? 1 : .4}"><rect x="${x - 3 * U}" y="${y - 3 * U}" width="${6 * U}" height="${6 * U}" fill="${C[c][0]}"/>
    <rect x="${x - 2.55 * U}" y="${y - 2.55 * U}" width="${5.1 * U}" height="${5.1 * U}" rx="26" fill="${CREAM}"/>
    ${on ? [0, 1, 2, 3].map(i => `<circle cx="${x + (i % 2 ? 1 : -1) * 1.62 * U}" cy="${y + (i > 1 ? 1 : -1) * 1.62 * U}" r="21" fill="${C[c][2]}" opacity=".6"/>`).join('') : ''}</g>`;
    if (G.phase !== 'start' && on && isBot(c) && !now) s += at(x, y, `<g opacity=".3">${ICON.bot}</g>`);
    if (now) s += `<rect class="pulse" x="${x - 2.78 * U}" y="${y - 2.78 * U}" width="${5.56 * U}" height="${5.56 * U}" rx="32" fill="none" stroke="#fff" stroke-width="8"/>`;
    const pts = [[-1.5 * U, -1.5 * U], [0, 0], [-1.5 * U, 1.5 * U]].map(p => turnBy(...p, c).map(v => v + S / 2).join(' '));
    s += `<path d="M${pts.join('L')}Z" fill="${C[c][0]}" stroke="${CREAM}" stroke-width="2"/>`;
  }
  return s;
}
function dieSvg() {
  if (G.phase === 'start' || G.phase === 'over') return '';
  const c = me(), [x, y] = yard(c);
  if (thrown) return at(x, y, '<g id="thrown"></g>');
  if (G.phase === 'move') return at(x, y, Dice.still(0, 0, G.die, dieColor(c), false, G.tilt));
  if (busy || asking || isBot(c)) return Dice.still(x, y, G.die || 5, dieColor(c), false, -10);
  // 振る前は、陣地のどこを押しても振れる
  const n = triesLeft(), dots = Array.from({ length: n }, (_, k) => `<circle cx="${x + (k - (n - 1) / 2) * 20}" cy="${y + (c < 2 ? -58 : 58)}" r="6" fill="${C[c][1]}"/>`).join('');
  return `<g data-act="roll" role="button" tabindex="0" aria-label="${NAME[c]}の番。サイコロを振る${n ? `（あと${n}回）` : ''}"><rect class="hit" x="${x - 3 * U}" y="${y - 3 * U}" width="${6 * U}" height="${6 * U}" fill="transparent"/>${Dice.still(x, y, G.die || 5, dieColor(c), false, -10)}${dots}</g>`;
}
function tokensSvg() {
  const can = G.phase === 'move' && !busy && !asking ? L.movable(G.tokens, me(), G.die, G.rule) : [];
  const list = G.seats.flatMap(c => [0, 1, 2, 3].map(i => [c, i])).sort((a, b) => (a[0] === me()) - (b[0] === me()));
  return list.map(([c, i]) => {
    const [x, y, k] = spot(c, i), lit = c === me() && can.includes(i);
    // 位置は外側、動きは内側の g で分ける
    return `<g data-tok="${c}-${i}" ${lit ? `data-act="token" data-v="${i}" role="button" tabindex="0" aria-label="${NAME[c]}の駒${i + 1}を動かす"` : ''}><g transform="translate(${x} ${y})">${lit ? `<circle class="hit" r="24" fill="transparent"/><circle class="pulse" r="${22 * k + 1}" fill="none" stroke="#ff8a00" stroke-width="6"/>` : ''}<g transform="scale(${k})">${pawn(c, lit)}</g></g></g>`;
  }).join('');
}
function overlaySvg() {
  const veil = `<rect width="${W}" height="${H}" fill="#1a060c" opacity=".55"/>`, sub = '#8fc0e6', cx = W / 2, cy = H / 2;
  if (asking) return veil + at(cx, cy, button('home', '', 'ホームに戻る', -130, 112, ICON.home, sub) + button('next', '', '最初からやり直す', 0, 112, ICON.again) + button('cancel', '', '続ける', 130, 112, ICON.close, sub), face(viewer()));
  if (G.phase === 'start') {
    const LABEL = { human: '人', bot: 'ロボット', none: 'なし' };
    const seat = c => { const [x, y] = yard(c), k = G.kinds[c]; return at(x, y, `<g data-act="seat" data-v="${c}" role="button" tabindex="0" aria-label="${NAME[c]}の席：${LABEL[k]}"><rect x="-92" y="-85" width="184" height="184" rx="34" fill="#0005"/><rect class="hit" x="-92" y="-92" width="184" height="184" rx="34" fill="${k === 'none' ? '#d9c8ab' : C[c][2]}" stroke="${C[c][0]}" stroke-width="8"/><g transform="scale(${k === 'none' ? 1.3 : 1.65})">${ICON[k]}</g></g>`); };
    const ok = playing().length > 1;
    return `<rect width="${W}" height="${H}" fill="#1a060c" opacity=".4"/>` + [0, 1, 2, 3].map(seat).join('') +
      at(cx, cy, Object.keys(RULES).map((key, k) => ruleButton(key, -216 + k * 160)).join('') + `<g opacity="${ok ? 1 : .35}">${button('begin', '', 'はじめる', 236, 112, ICON.play)}</g>`);
  }
  if (G.phase === 'over') return veil + at(cx, cy, button('next', '', `${NAME[me()]}の勝ち。もう一局`, 0, 290, at(-86, 0, star(32, '#fff', DARK, 4)) + at(0, 0, pawn(me()), ' scale(2.1)') + at(86, 0, ICON.again)), face(viewer()));
  return '';
}
function draw() {
  layout();
  const mx = tall ? W / 2 : ox + S + EDGE + 40, my = tall ? oy + S + EDGE + 40 : H / 2;
  const menu = asking ? '' : `<g data-act="ask" role="button" tabindex="0" aria-label="メニュー"><rect class="hit" x="${mx - 32}" y="${my - 28}" width="64" height="56" rx="18" fill="#a4633a"/>${at(mx, my, line('M-15 -12H15M-15 0H15M-15 12H15', '#ffe9c8', 5))}</g>`;
  $('board').setAttribute('viewBox', `0 0 ${W} ${H}`);
  const over = overlaySvg();
  // 人数選びと勝ちの画面でもホームへ戻れるよう、メニューは一番手前に置く
  $('board').innerHTML = at(ox, oy, boardSvg()) + `<g>${tokensSvg()}</g>` + dieSvg() + over + menu;
  $('status').textContent = G.phase === 'start' ? '席ごとに、人・ロボット・なしを選んでください' : G.phase === 'over' ? `${NAME[me()]}の勝ちです` : thrown ? '' : `${NAME[me()]}の番です${G.phase === 'move' ? `。出た目は${G.die}` : ''}`;
}

/* ---- 操作 ---- */
async function press(g) {
  const { act, v } = g.dataset;
  if (act === 'roll' || act === 'token') { if (!busy) await work(() => acts[act](v)); return; }
  // メニューはロボットの番でもすぐ開ける。やり直しは、動いている駒が止まってから
  if (act === 'next') while (busy) await sleep(40);
  asking = false;
  acts[act](v);
  if (!busy) save();
  draw();
  go();
}
$('board').addEventListener('click', e => { const g = e.target.closest('[role=button]'); if (g) press(g); });
$('board').addEventListener('keydown', async e => {
  const g = e.target.closest('[role=button]');
  if (!g || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  await press(g);
  $('board').querySelector('[data-act]:not([data-act=ask])')?.focus();
});

const old = load();
G = blank();
if (old?.tokens) {
  G = { ...G, ...old };
  // ロボットがなかった版の対局は、全員を人として続ける
  if (!old.kinds && G.seats.length) G.kinds = [0, 1, 2, 3].map(c => (G.seats.includes(c) ? 'human' : 'none'));
}
draw();
if (G.phase === 'move') work(resolve); else go();
const ro = new ResizeObserver(() => { if (!busy) draw(); });
ro.observe($('board'));
}
