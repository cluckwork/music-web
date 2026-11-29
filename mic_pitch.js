// Zero-dependency Web Audio microphone polyphonic chord detector for Acoustic Piano Wait Mode.
// Uses FFT harmonic-comb scoring against expected chord pitches so it works on chords as well as single notes.
(function (root) {
  'use strict';

  let ctx = null, stream = null, src = null, analyser = null;
  let freqData = null, running = false;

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
    analyser.fftSize = 8192; // ~5.4 Hz bin resolution at 44.1 kHz
    analyser.smoothingTimeConstant = 0.25;
    src.connect(analyser);
    freqData = new Float32Array(analyser.frequencyBinCount);
    running = true;
    return true;
  }

  function stop() {
    running = false;
    try { if (src) src.disconnect(); } catch (e) {}
    try { if (stream) stream.getTracks().forEach(t => t.stop()); } catch (e) {}
    try { if (ctx) ctx.close(); } catch (e) {}
    ctx = stream = src = analyser = freqData = null;
  }

  function midiFreq(p) {
    return 440 * Math.pow(2, (p - 69) / 12);
  }

  function binEnergyDb(freq) {
    if (!analyser || !ctx) return -120;
    const nyq = ctx.sampleRate / 2;
    const b = Math.round((freq / nyq) * freqData.length);
    if (b < 2 || b >= freqData.length - 2) return -120;
    // Peak in ±1 bin around target frequency (handles slight acoustic piano tuning variation)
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

  /**
   * Check whether the microphone currently hears ALL pitches in `expectedPitches`.
   * Returns { matched: Set<number>, allHit: boolean, level: number (0..1) }.
   */
  function detectExpected(expectedPitches) {
    const matched = new Set();
    if (!running || !analyser || !freqData) return { matched, allHit: false, level: 0 };
    analyser.getFloatFrequencyData(freqData);
    // Compute overall signal level in piano band (60 Hz .. 4000 Hz)
    const nyq = ctx.sampleRate / 2;
    const bLo = Math.max(2, Math.floor((60 / nyq) * freqData.length));
    const bHi = Math.min(freqData.length - 1, Math.ceil((4000 / nyq) * freqData.length));
    let peakDb = -100;
    for (let i = bLo; i <= bHi; i++) if (freqData[i] > peakDb) peakDb = freqData[i];
    const level = Math.max(0, Math.min(1, (peakDb + 75) / 50));
    if (peakDb < -64) return { matched, allHit: false, level };

    for (const p of expectedPitches) {
      const f0 = midiFreq(p);
      // Harmonic comb score: fundamental + 2nd + 3rd harmonic prominence above local noise floor
      const e1 = binEnergyDb(f0), fl1 = localFloorDb(f0);
      const e2 = binEnergyDb(f0 * 2), fl2 = localFloorDb(f0 * 2);
      const e3 = binEnergyDb(f0 * 3), fl3 = localFloorDb(f0 * 3);
      const snr1 = e1 - fl1;
      const snr2 = e2 - fl2;
      const snr3 = e3 - fl3;
      // Low piano notes (<48) have stronger 2nd/3rd harmonics than fundamental
      const hit = p < 48
        ? (e2 > -62 && snr2 > 9 && (snr1 > 5 || snr3 > 7))
        : (e1 > -60 && snr1 > 10 && (snr2 > 5 || e1 > -46));
      if (hit) matched.add(p);
    }
    const req = [...expectedPitches];
    return { matched, allHit: req.length > 0 && req.every(p => matched.has(p)), level };
  }

  root.MicPitch = { start, stop, detectExpected, get running() { return running; } };
})(window);
