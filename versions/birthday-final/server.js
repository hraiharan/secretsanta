// Birthday house — tiny game server. No npm packages needed (Node 18+).
//   node server.js [port]
// Serves the site and a WebSocket at /ws so two people can each control one character
// from their own phone or laptop. Players in the same "room" share the house: positions,
// discoveries, the finale and the candles.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const PORT = Number(process.argv[2] || process.env.PORT || 8770);
const ROOT = __dirname;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2',
};
const SKIP = new Set(['server.js', 'start.sh', 'start.bat']);
// Optional join key (set by `./start.sh online`): when the game is reachable from the internet,
// only people whose invite link carries this key can take a player spot.
const KEY = String(process.env.BH_KEY || '');
const keyOk = (k) => { if (!KEY) return true; const a = Buffer.from(String(k || '')), b = Buffer.from(KEY); return a.length === b.length && crypto.timingSafeEqual(a, b); };

// ───────── static files ─────────
const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (p === '/api/ping') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify({ multiplayer: true, keyRequired: !!KEY })); return; }
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, path.normalize(p));
  const rel = path.relative(ROOT, file);
  if (rel.startsWith('..') || path.isAbsolute(rel) || rel.split(path.sep).some(s => s.startsWith('.')) || SKIP.has(rel)) { res.writeHead(404).end('Not found'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  });
});

// ───────── rooms ─────────
// room: { found: [ids], blown: bool, slots: [conn|null, conn|null], users: [name, name], last: [pos, pos] }
const rooms = new Map();
const cleanRoom = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24) || 'birthday';
const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20) || 'Guest';
function getRoom(id) {
  if (!rooms.has(id)) rooms.set(id, { found: [], blown: false, slots: [null, null], users: [null, null], last: [null, null], empty: 0 });
  return rooms.get(id);
}
function send(conn, msg) { if (conn && conn.open) wsSend(conn.socket, JSON.stringify(msg)); }
function toOthers(room, slot, msg) { room.slots.forEach((c, i) => { if (c && i !== slot) send(c, msg); }); }

function onMessage(conn, text) {
  let m; try { m = JSON.parse(text); } catch { return; }
  if (!m || typeof m.t !== 'string') return;
  if (m.t === 'join') {
    if (!keyOk(m.key)) { send(conn, { t: 'badkey' }); setTimeout(() => conn.socket.end(), 50); return; }
    const id = cleanRoom(m.room), room = getRoom(id), user = cleanName(m.user);
    let want = m.want === 1 ? 1 : 0;
    if (room.slots[want]) want = 1 - want;
    if (room.slots[want]) { send(conn, { t: 'full' }); conn.socket.end(); return; }
    conn.room = room; conn.roomId = id; conn.slot = want; conn.user = user;
    room.slots[want] = conn; room.users[want] = user; room.empty = 0;
    const other = 1 - want;
    send(conn, { t: 'welcome', slot: want, room: id, found: room.found, blown: room.blown,
      other: room.slots[other] ? { slot: other, user: room.users[other], pos: room.last[other] } : null });
    toOthers(room, want, { t: 'joined', slot: want, user, pos: room.last[want] });
    console.log(`  ${user} joined room "${id}" as player ${want + 1}`);
    return;
  }
  const room = conn.room; if (!room) return;
  const slot = conn.slot;
  switch (m.t) {
    case 'pos': {
      const p = m.p; if (!p || typeof p !== 'object') return;
      const pos = { x: +p.x || 0, y: +p.y || 0, z: +p.z || 0, L: p.L ? 1 : 0, yaw: +p.yaw || 0, mv: p.mv ? 1 : 0, sit: p.sit ? 1 : 0 };
      room.last[slot] = pos; toOthers(room, slot, { t: 'pos', slot, p: pos }); break;
    }
    case 'visit': {
      const id = String(m.id || '').slice(0, 24); if (!id) return;
      if (!room.found.includes(id)) room.found.push(id);
      toOthers(room, slot, { t: 'visit', slot, id }); break;
    }
    case 'blow': room.blown = true; toOthers(room, slot, { t: 'blow', slot }); break;
    case 'say': toOthers(room, slot, { t: 'say', slot, text: String(m.text || '').slice(0, 120), jump: m.jump ? 1 : 0 }); break;
    case 'reset': room.found = []; room.blown = false; toOthers(room, slot, { t: 'reset' }); break;
  }
}
function onClose(conn) {
  const room = conn.room; if (!room || room.slots[conn.slot] !== conn) return;
  room.slots[conn.slot] = null;
  toOthers(room, conn.slot, { t: 'left', slot: conn.slot });
  console.log(`  ${conn.user} left room "${conn.roomId}"`);
}
// forget rooms nobody has used for 6 hours
setInterval(() => { for (const [id, r] of rooms) if (!r.slots[0] && !r.slots[1] && ++r.empty > 36) rooms.delete(id); }, 600000);

// ───────── minimal WebSocket (RFC 6455, text frames only) ─────────
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
function wsSend(socket, str) {
  const data = Buffer.from(str); let hdr;
  if (data.length < 126) hdr = Buffer.from([0x81, data.length]);
  else if (data.length < 65536) { hdr = Buffer.alloc(4); hdr[0] = 0x81; hdr[1] = 126; hdr.writeUInt16BE(data.length, 2); }
  else { hdr = Buffer.alloc(10); hdr[0] = 0x81; hdr[1] = 127; hdr.writeBigUInt64BE(BigInt(data.length), 2); }
  try { socket.write(Buffer.concat([hdr, data])); } catch {}
}
server.on('upgrade', (req, socket) => {
  const url = new URL(req.url, 'http://x'), key = req.headers['sec-websocket-key'];
  if (url.pathname !== '/ws' || !key) { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  socket.setNoDelay(true);
  const conn = { socket, open: true, alive: true };
  let buf = Buffer.alloc(0);
  socket.on('data', (d) => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      if (buf.length < 2) break;
      const op = buf[0] & 0x0f, masked = buf[1] & 0x80;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) break; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) break; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 65536) { socket.destroy(); return; }
      const ml = masked ? 4 : 0; if (buf.length < off + ml + len) break;
      const payload = Buffer.from(buf.subarray(off + ml, off + ml + len));
      if (masked) { const mask = buf.subarray(off, off + 4); for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3]; }
      buf = buf.subarray(off + ml + len);
      if (op === 0x8) { socket.end(Buffer.from([0x88, 0])); return; }
      if (op === 0x9) { try { socket.write(Buffer.concat([Buffer.from([0x8a, payload.length]), payload])); } catch {} continue; }
      if (op === 0xA) { conn.alive = true; continue; }
      if (op === 0x1) onMessage(conn, payload.toString('utf8'));
    }
  });
  const done = () => { if (!conn.open) return; conn.open = false; onClose(conn); };
  socket.on('close', done); socket.on('error', done); socket.on('end', done);
  conn.ping = setInterval(() => {
    if (!conn.open) return clearInterval(conn.ping);
    if (!conn.alive) { socket.destroy(); return; }
    conn.alive = false; try { socket.write(Buffer.from([0x89, 0])); } catch {}
  }, 20000);
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter(a => a && a.family === 'IPv4' && !a.internal).map(a => a.address);
  console.log(`\n  Birthday house is running${KEY ? ' (join key required)' : ''}`);
  console.log(`  On this laptop:   http://localhost:${PORT}`);
  ips.forEach(ip => console.log(`  Same Wi-Fi:       http://${ip}:${PORT}   ← send this to the other player`));
  console.log(`\n  Both players: open the link, tap "Play together", use the same room code.\n  Ctrl+C to stop.\n`);
});
