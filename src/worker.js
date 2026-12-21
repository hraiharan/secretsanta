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
      const session = await readSession(env, req);

      // ───────── pages ─────────
      const hm = /^\/h\/([a-z0-9]{6,12})\/?$/.exec(path);
      if (hm) {
        const page = await env.ASSETS.fetch(new Request(new URL('/house', url), req));
        return new Response(page.body, { status: page.status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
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
        const { code, name, pin } = await body(req);
        if (!validCode(code)) return fail('That invite link is not right.');
        const r = await house(env, code).guest(name, pin);
        if (r.error) return fail(r.error, 403);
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
