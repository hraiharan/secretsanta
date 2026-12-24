// Game night: the host picks a few games, everybody plays them one after another, points add up, and the best one is crowned.
// Plain functions on a JSON object, like src/games/tables.js, so the house can save it. "who" is a member's id (their sub).
// Which round counts: the first one that is played to the end after the game's turn has come. A round that was already going then does not.
export const MIN_GAMES = 2, MAX_GAMES = 8, WIN = 3, PLAY = 1;

const now = (n) => n.games[n.at];
const next = (n, roundOf) => { n.at++; if (n.at >= n.games.length) n.state = 'done'; else n.after = roundOf(now(n)); };

// known(id) = is there such a game, roundOf(id) = how many rounds that table has started so far
export function start(games, known, roundOf) {
  const list = Array.isArray(games) ? [...new Set(games.map(String))].filter(known) : [];
  if (list.length < MIN_GAMES || list.length > MAX_GAMES) return { error: `Pick ${MIN_GAMES} to ${MAX_GAMES} games for the Game night.` };
  return { night: { state: 'on', games: list, at: 0, after: roundOf(list[0]), pts: {}, log: [] } };
}
export const current = (n) => (n && n.state === 'on' ? now(n) : null);

// a round is over. played = everybody who stayed to the end, winners = who won it. True when it counted.
export function count(n, id, round, played, winners, roundOf) {
  if (current(n) !== id || round <= n.after) return false;
  const got = {}; for (const who of new Set([...played, ...winners])) { got[who] = winners.includes(who) ? WIN : PLAY; n.pts[who] = (n.pts[who] || 0) + got[who]; }
  n.log.push({ id, won: [...winners], got }); next(n, roundOf); return true;
}
export function skip(n, roundOf) { if (!current(n)) return false; n.log.push({ id: now(n), skipped: true, won: [], got: {} }); next(n, roundOf); return true; }
// the host ends it early: whoever leads now is the champion
export function stop(n) { if (!current(n)) return false; n.state = 'done'; return true; }
// somebody was removed from the house
export function forget(n, who) { delete n.pts[who]; for (const l of n.log) { l.won = l.won.filter(w => w !== who); delete l.got[who]; } }

export const counted = (n) => n.log.filter(l => !l.skipped).length;
// everybody with points, best first; the same points give the same place
export function standings(n) {
  const list = Object.entries(n.pts).map(([who, pts]) => ({ who, pts, wins: n.log.filter(l => l.won.includes(who)).length })).sort((a, b) => b.pts - a.pts || b.wins - a.wins);
  return list.map(p => ({ ...p, place: 1 + list.filter(q => q.pts > p.pts).length }));
}
// more than one when the points are the same; nobody when no game was played
export const champions = (n) => standings(n).filter(p => p.place === 1).map(p => p.who);

// what the page needs. slot(who) turns ids into house slots
export function view(n, slot) {
  if (!n) return null; const s = (list) => list.map(slot).filter(x => x !== null), last = n.log.at(-1);
  return { state: n.state, games: n.games, at: n.at, played: counted(n), table: standings(n).map(p => ({ slot: slot(p.who), pts: p.pts, wins: p.wins, place: p.place })).filter(p => p.slot !== null),
    last: last ? { id: last.id, skipped: !!last.skipped, won: s(last.won), got: Object.entries(last.got).map(([who, g]) => [slot(who), g]).filter(([x]) => x !== null) } : null,
    champs: n.state === 'done' ? s(champions(n)) : [] };
}
