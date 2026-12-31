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

/* ---- ゲーム一覧。1行足すとホームに並ぶ ---- */
const GAMES = [
  { name: 'バックギャモン', path: 'backgammon/index.html', art: backgammonArt,
    playing: () => ['roll', 'move', 'double'].includes(saved('backgammon-v1')?.phase) }
];

function show() {
  document.getElementById('games').innerHTML = GAMES.map(g =>
    `<a href="${g.path}"><svg viewBox="0 0 640 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${g.art()}</svg><b>${g.name}</b>${g.playing() ? '<small>途中</small>' : ''}</a>`).join('');
}
show();
addEventListener('pageshow', e => { if (e.persisted) show(); }); // 「戻る」で帰ってきたとき
}
