// One Durable Object per house. It keeps everything for that house in its own SQLite storage
// (members, characters, wishlists, chat, Santa mail, hints/tasks, the secret pairs) and runs the
// live WebSocket room. The full Santa list never leaves this object until the reveal.
import { DurableObject } from 'cloudflare:workers';
import { drawCircle } from './draw.js';
import { hashPin, randomId, cleanName } from './auth.js';
import * as T from './games/tables.js';
import * as N from './night.js';
import { PAY, SHOP, MOVES } from '../public/shared/shop.js';

export const MAX_MEMBERS = 10;
export const SNOWMAN_PIECES = 10;
const AWAY_LONG = 15000;     // offline for this long and then back = the others hear "… is online now" (a page reload or a short connection drop is not news)
const TOP = 9;               // floors: 0 = outside, ground floor and the common room, 1 = upstairs in the house, 2–9 = floors 1–8 of the games tower
const COSTUMES = ['tiger', 'bunny', 'bear', 'cat', 'bob', 'tropical', 'office', 'reindeer', 'elf'];
const HAIRSTYLES = ['long', 'short'];
const STYLES = ['story', 'anime', 'clay', 'paper', 'doll'];   // how the character is made (public/people.js)
const KINDS = ['hint', 'task', 'note'];
const LOOKS = ['snow', 'green'];
const SONGS = 8;             // how many tunes the gramophone knows (CAROLS in public/house.js)
const MAX_TASKS = 3;         // how many tasks a Santa can set for their giftee in one draw (hints have no limit)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hex = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
const line = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const newPin = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0');
const para = (s, n) => String(s ?? '').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const num = (v, a, b, d = 0) => (Number.isFinite(+v) ? clamp(+v, a, b) : d);
const isoDate = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(v) ? v : '');

export function cleanChar(c) {
  c = c && typeof c === 'object' ? c : {};
  const o = {
    costume: COSTUMES.includes(c.costume) ? c.costume : 'bear',
    hairStyle: HAIRSTYLES.includes(c.hairStyle) ? c.hairStyle : 'short',
    style: STYLES.includes(c.style) ? c.style : 'story',
    skin: hex(c.skin, '#f3c6a2'), hair: hex(c.hair, '#2a1b14'), shirt: hex(c.shirt, '#d94141'), pants: hex(c.pants, '#2b2a33'),
    shoes: hex(c.shoes, '#ffffff'), eyes: hex(c.eyes, '#6a4330'),
    lashes: c.lashes !== false, eyeGlow: num(c.eyeGlow, 0, 1, 0.12),
  };
  if (c.tie) o.tie = hex(c.tie, '#141317');
  if (typeof c.preset === 'string' && /^[a-z0-9-]{1,20}$/.test(c.preset)) o.preset = c.preset;
  return o;
}
// Without old settings this is a new house, and only then the page may say what kind of house it is. Later that has a message of its own (case 'kind').
const TITLE = { santa: 'Our Secret Santa', games: 'Our games house' };       // for a house without a name of its own
export function cleanSettings(s, before = null) {
  s = s && typeof s === 'object' ? s : {}; const old = before || {}, kind = (before || s).kind === 'games' ? 'games' : 'santa', look = s.look ?? old.look;
  return {
    kind,                                    // santa = names, giftees and a reveal · games = just for playing together
    look: LOOKS.includes(look) ? look : LOOKS[0],       // what a games house looks like (a Secret Santa house is always in the snow)
    title: line(s.title ?? old.title, 40) || TITLE[kind],
    budget: line(s.budget ?? old.budget, 30),
    exchangeAt: isoDate(s.exchangeAt ?? old.exchangeAt),
    revealAt: isoDate(s.revealAt ?? old.revealAt),
    tz: num(s.tz ?? old.tz, -840, 840, 0),   // the host's timezone offset (minutes, like Date#getTimezoneOffset)
    lastSeen: (s.lastSeen ?? old.lastSeen) === true,   // may everybody see when people were last here? Off until the host switches it on
  };
}
// "2026-12-25T18:00" typed in the host's local time → epoch ms
// what somebody bought in the shop: { gold: 1, pet: 0 } = both are theirs, the golden name is switched on
const owns = (m) => { try { return JSON.parse(m.has || '{}'); } catch { return {}; } };
const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const localToMs = (iso, tz) => { if (!iso) return 0; const t = Date.parse(iso.length === 10 ? iso + 'T00:00:00Z' : iso + ':00Z'); return Number.isFinite(t) ? t + tz * 60000 : 0; };

export class HouseRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.build();
    this.alarmAt = -1;       // when the alarm goes off (-1 = not looked up yet, 0 = none)
    // A phone asks 'ping' when it has heard nothing for a while, to find out whether its connection still works. Cloudflare answers by itself, without waking the house.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  // The tables, and what is kept in memory. Runs when the house wakes up, and once more after it was deleted, so it is really empty then.
  build() {
    for (const q of [
      'CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)',
      'CREATE TABLE IF NOT EXISTS members (sub TEXT PRIMARY KEY, slot INTEGER, name TEXT, pic TEXT, kind TEXT, cfg TEXT, wish TEXT DEFAULT \'\', stars INTEGER DEFAULT 0, joined INTEGER, pos TEXT)',
      'CREATE TABLE IF NOT EXISTS guests (lname TEXT PRIMARY KEY, sub TEXT, name TEXT, salt TEXT, hash TEXT, fails INTEGER DEFAULT 0, lock_until INTEGER DEFAULT 0)',
      'CREATE TABLE IF NOT EXISTS chat (id INTEGER PRIMARY KEY AUTOINCREMENT, sub TEXT, name TEXT, text TEXT, ts INTEGER)',
      'CREATE TABLE IF NOT EXISTS pairs (santa TEXT PRIMARY KEY, giftee TEXT)',
      'CREATE TABLE IF NOT EXISTS mail (id INTEGER PRIMARY KEY AUTOINCREMENT, draw INTEGER, santa TEXT, giftee TEXT, by_santa INTEGER, text TEXT, ts INTEGER)',
      'CREATE TABLE IF NOT EXISTS gifts (sub TEXT PRIMARY KEY, draw INTEGER)',
      'CREATE TABLE IF NOT EXISTS snowman (piece INTEGER PRIMARY KEY, sub TEXT, name TEXT, day TEXT)',   // the shared snowman in the garden: one piece per person per day   // "I've bought my gift" (counts only for the current draw)
      'CREATE TABLE IF NOT EXISTS game_wins (sub TEXT, game TEXT, wins INTEGER, PRIMARY KEY (sub, game))',
      'CREATE TABLE IF NOT EXISTS gallery (id INTEGER PRIMARY KEY AUTOINCREMENT, sub TEXT, name TEXT, word TEXT, d TEXT, ts INTEGER)',   // the best builds from Build It Together, on the wall of the Art Studio
      'CREATE TABLE IF NOT EXISTS drops (id INTEGER PRIMARY KEY AUTOINCREMENT, draw INTEGER, author TEXT, target TEXT, kind TEXT, text TEXT, santa INTEGER, private INTEGER, L INTEGER, x REAL, z REAL, status TEXT, doer TEXT, ts INTEGER)',
    ]) this.sql.exec(q);
    // when someone was last connected, their coins, good luck for their next game, and what they bought (houses made before this existed get the columns here)
    const cols = new Set(this.rows('PRAGMA table_info(members)').map(c => c.name));
    for (const [c, type] of [['seen', 'INTEGER DEFAULT 0'], ['coins', `INTEGER DEFAULT ${PAY.start}`], ['luck', 'INTEGER DEFAULT 0'], ['has', "TEXT DEFAULT ''"]]) if (!cols.has(c)) this.sql.exec(`ALTER TABLE members ADD COLUMN ${c} ${type}`);
    // temp = 1: the host made this PIN, so its owner picks a new one the first time they use it
    if (!this.rows('PRAGMA table_info(guests)').some(c => c.name === 'temp')) this.sql.exec('ALTER TABLE guests ADD COLUMN temp INTEGER DEFAULT 0');
    this.pos = new Map();    // sub → last position (memory only, too chatty to store)
    this.rate = new Map();   // `${sub}:${kind}` → [tokens, last]
    this.tables = {};        // the game tables (loaded from storage when first needed)
    this.fails = new Map();  // table id → how often in a row its clock step has thrown
    // Kept in memory so that walking and playing cost no database reads, and nothing is written twice. Storage is always written first.
    this.kv = new Map(this.rows('SELECT k, v FROM kv').map(r => [r.k, r.v]));
    this.slots = null;       // sub → house slot
    this.saving = new Map(); // table id → timer: a live game is saved every second or two, not on every move
    this.eyes = null;        // who is watching which game on the television (see crowd)
  }

  // ───────── small storage helpers ─────────
  rows(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  one(q, ...a) { return this.rows(q, ...a)[0] || null; }
  get(k, d = '') { return this.kv.has(k) ? this.kv.get(k) : d; }
  set(k, v) {
    v = String(v); if (this.kv.get(k) === v) return;
    this.sql.exec('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, v); this.kv.set(k, v);
  }
  settings() { try { return JSON.parse(this.get('settings', '{}')); } catch { return {}; } }
  phase() { return this.get('phase', 'lobby'); }              // a games house always stays in the lobby: nobody draws names there, and people can come and go
  games() { return this.settings().kind === 'games'; }
  drawNo() { return +this.get('draw', '0'); }
  owner() { return this.get('owner'); }
  member(sub) { return sub ? this.one('SELECT * FROM members WHERE sub = ?', sub) : null; }
  members() { return this.rows('SELECT * FROM members ORDER BY slot'); }
  slotOf(sub) { this.slots ||= new Map(this.rows('SELECT sub, slot FROM members').map(m => [m.sub, m.slot])); return this.slots.get(sub) ?? null; }
  online(sub) { return this.ctx.getWebSockets(sub).some(w => w.readyState === 1); }
  // how many people have bought their gift this draw: everyone sees the number (presents under the tree), never who
  giftCount() { return this.phase() === 'lobby' ? 0 : this.one('SELECT COUNT(*) AS n FROM gifts g JOIN members m ON m.sub = g.sub WHERE g.draw = ?', this.drawNo()).n; }
  // the shared snowman: how many pieces it has, whether you've added one today, and (only after the reveal) who added what
  today() { return new Date(Date.now() - (this.settings().tz || 0) * 60000).toISOString().slice(0, 10); }
  snowman(sub) {
    const rows = this.rows('SELECT piece, sub, name, day FROM snowman ORDER BY piece'), t = this.today();
    return { n: rows.length, today: rows.some(r => r.sub === sub && r.day === t),
      names: this.phase() === 'revealed' || this.games() ? rows.map(r => { const m = this.member(r.sub); return m ? m.name : r.name; }) : null };
  }
  // the record player in the living room: which carol is on and when it started (everyone hears it in step)
  music() { try { const m = JSON.parse(this.get('music', 'null')); return m && m.song ? m : null; } catch { return null; } }
  bought(sub) { return this.phase() !== 'lobby' && !!this.one('SELECT 1 AS x FROM gifts WHERE sub = ? AND draw = ?', sub, this.drawNo()); }

  // Game night (only in a games house): the running or last one, and who won the ones before. The rules are in night.js
  night() { try { return JSON.parse(this.get('night', 'null')); } catch { return null; } }
  champs() { try { return JSON.parse(this.get('champs', '[]')); } catch { return []; } }
  nightMsg(n, what) { return { t: 'night', what, night: N.view(n, s => this.slotOf(s)), champs: this.champsView() }; }
  champsView() { return this.champs().map(c => ({ ts: c.ts, n: c.n, who: c.who.map(w => { const m = this.member(w.sub); return { slot: m ? m.slot : null, name: m ? m.name : w.name, pts: w.pts }; }) })); }
  // save it, tell everybody, and when it is over write the champions on the shelf (the last ten stay there)
  nightChanged(n, what) {
    if (n.state === 'done') {
      const pts = new Map(N.standings(n).map(p => [p.who, p.pts])), who = N.champions(n).map(sub => ({ sub, name: this.member(sub)?.name || '', pts: pts.get(sub) }));
      if (who.length) this.set('champs', JSON.stringify([{ ts: Date.now(), n: N.counted(n), who }, ...this.champs()].slice(0, 10)));
    }
    this.set('night', JSON.stringify(n)); this.toAll(this.nightMsg(n, what));
  }

  roomInfo() {
    const s = this.settings();
    return { code: this.get('code'), kind: s.kind || 'santa', look: s.look || LOOKS[0], title: s.title, budget: s.budget, exchangeAt: s.exchangeAt, revealAt: s.revealAt, tz: s.tz || 0, lastSeen: !!s.lastSeen,
      phase: this.phase(), draw: this.drawNo(), max: MAX_MEMBERS, host: this.get('ownerName'), gifts: this.giftCount() };
  }
  pub(m) {
    let cfg = null; try { cfg = JSON.parse(m.cfg || 'null'); } catch {}
    let pos = this.pos.get(m.sub) || null; if (!pos && m.pos) try { pos = JSON.parse(m.pos); } catch {}
    return { slot: m.slot, name: m.name, pic: m.pic || '', cfg, wish: m.wish || '', stars: m.stars || 0, coins: m.coins || 0, luck: m.luck ? 1 : 0, has: owns(m),
      admin: m.sub === this.owner(), guest: m.kind === 'guest', online: this.online(m.sub), seen: this.seenOf(m), pos };
  }
  // when somebody who is offline was last here. While the host has this switched off, the times never leave the server
  seenOf(m) { return this.settings().lastSeen && m.seen && !this.online(m.sub) ? m.seen : undefined; }

  // ───────── sending ─────────
  send(ws, obj) { try { ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); } catch {} }
  toSub(sub, obj) { const s = JSON.stringify(obj); for (const ws of this.ctx.getWebSockets(sub)) this.send(ws, s); }
  toAll(obj, exceptSub = null) {
    const s = JSON.stringify(obj);
    for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a && a.sub !== exceptSub) this.send(ws, s); }
  }
  toEach(fn) { for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (!a) continue; const o = fn(a.sub); if (o) this.send(ws, o); } }
  limited(sub, kind, perSec, burst) {   // token bucket; true = too fast
    const k = `${sub}:${kind}`, now = Date.now(), b = this.rate.get(k) || [burst, now];
    b[0] = Math.min(burst, b[0] + (now - b[1]) / 1000 * perSec); b[1] = now;
    if (b[0] < 1) { this.rate.set(k, b); return true; }
    b[0] -= 1; this.rate.set(k, b); return false;
  }

  // ───────── RPC from the Worker ─────────
  async init({ code, owner, settings }) {
    if (this.owner()) return { error: 'exists' };
    this.set('code', code); this.set('owner', owner.sub); this.set('ownerName', owner.name);
    this.set('settings', JSON.stringify(cleanSettings(settings))); this.set('phase', 'lobby'); this.set('draw', 0);
    this.set('created', Date.now());
    return { ok: true };
  }
  async card() {
    if (!this.owner()) return null;
    const r = this.roomInfo();
    return { ...r, count: this.one('SELECT COUNT(*) AS n FROM members').n };
  }
  // The host deletes the house: everything in it goes for good, and everybody who is inside is told.
  async destroy(sub) {
    if (!this.owner()) return { error: 'That house does not exist.', status: 404 };
    if (sub !== this.owner()) return { error: 'Only the host can delete this house.', status: 403 };
    const code = this.get('code'), host = this.get('ownerName'), subs = new Set([sub, ...this.members().filter(m => m.kind !== 'guest').map(m => m.sub)]);
    for (const timer of this.saving.values()) clearTimeout(timer);
    await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll();
    this.build(); this.alarmAt = 0;
    for (const ws of this.ctx.getWebSockets()) { this.send(ws, { t: 'nohouse', text: `${host} deleted this house.` }); try { ws.close(4003, 'nohouse'); } catch {} }
    await Promise.allSettled([...subs].map(s => this.env.USERS.get(this.env.USERS.idFromName(s)).removeRoom(code)));      // off everybody's list of houses
    return { ok: true };
  }
  async isMember(sub) { return !!this.member(sub); }
  // Guest sign-in: a new name claims a seat (lobby only); a known name needs its PIN. After the host has reset a PIN, the new one works
  // once: its owner has to choose their own (own) before they are let in. So the host can't quietly keep a key to somebody else's secrets.
  async guest(name, pin, own = '') {
    if (!this.owner()) return { error: 'That house does not exist.' };
    name = cleanName(name); pin = String(pin ?? '');
    if (!name) return { error: 'Type your name first.' };
    if (!/^\d{4}$/.test(pin)) return { error: 'The PIN is 4 digits.' };
    const lname = name.toLowerCase(), now = Date.now();
    const g = this.one('SELECT * FROM guests WHERE lname = ?', lname);
    if (g) {
      if (g.lock_until > now) return { error: `Too many wrong PINs. Try again in ${Math.ceil((g.lock_until - now) / 60000)} min.` };
      if (await hashPin(pin, g.salt) !== g.hash) {
        const fails = g.fails + 1;
        this.sql.exec('UPDATE guests SET fails = ?, lock_until = ? WHERE lname = ?', fails >= 5 ? 0 : fails, fails >= 5 ? now + 10 * 60000 : 0, lname);
        return { error: `“${g.name}” is already in this house and that PIN is not right. If that's not you, pick another name. Forgot it? The host can make you a new one.` };
      }
      if (g.temp) {
        own = String(own ?? ''); if (!own) return { choose: true, name: g.name };
        if (!/^\d{4}$/.test(own)) return { error: 'The PIN is 4 digits.' };
        if (own === pin) return { error: 'Pick a different PIN from the one the host gave you.' };
        const salt = randomId(8); this.sql.exec('UPDATE guests SET salt = ?, hash = ?, temp = 0 WHERE lname = ?', salt, await hashPin(own, salt), lname);
      }
      this.sql.exec('UPDATE guests SET fails = 0, lock_until = 0 WHERE lname = ?', lname);
      return { sub: g.sub, name: g.name };
    }
    if (this.phase() !== 'lobby') return { error: 'The names were already drawn, so new people can\'t join. Ask the host to redraw.' };
    if (this.one('SELECT COUNT(*) AS n FROM members').n >= MAX_MEMBERS) return { error: 'This house is full (10 people).' };
    if (this.members().some(m => m.name.toLowerCase() === lname)) return { error: `Someone called “${name}” is already here. Add an initial, like “${name} K”.` };
    const salt = randomId(8), sub = 'u:' + randomId(12);
    this.sql.exec('INSERT INTO guests (lname, sub, name, salt, hash) VALUES (?, ?, ?, ?, ?)', lname, sub, name, salt, await hashPin(pin, salt));
    return { sub, name };
  }

  // ───────── WebSocket: join ─────────
  async fetch(request) {
    if (request.headers.get('upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    let user; try { user = JSON.parse(request.headers.get('x-user')); } catch { return new Response('No user', { status: 400 }); }
    const pair = new WebSocketPair(), [client, server] = [pair[0], pair[1]];
    const reject = (t, text) => { server.accept(); server.send(JSON.stringify({ t, text })); server.close(4003, t); return new Response(null, { status: 101, webSocket: client }); };
    if (!this.owner()) return reject('nohouse', 'That house does not exist.');
    let m = this.member(user.sub), fresh = false;
    if (!m) {
      if (user.kind === 'guest' && !this.one('SELECT sub FROM guests WHERE sub = ?', user.sub)) return reject('signin', 'Please sign in again.');
      if (this.phase() !== 'lobby') return reject('locked', 'The names were already drawn, so new people can\'t join. Ask the host to redraw.');
      const used = new Set(this.members().map(x => x.slot));
      if (used.size >= MAX_MEMBERS) return reject('full', 'This house is full (10 people).');
      let slot = 0; while (used.has(slot)) slot++;
      let name = cleanName(user.name) || 'Santa', n = 2;
      const taken = new Set(this.members().map(x => x.name.toLowerCase()));
      while (taken.has(name.toLowerCase())) name = `${cleanName(user.name).slice(0, 17)} ${n++}`;
      this.sql.exec('INSERT INTO members (sub, slot, name, pic, kind, cfg, joined) VALUES (?, ?, ?, ?, ?, NULL, ?)',
        user.sub, slot, name, user.pic || '', user.kind || 'guest', Date.now());
      m = this.member(user.sub); fresh = true; this.slots = null;
      if (user.kind !== 'guest') this.ctx.waitUntil(this.env.USERS.get(this.env.USERS.idFromName(user.sub)).addRoom(this.get('code'), user.sub === this.owner() ? 'host' : 'member').catch(() => {}));
    }
    const q = new URL(request.url).searchParams, tab = (q.get('tab') || '').slice(0, 16), no = +q.get('n') || 0;
    // the same page has already connected again (this one was slow on the way): it must not throw the newer one out as "another device"
    if (tab && this.ctx.getWebSockets(user.sub).some(w => { const a = w.deserializeAttachment(); return w.readyState === 1 && a?.tab === tab && a.no > no; })) return reject('stale', '');
    const back = !fresh && !this.online(user.sub) && Date.now() - (m.seen || 0) > AWAY_LONG;
    for (const old of this.ctx.getWebSockets(user.sub)) { this.send(old, { t: 'replaced' }); try { old.close(4000, 'replaced'); } catch {} }
    this.ctx.acceptWebSocket(server, [user.sub]);
    this.sql.exec('UPDATE members SET seen = ? WHERE sub = ?', Date.now(), user.sub);   // also saved when they leave; this one is for a connection that ends without a goodbye
    server.serializeAttachment({ sub: user.sub, slot: m.slot, tab, no });
    this.send(server, this.welcome(user.sub));
    this.toAll({ t: 'member', m: this.pub(m), fresh, back }, user.sub);
    for (const t of this.playing(user.sub)) await this.step(t.id, x => T.presence(x, this.gameCtx()) || {});   // back in the middle of a live game
    await this.schedule();                  // if the alarm ever got lost, the next person to come in sets it again
    return new Response(null, { status: 101, webSocket: client });
  }

  welcome(sub) {
    const me = this.member(sub), phase = this.phase(), draw = this.drawNo();
    const chat = this.rows('SELECT id, sub, name, text, ts FROM chat ORDER BY id DESC LIMIT 200').reverse().map(c => this.chatView(c));
    return { t: 'welcome', now: Date.now(), you: { slot: me.slot, name: me.name, admin: sub === this.owner(), guest: me.kind === 'guest', bought: this.bought(sub) },
      room: this.roomInfo(), members: this.members().map(x => this.pub(x)), chat,
      giftee: phase !== 'lobby' ? this.gifteeOf(sub) : null, mail: this.mailFor(sub, draw), drops: this.dropsFor(sub), tasks: this.tasksOf(sub),
      music: this.music(), snowman: this.snowman(sub), wins: this.wins(), gallery: this.gallery(), night: this.games() ? N.view(this.night(), s => this.slotOf(s)) : null, champs: this.champsView(), now: Date.now(),
      tables: Object.keys(T.GAMES).flatMap(id => { try { const t = this.table(id); return T.blank(t) ? [] : [{ ...this.tableMsg(t), mine: T.privateView(t, sub, Date.now()), x: t.seats.includes(sub) || t.players.includes(sub) ? T.extra(t) : undefined, talk: T.talkers(t).includes(sub) ? t.talk : undefined, call: T.talkers(t).includes(sub) ? this.callList(t.id) : undefined }]; } catch (e) { console.error(`table ${id}:`, e); return []; } }),
      pairs: phase === 'revealed' ? this.publicPairs() : null };
  }
  chatView(c) { return { id: c.id, slot: this.slotOf(c.sub), name: c.name, text: c.text, ts: c.ts }; }
  gifteeOf(sub) { const p = this.one('SELECT giftee FROM pairs WHERE santa = ?', sub); const g = p && this.member(p.giftee); return g ? { slot: g.slot, name: g.name } : null; }
  publicPairs() { return this.rows('SELECT santa, giftee FROM pairs').map(p => ({ santa: this.slotOf(p.santa), giftee: this.slotOf(p.giftee) })).filter(p => p.santa !== null && p.giftee !== null); }
  mailFor(sub, draw) {
    const asSanta = this.rows('SELECT by_santa, text, ts FROM mail WHERE draw = ? AND santa = ? ORDER BY id', draw, sub);
    const asGiftee = this.rows('SELECT by_santa, text, ts FROM mail WHERE draw = ? AND giftee = ? ORDER BY id', draw, sub);
    return { giftee: asSanta.map(r => ({ mine: !!r.by_santa, text: r.text, ts: r.ts })), santa: asGiftee.map(r => ({ mine: !r.by_santa, text: r.text, ts: r.ts })) };
  }
  // ───────── hints / tasks / notes ─────────
  // a finished task that was taken down again stays in the table as 'gone': nobody sees it, but it still counts, so nobody can hand out more than MAX_TASKS stars
  tasksOf(sub) { return { set: this.one('SELECT COUNT(*) AS n FROM drops WHERE author = ? AND draw = ? AND kind = \'task\'', sub, this.drawNo()).n, max: MAX_TASKS }; }
  dropVisible(d, viewer) {
    if (d.status === 'gone' || this.games()) return false;            // hints and tasks belong to Secret Santa. They are kept, in case the house is changed back
    if (d.santa && d.draw !== this.drawNo()) return false;            // signed by a Santa from an old draw
    if (d.private && d.target !== viewer && d.author !== viewer) return false;
    return true;
  }
  dropView(d, viewer) {
    const a = this.member(d.author), doer = d.doer ? this.member(d.doer) : null;
    return { id: d.id, kind: d.kind, text: d.text, L: d.L, x: d.x, z: d.z, status: d.status, ts: d.ts, private: !!d.private,
      to: d.target === 'all' ? 'all' : this.slotOf(d.target), santa: !!d.santa, mine: d.author === viewer,
      from: d.santa ? null : a ? a.name : 'someone', fromSlot: d.santa ? null : (a ? a.slot : null),
      doer: doer ? doer.name : null, doerSlot: doer ? doer.slot : null };
  }
  dropsFor(sub) { return this.rows('SELECT * FROM drops ORDER BY id').filter(d => this.dropVisible(d, sub)).map(d => this.dropView(d, sub)); }
  pushDrop(d) { this.toEach(sub => (this.dropVisible(d, sub) ? { t: 'drop', d: this.dropView(d, sub) } : null)); }

  // ───────── the games: tables in the hall and on every floor of the tower (rules in src/games/) ─────────
  table(id) {
    if (!Object.hasOwn(T.GAMES, id)) return null;
    if (!this.tables[id]) { let t = null; try { t = JSON.parse(this.get('table:' + id, 'null')); } catch {} this.tables[id] = t || T.newTable(id); }
    return this.tables[id];
  }
  playing(sub) { return Object.keys(T.GAMES).map(id => this.table(id)).filter(t => t.phase === 'playing' && T.isLive(t) && t.players.includes(sub)); }
  gameCtx() { return { now: Date.now(), rng, online: (sub) => this.online(sub) }; }
  tableMsg(t) { return { t: 'table', id: t.id, pub: T.publicView(t, (sub) => this.slotOf(sub), Date.now()) }; }
  // Every change to a game goes through here. If its rules (or what they show) throw, the table is put back as it was, so nobody is left with half a move.
  play(id, fn) {
    const t = this.table(id), was = JSON.stringify(t);
    try {
      const r = fn(t);
      if (r && !r.error) { this.tableMsg(t); for (const sub of t.players) T.privateView(t, sub, Date.now()); }
      return r;
    } catch (e) { this.tables[id] = JSON.parse(was); throw e; }
  }
  // one table at a time: a broken one must not take the other tables with it
  async step(id, fn) { try { const r = this.play(id, fn); if (r) await this.tableChanged(this.table(id), r); } catch (e) { console.error(`table ${id}:`, e); } }
  // a table whose clock step threw: try again shortly, and after three times in a row give the chairs back so that a new round can start
  broke(id) {
    const n = (this.fails.get(id) || 0) + 1, t = this.table(id); this.fails.set(id, n);
    if (n < 3) { t.deadline = Date.now() + 2000; return; }
    this.fails.delete(id); this.tables[id] = { ...T.newTable(id), seats: t.seats, round: t.round, opts: t.opts };
    this.saveTable(id); this.toAll(this.tableMsg(this.tables[id])); this.toAll({ t: 'err', text: 'Sorry, that game broke. Please start it again.' });
  }
  // Save a table and tell everyone; each player also gets their own cards, which nobody else is sent.
  // Live games change all the time: only the people at the table hear about every little thing, and it is saved a moment later.
  async tableChanged(t, r = {}) {
    const live = T.isLive(t), big = !live || r.moved || r.ended, msg = this.tableMsg(t), now = Date.now();
    if (big) this.saveTable(t.id); else if (!this.saving.has(t.id)) this.saving.set(t.id, setTimeout(() => this.saveTable(t.id), 1500));
    if (!live) {
      this.toAll(msg);
      if (t.phase !== 'waiting') for (const sub of t.players) this.toSub(sub, { t: 'hand', id: t.id, view: T.privateView(t, sub, now) });
    } else {
      const at = this.crowd(t);
      this.toEach(sub => (at.has(sub) ? { ...msg, mine: T.privateView(t, sub, now) } : big ? msg : null));
    }
    if (r.ended && !r.walkover && !r.practice) {
      for (const sub of t.winners) this.sql.exec('INSERT INTO game_wins (sub, game, wins) VALUES (?, ?, 1) ON CONFLICT(sub, game) DO UPDATE SET wins = wins + 1', sub, t.id);
      if (t.winners.length) this.toAll({ t: 'wins', ...this.wins() });
      const c = this.pay(t), n = this.night();              // whoever gets coins for this round also gets points for the Game night
      if (n && this.games() && N.count(n, t.id, t.round, c, t.winners.filter(s => this.member(s)), id => this.table(id).round)) this.nightChanged(n, n.state === 'done' ? 'end' : 'game');
    }
    if (r.ended && !r.practice) this.frame(T.trophy(t));
    if (r.moved || r.ended) this.checkCall(t);
    await this.schedule();
  }
  // the best build of a round goes into the gallery; the wall keeps the last twelve
  frame(x) {
    const m = x && this.member(x.sub); if (!m) return;
    this.sql.exec('INSERT INTO gallery (sub, name, word, d, ts) VALUES (?, ?, ?, ?, ?)', m.sub, m.name, x.word, x.d, Date.now());
    this.sql.exec('DELETE FROM gallery WHERE id NOT IN (SELECT id FROM gallery ORDER BY id DESC LIMIT 12)'); this.toAll({ t: 'gallery', list: this.gallery() });
  }
  gallery() { return this.rows('SELECT name, word, d, ts FROM gallery ORDER BY id DESC'); }
  // coins for a game that was played to the end: ten for a win, two for everybody else who is still at the table
  pay(t) {
    const c = [], who = [];
    for (const sub of new Set(t.players)) {
      const won = t.winners.includes(sub), m = won || t.seats.includes(sub) ? this.member(sub) : null; if (!m) continue;
      who.push(sub); const lucky = won && m.luck ? 1 : 0, n = won ? PAY.win * (lucky ? PAY.luck : 1) : PAY.play;
      this.sql.exec('UPDATE members SET coins = coins + ?, luck = 0 WHERE sub = ?', n, sub); c.push([m.slot, (m.coins || 0) + n, n, lucky]);
    }
    if (c.length) this.toAll({ t: 'coins', id: t.id, round: t.round, c });
    return who;
  }
  // Somebody in front of the television sees a game live without going there. Who watches what is noted on their connection, so it
  // also survives the house going to sleep; "eyes" is only a quick copy of those notes.
  crowd(t) {
    if (!this.eyes) { this.eyes = []; for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a?.tv) this.eyes.push([a.sub, a.tv]); } }
    const all = new Set([...t.seats, ...t.players]); for (const [sub, id] of this.eyes) if (id === t.id) all.add(sub); return all;
  }
  // ───────── talking out loud (public/voice.js) ─────────
  // The sound goes straight from phone to phone. The house only knows who is in the call of which game, and passes on the notes with which two
  // phones find each other. It is noted on the connection (like the television), so it survives the house going to sleep and ends with the connection.
  callers(id) { const out = []; for (const ws of this.ctx.getWebSockets()) { const a = ws.readyState === 1 && ws.deserializeAttachment(); if (a?.call && (!id || a.call.id === id)) out.push({ ws, sub: a.sub, slot: a.slot, ...a.call }); } return out; }
  callList(id) { return this.callers(id).map(c => [c.slot, c.key, c.mute]).sort((a, b) => a[0] - b[0]); }
  setCall(ws, call) { ws.serializeAttachment({ ...ws.deserializeAttachment(), call }); }
  tellCall(id) { const msg = { t: 'voice', id, on: this.callList(id) }; for (const who of T.talkers(this.table(id))) this.toSub(who, msg); }
  // after somebody came or went at a table: whoever is not in that game any more is out of its call, and whoever is new hears that there is one
  checkCall(t) {
    const all = this.callers(t.id); if (!all.length) return; const ok = T.talkers(t);
    for (const c of all) if (!ok.includes(c.sub)) { this.setCall(c.ws, undefined); this.send(c.ws, { t: 'voice', id: t.id, on: [] }); }
    this.tellCall(t.id);
  }
  // Two phones usually find a direct way by themselves. Some mobile networks don't allow that: then the sound takes a detour over Cloudflare's relay,
  // if this house has a key for it (TURN_KEY_ID and TURN_KEY_API_TOKEN, see README). The passwords for it last a day and are made anew after half a day.
  async ice() {
    if (this.relay?.till > Date.now()) return this.relay.list;
    const plain = [{ urls: ['stun:stun.cloudflare.com:3478'] }], { TURN_KEY_ID: id, TURN_KEY_API_TOKEN: key } = this.env; if (!id || !key) return plain;
    try {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: '{"ttl":86400}', signal: AbortSignal.timeout(4000) });
      const list = r.ok ? (await r.json()).iceServers : null; if (!Array.isArray(list)) throw new Error(`answer ${r.status}`);
      this.relay = { list, till: Date.now() + 12 * 3600e3 }; return list;
    } catch (e) { console.error('voice relay:', e); return plain; }
  }
  saveTable(id) { clearTimeout(this.saving.get(id)); this.saving.delete(id); this.set('table:' + id, JSON.stringify(this.tables[id])); }
  // the scoreboards: everyone's total, and the champion of each game
  wins() {
    const rows = this.rows('SELECT w.game, w.wins, m.name, m.slot FROM game_wins w JOIN members m ON m.sub = w.sub ORDER BY w.wins DESC, m.slot'), sum = new Map(), by = {};
    for (const r of rows) { const e = sum.get(r.slot) || { name: r.name, slot: r.slot, wins: 0 }; e.wins += r.wins; sum.set(r.slot, e); by[r.game] ||= { name: r.name, wins: r.wins }; }
    return { list: [...sum.values()].sort((a, b) => b.wins - a.wins || a.slot - b.slot).slice(0, 10), by };
  }
  async leaveTables(sub, except = null) {
    for (const id of Object.keys(T.GAMES)) {
      const t = this.table(id); if (id === except || !(t.seats.includes(sub) || t.players.includes(sub) && t.phase === 'playing')) continue;
      await this.step(id, x => T.leave(x, sub, this.gameCtx()));
    }
  }

  // ───────── reveal + alarm ─────────
  // There is only one alarm, so it is set to whatever comes first: the reveal, or a turn running out at a table.
  async schedule() {
    const s = this.settings(), at = localToMs(s.revealAt, s.tz || 0), now = Date.now();
    // a reveal time already in the past does nothing, unless it was scheduled and is just about to go off
    const due = this.phase() === 'drawn' && at && (at > now || this.get('revealDue') === String(at)) ? at : 0;
    this.set('revealDue', due || '');
    const times = Object.keys(T.GAMES).map(id => this.table(id).deadline).filter(Boolean); if (due) times.push(Math.max(due, now + 50));
    // Setting the alarm costs a database write, so it is only moved when it has to go off sooner. One that goes off early just looks again.
    if (this.alarmAt < 0) this.alarmAt = (await this.ctx.storage.getAlarm()) || 0;
    const at2 = times.length ? Math.min(...times) : 0;
    // (a time well in the past means an alarm that never ran, for example after it failed too often: set it again)
    if (at2 && (!this.alarmAt || this.alarmAt < now - 5000 || at2 < this.alarmAt)) { this.alarmAt = Math.max(at2, now); await this.ctx.storage.setAlarm(this.alarmAt); }
  }
  async alarm() {
    this.alarmAt = 0;
    const now = Date.now(), was = this.get('revealDue', 'old');           // 'old': set by the version before the Game Hall, when the alarm was only for the reveal
    if (this.phase() === 'drawn' && (was === 'old' || (+was && now >= +was - 50))) this.reveal();
    for (const id of Object.keys(T.GAMES)) {
      try { const r = this.play(id, t => T.timeout(t, { ...this.gameCtx(), now: now + 50 })); if (r) { await this.tableChanged(this.table(id), r); this.fails.delete(id); } }
      catch (e) { console.error(`table ${id}:`, e); this.broke(id); }
    }
    await this.schedule();
  }
  undraw() { this.sql.exec('DELETE FROM pairs'); this.set('phase', 'lobby'); this.set('draw', this.drawNo() + 1); }      // old Santa hints + mail belong to the old draw
  reveal() {
    this.set('phase', 'revealed');
    this.toAll({ t: 'phase', phase: 'revealed', room: this.roomInfo(), pairs: this.publicPairs(), snowman: this.snowman(null) });
  }

  // ───────── WebSocket: messages ─────────
  // walking around, and moving in a live game: checked, then passed on. Never saved, never read from the database.
  fast(sub, m) {
    const slot = this.slotOf(sub); if (slot === null) return;
    if (m.t === 'pos') {
      if (this.limited(sub, 'pos', 25, 30)) return;
      const p = m.p; if (!p || typeof p !== 'object') return;
      const pos = { x: num(p.x, -20, 13.5), y: num(p.y, -1, 9), z: num(p.z, -9.5, 33), L: Math.round(num(p.L, 0, TOP)), yaw: num(p.yaw, -10, 10), mv: p.mv ? 1 : 0, sit: p.sit ? 1 : 0 };
      this.pos.set(sub, pos); this.toAll({ t: 'pos', slot, p: pos }, sub); return;
    }
    if (m.t === 'sig') {                         // a note from one phone to another in the same call: how to reach me
      if (this.limited(sub, 'sig', 20, 160) || !m.d || typeof m.d !== 'object') return;
      const all = this.callers(), from = all.find(c => c.sub === sub), to = all.find(c => c.key === m.to);
      if (from && to && from.key === m.from && from !== to && from.id === to.id) this.send(to.ws, { t: 'sig', from: from.key, to: to.key, d: m.d }); return;
    }
    if (this.limited(sub, 'live', 18, 40)) return;
    const t = this.table(String(m.id)); if (!t) return;
    const p = T.relay(t, sub, m.a, this.gameCtx()); if (p < 0) return;
    const s = JSON.stringify({ t: 'live', id: t.id, p, a: m.a });
    for (const to of this.crowd(t)) if (to !== sub) for (const ws of this.ctx.getWebSockets(to)) this.send(ws, s);
  }
  // whatever goes wrong with one message stays with that message: the connection, the house and the other players carry on
  async webSocketMessage(ws, raw) {
    try { await this.message(ws, raw); }
    catch (e) {
      console.error('message:', e);
      let m; try { m = JSON.parse(raw); } catch {}
      if (m && m.t !== 'pos' && m.t !== 'live') this.send(ws, m.t === 'table' ? { t: 'tableErr', id: m.id, text: 'That did not work. Try again.' } : { t: 'err', text: 'That did not work. Try again.' });
    }
  }
  async message(ws, raw) {
    const att = ws.deserializeAttachment(); if (!att) return;
    if (typeof raw !== 'string' || raw.length > 8000) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    const sub = att.sub;
    if (m.t === 'pos' || m.t === 'live' || m.t === 'sig') { this.fast(sub, m); return; }        // many times a second: no database at all
    const me = this.member(sub);
    if (!me) { this.send(ws, { t: 'kicked' }); try { ws.close(4001, 'not a member'); } catch {} return; }
    const slot = me.slot, admin = sub === this.owner(), phase = this.phase();
    const err = (text) => this.send(ws, { t: 'err', text });
    const slow = (kind) => { if (this.limited(sub, kind, 1.5, 5)) { err('Slow down a little 🙂'); return true; } return false; };

    switch (m.t) {
      case 'say': if (this.limited(sub, 'say', 2, 4)) return; this.toAll({ t: 'say', slot, text: line(m.text, 120), jump: m.jump ? 1 : 0 }, sub); return;
      case 'visit': if (this.limited(sub, 'visit', 2, 4)) return; this.toAll({ t: 'visit', slot, id: line(m.id, 24) }, sub); return;
      case 'toss': {                             // a coin into the fountain: good luck, so the next win pays double
        if (this.limited(sub, 'toss', 1, 4)) return;
        if (!(me.coins >= 1)) return err('You have no coins left. Every game you play pays a few.');
        this.sql.exec('UPDATE members SET coins = coins - 1, luck = 1 WHERE sub = ?', sub);
        this.toAll({ t: 'toss', slot, coins: me.coins - 1 }); return;
      }
      case 'buy': {                              // the little shop. For something you already have, this switches it on or off
        if (this.limited(sub, 'buy', 2, 6)) return;
        const item = SHOP.find(i => i.id === m.id), has = owns(me); if (!item) return;
        const mine = Object.hasOwn(has, item.id), left = (me.coins || 0) - (mine ? 0 : item.price);
        if (left < 0) return err(`That costs ${item.price} coins and you have ${me.coins || 0}.`);
        if (!item.once) has[item.id] = !mine ? 1 : item.kind === 'move' ? 1 : item.looks ? Math.round(num(m.on, 0, item.looks.length)) : m.on ? 1 : 0;
        this.sql.exec('UPDATE members SET coins = ?, has = ? WHERE sub = ?', left, JSON.stringify(has), sub);
        this.toAll({ t: 'bought', slot, id: item.id, coins: left, has, fresh: mine ? 0 : 1 }); return;
      }
      case 'snowman': {                          // add the next piece to the snowman (once a day each, 10 pieces)
        if (this.limited(sub, 'snowman', 0.5, 2)) return;
        const n = this.one('SELECT COUNT(*) AS n FROM snowman').n, t = this.today();
        if (n >= SNOWMAN_PIECES) return err('The snowman is finished! ☃️');
        if (this.one('SELECT 1 AS x FROM snowman WHERE sub = ? AND day = ?', sub, t)) return err('You already added a piece today. Come back tomorrow!');
        this.sql.exec('INSERT INTO snowman (piece, sub, name, day) VALUES (?, ?, ?, ?)', n, sub, me.name, t);
        this.send(ws, { t: 'snowmanYou', piece: n });
        const st = this.snowman(null); this.toAll({ t: 'snowman', n: st.n, names: st.names }); return;
      }
      case 'music': {                            // someone pressed the record player: next carol (0 = off)
        if (this.limited(sub, 'music', 1, 3)) return;
        const song = Math.max(0, Math.min(SONGS, Math.floor(+m.song) || 0)), at = Date.now();
        this.set('music', JSON.stringify({ song, at, slot }));
        this.toAll({ t: 'music', song, at, slot }); return;
      }
      case 'piano': {                            // notes from the piano in the common room: [key, milliseconds, key, milliseconds, …]
        if (this.limited(sub, 'piano', 8, 20) || !Array.isArray(m.n)) return;
        const n = m.n.slice(0, 24).map((v, i) => (i % 2 ? num(v, 0, 1000) : Math.round(num(v, 36, 96, 60)))); if (n.length % 2) n.pop();
        if (n.length) this.toAll({ t: 'piano', slot, n }, sub); return;
      }
      case 'table': {                            // the games: sit down, choose options, start, play a move, get up
        const t = this.table(String(m.id)); if (!t) return;
        if (this.limited(sub, 'table', 8, 20)) return;
        const c = this.gameCtx();
        if (m.op === 'leave' && !t.seats.includes(sub) && !(t.phase === 'playing' && t.players.includes(sub))) return;
        const rule = { sit: (x) => T.sit(x, sub), leave: (x) => T.leave(x, sub, c), opt: (x) => T.choose(x, sub, String(m.k), m.v), start: (x) => T.start(x, sub, c), act: (x) => T.act(x, sub, m.a, c) };
        if (!Object.hasOwn(rule, m.op)) return;
        const r = this.play(t.id, rule[m.op]);
        if (m.op === 'sit' && !r.error) await this.leaveTables(sub, t.id);
        if (r.error) { this.send(ws, { t: 'tableErr', id: t.id, text: r.error }); return; }
        await this.tableChanged(t, r);
        if (m.op === 'sit') { const x = T.extra(t); if (x) this.send(ws, { t: 'extra', id: t.id, x }); }
        return;
      }
      case 'watch': {                            // the television: show me this game live (without an id: switch it off)
        if (this.limited(sub, 'watch', 2, 8)) return;
        const t = m.id ? this.table(String(m.id)) : null; ws.serializeAttachment({ ...att, tv: t ? t.id : undefined }); this.eyes = null; if (!t) return;
        this.send(ws, { ...this.tableMsg(t), mine: T.privateView(t, sub, Date.now()), tv: 1 }); const x = T.extra(t); if (x) this.send(ws, { t: 'extra', id: t.id, x }); return;
      }
      case 'call': {                             // "come and play!": everyone gets a pop-up with a Join button
        const t = this.table(String(m.id)); if (!t || !t.seats.includes(sub) || t.phase === 'playing') return;
        if (this.limited(sub, 'call', 1 / 15, 2)) return err('You just called everyone. Give them a moment.');
        this.toAll({ t: 'call', slot, id: t.id }, sub); this.send(ws, { t: 'called', id: t.id }); return;
      }
      case 'banter': {                           // Vetti Pechu: only the people in this round get it, nobody else in the house
        const t = this.table(String(m.id)); if (!t) return;
        if (this.limited(sub, 'banter', 1, 4)) return err('Medhuva, medhuva! One at a time 🙂');
        const r = T.banter(t, sub, m.text); if (r.error) return err(r.error);
        for (const who of T.talkers(t)) this.toSub(who, { t: 'banter', id: t.id, round: t.round, line: r.line });
        if (!this.saving.has(t.id)) this.saving.set(t.id, setTimeout(() => this.saveTable(t.id), 1500)); return;
      }
      case 'voice': {                            // the call of a game: join, mute, leave
        if (this.limited(sub, 'voice', 2, 8)) return; const now = att.call;
        if (m.op === 'join') {
          const id = String(m.id), may = () => { const t = this.table(id); return !!t && T.talkers(t).includes(sub); }; if (!may()) return err('Only the people in this game can join its call.');
          const servers = await this.ice(); if (ws.readyState !== 1 || !may()) return;                      // the answer took a moment: still in the game?
          const key = crypto.randomUUID().slice(0, 13); this.setCall(ws, { id, key, mute: m.mute ? 1 : 0 }); if (now && now.id !== id) this.tellCall(now.id);
          this.send(ws, { t: 'ice', id, key, servers }); this.tellCall(id);
        } else if (now && m.op === 'mute') { this.setCall(ws, { ...now, mute: m.mute ? 1 : 0 }); this.tellCall(now.id); }
        else if (now && m.op === 'leave') { this.setCall(ws, undefined); this.tellCall(now.id); }
        return;
      }
      case 'emote': {
        if (this.limited(sub, 'say', 2, 4)) return;
        const mv = /^move:(.*)$/.exec(String(m.e));                         // a dance or a wave; the special ones have to be yours
        if (mv && (!MOVES.some(q => q.id === mv[1]) || (SHOP.some(i => i.id === mv[1]) && !owns(me)[mv[1]]))) return;
        this.toAll({ t: 'emote', slot, e: line(m.e, 12) }, sub); return;
      }

      case 'char': {
        if (slow('char')) return;
        const cfg = cleanChar(m.cfg);
        if (cfg.preset && this.members().some(x => x.sub !== sub && x.cfg && JSON.parse(x.cfg)?.preset === cfg.preset)) return err('Someone already picked that one. Choose another, or make your own!');
        this.sql.exec('UPDATE members SET cfg = ? WHERE sub = ?', JSON.stringify(cfg), sub);
        this.toAll({ t: 'member', m: this.pub(this.member(sub)) });
        if (me.kind !== 'guest') this.ctx.waitUntil(this.env.USERS.get(this.env.USERS.idFromName(sub)).saveChar(cfg).catch(() => {}));
        return;
      }
      case 'wish': {
        if (slow('wish')) return;
        const text = para(m.text, 600);
        this.sql.exec('UPDATE members SET wish = ? WHERE sub = ?', text, sub);
        this.toAll({ t: 'wish', slot, text }); return;
      }
      case 'chat': {
        if (slow('chat')) return;
        const text = para(m.text, 300); if (!text) return;
        const ts = Date.now();
        const id = this.one('INSERT INTO chat (sub, name, text, ts) VALUES (?, ?, ?, ?) RETURNING id', sub, me.name, text, ts).id;
        this.sql.exec('DELETE FROM chat WHERE id <= ?', id - 200);
        this.toAll({ t: 'chat', msg: { id, slot, name: me.name, text, ts } }); return;
      }
      case 'mail': {
        if (slow('mail')) return;
        if (phase === 'lobby') return err('Santa mail opens after the names are drawn.');
        const text = para(m.text, 500); if (!text) return;
        const draw = this.drawNo(), ts = Date.now();
        if (m.box === 'giftee') {                // I'm the Santa, writing to my giftee
          const p = this.one('SELECT giftee FROM pairs WHERE santa = ?', sub); if (!p) return;
          this.sql.exec('INSERT INTO mail (draw, santa, giftee, by_santa, text, ts) VALUES (?, ?, ?, 1, ?, ?)', draw, sub, p.giftee, text, ts);
          this.toSub(sub, { t: 'mail', box: 'giftee', msg: { mine: true, text, ts } });
          this.toSub(p.giftee, { t: 'mail', box: 'santa', msg: { mine: false, text, ts } });
        } else if (m.box === 'santa') {          // I'm the giftee, writing back to my (unknown) Santa
          const p = this.one('SELECT santa FROM pairs WHERE giftee = ?', sub); if (!p) return;
          this.sql.exec('INSERT INTO mail (draw, santa, giftee, by_santa, text, ts) VALUES (?, ?, ?, 0, ?, ?)', draw, p.santa, sub, text, ts);
          this.toSub(sub, { t: 'mail', box: 'santa', msg: { mine: true, text, ts } });
          this.toSub(p.santa, { t: 'mail', box: 'giftee', msg: { mine: false, text, ts } });
        } else return;
        this.toAll({ t: 'post' });                // everyone sees a letter fly up the chimney (no names, no direction)
        return;
      }
      case 'bought': {                           // I've bought (and wrapped) my gift: a present appears under everyone's tree
        if (slow('bought')) return;
        if (phase === 'lobby') return err('You can mark your gift as bought after the names are drawn.');
        const on = !!m.on, was = this.bought(sub);
        if (on === was) { this.send(ws, { t: 'bought', on }); return; }
        if (on) this.sql.exec('INSERT INTO gifts (sub, draw) VALUES (?, ?) ON CONFLICT(sub) DO UPDATE SET draw = excluded.draw', sub, this.drawNo());
        else this.sql.exec('DELETE FROM gifts WHERE sub = ?', sub);
        this.send(ws, { t: 'bought', on });
        this.toAll({ t: 'gifts', n: this.giftCount(), added: on });
        return;
      }
      case 'drop': {
        if (slow('drop')) return;
        if (this.games()) return err('Hints and tasks are for Secret Santa houses.');
        if (this.one('SELECT COUNT(*) AS n FROM drops WHERE status != \'gone\'').n >= 120) return err('The house is full of notes! Remove some old ones first.');
        const kind = KINDS.includes(m.kind) ? m.kind : 'note', text = para(m.text, 280);
        if (!text) return err('Write something first.');
        if (kind === 'task' && this.tasksOf(sub).set >= MAX_TASKS) return err(`You can set ${MAX_TASKS} tasks, and all ${MAX_TASKS} are used.`);
        let target = 'all';
        if (m.to !== 'all') { const tm = this.one('SELECT sub FROM members WHERE slot = ?', +m.to); if (!tm) return err('That person is not in the house.'); target = tm.sub; }
        const santa = m.santa ? 1 : 0;
        if (santa) {
          const p = this.one('SELECT giftee FROM pairs WHERE santa = ?', sub);
          if (!p || p.giftee !== target) return err('You can only sign as “your Secret Santa” on something for your own giftee.');
        }
        const priv = m.private && target !== 'all' ? 1 : 0;
        this.pushDrop(this.one('INSERT INTO drops (draw, author, target, kind, text, santa, private, L, x, z, status, doer, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?) RETURNING *',
          this.drawNo(), sub, target, kind, text, santa, priv, m.L ? 1 : 0, num(m.x, -19, 13), num(m.z, -8.8, 32), kind === 'task' ? 'open' : '', Date.now()));
        if (kind === 'task') this.toSub(sub, { t: 'tasks', tasks: this.tasksOf(sub) });
        return;
      }
      case 'dropDone': {
        const d = this.one('SELECT * FROM drops WHERE id = ?', +m.id);
        if (!d || d.kind !== 'task' || d.status !== 'open' || !this.dropVisible(d, sub)) return;
        if (d.target !== 'all' && d.target !== sub) return err('This task is for someone else.');
        if (d.author === sub) return err('You can\'t do your own task 🙂');
        this.sql.exec('UPDATE drops SET status = \'done\', doer = ? WHERE id = ?', sub, d.id);
        this.pushDrop(this.one('SELECT * FROM drops WHERE id = ?', d.id));
        return;
      }
      case 'dropOk': {                           // the author confirms a finished task → a star for whoever did it
        const d = this.one('SELECT * FROM drops WHERE id = ?', +m.id);
        if (!d || d.author !== sub || d.status !== 'done') return;
        this.sql.exec('UPDATE drops SET status = \'ok\' WHERE id = ?', d.id);
        this.sql.exec('UPDATE members SET stars = stars + 1 WHERE sub = ?', d.doer);
        this.pushDrop(this.one('SELECT * FROM drops WHERE id = ?', d.id));
        const doer = this.member(d.doer); if (doer) this.toAll({ t: 'member', m: this.pub(doer) });
        return;
      }
      case 'dropNo': {                           // the author says "not done yet"
        const d = this.one('SELECT * FROM drops WHERE id = ?', +m.id);
        if (!d || d.author !== sub || d.status !== 'done') return;
        this.sql.exec('UPDATE drops SET status = \'open\', doer = NULL WHERE id = ?', d.id);
        this.pushDrop(this.one('SELECT * FROM drops WHERE id = ?', d.id));
        return;
      }
      case 'dropDel': {
        const d = this.one('SELECT * FROM drops WHERE id = ?', +m.id);
        if (!d || d.author !== sub) return;          // only the person who wrote it can take it down
        if (d.status === 'ok') this.sql.exec('UPDATE drops SET status = \'gone\' WHERE id = ?', d.id); else this.sql.exec('DELETE FROM drops WHERE id = ?', d.id);
        if (d.kind === 'task') this.toSub(sub, { t: 'tasks', tasks: this.tasksOf(sub) });      // an unfinished task that is taken down can be set again
        this.toAll({ t: 'dropDel', id: d.id }); return;
      }

      // ───────── host only ─────────
      case 'settings': {
        if (!admin) return;
        const s = cleanSettings(m.s, this.settings());
        this.set('settings', JSON.stringify(s));
        await this.schedule();
        this.toAll({ t: 'room', room: this.roomInfo() }); return;
      }
      case 'lastSeen': {
        if (!admin) return; const on = m.on === true;
        this.set('settings', JSON.stringify(cleanSettings({ lastSeen: on }, this.settings())));
        this.toAll({ t: 'lastSeen', on, seen: Object.fromEntries(this.members().map(x => [x.slot, this.seenOf(x)])) }); return;
      }
      case 'draw': {
        if (!admin || phase !== 'lobby') return;
        if (this.games()) return err('This is a games house. Turn it into a Secret Santa house first.');
        const subs = this.members().map(x => x.sub);
        if (subs.length < 3) return err('You need at least 3 people in the house to draw names.');
        const pairs = drawCircle(subs);
        this.sql.exec('DELETE FROM pairs');
        for (const p of pairs) this.sql.exec('INSERT INTO pairs (santa, giftee) VALUES (?, ?)', p.santa, p.giftee);
        this.set('draw', this.drawNo() + 1); this.set('phase', 'drawn');
        await this.schedule();
        const room = this.roomInfo();
        this.toEach(s => ({ t: 'phase', phase: 'drawn', room, giftee: this.gifteeOf(s), drops: this.dropsFor(s), tasks: this.tasksOf(s), mail: this.mailFor(s, this.drawNo()) }));
        return;
      }
      case 'undraw': {                           // "redraw": back to the lobby, everyone gets a new giftee on the next draw
        if (!admin || phase === 'lobby') return;
        this.undraw();
        await this.schedule();
        const room = this.roomInfo();
        this.toEach(s => ({ t: 'phase', phase: 'lobby', room, redraw: true, giftee: null, drops: this.dropsFor(s), mail: { giftee: [], santa: [] } }));
        return;
      }
      case 'reveal': if (!admin || phase !== 'drawn') return; this.reveal(); await this.schedule(); return;
      case 'kind': {                             // Secret Santa house ↔ games house. People, characters, coins, wins and the chat stay
        const s = this.settings(), kind = m.kind === 'games' ? 'games' : 'santa';
        if (!admin || kind === (s.kind || 'santa')) return;
        if (phase === 'drawn') return err('The names are drawn. Do the reveal first, or cancel the draw.');
        if (phase === 'revealed') this.undraw();
        this.set('settings', JSON.stringify({ ...s, kind, title: s.title === TITLE[s.kind || 'santa'] ? TITLE[kind] : s.title })); this.set('music', 'null'); this.set('night', 'null');
        await this.schedule();
        const room = this.roomInfo();
        this.toEach(x => ({ t: 'kind', room, drops: this.dropsFor(x), tasks: this.tasksOf(x), snowman: this.snowman(x) }));
        return;
      }
      case 'night': {                            // Game night: the host starts it with a list of games, goes on to the next one, or ends it
        if (!admin || !this.games()) return;
        if (this.limited(sub, 'night', 1, 4)) return;
        const n = this.night(), on = N.current(n), roundOf = id => this.table(id).round;
        if (m.op === 'start') {
          if (on) return err('A Game night is already going on.');
          const r = N.start(m.games, id => Object.hasOwn(T.GAMES, id), roundOf); if (r.error) return err(r.error);
          this.nightChanged(r.night, 'start');
        } else if (m.op === 'skip' && on && m.id === on) { N.skip(n, roundOf); this.nightChanged(n, n.state === 'done' ? 'end' : 'skip'); }     // (the id: two quick taps don't skip two games)
        else if (m.op === 'stop' && on) { N.stop(n); this.nightChanged(n, 'end'); }
        return;
      }
      case 'pin': {                              // a guest forgot their PIN: the host gets a new one to pass on. Everybody in the house is told.
        if (!admin) return;
        if (this.limited(sub, 'pin', 0.2, 5)) return err('Slow down a little 🙂');
        const t = this.one('SELECT * FROM members WHERE slot = ?', +m.slot), g = t && this.one('SELECT lname FROM guests WHERE sub = ?', t.sub);
        if (!g) return err('Only guests have a PIN. Everybody else signs in with Google.');
        const pin = newPin(), salt = randomId(8);
        this.sql.exec('UPDATE guests SET salt = ?, hash = ?, temp = 1, fails = 0, lock_until = 0 WHERE lname = ?', salt, await hashPin(pin, salt), g.lname);
        this.send(ws, { t: 'pin', slot: t.slot, pin }); this.toAll({ t: 'pinNew', slot: t.slot }, sub); return;
      }
      case 'kick': {
        if (!admin) return;
        if (phase !== 'lobby') return err('Redraw first: people can only be removed before the names are drawn.');
        const t = this.one('SELECT * FROM members WHERE slot = ?', +m.slot);
        if (!t || t.sub === sub) return;
        await this.leaveTables(t.sub);
        this.sql.exec('DELETE FROM game_wins WHERE sub = ?', t.sub); this.sql.exec('DELETE FROM gallery WHERE sub = ?', t.sub);
        this.sql.exec('DELETE FROM members WHERE sub = ?', t.sub); this.slots = null;
        this.sql.exec('DELETE FROM guests WHERE sub = ?', t.sub);
        this.sql.exec('DELETE FROM drops WHERE author = ? OR target = ?', t.sub, t.sub);
        this.sql.exec('DELETE FROM gifts WHERE sub = ?', t.sub);
        this.pos.delete(t.sub);
        const n = this.night(); if (n) { N.forget(n, t.sub); this.set('night', JSON.stringify(n)); this.toAll(this.nightMsg(n, 'gone')); }
        for (const w of this.ctx.getWebSockets(t.sub)) { this.send(w, { t: 'kicked' }); try { w.close(4001, 'removed'); } catch {} }
        this.toAll({ t: 'gone', slot: t.slot });
        if (t.kind !== 'guest') this.ctx.waitUntil(this.env.USERS.get(this.env.USERS.idFromName(t.sub)).removeRoom(this.get('code')).catch(() => {}));
        return;
      }
    }
  }

  async webSocketClose(ws) { await this.closed(ws); }
  async webSocketError(ws) { await this.closed(ws); }
  async closed(ws) {
    const att = ws.deserializeAttachment(); if (!att) return; this.eyes = null;
    try { ws.close(1000, 'bye'); } catch {}
    if (att.call) this.tellCall(att.call.id);
    const m = this.member(att.sub); if (!m) return;
    if (this.ctx.getWebSockets(att.sub).some(w => w !== ws && w.readyState === 1)) return;
    const p = this.pos.get(att.sub); if (p) this.sql.exec('UPDATE members SET pos = ? WHERE sub = ?', JSON.stringify({ ...p, mv: 0 }), att.sub);
    const now = Date.now(); this.sql.exec('UPDATE members SET seen = ? WHERE sub = ?', now, att.sub);          // for welcoming people back after a long time, and for "last seen" if the host has switched that on
    this.toAll({ t: 'offline', slot: m.slot, seen: this.settings().lastSeen ? now : undefined }, att.sub);
    // someone in the middle of a game gets a short while to come back; anyone else gives up their chair
    for (const id of Object.keys(T.GAMES)) {
      const t = this.table(id), playing = t.phase === 'playing' && t.players.includes(att.sub);
      if (!playing && t.seats.includes(att.sub)) await this.step(id, x => T.leave(x, att.sub, this.gameCtx()));
      else if (playing && T.isLive(t)) await this.step(id, x => T.presence(x, this.gameCtx()) || {});
      else if (playing && t.players[t.g.turn] === att.sub) await this.step(id, x => { x.deadline = Math.min(x.deadline, Date.now() + T.AWAY_MS); return {}; });
    }
  }
}
