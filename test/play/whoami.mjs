import * as W from '../../src/games/whoami.js';
import { WHO } from '../../src/games/words.js';
import { tidy } from '../../src/games/util.js';
const core = (w) => w.replace(/^(a|an|the) /i, ''), pick = (a, r) => a[Math.floor(r() * a.length)], OWN = ['Do I live near the sea', 'am i taller than a door?', 'Have I ever been to India?', 'Would you be happy to meet me?', 'Do I smell nice?', 'Is my favourite colour red?', 'Do I sleep a lot?', 'Would you take me with you on a very long holiday far away?'];
// the simulated friends sit in one process, so together they know what is on everybody's forehead: that is how one of them guesses right now and then
const seen = {}, agree = (t) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % 100;
function guess(v, r) { const own = seen[v.me], free = WHO.filter(w => !v.who.includes(w) && !v.facts.some(([f]) => f === core(w))); return r() < 0.45 && own && !v.who.includes(own) ? core(own).toLowerCase() : core(pick(free, r)); }
export default {
  minutes: 9,
  bot(v, r) {
    const me = v.me; v.who.forEach((w, i) => { if (w !== '?') seen[i] = w; });
    if (v.phase === 'ask' && v.turn === me && r() < 0.09) { if (v.facts.length > 2 && r() < 0.3) return { k: 'guess', t: guess(v, r) }; const own = OWN.filter(t => !v.facts.some(([f]) => t.toLowerCase().includes(f.toLowerCase().replace(/^\w+ |\?$/g, '')))); return { k: 'ask', t: r() < 0.75 || !own.length ? pick(v.quick, r) : pick(own, r) }; }
    if (v.phase === 'answer' && v.turn !== me && v.mine === null && r() < 0.14) { const yes = agree(v.q) < 48; return { k: 'answer', v: r() < 0.12 ? 'm' : (r() < 0.85) === yes ? 'y' : 'n' }; }
    if (v.phase === 'last' && !v.solved[me] && v.myGuess === null && r() < 0.05) return { k: 'guess', t: r() < 0.15 ? '' : guess(v, r) };
    return null;
  },
  secret: (pub, s) => !!s.over || !s.who.some(w => new RegExp(`\\b${core(w)}\\b`, 'i').test(pub) || pub.includes(`"${w}"`)) && !pub.includes('"facts"') && !pub.includes('"hint":"'),
};
export function checks({ ok, dice }) {
  const rng = dice(3), T0 = 1e6, make = (n, who, seed = 9) => { const s = W.create(n, dice(seed), T0); s.away = Array(n).fill(false); if (who) s.who = who; s.turn = 0; s.stop = s.half = 1e12; W.tick(s, rng, s.until); return s; };
  const at = (s) => s.until - 1000, does = (s, p, a) => W.act(s, p, a, rng, at(s)), step = (s) => W.tick(s, rng, s.until), say = (s, v) => s.out.forEach((o, i) => { if (!o && i !== s.turn) W.act(s, i, { k: 'answer', v }, rng, at(s)); }), three = ['a polar bear', 'Batman', 'Santa Claus'];
  for (let n = 3; n <= 10; n++) ok(new Set(W.create(n, dice(n), 0).who).size === n, `whoami: ${n} different names`);
  let s = make(3, [...three]); ok(s.phase === 'ask' && W.view(s, 0).who.join() === '?,Batman,Santa Claus' && W.view(s, null).who.join() === '?,?,?', 'whoami: you see everybody but yourself, and the public view shows nobody');
  ok(W.view(s, 0).quick.length === 6 && !W.view(s, 1).quick, 'whoami: six quick questions for the person who asks');
  ok(does(s, 1, { k: 'ask', t: 'Am I big?' }) && does(s, 1, { k: 'guess', t: 'Batman' }) && does(s, 0, { k: 'answer', v: 'y' }), 'whoami: only the person whose turn it is asks or guesses');
  ok(does(s, 0, { k: 'ask', t: 'Who am I?' }) && does(s, 0, { k: 'ask', t: 'Am I a friend of batman?' }) && does(s, 0, { k: 'guess', t: 'santa' }) && does(s, 0, { k: 'ask', t: { a: 1 } }) && does(s, 0, { k: 'ask', t: ' ?! ' }) && s.phase === 'ask', 'whoami: open questions, names of others and rubbish come back');
  ok(!does(s, 0, { k: 'ask', t: 'am i an animal' }) && s.phase === 'answer' && s.q.t === 'Am I an animal?', 'whoami: a question is tidied up'); ok(does(s, 0, { k: 'answer', v: 'y' }) && does(s, 1, { k: 'answer', v: 'x' }), 'whoami: nobody answers their own question');
  does(s, 1, { k: 'answer', v: 'y' }); ok(!JSON.stringify(W.view(s, 2)).includes('"y"') && W.view(s, 2).said[1], 'whoami: you see who answered, but not what'); const late = s.until; does(s, 2, { k: 'answer', v: 'y' }); ok(s.until < late, 'whoami: goes on when everybody has answered');
  step(s); ok(s.phase === 'show' && s.last.r === 'y' && s.last.c.join() === '2,0,0' && W.view(s, 0).facts[0].join() === 'an animal,y' && !W.view(s, 1).facts.length, 'whoami: the answer goes on your own list'); step(s); ok(s.turn === 0 && s.phase === 'ask', 'whoami: more yes than no, ask again');
  ok(does(s, 0, { k: 'ask', t: 'Am I an animal?' }) && W.view(s, 0).quick.every(q => q !== 'Am I a thing?' && q !== 'Am I an animal?'), 'whoami: no question twice, and the quick ones follow what you know');
  does(s, 0, { k: 'ask', t: 'Can I swim?' }); say(s, 'y'); step(s); step(s); ok(s.turn === 0 && s.no === 2, 'whoami: a second question'); does(s, 0, { k: 'ask', t: 'Am I white?' }); say(s, 'y'); step(s); ok(!s.last.more, 'whoami: not a fourth one'); step(s); ok(s.turn === 1 && s.no === 0, 'whoami: three questions at most');
  does(s, 1, { k: 'ask', t: 'Am I an animal?' }); does(s, 0, { k: 'answer', v: 'y' }); does(s, 2, { k: 'answer', v: 'n' }); step(s); ok(s.last.r === 'm', 'whoami: one yes and one no is not a yes'); step(s); ok(s.turn === 2, 'whoami: then it is the next one\'s turn');
  ok(!does(s, 2, { k: 'guess', t: 'a pirate' }) && s.phase === 'show' && W.view(s, null).last.t === 'a pirate' && !s.score[2], 'whoami: everybody sees a wrong guess'); step(s); ok(s.turn === 0, 'whoami: a wrong guess ends the turn');
  ok(does(s, 0, { k: 'guess', t: 'a polar bear in the snow' }).startsWith('So close') && !does(s, 0, { k: 'guess', t: 'I am a polr bear' }) && s.score[0] === 300 && W.view(s, 0).who[0] === 'a polar bear' && W.view(s, null).who[0] === '?', 'whoami: a small slip is fine, and the first one gets the most points');
  step(s); ok(s.turn === 1 && does(s, 0, { k: 'guess', t: 'x' }), 'whoami: whoever knows it does not ask any more'); does(s, 1, { k: 'ask', t: 'Am I famous?' }); ok(!does(s, 0, { k: 'answer', v: 'y' }), 'whoami: but still answers'); say(s, 'y'); step(s); step(s);
  ok(!does(s, 1, { k: 'ask', t: 'am i batman?' }) && s.score[1] === 200, 'whoami: asking “Am I Batman?” counts when it is right'); step(s); ok(s.phase === 'end' && W.view(s, 2).who[2] === 'Santa Claus' && W.view(s, null).who[2] === '?', 'whoami: over when only one is left'); step(s); ok(s.over.join() === '0' && W.view(s, null).who[2] === 'Santa Claus', 'whoami: the first one wins, and now everybody sees everything');
  for (const [t, w] of [['santa', 'Santa Claus'], ['Father Christmas', 'Santa Claus'], ['the snow-man', 'a snowman'], ['sherlok', 'Sherlock Holmes'], ['spider man', 'Spider-Man'], ['Pinochio', 'Pinocchio'], ['alladin', 'Aladdin'], ['cats', 'a cat'], ['cook', 'a chef'], ['Is it a rikshaw', 'an auto rickshaw'], ['xmas tree', 'a Christmas tree'], ['i\'m the moon', 'the moon']]) ok(W.fits(t, w), `whoami: ${t} is ${w}`);
  for (const [t, w] of [['superman', 'Spider-Man'], ['a spider', 'Spider-Man'], ['a carrot', 'a parrot'], ['a king', 'King Kong'], ['a dog', 'a cat'], ['a chief', 'a chef'], ['', 'a cat'], ['the', 'the moon'], ['a player', 'a cricket player']]) ok(!W.fits(t, w), `whoami: ${t || 'nothing'} is not ${w}`);
  for (const w of WHO) ok(W.fits(w, w) && WHO.filter(x => W.fits(w, x)).length === 1, `whoami: ${w} is only one of them`);
  s = make(3, [...three]); s.away[1] = true; does(s, 0, { k: 'guess', t: 'a cat' }); step(s); ok(s.turn === 2, 'whoami: a phone that dropped out is passed over'); s.away[2] = true; const u = s.until; W.nudge(s, rng, u - 30000); ok(s.until === u - 25000, 'whoami: five seconds to come back'); s.away[2] = false; W.nudge(s, rng, u - 27000); ok(s.until === u, 'whoami: back again, with all of the time');
  s = make(4, [...three, 'the moon']); while (s.turns[0] < 4) { ok(!W.view(s, 0).hint, 'whoami: no hint yet'); step(s); } ok(W.view(s, 0).hint === 'P____ ____' && !W.view(s, null).hint, 'whoami: a hint after four turns, for you alone');
  s = make(4, [...three, 'the moon']); s.half = s.until; step(s); ok([0, 1, 2, 3].every(i => W.view(s, i).hint) && W.view(s, 3).hint === 'M___', 'whoami: a hint for everybody when half of the time is over');
  s = make(7); ok(WHO.every(w => W.kindOf(w).length === 1) && s.facts.every(f => f.length === 1), 'whoami: with six or more people your list starts with one line'); ok(!make(5).facts.flat().length, 'whoami: but not with five');
  does(s, 0, { k: 'ask', t: 'Am I good at maths?' }); for (const i of [1, 2, 3]) does(s, i, { k: 'answer', v: 'n' }); ok(s.until - at(s) === 1000 && s.len === 12000, 'whoami: three of six is not decided yet'); const now = s.until - 9000; W.act(s, 4, { k: 'answer', v: 'n' }, rng, now); ok(s.until === now + 3000, 'whoami: four of six is, so it does not wait long for the others');
  s = make(5, [...three, 'a cat', 'the moon']); s.stop = s.until; step(s); ok(s.phase === 'last' && !does(s, 4, { k: 'guess', t: 'moon' }) && !does(s, 1, { k: 'guess', t: 'a robot' }) && !JSON.stringify(W.view(s, null)).includes('moon') && !does(s, 0, { k: 'guess', t: '' }), 'whoami: when the time is up everybody may guess once more, in secret');
  step(s); ok(s.phase === 'end' && s.score[4] === 100 && !s.score[1] && !s.score[0], 'whoami: a last guess is worth 100'); step(s); ok(s.over.join() === '4', 'whoami: and can still win');
  s = make(3); W.quit(s, 1, rng, at(s)); ok(!s.over && s.phase === 'ask', 'whoami: two people can finish it'); W.quit(s, 0, rng, at(s)); ok(s.over.join() === '2', 'whoami: the last one at the table wins');
}
