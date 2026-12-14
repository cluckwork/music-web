(() => {
  'use strict';

  // ── Themes ────────────────────────────────────────────────────────────────
  // One palette per theme. site.css carries the same names for the pages; these
  // values are what the canvases draw with (the player's waterfall and the home stage).
  // right / left are the two hands. Which colour means which hand differs by theme (Sapphire has blue on the
  // right hand, Swiss has no colour at all), so any sentence about it comes from HAND_WORDS below.
  const THEMES = {
    atelier: {
      id: 'atelier', label: 'Atelier', desc: 'Warm paper', dark: false, paper: '#FAF7F2',
      stageTop: '#F9F5EE', stageBottom: '#F1EADF',
      lane: 'rgba(34, 39, 51, 0.065)', barLine: 'rgba(34, 39, 51, 0.10)', label: 'rgba(72, 80, 94, 0.85)',
      chord: '#8F5519',
      right: '#C98A3E', right2: '#A0661F', rightGlow: 'rgba(201, 138, 62, 0.34)',
      left: '#5593B4', left2: '#2F6C8C', leftGlow: 'rgba(85, 147, 180, 0.34)',
      ok: '#328D62', extra: '#C4504A', miss: '#7C8491', none: '#A4AAB5',
      hitLine: '#8F5519', pedal: '#C98A3E', wait: '#E7B45A',
      ivory: '#FFFEFB', ivoryLow: '#F1EBE1', ivoryLine: '#D9D0C1', ebony: '#2B303B', ebonyHi: '#474D5A',
      keyText: '#636A78', keycap: 'rgba(34, 39, 51, 0.09)', keycapText: '#3B4250',
      noteText: '#10131A', onNote: '#FFFFFF', badge: 'rgba(30, 24, 14, 0.46)', select: '#222733',
      veil: 'rgba(250, 247, 242, 0.74)', count: '#8F5519'
    },
    midnight: {
      id: 'midnight', label: 'Midnight', desc: 'Warm dark', dark: true, paper: '#111318',
      stageTop: '#12151C', stageBottom: '#0C0E13',
      lane: 'rgba(255, 255, 255, 0.05)', barLine: 'rgba(255, 255, 255, 0.085)', label: 'rgba(214, 219, 230, 0.56)',
      chord: '#E2B26C',
      right: '#DBA85C', right2: '#A9772E', rightGlow: 'rgba(219, 168, 92, 0.46)',
      left: '#72AFD2', left2: '#3F7FA3', leftGlow: 'rgba(114, 175, 210, 0.46)',
      ok: '#63C596', extra: '#EC7A75', miss: '#8B91A0', none: '#B4B8C3',
      hitLine: '#F0D9B0', pedal: '#E2B26C', wait: '#F2CB82',
      ivory: '#F4F1EA', ivoryLow: '#DCD7CC', ivoryLine: '#B9B3A6', ebony: '#15171D', ebonyHi: '#2E323C',
      keyText: '#5C6270', keycap: 'rgba(20, 24, 34, 0.11)', keycapText: '#2B3140',
      noteText: '#17120A', onNote: '#FFFFFF', badge: 'rgba(8, 10, 15, 0.50)', select: '#FFFFFF',
      veil: 'rgba(10, 12, 17, 0.62)', count: '#F2CB82'
    },
    sapphire: {
      id: 'sapphire', label: 'Sapphire', desc: 'Cool dark', dark: true, paper: '#0A111E',
      stageTop: '#0B1424', stageBottom: '#070C17',
      lane: 'rgba(148, 194, 255, 0.06)', barLine: 'rgba(148, 194, 255, 0.10)', label: 'rgba(190, 208, 232, 0.60)',
      chord: '#8AD3F5',
      right: '#5BC0EE', right2: '#2582B4', rightGlow: 'rgba(91, 192, 238, 0.48)',
      left: '#E8956F', left2: '#B25F3B', leftGlow: 'rgba(232, 149, 111, 0.46)',
      ok: '#4FCDA3', extra: '#F07C7C', miss: '#8792A8', none: '#B5BECD',
      hitLine: '#D4EFFC', pedal: '#5BC0EE', wait: '#FFD58A',
      ivory: '#F2F6FB', ivoryLow: '#D6DEEA', ivoryLine: '#B1BCCD', ebony: '#0E1626', ebonyHi: '#26324A',
      keyText: '#566178', keycap: 'rgba(14, 22, 38, 0.11)', keycapText: '#22304A',
      noteText: '#06131D', onNote: '#FFFFFF', badge: 'rgba(4, 10, 20, 0.52)', select: '#FFFFFF',
      veil: 'rgba(6, 11, 21, 0.62)', count: '#FFD58A'
    },
    swiss: {
      id: 'swiss', label: 'Swiss', desc: 'Monochrome', dark: true, paper: '#0D0D0F',
      stageTop: '#101012', stageBottom: '#09090A',
      lane: 'rgba(255, 255, 255, 0.055)', barLine: 'rgba(255, 255, 255, 0.10)', label: 'rgba(225, 225, 232, 0.56)',
      chord: '#F5F5F7',
      right: '#E6E6EA', right2: '#A3A4AD', rightGlow: 'rgba(240, 240, 244, 0.36)',
      left: '#8D8F9A', left2: '#5A5C66', leftGlow: 'rgba(141, 143, 154, 0.38)',
      ok: '#5BC289', extra: '#E15249', miss: '#777982', none: '#B9BCC6',
      hitLine: '#FFFFFF', pedal: '#E6E6EA', wait: '#FFD68C',
      ivory: '#F5F5F7', ivoryLow: '#D9D9DE', ivoryLine: '#B4B4BB', ebony: '#141416', ebonyHi: '#2C2C31',
      keyText: '#52525A', keycap: 'rgba(16, 16, 20, 0.11)', keycapText: '#26262B',
      noteText: '#0D0D0F', onNote: '#0D0D0F', badge: 'rgba(255, 255, 255, 0.70)', select: '#FFFFFF',
      veil: 'rgba(8, 8, 10, 0.64)', count: '#FFFFFF'
    }
  };

  const THEME_ORDER = ['atelier', 'midnight', 'sapphire', 'swiss'];
  const DEFAULT_THEME = 'atelier';
  const DEFAULT_DARK = 'midnight';
  const DESIGN_REV = '2';   // the 2026-11 redesign starts everyone on the light theme once

  try {
    if (localStorage.getItem('studioDesign') !== DESIGN_REV) {
      localStorage.removeItem('studioTheme');
      localStorage.setItem('studioDesign', DESIGN_REV);
    }
  } catch (e) {}

  function normalizeTheme(name) {
    if (name === 'studio') return 'midnight';
    if (name === 'neon') return 'sapphire';
    return THEMES[name] ? name : DEFAULT_THEME;
  }

  // What to say about the colours of the two hands, per theme. Keep in step with right / left in THEMES.
  const HAND_WORDS = {
    atelier: 'Amber is the right hand, blue is the left.',
    midnight: 'Amber is the right hand, blue is the left.',
    sapphire: 'Blue is the right hand, orange is the left.',
    swiss: 'The lighter notes are the right hand, the darker ones the left.'
  };
  function handWords(name) { return HAND_WORDS[normalizeTheme(name || getTheme())] || HAND_WORDS[DEFAULT_THEME]; }

  // The theme on screen, and the dark one last used, are kept here as well: storage can be blocked.
  let current = null;
  let lastDark = null;

  function getTheme() {
    if (current) return current;
    try {
      return normalizeTheme(localStorage.getItem('studioTheme') || DEFAULT_THEME);
    } catch (e) {
      return DEFAULT_THEME;
    }
  }

  function getThemeTokens(name) {
    return THEMES[normalizeTheme(name || getTheme())] || THEMES[DEFAULT_THEME];
  }

  function applyThemeToDOM(name) {
    const t = normalizeTheme(name);
    current = t;
    if (THEMES[t].dark) lastDark = t;
    document.documentElement.dataset.theme = t;
    if (document.body) {
      for (const id of THEME_ORDER) document.body.classList.remove('theme-' + id);
      document.body.classList.remove('theme-studio', 'theme-neon');
      document.body.classList.add('theme-' + t);
      document.body.dataset.theme = t;
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEMES[t].paper);
    return t;
  }

  function syncThemeControls(t) {
    document.querySelectorAll('[data-theme-seg]').forEach(seg => {
      seg.querySelectorAll('button[data-theme]').forEach(btn => {
        btn.setAttribute('aria-pressed', String(normalizeTheme(btn.dataset.theme) === t));
      });
    });
    document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
      const dark = THEMES[t].dark;
      btn.setAttribute('aria-pressed', String(dark));
      btn.setAttribute('aria-label', dark ? 'Switch to the light theme' : 'Switch to the dark theme');
      btn.title = dark ? 'Light theme' : 'Dark theme';
    });
  }

  function setTheme(name, opts = {}) {
    const t = applyThemeToDOM(name);
    if (!opts.skipSave) {
      try {
        localStorage.setItem('studioTheme', t);
        if (THEMES[t].dark) localStorage.setItem('studioDark', t);
      } catch (e) {}
    }
    syncThemeControls(t);
    window.dispatchEvent(new CustomEvent('studio-theme-change', { detail: { theme: t, tokens: THEMES[t] } }));
    return t;
  }

  function bindThemeSeg(segEl) {
    if (!segEl) return;
    segEl.setAttribute('data-theme-seg', '1');
    segEl.addEventListener('click', e => {
      const btn = e.target.closest('button[data-theme]');
      if (!btn) return;
      setTheme(btn.dataset.theme);
    });
    syncThemeControls(getTheme());
  }

  // The sun/moon button: light theme <-> the dark theme last used.
  function bindThemeToggle(btn) {
    if (!btn) return;
    btn.setAttribute('data-theme-toggle', '1');
    btn.addEventListener('click', () => {
      if (THEMES[getTheme()].dark) return setTheme(DEFAULT_THEME);
      let dark = lastDark || DEFAULT_DARK;
      try { dark = localStorage.getItem('studioDark') || dark; } catch (e) {}
      setTheme(THEMES[dark] && THEMES[dark].dark ? dark : DEFAULT_DARK);
    });
    syncThemeControls(getTheme());
  }

  applyThemeToDOM(getTheme());
  window.addEventListener('storage', e => {
    if (e.key === 'studioTheme' && e.newValue) setTheme(e.newValue, { skipSave: true });
  });

  // ── Icons ─────────────────────────────────────────────────────────────────
  // One small set, drawn on a 24 grid with a 1.75 stroke. Pages use
  //   <svg class="ic" aria-hidden="true"><use href="#i-NAME"/></svg>
  const ICONS = {
    play: '<path d="M8 5.2v13.6a.6.6 0 0 0 .92.5l10.4-6.8a.6.6 0 0 0 0-1L8.92 4.7a.6.6 0 0 0-.92.5z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
    'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'arrow-left': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    'chevron-down': '<path d="M6 9l6 6 6-6"/>',
    'chevron-left': '<path d="M15 6l-6 6 6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    link: '<path d="M10.2 13.8a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.1 1.1"/><path d="M13.8 10.2a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1.1-1.1"/>',
    paperclip: '<path d="M20 11.4l-8.3 8.3a5 5 0 0 1-7.07-7.07l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.5 8.5a1.8 1.8 0 0 1-2.55-2.55l7.7-7.7"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>',
    search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15.2 15.2L20 20"/>',
    sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/>',
    moon: '<path d="M20 14.2A8 8 0 0 1 9.8 4a7.2 7.2 0 1 0 10.2 10.2z"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    list: '<path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.2 6.5h.01M4.2 12h.01M4.2 17.5h.01"/>',
    sliders: '<path d="M4 7.5h9M18 7.5h2M4 16.5h3M12 16.5h8"/><circle cx="15.5" cy="7.5" r="2.4"/><circle cx="9.5" cy="16.5" r="2.4"/>',
    keyboard: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h.01M11 10h.01M15 10h.01M17.5 10h.01M8 14h8"/>',
    piano: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M8.2 5v8M12 5v8M15.8 5v8M8.2 13v6M15.8 13v6"/>',
    maximize: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    minimize: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    sidebar: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M9 4.5v15"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.3c-.75.42-1.2.95-1.2 1.8M12 16.8h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6h.01"/>',
    repeat: '<path d="M17 3.5l3 3-3 3"/><path d="M4 11.5v-2a3 3 0 0 1 3-3h13"/><path d="M7 20.5l-3-3 3-3"/><path d="M20 12.5v2a3 3 0 0 1-3 3H4"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
    music: '<path d="M9 18V5.5l11-2V16"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.2l5-3v9.6l-5-3z"/>',
    wave: '<path d="M3 12h1.5M7.5 8v8M12 4.5v15M16.5 9v6M21 12h-1.5"/>',
    layers: '<path d="M12 3.5l9 4.7-9 4.7-9-4.7z"/><path d="M3 13l9 4.7 9-4.7"/>',
    hands: '<path d="M4 13.5V9a1.6 1.6 0 0 1 3.2 0v3M7.2 11.5V7.2a1.6 1.6 0 0 1 3.2 0V12"/><path d="M4 13.5c0 4 2 6.5 5.2 6.5 2.4 0 3.9-1.2 4.6-3.2"/><path d="M20 13.5V9a1.6 1.6 0 0 0-3.2 0v3M16.8 11.5V7.2a1.6 1.6 0 0 0-3.2 0V12"/>',
    metronome: '<path d="M8 20.5h8L13.6 4h-3.2z"/><path d="M12 16.5l5.5-9"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
    eye: '<path d="M2.5 12s3.5-6.8 9.5-6.8 9.5 6.8 9.5 6.8-3.5 6.8-9.5 6.8S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    star: '<path d="M12 3.6l2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.8l5.9-.8z"/>',
    sheet: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9.5 12h5M9.5 15h5M9.5 18h3"/>',
    laptop: '<path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2V15h-15z"/><path d="M2.5 18.5h19"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5"/><path d="M15.5 8.5V6.5A2.5 2.5 0 0 0 13 4H6.5A2.5 2.5 0 0 0 4 6.5V13a2.5 2.5 0 0 0 2.5 2.5h2"/>',
    open: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    sparkle: '<path d="M12 3.5l1.9 5.1L19 10.5l-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/><path d="M18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    gauge: '<path d="M4.5 16.5a8 8 0 1 1 15 0"/><path d="M12 13l3.5-4.5"/>',
    volume: '<path d="M4 9.5v5h3.5l4.5 4V5.5l-4.5 4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',
    record: '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="3.6" fill="currentColor" stroke="none"/>',
    tag: '<path d="M4 4.5h7.2l8.3 8.3a1.6 1.6 0 0 1 0 2.26l-4.44 4.44a1.6 1.6 0 0 1-2.26 0L4.5 11.2z"/><path d="M8.2 8.2h.01"/>'
  };

  function icon(name, cls) {
    return `<svg class="ic${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  }

  function injectSprite() {
    if (document.getElementById('studioSprite')) return;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.id = 'studioSprite';
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    svg.innerHTML = Object.keys(ICONS).map(k =>
      `<symbol id="i-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</symbol>`
    ).join('');
    (document.body || document.documentElement).appendChild(svg);
  }
  injectSprite();

  // ── Small helpers ─────────────────────────────────────────────────────────
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function mmss(s) {
    s = Math.max(0, Math.round(Number(s) || 0));
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m + ':' + (sec < 10 ? '0' : '') + sec;
  }

  // "C# minor" -> "C♯ minor", "Db major" -> "D♭ major": the way a score writes it.
  function prettyKey(k) {
    return String(k == null ? '' : k).replace(/\b([A-G])#/g, '$1♯').replace(/\b([A-G])b(?=\s|$)/g, '$1♭');
  }

  function sentence(s) {
    s = String(s || '').trim();
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  // A message the engine wrote ("that kind of file is not supported"), shown as a sentence.
  function asSentence(s) { s = sentence(s); return s && !/[.!?…]$/.test(s) ? s + '.' : s; }

  // The engine reports progress in its own shorthand ("tracking neural beats & downbeats"). The pages say the
  // same thing in plain words. A line they do not know falls back to the step it belongs to, then to the line itself.
  const PROGRESS_WORDS = [
    [/^starting/, 'Getting ready'],
    [/^loading( song)? audio/, 'Loading the sound'],
    [/^importing midi/, 'Reading the MIDI file'],
    [/^detecting/, 'Checking what kind of recording it is'],
    [/^separating/, 'Separating the instruments'],
    [/^isolating piano/, 'Separating the piano from the rest'],
    [/^piano isolated/, 'The piano is separated'],
    [/^tracking neural beats/, 'Finding the beat'],
    [/^transcribing instruments/, 'Writing down each instrument'],
    [/^decoding harmonic/, 'Finding the chords and the tune'],
    [/^arranging/, 'Arranging it for two hands'],
    [/^finishing piano cover/, 'Finishing the piano arrangement'],
    [/^listening/, 'Listening for the notes'],
    [/^checking piano tuning/, 'Checking the piano’s tuning'],
    [/^choosing left/, 'Working out which hand plays what'],
    [/^hands from cache/, 'Hands already found in the video'],
    [/^checking video for hands/, 'Looking for hands in the video'],
    [/^tracking hands/, 'Following the hands in the video'],
    [/^hands tracked/, 'Hands found in the video'],
    [/^static picture/, 'No moving hands in the video'],
    [/^no hands seen/, 'No hands to follow in the video'],
    [/^finished/, 'Finished']
  ];
  const STAGE_WORDS = {
    loading: 'Loading the sound', separating: 'Separating the instruments', listening: 'Listening for the notes',
    tuning: 'Checking the piano’s tuning', tracking: 'Looking at the hands in the video',
    hands: 'Working out which hand plays what', arrange: 'Arranging it for two hands', done: 'Finished'
  };
  function progressLine(job) {
    const raw = String((job && job.detail) || '').trim();
    const d = raw.toLowerCase();
    for (const [re, words] of PROGRESS_WORDS) if (re.test(d)) return words;
    return STAGE_WORDS[job && job.stage] || sentence(raw);
  }

  // Range inputs show how far along they are: --p drives the filled part of the track.
  function paintRange(el) {
    if (!el) return;
    const min = Number(el.min || 0), max = Number(el.max || 100);
    const v = Number(el.value || 0);
    const p = max > min ? ((v - min) / (max - min)) * 100 : 0;
    el.style.setProperty('--p', Math.max(0, Math.min(100, p)).toFixed(2) + '%');
  }
  function bindRanges(root) {
    const scope = root || document;
    scope.querySelectorAll('input[type="range"]').forEach(paintRange);
    if (!bindRanges.bound) {
      bindRanges.bound = true;
      document.addEventListener('input', e => {
        if (e.target && e.target.matches && e.target.matches('input[type="range"]')) paintRange(e.target);
      });
    }
  }

  // Let go of keyboard focus (used after something closes that was opened with the mouse).
  function dropFocus() {
    const el = document.activeElement;
    if (el && el !== document.body && el.blur) el.blur();
  }

  // A dialog: backdrop click and Escape close it. Focus returns to what opened it when that was done from the
  // keyboard. After a mouse click it is let go instead, so a page that listens for keys (in the player Space
  // plays and the letters are piano keys) is not left with a focused button swallowing them.
  function bindDialog(backdropEl, opts = {}) {
    if (!backdropEl) return { open() {}, close() {} };
    let opener = null;
    const close = () => {
      if (backdropEl.hidden) return;
      backdropEl.hidden = true;
      if (opener && opener.focus && document.contains(opener)) opener.focus();
      else dropFocus();
      opener = null;
    };
    const open = (from, byKeyboard = true) => {
      opener = byKeyboard ? (from || document.activeElement) : null;
      backdropEl.hidden = false;
      const card = backdropEl.querySelector('.modal-card');
      const first = backdropEl.querySelector('[data-autofocus], button, [href], input');
      if (first) first.focus({ preventScroll: true });
      if (card) card.scrollTop = 0;
    };
    backdropEl.addEventListener('click', e => { if (e.target === backdropEl) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !backdropEl.hidden) { e.stopPropagation(); close(); } }, true);
    for (const el of (opts.closers || [])) if (el) el.addEventListener('click', close);
    for (const el of (opts.openers || [])) if (el) el.addEventListener('click', e => open(el, e.detail === 0));
    return { open, close };
  }

  // 8: Tab stays inside whatever dialog is open (anything marked .modal-backdrop or data-modal).
  document.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const dialogs = document.querySelectorAll('.modal-backdrop:not([hidden]), [data-modal]:not([hidden])');
    const open = dialogs[dialogs.length - 1];
    if (!open) return;
    const items = [...open.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter(el => el.getClientRects().length > 0);
    if (!items.length) { e.preventDefault(); return; }
    const first = items[0], last = items[items.length - 1];
    if (!open.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // A menu (role="menu") answers to the keys a menu promises: Down and Up move through its items, Home and End go
  // to the first and the last, and Down or Up on the button of an open menu goes into it.
  function menuItems(menu) {
    return [...menu.querySelectorAll('[role^="menuitem"]')].filter(el => !el.disabled && el.getClientRects().length > 0);
  }
  // Opened from the keyboard, a menu takes the focus: on the choice in use if it has one, otherwise on its first item.
  function focusMenu(menu) {
    const items = menuItems(menu);
    const to = items.find(el => el.getAttribute('role') === 'menuitemradio' && el.getAttribute('aria-checked') === 'true') || items[0];
    if (to) to.focus();
  }
  document.addEventListener('keydown', e => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || !e.target.closest) return;
    const btn = e.target.closest('[aria-haspopup="menu"][aria-expanded="true"]');
    const menu = btn ? btn.nextElementSibling : e.target.closest('[role="menu"]');
    if (!menu || menu.hidden || menu.getAttribute('role') !== 'menu') return;
    const items = menuItems(menu), i = items.indexOf(e.target), last = items.length - 1;
    if (!items.length) return;
    e.preventDefault();
    items[e.key === 'Home' ? 0 : e.key === 'End' ? last : e.key === 'ArrowDown' ? (i < last ? i + 1 : 0) : (i > 0 ? i - 1 : last)].focus();
  });

  // ── Library ───────────────────────────────────────────────────────────────
  // The list of songs, on the home page (a section) and in the player (a side drawer).
  function createLibraryController(opts) {
    const API = opts.api || '';
    const storageKey = opts.storageKey || 'studioLibOpen';
    const defaultOpen = opts.defaultOpen !== undefined ? opts.defaultOpen : true;
    const isMobile = () => window.matchMedia('(max-width: 960px)').matches;
    const activeClip = opts.activeClip || '';

    let online = null;
    let timer = null;
    let reqSeq = 0;
    let inflight = null;
    let latestMine = [];
    let latestDemo = [];
    let libFilterVal = 'all';
    let libSortVal = 'recent';
    const lastHtml = { mine: null, demo: null };
    let clipTags = {};
    try { clipTags = JSON.parse(localStorage.getItem('clipTags') || '{}') || {}; } catch (e) {}

    const TAG_ORDER = ['', 'learning', 'mastered', 'fav'];
    const TAG_LABELS = { '': 'Add a tag', learning: 'Learning', mastered: 'Mastered', fav: 'Favourite' };
    const SORT_LABELS = { recent: 'Newest', hard: 'Hardest', easy: 'Easiest', bpm: 'Fastest', title: 'Title' };

    function saveTags() {
      try { localStorage.setItem('clipTags', JSON.stringify(clipTags)); } catch (e) {}
    }

    function readOpenState() {
      if (isMobile()) return false;
      try {
        const v = localStorage.getItem(storageKey);
        if (v === '1') return true;
        if (v === '0') return false;
      } catch (e) {}
      return defaultOpen;
    }

    function setRailOpen(open, persist = true) {
      if (!opts.railEl) return;
      if (isMobile()) {
        opts.railEl.classList.toggle('mobile-open', !!open);
        if (opts.backdropEl) opts.backdropEl.hidden = !open;
      } else {
        opts.railEl.classList.toggle('collapsed', !open);
        if (opts.backdropEl) opts.backdropEl.hidden = true;
        if (persist) {
          try { localStorage.setItem(storageKey, open ? '1' : '0'); } catch (e) {}
        }
      }
      opts.railEl.inert = !open;     // closed: out of the Tab order and the accessibility tree, at every width
      if (opts.toggleBtns) {
        for (const btn of opts.toggleBtns) {
          if (btn) btn.setAttribute('aria-expanded', String(!!open));
        }
      }
    }

    function isRailOpen() {
      if (!opts.railEl) return false;
      return isMobile()
        ? opts.railEl.classList.contains('mobile-open')
        : !opts.railEl.classList.contains('collapsed');
    }

    if (opts.railEl) {
      setRailOpen(readOpenState(), false);
      window.addEventListener('resize', () => {
        if (!isMobile() && opts.backdropEl) opts.backdropEl.hidden = true;
        opts.railEl.inert = !isRailOpen();      // the same list can be open on a wide window and closed on a narrow one
      });
    }
    if (opts.toggleBtns) {
      for (const btn of opts.toggleBtns) {
        if (btn) btn.addEventListener('click', e => {
          const fromInside = opts.railEl && opts.railEl.contains(document.activeElement);
          setRailOpen(!isRailOpen(), true);
          // closed from the keyboard while focus was in the list: give focus to the button that opens it again
          if (e.detail === 0 && fromInside && !isRailOpen() && opts.toggleBtns[0]) opts.toggleBtns[0].focus();
        });
      }
    }
    if (opts.backdropEl) {
      opts.backdropEl.addEventListener('click', () => setRailOpen(false, false));
    }

    if (opts.filterSegEl) {
      opts.filterSegEl.addEventListener('click', e => {
        const b = e.target.closest('button[data-filter]');
        if (!b) return;
        libFilterVal = b.dataset.filter;
        for (const btn of opts.filterSegEl.querySelectorAll('button')) {
          btn.setAttribute('aria-pressed', String(btn === b));
        }
        renderMine();
      });
    }

    if (opts.sortBtnEl && opts.sortMenuEl) {
      opts.sortBtnEl.onclick = e => {
        e.stopPropagation();
        const open = opts.sortMenuEl.hidden;
        opts.sortMenuEl.hidden = !open;
        opts.sortBtnEl.setAttribute('aria-expanded', String(open));
        if (open && e.detail === 0) focusMenu(opts.sortMenuEl);     // opened from the keyboard: on to the order in use
      };
      opts.sortMenuEl.addEventListener('click', e => {
        const b = e.target.closest('button[data-sort]');
        if (!b) return;
        libSortVal = b.dataset.sort;
        if (opts.sortLblEl) opts.sortLblEl.textContent = SORT_LABELS[libSortVal] || SORT_LABELS.recent;
        for (const item of opts.sortMenuEl.querySelectorAll('button')) {
          item.setAttribute('aria-checked', String(item === b));
        }
        opts.sortMenuEl.hidden = true;
        opts.sortBtnEl.setAttribute('aria-expanded', 'false');
        if (e.detail === 0) opts.sortBtnEl.focus();                 // chosen from the keyboard: back on the button
        renderMine();
      });
      document.addEventListener('click', e => {
        if (!e.target.closest('.sort-wrap')) {
          opts.sortMenuEl.hidden = true;
          opts.sortBtnEl.setAttribute('aria-expanded', 'false');
        }
      });
      document.addEventListener('focusin', e => {                  // and so does the focus leaving it
        if (!opts.sortMenuEl.hidden && !e.target.closest('.sort-wrap')) {
          opts.sortMenuEl.hidden = true;
          opts.sortBtnEl.setAttribute('aria-expanded', 'false');
        }
      });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !opts.sortMenuEl.hidden) {
          opts.sortMenuEl.hidden = true;
          opts.sortBtnEl.setAttribute('aria-expanded', 'false');
          opts.sortBtnEl.focus();
        }
      });
    }

    if (opts.searchEl) {
      opts.searchEl.addEventListener('input', renderMine);
    }

    // Cards or rows: a choice the home page offers, remembered between visits.
    function setView(v, persist = true) {
      const view = v === 'list' ? 'list' : 'grid';
      for (const el of [opts.mineEl, opts.demoEl]) {
        if (el) { el.classList.toggle('is-list', view === 'list'); el.classList.toggle('is-grid', view === 'grid'); }
      }
      if (opts.viewSegEl) {
        for (const b of opts.viewSegEl.querySelectorAll('button[data-view]')) {
          b.setAttribute('aria-pressed', String(b.dataset.view === view));
        }
      }
      if (persist) { try { localStorage.setItem('studioLibView', view); } catch (e) {} }
    }
    if (opts.viewSegEl) {
      let saved = 'grid';
      try { saved = localStorage.getItem('studioLibView') || 'grid'; } catch (e) {}
      setView(saved, false);
      opts.viewSegEl.addEventListener('click', e => {
        const b = e.target.closest('button[data-view]');
        if (b) setView(b.dataset.view);
      });
    }

    let confirmResolver = null;
    let confirmOpener = null;
    function askConfirm(title, body, byKeyboard = true) {
      if (!opts.confirmModal || !opts.confirmModal.backdropEl) return Promise.resolve(true);
      confirmOpener = byKeyboard ? document.activeElement : null;
      opts.confirmModal.titleEl.textContent = title;
      opts.confirmModal.bodyEl.textContent = body;
      opts.confirmModal.backdropEl.hidden = false;
      opts.confirmModal.cancelEl.focus();
      return new Promise(res => { confirmResolver = res; });
    }
    function closeConfirm(ans) {
      if (!opts.confirmModal || !opts.confirmModal.backdropEl) return;
      opts.confirmModal.backdropEl.hidden = true;
      if (confirmOpener && confirmOpener.focus && document.contains(confirmOpener)) confirmOpener.focus();
      else dropFocus();
      confirmOpener = null;
      if (confirmResolver) { confirmResolver(ans); confirmResolver = null; }
    }
    if (opts.confirmModal && opts.confirmModal.backdropEl) {
      opts.confirmModal.cancelEl.onclick = () => closeConfirm(false);
      opts.confirmModal.okEl.onclick = () => closeConfirm(true);
      opts.confirmModal.backdropEl.addEventListener('click', e => {
        if (e.target === opts.confirmModal.backdropEl) closeConfirm(false);
      });
      document.addEventListener('keydown', e => {
        if (!opts.confirmModal.backdropEl.hidden && e.key === 'Escape') closeConfirm(false);
      });
    }

    function sourceTag(c) {
      if (c.arranged || c.hands_from === 'arranged') return ['Piano cover', 'tag-accent'];
      if (c.hands_from === 'video') return ['Hands from video', 'tag-lh'];
      if (c.hands_from === 'midi' || (!c.hands_from && c.midi_only)) return ['From MIDI', ''];
      if (c.hands_from) return ['From the sound', ''];
      return null;
    }

    function levelDots(n) {
      n = Math.max(0, Math.min(5, Number(n) || 0));
      let dots = '';
      for (let i = 1; i <= 5; i++) dots += `<i${i <= n ? ' class="on"' : ''}></i>`;
      return `<span class="level" role="img" aria-label="Difficulty ${n} of 5" title="Difficulty ${n} of 5">${dots}</span>`;
    }

    function removeBtn(c, verb) {
      return `<button type="button" class="remove" data-name="${escHtml(c.name)}" aria-label="${verb} ${escHtml(c.title)}" title="${verb}">${icon('x')}</button>`;
    }

    function bar(pct, label) {
      return pct != null
        ? `<span class="prog" role="progressbar" aria-label="${escHtml(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Number(pct)}"><span style="width:${Math.max(2, Math.min(100, Number(pct)))}%"></span></span>`
        : '<span class="prog is-wait" aria-hidden="true"><span></span></span>';
    }

    function masterySummary(clipName) {
      try {
        const raw = localStorage.getItem('mastery:' + clipName);
        if (!raw) return null;
        const m = JSON.parse(raw);
        const vals = Object.values(m || {});
        if (!vals.length) return null;
        let mastered = 0, sumPct = 0;
        for (const v of vals) {
          let pct = 0;
          if (v && typeof v === 'object') {
            if (v.ok != null || v.miss != null) {
              const tot = Math.max(1, Number(v.ok || 0) + Number(v.miss || 0));
              pct = 100 * Number(v.ok || 0) / tot;
            } else {
              pct = Number(v.pct || 0);
            }
          } else {
            pct = Number(v || 0);
          }
          sumPct += Math.max(0, Math.min(100, pct));
          if (pct >= 88) mastered++;
        }
        const avg = Math.round(sumPct / vals.length);
        return { practiced: vals.length, mastered, avg };
      } catch (e) { return null; }
    }

    function rowHtml(c) {
      const link = c.href || `player.html?clip=${encodeURIComponent(c.name)}`;
      const isActive = activeClip && activeClip === c.name;
      const curAttr = isActive ? ' aria-current="page"' : '';      // the open song: said to screen readers, not only shown in colour
      const cls = s => `song${isActive ? ' is-active' : ''}${s ? ' ' + s : ''}`;
      const title = `<span class="title">${escHtml(c.title)}</span>`;

      if (c.state === 'done') {
        const marks = [];
        if (c.bpm) marks.push(`<span class="mk"><b>${Math.round(Number(c.bpm))}</b> bpm</span>`);
        if (c.key) marks.push(`<span class="mk">${escHtml(prettyKey(c.key))}</span>`);
        if (c.seconds) marks.push(`<span class="mk">${mmss(Number(c.seconds))}</span>`);
        if (c.difficulty_stars) marks.push(levelDots(c.difficulty_stars));
        const mast = masterySummary(c.name);
        const mastHtml = mast
          ? `<span class="song-mastery" title="Practised ${mast.practiced} ${mast.practiced === 1 ? 'bar' : 'bars'} · ${mast.avg}% avg mastery" aria-label="${mast.avg}% mastery across ${mast.practiced} practised bars"><span style="width:${Math.max(4, Math.min(100, mast.avg))}%"></span></span>`
          : '';
        const src = sourceTag(c);
        const srcHtml = src ? `<span class="tag ${src[1]}">${src[0]}</span>` : '';
        const tag = clipTags[c.name] || '';
        const tagBtn = (c.kind === 'mine' || c.kind === 'cloud')
          ? `<button type="button" class="tagbtn" data-clip="${escHtml(c.name)}" data-tag="${escHtml(tag)}" title="Change the tag: learning, mastered, favourite, none">${tag === 'fav' ? icon('star') : ''}${escHtml(TAG_LABELS[tag] || TAG_LABELS[''])}</button>`
          : '';
        const foot = (srcHtml || tagBtn) ? `<div class="song-foot">${srcHtml}${tagBtn}</div>` : '';
        return `<li class="${cls()}"><a class="${'clip'}"${curAttr} data-clip="${escHtml(c.name)}" href="${link}">${title}<span class="meta">${marks.join('')}</span>${mastHtml}</a>${foot}${(c.kind === 'mine' || c.kind === 'cloud') ? removeBtn(c, 'Remove') : ''}</li>`;
      }
      if (c.state === 'failed') {
        const retryHtml = (c.kind === 'mine')
          ? `<div class="song-foot"><button type="button" class="btn btn-sm retry-btn" data-clip="${escHtml(c.name)}">Retry</button></div>`
          : '';
        return `<li class="${cls('is-failed')}"><div class="clip failed">${title}<span class="meta"><span class="tag tag-bad">Didn’t work</span></span><span class="song-note">${escHtml(c.error ? asSentence(c.error) : 'The engine could not transcribe this one.')}</span></div>${retryHtml}${removeBtn(c, 'Remove')}</li>`;
      }
      if (c.state === 'fetching') {
        const pct = c.pct != null ? ' ' + Number(c.pct) + '%' : '';
        const detailHtml = c.detail ? `<span class="song-note">${escHtml(c.detail)}</span>` : '';
        return `<li class="${cls('is-busy')}"><div class="clip busy">${title}<span class="meta"><span class="tag tag-accent">Downloading${pct}</span></span>${detailHtml}${bar(c.pct, c.title)}</div>${removeBtn(c, 'Cancel')}</li>`;
      }
      if (c.state === 'working') {
        const label = progressLine(c) || 'Transcribing';
        const pct = c.pct != null ? Number(c.pct) : null;
        const sec = Number(c.working_for || 0);
        const time = sec ? `<span class="mk">${sec < 90 ? sec + ' s' : mmss(sec)}</span>` : '';
        if (c.preview) {
          const pu = c.preview_until ? mmss(Number(c.preview_until)) : '0:20';
          return `<li class="${cls('is-busy')}"><a class="clip busy"${curAttr} data-clip="${escHtml(c.name)}" href="${link}">${title}<span class="meta"><span class="tag tag-ok">Preview ready to ${pu}</span>${time}</span><span class="song-note">${escHtml(label)}</span>${bar(pct, c.title)}</a></li>`;
        }
        return `<li class="${cls('is-busy')}"><div class="clip busy">${title}<span class="meta"><span class="tag tag-accent">${escHtml(label)}</span>${time}</span>${bar(pct, c.title)}</div></li>`;
      }
      return `<li class="${cls('is-busy')}"><div class="clip busy">${title}<span class="meta"><span class="tag">In the queue</span></span>${bar(null)}</div></li>`;
    }

    function renderList(el, headEl, items, key) {
      if (!el) return;
      const html = items.map(rowHtml).join('');
      if (headEl) headEl.hidden = !items.length;
      if (lastHtml[key] === html) return;
      lastHtml[key] = html;
      // While a song is being transcribed its row changes every second. Only what changed is written again, so the
      // other songs (and an unchanged button in that row) keep the keyboard focus and the click; a control that is
      // written again hands its focus on to the same control in the new row.
      const fresh = document.createElement('template');
      fresh.innerHTML = html;
      const rows = [...fresh.content.children];
      const had = el.contains(document.activeElement) ? document.activeElement : null;
      if (rows.length !== el.children.length) el.innerHTML = html;
      else rows.forEach((li, i) => {
        const old = el.children[i];
        if (old.outerHTML === li.outerHTML) return;
        if (old.className !== li.className || old.children.length !== li.children.length) { old.replaceWith(li); return; }
        [...li.children].forEach((part, j) => { if (old.children[j].outerHTML !== part.outerHTML) old.children[j].replaceWith(part); });
      });
      if (had && !el.contains(had)) {
        const id = n => n.className + '|' + (n.dataset.clip || n.dataset.name || '');
        const again = [...el.querySelectorAll('a, button')].find(n => id(n) === id(had));
        if (again) again.focus({ preventScroll: true });
      }
    }

    function renderMine() {
      // with a search or a filter still on, the bar stays: it holds the way back to the whole list
      if (opts.libBarEl) opts.libBarEl.hidden = latestMine.length < 2 && libFilterVal === 'all' && !(opts.searchEl && opts.searchEl.value.trim());
      const q = (opts.searchEl ? opts.searchEl.value : '').trim().toLowerCase();
      let items = latestMine.filter(c => {
        if (q) {
          const hay = `${c.title || ''} ${c.key || ''} ${prettyKey(c.key)} ${c.bpm || ''} ${c.bpm ? Math.round(Number(c.bpm)) + ' bpm' : ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (libFilterVal !== 'all' && (clipTags[c.name] || '') !== libFilterVal) return false;
        return true;
      });
      if (libSortVal === 'hard') items = items.slice().sort((a, b) => (b.difficulty_score || 0) - (a.difficulty_score || 0));
      else if (libSortVal === 'easy') items = items.slice().sort((a, b) => (a.difficulty_score || 999) - (b.difficulty_score || 999));
      else if (libSortVal === 'bpm') items = items.slice().sort((a, b) => (b.bpm || 0) - (a.bpm || 0));
      else if (libSortVal === 'title') items = items.slice().sort((a, b) => (a.title || '').localeCompare(b.title || ''));
      renderList(opts.mineEl, opts.mineHeadEl, items, 'mine');
      if (opts.emptyEl) opts.emptyEl.hidden = latestMine.length > 0 || latestDemo.length > 0;
      if (opts.noMatchEl) opts.noMatchEl.hidden = !(latestMine.length > 0 && items.length === 0);
      if (opts.mineHeadEl && latestMine.length) {
        opts.mineHeadEl.hidden = false;
      }
      if (opts.mineCountEl) {
        if (!latestMine.length) opts.mineCountEl.textContent = '0';
        else if (items.length === latestMine.length) opts.mineCountEl.textContent = String(latestMine.length);
        else opts.mineCountEl.textContent = `${items.length} of ${latestMine.length}`;
      }
      if (opts.badgeCountEl) {
        const total = latestMine.length + latestDemo.length;
        opts.badgeCountEl.textContent = total ? String(total) : '';
        opts.badgeCountEl.hidden = !total;
      }
    }

    const rootEl = opts.rootEl || opts.railEl || document;
    rootEl.addEventListener('click', async e => {
      const tb = e.target.closest('.tagbtn');
      if (tb) {
        const nm = tb.dataset.clip;
        const cur = clipTags[nm] || '';
        const nxt = TAG_ORDER[(TAG_ORDER.indexOf(cur) + 1) % TAG_ORDER.length];
        if (nxt) clipTags[nm] = nxt; else delete clipTags[nm];
        saveTags();
        lastHtml.mine = null;
        renderMine();
        const again = rootEl.querySelector ? [...rootEl.querySelectorAll('.tagbtn')].find(b => b.dataset.clip === nm) : null;
        if (again) again.focus();
        return;
      }
      const retryBtn = e.target.closest('.retry-btn');
      if (retryBtn) {
        const nm = retryBtn.dataset.clip;
        retryBtn.disabled = true;
        if (opts.onError) opts.onError('');
        try {
          const r = await fetch(API + '/api/retry', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Music-Engine': '1' },
            body: JSON.stringify({ clip: nm })
          });
          if (!r.ok) {
            let msg = '';
            try { msg = (await r.json()).error || ''; } catch (e2) {}
            const err = new Error(msg || ('HTTP ' + r.status));
            err.serverMsg = msg;
            throw err;
          }
          if (opts.onRetry) opts.onRetry(nm);
          refresh();
        } catch (err) {
          retryBtn.disabled = false;
          if (opts.onError) opts.onError(err && err.serverMsg ? asSentence(err.serverMsg) : 'Could not retry that song. Is the engine running?');
        }
        return;
      }
      const rem = e.target.closest('.remove');
      if (rem) {
        const nm = rem.dataset.name;
        const match = latestMine.find(x => x.name === nm);
        const isCloud = match && match.kind === 'cloud';
        const isLink = nm && nm.startsWith('link:');
        if (!isLink) {
          const where = isCloud ? 'this browser' : 'the library on this computer';
          const ok = await askConfirm('Remove this song?', `“${(match && match.title) || nm}” will be deleted from ${where}, along with its notes.`, e.detail === 0);
          if (!ok) return;
        }
        rem.disabled = true;
        if (opts.onError) opts.onError('');      // a new try: the message about an earlier one goes
        try {
          if (isCloud && opts.onRemoveCloud) {
            await opts.onRemoveCloud(nm);
            return;
          }
          const r = await fetch(API + '/api/clips/' + encodeURIComponent(nm), {
            method: 'DELETE',
            headers: { 'X-Music-Engine': '1' }
          });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          refresh();
        } catch (err) {
          rem.disabled = false;
          if (opts.onError) opts.onError(/^HTTP \d/.test(err.message) ? 'That song could not be removed: the engine answered with an error (' + err.message + ').' : 'That song could not be removed: the engine did not answer. Is it still running?');
        }
        return;
      }
      const clipLink = e.target.closest('a.clip[data-clip]');
      if (clipLink && opts.onSelectClip) {
        const c = latestMine.concat(latestDemo).find(x => x.name === clipLink.dataset.clip);
        if (c) {
          opts.onSelectClip(c, e);
          if (isMobile()) setRailOpen(false, false);
        }
      }
    });

    async function refresh() {
      clearTimeout(timer);
      if (inflight) inflight.abort();
      const seq = ++reqSeq;
      const ctrl = new AbortController();
      inflight = ctrl;
      let busy = false;
      let timedOut = false;
      const to = API ? setTimeout(() => { timedOut = true; ctrl.abort(); }, 1500) : 0;
      try {
        const r = await fetch(API + '/api/clips', { cache: 'no-store', signal: ctrl.signal });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const list = await r.json();
        if (seq !== reqSeq || !Array.isArray(list)) return;
        online = true;
        if (opts.onStatus) opts.onStatus(true, null);
        latestMine = list.filter(c => c.kind === 'mine');
        latestDemo = list.filter(c => c.kind === 'demo');
        renderMine();
        renderList(opts.demoEl, opts.demoHeadEl, latestDemo, 'demo');
        if (opts.onClips) opts.onClips(list, latestMine, latestDemo);
        busy = latestMine.some(c => ['waiting', 'working', 'fetching'].includes(c.state));
      } catch (e) {
        if ((e.name === 'AbortError' && !timedOut) || seq !== reqSeq) return;
        if (/^HTTP \d+/.test(e.message)) {
          online = true;
          if (opts.onStatus) opts.onStatus(true, `Engine error (${e.message})`);
        } else {
          online = false;
          if (opts.onStatus) opts.onStatus(false, null);
        }
      } finally {
        if (to) clearTimeout(to);
      }
      if (seq !== reqSeq) return;
      const delay = document.hidden ? 10000 : (busy ? 1000 : (online ? 4000 : 2500));
      timer = setTimeout(refresh, delay);
    }

    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

    function setCloudClips(list) {
      latestMine = Array.isArray(list) ? list : [];
      latestDemo = [];
      renderMine();
      renderList(opts.demoEl, opts.demoHeadEl, [], 'demo');
      if (opts.onClips) opts.onClips(latestMine, latestMine, []);
    }

    return {
      refresh,
      askConfirm,
      setRailOpen,
      isRailOpen,
      setView,
      setCloudClips,
      getClips: () => ({ mine: latestMine, demo: latestDemo })
    };
  }

  // ── The stage on the home page ────────────────────────────────────────────
  // A small falling-notes view: real notes from a song in the library, or a short
  // phrase of its own when there is nothing to show yet. It is quiet on purpose:
  // it stops when it is off screen or the tab is hidden, and it does not move at
  // all for people who ask for reduced motion until they press play.
  function demoPhrase() {
    const beat = 0.62, out = [];
    // C  Am  F  G  |  C  Em  F  G   (left hand broken chords, a plain tune on top)
    const chords = [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59],
                    [48, 55, 60, 64], [40, 47, 52, 55], [41, 48, 53, 57], [43, 50, 55, 59]];
    const tune = [[76, 2], [74, 1], [72, 1], [72, 2], [69, 1], [72, 1], [77, 2], [76, 1], [72, 1], [74, 3], [71, 1],
                  [76, 2], [79, 1], [76, 1], [79, 2], [76, 1], [74, 1], [72, 1], [77, 1], [76, 1], [74, 1], [72, 4]];
    chords.forEach((ch, bar) => {
      const t0 = bar * 4 * beat;
      [0, 1, 2, 3, 2, 1, 2, 1].forEach((idx, k) => {
        const s = t0 + k * beat * 0.5;
        out.push({ pitch: ch[idx], start: s, end: s + beat * (k === 0 ? 1.6 : 0.46), hand: 'left', velocity: k === 0 ? 78 : 62 });
      });
    });
    let t = 0;
    for (const [p, len] of tune) {
      out.push({ pitch: p, start: t, end: t + len * beat * 0.94, hand: 'right', velocity: 86 });
      t += len * beat;
    }
    out.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
    return { notes: out, length: 32 * beat };
  }

  function Stage(canvasEl) {
    const noop = { setNotes() {}, setDemo() {}, play() {}, pause() {}, isPlaying: () => false, isDemo: () => true, painted: () => 0, stop() {} };
    if (!canvasEl || !window.Waterfall) return noop;
    const ctx = canvasEl.getContext('2d');
    const W = window.Waterfall;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const LOOK = 2.8;

    let notes = [], loopStart = 0, loopLen = 1, range = [36, 84], played = [48, 84], mid = 60, maxDur = 2, isDemo = true;
    let wantPlay = !reduced, visible = true, raf = 0, lastTs = 0, t = 0, frames = 0;
    let cachedW = -1, cachedKey = '', lay = null, C = getThemeTokens();

    function useNotes(list, start, len, demo) {
      notes = list;
      isDemo = demo;
      loopStart = start;
      loopLen = Math.max(4, len);
      maxDur = 0.5;
      let lo = 108, hi = 21;
      const heard = [];
      for (const n of notes) {
        if (n.start >= loopStart + loopLen) break;          // nothing after the end of the loop is drawn
        if (n.end < loopStart) continue;
        if (n.pitch < lo) lo = n.pitch;
        if (n.pitch > hi) hi = n.pitch;
        if (n.end - n.start > maxDur) maxDur = n.end - n.start;
        heard.push(n.pitch);
      }
      if (lo > hi) { lo = 48; hi = 84; }
      played = [lo, hi];
      heard.sort((a, b) => a - b);
      mid = heard.length ? heard[heard.length >> 1] : 60;
      // never a cramped keyboard: at least four octaves, centred on what is played (moved inwards at either end of the piano)
      const want = 48, span = hi - lo;
      if (span < want) { const pad = Math.ceil((want - span) / 2); lo -= pad; hi += pad; }
      lo -= 2; hi += 2;
      if (lo < W.LO) { hi += W.LO - lo; lo = W.LO; }
      if (hi > W.HI) { lo -= hi - W.HI; hi = W.HI; }
      range = [Math.max(W.LO, lo), Math.min(W.HI, hi)];
      cachedW = -1;
      t = loopStart - (reduced ? -2.4 : 1.2);
      kick();
    }

    function setDemo() {
      const d = demoPhrase();
      useNotes(d.notes, 0, d.length, true);
    }

    // Real notes: play a stretch of the song, starting just before its first note.
    function setNotes(list) {
      const clean = (list || []).filter(n => n && !n._deleted && typeof n.pitch === 'number' && n.end > n.start)
        .map(n => ({ pitch: n.pitch, start: n.start, end: n.end, velocity: n.velocity || 80,
                     hand: (n.hand === 'left' || n.hand === 'right') ? n.hand : (n.pitch < 60 ? 'left' : 'right') }))
        .sort((a, b) => a.start - b.start || a.pitch - b.pitch);
      if (clean.length < 8) return setDemo();
      const first = clean[0].start;
      const last = clean[clean.length - 1].end;
      useNotes(clean, Math.max(0, first - 0.4), Math.min(36, last - first + 1.5), false);
    }

    function layout(w) {
      // a narrow stage shows fewer octaves, around the middle of what is played, but never leaves out a note that is played
      const most = Math.max(w < 520 ? 38 : (w < 860 ? 62 : 88), played[1] - played[0] + 2);
      let lo = range[0], hi = range[1];
      if (hi - lo > most) {
        lo = Math.max(range[0], Math.min(range[1] - most, mid - (most >> 1)));
        lo = Math.min(played[0] - 1, Math.max(played[1] + 1 - most, lo));
        hi = lo + most;
      }
      const key = lo + '-' + hi;
      if (w !== cachedW || key !== cachedKey || !lay) {
        cachedW = w; cachedKey = key;
        lay = W.buildKeyRects(w, lo, hi);
      }
      return lay;
    }

    function draw() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvasEl.getBoundingClientRect();
      const w = Math.round(rect.width), h = Math.round(rect.height);
      if (w < 40 || h < 40) return;
      if (canvasEl.width !== Math.round(w * dpr) || canvasEl.height !== Math.round(h * dpr)) {
        canvasEl.width = Math.round(w * dpr);
        canvasEl.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const kbH = Math.max(40, Math.min(70, h * 0.22));
      const fallH = h - kbH;
      const L = layout(w), rects = L.rects;
      const y = s => fallH - ((s - t) / LOOK) * fallH;

      // lanes: a hairline at every C, the way the player draws them
      ctx.strokeStyle = C.lane;
      ctx.lineWidth = 1;
      for (let p = 24; p <= W.HI; p += 12) {
        if (p < L.lo || p > L.hi) continue;
        const x = Math.round(rects[p].x) + 0.5;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, fallH); ctx.stroke();
      }

      // the stretch ends at loopStart + loopLen: nothing after it is drawn and every note stops there, so the stage
      // is empty when the loop starts again and the first notes fall in from the top
      const stop = loopStart + loopLen;
      const down = new Map();
      const from = W.lowerBoundStart(notes, t - maxDur - 0.1);
      for (let pass = 0; pass < 2; pass++) {
        for (let i = from; i < notes.length; i++) {
          const n = notes[i];
          if (n.start > t + LOOK || n.start >= stop) break;
          const end = Math.min(n.end, stop);
          if (end < t - 0.02 || n.pitch < L.lo || n.pitch > L.hi) continue;
          if (W.isBlack(n.pitch) !== (pass === 1)) continue;
          const r = rects[n.pitch];
          const top = Math.max(-8, y(end)), bot = Math.min(fallH, y(n.start));
          if (bot <= 0) continue;
          const hh = Math.max(5, bot - top);
          const x = r.x + 1.5, ww = Math.max(3, r.w - 3);
          const rad = Math.min(4, ww * 0.3, hh * 0.45);
          const right = n.hand === 'right';
          ctx.globalAlpha = 0.70 + 0.30 * (n.velocity / 127);
          ctx.fillStyle = right ? C.right : C.left;
          ctx.beginPath(); ctx.roundRect(x, top, ww, hh, rad); ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = right ? C.right2 : C.left2;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.roundRect(x + 0.5, top + 0.5, ww - 1, hh - 1, rad); ctx.stroke();
          if (n.start <= t && t < end) down.set(n.pitch, right ? C.right : C.left);
        }
      }

      // a soft lift of light above each key that is sounding
      for (const [p, col] of down) {
        const r = rects[p];
        const g = ctx.createLinearGradient(0, fallH - 46, 0, fallH);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, col);
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = g;
        ctx.fillRect(r.x, fallH - 46, r.w, 46);
        ctx.globalAlpha = 1;
      }

      // keys: a bed the colour of the gaps, the ivory keys on it (one gradient serves them all), then the ebony ones
      ctx.fillStyle = C.ivoryLine;
      ctx.fillRect(0, fallH, w, kbH);
      const ivory = ctx.createLinearGradient(0, fallH, 0, h);
      ivory.addColorStop(0, C.ivory);
      ivory.addColorStop(1, C.ivoryLow);
      for (let p = L.lo; p <= L.hi; p++) {
        if (W.isBlack(p)) continue;
        const r = rects[p], col = down.get(p);
        // a sounding key takes the hand's darker colour, which stands out from the ivory in every theme
        // (in Swiss the right hand's own colour is nearly the ivory's)
        ctx.fillStyle = col ? (col === C.right ? C.right2 : C.left2) : ivory;
        ctx.beginPath(); ctx.roundRect(r.x + 0.5, fallH, r.w - 1, kbH - 1, [0, 0, 3, 3]); ctx.fill();
      }
      for (let p = L.lo; p <= L.hi; p++) {
        if (!W.isBlack(p)) continue;
        const r = rects[p];
        ctx.fillStyle = down.get(p) || C.ebony;
        ctx.beginPath(); ctx.roundRect(r.x, fallH, r.w, kbH * 0.62, [0, 0, 2.5, 2.5]); ctx.fill();
      }
      ctx.fillStyle = C.hitLine;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(0, fallH - 1, w, 2);
      ctx.globalAlpha = 1;
      frames++;
    }

    function frame(now) {
      raf = 0;
      const dt = lastTs ? Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000)) : 1 / 60;
      lastTs = now;
      t += dt;
      if (t > loopStart + loopLen) t = loopStart - LOOK;
      draw();
      if (wantPlay && visible && !document.hidden) raf = requestAnimationFrame(frame);
    }

    function kick() {
      if (wantPlay && visible && !document.hidden) {
        if (!raf) { lastTs = 0; raf = requestAnimationFrame(frame); }
      } else {
        draw();
      }
    }

    function play() { wantPlay = true; kick(); }
    function pause() { wantPlay = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } draw(); }
    // A still is drawn again when its canvas no longer fits its box at the screen's pixel ratio. A zoom can change the
    // ratio alone, which only the window hears of; when the window and the box's observer both fire, the second finds
    // the canvas fitting and does not draw it again.
    function refit() {
      if (raf) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1), box = canvasEl.getBoundingClientRect();
      if (canvasEl.width !== Math.round(Math.round(box.width) * dpr) || canvasEl.height !== Math.round(Math.round(box.height) * dpr)) { cachedW = -1; draw(); }
    }

    if (window.IntersectionObserver) {
      new IntersectionObserver(entries => {
        visible = entries[entries.length - 1].isIntersecting;     // reports can come several at once: the last one is how things are now
        if (visible) kick(); else if (raf) { cancelAnimationFrame(raf); raf = 0; }
      }, { threshold: 0.05 }).observe(canvasEl);
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
    window.addEventListener('resize', refit);
    window.addEventListener('studio-theme-change', e => { C = getThemeTokens(e.detail && e.detail.theme); if (!raf) draw(); });
    if (window.ResizeObserver) new ResizeObserver(refit).observe(canvasEl);

    setDemo();
    return {
      setNotes, setDemo, play, pause,
      isPlaying: () => wantPlay,
      isDemo: () => isDemo,
      painted: () => frames,
      stop: pause
    };
  }

  // ── Browser IndexedDB store for stateless Cloud GPU transcriptions ─────────
  const cloudStore = (() => {
    const DB = 'FallingNotesCloudDB', STORE = 'songs';
    function open() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) { reject(new Error('IndexedDB unavailable')); return; }
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB failed'));
      });
    }
    async function run(mode, fn) {
      const db = await open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const out = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(out && 'result' in out ? out.result : undefined);
        tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
      });
    }
    return {
      async list() {
        try {
          const items = await run('readonly', s => s.getAll());
          return (items || []).sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
        } catch (e) { return []; }
      },
      async get(id) {
        try { return await run('readonly', s => s.get(String(id))); } catch (e) { return null; }
      },
      async put(rec) {
        await run('readwrite', s => s.put(rec));
        return rec;
      },
      async remove(id) {
        await run('readwrite', s => s.delete(String(id)));
      }
    };
  })();

  window.StudioUI = {
    THEMES,
    THEME_ORDER,
    getTheme,
    setTheme,
    bindThemeSeg,
    bindThemeToggle,
    getThemeTokens,
    icon,
    escHtml,
    mmss,
    prettyKey,
    sentence,
    asSentence,
    progressLine,
    handWords,
    paintRange,
    bindRanges,
    bindDialog,
    dropFocus,
    focusMenu,
    createLibraryController,
    cloudStore,
    Stage
  };
})();
