// ルドーのルール（画面に依存しない純粋な関数）
// 色 0〜3 は左上から時計回り。駒の位置: -1=陣地、0〜50=外周、51〜55=自分の色の道、56=ゴール
(function (root) {
  const GOAL = 56, HOME = -1;

  // 外周52マスの座標 [列, 行]（15×15）。色0のスタートから時計回り
  const RING = [];
  let quarter = [[1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0], [7, 0], [8, 0]];
  for (let k = 0; k < 4; k++) { RING.push(...quarter); quarter = quarter.map(([x, y]) => [14 - y, x]); }

  const ringIndex = (color, pos) => (pos >= 0 && pos <= 50 ? (color * 13 + pos) % 52 : null);
  function cell(color, pos) {
    if (pos <= 50) return RING[ringIndex(color, pos)];
    let c = [pos - 50, 7];
    for (let k = 0; k < color; k++) c = [14 - c[1], c[0]];
    return c;
  }

  const initial = () => [0, 1, 2, 3].map(() => Array(4).fill(HOME));

  // 選べるルール
  //   start: 'out'=最初の1個は出た状態 / 'three'=コースに駒がなければ3回まで振れる / 'one'=1回だけ
  //   block: true なら相手の駒を追い越せない（同じマスに止まって帰すことはできる）
  //   exact: true ならゴールはぴったりの目だけ。false なら目が余っても入れる
  const DEFAULTS = { start: 'three', block: false, exact: true };

  const target = (pos, die) => (pos === HOME ? 0 : Math.min(GOAL, pos + die));
  function movable(tokens, color, die, rule = DEFAULTS) {
    const wall = new Set(rule.block ? tokens.flatMap((t, c) => (c === color ? [] : t.map(p => ringIndex(c, p)))) : []);
    wall.delete(null);
    return [0, 1, 2, 3].filter(i => {
      const pos = tokens[color][i];
      if (pos === HOME) return die === 6;
      if (pos === GOAL || (rule.exact && pos + die > GOAL)) return false;
      for (let p = pos + 1; p < target(pos, die); p++) if (wall.has(ringIndex(color, p))) return false;
      return true;
    });
  }
  // 駒を動かす。hits は陣地に帰された相手の駒 [色, 番号]
  function move(tokens, color, i, die) {
    const next = tokens.map(t => [...t]), to = target(tokens[color][i], die);
    next[color][i] = to;
    const hits = [], at = ringIndex(color, to);
    if (at !== null) next.forEach((t, c) => t.forEach((pos, k) => {
      if (c !== color && ringIndex(c, pos) === at) { t[k] = HOME; hits.push([c, k]); }
    }));
    return { tokens: next, to, hits, again: die === 6, won: next[color].every(p => p === GOAL) };
  }
  const onCourse = (tokens, color) => tokens[color].some(p => p !== HOME && p !== GOAL);

  // 外周のマス at にいる color の駒を、次の1投で帰せる相手の駒の数
  function threats(tokens, color, at, seats) {
    let n = 0;
    for (const c of seats) if (c !== color) for (const p of tokens[c]) {
      if (p === HOME) { if (at === c * 13) { n++; break; } } // 6で出てくる
      else for (let d = 1; d <= 6 && p + d <= 50; d++) if (ringIndex(c, p + d) === at) n++;
    }
    return n;
  }
  // ロボットの手。ゴール、相手を帰す、駒を出す、危ない場所から逃げる、の順に重く見る
  function choose(tokens, color, die, rule, seats) {
    let best = null, top = -Infinity;
    for (const i of movable(tokens, color, die, rule)) {
      const from = tokens[color][i], r = move(tokens, color, i, die);
      const risk = (t, pos) => { const at = ringIndex(color, pos); return at === null ? 0 : Math.min(2, threats(t, color, at, seats)) * (8 + pos * .5); };
      let score = r.to * .1 + risk(tokens, from) - risk(r.tokens, r.to);
      if (r.to === GOAL) score += 60;
      else if (r.to > 50 && from <= 50) score += 25;
      if (from === HOME) score += 35;
      for (const [c, k] of r.hits) score += 30 + tokens[c][k];
      if (score > top) { top = score; best = i; }
    }
    return best;
  }

  const api = { GOAL, HOME, DEFAULTS, RING, ringIndex, cell, initial, movable, move, onCourse, choose };
  if (typeof module !== 'undefined') module.exports = api; else root.Ludo = api;
})(this);
