const test = require('node:test');
const assert = require('node:assert');
const R = require('../rules.js');
const board = (pts, bar = [0, 0], off = [0, 0]) => {
  const points = Array(24).fill(0);
  for (const i in pts) points[i] = pts[i];
  return { points, bar, off };
};

test('初期配置は15個ずつ、167ピップ', () => {
  const b = R.initial();
  for (const p of [0, 1]) {
    assert.equal(b.points.reduce((n, _, i) => n + R.own(b, p, i), 0), 15);
    assert.equal(R.pips(b, p), 167);
  }
});
test('相手が2個以上いる場所には入れない', () => {
  assert.ok(!R.legalMoves(R.initial(), 0, [5]).some(m => m.from === 23));
});
test('1個だけの相手の駒はバーに送る', () => {
  const b = R.apply(board({ 10: 1, 7: -1 }), 0, { from: 10, to: 7, die: 3 });
  assert.equal(b.points[7], 1);
  assert.deepEqual(b.bar, [0, 1]);
});
test('バーの駒が先', () => {
  const b = board({ 10: 2, 20: -2 }, [1, 0]);
  assert.deepEqual(R.legalMoves(b, 0, [3]), [{ from: 24, to: 21, die: 3 }]);
  assert.deepEqual(R.legalMoves(b, 0, [4]), []);
  assert.deepEqual(R.legalMoves(board({ 3: -2 }, [0, 1]), 1, [5]), [{ from: -1, to: 4, die: 5 }]);
});
test('片方しか使えないなら大きい目', () => {
  // 20から 6→14 か 5→15 のどちらも動けるが、続きの 9 は塞がれている
  const c = board({ 20: 1, 9: -2 });
  assert.deepEqual(R.legalMoves(c, 0, [6, 5]), [{ from: 20, to: 14, die: 6 }]);
});
test('両方使える手があればそれが強制', () => {
  // 20から 6→14→(3)11 は可、3→17→(6)11 は17が塞がれ不可。
  const b = board({ 20: 1, 17: -2 });
  assert.deepEqual(R.legalMoves(b, 0, [6, 3]).map(m => m.die), [6]);
});
test('ベアオフ: 全部陣地に入ってから、大きい目は一番奥の駒だけ', () => {
  assert.ok(!R.legalMoves(board({ 2: 1, 8: 1 }), 0, [3]).some(m => m.to === -1));
  assert.deepEqual(R.legalMoves(board({ 3: 1, 1: 1 }), 0, [6]), [{ from: 3, to: -1, die: 6 }]);
  assert.deepEqual(R.legalMoves(board({ 20: -1, 22: -1 }), 1, [6]), [{ from: 20, to: 24, die: 6 }]);
});
test('ゾロ目は1つの駒を4回まで動かせる', () => {
  const d = R.destinations(board({ 20: 1 }), 0, [2, 2, 2, 2], 20);
  assert.deepEqual([...d.keys()], [18, 16, 14, 12]);
  assert.equal(d.get(12).length, 4);
});
test('ギャモン・バックギャモンの判定', () => {
  assert.equal(R.winKind(board({ 20: -14 }, [0, 0], [15, 1]), 0), 1);
  assert.equal(R.winKind(board({ 10: -15 }, [0, 0], [15, 0]), 0), 2);
  assert.equal(R.winKind(board({ 5: -1, 20: -14 }, [0, 0], [15, 0]), 0), 3);
  assert.equal(R.winKind(board({ 20: -14 }, [0, 1], [15, 0]), 0), 3);
});
test('ランダムな200局が必ず終わり、駒は常に15個', () => {
  const die = () => 1 + Math.floor(Math.random() * 6);
  for (let g = 0; g < 200; g++) {
    let b = R.initial(), p = g % 2, turns = 0;
    while (b.off[0] < 15 && b.off[1] < 15) {
      assert.ok(++turns < 5000);
      const x = die(), y = die();
      let dice = x === y ? [x, x, x, x] : [x, y], ms;
      while (dice.length && (ms = R.legalMoves(b, p, dice)).length) {
        const m = ms[Math.floor(Math.random() * ms.length)];
        b = R.apply(b, p, m); dice = R.without(dice, m.die);
        for (const q of [0, 1])
          assert.equal(b.points.reduce((n, _, i) => n + R.own(b, q, i), 0) + b.bar[q] + b.off[q], 15);
      }
      p = 1 - p;
    }
  }
});
