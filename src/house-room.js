// One Durable Object per house. It keeps everything for that house in its own SQLite storage
// (members, characters, wishlists, chat, Santa mail, hints/tasks, the secret pairs) and runs the
// live WebSocket room. The full Santa list never leaves this object until the reveal.
import { DurableObject } from 'cloudflare:workers';
import { drawCircle } from './draw.js';
import { hashPin, randomId, cleanName } from './auth.js';

export const MAX_MEMBERS = 10;
const COSTUMES = ['tiger', 'bunny', 'bear', 'cat', 'bob', 'tropical', 'office', 'reindeer', 'elf'];
const HAIRSTYLES = ['long', 'short'];
const KINDS = ['hint', 'task', 'note'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hex = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
const line = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const para = (s, n) => String(s ?? '').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const num = (v, a, b, d = 0) => (Number.isFinite(+v) ? clamp(+v, a, b) : d);
const isoDate = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(v) ? v : '');

export function cleanChar(c) {
  c = c && typeof c === 'object' ? c : {};
  const o = {
    costume: COSTUMES.includes(c.costume) ? c.costume : 'bear',
    hairStyle: HAIRSTYLES.includes(c.hairStyle) ? c.hairStyle : 'short',
    skin: hex(c.skin, '#f3c6a2'), hair: hex(c.hair, '#2a1b14'), shirt: hex(c.shirt, '#d94141'), pants: hex(c.pants, '#2b2a33'),
    shoes: hex(c.shoes, '#ffffff'), eyes: hex(c.eyes, '#6a4330'),
    lashes: c.lashes !== false, eyeGlow: num(c.eyeGlow, 0, 1, 0.12),
  };
  if (c.tie) o.tie = hex(c.tie, '#141317');
  if (typeof c.preset === 'string' && /^[a-z0-9-]{1,20}$/.test(c.preset)) o.preset = c.preset;
  return o;
}
export function cleanSettings(s, old = {}) {
  s = s && typeof s === 'object' ? s : {};
  return {
    title: line(s.title ?? old.title, 40) || 'Our Secret Santa',
    budget: line(s.budget ?? old.budget, 30),
    exchangeAt: isoDate(s.exchangeAt ?? old.exchangeAt),
    revealAt: isoDate(s.revealAt ?? old.revealAt),
    tz: num(s.tz ?? old.tz, -840, 840, 0),   // the host's timezone offset (minutes, like Date#getTimezoneOffset)
  };
}
// "2026-12-25T18:00" typed in the host's local time → epoch ms
const localToMs = (iso, tz) => { if (!iso) return 0; const t = Date.parse(iso.length === 10 ? iso + 'T00:00:00Z' : iso + ':00Z'); return Number.isFinite(t) ? t + tz * 60000 : 0; };

export class HouseRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    for (const q of [
      'CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)',
      'CREATE TABLE IF NOT EXISTS members (sub TEXT PRIMARY KEY, slot INTEGER, name TEXT, pic TEXT, kind TEXT, cfg TEXT, wish TEXT DEFAULT \'\', stars INTEGER DEFAULT 0, joined INTEGER, pos TEXT)',
      'CREATE TABLE IF NOT EXISTS guests (lname TEXT PRIMARY KEY, sub TEXT, name TEXT, salt TEXT, hash TEXT, fails INTEGER DEFAULT 0, lock_until INTEGER DEFAULT 0)',
      'CREATE TABLE IF NOT EXISTS chat (id INTEGER PRIMARY KEY AUTOINCREMENT, sub TEXT, name TEXT, text TEXT, ts INTEGER)',
      'CREATE TABLE IF NOT EXISTS pairs (santa TEXT PRIMARY KEY, giftee TEXT)',
      'CREATE TABLE IF NOT EXISTS mail (id INTEGER PRIMARY KEY AUTOINCREMENT, draw INTEGER, santa TEXT, giftee TEXT, by_santa INTEGER, text TEXT, ts INTEGER)',
      'CREATE TABLE IF NOT EXISTS drops (id INTEGER PRIMARY KEY AUTOINCREMENT, draw INTEGER, author TEXT, target TEXT, kind TEXT, text TEXT, santa INTEGER, private INTEGER, L INTEGER, x REAL, z REAL, status TEXT, doer TEXT, ts INTEGER)',
    ]) this.sql.exec(q);
    this.pos = new Map();    // sub → last position (memory only, too chatty to store)
    this.rate = new Map();   // `${sub}:${kind}` → [tokens, last]
  }

  // ───────── small storage helpers ─────────
  rows(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  one(q, ...a) { return this.rows(q, ...a)[0] || null; }
  get(k, d = '') { const r = this.one('SELECT v FROM kv WHERE k = ?', k); return r ? r.v : d; }
  set(k, v) { this.sql.exec('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, String(v)); }
  settings() { try { return JSON.parse(this.get('settings', '{}')); } catch { return {}; } }
  phase() { return this.get('phase', 'lobby'); }
  drawNo() { return +this.get('draw', '0'); }
  owner() { return this.get('owner'); }
  member(sub) { return sub ? this.one('SELECT * FROM members WHERE sub = ?', sub) : null; }
  members() { return this.rows('SELECT * FROM members ORDER BY slot'); }
  slotOf(sub) { const m = this.member(sub); return m ? m.slot : null; }
  online(sub) { return this.ctx.getWebSockets(sub).some(w => w.readyState === 1); }

  roomInfo() {
    const s = this.settings();
    return { code: this.get('code'), title: s.title, budget: s.budget, exchangeAt: s.exchangeAt, revealAt: s.revealAt, tz: s.tz || 0,
      phase: this.phase(), draw: this.drawNo(), max: MAX_MEMBERS, host: this.get('ownerName') };
  }
  pub(m) {
    let cfg = null; try { cfg = JSON.parse(m.cfg || 'null'); } catch {}
    let pos = this.pos.get(m.sub) || null; if (!pos && m.pos) try { pos = JSON.parse(m.pos); } catch {}
    return { slot: m.slot, name: m.name, pic: m.pic || '', cfg, wish: m.wish || '', stars: m.stars || 0,
      admin: m.sub === this.owner(), guest: m.kind === 'guest', online: this.online(m.sub), pos };
  }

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
  async isMember(sub) { return !!this.member(sub); }
  // Guest sign-in: a new name claims a seat (lobby only); a known name needs its PIN.
  async guest(name, pin) {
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
        return { error: `“${g.name}” is already in this house and that PIN is not right. If that's not you, pick another name.` };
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
      m = this.member(user.sub); fresh = true;
      if (user.kind !== 'guest') this.ctx.waitUntil(this.env.USERS.get(this.env.USERS.idFromName(user.sub)).addRoom(this.get('code'), user.sub === this.owner() ? 'host' : 'member').catch(() => {}));
    }
    for (const old of this.ctx.getWebSockets(user.sub)) { this.send(old, { t: 'replaced' }); try { old.close(4000, 'replaced'); } catch {} }
    this.ctx.acceptWebSocket(server, [user.sub]);
    server.serializeAttachment({ sub: user.sub });
    this.send(server, this.welcome(user.sub));
    this.toAll({ t: 'member', m: this.pub(m), fresh }, user.sub);
    return new Response(null, { status: 101, webSocket: client });
  }

  welcome(sub) {
    const me = this.member(sub), phase = this.phase(), draw = this.drawNo();
    const chat = this.rows('SELECT id, sub, name, text, ts FROM chat ORDER BY id DESC LIMIT 200').reverse().map(c => this.chatView(c));
    return { t: 'welcome', you: { slot: me.slot, name: me.name, admin: sub === this.owner(), guest: me.kind === 'guest' },
      room: this.roomInfo(), members: this.members().map(x => this.pub(x)), chat,
      giftee: phase !== 'lobby' ? this.gifteeOf(sub) : null, mail: this.mailFor(sub, draw), drops: this.dropsFor(sub),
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
  dropVisible(d, viewer) {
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

  // ───────── reveal + alarm ─────────
  async scheduleReveal() {
    const s = this.settings(), at = localToMs(s.revealAt, s.tz || 0);
    if (this.phase() === 'drawn' && at > Date.now()) await this.ctx.storage.setAlarm(at);
    else await this.ctx.storage.deleteAlarm();
  }
  async alarm() { if (this.phase() === 'drawn') this.reveal(); }
  reveal() {
    this.set('phase', 'revealed');
    this.toAll({ t: 'phase', phase: 'revealed', room: this.roomInfo(), pairs: this.publicPairs() });
  }

  // ───────── WebSocket: messages ─────────
  async webSocketMessage(ws, raw) {
    const att = ws.deserializeAttachment(); if (!att) return;
    const sub = att.sub, me = this.member(sub);
    if (!me) { this.send(ws, { t: 'kicked' }); try { ws.close(4001, 'not a member'); } catch {} return; }
    if (typeof raw !== 'string' || raw.length > 8000) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    const slot = me.slot, admin = sub === this.owner(), phase = this.phase();
    const err = (text) => this.send(ws, { t: 'err', text });
    const slow = (kind) => { if (this.limited(sub, kind, 1.5, 5)) { err('Slow down a little 🙂'); return true; } return false; };

    switch (m.t) {
      case 'pos': {
        if (this.limited(sub, 'pos', 25, 30)) return;
        const p = m.p; if (!p || typeof p !== 'object') return;
        const pos = { x: num(p.x, -9.5, 9.5), y: num(p.y, -1, 9), z: num(p.z, -9.5, 9.5), L: p.L ? 1 : 0, yaw: num(p.yaw, -10, 10), mv: p.mv ? 1 : 0, sit: p.sit ? 1 : 0 };
        this.pos.set(sub, pos); this.toAll({ t: 'pos', slot, p: pos }, sub); return;
      }
      case 'say': if (this.limited(sub, 'say', 2, 4)) return; this.toAll({ t: 'say', slot, text: line(m.text, 120), jump: m.jump ? 1 : 0 }, sub); return;
      case 'visit': if (this.limited(sub, 'visit', 2, 4)) return; this.toAll({ t: 'visit', slot, id: line(m.id, 24) }, sub); return;
      case 'emote': if (this.limited(sub, 'say', 2, 4)) return; this.toAll({ t: 'emote', slot, e: line(m.e, 12) }, sub); return;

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
        }
        return;
      }
      case 'drop': {
        if (slow('drop')) return;
        if (this.one('SELECT COUNT(*) AS n FROM drops').n >= 120) return err('The house is full of notes! Remove some old ones first.');
        const kind = KINDS.includes(m.kind) ? m.kind : 'note', text = para(m.text, 280);
        if (!text) return err('Write something first.');
        let target = 'all';
        if (m.to !== 'all') { const tm = this.one('SELECT sub FROM members WHERE slot = ?', +m.to); if (!tm) return err('That person is not in the house.'); target = tm.sub; }
        const santa = m.santa ? 1 : 0;
        if (santa) {
          const p = this.one('SELECT giftee FROM pairs WHERE santa = ?', sub);
          if (!p || p.giftee !== target) return err('You can only sign as “your Secret Santa” on something for your own giftee.');
        }
        const priv = m.private && target !== 'all' ? 1 : 0;
        this.pushDrop(this.one('INSERT INTO drops (draw, author, target, kind, text, santa, private, L, x, z, status, doer, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?) RETURNING *',
          this.drawNo(), sub, target, kind, text, santa, priv, m.L ? 1 : 0, num(m.x, -8.8, 8.8), num(m.z, -8.8, 8.8), kind === 'task' ? 'open' : '', Date.now()));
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
        this.sql.exec('DELETE FROM drops WHERE id = ?', d.id);
        this.toAll({ t: 'dropDel', id: d.id }); return;
      }

      // ───────── host only ─────────
      case 'settings': {
        if (!admin) return;
        const s = cleanSettings(m.s, this.settings());
        this.set('settings', JSON.stringify(s));
        await this.scheduleReveal();
        this.toAll({ t: 'room', room: this.roomInfo() }); return;
      }
      case 'draw': {
        if (!admin || phase !== 'lobby') return;
        const subs = this.members().map(x => x.sub);
        if (subs.length < 3) return err('You need at least 3 people in the house to draw names.');
        const pairs = drawCircle(subs);
        this.sql.exec('DELETE FROM pairs');
        for (const p of pairs) this.sql.exec('INSERT INTO pairs (santa, giftee) VALUES (?, ?)', p.santa, p.giftee);
        this.set('draw', this.drawNo() + 1); this.set('phase', 'drawn');
        await this.scheduleReveal();
        const room = this.roomInfo();
        this.toEach(s => ({ t: 'phase', phase: 'drawn', room, giftee: this.gifteeOf(s), drops: this.dropsFor(s), mail: this.mailFor(s, this.drawNo()) }));
        return;
      }
      case 'undraw': {                           // "redraw": back to the lobby, everyone gets a new giftee on the next draw
        if (!admin || phase === 'lobby') return;
        this.sql.exec('DELETE FROM pairs'); this.set('phase', 'lobby'); this.set('draw', this.drawNo() + 1);   // old Santa hints + mail belong to the old draw
        await this.ctx.storage.deleteAlarm();
        const room = this.roomInfo();
        this.toEach(s => ({ t: 'phase', phase: 'lobby', room, redraw: true, giftee: null, drops: this.dropsFor(s), mail: { giftee: [], santa: [] } }));
        return;
      }
      case 'reveal': if (!admin || phase !== 'drawn') return; await this.ctx.storage.deleteAlarm(); this.reveal(); return;
      case 'kick': {
        if (!admin) return;
        if (phase !== 'lobby') return err('Redraw first: people can only be removed before the names are drawn.');
        const t = this.one('SELECT * FROM members WHERE slot = ?', +m.slot);
        if (!t || t.sub === sub) return;
        this.sql.exec('DELETE FROM members WHERE sub = ?', t.sub);
        this.sql.exec('DELETE FROM guests WHERE sub = ?', t.sub);
        this.sql.exec('DELETE FROM drops WHERE author = ? OR target = ?', t.sub, t.sub);
        this.pos.delete(t.sub);
        for (const w of this.ctx.getWebSockets(t.sub)) { this.send(w, { t: 'kicked' }); try { w.close(4001, 'removed'); } catch {} }
        this.toAll({ t: 'gone', slot: t.slot });
        if (t.kind !== 'guest') this.ctx.waitUntil(this.env.USERS.get(this.env.USERS.idFromName(t.sub)).removeRoom(this.get('code')).catch(() => {}));
        return;
      }
    }
  }

  async webSocketClose(ws) { this.closed(ws); }
  async webSocketError(ws) { this.closed(ws); }
  closed(ws) {
    const att = ws.deserializeAttachment(); if (!att) return;
    try { ws.close(1000, 'bye'); } catch {}
    const m = this.member(att.sub); if (!m) return;
    if (this.ctx.getWebSockets(att.sub).some(w => w !== ws && w.readyState === 1)) return;
    const p = this.pos.get(att.sub); if (p) this.sql.exec('UPDATE members SET pos = ? WHERE sub = ?', JSON.stringify({ ...p, mv: 0 }), att.sub);
    this.toAll({ t: 'offline', slot: m.slot }, att.sub);
  }
}
