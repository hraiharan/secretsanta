// Who Am I?: everybody has a famous name on a note on their forehead. All the others can read it, only they can't. They ask yes or no questions until they know.
// One turn: ask (your own question or a quick one) → the others answer → everybody sees who said what. More yes than no: ask again, three times at most.
// Or guess: right means points (the first one gets the most), wrong means the turn is over. When the time is up, everybody who is left may guess once more.
// view(s, null) goes to every phone, so before the end no name from a forehead is ever in it. That is also why a question with somebody else's name in it comes back.
import { shuffle, active, here, note, tidy, plain, slips, best } from './util.js';
import { WHO } from './words.js';
export const live = true, min = 3, max = 10, AGAIN = 3, HINT = 4;
const READ = 8000, SHOW = 3200, WIN = 5500, LAST = 30000, GONE = 5000;
// the more people, the shorter the clocks: even ten people are done in less than nine minutes
const playing = (n) => (n < 5 ? 5.5 : n < 7 ? 6.5 : 7) * 60000, asking = (n) => (n < 5 ? 40000 : n < 8 ? 32000 : 25000), saying = (n) => (n < 5 ? 15000 : n < 8 ? 12000 : 10000);
// Stuck after four turns: a hint. With many people nobody ever gets that far, so everybody who is left also gets it when more than half of the time is over,
// and from six people on your list starts with one line that is already there:
const START = 6, KIND = [['an animal', 'a', 'a penguin, an elephant, a giraffe, a crocodile, a cat, a parrot, an octopus, a kangaroo, a mosquito, a polar bear, a snail, a dinosaur'], ['seen at Christmas', '', 'Santa Claus, Rudolph, a snowman, an elf'],
  ['a real person', 'p', 'a pirate, a cricket player, an astronaut, a dentist, a bus driver, a chef, a magician, a teacher, a firefighter, a wedding singer, a barber, a farmer, a clown'],
  ['a thing', 't', 'a pizza, an umbrella, a toothbrush, a birthday cake, a football, a mirror, an alarm clock, a Christmas tree, a candle, the moon, a rainbow, a volcano, a pressure cooker, an auto rickshaw, a mango, a pillow'],
  ['from a story', 's', 'the tooth fairy, a vampire, Sherlock Holmes, Cinderella, Spider-Man, Batman, a mermaid, Harry Potter, Pinocchio, Aladdin, Mowgli, Shrek, a zombie, Robin Hood, King Kong']].map(([f, is, w]) => ({ f, is, r: 'y', who: w.split(', ') }));
export const kindOf = (name) => { const k = KIND.find(x => x.who.includes(name)); return k ? [{ f: k.f, r: k.r, is: k.is }] : []; };

// quick questions: the question | what goes on your list | only when you know you are one of these | not when you are one of these | what a yes tells you
// p = a person, a = an animal, t = a thing, s = from a story, f = food. Only the answers so far decide what is offered, never the real name.
const QUICK = `Am I a real person?|a real person||at|p
Am I an animal?|an animal||pt|a
Am I a thing?|a thing||pa|t
Am I from a story?|from a story||p|s
Could you eat me?|food||pas|tf
Do children know me?|known by children
Have I been in a film?|in a film
Am I alive today?|alive today||t
Do you see me at Christmas?|seen at Christmas
Am I bigger than a person?|bigger than a person||p
Would I fit in your pocket?|fit in a pocket||p
Am I scary?|scary||f
Do I make people laugh?|make people laugh||f
Could I be in your home?|found in a home
Do I like the cold?|like the cold
Can I fly?|can fly
Do I have my own name?|have my own name||f
Have you met one like me?|you have met one
Do you see me at night?|seen at night
Can I talk?|can talk||t
Am I very old?|very old
Do I live in water?|live in water||p
Am I a man?|a man|ps|at
Am I a woman?|a woman|ps|at
Do I help people?|help people|ps
Do I wear a uniform?|wear a uniform|p
Do I work outside?|work outside|p
Do I work at night?|work at night|ps
Do I use tools?|use tools|p
Do I wear a mask?|wear a mask|ps
Do I have a beard?|have a beard|ps
Am I brave?|brave|psa
Do people pay me?|people pay me|p
Am I good with my hands?|good with my hands|p
Do I have magic powers?|have magic powers|s
Am I one of the good ones?|one of the good ones|s
Do I live in a forest?|live in a forest|sa
Am I still a child?|still a child|s
Is there a book about me?|in a book|s
Do I have four legs?|have four legs|a
Can I swim?|can swim|a
Do I have fur?|have fur|a
Could I be a pet?|could be a pet|a
Do I eat meat?|eat meat|a
Do I lay eggs?|lay eggs|a
Am I fast?|fast|a
Am I dangerous?|dangerous|a
Do I live in a hot place?|live in a hot place|a
Do I have wings?|have wings|a
Is there one in every home?|in every home|t
Do you use me every day?|used every day|t
Do I make a sound?|make a sound|t|f
Am I in a kitchen?|in a kitchen|t
Am I in a bedroom?|in a bedroom|t|f
Am I round?|round|t
Can I get hot?|can get hot|t
Do I give light?|give light|t|f
Do I have wheels?|have wheels|t|f
Am I found outside?|found outside|t
Can you hold me in one hand?|held in one hand|t
Am I soft?|soft|t
Am I made of metal?|made of metal|t|f
Am I sweet?|sweet|f
Are you fond of me hot?|best when hot|f
Do I grow on a tree?|grow on a tree|f`.split('\n').map(l => { const [t, f, only = '', not = '', is = ''] = l.split('|'); return { t, f, only, not, is }; });
function chips(s, p, rng) {
  const list = s.facts[p], done = list.map(f => f.f), yes = list.filter(f => f.r === 'y').map(f => f.is).join('');
  const ok = shuffle(QUICK.filter(q => !done.includes(q.f) && ![...q.not].some(k => yes.includes(k)) && (!q.only || [...q.only].some(k => yes.includes(k)))), rng);
  const near = ok.filter(q => q.only), kind = ok.filter(q => q.is), any = ok.filter(q => !q.only && !q.is);
  return shuffle([...near.slice(0, 3), ...kind.slice(0, near.length ? 1 : 3), ...any, ...near.slice(3)].slice(0, 6), rng).map(q => q.t);
}

// other ways to say it. "a polar bear" is also right with "bear", and "Sherlock Holmes" with "sherlock"
const ALSO = {
  'Santa Claus': 'santa, claus, father christmas, saint nicholas, st nicholas, st nick', Rudolph: 'rudolf, reindeer, red nosed reindeer', 'a snowman': 'frosty', 'an elf': 'christmas elf, santas elf', 'the tooth fairy': 'fairy',
  'a vampire': 'dracula, count dracula', 'Sherlock Holmes': 'sherlock, holmes', 'Spider-Man': 'peter parker', Batman: 'bruce wayne', 'a mermaid': 'little mermaid', 'Harry Potter': 'harry, potter', Pinocchio: 'pinokio', 'Robin Hood': 'robin', 'King Kong': 'kong',
  'a crocodile': 'croc, alligator', 'a polar bear': 'bear, ice bear, white bear', 'a dinosaur': 'dino, t rex, tyrannosaurus rex', 'a cricket player': 'cricketer, cricket', 'an astronaut': 'spaceman, cosmonaut', 'a bus driver': 'driver', 'a chef': 'cook, cheff',
  'a firefighter': 'fireman, firewoman', 'a wedding singer': 'singer', 'a barber': 'hairdresser', 'a birthday cake': 'cake', 'a football': 'ball, soccer ball', 'an alarm clock': 'clock, alarm', 'a Christmas tree': 'tree, xmas tree, fir tree',
  'a pressure cooker': 'cooker', 'an auto rickshaw': 'auto, rickshaw, tuk tuk', 'a pillow': 'cushion',
};
const low = (t) => String(t).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
const parts = (name) => (/^[A-Z]/.test(name) ? low(name).filter(w => w.length > 4) : []);   // "Santa Claus" → santa, claus
const same = (g, w) => g === w || g === w + 's' || ((w.length > 6 || g[0] === w[0]) && slips(g, w) <= (w.length < 5 ? 0 : w.length < 7 ? 1 : 2));
export function fits(text, name) {
  const g = plain(String(text).replace(/^\s*((i think|maybe|perhaps|is it|it is|it['’]?s|am i|i am|i['’]?m)\s+)+/i, ''));
  return !!g && [name, ...(ALSO[name]?.split(', ') || parts(name))].some(w => same(g, plain(w)));
}
// is this name somewhere in the text?   "Am I a friend of Batman?"
function has(text, names) { const w = low(text), runs = new Set(); for (let i = 0; i < w.length; i++) for (let k = 1; k < 4; k++) runs.add(w.slice(i, i + k).join('')); return names.some(x => runs.has(plain(x)) || runs.has(plain(x) + 's')); }
const others = (s, p, t) => s.who.some((w, i) => i !== p && has(t, [w, ...parts(w)]));

const word = (v, n) => (typeof v === 'string' ? tidy(v, n) : ''), empty = (t) => !/[\p{L}\p{N}]/u.test(t), key = (t) => plain(t) || t.toLowerCase();
const neat = (t) => { const x = t.replace(/[\s?!.,]+$/, '').replace(/\bi\b/g, 'I'); return x.charAt(0).toUpperCase() + x.slice(1) + '?'; };
// "Am I an animal?" goes on the list as "an animal", "Can I fly?" as "can fly"
function short(t) { const m = /^(\w+) I (.+)\?$/i.exec(t); return !m ? t : /^(am|do|are|does)$/i.test(m[1]) ? m[2] : `${m[1].toLowerCase()} ${m[2]}`; }
const mask = (name) => { const t = name.replace(/^(a|an|the) /i, ''); return t[0].toUpperCase() + t.slice(1).replace(/[a-z0-9]/gi, '_'); };   // S____ _____

const open = (s) => active(s).filter(i => !s.solved[i]), found = (s) => s.solved.filter(Boolean).length;
function go(s, phase, ms, now) { s.phase = phase; s.len = ms; s.until = now + ms; s.back = 0; }
export function create(n, rng, now) {
  const all = (v) => Array(n).fill(v), who = shuffle([...WHO], rng).slice(0, n);
  return { who, phase: 'read', len: READ, until: now + READ, half: now + READ + playing(n) * (n < START ? 0.65 : 0.5), stop: now + READ + playing(n), back: 0, turn: Math.floor(rng() * n), no: 0, q: null, ans: all(null), quick: [], last: null, facts: who.map(w => (n < START ? [] : kindOf(w))),
    turns: all(0), miss: all(0), gone: 0, solved: all(0), late: [], guess: all(null), score: all(0), out: all(false), over: false, n: 0, log: [] };
}
function ask(s, rng, now) {                                                               // the person whose turn it is may ask (again)
  const ms = asking(s.who.length) / (s.miss[s.turn] ? 2 : 1); s.q = null; s.ans = s.ans.map(() => null); s.quick = chips(s, s.turn, rng);
  go(s, 'ask', ms, now); if (s.away?.[s.turn]) { s.back = s.until; s.until = now + GONE; }
}
function next(s, rng, now, first = false) {
  const p = s.turn, n = s.out.length; if (!first && !s.solved[p] && !s.out[p] && ++s.turns[p] === HINT && s.half) note(s, 'hint', p);
  const left = open(s), on = left.some(i => !s.away?.[i]); if (left.length < 2 || (!on && s.gone > 2)) return finish(s, now);
  if (now >= s.stop) { if (!on) return finish(s, now); s.q = null; s.guess = s.guess.map(() => null); note(s, 'last', 0); go(s, 'last', LAST, now); return; }
  if (s.half && now >= s.half) { s.half = 0; note(s, 'half', 0); }
  const line = Array.from({ length: n }, (_, k) => (p + k + (first ? 0 : 1)) % n).filter(i => left.includes(i));      // whoever has lost the connection is passed over
  s.turn = line.find(i => !s.away?.[i]) ?? line[0]; s.no = 0; ask(s, rng, now);
}
function finish(s, now) { s.q = null; note(s, 'end', 0); go(s, 'end', 5000 + 400 * s.out.length, now); }                  // all the notes are turned over for a moment
function right(s, p, now) { const place = found(s) + 1; s.solved[p] = place; s.score[p] = 100 * (s.out.length + 1 - place); s.q = null; s.last = { k: 'guess', p, ok: true, place, points: s.score[p] }; note(s, 'got', p, { place }); go(s, 'show', WIN, now); }

export function act(s, p, a, rng, now) {
  if (a.k === 'answer') {
    if (s.phase !== 'answer') return 'Wait for the next question.';
    if (p === s.turn) return 'The others answer this one.';
    if (!['y', 'n', 'm'].includes(a.v)) return 'Tap yes, no or not sure.';
    s.ans[p] = a.v; return nudge(s, rng, now);
  }
  if (a.k !== 'ask' && a.k !== 'guess') return 'That does not work right now.';
  if (s.solved[p]) return 'You know who you are. Help the others now.';
  const last = s.phase === 'last' && a.k === 'guess'; if (!last && p !== s.turn) return 'It is not your turn yet.'; if (!last && s.phase !== 'ask') return 'Wait a moment.';
  if (last && a.t === '') { s.guess[p] = ''; return nudge(s, rng, now); }                    // "I have no idea"
  let t = word(a.t, a.k === 'ask' ? 80 : 40); if (empty(t)) return a.k === 'ask' ? 'Type a question first.' : 'Type who you think you are.';
  const mine = s.who[p];
  if (a.k === 'guess') {
    if (!fits(t, mine)) {
      if (has(t, [mine])) return 'So close! Type only the name.';
      if (others(s, p, t) || s.who.some((w, i) => i !== p && fits(t, w))) return 'Somebody else is that one. Everybody is somebody different.';
    }
    if (last) { s.guess[p] = t; return nudge(s, rng, now); }
    s.miss[p] = s.gone = 0; if (fits(t, mine)) return right(s, p, now);
    s.facts[p].push({ f: t, r: 'n', is: '' }); s.last = { k: 'guess', p, ok: false, t }; note(s, 'wrong', p, { t }); return go(s, 'show', SHOW, now);
  }
  if (/^(who|what|where|when|why|how|which|whose)\b/i.test(t)) return 'Ask something they can answer with yes or no.';
  if (/^(am i|is it|i am|i['’]?m)\s/i.test(t) && fits(t, mine)) { s.miss[p] = s.gone = 0; return right(s, p, now); }        // "Am I Batman?" is a guess too, when it is right
  if (others(s, p, t)) return 'That name is on somebody\'s forehead. Ask it another way.';
  t = neat(t); const q = QUICK.find(x => key(x.t) === key(t)), f = q ? q.f : short(t); if (s.facts[p].some(x => key(x.f) === key(f))) return 'You asked that before. Look at your list.';
  s.miss[p] = s.gone = 0; s.q = { t, f, is: q?.is || '' }; s.no++; s.ans = s.ans.map(() => null); note(s, 'ask', p, { t }); go(s, 'answer', saying(s.who.length), now); nudge(s, rng, now);
}
// somebody answered, lost the connection or came back
export function nudge(s, rng, now) {
  const soon = (list, ready, ms) => { if (list.every(ready)) s.until = Math.min(s.until, now + (list.length ? ms : GONE)); };
  if (s.phase === 'ask') { if (!s.away?.[s.turn]) { if (s.back) { s.until = s.back; s.back = 0; } } else if (!s.back) { s.back = s.until; s.until = Math.min(s.until, now + GONE); } }
  if (s.phase === 'answer') {
    const w = here(s).filter(i => i !== s.turn), most = Math.max(...['y', 'n'].map(k => w.filter(i => s.ans[i] === k).length)); soon(w, i => s.ans[i] !== null, 500);
    if (w.length > 2 && most > w.length / 2) s.until = Math.min(s.until, now + 3000);          // it is decided: three more seconds for the slow ones
  }
  if (s.phase === 'last') soon(here(s).filter(i => !s.solved[i]), i => s.guess[i] !== null, 1200);
}
export function tick(s, rng, now) {
  const p = s.turn;
  if (s.phase === 'read') return next(s, rng, now, true);
  if (s.phase === 'ask') { const lost = !!s.away?.[p]; s.gone = lost ? s.gone + 1 : 0; if (!s.no && !lost) s.miss[p]++; s.last = { k: lost ? 'lost' : 'slow', p }; note(s, s.last.k, p); return next(s, rng, now); }
  if (s.phase === 'answer') {
    const said = s.ans.map((v, i) => (s.out[i] ? null : v)), c = ['y', 'n', 'm'].map(k => said.filter(v => v === k).length), r = c[0] > c[1] ? 'y' : c[1] > c[0] ? 'n' : 'm';
    if (c[0] + c[1] + c[2]) s.facts[p] = [...s.facts[p], { f: s.q.f, r, is: s.q.is }].slice(-40);
    s.last = { k: 'q', p, t: s.q.t, r, c, ans: said, more: r === 'y' && s.no < AGAIN && now + SHOW < s.stop }; note(s, 'said', p, { t: s.q.t, r, c }); return go(s, 'show', SHOW, now);
  }
  if (s.phase === 'show') return s.last.more && !s.out[p] && !s.away?.[p] ? ask(s, rng, now) : next(s, rng, now);
  if (s.phase === 'last') { const place = found(s) + 1; s.late = open(s).filter(i => s.guess[i] && fits(s.guess[i], s.who[i])); for (const i of s.late) { s.solved[i] = place; s.score[i] = 100; } return finish(s, now); }
  s.over = Math.max(...active(s).map(i => s.score[i])) > 0 ? best(s, s.score) : [];
}
export function quit(s, p, rng, now) {
  s.out[p] = true; note(s, 'quit', p); const left = active(s); if (left.length < 2) { s.over = left; return; } if (s.phase === 'end') return;
  if (s.phase === 'last' ? !open(s).length : s.phase !== 'show' && open(s).length < 2) return finish(s, now);
  if (p === s.turn && (s.phase === 'ask' || s.phase === 'answer')) return next(s, rng, now);
  nudge(s, rng, now);
}
export function view(s, p = null) {
  const all = !!s.over || (p !== null && s.phase === 'end'), turn = ['ask', 'answer', 'show'].includes(s.phase) ? s.turn : -1;
  const v = { phase: s.phase, until: s.until, len: s.len, turn, no: s.no, q: s.q ? s.q.t : null, said: s.ans.map(a => a !== null), sent: s.guess.map(g => g !== null), last: s.last, solved: s.solved, late: s.late, score: s.score, away: s.out.map((_, i) => !!s.away?.[i]), out: s.out, over: s.over, n: s.n, log: s.log,
    who: s.who.map((w, i) => (all || (p !== null && (i !== p || s.solved[i])) ? w : '?')) };
  if (all) v.guess = s.guess;
  if (p !== null) { v.me = p; v.mine = s.ans[p]; v.facts = s.facts[p].map(f => [f.f, f.r]); v.myGuess = s.guess[p]; if (turn === p && s.phase === 'ask') v.quick = s.quick; if (!s.solved[p] && (s.turns[p] >= HINT || !s.half || s.phase === 'last')) v.hint = mask(s.who[p]); }
  return v;
}
