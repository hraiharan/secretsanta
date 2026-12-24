// Tic-Tac-Toe Tournament on the phone: your own match big, the other matches of the round small.
import { el, box, listed } from './kit.js?v=25';
const NS = 'http://www.w3.org/2000/svg';
// the marks: two crossed candy canes, and a wreath with a red bow
function mark(kind) {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('aria-hidden', 'true');
  const p = (d, c, w, dash) => { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); e.setAttribute('fill', 'none'); e.setAttribute('stroke', c); e.setAttribute('stroke-width', w); e.setAttribute('stroke-linecap', dash ? 'butt' : 'round'); if (dash) e.setAttribute('stroke-dasharray', dash); s.append(e); };
  if (kind === 0) for (const d of ['M20 20 80 80', 'M80 20 20 80']) { p(d, '#ffffff', 21); p(d, '#e0413b', 21, '9 9'); }
  else { const c = 'M50 17a33 33 0 1 1-.1 0'; p(c, '#2f9a56', 20); p(c, '#7fd39b', 6, '3 13'); p('M37 88 50 82 63 88M50 82v0', '#e0413b', 11); }
  return s;
}
export default (ctx) => {
  const sides = box('t-sides'), board = box('t-wrap'), say = box('t-say', 'p', { 'aria-live': 'polite' }), others = box('t-others'), root = el('div', { class: 'p-root p-ttt' }, sides.node, board.node, say.node, others.node); let v = null, key = '', tick = 0;
  const cells = (m, big, mine) => el('div', { class: 't-board' }, m.board.map((c, i) => { const can = mine && !m.again && m.ab[m.turn] === v.me && (c === null || i === m.gone); return el(big ? 'button' : 'div', { type: big ? 'button' : null, class: 't-c' + (m.line?.includes(i) ? ' win' : '') + (m.gone === i ? ' old' : '') + (can ? ' can' : ''), disabled: big && !can, 'aria-label': big ? `Square ${i + 1}: ${c === null ? 'empty' : c ? 'wreath' : 'candy canes'}` : null, onclick: big ? () => ctx.act({ k: 'mark', i }) : null }, c === null ? null : mark(c)); }));
  function draw() {
    const mine = v.matches.find(m => m.ab.includes(v.me)), going = v.matches.find(m => m.won === null), m = (mine && (mine.won === null || !going) ? mine : null) || going || mine || v.matches[0], my = m === mine && v.me !== undefined; if (!m) return;
    const side = (k) => { const p = m.ab[k]; return el('div', { class: 't-side' + (m.won === null && !m.again && m.turn === k ? ' turn' : '') }, ctx.face(p), el('div', {}, el('b', { text: ctx.name(p) }), mark(k))); };
    sides([m.ab, m.turn, m.won, m.score, m.again, v.round], () => [side(0), el('span', { class: 't-vs', text: v.need > 1 ? `${m.score[0]} : ${m.score[1]}` : 'vs' }), side(1)]);
    const k2 = JSON.stringify(m.board), was = key; board([m.board, m.turn, m.line, m.gone, m.again, m.won, my], () => { const b = cells(m, true, my); if (was) { const o = JSON.parse(was); m.board.forEach((c, i) => { if (c !== null && o[i] !== c) b.children[i].classList.add('new'); }); } return b; }); if (was && was !== k2 && k2.includes('0') | k2.includes('1')) ctx.pop(); key = k2;
    const who = (p, one, you) => (ctx.name(p) === 'You' ? `You ${you}` : `${ctx.name(p)} ${one}`), left = Math.ceil((m.until - ctx.now()) / 1000), final = v.matches.length === 1 && v.bye < 0;
    const text = m.won !== null ? (my ? (m.ab[m.won] === v.me ? (final && v.need === 1 ? 'You are the champion!' : 'You won this one!') : 'Knocked out! Good game.') : `${who(m.ab[m.won], 'goes', 'go')} through`) : m.drawn ? 'A draw! Tie-break: only your last three marks count.' : m.line ? `${who(m.ab[m.board[m.line[0]]], 'wins', 'win')} this game` : (my && m.ab[m.turn] === v.me ? (m.gone >= 0 ? 'Your turn. The faded mark will disappear.' : 'Your turn!') : `${ctx.name(m.ab[m.turn])} ${ctx.name(m.ab[m.turn]) === 'You' ? 'are' : 'is'} thinking…`) + (left <= 8 && left > 0 ? ` ${left}` : '');
    say([text, v.bye, my], () => (v.bye === v.me && !mine && v.me !== undefined ? 'You go straight to the next round. ' : '') + text);
    const rest = v.matches.filter(x => x !== m), old = v.past.flat(); others([rest, old, v.bye], () => [rest.map(x => el('div', { class: 't-mini' }, el('div', { class: 'two' }, x.ab.map((p, k) => el('span', { class: x.won !== null && x.won !== k ? 'out' : '' }, ctx.face(p, true)))), cells(x, false, false))), v.bye >= 0 ? el('div', { class: 't-mini' }, ctx.face(v.bye, true), el('span', { text: 'waits for round ' + (v.round + 1) })) : null, old.length && !rest.length ? el('span', { class: 'small', text: listed(old.slice(-3).map(([a, b, w]) => `${ctx.name(w ? b : a)} beat ${ctx.name(w ? a : b) === 'You' ? 'you' : ctx.name(w ? a : b)}`)) }) : null]);
  }
  tick = setInterval(() => v && draw(), 500);
  return { root, stop: () => clearInterval(tick), until: () => { const m = v.matches.find(x => x.won === null && x.ab.includes(v.me)) || v.matches.find(x => x.won === null); return m && !m.again ? [m.until, 15000] : 0; }, wants: () => !!v?.matches.some(m => m.won === null && !m.again && m.ab[m.turn] === v.me), update(g, pub, mine) { const was = v && v.matches.some(m => m.won === null && !m.again && m.ab[m.turn] === v.me); v = mine || g; if (!was && v.matches.some(m => m.won === null && !m.again && m.ab[m.turn] === v.me)) ctx.blip(); draw(); } };
};
