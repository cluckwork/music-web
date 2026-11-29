// Web Audio polyphonic piano player + woodblock metronome for Falling Notes.
// Features:
//  - Built-in zero-dependency acoustic piano synth (instant, works offline)
//  - Optional lazy-loaded Salamander Grand Piano samples (sparse octaves, pitch-shifted smoothly,
//    automatic fallback to synth when offline)
//  - Crisp woodblock metronome / count-in clicks (`click(accent)`)
(function (root) {
  'use strict';

  let ctx = null;
  let master = null;
  let comp = null;
  const active = new Set();

  // Optional Salamander Grand Piano sample bank (15 sparse anchor notes ~1.2 MB total, cached in memory)
  const SAMPLE_BASE = 'https://tonejs.github.io/audio/salamander/';
  const ANCHORS = [
    [24, 'C1.mp3'], [30, 'Fs1.mp3'], [36, 'C2.mp3'], [42, 'Fs2.mp3'],
    [48, 'C3.mp3'], [54, 'Fs3.mp3'], [60, 'C4.mp3'], [66, 'Fs4.mp3'],
    [72, 'C5.mp3'], [78, 'Fs5.mp3'], [84, 'C6.mp3'], [90, 'Fs6.mp3'], [96, 'C7.mp3']
  ];
  const buffers = new Map();
  let samplesLoading = false;
  let samplesReady = false;

  function ensure() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.15;
      master = ctx.createGain();
      master.gain.value = 0.45;
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function loadSamples() {
    if (samplesReady || samplesLoading) return;
    const c = ensure();
    if (!c) return;
    samplesLoading = true;
    Promise.allSettled(ANCHORS.map(async ([midi, file]) => {
      const r = await fetch(SAMPLE_BASE + file, { mode: 'cors' });
      if (!r.ok) return;
      const ab = await r.arrayBuffer();
      const buf = await c.decodeAudioData(ab);
      buffers.set(midi, buf);
    })).then(() => {
      samplesLoading = false;
      samplesReady = buffers.size >= 8;
    }).catch(() => { samplesLoading = false; });
  }

  function nearestAnchor(pitch) {
    let bestMidi = -1, bestDist = 999;
    for (const m of buffers.keys()) {
      const d = Math.abs(m - pitch);
      if (d < bestDist) { bestDist = d; bestMidi = m; }
    }
    return bestMidi >= 0 ? [bestMidi, buffers.get(bestMidi)] : null;
  }

  function midiToFreq(pitch) {
    return 440 * Math.pow(2, (pitch - 69) / 12);
  }

  function noteOn(pitch, velocity = 80, duration = 0.8) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const vel = Math.max(0.08, Math.min(1, (velocity || 80) / 127));
    const dur = Math.max(0.08, Math.min(6.0, duration || 0.6));
    const panVal = Math.max(-0.65, Math.min(0.65, ((pitch - 60) / 44) * 0.65));
    const out = c.createStereoPanner ? c.createStereoPanner() : null;
    if (out) { out.pan.setValueAtTime(panVal, now); out.connect(master); }
    const dest = out || master;

    // Prefer real Salamander Grand sample when loaded
    const anch = samplesReady ? nearestAnchor(pitch) : null;
    if (anch) {
      const [baseMidi, buf] = anch;
      const src = c.createBufferSource();
      src.buffer = buf;
      src.playbackRate.setValueAtTime(Math.pow(2, (pitch - baseMidi) / 12), now);
      const env = c.createGain();
      const peak = 0.95 * vel;
      env.gain.setValueAtTime(peak, now);
      env.gain.setValueAtTime(peak, now + Math.max(0.04, dur));
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.25);
      src.connect(env);
      env.connect(dest);
      const stopAt = now + dur + 0.28;
      src.start(now);
      src.stop(stopAt);
      const handle = { oscs: [src], env, out, filt: null, stopAt };
      active.add(handle);
      src.onended = () => {
        active.delete(handle);
        try { env.disconnect(); if (out) out.disconnect(); } catch (e) {}
      };
      return;
    }

    // Built-in zero-dependency acoustic synth fallback
    const freq = midiToFreq(pitch);
    const filt = c.createBiquadFilter();
    filt.type = 'lowpass';
    const bright = Math.min(14000, freq * (2.5 + 5.5 * vel));
    filt.frequency.setValueAtTime(bright, now);
    filt.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.35, 320), now + Math.min(dur, 1.4));
    filt.Q.value = 0.7;

    const env = c.createGain();
    const peak = 0.34 * vel * (pitch < 48 ? 1.15 : pitch > 84 ? 0.78 : 1.0);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.006);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0005, peak * 0.35), now + Math.min(0.45, dur * 0.6));
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.18);

    filt.connect(env);
    env.connect(dest);

    const oscs = [];
    const specs = [
      { mult: 1.0, type: 'triangle', gain: 0.75, detune: 0 },
      { mult: 2.0, type: 'sine', gain: 0.28 * vel, detune: 1.4 },
      { mult: 3.0, type: 'sine', gain: 0.11 * vel, detune: -1.8 },
    ];
    const stopAt = now + dur + 0.22;
    for (const sp of specs) {
      if (freq * sp.mult > 16000) continue;
      const o = c.createOscillator();
      const og = c.createGain();
      o.type = sp.type;
      o.frequency.setValueAtTime(freq * sp.mult, now);
      if (sp.detune) o.detune.setValueAtTime(sp.detune, now);
      og.gain.setValueAtTime(sp.gain, now);
      o.connect(og);
      og.connect(filt);
      o.start(now);
      o.stop(stopAt);
      oscs.push(o);
    }

    const handle = { oscs, env, out, filt, stopAt };
    active.add(handle);
    if (oscs[0]) {
      oscs[0].onended = () => {
        active.delete(handle);
        try { env.disconnect(); filt.disconnect(); if (out) out.disconnect(); } catch (e) {}
      };
    }
  }

  function click(accent = false) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const o = c.createOscillator();
    const env = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(accent ? 1320 : 880, now);
    o.frequency.exponentialRampToValueAtTime(accent ? 660 : 440, now + 0.03);
    env.gain.setValueAtTime(accent ? 0.35 : 0.2, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    o.connect(env);
    env.connect(master);
    o.start(now);
    o.stop(now + 0.05);
    o.onended = () => { try { env.disconnect(); } catch (e) {} };
  }

  function stopAll() {
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const h of Array.from(active)) {
      try {
        h.env.gain.cancelScheduledValues(now);
        h.env.gain.setValueAtTime(Math.max(0.0001, h.env.gain.value), now);
        h.env.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
        for (const o of h.oscs) o.stop(now + 0.05);
      } catch (e) {}
    }
    active.clear();
  }

  function triggerRange(notes, tPrev, tNow, focusHand, rate) {
    if (!notes || !notes.length || tNow <= tPrev || tNow - tPrev > 0.35) return;
    const sp = Math.max(0.25, rate || 1);
    const startIdx = root.Waterfall ? root.Waterfall.lowerBoundStart(notes, tPrev) : 0;
    for (let i = startIdx; i < notes.length; i++) {
      const n = notes[i];
      if (n.start > tNow) break;
      if (n.start <= tPrev) continue;
      if (focusHand && focusHand !== 'both' && n.hand && n.hand !== focusHand) continue;
      const dur = Math.max(0.08, ((n.ring || n.end) - n.start) / sp);
      noteOn(n.pitch, n.velocity || 80, dur);
    }
  }

  root.PianoSynth = { ensure, loadSamples, noteOn, click, stopAll, triggerRange, get samplesReady() { return samplesReady; } };
})(window);
