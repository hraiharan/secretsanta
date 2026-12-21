// Sessions (signed cookie, 20 days), Google ID-token check, guest PIN hashing. WebCrypto only, no packages.
const enc = new TextEncoder(), dec = new TextDecoder();
export const SESSION_TTL = 20 * 86400; // 20 days, in seconds

export const b64u = (buf) => {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const unb64u = (s) => {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  const bin = atob(s), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
};

const keys = new Map();
function hmacKey(secret) {
  if (!secret) throw new Error('SESSION_SECRET is not set');
  if (!keys.has(secret)) keys.set(secret, crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']));
  return keys.get(secret);
}

// session = { sub, name, pic, kind: 'google' | 'dev' | 'guest', room? }
export async function signSession(env, data) {
  const payload = b64u(enc.encode(JSON.stringify({ ...data, exp: Math.floor(Date.now() / 1000) + SESSION_TTL })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(env.SESSION_SECRET), enc.encode(payload));
  return `${payload}.${b64u(sig)}`;
}

export async function readSession(env, req) {
  const m = /(?:^|;\s*)ss=([A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+)/.exec(req.headers.get('cookie') || '');
  if (!m) return null;
  const [payload, sig] = m[1].split('.');
  try {
    if (!await crypto.subtle.verify('HMAC', await hmacKey(env.SESSION_SECRET), unb64u(sig), enc.encode(payload))) return null;
    const s = JSON.parse(dec.decode(unb64u(payload)));
    if (!s || typeof s.sub !== 'string' || typeof s.exp !== 'number' || s.exp < Date.now() / 1000) return null;
    return s;
  } catch { return null; }
}

export const sessionCookie = (token, secure) => `ss=${token}; Path=/; Max-Age=${SESSION_TTL}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
export const clearCookie = (secure) => `ss=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;

// ───────── Google Identity Services ID token (RS256 JWT) ─────────
let jwks = null, jwksUntil = 0;
async function googleKeys(force = false) {
  if (!force && jwks && Date.now() < jwksUntil) return jwks;
  const r = await fetch('https://www.googleapis.com/oauth2/v3/certs');
  if (!r.ok) throw new Error('Could not load Google keys');
  const ma = /max-age=(\d+)/.exec(r.headers.get('cache-control') || '');
  jwks = (await r.json()).keys || []; jwksUntil = Date.now() + (ma ? +ma[1] : 3600) * 1000;
  return jwks;
}

export async function verifyGoogle(token, clientId) {
  if (!clientId) return null;
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  let h, p;
  try { h = JSON.parse(dec.decode(unb64u(parts[0]))); p = JSON.parse(dec.decode(unb64u(parts[1]))); } catch { return null; }
  if (h.alg !== 'RS256') return null;
  let jwk = (await googleKeys()).find(k => k.kid === h.kid);
  if (!jwk) jwk = (await googleKeys(true)).find(k => k.kid === h.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64u(parts[2]), enc.encode(parts[0] + '.' + parts[1]))) return null;
  const now = Date.now() / 1000;
  if (p.aud !== clientId) return null;
  if (p.iss !== 'accounts.google.com' && p.iss !== 'https://accounts.google.com') return null;
  if (typeof p.exp !== 'number' || p.exp < now - 60) return null;
  return {
    sub: 'g:' + p.sub,
    name: cleanName(p.given_name || p.name || 'Santa'),
    pic: typeof p.picture === 'string' && p.picture.startsWith('https://') ? p.picture.slice(0, 300) : '',
    kind: 'google',
  };
}

// ───────── guest PINs ─────────
// A 4-digit PIN can't resist offline guessing anyway; the protection is the attempt limit in the house.
export async function hashPin(pin, salt) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(`${salt}:${pin}`));
  return b64u(d);
}
export const randomId = (n = 16) => b64u(crypto.getRandomValues(new Uint8Array(n)));
export const cleanName = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
