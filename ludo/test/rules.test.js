const test = require('node:test');
const assert = require('node:assert');
const L = require('../rules.js');
const set = o => { const t = L.initial(); for (const c in o) t[c] = o[c]; return t; };

test('外周は52マスで重複がなく、隣どうしつながっている', () => {
  assert.equal(new Set(L.RING.map(String)).size, 52);
  L.RING.forEach(([x, y], i) => {
    const [a, b] = L.RING[(i + 1) % 52];
    assert.equal(Math.max(Math.abs(a - x), Math.abs(b - y)), 1);
  });
});
test('どの色も外周の最後から自分の道、中央へと続く', () => {
  for (let c = 0; c < 4; c++) {
    for (let p = 50; p < 56; p++) {
      const [x, y] = L.cell(c, p), [a, b] = L.cell(c, p + 1);
      assert.equal(Math.abs(a - x) + Math.abs(b - y), 1);
    }
    const [x, y] = L.cell(c, 56);
    assert.equal(Math.abs(x - 7) + Math.abs(y - 7), 1);
  }
});
test('陣地から出られるのは6だけ', () => {
  assert.deepEqual(L.movable(L.initial(), 0, 5), []);
  assert.deepEqual(L.movable(L.initial(), 0, 6), [0, 1, 2, 3]);
  assert.equal(L.move(L.initial(), 0, 1, 6).to, 0);
});
test('ゴールはぴったりの目だけ', () => {
  const t = set({ 0: [54, 56, 56, 56] });
  assert.deepEqual(L.movable(t, 0, 3), []);
  assert.deepEqual(L.movable(t, 0, 2), [0]);
  assert.ok(L.move(t, 0, 0, 2).won);
});
test('ゴールの目が余ってもよい設定', () => {
  const t = set({ 0: [54, 56, 56, 56] }), rule = { ...L.DEFAULTS, exact: false };
  assert.deepEqual(L.movable(t, 0, 5, rule), [0]);
  assert.equal(L.move(t, 0, 0, 5).to, 56);
});
test('相手の駒に重なると陣地へ帰す。振り直しは6だけ', () => {
  // 色2の位置 p は色0から見て (26+p)%52
  const t = set({ 0: [2, -1, -1, -1], 2: [31, -1, -1, -1] }), r = L.move(t, 0, 0, 3);
  assert.deepEqual(r.hits, [[2, 0]]);
  assert.equal(r.tokens[2][0], -1);
  assert.ok(!r.again);
  assert.ok(L.move(t, 0, 1, 6).again);
});
test('スタートのマスでも帰される。自分の色の道では帰されない', () => {
  assert.deepEqual(L.move(set({ 2: [26, -1, -1, -1] }), 0, 0, 6).hits, [[2, 0]]);
  assert.deepEqual(L.move(set({ 0: [50, -1, -1, -1], 2: [51, -1, -1, -1] }), 0, 0, 1).hits, []);
});
test('ブロックあり: 相手を追い越せないが、同じマスには止まれる。自分の駒は越せる', () => {
  const rule = { ...L.DEFAULTS, block: true }, t = set({ 0: [2, -1, -1, -1], 2: [31, -1, -1, -1] });
  assert.deepEqual(L.movable(t, 0, 4, rule), []);
  assert.deepEqual(L.movable(t, 0, 3, rule), [0]);
  assert.deepEqual(L.movable(t, 0, 4), [0]);
  assert.deepEqual(L.movable(set({ 0: [2, 4, -1, -1] }), 0, 4, rule), [0, 1]);
});
test('ロボットの手: 動ける駒だけを選び、帰す・ゴール・逃げるを優先する', () => {
  const all = [0, 1, 2, 3], R = L.DEFAULTS;
  assert.equal(L.choose(L.initial(), 0, 3, R, all), null);
  assert.equal(L.choose(set({ 0: [2, 20, -1, -1], 2: [31, -1, -1, -1] }), 0, 3, R, all), 0);
  assert.equal(L.choose(set({ 0: [10, 53, -1, -1] }), 0, 3, R, [0, 2]), 1);
  assert.equal(L.choose(set({ 0: [5, 40, 56, 56], 2: [12, -1, -1, -1] }), 0, 5, R, [0, 2]), 1);
});
test('ロボットはでたらめに動かすより強い', () => {
  let wins = 0;
  for (let g = 0; g < 300; g++) {
    let t = L.initial(), c = g % 2 ? 0 : 2, won = false;
    while (!won) {
      const die = 1 + Math.floor(Math.random() * 6), m = L.movable(t, c, die);
      let again = false;
      if (m.length) ({ tokens: t, again, won } = L.move(t, c, c ? m[Math.floor(Math.random() * m.length)] : L.choose(t, 0, die, L.DEFAULTS, [0, 2]), die));
      if (won && c === 0) wins++;
      if (!again) c = 2 - c;
    }
  }
  assert.ok(wins > 180, `300局中${wins}勝`);
});
test('ランダムな200局が必ず終わる', () => {
  for (let g = 0; g < 200; g++) {
    const seats = [[0, 2], [0, 1, 2], [0, 1, 2, 3]][g % 3], rule = { ...L.DEFAULTS, block: g % 2 === 0, exact: g % 5 > 0 };
    let t = L.initial(), k = 0, n = 0, won = false;
    while (!won) {
      assert.ok(++n < 20000);
      const die = 1 + Math.floor(Math.random() * 6), m = L.movable(t, seats[k], die, rule);
      let again = false;
      if (m.length) { const r = L.move(t, seats[k], m[Math.floor(Math.random() * m.length)], die); ({ tokens: t, again, won } = r); }
      assert.ok(t.flat().every(p => p >= -1 && p <= 56));
      if (!again) k = (k + 1) % seats.length;
    }
  }
});
