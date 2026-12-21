// One small Durable Object per signed-in Google user: the houses they host or joined, and their saved character.
import { DurableObject } from 'cloudflare:workers';

export class UserDir extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, role TEXT, added INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)');
  }
  async addRoom(code, role) {
    const old = this.sql.exec('SELECT role FROM rooms WHERE code = ?', code).toArray()[0];
    if (old && old.role === 'host') return;
    this.sql.exec('INSERT INTO rooms (code, role, added) VALUES (?, ?, ?) ON CONFLICT(code) DO UPDATE SET role = excluded.role', code, role, Date.now());
  }
  async removeRoom(code) { this.sql.exec('DELETE FROM rooms WHERE code = ?', code); }
  async rooms() { return this.sql.exec('SELECT code, role, added FROM rooms ORDER BY added DESC LIMIT 30').toArray(); }
  async saveChar(cfg) { this.sql.exec('INSERT INTO kv (k, v) VALUES (\'char\', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', JSON.stringify(cfg)); }
  async getChar() { const r = this.sql.exec('SELECT v FROM kv WHERE k = \'char\'').toArray()[0]; try { return r ? JSON.parse(r.v) : null; } catch { return null; } }
}
