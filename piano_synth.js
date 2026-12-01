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
  let masterGain = 0.55;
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
  const MAX_VOICES = 48;

  function ensure() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.15;
      master = ctx.createGain();
      master.gain.value = masterGain;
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
      let trimSec = 0;
      if (buf && buf.length > 0 && buf.sampleRate > 0) {
        const ch = buf.getChannelData(0);
        const maxScan = Math.min(ch.length, Math.round(0.08 * buf.sampleRate));
        for (let i = 0; i < maxScan; i++) {
          if (Math.abs(ch[i]) >= 0.0025) {
            trimSec = i / buf.sampleRate;
            break;
          }
        }
      }
      buffers.set(midi, { buf, trimSec });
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

  function noteOn(pitch, velocity = 80, duration = 0.8, when = null) {
    const c = ensure();
    if (!c) return;
    const now = (when !== null && when !== undefined) ? Math.max(c.currentTime, Number(when)) : c.currentTime;
    const vel = Math.pow(Math.max(0.08, Math.min(1, (velocity || 80) / 127)), 1.15);
    const dur = Math.max(0.08, Math.min(8.0, duration || 0.6));
    const rel = pitch < 48 ? 0.42 : pitch > 78 ? 0.24 : 0.32;
    if (active.size >= MAX_VOICES) {
      const oldest = active.values().next().value;
      if (oldest) {
        active.delete(oldest);
        try {
          oldest.env.gain.cancelScheduledValues(now);
          oldest.env.gain.setValueAtTime(Math.max(0.0001, oldest.env.gain.value), now);
          oldest.env.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
          for (const o of oldest.oscs) o.stop(now + 0.035);
        } catch (e) {}
      }
    }
    const panVal = Math.max(-0.65, Math.min(0.65, ((pitch - 60) / 44) * 0.65));
    const out = c.createStereoPanner ? c.createStereoPanner() : null;
    if (out) { out.pan.setValueAtTime(panVal, now); out.connect(master); }
    const dest = out || master;

    // Prefer real Salamander Grand sample when loaded (trimming MP3 encoder priming silence)
    const anch = samplesReady ? nearestAnchor(pitch) : null;
    if (anch) {
      const [baseMidi, entry] = anch;
      const src = c.createBufferSource();
      src.buffer = entry.buf || entry;
      const trimSec = entry.trimSec || 0;
      src.playbackRate.setValueAtTime(Math.pow(2, (pitch - baseMidi) / 12), now);
      const env = c.createGain();
      const peak = 0.95 * vel;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.003);
      env.gain.setValueAtTime(peak, now + Math.max(0.04, dur));
      env.gain.exponentialRampToValueAtTime(Math.max(0.0005, peak * 0.30), now + dur + rel * 0.45);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur + rel);
      src.connect(env);
      env.connect(dest);
      const stopAt = now + dur + rel + 0.04;
      src.start(now, trimSec);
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
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur + rel);

    filt.connect(env);
    env.connect(dest);

    const oscs = [];
    const specs = [
      { mult: 1.0, type: 'triangle', gain: 0.75, detune: 0 },
      { mult: 2.0, type: 'sine', gain: 0.28 * vel, detune: 1.4 },
      { mult: 3.0, type: 'sine', gain: 0.11 * vel, detune: -1.8 },
    ];
    const stopAt = now + dur + rel + 0.04;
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

  function setGain(v) {
    masterGain = Math.max(0.1, Math.min(1.4, Number(v) || 0.55));
    if (master && ctx) master.gain.setTargetAtTime(masterGain, ctx.currentTime, 0.02);
  }

  function scheduleRange(notes, mediaT, lastScheduledT, focusHand, rate, lookaheadSec = 0.11) {
    const sp = Math.max(0.25, rate || 1);
    const winEnd = mediaT + lookaheadSec * sp;
    if (!notes || !notes.length || winEnd <= lastScheduledT) return Math.max(lastScheduledT, winEnd);
    const c = ensure();
    if (!c) return winEnd;
    // Compensate browser audio output pipeline latency so piano transients hit with the backing track
    const lat = Math.min(0.08, Math.max(0, (c.baseLatency || 0) + (c.outputLatency || 0)));
    const nowCtx = c.currentTime;
    const scanFrom = Math.max(0, lastScheduledT - 0.02);
    const startIdx = root.Waterfall ? root.Waterfall.lowerBoundStart(notes, scanFrom) : 0;
    for (let i = startIdx; i < notes.length; i++) {
      const n = notes[i];
      if (n.start > winEnd) break;
      if (n.start <= lastScheduledT) continue;
      if (focusHand && focusHand !== 'both' && n.hand && n.hand !== focusHand) continue;
      const dur = Math.max(0.10, ((n.ring || n.end) - n.start) / sp);
      const offsetSec = (n.start - mediaT) / sp - lat;
      if (offsetSec < -0.06) continue;
      const when = nowCtx + Math.max(0, offsetSec);
      noteOn(n.pitch, n.velocity || 80, dur, when);
    }
    return winEnd;
  }

  function triggerRange(notes, tPrev, tNow, focusHand, rate) {
    return scheduleRange(notes, tNow, tPrev, focusHand, rate, 0.0);
  }

  root.PianoSynth = { ensure, loadSamples, setGain, noteOn, click, stopAll, scheduleRange, triggerRange, get samplesReady() { return samplesReady; } };
})(window);
