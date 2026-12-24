// Pieces that the game screens share: people with their faces, talking, voting, and drawing only what changed.
// Phones get a new view of the game several times a second, so nothing here is thrown away and built again unless it is different
// (otherwise the keyboard would close while you type, and a tap could land on a button that has just been replaced).
import { el } from '../ui.js?v=26';
export { el };

// put exactly these things inside parent, without touching the ones that are already there
export function fill(parent, ...kids) {
  kids = kids.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false).map(k => (k.nodeType ? k : document.createTextNode(String(k))));
  const want = new Set(kids); for (const n of [...parent.childNodes]) if (!want.has(n)) n.remove();
  let at = parent.firstChild; for (const k of kids) { if (k === at) at = at.nextSibling; else parent.insertBefore(k, at); }
  return parent;
}
// const p = part(node); p([everything it depends on], () => [children]): only drawn again when something in the list changed
export function part(node) { let last; const f = (key, make) => { const k = JSON.stringify(key); if (k === last) return false; last = k; fill(node, make()); return true; }; f.node = node; f.reset = () => { last = undefined; }; return f; }
export const box = (cls, tag = 'div', x = {}) => part(el(tag, { class: cls, ...x }));
export const signed = (n) => (n > 0 ? '+' + n.toLocaleString() : String(n));
export const listed = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

// a row of everybody in the game: face, name, and one short line each.   show(i) → { note, on, dim, badge }
export function people(ctx, count) {
  const p = box('p-strip'); p.node.style.setProperty('--n', count > 6 ? Math.ceil(count / 2) : count);
  p.draw = (show) => { const list = Array.from({ length: count }, (_, i) => show(i)); p([list, list.map((_, i) => ctx.name(i))], () => list.map((x, i) => (x ? el('div', { class: 'p-one' + (x.on ? ' on' : '') + (x.dim ? ' dim' : '') }, el('span', { class: 'p-face' }, ctx.face(i), x.badge ? el('b', { class: 'p-badge', text: x.badge }) : null), el('span', { class: 'p-name', text: ctx.name(i) }), x.note !== undefined ? el('small', { text: x.note }) : null) : null))); };
  return p;
}

// a line to type in that keeps the phone's keyboard open after sending
export function typeLine(ctx, { hint, button = 'Send', max = 120, onsend }) {
  const input = el('input', { class: 'p-input', placeholder: hint, maxlength: String(max), autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'send', 'aria-label': hint }), b = el('button', { type: 'submit', class: 'p-send', text: button });
  b.addEventListener('pointerdown', (e) => e.preventDefault());                      // pressing the button must not take the keyboard away
  const node = el('form', { class: 'p-type', onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); if (!t) return; if (onsend(t) !== false) input.value = ''; } }, input, b);
  return { node, input, set: (h, text) => { if (input.placeholder !== h) { input.placeholder = h; input.setAttribute('aria-label', h); } if (text && b.textContent !== text) b.textContent = text; }, lock: (off) => { input.disabled = b.disabled = off; } };
}
// what people said, newest at the bottom. extra(line) can add a class
export function talk(ctx, { empty = '', cls = '' } = {}) {
  const node = el('div', { class: 'p-talk ' + cls, role: 'log' }); let seen = 0;
  if (empty) node.append(el('p', { class: 'small p-empty', text: empty }));
  return { node, add(line, name) { node.querySelector('.p-empty')?.remove(); const near = node.scrollHeight - node.scrollTop - node.clientHeight < 60; node.append(line.nodeType ? line : el('p', { class: line.me ? 'me' : '' }, ctx.face(line.p, true), el('b', { text: name || ctx.name(line.p) }), ' ', line.t)); while (node.children.length > 60) node.firstChild.remove(); if (near) node.scrollTop = node.scrollHeight; },
    draw(chat) { for (const c of chat || []) if (c.n > seen) { seen = c.n; this.add({ ...c, me: ctx.name(c.p) === 'You' }); } } };
}
// a grid of people you can tap.   show(i) → null (not there) or { note, mark, off, on, tag, cls }
export function choose(ctx, count, onpick) {
  const p = box('p-grid'); p.draw = (show) => { const list = Array.from({ length: count }, (_, i) => show(i)); p([list, list.map((_, i) => ctx.name(i))], () => list.map((x, i) => (x ? el(x.off ? 'div' : 'button', { type: x.off ? null : 'button', class: 'p-pick' + (x.on ? ' on' : '') + (x.cls ? ' ' + x.cls : ''), 'aria-pressed': x.off ? null : String(!!x.on), onclick: x.off ? null : () => onpick(i) },
    el('span', { class: 'p-face' }, ctx.face(i), x.badge ? el('b', { class: 'p-badge', text: x.badge }) : null), el('span', { class: 'p-what' }, el('b', { text: ctx.name(i) }), x.old ? el('small', { class: 'old', text: x.old }) : null, x.note ? el('span', { class: 'p-note', text: x.note }) : null, x.tag ? el('small', { text: x.tag }) : null),
    x.votes?.length ? el('span', { class: 'p-votes' }, x.votes.map(v => ctx.face(v, true))) : null) : null))); };
  return p;
}
export const rank = (score, out = []) => score.map((s, i) => i).filter(i => !out[i]).sort((a, b) => score[b] - score[a]);
