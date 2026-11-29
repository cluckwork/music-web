// Shared falling-notes waterfall geometry, note indexing, ring calculation, and truth comparison.
// Used by site/player.html and viewer/index.html (plain global so both classic scripts work with no bundler).
(function (root) {
  'use strict';

  const LO = 21, HI = 108; // A0..C8
  const BLACK_SET = new Set([1, 3, 6, 8, 10]);
  const isBlack = p => BLACK_SET.has(((p % 12) + 12) % 12);

  // Precomputed white-key index table for MIDI pitches 0..127 (O(1) lookup, zero per-frame loops)
  const WHITE_INDEX = new Int16Array(128);
  let _wi = 0;
  for (let p = 0; p < 128; p++) {
    WHITE_INDEX[p] = _wi;
    if (p >= LO && p <= HI && !isBlack(p)) _wi++;
  }
  const WHITE_COUNT = _wi; // 52 white keys A0..C8

  function buildKeyRects(W, loPitch = LO, hiPitch = HI) {
    // Snap range boundaries to white keys so edges never clip a black key
    let lo = Math.max(LO, Math.min(HI, loPitch));
    let hi = Math.max(lo, Math.min(HI, hiPitch));
    while (lo > LO && isBlack(lo)) lo--;
    while (hi < HI && isBlack(hi)) hi++;
    const baseIdx = WHITE_INDEX[lo];
    const count = Math.max(7, WHITE_INDEX[hi] - baseIdx + 1);
    const ww = W / count;
    const rects = new Array(128);
    for (let p = LO; p <= HI; p++) {
      const idx = WHITE_INDEX[p] - baseIdx;
      if (!isBlack(p)) {
        rects[p] = { x: idx * ww, w: ww };
      } else {
        rects[p] = { x: idx * ww - ww * 0.3, w: ww * 0.6 };
      }
    }
    return { rects, lo, hi, ww, count };
  }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function mmss(s) {
    if (!Number.isFinite(s) || s < 0) return '0:00';
    const t = Math.round(s);
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  }

  function mmssFloor(s) {
    if (!Number.isFinite(s) || s < 0) return '0:00';
    const t = Math.floor(s);
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  }

  function computeRings(notes, sustain) {
    // Sorts notes by (start, pitch) in place, computes pedal ring tail in O(N + S), and returns maxDur
    notes.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
    const sus = (sustain || []).slice().sort((a, b) => a.start - b.start);
    const nextPitch = new Map();
    let maxDur = 0.5;
    let si = sus.length - 1;
    // Sweep backwards; sustain intervals sorted by start
    for (let i = notes.length - 1; i >= 0; i--) {
      const n = notes[i];
      let ring = n.end;
      // Find any sustain covering n.end (usually small count; binary/linear bounded)
      while (si > 0 && sus[si].start > n.end) si--;
      for (let j = si; j >= 0; j--) {
        if (sus[j].end <= n.end) {
          if (n.end - sus[j].start > 30) break;
          continue;
        }
        if (sus[j].start <= n.end && n.end < sus[j].end) {
          ring = sus[j].end;
          break;
        }
      }
      if (nextPitch.has(n.pitch)) ring = Math.min(ring, nextPitch.get(n.pitch));
      n.ring = ring;
      const d = Math.max(n.end, ring) - n.start;
      if (d > maxDur) maxDur = d;
      nextPitch.set(n.pitch, n.start);
    }
    return maxDur;
  }

  function lowerBoundStart(notes, targetTime) {
    let lo = 0, hi = notes.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (notes[mid].start < targetTime) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  function compare(est, ref) {
    // Closest-match within 50 ms on the same pitch, indexed by pitch in O(N log M)
    const byPitch = new Map();
    for (let i = 0; i < ref.length; i++) {
      const p = ref[i].pitch;
      if (!byPitch.has(p)) byPitch.set(p, []);
      byPitch.get(p).push(i);
    }
    for (const arr of byPitch.values()) arr.sort((a, b) => ref[a].start - ref[b].start);
    const used = new Uint8Array(ref.length);
    let ok = 0, handKnown = 0, handRight = 0;
    for (const n of est) {
      n.state = 'extra';
      const arr = byPitch.get(n.pitch);
      if (!arr) continue;
      // Binary search for n.start - 0.05
      let lo = 0, hi = arr.length;
      const minT = n.start - 0.050001;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (ref[arr[mid]].start < minT) lo = mid + 1;
        else hi = mid;
      }
      let bestIdx = -1, bestDt = 0.050001;
      for (let k = lo; k < arr.length; k++) {
        const ri = arr[k];
        const dt = ref[ri].start - n.start;
        if (dt > 0.050001) break;
        if (used[ri]) continue;
        const adt = Math.abs(dt);
        if (adt < bestDt) { bestDt = adt; bestIdx = ri; }
      }
      if (bestIdx >= 0) {
        used[bestIdx] = 1;
        n.state = 'ok';
        ok++;
        if (ref[bestIdx].hand && n.hand) {
          handKnown++;
          if (ref[bestIdx].hand === n.hand) handRight++;
        }
      }
    }
    const missed = [];
    for (let i = 0; i < ref.length; i++) if (!used[i]) missed.push(ref[i]);
    return { missed, ok, handKnown, handRight };
  }

  function activePitchRange(notes) {
    if (!notes || !notes.length) return [LO, HI];
    let lo = HI, hi = LO;
    for (const n of notes) {
      if (n.pitch < lo) lo = n.pitch;
      if (n.pitch > hi) hi = n.pitch;
    }
    return [Math.max(LO, lo - 2), Math.min(HI, hi + 2)];
  }

  function simplifyNotes(notes, level) {
    // Instant client-side Easy / Medium musical simplification (mirrors engine/practice.py)
    if (!notes || !notes.length || (level !== 'medium' && level !== 'easy')) return new Set(notes || []);
    const maxPerHand = level === 'easy' ? 2 : 3;
    const maxSpan = level === 'easy' ? 9 : 12;
    const minGap = level === 'easy' ? 0.14 : 0.06;
    const kept = new Set();
    const lastKept = { left: -9, right: -9 };
    const n = notes.length;
    let i = 0;
    while (i < n) {
      let j = i + 1;
      while (j < n && notes[j].start - notes[i].start <= 0.045) j++;
      const byH = { left: [], right: [] };
      for (let k = i; k < j; k++) {
        const nk = notes[k];
        if (nk._deleted) continue;
        const h = (nk.hand === 'left' || nk.hand === 'right') ? nk.hand : (nk.pitch < 60 ? 'left' : 'right');
        byH[h].push(nk);
      }
      const tSl = notes[i].start;
      for (const side of ['left', 'right']) {
        let grp = byH[side].sort((a, b) => a.pitch - b.pitch);
        if (!grp.length) continue;
        if (tSl - lastKept[side] < minGap) {
          const top = grp[grp.length - 1];
          const dur = top.end - top.start;
          if (!(side === 'right' && (dur >= 0.25 || (top.velocity || 64) >= 85))) continue;
          grp = [top];
        }
        const picked = [];
        if (side === 'right') {
          const anchor = grp[grp.length - 1];
          picked.push(anchor);
          for (let k = grp.length - 2; k >= 0 && picked.length < maxPerHand; k--) {
            const dp = anchor.pitch - grp[k].pitch;
            if (dp > maxSpan) continue;
            if (level === 'easy' && dp === 12) continue;
            picked.push(grp[k]);
          }
        } else {
          const anchor = grp[0];
          picked.push(anchor);
          for (let k = 1; k < grp.length && picked.length < maxPerHand; k++) {
            const dp = grp[k].pitch - anchor.pitch;
            if (dp > maxSpan) continue;
            if (level === 'easy' && dp === 12) continue;
            picked.push(grp[k]);
          }
        }
        for (const p of picked) kept.add(p);
        lastKept[side] = tSl;
      }
      i = j;
    }
    return kept;
  }

  function findSimilarNotes(notes, targetNote, targetHand) {
    // Find repeats of the same pitch + local 3-note melodic interval context elsewhere in the song
    if (!notes || !targetNote) return [];
    const live = notes.filter(n => !n._deleted);
    const idx = live.indexOf(targetNote);
    if (idx < 0) return [];
    const dpPrev = idx > 0 ? live[idx].pitch - live[idx - 1].pitch : null;
    const dpNext = idx + 1 < live.length ? live[idx + 1].pitch - live[idx].pitch : null;
    const out = [];
    for (let i = 0; i < live.length; i++) {
      const n = live[i];
      if (n === targetNote || n.hand === targetHand || n.fixed) continue;
      if (n.pitch !== targetNote.pitch) continue;
      if (Math.abs(n.start - targetNote.start) < 1.5) continue;
      const okPrev = dpPrev === null || (i > 0 && live[i].pitch - live[i - 1].pitch === dpPrev);
      const okNext = dpNext === null || (i + 1 < live.length && live[i + 1].pitch - live[i].pitch === dpNext);
      if (okPrev && okNext) out.push(n);
    }
    return out;
  }

  root.Waterfall = {
    LO, HI, WHITE_INDEX, WHITE_COUNT, isBlack,
    buildKeyRects, escHtml, mmss, mmssFloor, computeRings, lowerBoundStart, compare,
    activePitchRange, simplifyNotes, findSimilarNotes
  };
})(window);
