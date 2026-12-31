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
test('相手の駒に重なると陣地へ帰し、もう一度振れる', () => {
  // 色2の位置 p は色0から見て (26+p)%52
  const r = L.move(set({ 0: [2, -1, -1, -1], 2: [31, -1, -1, -1] }), 0, 0, 3);
  assert.deepEqual(r.hits, [[2, 0]]);
  assert.equal(r.tokens[2][0], -1);
  assert.ok(r.again);
});
test('安全マスと自分の色の道では帰されない', () => {
  assert.deepEqual(L.move(set({ 0: [5, -1, -1, -1], 2: [34, -1, -1, -1] }), 0, 0, 3).hits, []);
  assert.deepEqual(L.move(set({ 0: [50, -1, -1, -1], 2: [51, -1, -1, -1] }), 0, 0, 1).hits, []);
});
test('ランダムな200局が必ず終わる', () => {
  for (let g = 0; g < 200; g++) {
    const seats = L.SEATS[2 + g % 3];
    let t = L.initial(), k = 0, n = 0, won = false;
    while (!won) {
      assert.ok(++n < 20000);
      const die = 1 + Math.floor(Math.random() * 6), m = L.movable(t, seats[k], die);
      let again = false;
      if (m.length) { const r = L.move(t, seats[k], m[Math.floor(Math.random() * m.length)], die); ({ tokens: t, again, won } = r); }
      assert.ok(t.flat().every(p => p >= -1 && p <= 56));
      if (!again) k = (k + 1) % seats.length;
    }
  }
});
