// Every game in the tower: who sits where, starting, moves, the clock, and leaving.
// Plain functions on a JSON table, so the house can save it after every move. "who" is a member's id (their sub).
// There are two kinds of games: turn games and live games (see util.js).
import * as cards from './jingle.js';
import * as bluff from './bluff.js';
import * as memory from './memory.js';
import * as race from './race.js';
import * as ladders from './ladders.js';
import * as ttt from './ttt.js';
import * as quiz from './quiz.js';
import * as sketch from './sketch.js';
import * as undercover from './undercover.js';
import * as traitor from './traitor.js';
import * as lava from './lava.js';
import * as kitchen from './kitchen.js';
import * as chairs from './chairs.js';
import * as snowfight from './snowfight.js';
import * as wacky from './wacky.js';
import * as whoami from './whoami.js';
import * as puzzle from './puzzle.js';
import * as murder from './murder.js';
import * as escape from './escape.js';
import * as bomb from './bomb.js';
import * as build from './build.js';
import * as golf from './golf.js';
import * as rescue from './rescue.js';
import * as tennis from './tennis.js';
import * as defense from './defense.js';
import * as soccer from './soccer.js';
import { tidy } from './util.js';
import { NO_TYPING, MAX, isReady } from '../../public/shared/banter.js';
export const GAMES = { cards, bluff, memory, race, lava, wacky, chairs, snowfight, sketch, traitor, undercover, quiz, ladders, ttt, kitchen, whoami, puzzle, murder, escape, bomb, build, golf, rescue, tennis, defense, soccer };
export const TURN_MS = 45000, AWAY_MS = 12000;

export const newTable = (id) => ({ id, phase: 'waiting', seats: [], players: [], g: null, winners: [], deadline: 0, moved: 0, miss: {}, round: 0, opts: {} });
export const isLive = (t) => !!GAMES[t.id].live;
// c = { now, rng, online(who) }
function settle(t, c) {
  const G = GAMES[t.id];
  if (t.g.over) {
    t.phase = 'over'; t.deadline = 0; t.winners = t.g.over.map(i => t.players[i]);
    if (G.live) t.seats = t.seats.filter(c.online);
    return { ended: true, practice: t.players.length < 2 };
  }
  if (G.live) t.deadline = Math.max(t.g.until || 0, c.now + 100);
  else t.deadline = c.now + (c.online(t.players[t.g.turn]) ? TURN_MS : AWAY_MS);
  return {};
}
const inGame = (t, who) => { const i = t.phase === 'playing' ? t.players.indexOf(who) : -1; return i >= 0 && !t.g.out[i] ? i : -1; };
const sync = (t, c) => { if (isLive(t)) t.g.away = t.players.map(p => !c.online(p)); };

export function sit(t, who) {
  if (t.seats.includes(who)) return { same: true };
  if (t.seats.length >= GAMES[t.id].max) return { error: `This table is full (${GAMES[t.id].max} people).` };
  t.seats.push(who); return { moved: true };
}
export const options = (t) => { const o = GAMES[t.id].options || {}; return Object.fromEntries(Object.keys(o).map(k => [k, o[k].includes(t.opts?.[k]) ? t.opts[k] : o[k][0]])); };
export function choose(t, who, k, v) {
  const o = GAMES[t.id].options; if (t.phase === 'playing') return { error: 'Wait until this round is over.' };
  if (!t.seats.includes(who)) return { error: 'Sit down first.' };
  if (!o || !Object.hasOwn(o, k) || !o[k].includes(v)) return { error: 'That is not one of the choices.' };
  t.opts = { ...options(t), [k]: v }; return { moved: true };
}
export function start(t, who, c) {
  if (t.phase === 'playing') return { error: 'A game is already going.' };
  if (!t.seats.includes(who)) return { error: 'Sit down first.' };
  t.seats = t.seats.filter(c.online); const G = GAMES[t.id];
  if (t.seats.length < (G.solo ? 1 : G.min)) return { error: `This game needs at least ${G.min} people.` };
  t.players = [...t.seats]; t.g = G.create(t.players.length, c.rng, c.now, options(t)); t.phase = 'playing'; t.winners = []; t.miss = {}; t.moved = 0; t.talk = []; t.round++;
  sync(t, c); return { ...settle(t, c), moved: true };
}
export function act(t, who, a, c) {
  const i = inGame(t, who); if (i < 0) return { error: t.phase === 'playing' ? 'Wait for the next round to join in.' : 'No game is going on here.' };
  const G = GAMES[t.id]; a = a && typeof a === 'object' ? a : {};
  if (G.live) { sync(t, c); const error = G.act(t.g, i, a, c.rng, c.now); return error ? { error } : settle(t, c); }
  if (G.waits?.(t.g, a) && t.g.turn === i && c.now - t.moved < G.pause) return { error: 'Give everyone a moment to call it.' };
  const turn = t.g.turn, error = G.act(t.g, i, a, c.rng); if (error) return { error };
  t.miss[who] = 0; if (a.k === 'play') t.moved = c.now;
  if (!t.g.over && t.g.turn === turn && i !== turn) return {};             // a shout from someone else doesn't give extra time
  return settle(t, c);
}
// fast messages (movement, ink): a short list of numbers. Returns the player's number when it may go on to the others, else -1
export function relay(t, who, a, c) {
  const i = inGame(t, who), G = GAMES[t.id]; if (i < 0 || !G.relay || !Array.isArray(a) || !a.length || a.length > 160) return -1;
  for (const v of a) if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 1e6) return -1;
  return G.relay(t.g, i, a, c.now) ? i : -1;
}
export function leave(t, who, c) {
  const i = inGame(t, who); t.seats = t.seats.filter(x => x !== who);
  if (i < 0) return { moved: true };
  const G = GAMES[t.id], turn = t.g.turn; sync(t, c); G.quit(t.g, i, c.rng, c.now);
  if (!G.live && !t.g.over && t.g.turn === turn) return { moved: true };
  return { ...settle(t, c), walkover: true, moved: true };
}
// Vetti Pechu, the silly talk of the people in one round (public/shared/banter.js). It lasts until the next round starts. Only who is really
// playing can say or hear something: nobody who watches, waits for the next round, or has left.
export const talkers = (t) => (t.phase === 'waiting' || t.players.length < 2 ? [] : t.players.filter((who, i) => t.seats.includes(who) && !t.g.out[i]));
export function banter(t, who, text) {
  if (!talkers(t).includes(who)) return { error: 'Only the people in this game can talk here.' };
  const p = t.players.indexOf(who), playing = t.phase === 'playing'; text = tidy(text, MAX);
  if (!text) return { error: 'Type something first.' };
  if (playing && t.g.dead?.[p]) return { error: 'You were voted out. You can only listen now.' };
  if (playing && NO_TYPING.includes(t.id) && !isReady(t.id, text)) return { error: 'Only the ready-made lines in this game, so nobody gives anything away.' };
  const line = { n: (t.talk?.at(-1)?.n || 0) + 1, p, text }; t.talk = [...(t.talk || []), line].slice(-30); return { line };
}
// somebody lost their connection or came back: a live game may be waiting for them
export function presence(t, c) {
  if (t.phase !== 'playing' || !isLive(t)) return null;
  sync(t, c); GAMES[t.id].nudge?.(t.g, c.rng, c.now); return settle(t, c);
}
// Turn games: time ran out, so play something harmless for them; the second time in a row (or when they are gone) they leave the game.
// Live games: the clock says it is time for the next step.
export function timeout(t, c) {
  if (t.phase !== 'playing' || c.now < t.deadline) return null;
  const G = GAMES[t.id];
  if (G.live) { sync(t, c); G.tick(t.g, c.rng, c.now); return settle(t, c); }
  const who = t.players[t.g.turn]; t.miss[who] = (t.miss[who] || 0) + 1;
  if (t.miss[who] >= 2) return leave(t, who, c);
  G.auto(t.g, c.rng); t.moved = c.now; return settle(t, c);
}
// something from this round that is worth keeping (the best build): { sub, word, d } or null
export function trophy(t) { const x = t.g && GAMES[t.id].trophy?.(t.g); return x ? { sub: t.players[x.p], word: x.word, d: x.d } : null; }
// what the page needs. slot(who) turns ids into house slots; nothing private is in here
export function publicView(t, slot, now) {
  const G = GAMES[t.id];
  return { id: t.id, phase: t.phase, round: t.round, seats: t.seats.map(slot).filter(s => s !== null), players: t.players.map(slot), winners: t.winners.map(slot).filter(s => s !== null),
    ms: t.deadline && !(t.g && G.hush?.(t.g)) ? Math.max(0, t.deadline - now) : 0, now, opts: G.options ? options(t) : undefined, g: t.g ? G.view(t.g, null, now) : null };
}
export function privateView(t, who, now) { const i = inGame(t, who); return i < 0 ? null : GAMES[t.id].view(t.g, i, now); }
// the bulky part of a game that is only sent once, to somebody who has just come to the table (the drawing so far)
export const extra = (t) => (t.phase === 'playing' && GAMES[t.id].extra?.(t.g)) || null;
export const blank = (t) => t.phase === 'waiting' && !t.seats.length && !t.round && !Object.keys(t.opts || {}).length;
