{
const $ = id => document.getElementById(id), KEY = 'scoreboard-v1', MAX = 999;
const NAME = ['赤', '青', '黄', '緑'];
const COLOR = [['#d3343f', '#8a1822'], ['#2f82c8', '#164f82'], ['#e0a31c', '#8f6306'], ['#3f9d5a', '#1f6236']]; // [地, 数字の札]

let S = { n: 2, scores: [0, 0, 0, 0], turn: true }; // turn: 上側の人に向けて数字を逆さにする
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}

const svg = d => `<svg viewBox="-34 -34 68 68" aria-hidden="true">${d}</svg>`;
const path = d => `<path d="${d}"/>`;
// 人数ぶんの頭と肩
const people = n => `<g transform="scale(${[1.9, 1.35, 1][n - 2]})">${Array.from({ length: n }, (_, i) => { const x = (i - (n - 1) / 2) * 17; return `<circle cx="${x}" cy="-9" r="6" fill="currentColor" stroke="none"/><path d="M${x - 7.5} 13a7.5 9 0 0 1 15 0Z" fill="currentColor" stroke="none"/>`; }).join('')}</g>`;
const MENU = () => [
  ['home', 'ホームに戻る', path('M-25 -1L0 -24L25 -1M-17 -6V22H17V-6')],
  ['reset', '0に戻す', path('M20 -9a22 22 0 1 0 0 18M23 -25v17h-17'), 'main'],
  ['people', `人数（今は${S.n}人）`, people(S.n)],
  ['turn', S.turn ? '全員同じ向きにする' : '向かい合わせにする', path(S.turn ? 'M-14 26V4M-22 12L-14 4L-6 12M14 -26V-4M6 -12L14 -4L22 -12' : 'M-14 20V-16M-23 -7L-14 -16L-5 -7M14 20V-16M5 -7L14 -16L23 -7')],
  ['close', '閉じる', path('M-17 -17L17 17M17 -17L-17 17')]
];

function draw() {
  $('board').dataset.n = S.n;
  $('board').innerHTML = S.scores.slice(0, S.n).map((v, i) =>
    `<section class="side${S.turn && i < (S.n === 4 ? 2 : 1) ? ' turn' : ''}" style="--c:${COLOR[i][0]};--d:${COLOR[i][1]}">
    <button class="plus" data-i="${i}" data-by="1"></button><button class="minus" data-i="${i}" data-by="-1" aria-label="${NAME[i]}を1点減らす">${svg(path('M-20 0H20'))}</button></section>`).join('');
  for (let i = 0; i < S.n; i++) show(i);
}
function show(i) {
  const side = $('board').children[i], v = S.scores[i], len = String(v).length;
  side.querySelector('.plus').setAttribute('aria-label', `${NAME[i]} ${v}点。押すと1点増やす`);
  side.querySelector('.plus').innerHTML = `<span class="card" style="--len:${Math.max(2, len)}"><span>${v}</span></span>`;
  side.querySelector('.minus').disabled = v === 0;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }

$('board').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const i = +b.dataset.i, by = +b.dataset.by, v = Math.min(MAX, Math.max(0, S.scores[i] + by));
  if (v === S.scores[i]) return;
  S.scores[i] = v;
  save(); show(i);
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) // 札がめくれる動き
    $('board').children[i].querySelector('.card span').animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.06)', offset: .7 }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
});
const menu = () => { $('menu').innerHTML = MENU().map(([k, label, d, c = '']) => `<button data-do="${k}" class="${c}" aria-label="${label}">${svg(d)}</button>`).join(''); };
$('open').onclick = () => { menu(); $('menu').showModal(); };
$('menu').addEventListener('click', e => {
  const b = e.target.closest('button'), act = b?.dataset.do;
  if (act === 'home') { location.href = '../index.html'; return; }
  if (act === 'people') S.n = S.n === 4 ? 2 : S.n + 1;
  if (act === 'turn') S.turn = !S.turn;
  if (act === 'reset') S.scores = [0, 0, 0, 0];
  save(); draw();
  // 人数と向きは、結果を見ながら続けて変えられる
  if (act === 'people' || act === 'turn') { menu(); $('menu').querySelector(`[data-do=${act}]`).focus(); } else $('menu').close();
});
draw();
}
