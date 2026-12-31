// ルドーのルール（画面に依存しない純粋な関数）
// 色 0〜3 は左上から時計回り。駒の位置: -1=陣地、0〜50=外周、51〜55=自分の色の道、56=ゴール
(function (root) {
  const GOAL = 56, HOME = -1;
  const SEATS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };

  // 外周52マスの座標 [列, 行]（15×15）。色0のスタートから時計回り
  const RING = [];
  let quarter = [[1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0], [7, 0], [8, 0]];
  for (let k = 0; k < 4; k++) { RING.push(...quarter); quarter = quarter.map(([x, y]) => [14 - y, x]); }

  const ringIndex = (color, pos) => (pos >= 0 && pos <= 50 ? (color * 13 + pos) % 52 : null);
  // 安全マス: 各色のスタートと、その8つ先
  const isSafe = i => i % 13 === 0 || i % 13 === 8;
  function cell(color, pos) {
    if (pos <= 50) return RING[ringIndex(color, pos)];
    let c = [pos - 50, 7];
    for (let k = 0; k < color; k++) c = [14 - c[1], c[0]];
    return c;
  }

  const initial = () => [0, 1, 2, 3].map(() => Array(4).fill(HOME));

  // 動かせる駒の番号
  function movable(tokens, color, die) {
    return [0, 1, 2, 3].filter(i => {
      const pos = tokens[color][i];
      return pos === HOME ? die === 6 : pos + die <= GOAL;
    });
  }
  // 駒を動かす。hits は陣地に帰された相手の駒 [色, 番号]
  function move(tokens, color, i, die) {
    const next = tokens.map(t => [...t]);
    const from = tokens[color][i], to = from === HOME ? 0 : from + die;
    next[color][i] = to;
    const hits = [], at = ringIndex(color, to);
    if (at !== null && !isSafe(at)) next.forEach((t, c) => t.forEach((pos, k) => {
      if (c !== color && ringIndex(c, pos) === at) { t[k] = HOME; hits.push([c, k]); }
    }));
    return { tokens: next, to, hits, again: die === 6 || hits.length > 0 || to === GOAL, won: next[color].every(p => p === GOAL) };
  }

  const api = { GOAL, HOME, SEATS, RING, ringIndex, isSafe, cell, initial, movable, move };
  if (typeof module !== 'undefined') module.exports = api; else root.Ludo = api;
})(this);
