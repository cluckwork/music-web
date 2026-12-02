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
    // Sorts notes by (start, pitch) in place, computes pedal ring tail in O(N log S), and returns maxDur
    notes.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
    const sus = (sustain || []).slice().sort((a, b) => a.start - b.start);
    const nextPitch = new Map();
    let maxDur = 0.5;
    let si = sus.length - 1;
    // Sweep backwards; sustain intervals sorted by start
    for (let i = notes.length - 1; i >= 0; i--) {
      const n = notes[i];
      let ring = n.end;
      // Find any sustain covering n.end (allow slight lookahead past n.end when stepping back)
      while (si > 0 && sus[si].start > n.end + 0.1) si--;
      let coverIdx = -1;
      for (let j = Math.min(si, sus.length - 1); j >= 0; j--) {
        if (sus[j].end <= n.end) {
          if (n.end - sus[j].start > 30) break;
          continue;
        }
        if (sus[j].start <= n.end && n.end < sus[j].end) {
          coverIdx = j;
          ring = sus[j].end;
          break;
        }
      }
      if (coverIdx >= 0) {
        // Early-lift guard: note struck just before old pedal lifts and caught immediately on the next pedal
        const sj = sus[coverIdx];
        if (sj.end - n.start <= 0.12 && sj.end - n.end <= 0.04 && coverIdx + 1 < sus.length) {
          const sNext = sus[coverIdx + 1];
          if (sNext.start - sj.end <= 0.12 && sNext.end > ring) ring = sNext.end;
        }
      } else if (sus.length > 0) {
        // Syncopated pedal-change catch: finger releases or note stops right before the pedal re-presses
        let lo = 0, hi = sus.length;
        while (lo < hi) {
          const mid = (lo + hi) >>> 1;
          if (sus[mid].start < n.end) lo = mid + 1;
          else hi = mid;
        }
        const nextSus = lo < sus.length ? sus[lo] : null;
        if (nextSus && nextSus.start - n.end <= 0.085) {
          const prevSus = lo > 0 ? sus[lo - 1] : null;
          if (nextSus.start - n.end <= 0.025 ||
              !prevSus || (n.end > prevSus.end && n.start >= prevSus.end - 0.15)) {
            if (nextSus.end > ring) ring = nextSus.end;
          }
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

  const HAND_SPAN_ST = { '8th': 12, '9th': 14, '10th': 16 };
  const HAND_SPAN_SCALE = { '8th': 0.86, '9th': 1.0, '10th': 1.12 };

  function simplifyNotes(notes, level, handSpan = '9th') {
    // Instant client-side 4-level musical simplification (mirrors engine/practice.py)
    const lvl = level === 'medium' ? 'intermediate' : (level || 'original');
    const spanSt = HAND_SPAN_ST[handSpan] || 14;
    if (!notes || !notes.length || (lvl === 'original' && handSpan !== '8th')) return new Set(notes || []);
    let maxPerHand = 5, maxSpan = spanSt, minGap = 0;
    if (lvl === 'essential') { maxPerHand = 1; maxSpan = Math.min(7, spanSt); minGap = 0.22; }
    else if (lvl === 'easy') { maxPerHand = 2; maxSpan = Math.min(9, spanSt); minGap = 0.14; }
    else if (lvl === 'intermediate') { maxPerHand = 3; maxSpan = spanSt; minGap = 0.06; }
    else if (lvl !== 'original') return new Set(notes || []);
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
        if (minGap > 0 && tSl - lastKept[side] < minGap) {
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
            if (lvl === 'easy' && dp === 12) continue;
            picked.push(grp[k]);
          }
        } else {
          const anchor = grp[0];
          picked.push(anchor);
          for (let k = 1; k < grp.length && picked.length < maxPerHand; k++) {
            const dp = grp[k].pitch - anchor.pitch;
            if (dp > maxSpan) continue;
            if (lvl === 'easy' && dp === 12) continue;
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

  // Physical key position table in white-key widths + black-key indicator (matches engine/fingering.py)
  const KEY_POS = new Float32Array(128);
  const IS_BLK = new Uint8Array(128);
  {
    let wk = -1;
    for (let p = 0; p < 128; p++) {
      const b = BLACK_SET.has(p % 12);
      IS_BLK[p] = b ? 1 : 0;
      if (!b) { wk++; KEY_POS[p] = wk; }
      else KEY_POS[p] = wk + 0.5;
    }
  }
  const PAIR_SPANS = (() => {
    const defs = {
      '1,2': [0.4, 1.5, 4.0, 5.5], '1,3': [1.2, 2.5, 5.5, 7.0], '1,4': [2.0, 3.8, 6.8, 8.2], '1,5': [3.0, 5.5, 8.0, 9.5],
      '2,3': [0.4, 1.0, 2.5, 3.5], '2,4': [1.2, 2.2, 4.0, 5.2], '2,5': [2.0, 3.5, 5.8, 7.0],
      '3,4': [0.4, 1.0, 2.0, 2.8], '3,5': [1.2, 2.2, 3.8, 4.8], '4,5': [0.4, 1.0, 2.2, 3.2]
    };
    const lut = Array.from({ length: 6 }, () => new Array(6).fill(null));
    for (const [k, v] of Object.entries(defs)) {
      const [a, b] = k.split(',').map(Number);
      lut[a][b] = v; lut[b][a] = v;
    }
    return lut;
  })();
  const COMBS = { 1: [[1],[2],[3],[4],[5]], 2: [], 3: [], 4: [], 5: [[1,2,3,4,5]] };
  for (let a = 1; a <= 5; a++) for (let b = a + 1; b <= 5; b++) {
    COMBS[2].push([a, b]);
    for (let c = b + 1; c <= 5; c++) {
      COMBS[3].push([a, b, c]);
      for (let d = c + 1; d <= 5; d++) COMBS[4].push([a, b, c, d]);
    }
  }

  function chordStaticCost(pitches, fingers, allBlack, spanScale = 1.0) {
    let cost = 0;
    const k = pitches.length;
    if (!allBlack) {
      for (let i = 0; i < k; i++) {
        if (IS_BLK[pitches[i]]) {
          const f = fingers[i];
          if (f === 1) cost += k === 1 ? 2.2 : 3.2;
          else if (f === 5) cost += k === 1 ? 1.0 : 1.6;
        }
      }
    }
    for (let i = 0; i < k; i++) {
      const fi = fingers[i], xi = KEY_POS[pitches[i]], row = PAIR_SPANS[fi];
      for (let j = i + 1; j < k; j++) {
        const [mn, ideal, comf0, reach0] = row[fingers[j]];
        const comf = comf0 * spanScale, reach = reach0 * spanScale;
        const dx = Math.abs(KEY_POS[pitches[j]] - xi);
        if (dx < mn) cost += (mn - dx) * 3.0;
        else if (dx > reach) cost += 25.0 + (dx - reach) * 18.0;
        else if (dx > comf) { const d = dx - comf; cost += 2.0 + d * d * 3.5; }
        else cost += Math.abs(dx - ideal) * 0.12;
      }
    }
    return cost;
  }

  function solveHandFingering(handNotes, side, candCache, spanScale = 1.0) {
    if (!handNotes.length) return { strains: [], issues: [] };
    const events = [];
    let i = 0;
    while (i < handNotes.length) {
      const t0 = handNotes[i].start;
      let j = i + 1;
      while (j < handNotes.length && handNotes[j].start - t0 <= 0.04) j++;
      const grp = handNotes.slice(i, j).sort((a, b) => a.pitch - b.pitch);
      events.push({ t: t0, grp });
      i = j;
    }
    const issues = [];
    const impSt = spanScale < 0.95 ? 12 : (spanScale > 1.05 ? 17 : 15);
    const wideSt = spanScale < 0.95 ? 11 : (spanScale > 1.05 ? 15 : 13);
    for (const ev of events) {
      const grp = ev.grp;
      if (grp.length >= 2) {
        const span = grp[grp.length - 1].pitch - grp[0].pitch;
        const endT = Math.max(...grp.map(n => n.end || ev.t));
        if (span > impSt) {
          issues.push({
            start: ev.t, end: endT, pitch: grp[grp.length - 1].pitch, hand: side,
            kind: 'impossible_stretch', severity: Math.min(1, (span - (impSt - 2)) / 6),
            message: `${side[0].toUpperCase() + side.slice(1)} chord spans ${span} st`
          });
        } else if (span >= wideSt) {
          issues.push({
            start: ev.t, end: endT, pitch: grp[grp.length - 1].pitch, hand: side,
            kind: 'wide_stretch', severity: (span - (wideSt - 2)) / 8,
            message: `${side[0].toUpperCase() + side.slice(1)} wide ${span}-st stretch`
          });
        }
      }
    }
    const sideDir = side === 'right' ? 1 : -1;
    const getCands = pitches => {
      const ck = side[0] + ':' + spanScale + ':' + pitches.join(',');
      let res = candCache.get(ck);
      if (res) return res;
      const k = pitches.length;
      if (k === 1) {
        const p = pitches[0], xp = KEY_POS[p], blk = IS_BLK[p];
        res = [
          { f: [1], c: blk ? 2.2 : 0, a: xp },
          { f: [2], c: 0, a: xp - sideDir },
          { f: [3], c: 0, a: xp - 2 * sideDir },
          { f: [4], c: 0.15, a: xp - 3 * sideDir },
          { f: [5], c: (blk ? 1.0 : 0) + 0.3, a: xp - 4 * sideDir }
        ];
        candCache.set(ck, res);
        return res;
      }
      const m = k > 5 ? 5 : k;
      const allBlk = pitches.every(p => IS_BLK[p]);
      const selP = k > 5 ? pitches.slice(0, 4).concat([pitches[k - 1]]) : pitches;
      const extra = k > 5 ? 30 : 0;
      const out = [];
      for (const comb of COMBS[m]) {
        const fSeq = side === 'right' ? comb : comb.slice().reverse();
        const c = chordStaticCost(selP, fSeq, allBlk, spanScale) + extra;
        let anc = 0;
        for (let u = 0; u < m; u++) anc += KEY_POS[selP[u]] - sideDir * (fSeq[u] - 1);
        out.push({ f: fSeq, c, a: anc / m });
      }
      if (out.length > 6) { out.sort((a, b) => a.c - b.c); res = out.slice(0, 6); }
      else res = out;
      if (candCache.size < 4096) candCache.set(ck, res);
      return res;
    };

    const nEv = events.length;
    const backCands = new Array(nEv);
    const backPtr = new Array(nEv);
    let prevCands = null, prevDp = null, prevP = null, prevT = 0;
    for (let e = 0; e < nEv; e++) {
      const ev = events[e], t0 = ev.t;
      const curP = ev.grp.map(n => n.pitch);
      const cands = getCands(curP), nc = cands.length;
      const curDp = new Float64Array(nc);
      const curBk = new Int8Array(nc);
      if (!prevCands) {
        for (let ci = 0; ci < nc; ci++) { curDp[ci] = cands[ci].c; curBk[ci] = -1; }
      } else {
        const dt = t0 - prevT;
        if (dt >= 0.9) {
          let bestI = 0, bestC = prevDp[0];
          for (let k = 1; k < prevDp.length; k++) if (prevDp[k] < bestC) { bestC = prevDp[k]; bestI = k; }
          for (let ci = 0; ci < nc; ci++) { curDp[ci] = bestC + cands[ci].c; curBk[ci] = bestI; }
        } else if (prevP.length === 1 && curP.length === 1) {
          const p0 = prevP[0], p1 = curP[0], dtC = dt > 0.03 ? dt : 0.03;
          if (p0 === p1) {
            for (let ci = 0; ci < 5; ci++) {
              const f1 = ci + 1;
              let bestV = 1e18, bestK = 0;
              for (let k = 0; k < 5; k++) {
                const v = prevDp[k] + (k + 1 === f1 ? 0 : 0.7);
                if (v < bestV) { bestV = v; bestK = k; }
              }
              curDp[ci] = bestV + cands[ci].c; curBk[ci] = bestK;
            }
          } else {
            const dx = KEY_POS[p1] - KEY_POS[p0], adx = Math.abs(dx), sdx = dx * sideDir;
            const samePen = dtC < 0.25 ? 3.5 + adx * (2.2 / Math.max(dtC, 0.06)) : 0.6 + adx * 0.45;
            const reachInv = 4.0 / Math.max(dtC, 0.08);
            const blkPen = IS_BLK[p1] && !IS_BLK[p0] ? 3.5 : 0;
            const thBase = adx > 3.5 ? 0.55 + (adx - 3.5) * 1.2 : 0.55;
            const awkPen = 5.5 + adx * 1.8;
            for (let ci = 0; ci < 5; ci++) {
              const f1 = ci + 1, row = PAIR_SPANS[f1];
              let bestV = 1e18, bestK = 0;
              for (let k = 0; k < 5; k++) {
                const f0 = k + 1;
                let tr;
                if (f1 === f0) tr = samePen;
                else {
                  const df = f1 - f0;
                  if ((df > 0 && sdx > 0) || (df < 0 && sdx < 0)) {
                    const [mn, ideal, comf, reach] = row[f0];
                    if (adx < mn) tr = (mn - adx) * 2.5;
                    else if (adx <= comf) tr = Math.abs(adx - ideal) * 0.16;
                    else if (adx <= reach) { const d = adx - comf; tr = 1.2 + d * d * 1.4; }
                    else tr = 10.0 + (adx - reach) * reachInv;
                  } else if ((f1 === 1 && df < 0 && f0 <= 4) || (f0 === 1 && df > 0 && f1 <= 4)) {
                    tr = thBase + (f1 === 1 ? blkPen : 0);
                  } else tr = awkPen;
                }
                const v = prevDp[k] + tr;
                if (v < bestV) { bestV = v; bestK = k; }
              }
              curDp[ci] = bestV + cands[ci].c; curBk[ci] = bestK;
            }
          }
        } else {
          const dtInv = 0.35 / Math.max(dt, 0.08);
          const fastRep = dt < 0.22 && prevP[0] !== curP[0];
          for (let ci = 0; ci < nc; ci++) {
            const c = cands[ci];
            let bestV = 1e18, bestK = 0;
            for (let k = 0; k < prevCands.length; k++) {
              const sh = Math.abs(c.a - prevCands[k].a);
              let tr = sh > 1.5 ? (sh - 1.5) * dtInv : 0;
              if (fastRep && prevCands[k].f[0] === c.f[0]) tr += 1.4;
              const v = prevDp[k] + tr;
              if (v < bestV) { bestV = v; bestK = k; }
            }
            curDp[ci] = bestV + c.c; curBk[ci] = bestK;
          }
        }
      }
      let mDp = curDp[0];
      for (let ci = 1; ci < nc; ci++) if (curDp[ci] < mDp) mDp = curDp[ci];
      if (mDp > 100) for (let ci = 0; ci < nc; ci++) curDp[ci] -= mDp;
      backCands[e] = cands; backPtr[e] = curBk;
      prevCands = cands; prevDp = curDp; prevP = curP; prevT = t0;
    }

    const chosen = new Array(nEv);
    let bIdx = 0;
    for (let k = 1; k < prevDp.length; k++) if (prevDp[k] < prevDp[bIdx]) bIdx = k;
    for (let e = nEv - 1; e >= 0; e--) {
      chosen[e] = backCands[e][bIdx];
      bIdx = backPtr[e][bIdx] >= 0 ? backPtr[e][bIdx] : 0;
    }
    const strains = new Float64Array(nEv);
    for (let e = 0; e < nEv; e++) {
      const grp = events[e].grp, ch = chosen[e], fSeq = ch.f;
      let tr = 0;
      if (e > 0) {
        const dt = events[e].t - events[e - 1].t;
        if (dt < 0.9) {
          const pGrp = events[e - 1].grp, pch = chosen[e - 1];
          const mid0 = 0.5 * (pGrp[0].pitch + pGrp[pGrp.length - 1].pitch);
          const mid1 = 0.5 * (grp[0].pitch + grp[grp.length - 1].pitch);
          const jump = Math.abs(mid1 - mid0);
          if (jump >= 14 && dt < 0.16) {
            issues.push({
              start: events[e].t, end: grp[0].end,
              pitch: side === 'right' ? grp[grp.length - 1].pitch : grp[0].pitch,
              hand: side, kind: 'rapid_leap', severity: Math.min(1, (jump - 11) / 14),
              message: `${side[0].toUpperCase() + side.slice(1)} leaps ${Math.round(jump)} st in ${Math.round(dt * 1000)} ms`
            });
          }
          const sh = Math.abs(ch.a - pch.a);
          if (sh > 1.5) tr += (sh - 1.5) * (0.35 / Math.max(dt, 0.08));
        }
      }
      strains[e] = ch.c + tr;
      if (grp.length <= fSeq.length) {
        for (let u = 0; u < grp.length; u++) grp[u].finger = fSeq[u];
      } else {
        for (let u = 0; u < grp.length; u++) {
          const fi = Math.round(u * (fSeq.length - 1) / (grp.length - 1));
          grp[u].finger = fSeq[fi];
        }
      }
    }
    return { strains, issues };
  }

  function strainToComfort(strains, issues) {
    if (!strains || !strains.length) return 100;
    let sum = 0;
    for (let i = 0; i < strains.length; i++) sum += strains[i];
    let base = 100 - Math.max(0, sum / strains.length - 0.35) * 14;
    const imp = issues.filter(x => x.kind === 'impossible_stretch').length;
    base -= Math.min(18, imp * 4.5);
    return Math.round(Math.max(12, Math.min(100, base)));
  }

  function planFingering(notes, forceAssign = false, handSpan = '9th') {
    if (!notes || !notes.length) {
      return { comfort: 100, left_comfort: 100, right_comfort: 100, label: 'Comfortable', issues: [] };
    }
    const spanScale = HAND_SPAN_SCALE[handSpan] || 1.0;
    const ordered = notes.filter(n => !n._deleted).slice().sort((a, b) => a.start - b.start || a.pitch - b.pitch);
    const saved = !forceAssign ? ordered.map(n => n.finger) : null;
    const byH = { left: [], right: [] };
    for (const n of ordered) {
      const h = (n.hand === 'left' || n.hand === 'right') ? n.hand : (n.pitch < 60 ? 'left' : 'right');
      byH[h].push(n);
    }
    const cache = new Map();
    const L = solveHandFingering(byH.left, 'left', cache, spanScale);
    const R = solveHandFingering(byH.right, 'right', cache, spanScale);
    if (saved) {
      for (let i = 0; i < ordered.length; i++) {
        if (saved[i] >= 1 && saved[i] <= 5) ordered[i].finger = saved[i];
      }
    }
    const cross = [];
    for (let i = 0; i < ordered.length;) {
      const t0 = ordered[i].start;
      let j = i + 1;
      while (j < ordered.length && ordered[j].start - t0 <= 0.045) j++;
      let maxL = -1, minR = 999;
      for (let k = i; k < j; k++) {
        const nk = ordered[k];
        if (nk.hand === 'left' && nk.pitch > maxL) maxL = nk.pitch;
        else if (nk.hand === 'right' && nk.pitch < minR) minR = nk.pitch;
      }
      if (maxL >= 0 && minR < 999 && maxL - minR >= 4) {
        cross.push({
          start: t0, end: ordered[i].end, pitch: maxL, hand: 'both', kind: 'hand_crossing',
          severity: Math.min(1, (maxL - minR) / 12),
          message: `Hands cross by ${maxL - minR} semitones`
        });
      }
      i = j;
    }
    const lComf = strainToComfort(L.strains, L.issues);
    const rComf = strainToComfort(R.strains, R.issues);
    const allStrains = new Float64Array(L.strains.length + R.strains.length);
    allStrains.set(L.strains, 0);
    allStrains.set(R.strains, L.strains.length);
    const allIssues = L.issues.concat(R.issues);
    let comfort = strainToComfort(allStrains, allIssues);
    if (cross.length) comfort = Math.max(12, comfort - Math.min(8, cross.length));
    const label = comfort >= 82 ? 'Comfortable' : (comfort >= 65 ? 'Moderate' : (comfort >= 48 ? 'Challenging' : 'Very demanding'));
    const issues = allIssues.concat(cross).sort((a, b) => b.severity - a.severity || a.start - b.start).slice(0, 12);
    return { comfort, left_comfort: lComf, right_comfort: rComf, label, issues };
  }

  root.Waterfall = {
    LO, HI, WHITE_INDEX, WHITE_COUNT, isBlack,
    buildKeyRects, escHtml, mmss, mmssFloor, computeRings, lowerBoundStart, compare,
    activePitchRange, simplifyNotes, findSimilarNotes, planFingering
  };
})(window);
