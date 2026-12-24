// Quiz Royale on the phone: the question, four answers, and everybody's score. The phone itself plays the tunes for "guess the song".
import { el, box, people, signed } from './kit.js?v=26';
const KIND = { general: 'General knowledge', films: 'Films & music', songs: 'Guess the song', logos: 'Guess the logo', christmas: 'Christmas' };
const ANSWER = [['●', '#c43a3a'], ['▲', '#23784a'], ['★', '#a86c00'], ['❄', '#2574a6']], CHEER = ['Right!', 'Yes!', 'Spot on!', 'Correct!'];

export default (ctx) => {
  const top = box('q-top'), card = box('q-card'), grid = box('q-answers'), note = box('q-note', 'p', { 'aria-live': 'polite' }), crowd = people(ctx, ctx.count());
  const root = el('div', { class: 'p-root p-quiz' }, top.node, card.node, grid.node, note.node, crowd.node);
  let v = null, at = '', timer = 0, quietTune = null, playing = false, sent = -1;

  function tune(src) {                                       // "E4 E4:2 R:.5": note names with beats
    quietTune?.(); if (!ctx.sound.on()) return; const a = ctx.sound.ctx(), out = a.createGain(); out.gain.value = 0.9; out.connect(a.destination); let t = a.currentTime + 0.08; const t0 = t;
    for (const x of src.split(' ')) {
      const [n, d] = x.split(':'), len = (+d || 1) * 0.4; if (n !== 'R') for (const [mul, type, vol] of [[1, 'triangle', 0.16], [2, 'sine', 0.035]]) { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = ctx.sound.hz(n) * mul; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len * 1.15); o.connect(g).connect(out); o.start(t); o.stop(t + len * 1.2); }
      t += len;
    }
    playing = true; const end = setTimeout(() => { playing = false; draw(); }, (t - t0) * 1000); quietTune = () => { clearTimeout(end); out.disconnect(); playing = false; quietTune = null; };
  }
  function draw() {
    if (!v) return; const ask = v.phase === 'ask', soon = ask && ctx.now() < v.from - 50, song = v.kind === 'songs', mine = v.mine ?? (sent >= 0 ? sent : null), sec = Math.ceil((v.from - ctx.now()) / 1000);
    top([v.i, v.kind, v.last], () => [el('span', {}, el('b', { text: `Question ${v.i + 1}` }), ` of ${v.count}`), v.last ? el('span', { class: 'x2', text: 'counts double' }) : el('span', { text: KIND[v.kind] })]);
    if (soon) card(['soon', sec], () => [el('span', { class: 'q-soon', text: String(sec) }), el('p', { text: 'Get your thumbs ready' })]);
    else if (song) card(['song', v.i, playing, ask, ctx.sound.on()], () => [el('div', { class: 'q-disc' + (playing ? ' go' : '') }), el('p', { text: ctx.sound.on() ? 'Which song is this?' : 'Your sound is off. Turn it on with ♪ to hear the tune.' }), ask && ctx.sound.on() ? ctx.btn(playing ? 'Playing…' : 'Play it again', () => { tune(v.q); draw(); }, 'ghost', { disabled: playing }) : null]);
    else { const emo = /^(Guess the film): (.+)$/.exec(v.q); card(['q', v.i], () => (emo ? [el('p', { text: emo[1] }), el('div', { class: 'emo', text: emo[2] })] : el('h3', { text: v.q }))); }
    grid.node.className = 'q-answers' + (!ask ? ' shown' : mine !== null ? ' sent' : ''); grid.node.style.visibility = soon ? 'hidden' : '';
    grid([v.i, v.phase, mine, v.me], () => v.choices.map((c, i) => el('button', { type: 'button', class: 'q-a' + (mine === i ? ' mine' : '') + (v.right === i ? ' yes' : ''), style: `--a:${ANSWER[i][1]}`, 'data-m': ANSWER[i][0], text: c, disabled: !ask || mine !== null || v.me === undefined, onclick: () => { if (ctx.act({ k: 'a', i }) === false) return; sent = i; ctx.pop(); draw(); } },
      !ask ? el('span', { class: 'who' }, v.ans.map((a, p) => (a === i && !v.out[p] ? ctx.face(p, true) : null))) : null)));
    const got = !ask && v.me !== undefined ? v.gain[v.me] : 0, right = !ask && v.me !== undefined && v.ans[v.me] === v.right, left = v.done.filter((d, i) => !d && !v.out[i]).length;
    note.node.className = 'q-note' + (ask ? '' : right ? ' good' : v.me !== undefined ? ' bad' : '');
    note([v.i, v.phase, mine, left, got], () => (soon ? '' : ask ? (mine === null ? '' : left ? `Waiting for ${left} more` : 'Everybody has answered') : v.me === undefined ? `It was ${v.choices[v.right]}` : right ? `${CHEER[v.i % 4]} ${signed(got)}${v.run[v.me] >= 3 ? `, ${v.run[v.me]} in a row 🔥` : ''}` : v.ans[v.me] === null ? `Too late. It was ${v.choices[v.right]}` : `No, it was ${v.choices[v.right]}`));
    const lead = Math.max(...v.score); crowd.draw((i) => (v.out[i] ? { dim: true, note: 'left' } : { note: v.score[i].toLocaleString(), on: v.score[i] === lead && lead > 0, badge: ask ? (v.done[i] ? '✓' : '') : v.gain[i] ? signed(v.gain[i]) : '' }));
  }
  return { root, quiet: () => v?.kind === 'songs' && v.phase === 'ask', until: () => (v.phase === 'ask' ? [v.until, v.until - v.from] : [v.until, 4500]), wants: () => v?.phase === 'ask' && v.mine === null, stop() { clearInterval(timer); quietTune?.(); },
    update(g, pub, mine) {
      v = mine || g; const key = v.i + v.phase;
      if (key !== at) {
        at = key; clearInterval(timer); if (v.phase === 'show') { quietTune?.(); if (v.me !== undefined) (v.ans[v.me] === v.right ? ctx.chime : ctx.blip)(); }
        else { sent = -1; const start = () => { if (v.kind === 'songs' && ctx.now() < v.until - 6000) tune(v.q); else ctx.blip(); }; if (ctx.now() < v.from) timer = setInterval(() => { draw(); if (ctx.now() >= v.from) { clearInterval(timer); start(); draw(); } }, 200); else start(); }
      } draw();
    } };
};
