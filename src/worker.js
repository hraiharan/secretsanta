// Secret Santa House: the Worker. Serves the pages, signs people in, creates houses and hands
// each live connection to that house's Durable Object.
import { HouseRoom, cleanSettings, MAX_MEMBERS } from './house-room.js';
import { UserDir } from './user-dir.js';
import { signSession, readSession, sessionCookie, clearCookie, verifyGoogle, cleanName } from './auth.js';
export { HouseRoom, UserDir };

const CODE_ABC = 'abcdefghjkmnpqrstuvwxyz23456789';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => CODE_ABC[b % CODE_ABC.length]).join('');
const validCode = (c) => typeof c === 'string' && /^[a-z0-9]{6,12}$/.test(c);
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const fail = (error, status = 400) => json({ error }, status);
const house = (env, code) => env.HOUSE.get(env.HOUSE.idFromName(code));
const userDir = (env, sub) => env.USERS.get(env.USERS.idFromName(sub));
const isHost = (s) => s && (s.kind === 'google' || s.kind === 'dev');
const publicUser = (s) => s && { name: s.name, pic: s.pic || '', kind: s.kind, room: s.room || null };

// ───────── what WhatsApp and others show when somebody shares a link: a picture, the house name and a line about it ─────────
const day = (iso) => { const d = new Date(String(iso).slice(0, 10) + 'T00:00:00Z'); return iso && !Number.isNaN(+d) ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }) : ''; };
function preview(page, url, { title, text, noindex, games }) {
  const tags = { 'og:title': title, 'og:description': text, 'og:url': url.origin + url.pathname, 'og:image': url.origin + (games === 'green' ? '/invite-garden.jpg' : games ? '/invite-games.jpg' : '/invite.jpg') };
  if (games) tags['og:image:alt'] = 'A cosy little house with a games tower next to it, and everyone\'s characters';
  const set = { element(e) { const v = tags[e.getAttribute('property')]; if (v) e.setAttribute('content', v); } };
  const r = new HTMLRewriter().on('meta[property^="og:"]', set).on('title', { element(e) { e.setInnerContent(title); } });
  if (noindex) r.on('head', { element(e) { e.append('<meta name="robots" content="noindex">', { html: true }); } });     // a house is private: search engines leave it alone
  if (games) r.on('#gate .kicker', { element(e) { e.setInnerContent('a games house'); } });
  return r.transform(new Response(page.body, { status: page.status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } }));
}
async function inviteText(env, code) {
  const c = await house(env, code).card().catch(() => null); if (!c) return { title: 'Secret Santa House', text: 'Build a little snowy house for your Secret Santa.', noindex: true };
  if (c.kind === 'games') return { title: `${c.title} 🎲`, text: `${c.host} invites you to play. 26 games, one little house. Tap to come in and pick your character.`, noindex: true, games: c.look };
  const facts = [c.budget && `Gift budget ${c.budget}`, c.exchangeAt && `gifts on ${day(c.exchangeAt)}`].filter(Boolean).join(', ');
  const line = c.phase === 'lobby' ? `${c.host} invites you to a Secret Santa.` : c.phase === 'drawn' ? 'The names are drawn. Come in and leave a hint!' : 'The big secret is out. Merry Christmas!';
  return { title: `${c.title} 🎄`, text: `${line}${facts ? ` ${facts[0].toUpperCase()}${facts.slice(1)}.` : ''}${c.phase === 'lobby' ? ' Tap to come in and pick your character.' : ''}`, noindex: true };
}

// ───────── the "How it works" film. iPhones only play a video that can be sent in pieces, which the file server can't do, so it is cut up here ─────────
const FILM = '/how-it-works.mp4'; let film = null;
async function sendFilm(req, env) {
  if (!film) { const r = await env.ASSETS.fetch(new Request(new URL(FILM, req.url))); if (!r.ok) return r; film = { data: await r.arrayBuffer(), tag: r.headers.get('etag') || '' }; }
  const size = film.data.byteLength, headers = { 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=86400', ...(film.tag ? { etag: film.tag } : {}) };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || ''), none = req.method === 'HEAD';
  if (!m || (!m[1] && !m[2])) return new Response(none ? null : film.data, { headers: { ...headers, 'content-length': String(size) } });
  const from = m[1] ? +m[1] : Math.max(0, size - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  if (from > to || from >= size) return new Response(null, { status: 416, headers: { ...headers, 'content-range': `bytes */${size}` } });
  return new Response(none ? null : new Uint8Array(film.data, from, to - from + 1), { status: 206, headers: { ...headers, 'content-range': `bytes ${from}-${to}/${size}`, 'content-length': String(to - from + 1) } });
}

async function body(req) { try { return await req.json(); } catch { return {}; } }

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname, secure = url.protocol === 'https:';
    // Requests that change something must come from this site.
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const origin = req.headers.get('origin');
      if (origin && origin !== url.origin) return fail('Bad origin', 403);
    }
    try {
      if (path === FILM && (req.method === 'GET' || req.method === 'HEAD')) return await sendFilm(req, env);
      if (path === '/') return preview(await env.ASSETS.fetch(req), url, { title: 'Secret Santa House', text: 'Build a little snowy house for your group. Friends join with one link, leave sneaky hints and watch the big reveal together.' });
      const session = await readSession(env, req);

      // ───────── pages ─────────
      const hm = /^\/h\/([a-z0-9]{6,12})\/?$/.exec(path);
      if (hm) {
        const [page, words] = await Promise.all([env.ASSETS.fetch(new Request(new URL('/house', url), { headers: { accept: 'text/html' } })), inviteText(env, hm[1])]);
        return preview(page, url, words);
      }

      // ───────── sign in / out ─────────
      if (path === '/api/me' && req.method === 'GET') {
        let char = null;
        if (isHost(session)) char = await userDir(env, session.sub).getChar().catch(() => null);
        return json({ user: publicUser(session), char, googleClientId: env.GOOGLE_CLIENT_ID || '', devLogin: env.DEV_LOGIN === '1' });
      }
      if (path === '/auth/google' && req.method === 'POST') {
        const { credential } = await body(req);
        const user = await verifyGoogle(credential, env.GOOGLE_CLIENT_ID);
        if (!user) return fail('Google sign-in did not work. Please try again.', 401);
        return json({ user: publicUser(user) }, 200, { 'set-cookie': sessionCookie(await signSession(env, user), secure) });
      }
      if (path === '/auth/dev' && req.method === 'POST') {          // local testing only (DEV_LOGIN=1 in .dev.vars)
        if (env.DEV_LOGIN !== '1') return fail('Not found', 404);
        const name = cleanName((await body(req)).name);
        if (!name) return fail('Type a name.');
        const user = { sub: 'dev:' + name.toLowerCase(), name, pic: '', kind: 'dev' };
        return json({ user: publicUser(user) }, 200, { 'set-cookie': sessionCookie(await signSession(env, user), secure) });
      }
      if (path === '/auth/guest' && req.method === 'POST') {
        const { code, name, pin, own } = await body(req);
        if (!validCode(code)) return fail('That invite link is not right.');
        const r = await house(env, code).guest(name, pin, own);
        if (r.error) return fail(r.error, 403);
        if (r.choose) return json({ choose: true, name: r.name });          // the PIN came from the host: now pick your own
        const user = { sub: r.sub, name: r.name, pic: '', kind: 'guest', room: code };
        return json({ user: publicUser(user) }, 200, { 'set-cookie': sessionCookie(await signSession(env, user), secure) });
      }
      if (path === '/auth/logout' && req.method === 'POST') return json({ ok: true }, 200, { 'set-cookie': clearCookie(secure) });

      // ───────── houses ─────────
      if (path === '/api/rooms' && req.method === 'GET') {
        if (!isHost(session)) return json({ rooms: [] });
        const list = await userDir(env, session.sub).rooms();
        const rooms = (await Promise.all(list.map(async r => {
          const card = await house(env, r.code).card().catch(() => null);
          return card && { ...card, role: r.role };
        }))).filter(Boolean);
        return json({ rooms });
      }
      if (path === '/api/rooms' && req.method === 'POST') {
        if (!isHost(session)) return fail('Sign in with Google to build a house.', 401);
        const settings = cleanSettings(await body(req));
        let code;
        for (let i = 0; i < 5; i++) {
          code = newCode();
          const r = await house(env, code).init({ code, owner: { sub: session.sub, name: session.name }, settings });
          if (r.ok) break; code = null;
        }
        if (!code) return fail('Could not make a house, please try again.', 500);
        await userDir(env, session.sub).addRoom(code, 'host');
        return json({ code });
      }
      const rm = /^\/api\/rooms\/([a-z0-9]{6,12})$/.exec(path);
      if (rm && req.method === 'GET') {
        const card = await house(env, rm[1]).card();
        if (!card) return fail('That house does not exist.', 404);
        let canEnter = false;
        if (session) {
          if (isHost(session)) canEnter = true;
          else if (session.room === rm[1]) canEnter = await house(env, rm[1]).isMember(session.sub) || card.phase === 'lobby';
        }
        return json({ room: card, user: publicUser(session), canEnter, googleClientId: env.GOOGLE_CLIENT_ID || '', devLogin: env.DEV_LOGIN === '1', max: MAX_MEMBERS });
      }

      if (rm && req.method === 'DELETE') {                                    // only its host can; the house checks that itself
        if (!isHost(session)) return fail('Please sign in again.', 401);
        const r = await house(env, rm[1]).destroy(session.sub);
        return r.error ? fail(r.error, r.status) : json({ ok: true });
      }

      // ───────── live connection ─────────
      const wm = /^\/ws\/([a-z0-9]{6,12})$/.exec(path);
      if (wm) {
        if (req.headers.get('upgrade') !== 'websocket') return fail('Expected a WebSocket', 426);
        const origin = req.headers.get('origin');
        if (origin && origin !== url.origin) return fail('Bad origin', 403);
        if (!session) return fail('Please sign in', 401);
        if (session.kind === 'guest' && session.room !== wm[1]) return fail('Please sign in for this house', 401);
        const headers = new Headers(req.headers);
        headers.set('x-user', JSON.stringify({ sub: session.sub, name: session.name, pic: session.pic || '', kind: session.kind }));
        return house(env, wm[1]).fetch(new Request(req, { headers }));
      }
      return fail('Not found', 404);
    } catch (e) {
      console.error(e);
      return fail(String(e && e.message || e), 500);
    }
  },
};
