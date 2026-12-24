// Who Am I? on the phone: a paper note on every forehead, whose turn it is in the spotlight, and a page with everything you know about yourself.
import { el, box, part, fill, typeLine, listed } from './kit.js?v=26';
export const css = true;

const TILT = [-5, 4, -3, 6, -6, 3, 5, -4, 2, -2], SIGN = { y: '✓', n: '✗', m: '?' }, TELL = { y: 'Yes', n: 'No', m: 'Not sure' }, TH = ['', 'first', 'second', 'third'];
const bare = (w) => { const t = String(w).replace(/^(a|an|the) /i, ''); return t.charAt(0).toUpperCase() + t.slice(1); };     // on a real note you just write "Polar bear"
// one word on each line. --l says how wide the longest one is in handwriting (in em), so that the writing always fits on the paper
const rows = (t) => { const w = bare(t).split(' '); return w.length < 3 ? w : [w.slice(0, -1).join(' '), w[w.length - 1]]; };
const em = (t) => [...t].reduce((a, c) => a + (/[iljtfr'’.-]/.test(c) ? 0.31 : /[mwMW]/.test(c) ? 0.68 : /[A-Z]/.test(c) ? 0.56 : 0.44), 0);
// a hint: the first letter, and a short line for every other one that you can count
const gaps = (w) => [...w].map(c => (c === '_' ? el('u', { class: 'wa-gap' }) : c));
// before = what was written on it until now: then the note turns over
function paper(i, text, { before, hint } = {}) {
  const side = (cls, t) => { const r = hint ? hint.split(' ') : rows(t); return el('span', { class: cls, style: `--l:${Math.max(1.2, ...r.map(x => (hint ? 0.6 + (x.length - 1) * 0.47 : em(x)))).toFixed(2)};--k:${t === '?' && !hint ? 0.52 : r.length > 1 ? 0.31 : 0.38}` }, r.map(x => el('span', {}, hint ? gaps(x) : x))); };
  return el('span', { class: `wa-note c${i % 5}${before ? ' flip' : ''}`, style: `--r:${TILT[i % 10]}deg` }, el('span', { class: 'wa-pap' }, side('wa-f', text), before ? side('wa-b', before) : null));
}

export const result = (g, ctx) => {
  if (!g.who || g.who.includes('?')) return null; const top = g.over || [], names = listed(top.map(i => ctx.name(i)));
  return { title: !top.length ? 'Nobody found out who they were' : g.score[top[0]] ? `${names} found out ${g.late.includes(top[0]) ? 'just in time' : 'first'}` : undefined,
    kids: el('div', { class: 'wa-wall' }, g.who.map((w, i) => (g.out[i] ? null : el('div', { class: 'wa-one' }, el('span', { class: 'wa-head' }, ctx.face(i), paper(i, w)), el('span', { class: 'wa-n', text: (g.solved[i] ? '★ ' : '') + ctx.name(i) }))))) };
};

export default (ctx) => {
  const n = ctx.count(), nm = (i) => ctx.name(i), tune = (...a) => a.forEach(([hz, at, len = 0.2, vol = 0.05]) => ctx.sound?.tone?.(hz, at, len, 'triangle', vol));
  let v = null, me = -1, key = '', tab = 'ask', heard = -1, pick = null, lock = 0, before = -1, known = 0;
  const send = (a) => { if (Date.now() < lock) return; lock = Date.now() + 450; ctx.act(a); };
  const top = box('wa-top'), who = box('wa-who'), talk = box('wa-say'), stage = el('div', { class: 'wa-stage' }, who.node, talk.node), crowd = el('div', { class: 'wa-crowd' }), cells = Array.from({ length: n }, (_, i) => box('wa-one', 'div', { style: `--i:${i}` }));
  const pad = box('wa-pad', 'div', { role: 'group', 'aria-label': 'What you know about yourself', tabindex: '0' }), news = box('wa-news', 'p'), loud = el('p', { class: 'wa-sr', role: 'status' }), party = box('wa-party', 'div', { 'aria-hidden': 'true' });
  const vote = Object.fromEntries(['y', 'n', 'm'].map(k => [k, part(el('button', { type: 'button', class: `wa-v ${k}`, onclick: () => { if (v.phase !== 'answer') return; if (ctx.act({ k: 'answer', v: k }) !== false) pick = k; draw(); } }))])), votes = el('div', { class: 'wa-votes' }, Object.values(vote).map(b => b.node));
  const tabs = ['ask', 'guess'].map(k => el('button', { type: 'button', text: k === 'ask' ? 'Ask a question' : 'Guess who I am', onclick: () => { tab = k; draw(); if (k === 'guess') guess.input.focus({ preventScroll: true }); } }));
  const quick = box('wa-quick'), ask = typeLine(ctx, { hint: 'Or type your own question', button: 'Ask', max: 80, onsend: (t) => { send({ k: 'ask', t }); return false; } }), guess = typeLine(ctx, { hint: 'I am…', button: 'Guess', max: 40, onsend: (t) => { send({ k: 'guess', t }); return false; } });
  const warn = el('p', { class: 'wa-warn' }, el('b', { text: 'Do you know who you are?' }), el('span', { text: 'If it is wrong, your turn is over.' })), pass = ctx.btn('I have no idea', () => send({ k: 'guess', t: '' }), 'ghost'), bar = el('div', { class: 'wa-tabs', role: 'group', 'aria-label': 'Ask or guess' }, tabs), tools = el('div', { class: 'wa-ask' }, bar, quick.node, warn, ask.node, guess.node, pass);
  const root = el('div', { class: 'p-root wa' }, top.node, stage, crowd, pad.node, news.node, votes, tools, party.node, loud);

  const verdict = (l) => (l.r === 'y' ? 'Yes' : l.r === 'n' ? 'No' : l.c.some(Boolean) ? 'Nobody is sure' : 'Nobody answered'), many = (c) => listed([[c[0], 'yes'], [c[1], 'no'], [c[2], 'not sure']].filter(x => x[0]).map(([k, t]) => `${k} ${t}`));
  const recap = (l) => { if (!l) return ''; const A = nm(l.p); return l.k === 'q' ? `${A} asked “${l.t}” ${verdict(l)}.` : l.k === 'guess' ? (l.ok ? `${A} found out who ${l.p === me ? 'you' : 'they'} are.` : `${A} guessed “${l.t}”. That was wrong.`) : l.k === 'lost' ? `${A} lost the connection.` : `${A} ran out of time.`; };
  const bubble = (t, x) => el('div', { class: 'wa-bub' + (String(t).length > 42 ? ' long' : '') }, t ? el('span', { text: t }) : el('span', { class: 'wa-dots', 'aria-label': 'thinking' }, el('i'), el('i'), el('i')), x || null), stamp = (r, t) => el('span', { class: 'wa-stamp ' + r }, el('i', { text: SIGN[r], 'aria-hidden': 'true' }), t);
  const small = (t) => el('small', { text: t }), big = (t) => el('strong', { text: t }), text = (t) => el('span', { text: t });

  function draw() {
    const P = v.phase, T = v.turn, plays = me >= 0 && !v.out[me], done = plays && v.solved[me] > 0, wide = P === 'read' || P === 'end', asking = P === 'ask' && T === me && plays, final = P === 'last' && plays && !done, S = T >= 0 ? T : final ? me : -1;
    const l = v.last, shown = P === 'show' ? l : null, sum = shown?.k === 'q', got = shown?.k === 'guess' && shown.ok, can = P === 'answer' && plays && T !== me, in_ = v.out.map((o, i) => (o ? -1 : i)).filter(i => i >= 0), left = in_.filter(i => !v.solved[i]), label = (i) => (v.who[i] !== '?' ? v.who[i] : i === me ? '?' : v.solved[i] ? '✓' : 'shh');
    const cls = `p-root wa ${P}${wide ? ' wide' : ''}${asking || final ? ' mine' : ''}${v.out.filter(o => !o).length < 7 ? ' few' : ''}`; if (root.className !== cls) root.className = cls;
    // the heading at the start and at the end
    top.node.hidden = !wide; top([P, plays, done, wide && v.who[me], left.length], () => (P === 'read' ? [big('Who is who?'), text(plays ? 'Everybody can read your forehead, except you.' : 'Everybody gets a name on their forehead.'), plays && v.facts.length ? text('Your list starts with one clue.') : null]
      : P === 'end' ? [big(plays && !done ? `You were ${v.who[me]}` : 'This is who everybody was'), text(left.length === in_.length ? 'Nobody found out this time.' : `${in_.length - left.length} of ${in_.length} found out.`)] : null));
    // the spotlight: whose turn it is, what they ask, and what the answer was
    stage.hidden = wide; who.node.hidden = S < 0; stage.classList.toggle('solo', S < 0);
    if (S >= 0) who([S, label(S), !!got, v.hint && S === me, nm(S)], () => { const same = before === S; before = S; return el('span', { class: 'wa-head' + (same ? '' : ' in') + (got ? ' got' : '') }, ctx.face(S), paper(S, label(S), { before: got && (S === me || v.who[S] === '?') ? (S === me ? '?' : 'shh') : undefined, hint: S === me && !done ? v.hint : undefined })); });
    talk([P, S, v.no, v.q, shown, wide, final, v.myGuess, left, asking, v.who[S]], () => {
      if (wide) return null; const A = nm(S);
      if (P === 'last') return [big('Last chance'), text(!final ? `${listed(left.map(nm))} may guess one last time.` : v.myGuess ? `Your guess: ${v.myGuess}. You can still change it.` : v.myGuess === '' ? 'No idea? That is fine.' : 'The time is up. Who are you?')];
      if (asking) return v.no ? [big('Yes! Go on'), text(`You may ask again. This is question ${v.no + 1} of 3.`)] : [big('Your turn'), text('Ask something they can answer with yes or no.')];
      if (P === 'ask') return [small(`${A} is thinking of ${v.no ? 'one more' : 'a'} question`), bubble('')];
      if (got) return [big(S === me ? 'That is you!' : `${A} got it!`), v.who[S] === '?' ? null : text(`${S === me ? 'You are' : 'They are'} ${v.who[S]}.`), el('em', { text: `${shown.place < 4 ? 'The ' + TH[shown.place] : 'Number ' + shown.place} to find out: +${shown.points}` })];
      if (sum) return [small(S === me ? 'You asked' : `${A} asked`), bubble(l.t, stamp(l.r, verdict(l)))];
      if (shown) return [small(S === me ? 'You guessed' : `${A} guessed`), bubble(`I am ${l.t.replace(/^i( a|')m /i, '')}!`, stamp('n', 'No'))];
      return [small(S === me ? 'You ask' : `${A} asks`), bubble(v.q)];
    });
    // everybody else with their notes
    const list = in_.filter(i => wide || i !== S), k = list.length, C = wide ? [k < 5 ? 2 : 3, k < 5 ? 2 : k < 7 ? 3 : 4, k < 6 ? k : Math.ceil(k / 2)] : [[1, 1, 2, 3, 4, 3, 3, 4, 4, 5, 5][k], [1, 1, 2, 3, 4, 5, 3, 4, 4, 5, 5][k], [1, 1, 2, 3, 4, 5, 3, 4, 4, 5, 5][k]];
    const st = `--c:${C[0]};--rw:${Math.ceil(k / C[0])};--cs:${C[1]};--rs:${Math.ceil(k / C[1])};--cl:${C[2]};--rl:${Math.ceil(k / C[2])};--big:${wide ? 128 : k < 3 ? 122 : k < 4 ? 104 : 90}px`; if (crowd.dataset.s !== st) { crowd.dataset.s = st; crowd.style.cssText = st; }
    fill(crowd, list.map(i => cells[i].node));
    for (const i of list) {
      const tick = (P === 'answer' && v.said[i]) || (P === 'last' && v.sent[i] && !v.solved[i]) ? '✓' : v.away[i] ? '💤' : '', turned = P === 'end' && i === me && !done, sub = P !== 'end' ? '' : v.solved[i] ? (v.late.includes(i) ? 'last guess' : TH[v.solved[i]] || `number ${v.solved[i]}`) : v.guess?.[i] ? `“${v.guess[i]}”` : '';
      cells[i]([label(i), tick, nm(i), v.solved[i] > 0, sub, turned], () => [el('span', { class: 'wa-head' + (v.away[i] ? ' away' : '') }, ctx.face(i), paper(i, label(i), { before: turned ? '?' : undefined }), tick ? el('span', { class: 'wa-tick' + (tick === '✓' ? '' : ' z'), text: tick, 'aria-label': tick === '✓' ? 'ready' : 'no connection' }) : null), el('span', { class: 'wa-n' + (i === me ? ' me' : ''), text: (v.solved[i] ? '★ ' : '') + nm(i) }), sub ? el('span', { class: 'wa-n sub', text: sub }) : null]);
    }
    // your own list: first what you are, then what you are not
    pad.node.hidden = !plays || wide; if (plays) pad([v.facts, v.hint, done, v.who[me]], () => {
      if (done) return [el('span', { class: 'y' }, el('i', { text: '★' }), `You are ${v.who[me]}.`), ' ', text('Now help the others.')]; const f = v.facts.map(([t, r], i) => ({ t, r, i })).reverse(), fresh = v.facts.length > known ? v.facts.length - 1 : -1; known = v.facts.length;
      if (!f.length && !v.hint) return el('em', { text: 'What you find out about yourself is written down here.' });
      return [v.hint ? el('span', { class: 'h', role: 'img', 'aria-label': `A hint: it starts with ${v.hint[0]} and has ${v.hint.replace(/[^a-z0-9_]/gi, '').length} letters` }, el('i', { text: '☞' }), 'Hint: ', v.hint.split(' ').map(w => el('b', {}, gaps(w)))) : null, ['y', 'n', 'm'].flatMap(r => f.filter(x => x.r === r)).flatMap(x => [' ', el('span', { class: x.r + (x.i === fresh ? ' new' : '') }, el('i', { text: SIGN[x.r], 'aria-label': TELL[x.r] }), x.t)])];
    });
    // one line in words about what is going on, or what has just happened
    const wait = in_.filter(i => i !== T && !v.said[i] && !v.away[i]).length, after = T < 0 ? -1 : Array.from({ length: n - 1 }, (_, j) => (T + 1 + j) % n).find(i => !v.out[i] && !v.solved[i] && !v.away[i]), said = pick && `You said ${TELL[pick].toLowerCase()}. ${wait > (v.said[me] ? 0 : 1) ? `Waiting for ${wait - (v.said[me] ? 0 : 1)} more.` : 'Here comes the answer.'}`;
    const line = P === 'ask' ? [recap(l), after === me && plays ? 'You are next, so think of a question.' : ''] : P === 'answer' ? (can ? (pick ? [said] : [v.who[T] === '?' ? '' : `*${nm(T)} is ${v.who[T]}.`, 'What do you say?']) : [wait ? `Waiting for ${wait} ${wait === 1 ? 'answer' : 'answers'}.` : 'Here comes the answer.']) : sum ? [l.c.some(Boolean) ? `${many(l.c)}.` : 'That does not count.', l.more ? `${nm(T)} may ask again.` : '']
      : got ? [left.length > 1 ? `${left.length} of you still have to find out.` : 'Now everybody but one knows, so that was it.'] : shown ? ['The turn is over.'] : P === 'last' ? [`${left.filter(i => v.sent[i]).length} of ${left.length} have guessed.`] : [];
    news.node.hidden = wide || asking; news(line, () => line.filter(Boolean).flatMap(t => [t[0] === '*' ? el('b', { text: t.slice(1) }) : t, ' ']));
    // the three answers. When the time is over they show who said what
    votes.hidden = wide || asking || final; votes.classList.toggle('gone', P === 'last' || (P === 'show' && !sum));
    for (const r of ['y', 'n', 'm']) {
      const b = vote[r], f = sum ? l.ans.map((a, i) => (a === r ? i : -1)).filter(i => i >= 0) : null; b.node.disabled = !can; b.node.classList.toggle('on', can && pick === r); b.node.classList.toggle('dim', can && !!pick && pick !== r); b.node.classList.toggle('sum', !!f); b.node.classList.toggle('win', !!f && l.r === r); b.node.setAttribute('aria-pressed', String(can && pick === r));
      b([f, f?.map(nm)], () => (f ? [el('span', { class: 'wa-c' }, el('b', { text: String(f.length) }), TELL[r]), el('span', { class: 'wa-fs' + (f.length > 5 ? ' lots' : '') }, f.map(i => ctx.face(i, true)))] : [el('i', { text: SIGN[r], 'aria-hidden': 'true' }), el('span', { text: TELL[r] })]));
    }
    // your turn: quick questions, a question of your own, or a guess
    tools.hidden = !(asking || final); bar.hidden = final; tabs.forEach((b, i) => b.setAttribute('aria-pressed', String((tab === 'guess') === !!i))); const g = final || tab === 'guess';
    quick.node.hidden = ask.node.hidden = g; guess.node.hidden = !g; warn.hidden = final || !g; pass.hidden = !final || v.myGuess === ''; if (v.quick) quick([v.quick], () => v.quick.map(t => el('button', { type: 'button', text: t, onclick: () => send({ k: 'ask', t }) })));
    party([got ? `${S}:${shown.place}` : ''], () => (got ? Array.from({ length: 30 }, (_, i) => el('i', { style: `--x:${4 + (i * 37 + 11) % 88}%;--d:${((i * 53) % 90) / 100}s;--t:${1.9 + ((i * 29) % 12) / 10}s;--z:${(i * 97) % 360}deg;--p:${['#ffd35c', '#ff8fa8', '#8fdca4', '#8fc7ff', '#fff'][i % 5]}` })) : null));
  }

  // what has just happened, in words: for the screen reader, and as a speech bubble over their character
  function tell(e) {
    const A = nm(e.p), I = e.p === me, mine = me >= 0 && !v.out[me] && !v.solved[me];
    if (e.k === 'ask') { ctx.say(e.p, e.t); return `${A} ${I ? 'ask' : 'asks'}: ${e.t}`; } if (e.k === 'said') return `${e.t} ${verdict(e)}${e.c.some(Boolean) ? `: ${many(e.c)}` : ''}.`;
    if (e.k === 'wrong') { ctx.say(e.p, `Am I ${e.t}?`); return `${A} guessed ${e.t}. That is wrong.`; } if (e.k === 'got') { ctx.say(e.p, 'I know who I am!'); return `${A} found out who ${I ? 'you' : 'they'} are${v.who[e.p] === '?' ? '' : ': ' + v.who[e.p]}.`; }
    if (e.k === 'hint' && I) ctx.toast('You get a hint. It is on your list.'); if (e.k === 'half' && mine) ctx.toast('More than half of the time is over. There is a hint on your list.');
    return { slow: `${A} ran out of time.`, lost: `${A} lost the connection.`, hint: `${A} ${I ? 'get' : 'gets'} a hint.`, half: 'Everybody who is still guessing gets a hint.', last: 'The time is up. Everybody who is left may guess one last time.', end: 'The game is over. All the notes are turned over.', quit: `${A} left the game.` }[e.k] || '';
  }
  return { root, until: () => [v.until, v.len], wants: () => me >= 0 && !v.out[me] && ((v.phase === 'ask' && v.turn === me) || (v.phase === 'answer' && v.turn !== me && v.mine === null) || (v.phase === 'last' && !v.solved[me] && v.myGuess === null)),
    update(g, pub, mine) {
      v = mine || g; me = v.me ?? -1; const now = `${v.phase}:${v.turn}:${v.no}`, fresh = heard < 0;
      if (now !== key) {
        key = now; pick = null; lock = 0; const P = v.phase, l = v.last, own = P === 'ask' && v.turn === me;
        if (P !== 'last') { for (const x of [ask, guess]) { x.input.value = ''; if (document.activeElement === x.input && !own) x.input.blur(); } } if (P === 'ask') tab = 'ask';
        if (own) { ctx.chime(); if (!ctx.touch && root.offsetParent && !document.activeElement?.matches?.('input, textarea')) setTimeout(() => ask.input.focus({ preventScroll: true }), 60); } else if (P === 'last' || P === 'end') ctx.chime();
        if (P === 'show' && !fresh) { if (l.k === 'q') tune(...(l.r === 'y' ? [[523, 0], [784, 0.12, 0.28]] : l.r === 'n' ? [[330, 0], [247, 0.14, 0.3]] : [[392, 0, 0.3]])); else tune(...(l.ok ? [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36, 0.5]] : [[294, 0], [233, 0.16], [175, 0.34, 0.4]])); }
      }
      if (v.mine) pick = v.mine; const words = v.log.filter(e => e.n > heard && !fresh).map(tell).filter(Boolean); heard = v.n; if (words.length) loud.textContent = words.join(' '); draw();
    } };
};
