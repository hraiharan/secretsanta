// What the tests that talk to a running server share: signing in, and somebody who is connected to a house.
export const BASE = process.argv[2] || 'http://127.0.0.1:8787';
export const WSB = BASE.replace(/^http/, 'ws');
export const sleep = (ms) => new Promise(r => setTimeout(r, ms));

export async function post(path, data, cookie = '') {
  const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', cookie, origin: BASE }, body: JSON.stringify(data) });
  const j = await r.json().catch(() => ({}));
  const sc = r.headers.get('set-cookie') || ''; const m = /ss=([^;]*)/.exec(sc);
  return { status: r.status, json: j, cookie: m ? `ss=${m[1]}` : cookie };
}
export class Client {
  constructor(name, cookie) { this.name = name; this.cookie = cookie; this.msgs = []; this.waiters = []; }
  open(code) {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(`${WSB}/ws/${code}`, { headers: { cookie: this.cookie, origin: BASE } });
      this.ws.onmessage = (e) => { const m = JSON.parse(e.data); this.msgs.push(m); this.waiters = this.waiters.filter(w => !(w.f(m) && (w.r(m), true))); };
      this.ws.onerror = () => rej(new Error('ws error for ' + this.name));
      this.ws.onclose = (e) => { this.closed = e.code; };
      this.next(m => m.t === 'welcome' || m.t === 'locked' || m.t === 'full' || m.t === 'nohouse' || m.t === 'signin', 4000).then(res, rej);
    });
  }
  send(m) { this.ws.send(JSON.stringify(m)); }
  next(f, ms = 3000) {
    const hit = this.msgs.find(f); if (hit) { this.msgs.splice(this.msgs.indexOf(hit), 1); return Promise.resolve(hit); }
    return new Promise((res, rej) => { const w = { f, r: (m) => { this.msgs.splice(this.msgs.indexOf(m), 1); res(m); } }; this.waiters.push(w); setTimeout(() => rej(new Error(`${this.name}: timed out${this.closed ? ` (closed: ${this.closed})` : ""} waiting for ${String(f).slice(0, 120)}, last: ${JSON.stringify(this.msgs.slice(-2)).slice(0, 500)}`)), ms); });
  }
  async none(f, ms = 600) { await sleep(ms); return !this.msgs.some(f); }
  clear() { this.msgs = []; }
  close() { try { this.ws.close(); } catch {} }
}
