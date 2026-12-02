// Zero-dependency Web Audio microphone polyphonic chord detector for Acoustic Piano Wait Mode (v2).
// Primary path: AudioWorklet real-time Goertzel pitch bank + onset-flux gating + iterative harmonic
// subtraction + 2s ambient noise-floor calibration.
// Automatic fallback: AnalyserNode FFT harmonic-comb scoring if AudioWorklet is unavailable.
(function (root) {
  'use strict';

  const LO = 21, HI = 108, N_KEYS = HI - LO + 1;
  let ctx = null, stream = null, src = null, analyser = null, workletNode = null, silentGain = null;
  let workletUrl = null;
  let freqData = null, running = false, mode = 'off';
  let latestDb = new Float32Array(N_KEYS).fill(-100);
  let prevDb = new Float32Array(N_KEYS).fill(-100);
  let ambientFloor = new Float32Array(N_KEYS).fill(-72);
  let latestLevel = 0;
  let latestFlux = 0;
  let lastOnsetAt = 0;
  let calibrating = false;
  let calSamples = null;

  const WORKLET_CODE = `
class PianoGoertzelProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    // Multi-rate Constant-Q Goertzel bank:
    // Band 0 (A0..B3, MIDI 21..59): 8x decimated, M=1024 (8192 raw samples = 171ms @48k -> 5.9Hz spacing)
    // Band 1 (C4..B4, MIDI 60..71): 4x decimated, M=1024 (4096 raw samples =  85ms @48k -> 11.7Hz spacing)
    // Band 2 (C5..B5, MIDI 72..83): 2x decimated, M=1024 (2048 raw samples =  43ms @48k -> 23.4Hz spacing)
    // Band 3 (C6..C8, MIDI 84..108): 1x rate,     M=1024 (1024 raw samples =  21ms @48k -> 46.9Hz spacing)
    this.RING = 8192;
    this.M = 1024;
    this.hop = 1024;
    this.buf = new Float32Array(this.RING);
    this.pos = 0;
    this.since = 0;
    this.win = new Float32Array(this.M);
    for (let i = 0; i < this.M; i++) {
      this.win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (this.M - 1));
    }
    this.x0 = new Float32Array(this.M);
    this.x1 = new Float32Array(this.M);
    this.x2 = new Float32Array(this.M);
    this.x3 = new Float32Array(this.M);
    this.band = new Uint8Array(88);
    this.coeffs = new Float32Array(88);
    this.sincDb = new Float32Array(88);
    const decims = [8, 4, 2, 1];
    for (let k = 0; k < 88; k++) {
      const midi = k + 21;
      const b = midi < 60 ? 0 : (midi < 72 ? 1 : (midi < 84 ? 2 : 3));
      const D = decims[b];
      const f = 440 * Math.pow(2, (midi - 69) / 12);
      const effSr = sampleRate / D;
      this.band[k] = b;
      this.coeffs[k] = 2 * Math.cos(2 * Math.PI * f / effSr);
      // Compensate boxcar decimation sinc attenuation: sinc(f * D / sampleRate)
      const u = Math.PI * f * D / sampleRate;
      const sinc = u > 1e-4 ? Math.abs(Math.sin(u) / u) : 1.0;
      this.sincDb[k] = -20 * Math.log10(Math.max(0.25, sinc));
    }
    this.prevE = new Float32Array(88).fill(-100);
  }
  process(inputs) {
    const inp = inputs[0] && inputs[0][0];
    if (!inp) return true;
    const mask = this.RING - 1;
    for (let i = 0; i < inp.length; i++) {
      this.buf[this.pos] = inp[i];
      this.pos = (this.pos + 1) & mask;
      this.since++;
      if (this.since >= this.hop) {
        this.since = 0;
        this.emitFrame();
      }
    }
    return true;
  }
  fillDecim(out, D) {
    const M = this.M, buf = this.buf, win = this.win, mask = this.RING - 1;
    const span = M * D;
    const start = (this.pos - span + this.RING) & mask;
    const invD = 1.0 / D;
    for (let i = 0; i < M; i++) {
      let sum = 0;
      const base = start + i * D;
      for (let d = 0; d < D; d++) sum += buf[(base + d) & mask];
      out[i] = sum * invD * win[i];
    }
  }
  emitFrame() {
    const M = this.M, buf = this.buf, mask = this.RING - 1;
    let rms = 0;
    const rStart = (this.pos - M + this.RING) & mask;
    for (let i = 0; i < M; i++) {
      const s = buf[(rStart + i) & mask];
      rms += s * s;
    }
    rms = Math.sqrt(rms / M);
    this.fillDecim(this.x0, 8);
    this.fillDecim(this.x1, 4);
    this.fillDecim(this.x2, 2);
    this.fillDecim(this.x3, 1);
    const xs = [this.x0, this.x1, this.x2, this.x3];
    const db = new Float32Array(88);
    let flux = 0;
    const invM = 4.0 / M; // Hann coherent gain = 0.5 -> 2 / (0.5 * M) = 4 / M
    for (let k = 0; k < 88; k++) {
      const x = xs[this.band[k]];
      const c = this.coeffs[k];
      let s0 = 0, s1 = 0, s2 = 0;
      for (let i = 0; i < M; i++) {
        s0 = x[i] + c * s1 - s2;
        s2 = s1;
        s1 = s0;
      }
      const pwr = Math.max(1e-12, (s1 * s1 + s2 * s2 - c * s1 * s2) * invM * invM);
      const val = 10 * Math.log10(pwr) + this.sincDb[k];
      db[k] = val;
      const diff = val - this.prevE[k];
      if (diff > 3.5 && val > -64) flux += diff;
      this.prevE[k] = val * 0.7 + this.prevE[k] * 0.3;
    }
    const level = Math.max(0, Math.min(1, (20 * Math.log10(Math.max(1e-6, rms)) + 68) / 50));
    this.port.postMessage({ db, flux, level }, [db.buffer]);
  }
}
registerProcessor('piano-goertzel', PianoGoertzelProcessor);
`;

  function midiFreq(p) {
    return 440 * Math.pow(2, (p - 69) / 12);
  }

  async function start() {
    if (running) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone access is not supported in this browser.');
    }
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
    const AC = root.AudioContext || root.webkitAudioContext;
    ctx = new AC();
    if (ctx.state === 'suspended') await ctx.resume();
    src = ctx.createMediaStreamSource(stream);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 8192;
    analyser.smoothingTimeConstant = 0.25;
    src.connect(analyser);
    freqData = new Float32Array(analyser.frequencyBinCount);
    mode = 'fft';

    // Try AudioWorklet Goertzel pitch bank (lower latency, tighter pitch selectivity, onset flux)
    if (ctx.audioWorklet && root.AudioWorkletNode && typeof Blob !== 'undefined' && root.URL && root.URL.createObjectURL) {
      try {
        const blob = new Blob([WORKLET_CODE], { type: 'application/javascript' });
        workletUrl = root.URL.createObjectURL(blob);
        await ctx.audioWorklet.addModule(workletUrl);
        workletNode = new root.AudioWorkletNode(ctx, 'piano-goertzel');
        workletNode.port.onmessage = ev => {
          const msg = ev.data;
          if (!msg || !msg.db) return;
          prevDb.set(latestDb);
          latestDb.set(msg.db);
          latestFlux = msg.flux || 0;
          latestLevel = msg.level || 0;
          if (latestFlux > 18) lastOnsetAt = performance.now();
          if (calibrating && calSamples) {
            calSamples.push(new Float32Array(msg.db));
          }
        };
        src.connect(workletNode);
        silentGain = ctx.createGain();
        silentGain.gain.value = 0;
        workletNode.connect(silentGain);
        silentGain.connect(ctx.destination);
        mode = 'worklet';
      } catch (e) {
        workletNode = null;
        try { if (silentGain) silentGain.disconnect(); } catch (e2) {}
        silentGain = null;
        mode = 'fft';
      }
    }
    running = true;
    return true;
  }

  function stop() {
    running = false;
    calibrating = false;
    calSamples = null;
    mode = 'off';
    try { if (workletNode) { workletNode.port.onmessage = null; workletNode.disconnect(); } } catch (e) {}
    try { if (silentGain) silentGain.disconnect(); } catch (e) {}
    try { if (src) src.disconnect(); } catch (e) {}
    try { if (stream) stream.getTracks().forEach(t => t.stop()); } catch (e) {}
    try { if (ctx) ctx.close(); } catch (e) {}
    try { if (workletUrl && root.URL) root.URL.revokeObjectURL(workletUrl); } catch (e) {}
    ctx = stream = src = analyser = workletNode = silentGain = workletUrl = freqData = null;
  }

  async function calibrate(ms = 2000) {
    if (!running) return { ok: false, floorDb: -72 };
    calibrating = true;
    calSamples = [];
    const deadline = performance.now() + Math.max(400, ms);
    await new Promise(resolve => {
      const tick = () => {
        if (!running || !calibrating) { resolve(); return; }
        if (mode === 'fft' && analyser && freqData) {
          analyser.getFloatFrequencyData(freqData);
          const snap = new Float32Array(N_KEYS);
          for (let k = 0; k < N_KEYS; k++) snap[k] = binEnergyDb(midiFreq(LO + k));
          calSamples.push(snap);
        }
        if (performance.now() >= deadline) { resolve(); return; }
        setTimeout(tick, 60);
      };
      setTimeout(tick, 60);
    });
    calibrating = false;
    if (!calSamples || !calSamples.length) return { ok: false, floorDb: -72 };
    let avgSum = 0;
    for (let k = 0; k < N_KEYS; k++) {
      let s = 0;
      for (const fr of calSamples) s += fr[k];
      const v = Math.max(-88, Math.min(-35, s / calSamples.length + 4.5));
      ambientFloor[k] = v;
      avgSum += v;
    }
    calSamples = null;
    return { ok: true, floorDb: Math.round(avgSum / N_KEYS) };
  }

  function binEnergyDb(freq) {
    if (!analyser || !ctx) return -120;
    const nyq = ctx.sampleRate / 2;
    const b = Math.round((freq / nyq) * freqData.length);
    if (b < 2 || b >= freqData.length - 2) return -120;
    return Math.max(freqData[b - 1], freqData[b], freqData[b + 1]);
  }

  function localFloorDb(freq) {
    const nyq = ctx.sampleRate / 2;
    const b = Math.round((freq / nyq) * freqData.length);
    let sum = 0, cnt = 0;
    for (let k = Math.max(2, b - 14); k <= Math.min(freqData.length - 2, b + 14); k++) {
      if (Math.abs(k - b) <= 2) continue;
      sum += freqData[k];
      cnt++;
    }
    return cnt ? sum / cnt : -90;
  }

  function subtractHarmonics(dbArr) {
    // Iterative harmonic subtraction: attenuate 2nd (+12st) & 3rd (+19st) overtones of strong fundamentals
    const res = new Float32Array(dbArr);
    const order = [];
    for (let k = 0; k < N_KEYS; k++) {
      if (res[k] > ambientFloor[k] + 8) order.push(k);
    }
    order.sort((a, b) => a - b); // low to high fundamentals first
    for (const k of order) {
      const fDb = res[k];
      if (fDb < ambientFloor[k] + 10) continue;
      // Only suppress an overtone if it is noticeably weaker than its fundamental (avoids eating true octaves)
      if (k + 12 < N_KEYS && res[k + 12] < fDb - 2.5) res[k + 12] -= 9.0;
      if (k + 19 < N_KEYS && res[k + 19] < fDb - 4.0) res[k + 19] -= 7.5;
      if (k + 24 < N_KEYS && res[k + 24] < fDb - 6.0) res[k + 24] -= 6.0;
    }
    return res;
  }

  function detectExpected(expectedPitches) {
    const matched = new Set();
    if (!running || (!workletNode && (!analyser || !freqData))) return { matched, allHit: false, level: 0 };
    const req = [...expectedPitches];

    if (mode === 'worklet' && workletNode) {
      const level = latestLevel;
      if (level < 0.04) return { matched, allHit: false, level };
      const cleaned = subtractHarmonics(latestDb);
      const recentOnset = (performance.now() - lastOnsetAt) < 420 || latestFlux > 10;
      for (const p of req) {
        const k = p - LO;
        if (k < 0 || k >= N_KEYS) continue;
        const e1 = cleaned[k], fl1 = ambientFloor[k];
        const nbr1 = Math.max(k > 0 ? cleaned[k - 1] : -120, k + 1 < N_KEYS ? cleaned[k + 1] : -120);
        const e2 = (k + 12 < N_KEYS) ? latestDb[k + 12] : -100;
        const fl2 = (k + 12 < N_KEYS) ? ambientFloor[k + 12] : -72;
        const nbr2 = (k + 12 < N_KEYS)
          ? Math.max(k + 11 >= 0 ? latestDb[k + 11] : -120, k + 13 < N_KEYS ? latestDb[k + 13] : -120)
          : -120;
        // Reject spectral skirt leakage from a much stronger adjacent semitone (>6 dB taller)
        const notSkirt1 = e1 >= nbr1 - 6.0;
        const notSkirt2 = e2 >= nbr2 - 6.0;
        const snr1 = e1 - fl1;
        const snr2 = e2 - fl2;
        const gate = recentOnset ? 0 : 4.0;
        const hit = p < 48
          ? (notSkirt2 && snr2 > 9 + gate && ((notSkirt1 && snr1 > 4) || e2 > -50))
          : (notSkirt1 && snr1 > 9.5 + gate && (snr2 > 3 || e1 > -44));
        if (hit) matched.add(p);
      }
      return { matched, allHit: req.length > 0 && req.every(p => matched.has(p)), level };
    }

    // FFT fallback path with calibrated floor + harmonic guard
    analyser.getFloatFrequencyData(freqData);
    const nyq = ctx.sampleRate / 2;
    const bLo = Math.max(2, Math.floor((60 / nyq) * freqData.length));
    const bHi = Math.min(freqData.length - 1, Math.ceil((4000 / nyq) * freqData.length));
    let peakDb = -100;
    for (let i = bLo; i <= bHi; i++) if (freqData[i] > peakDb) peakDb = freqData[i];
    const level = Math.max(0, Math.min(1, (peakDb + 75) / 50));
    if (peakDb < -64) return { matched, allHit: false, level };

    for (const p of req) {
      const f0 = midiFreq(p);
      const e1 = binEnergyDb(f0), fl1 = Math.max(localFloorDb(f0), ambientFloor[Math.max(0, Math.min(N_KEYS - 1, p - LO))] - 6);
      const e2 = binEnergyDb(f0 * 2), fl2 = localFloorDb(f0 * 2);
      const e3 = binEnergyDb(f0 * 3), fl3 = localFloorDb(f0 * 3);
      const snr1 = e1 - fl1, snr2 = e2 - fl2, snr3 = e3 - fl3;
      const hit = p < 48
        ? (e2 > -62 && snr2 > 9 && (snr1 > 5 || snr3 > 7))
        : (e1 > -60 && snr1 > 10 && (snr2 > 5 || e1 > -46));
      if (hit) matched.add(p);
    }
    return { matched, allHit: req.length > 0 && req.every(p => matched.has(p)), level };
  }

  root.MicPitch = {
    start, stop, calibrate, detectExpected,
    get running() { return running; },
    get calibrating() { return calibrating; },
    get mode() { return mode; }
  };
})(window);
