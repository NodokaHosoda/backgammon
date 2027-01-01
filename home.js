{
const saved = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

/* ---- 絵の部品 ---- */
const piece = (x, y, fill, edge, r = 40) => `<circle cx="${x + 3}" cy="${y + 7}" r="${r}" fill="#0005"/><circle cx="${x}" cy="${y}" r="${r - 1.5}" fill="${fill}" stroke="${edge}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${r - 14}" fill="none" stroke="${edge}" stroke-width="3.5"/>`;
const white = (x, y) => piece(x, y, '#fff4da', '#d8bd8c'), red = (x, y) => piece(x, y, '#c9303c', '#7f1522');
const dice = (x, y, deg, fill, ink, dots) => `<g transform="translate(${x} ${y}) rotate(${deg})"><rect x="-44" y="-36" width="96" height="96" rx="20" fill="#0005"/><rect x="-48" y="-48" width="96" height="96" rx="20" fill="${fill}"/>${dots.map(k => `<circle cx="${(k % 3 - 1) * 27}" cy="${(Math.floor(k / 3) - 1) * 27}" r="9.5" fill="${ink}"/>`).join('')}</g>`;

function backgammonArt() {
  let s = '<rect width="640" height="400" fill="#1b456d"/>';
  for (let i = 0; i < 7; i++) {
    const x = 50 + i * 90;
    s += `<path d="M${x - 43} 0L${x} 185L${x + 43} 0Z" fill="${i % 2 ? '#d0a765' : '#4f86b0'}"/><path d="M${x - 43} 400L${x} 215L${x + 43} 400Z" fill="${i % 2 ? '#4f86b0' : '#d0a765'}"/>`;
  }
  s += [[50, 40], [50, 118], [320, 40], [590, 360]].map(p => white(...p)).join('') + [[140, 360], [140, 282], [140, 204], [500, 40], [500, 118]].map(p => red(...p)).join('');
  return s + dice(300, 235, -14, '#fff4da', '#3b0f1c', [0, 2, 4, 6, 8]) + dice(420, 265, 17, '#c9303c', '#fff', [0, 4, 8]);
}

function ludoArt() {
  const C = ['#d3343f', '#3f9d5a', '#f2b92f', '#2f82c8'], E = ['#8a1822', '#1f6236', '#a87508', '#164f82'];
  const sq = (x, y, f) => `<rect x="${x}" y="${y}" width="60" height="60" fill="${f}" stroke="#c9a877" stroke-width="2.5"/>`;
  let s = '<rect width="640" height="400" fill="#fff4da"/>';
  // 盤の中央あたりを大きく切り取った絵
  s += `<path d="M0 0H230V110H0Z" fill="${C[0]}"/><path d="M410 0H640V110H410Z" fill="${C[1]}"/><path d="M410 290H640V400H410Z" fill="${C[2]}"/><path d="M0 290H230V400H0Z" fill="${C[3]}"/>`;
  for (let i = 0; i < 4; i++) for (let r = 0; r < 3; r++) { s += sq(-10 + i * 60, 110 + r * 60, r === 1 ? C[0] : '#fff4da') + sq(410 + i * 60, 110 + r * 60, r === 1 ? C[2] : '#fff4da'); }
  for (let i = 0; i < 2; i++) for (let r = 0; r < 3; r++) { s += sq(230 + r * 60, -10 + i * 60, r === 1 ? C[1] : '#fff4da') + sq(230 + r * 60, 290 + i * 60, r === 1 ? C[3] : '#fff4da'); }
  [['230 110L230 290', 0], ['230 110L410 110', 1], ['410 110L410 290', 2], ['230 290L410 290', 3]].forEach(([p, c]) => { s += `<path d="M${p}L320 200Z" fill="${C[c]}" stroke="#fff4da" stroke-width="3"/>`; });
  const pawn = (x, y, c) => piece(x, y, C[c], E[c], 38) + `<circle cx="${x}" cy="${y}" r="15" fill="#fff" opacity=".55"/>`;
  return s + pawn(80, 140, 0) + pawn(500, 260, 2) + pawn(140, 330, 3) + pawn(560, 70, 1) + dice(320, 205, 12, '#fff', '#3b0f1c', [0, 2, 3, 5, 6, 8]);
}

function scoreArt() {
  const card = (x, c, d, n) => `<rect x="${x}" width="320" height="400" fill="${c}"/><rect x="${x + 45}" y="62" width="230" height="276" rx="30" fill="#0004"/><rect x="${x + 40}" y="52" width="230" height="276" rx="30" fill="${d}"/><text x="${x + 155}" y="198" font-size="250" font-weight="900" fill="#fff" text-anchor="middle" dominant-baseline="central">${n}</text><path d="M${x + 40} 190h230" stroke="${c}" stroke-width="7"/>`;
  return card(0, '#d3343f', '#8a1822', 7) + card(320, '#2f82c8', '#164f82', 5);
}

/* ---- ゲーム一覧。1行足すとホームに並ぶ ---- */
const GAMES = [
  { name: 'バックギャモン', path: 'backgammon/index.html', art: backgammonArt,
    playing: () => ['roll', 'move', 'double'].includes(saved('backgammon-v1')?.phase) },
  { name: 'ルドー', path: 'ludo/index.html', art: ludoArt,
    playing: () => ['roll', 'move'].includes(saved('ludo-v1')?.phase) },
  { name: 'スコアボード', path: 'scoreboard/index.html', art: scoreArt,
    playing: () => !!saved('scoreboard-v1')?.scores?.some(v => v > 0) }
];

function show() {
  document.getElementById('games').innerHTML = GAMES.map(g =>
    `<a href="${g.path}"><svg viewBox="0 0 640 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${g.art()}</svg><b>${g.name}</b>${g.playing() ? '<small>途中</small>' : ''}</a>`).join('');
}
show();
addEventListener('pageshow', e => { if (e.persisted) show(); }); // 「戻る」で帰ってきたとき
}
