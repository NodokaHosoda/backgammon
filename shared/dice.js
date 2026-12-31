// どのゲームでも使うサイコロ。c は色 [面, ふち, 目]
(function (root) {
  const SIZE = 66, rad = d => d * Math.PI / 180;
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

  // 偏りのない 0〜n-1
  function random(n) {
    const a = new Uint8Array(1), top = 256 - 256 % n;
    do crypto.getRandomValues(a); while (a[0] >= top);
    return a[0] % n;
  }
  const roll = () => random(6) + 1;

  // 1面。中心が原点
  const face = (v, c) => `<rect x="-33" y="-33" width="66" height="66" rx="9" fill="${c[1]}"/><rect x="-32" y="-32" width="64" height="64" rx="13" fill="${c[0]}"/>
  ${PIPS[v].map(k => `<circle cx="${(k % 3 - 1) * 18}" cy="${(Math.floor(k / 3) - 1) * 18}" r="6.5" fill="${c[2]}"/>`).join('')}`;
  const shadow = (x, y, deg, lift) => `<rect x="-33" y="-33" width="66" height="66" rx="12" fill="#000" opacity="${.32 - Math.min(.18, lift / 600)}" transform="translate(${x + 2 + lift * .35} ${y + 6 + lift * .5}) rotate(${deg})"/>`;
  // 止まっているサイコロ
  const still = (x, y, v, c, used, deg = 0) => `<g class="die" data-v="${v}" opacity="${used ? .35 : 1}">${shadow(x, y, deg, 0)}<g transform="translate(${x} ${y}) rotate(${deg})">${face(v, c)}</g></g>`;

  // 立方体を真上から見た図。roll は進行方向への残り回転、yaw は盤の上での向き（どちらも度）
  function cube(x, y, roll, yaw, size, sides, c0) {
    const [c, s, C, S] = [Math.cos(rad(roll)), Math.sin(rad(roll)), Math.cos(rad(yaw)), Math.sin(rad(yaw))];
    const turn = ([a, b, d]) => { const u = a * c - d * s; return [u * C - b * S, u * S + b * C, a * s + d * c]; };
    const X = turn([1, 0, 0]), Y = turn([0, 1, 0]), Z = turn([0, 0, 1]), neg = v => v.map(n => -n);
    // [法線, 面の横軸, 面の縦軸]。向かい合う面の目の合計は7
    const faces = [[Z, X, Y], [neg(Z), neg(X), Y], [X, neg(Z), Y], [neg(X), Z, Y], [Y, X, neg(Z)], [neg(Y), X, Z]];
    return faces.map(([n, a, b], i) => ({ n, a, b, v: sides[i] })).filter(f => f.n[2] > .01).sort((f, g) => f.n[2] - g.n[2]).map(({ n, a, b, v }) =>
      `<g transform="translate(${x} ${y}) scale(${size}) matrix(${[a[0], a[1], b[0], b[1], n[0] * SIZE / 2, n[1] * SIZE / 2].map(q => q.toFixed(4)).join(' ')})">${face(v, c0)}<rect x="-33" y="-33" width="66" height="66" rx="9" fill="#000" opacity="${((1 - n[2]) * .42).toFixed(3)}"/></g>`).join('');
  }
  // 手から離れて2回はずむ高さ
  function bounce(u) {
    if (u < .2) return 95 * (1 - (u / .2) ** 2);
    for (const [a, b, h] of [[.2, .38, 34], [.38, .48, 9]]) if (u < b) { const q = (u - a) / (b - a); return 4 * h * q * (1 - q); }
    return 0;
  }
  // 投げるサイコロ。deg は進む向き＝止まったときの向き、turns は90度の転がりを何回するか
  function thrown(v, color, deg, turns, time) {
    const others = [1, 2, 3, 4, 5, 6].filter(n => n !== v && n !== 7 - v), a = others[Math.floor(Math.random() * 4)];
    const b = others.find(n => n !== a && n !== 7 - a);
    return { color, deg, turns, time, sides: [v, 7 - v, a, 7 - a, b, 7 - b], spin: (Math.random() < .5 ? -1 : 1) * (60 + Math.random() * 90) };
  }
  // 投げてから t ミリ秒後の姿。(gx, gy) に止まる
  function frame(d, t, gx, gy) {
    const u = Math.min(1, t / d.time), left = d.turns * (1 - u) ** 1.6;
    // 面で少し踏みとどまり、角を越えるとパタンと倒れる
    const n = Math.floor(left), f = left - n, ground = Math.min(1, u / .48);
    const q = n + f + (f * f * (3 - 2 * f) - f) * ground, go = q * SIZE;
    const x = gx - go * Math.cos(rad(d.deg)), y = gy - go * Math.sin(rad(d.deg));
    const roll = q * 90, yaw = d.deg + d.spin * Math.max(0, 1 - u / .48) ** 2;
    const lift = bounce(u) + SIZE / 2 * (Math.abs(Math.cos(rad(roll))) + Math.abs(Math.sin(rad(roll))) - 1);
    return shadow(x, y, yaw, lift) + cube(x, y, roll, yaw, 1 + lift / 260, d.sides, d.color);
  }
  root.Dice = { SIZE, random, roll, face, still, thrown, frame };
})(this);
