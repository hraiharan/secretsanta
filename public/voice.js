// Talking out loud: a voice call for the people in one game, the same people as in banter.js. The sound goes straight from phone to phone (WebRTC).
// The house only keeps the list of who is in the call and passes on the notes with which two phones find each other (src/house-room.js).
// Nobody is ever put into a call: the microphone is only switched on by the Join button, and it is off again when you leave the call or the game.
import { el } from './ui.js?v=26';
import { part } from './play/kit.js?v=26';

const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.700" y="2.500" width="6.600" height="12" rx="3.300" fill="currentColor"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3.500M8.500 21.500h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="vc-slash" d="M4 3.500 20 20.500" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/></svg>';
const mic = () => { const i = el('span', { class: 'vc-mic' }); i.innerHTML = ICON; return i; };
const IN_APP = /SecretSantaHouseApp/.test(navigator.userAgent);
// Tells the other phone to send small packets, and next to nothing while its owner is silent
const tuned = (d) => ({ type: d.type, sdp: d.sdp.replace(/useinbandfec=1(?!;usedtx)/g, 'useinbandfec=1;usedtx=1;maxaveragebitrate=32000') });

// app: { send, face(slot, small), name(slot), my(), pub(id), toast(text, onClick, ms), blip(), ctx() → AudioContext, panelOpen(), staged(), opens() }
export function createVoice(app) {
  const wide = matchMedia('(min-width: 900px) and (min-height: 501px)');
  let game = null, call = null, busy = false, card = false, slim = false, hideTimer = 0;       // slim = only one line, so that it does not lie on the game of somebody with a phone
  const lists = {}, lit = new Map();                         // lists: game → who is in its call, [[slot, key, muted], …]. lit: slot → until when their face shines
  const list = () => lists[game] || [], mine = () => app.my();
  // somebody who was voted out only listens until the round is over: their microphone is off, and nobody else plays it either
  const hushed = (slot) => { const p = game && app.pub(game); return !!p && p.phase === 'playing' && !!p.g?.dead?.[p.players.indexOf(slot)]; };

  // ───────── the buttons and the card ─────────
  const buttons = ['panel', 'stage', 'float'].map(where => { const b = el('button', { type: 'button', class: `vc-open vc-${where}`, 'data-f': where === 'panel' ? 'voice' : null, onclick: () => { b.blur(); tap(); } }, mic(), el('b', { class: 'vc-label' }), el('i', { class: 'badge' })); return b; }), [inPanel, inStage, floating] = buttons;
  const sheet = part(el('aside', { id: 'voice', class: 'hidden', tabindex: '-1', 'aria-label': 'Voice call' })), sounds = el('div', { hidden: true }); floating.hidden = true; document.body.append(floating, sheet.node, sounds);
  sheet.node.addEventListener('pointerdown', () => clearTimeout(hideTimer));
  const state = () => (busy ? 'busy' : !call ? (list().length ? 'ring' : 'idle') : call.mute || hushed(mine()) ? 'muted' : 'live');
  function draw() {
    const s = state(), n = list().length, text = { busy: 'Joining…', ring: 'Join call', idle: 'Voice call', muted: 'Muted', live: 'Mic is on' }[s], say = { busy: 'Joining the call', ring: `Join the voice call, ${n} in it`, idle: 'Start a voice call with the people in this game', muted: 'You are muted. Switch the microphone on', live: 'Your microphone is on. Mute it' }[s];
    for (const b of buttons) { if (b.dataset.s === s && b.lastChild.textContent === String(n)) continue; b.dataset.s = s; b.children[1].textContent = text; b.title = say + (call ? ' (M)' : ''); b.setAttribute('aria-label', say); b.lastChild.textContent = n; b.lastChild.hidden = !n; }
    const bar = document.querySelector('#stage .st-top'); if (bar && inStage.parentNode !== bar) bar.insertBefore(inStage, bar.querySelector('.bt-open') || bar.lastChild);
    inStage.hidden = !game; floating.hidden = !call || app.panelOpen() || app.staged(); if (card) paint();
  }
  function paint() {
    const p = app.pub(game), people = p.players.filter((x, i) => p.seats.includes(x) && !p.g?.out?.[i]).length, s = state(), on = list().map(([slot, key, mute]) => { const P = call?.peers.get(key), me = slot === mine(); return { slot, me, note: !call ? '' : mute || hushed(slot) ? 'muted' : me || P?.pc.connectionState === 'connected' ? '' : P?.lost ? 'no connection' : 'connecting…' }; });
    sheet.node.classList.toggle('slim', slim);
    if (slim && call) { sheet(['slim', s], () => [el('b', { text: s === 'muted' ? 'Muted. Nobody hears you' : 'They can hear you' }), el('button', { type: 'button', class: 'ghost', text: 'More', onclick: () => show() })]); return; }
    sheet([game, s, on, people, on.map(o => app.name(o.slot))], () => [
      el('h3', { text: call ? (s === 'muted' ? 'Nobody hears you' : 'They can hear you') : on.length ? 'Join the voice call?' : 'Start a voice call?' }),
      on.length ? el('div', { class: 'vc-people' }, on.map(o => el('span', {}, app.face(o.slot), el('b', { text: o.me ? 'You' : app.name(o.slot) }), o.note ? el('small', { text: o.note }) : null))) : null,
      call ? (on.length < 2 ? el('p', { text: 'You are the first one here. The others see that you are waiting.' }) : hushed(mine()) ? el('p', { text: 'You were voted out, so you can only listen until the round is over.' }) : null)
        : [el('p', { text: `Only the ${people} of you in this game can hear each other. ${IN_APP ? 'The app' : 'Your browser'} asks for the microphone first.` }), el('p', { class: 'small', text: 'In the same room? Use earphones, or let only one phone join.' })],
      el('div', { class: 'row' }, call ? [el('button', { type: 'button', class: 'ghost', text: 'Leave the call', onclick: () => { stop(); shut(); } }), hushed(mine()) ? null : el('button', { type: 'button', class: call.mute ? 'green' : 'primary', text: call.mute ? 'Unmute' : 'Mute', onclick: () => mute(!call.mute) })]
        : [el('button', { type: 'button', class: 'ghost', text: 'Not now', onclick: () => shut() }), el('button', { type: 'button', class: 'green', text: s === 'busy' ? 'Joining…' : on.length ? 'Join' : 'Start', disabled: s === 'busy', onclick: join })])]);
  }
  function show(ms = 0) { if (!game) return; slim = ms > 0 && !wide.matches; clearTimeout(hideTimer); if (ms) hideTimer = setTimeout(shut, ms); if (card) { paint(); return; } card = true; app.opens(); paint(); sheet.node.classList.remove('hidden'); if (!ms) sheet.node.focus({ preventScroll: true }); }
  function shut() { clearTimeout(hideTimer); if (!card) return; card = false; if (sheet.node.contains(document.activeElement)) document.activeElement.blur(); sheet.node.classList.add('hidden'); }
  function tap() { if (busy) return; if (!call) { if (card) shut(); else show(); return; } if (!hushed(mine())) mute(!call.mute); show(3000); }       // in a call one tap is enough to mute

  // ───────── joining and leaving ─────────
  async function join() {
    if (call || busy || !game) return; const at = game;
    if (!window.RTCPeerConnection || !navigator.mediaDevices?.getUserMedia) { app.toast(isSecureContext ? 'This browser cannot do voice calls. Try Chrome or Safari.' : 'Voice only works on the real website (https).', null, 6000); return; }
    busy = true; draw(); let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); }
    catch (e) {
      busy = false; draw(); console.warn('microphone:', e.name);
      app.toast(e.name === 'NotFoundError' ? 'No microphone was found.' : e.name === 'NotReadableError' ? 'Another app is using the microphone. Close it and try again.' : IN_APP ? 'The app may not use the microphone. Allow it in the phone\'s settings, or get the newest app from the website.' : 'The microphone is blocked. Allow it for this page in your browser, then try again.', null, 7000); return;
    }
    const track = stream.getAudioTracks()[0]; if (game !== at || !track) { stream.getTracks().forEach(t => t.stop()); busy = false; draw(); return; }      // the game ended while the question was on the screen
    call = { key: '', servers: [], stream, track, mute: false, peers: new Map(), ear: null, tick: 0, wait: 0, buf: new Float32Array(512) }; apply();
    track.onended = () => { if (call?.track !== track) return; stop(); app.toast('Your microphone was switched off, so you left the call.', null, 6000); };
    try { const a = app.ctx(); a.resume?.(); call.ear = a.createAnalyser(); call.ear.fftSize = 512; call.src = a.createMediaStreamSource(stream); call.src.connect(call.ear); } catch (e) { console.warn('level:', e); }   // only to see that I am talking
    call.tick = setInterval(shine, 150); enter();
  }
  // tell the house. Also after the line to it was gone for a moment: then all connections are made anew
  function enter() {
    for (const P of [...call.peers.values()]) drop(P); call.key = ''; busy = true; draw(); clearTimeout(call.wait);
    if (app.send({ t: 'voice', op: 'join', id: game, mute: call.mute }) === false) { stop(false); return; }
    call.wait = setTimeout(() => { if (call && !call.key) { stop(); app.toast('The call did not start. Try again.'); } }, 9000);
  }
  function stop(tell = true) {
    if (!call) return; const c = call; for (const P of [...c.peers.values()]) drop(P); call = null; busy = false; clearInterval(c.tick); clearTimeout(c.wait);
    c.track.onended = null; c.stream.getTracks().forEach(t => t.stop()); try { c.src?.disconnect(); } catch {}
    for (const slot of lit.keys()) glow(slot, false); lit.clear(); if (tell) app.send({ t: 'voice', op: 'leave' }); draw();
  }
  function mute(on) { if (!call || call.mute === on) return; call.mute = on; apply(); app.send({ t: 'voice', op: 'mute', mute: on }); draw(); }
  function apply() { if (!call) return; call.track.enabled = !call.mute && !hushed(mine()); if (!call.track.enabled && lit.delete(mine())) glow(mine(), false); for (const P of call.peers.values()) P.audio.muted = hushed(P.slot); }

  // ───────── one connection for every other person in the call ─────────
  function connect(slot, key) {
    const pc = new RTCPeerConnection({ iceServers: call.servers }), P = { slot, key, pc, first: call.key < key, audio: el('audio', { autoplay: true, playsinline: true }), early: [], out: [], timer: 0, tries: 0, lost: false, rx: null, stamp: 0, work: Promise.resolve() };
    call.peers.set(key, P); sounds.append(P.audio); P.audio.muted = hushed(slot); pc.addTrack(call.track, call.stream);
    pc.ontrack = (e) => { P.rx = e.receiver; P.audio.srcObject = new MediaStream([e.track]); hearIt(P); };
    pc.onicecandidate = (e) => { if (!e.candidate) return; P.out.push(e.candidate.toJSON()); P.timer ||= setTimeout(() => { P.timer = 0; note(P, { c: P.out.splice(0) }); }, 120); };      // a few at a time
    // Only one of the two makes the offers (the one with the smaller key), so they never talk at the same time
    pc.onnegotiationneeded = () => { if (P.first) step(P, async () => { await pc.setLocalDescription(); note(P, { sdp: tuned(pc.localDescription) }); }); };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState; if (s === 'connected') { P.tries = 0; P.lost = false; }
      if (s === 'failed' && ++P.tries <= 3) { if (P.first) pc.restartIce(); }
      else if (s === 'failed' && !P.lost) { P.lost = true; app.toast(`No voice connection to ${app.name(slot)}. Another Wi-Fi or mobile network may help.`, null, 7000); }
      draw();
    };
  }
  const gone = (P) => call?.peers.get(P.key) !== P;
  function step(P, f) { P.work = P.work.then(() => (gone(P) ? null : f())).catch(e => { if (!gone(P)) console.warn('voice:', e); }); }                   // one after the other
  function note(P, d) { if (!gone(P)) app.send({ t: 'sig', from: call.key, to: P.key, d }); }
  function hearIt(P) { P.audio.play?.().catch(() => addEventListener('pointerdown', () => { if (!gone(P)) P.audio.play().catch(() => {}); }, { once: true, capture: true })); }     // some browsers want one more tap first
  function drop(P) { call?.peers.delete(P.key); clearTimeout(P.timer); P.pc.onconnectionstatechange = P.pc.onicecandidate = P.pc.onnegotiationneeded = P.pc.ontrack = null; P.pc.close(); P.audio.srcObject = null; P.audio.remove(); }
  async function take(P, d) {
    const pc = P.pc;
    if (d.sdp) {
      await pc.setRemoteDescription(d.sdp); for (const c of P.early.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      if (d.sdp.type === 'offer') { await pc.setLocalDescription(); note(P, { sdp: tuned(pc.localDescription) }); }
    }
    for (const c of Array.isArray(d.c) ? d.c : []) { if (pc.remoteDescription) await pc.addIceCandidate(c).catch(() => {}); else P.early.push(c); }
  }

  // ───────── messages from the house ─────────
  function hear(m) {
    if (m.t === 'sig') { const P = call && m.to === call.key && call.peers.get(m.from); if (P) step(P, () => take(P, m.d)); return; }
    if (m.t === 'ice') { if (!call || m.id !== game) { app.send({ t: 'voice', op: 'leave' }); return; } clearTimeout(call.wait); call.key = m.key; call.servers = m.servers; busy = false; draw(); if (card) show(3000); return; }
    const was = lists[m.id] || []; lists[m.id] = m.on; if (m.id !== game) return;
    if (call?.key) {
      if (!m.on.some(x => x[1] === call.key)) stop(false);
      else {
        for (const P of [...call.peers.values()]) if (!m.on.some(x => x[1] === P.key)) drop(P);
        const fresh = m.on.filter(([, key]) => key !== call.key && !call.peers.has(key)); for (const [slot, key] of fresh) connect(slot, key); if (fresh.length) app.blip();
      }
    } else if (!call && !busy && !was.length && m.on.length) { app.blip(); app.toast(`${app.name(m.on[0][0])} started a call`, () => show(), 6000); }
    draw();
  }
  // after every change at a table: which game am I in, and was somebody voted out?
  function sync(id) { if (id !== game) { if (call) stop(); delete lists[game]; game = id; shut(); } apply(); draw(); }
  // the line to the house is back
  function back(all) { for (const x of all || []) lists[x.id] = x.call || []; if (call) enter(); else draw(); }

  // ───────── who is talking: every picture of that person in the game lights up ─────────
  const glow = (slot, on) => document.querySelectorAll(`.face[data-slot="${slot}"]`).forEach(f => f.classList.toggle('talking', on));
  function shine() {
    if (!call) return; const t = performance.now();
    if (call.ear && call.track.enabled) { call.ear.getFloatTimeDomainData(call.buf); let sum = 0; for (const v of call.buf) sum += v * v; if (Math.sqrt(sum / call.buf.length) > 0.02) lit.set(mine(), t + 450); }
    for (const P of call.peers.values()) { const s = P.rx?.getSynchronizationSources?.()[0]; if (s && s.rtpTimestamp !== P.stamp && s.audioLevel > 0.015 && !P.audio.muted) lit.set(P.slot, t + 450); if (s) P.stamp = s.rtpTimestamp; }
    for (const [slot, till] of lit) { const on = till > t; glow(slot, on); if (!on) lit.delete(slot); }
  }

  addEventListener('keydown', (e) => {                       // M mutes on a computer, Escape closes the card
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (card && e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); shut(); }
    else if (call && !busy && e.key.toLowerCase() === 'm' && !e.target.closest?.('input, textarea, select')) { e.stopPropagation(); e.preventDefault(); tap(); }
  }, true);

  return { sync, hear, back, draw, stop, button: (q) => (q === game && q ? inPanel : null), peers: () => [...(call?.peers.values() || [])] };
}
