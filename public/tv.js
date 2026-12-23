// The picture on the television in the common room. One game at a time, like a channel: what is being played, on which floor and by whom.
// When nobody is playing there is a Christmas test card, and the three people with the most wins.
const W = 768, H = 456, EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif', font = (px, w = 600) => `${w} ${px}px Fredoka, sans-serif`;

// ch = { kind: 'game', live, icon, name, floor, color, ink, who: [{ name, color, pic }] } or { kind: 'top', who: [{ name, wins, color, pic }] } or { kind: 'card' }
export function drawTV(cv, ch, at = 0, of = 1) {
  const g = cv.getContext('2d'), k = cv.width / W; g.setTransform(k, 0, 0, k, 0, 0); g.textBaseline = 'middle'; g.globalAlpha = 1;
  (ch.kind === 'game' ? game : ch.kind === 'top' ? champions : testCard)(g, ch);
  if (of > 1) for (let i = 0; i < of; i++) { g.fillStyle = i === at ? '#ffffff' : 'rgba(255,255,255,.38)'; g.beginPath(); g.arc(W / 2 + (i - (of - 1) / 2) * 24, 26, 6.5, 0, 7); g.fill(); }
  // the bulging glass of an old set: darker corners and a soft shine
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.62); v.addColorStop(0, 'rgba(12,8,20,0)'); v.addColorStop(1, 'rgba(12,8,20,.5)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  const s = g.createLinearGradient(0, 0, W * 0.5, H * 0.8); s.addColorStop(0, 'rgba(255,255,255,.2)'); s.addColorStop(0.5, 'rgba(255,255,255,.05)'); s.addColorStop(0.51, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(0, 0, W, H);
}

function face(g, p, x, y, r) {
  g.save(); g.beginPath(); g.arc(x, y, r + 5, 0, 7); g.fillStyle = '#fff6e0'; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = p.color || '#c9c2b8'; g.fill(); g.clip();
  if (p.pic) g.drawImage(p.pic, x - r, y - r, r * 2, r * 2); else { g.fillStyle = '#ffffff'; g.font = font(r); g.textAlign = 'center'; g.fillText((p.name || '?')[0].toUpperCase(), x, y + 3); } g.restore();
}
// the largest letters that fit, on one line or two
function title(g, text, x, y, w) {
  const words = text.split(' '); let best = [[text], 0];
  for (let i = 0; i < words.length; i++) { const lines = i ? [words.slice(0, i).join(' '), words.slice(i).join(' ')] : [text]; g.font = font(100, 700); const px = Math.min(i ? 80 : 92, 100 * w / Math.max(...lines.map(l => g.measureText(l).width))); if (px > best[1]) best = [lines, px]; }
  g.font = font(best[1], 700); best[0].forEach((l, i) => g.fillText(l, x, y + (i - (best[0].length - 1) / 2) * best[1] * 1.02));
}
const names = (who) => (who.length > 2 ? `${who[0].name}, ${who[1].name} +${who.length - 2}` : who.map(p => p.name).join(' and '));
function cut(g, text, w) { if (g.measureText(text).width <= w) return text; while (text.length > 2 && g.measureText(text + '…').width > w) text = text.slice(0, -1); return text + '…'; }

function game(g, { live, icon, name, floor, color, ink, who }) {
  g.fillStyle = color; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.1)'; for (let i = 0; i < 12; i++) { g.save(); g.translate(130, 180); g.rotate(i * Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(900, -118); g.lineTo(900, 118); g.fill(); g.restore(); }
  g.fillStyle = 'rgba(20,14,30,.34)'; g.fillRect(0, 316, W, H - 316);
  g.font = font(30, 700); g.textAlign = 'left'; const tag = live ? 'LIVE' : 'WAITING', tw = g.measureText(tag).width; g.fillStyle = live ? '#e02f2f' : '#23243a'; g.beginPath(); g.roundRect(34, 30, tw + (live ? 62 : 40), 50, 25); g.fill(); g.fillStyle = '#ffffff'; if (live) { g.beginPath(); g.arc(60, 55, 9, 0, 7); g.fill(); } g.fillText(tag, live ? 78 : 54, 57);
  const b = g.createRadialGradient(W - 86, 52, 6, W - 76, 66, 46); b.addColorStop(0, '#fff0c2'); b.addColorStop(0.6, '#f0bd4c'); b.addColorStop(1, '#c98d27'); g.fillStyle = 'rgba(20,14,30,.35)'; g.beginPath(); g.arc(W - 76, 72, 46, 0, 7); g.fill(); g.fillStyle = b; g.beginPath(); g.arc(W - 76, 66, 44, 0, 7); g.fill();   // the floor, like the button in the lift
  g.fillStyle = '#3b2208'; g.textAlign = 'center'; g.font = font(54, 700); g.fillText(String(floor), W - 76, 69);
  g.font = `148px ${EMOJI}`; g.fillStyle = '#23243a'; g.fillText(icon, 134, 204);
  g.fillStyle = ink; g.textAlign = 'left'; title(g, name, 242, 202, W - 242 - 34);
  const max = who.length > 6 ? 5 : 6, few = who.length <= 2, r = 47; who.slice(0, max).forEach((p, i) => face(g, p, 88 + i * 110, 386, r));
  g.fillStyle = '#ffffff'; g.textAlign = 'left'; const end = 88 + Math.min(who.length, max) * 110 - 36; if (few) { g.font = font(42); g.fillText(cut(g, names(who), W - end - 30), end, 388); } else if (who.length > max) { g.font = font(48, 700); g.fillText(`+${who.length - max}`, end, 388); }
}

function champions(g, { who }) {
  g.fillStyle = '#1f4d3f'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,214,120,.09)'; for (let i = 0; i < 16; i++) { g.save(); g.translate(W / 2, 250); g.rotate(i * Math.PI / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(700, -70); g.lineTo(700, 70); g.fill(); g.restore(); }
  g.textAlign = 'center'; g.fillStyle = '#ffd980'; g.font = '700 74px Caveat, cursive'; g.fillText('Most wins', W / 2, 74);
  [[1, 164, 96], [0, W / 2, 142], [2, W - 164, 66]].forEach(([n, x, h]) => { const p = who[n]; if (!p) return; const y = H - h; g.fillStyle = ['#e7b144', '#c9d3da', '#cf8a55'][n]; g.beginPath(); g.roundRect(x - 104, y, 208, h + 20, 16); g.fill(); g.fillStyle = '#3b2208'; g.font = font(34, 700); g.fillText(cut(g, p.name, 186), x, y + 30); if (h > 80) { g.font = font(34); g.fillText(`${p.wins} ${p.wins === 1 ? 'win' : 'wins'}`, x, y + 70); } face(g, p, x, y - 58, 48); });
}

function testCard(g) {                                        // colour bars, but in the colours of the house, with a snowman where the picture should be
  ['#fff6e0', '#f0bd4c', '#8fd0e6', '#3b8a5c', '#d9584a', '#c33a31', '#33507e'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * W / 7, 0, W / 7 + 1, H); });
  ['#33507e', '#23243a', '#c33a31', '#23243a', '#8fd0e6', '#23243a', '#fff6e0'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * W / 7, 262, W / 7 + 1, 38); });
  g.fillStyle = '#23243a'; g.fillRect(0, 300, W, H - 300); g.beginPath(); g.arc(W / 2, 162, 124, 0, 7); g.fillStyle = '#23243a'; g.fill(); g.save(); g.beginPath(); g.arc(W / 2, 162, 114, 0, 7); g.clip(); g.fillStyle = '#9ed3e8'; g.fillRect(0, 0, W, 300);
  const X = W / 2, o = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }; o(X, 420, 180, '#f7fbff'); o(X, 226, 62, '#ffffff'); o(X, 134, 44, '#ffffff'); o(X - 15, 126, 5.5, '#23243a'); o(X + 15, 126, 5.5, '#23243a'); o(X, 208, 5, '#23243a'); o(X, 232, 5, '#23243a');
  g.fillStyle = '#ee8a35'; g.beginPath(); g.moveTo(X - 4, 134); g.lineTo(X + 40, 143); g.lineTo(X - 4, 148); g.fill(); g.fillStyle = '#c33a31'; g.beginPath(); g.roundRect(X - 44, 166, 88, 18, 9); g.fill(); g.fillRect(X + 16, 174, 20, 46); g.fillStyle = '#23243a'; g.fillRect(X - 46, 92, 92, 10); g.fillRect(X - 30, 50, 60, 46); g.fillStyle = '#f0bd4c'; g.fillRect(X - 30, 84, 60, 8); g.restore();
  g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = font(50, 700); g.fillText('Nobody is playing right now', W / 2, 354); g.fillStyle = '#f0bd4c'; g.font = font(36); g.fillText('Take the lift and start a game', W / 2, 408);
}
