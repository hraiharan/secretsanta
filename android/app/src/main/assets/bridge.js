// Runs before the page's own scripts, only on the Secret Santa House origin (MainActivity restricts it).
// SantaApp is the native message port: share, copy and Google sign-in go through it.
(() => {
  if (!window.SantaApp || window.__santaBridge) return;
  window.__santaBridge = true;
  const send = (o) => SantaApp.postMessage(JSON.stringify(o));
  const def = (obj, key, value) => { try { Object.defineProperty(obj, key, { value, configurable: true, writable: true }); } catch (e) {} };

  def(navigator, 'share', (d = {}) => {
    const url = d.url || '';
    let text = d.text || d.title || '';
    if (url && !text.includes(url)) text = text ? `${text} ${url}` : url;
    send({ t: 'share', text, title: d.title || '' });
    return Promise.resolve();
  });
  def(navigator, 'canShare', () => true);
  def(navigator, 'clipboard', {
    writeText: (s) => { send({ t: 'copy', text: String(s) }); return Promise.resolve(); },
    readText: () => Promise.reject(new Error('Not available in the app')),
  });

  // Native Google sign-in: resolves to { token } or { error } ('' when the person closed the sheet).
  let next = 1;
  const waiting = new Map();
  SantaApp.onmessage = (e) => {
    let m; try { m = JSON.parse(e.data); } catch (err) { return; }
    if (m.t === 'signin' && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
  };
  window.__santaSignIn = (clientId) => new Promise((resolve) => {
    const id = next++;
    waiting.set(id, resolve);
    send({ t: 'signin', id, clientId });
  });
})();
