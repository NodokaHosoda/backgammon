// バックギャモンのルール（画面に依存しない純粋な関数）
// プレイヤー0: 23→0 へ進む（陣地 0〜5）。プレイヤー1: 0→23 へ進む（陣地 18〜23）。
// points[i] は正ならプレイヤー0、負ならプレイヤー1の駒数。
// 移動元: バーは プレイヤー0=24 / プレイヤー1=-1。移動先: ゴールは プレイヤー0=-1 / プレイヤー1=24。
(function (root) {
  const barOf = p => (p === 0 ? 24 : -1);
  const offOf = p => (p === 0 ? -1 : 24);
  const own = (b, p, i) => Math.max(0, p === 0 ? b.points[i] : -b.points[i]);

  function initial() {
    const points = Array(24).fill(0);
    points[23] = 2; points[12] = 5; points[7] = 3; points[5] = 5;
    points[0] = -2; points[11] = -5; points[16] = -3; points[18] = -5;
    return { points, bar: [0, 0], off: [0, 0] };
  }
  const clone = b => ({ points: [...b.points], bar: [...b.bar], off: [...b.off] });

  // ゴールまでの距離（1〜24、バーは25）
  const distance = (p, i) => (p === 0 ? i + 1 : 24 - i);

  function pips(b, p) {
    let n = b.bar[p] * 25;
    for (let i = 0; i < 24; i++) n += own(b, p, i) * distance(p, i);
    return n;
  }
  function farthest(b, p) {
    if (b.bar[p]) return 25;
    let far = 0;
    for (let i = 0; i < 24; i++) if (own(b, p, i)) far = Math.max(far, distance(p, i));
    return far;
  }

  // 目1つぶんで動かせる手（「なるべく多くの目を使う」規則は考慮しない）
  function singles(b, p, die) {
    const dir = p === 0 ? -1 : 1;
    const far = farthest(b, p);
    const froms = [];
    if (b.bar[p]) froms.push(barOf(p));
    else for (let i = 0; i < 24; i++) if (own(b, p, i)) froms.push(i);
    const out = [];
    for (const from of froms) {
      const to = from + dir * die;
      if (to >= 0 && to < 24) {
        if (own(b, 1 - p, to) < 2) out.push({ from, to, die });
      } else if (far <= 6) {
        const d = distance(p, from);
        if (d === die || (d < die && d === far)) out.push({ from, to: offOf(p), die });
      }
    }
    return out;
  }

  function apply(b, p, m) {
    const n = clone(b);
    const s = p === 0 ? 1 : -1;
    if (m.from === barOf(p)) n.bar[p]--; else n.points[m.from] -= s;
    if (m.to === offOf(p)) n.off[p]++;
    else if (n.points[m.to] === -s) { n.points[m.to] = s; n.bar[1 - p]++; }
    else n.points[m.to] += s;
    return n;
  }
  function without(dice, die) {
    const d = [...dice];
    d.splice(d.indexOf(die), 1);
    return d;
  }

  // 残りの目を最大いくつ使えるか
  function maxUse(b, p, dice) {
    let best = 0;
    for (const die of new Set(dice)) {
      const rest = without(dice, die);
      for (const m of singles(b, p, die)) {
        best = Math.max(best, 1 + maxUse(apply(b, p, m), p, rest));
        if (best === dice.length) return best;
      }
    }
    return best;
  }

  // 公式ルールの合法手: 目は使えるだけ使う。片方しか使えないなら大きい目を使う。
  function legalMoves(b, p, dice) {
    const max = maxUse(b, p, dice);
    if (!max) return [];
    let out = [];
    for (const die of new Set(dice)) {
      const rest = without(dice, die);
      for (const m of singles(b, p, die))
        if (1 + maxUse(apply(b, p, m), p, rest) === max) out.push(m);
    }
    if (max === 1 && dice.length === 2 && dice[0] !== dice[1]) {
      const big = out.filter(m => m.die === Math.max(...dice));
      if (big.length) out = big;
    }
    return out;
  }

  // 1つの駒が行ける場所。続けて動かす場合も含む。Map(移動先 → 手の配列)
  function destinations(b, p, dice, from) {
    const found = new Map();
    let layer = [{ b, dice, at: from, path: [] }];
    while (layer.length) {
      const next = [];
      for (const s of layer) {
        if (s.at === offOf(p) || !s.dice.length) continue;
        for (const m of legalMoves(s.b, p, s.dice)) {
          if (m.from !== s.at) continue;
          const path = [...s.path, m];
          if (!found.has(m.to)) found.set(m.to, path);
          next.push({ b: apply(s.b, p, m), dice: without(s.dice, m.die), at: m.to, path });
        }
      }
      layer = next;
    }
    return found;
  }

  // 勝ち方の倍率: 1=通常 2=ギャモン 3=バックギャモン
  function winKind(b, winner) {
    const loser = 1 - winner;
    if (b.off[loser]) return 1;
    return farthest(b, loser) >= 19 ? 3 : 2;
  }

  const api = { initial, clone, own, pips, singles, apply, without, legalMoves, destinations, winKind, barOf, offOf };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(this);
