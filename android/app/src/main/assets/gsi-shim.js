// Served by the app in place of https://accounts.google.com/gsi/client (Google refuses that inside apps).
// Same API the pages use (initialize + renderButton), but the button runs Android's native Google sign-in
// and gives the page's callback a real Google ID token, so the server's /auth/google works unchanged.
(() => {
  const g = (window.google = window.google || {});
  g.accounts = g.accounts || {};
  let cfg = {};
  const LOGO = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">'
    + '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>'
    + '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>'
    + '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>'
    + '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  const LABELS = { signin_with: 'Sign in with Google', continue_with: 'Continue with Google', signup_with: 'Sign up with Google', signin: 'Sign in' };

  g.accounts.id = {
    initialize(c) { cfg = c || {}; },
    prompt() {}, cancel() {}, disableAutoSelect() {}, storeCredential() {}, revoke() {},
    renderButton(holder, o = {}) {
      if (!holder) return;
      const dark = o.theme === 'filled_black';
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `${LOGO}<span>${LABELS[o.text] || LABELS.signin_with}</span>`;
      b.style.cssText = `display:inline-flex;align-items:center;justify-content:center;gap:10px;box-sizing:border-box;`
        + `width:${o.width || 280}px;max-width:100%;height:44px;padding:0 18px;border-radius:999px;cursor:pointer;`
        + `font:500 15px/1 Roboto,system-ui,sans-serif;letter-spacing:.01em;`
        + (dark ? 'background:#131314;color:#e3e3e3;border:1px solid #8e918f;' : 'background:#fff;color:#1f1f1f;border:1px solid #747775;');
      const note = document.createElement('div');
      note.style.cssText = 'font:13px/1.4 system-ui,sans-serif;color:#b3261e;margin-top:8px;max-width:280px';
      b.onclick = async () => {
        if (!window.__santaSignIn) { note.textContent = 'Please update the app to sign in with Google.'; return; }
        b.disabled = true; b.style.opacity = '.6'; note.textContent = '';
        const r = await window.__santaSignIn(cfg.client_id || '');
        b.disabled = false; b.style.opacity = '';
        if (r.token) { if (cfg.callback) cfg.callback({ credential: r.token, select_by: 'btn', clientId: cfg.client_id }); }
        else if (r.error) note.textContent = r.error;
      };
      const wrap = document.createElement('div');
      wrap.append(b, note);
      holder.replaceChildren(wrap);
    },
  };
})();
