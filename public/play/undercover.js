// Undercover on the phone: your secret word, everybody's clues, talking and voting.
import { el, box, choose, talk, typeLine, listed } from './kit.js?v=24';

export const result = (g, ctx) => {
  const odd = g.odd || []; if (!g.pair) return null; const names = listed(odd.map(i => ctx.name(i))), were = odd.length > 1 || names === 'You' ? 'were' : 'was';
  return { title: g.team === 'odd' ? `Undercover wins! It ${odd.length > 1 ? 'were' : 'was'} ${names}` : g.team === 'same' ? `You caught ${names === 'You' ? 'the undercover: you!' : names + '!'}` : undefined, kids: el('span', {}, 'Everybody\'s word: ', el('b', { text: g.pair[0] }), el('br'), `${names} ${were} undercover with: `, el('b', { text: g.pair[1] })) };
};
export default (ctx) => {
  const secret = box('p-hide'), top = box('p-head'), role = box('p-hide'), grid = choose(ctx, ctx.count(), (i) => { if (v.phase === 'vote') ctx.act({ k: 'vote', v: v.myVote === i ? -1 : i }); }), acts = box('p-actions'), chat = talk(ctx, { empty: 'All the clues are shown at the same moment. Then you can talk about them here.' });
  const line = typeLine(ctx, { hint: 'Your clue', max: 40, onsend: (t) => { ctx.act(v.phase === 'clue' ? { k: 'clue', t } : { k: 'say', t }); } });
  const root = el('div', { class: 'p-root p-side' }, el('div', { class: 'col' }, secret.node, top.node, role.node, grid.node), el('div', { class: 'col' }, acts.node, chat.node, line.node)); let v = null, phase = '', open = true, said = 0, first = true;
  function draw() {
    const me = v.me, out = me !== undefined && v.dead[me], plays = me !== undefined && !out, read = v.phase === 'read', clue = v.phase === 'clue', vote = v.phase === 'vote', show = v.phase === 'show', alive = v.dead.map((d, i) => !d && !v.out[i]), wait = alive.filter((a, i) => a && !(clue ? v.wrote[i] : v.voted[i])).length;
    root.classList.toggle('reading', read);
    secret([v.word, open, read, me], () => (me === undefined || read ? null : el('button', { type: 'button', class: 'p-secret' + (open ? '' : ' shut'), 'aria-label': open ? 'Hide my word' : 'Show my word', onclick: () => { open = !open; draw(); } }, ctx.face(me), el('span', {}, el('small', { text: 'Your secret word' }), el('b', { text: open ? v.word : '••••••' })), el('em', { text: open ? 'hide' : 'show' }))));
    role([read, v.word, me], () => (!read ? null : el('div', { class: 'p-role', style: '--role:#5b3f8c' }, me === undefined ? null : ctx.face(me), el('small', { text: me === undefined ? 'Everybody is reading their secret word' : 'Your secret word is' }), el('b', { text: me === undefined ? 'Shh…' : v.word }), el('p', { text: `${v.count > 1 ? 'Two people have' : 'One person has'} a slightly different word. It could be you!` })))); role.node.style.display = read ? 'grid' : 'none'; role.node.style.flex = read ? '1 1 auto' : '';
    top.node.hidden = read; const last = v.last;
    top([v.phase, v.round, wait, last, out, me], () => el('div', { class: 'grow' }, el('b', { text: clue ? `Round ${v.round}: one clue about your word` : vote ? 'Who has a different word?' : last?.who >= 0 ? `${ctx.name(last.who)} ${ctx.name(last.who) === 'You' ? 'were' : 'was'} voted out` : 'A tie! Nobody has to go' }), el('div', { class: 'small', text: show ? (last?.who < 0 ? '' : last?.odd ? 'And that was the undercover!' : 'But that was not the undercover…') : clue ? (wait ? `Waiting for ${wait} ${wait === 1 ? 'person' : 'people'}` : 'Here come the clues') : `Tap a person to vote. Vote ${v.round} of ${v.votes}, ${wait ? wait + ' still thinking' : 'everybody has voted'}` })));
    grid.node.hidden = read; grid.draw((i) => (v.out[i] ? null : { off: !vote || !plays || i === me || v.dead[i], on: vote && v.myVote === i, cls: v.dead[i] ? 'gone' : show && last?.who === i ? (last.odd ? 'good' : 'bad') : clue && !v.wrote[i] ? 'wait' : '', old: v.old.map(r => r[i]).filter(Boolean).join(' · ') || null, note: v.clue ? v.clue[i] || '…' : i === me && v.myClue ? v.myClue : null,
      tag: v.dead[i] ? 'voted out' : clue ? (v.wrote[i] ? (i === me ? 'you can still change it' : 'clue is ready') : 'thinking…') : null, badge: clue && v.wrote[i] ? '✓' : vote && v.voted[i] ? '✓' : '', votes: show ? last.votes.map((x, p) => (x === i ? p : -1)).filter(p => p >= 0) : null }));
    acts.node.hidden = !(vote && plays); acts([v.myVote], () => [ctx.btn(v.myVote === -1 ? 'You vote for nobody' : 'Vote for nobody', () => ctx.act({ k: 'vote', v: -1 }), v.myVote === -1 ? 'main' : 'ghost')]);
    chat.node.hidden = read; line.node.hidden = read || !plays; line.set(clue ? (v.myClue ? 'Change your clue' : 'Write a word or two') : 'Say something', clue ? 'Give clue' : 'Send');
  }
  return { root, until: () => [v.until, { read: 9000, clue: 45000, vote: 60000, show: 8000 }[v.phase]], wants: () => v?.me !== undefined && !v.dead[v.me] && ((v.phase === 'clue' && !v.myClue) || (v.phase === 'vote' && v.myVote === null)),
    update(g, pub, mine) {
      v = mine || g; if (v.phase !== phase) { if (phase === 'read') open = true; phase = v.phase; if (phase === 'clue' || phase === 'vote') { ctx.blip(); if (phase === 'clue') line.input.value = ''; } if (phase === 'show') (v.last?.odd ? ctx.chime : ctx.pop)(); if (phase === 'read') ctx.chime(); }
      for (const c of v.chat || []) if (c.n > said) { said = c.n; if (!first) ctx.say(c.p, c.t); } first = false; chat.draw(v.chat); draw();
    } };
};
