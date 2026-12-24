// node test/syntax.test.mjs: can every script be read at all? Some only load later in the browser (public/thaw.js for example), where a broken one is easy to miss.
import { readdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'; import { execFile } from 'node:child_process'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const root = join(import.meta.dirname, '..'), dir = mkdtempSync(join(tmpdir(), 'ss-syntax-')), files = ['public', 'src', 'test'].flatMap(d => readdirSync(join(root, d), { recursive: true }).filter(f => /\.m?js$/.test(f)).map(f => join(d, f))), bad = [];
const check = (f, i) => new Promise(done => { const copy = join(dir, i + '.mjs'); writeFileSync(copy, readFileSync(join(root, f))); execFile(process.execPath, ['--check', copy], (e, out, err) => { if (e) bad.push(`${f}: ${/^\w*Error.*/m.exec(err)?.[0] || e.message}`); done(); }); });
try { for (let i = 0; i < files.length; i += 8) await Promise.all(files.slice(i, i + 8).map((f, k) => check(f, i + k))); } finally { rmSync(dir, { recursive: true }); }
if (bad.length || files.length < 50) { console.error(`syntax: ${bad.length} broken of ${files.length}\n${bad.join('\n')}`); process.exit(1); }
console.log(`syntax: ${files.length} scripts can be read`);
