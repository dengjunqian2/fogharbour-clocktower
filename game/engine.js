/* The Fogharbour Clocktower — engine.
   State machine, inventory and combinations, fourteen puzzle widgets,
   notebook, map, three-tier hints, scoring, saves, bilingual UI,
   synthesized WebAudio, title/story flow and screenshot presets. */
'use strict';

const { STR, CHAPTERS, ITEMS, COMBOS, CLUES, TEXTS, LETTERS, ACHIEVEMENTS,
  ROOMS, PUZZLES, MAIN_ORDER, WRONG_USE, STORY, ENDINGS, FINAL_CHOICES } = window.FH;
const ROOM_BY_ID = Object.fromEntries(ROOMS.map(r => [r.id, r]));
const ACH_BY_ID = Object.fromEntries(ACHIEVEMENTS.map(a => [a[0], a]));
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------------- persistent meta (achievements, endings, settings) --- */
const META_KEY = 'fogharbour_meta_v1';
let meta = {
  lang: 'zh', volume: 0.7, music: true, motion: false, fontScale: 1,
  hc: false, achievements: {}, endings: {}, tutorialDone: false,
  stats: { completions: 0, bestTime: null, totalHints: 0, games: 0 },
};
try {
  const saved = JSON.parse(localStorage.getItem(META_KEY) || 'null');
  if (saved) meta = Object.assign(meta, saved);
} catch (e) { /* fresh meta */ }
function saveMeta() {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) { /* storage full/blocked */ }
}
const lang = () => meta.lang;
const L = pair => (pair ? pair[lang() === 'zh' ? 0 : 1] : '');
const t = key => L(STR[key]);

/* ---------------- seeded answers ---------------- */
function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}
const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.',
  H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---',
  P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--',
  X: '-..-', Y: '-.--', Z: '--..' };

function makeAnswers(seed) {
  const rnd = mulberry(seed);
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const seq = n => Array.from({ length: n }, () => ri(0, 3));
  const words = ['FOG', 'BELL', 'DAWN', 'TIDE', 'LAMP', 'SHIP', 'MIST', 'PORT'];
  const balanceWeights = [1, 2, 4, 7];
  let balance = 0;
  for (const w of balanceWeights) if (rnd() > 0.45) balance += w;
  if (balance < 3) balance = 7;
  if (balance > 13) balance = 11;
  return {
    code: ri(1740, 1999),
    gear: [ri(0, 11), ri(0, 11), ri(0, 11)],
    clockH: ri(1, 12),
    clockM: ri(0, 11) * 5,
    star: [ri(0, 11), ri(0, 11), ri(0, 11)],
    bell: seq(5),
    colour: seq(5),
    morseWord: words[ri(0, words.length - 1)],
    chem: [ri(1, 5), ri(1, 5), ri(1, 5)],
    mirror: [ri(0, 7), ri(0, 7), ri(0, 7)],
    buoy: ri(6, 16),
    balance,
    teeth: [ri(0, 3), ri(0, 3), ri(0, 3), ri(0, 3), ri(0, 3)],
    slideSeed: ri(1, 999999),
    pipeSeed: ri(1, 999999),
  };
}

function fillTokens(text, answers) {
  if (!text) return '';
  const a = answers;
  const morseHelp = a.morseWord.split('')
    .map(ch => `${ch} ${MORSE[ch]}`).join('，');
  return text
    .replaceAll('{code}', String(a.code))
    .replaceAll('{clock}', `${a.clockH}:${String(a.clockM).padStart(2, '0')}`)
    .replaceAll('{morseWord}', a.morseWord)
    .replaceAll('{morseHelp}', morseHelp)
    .replaceAll('{chem0}', String(a.chem[0]))
    .replaceAll('{chem1}', String(a.chem[1]))
    .replaceAll('{chem2}', String(a.chem[2]))
    .replaceAll('{buoy}', String(a.buoy))
    .replaceAll('{balance}', String(a.balance))
    .replaceAll('{teeth}', a.teeth.join(' · '));
}

/* ---------------- game state ---------------- */
let S = null;              // current run state
let combineArmed = false;
let lastProgressAt = Date.now();
let nudgeShownFor = '';
let storyQueue = [];

function freshState(seed, mode) {
  return {
    v: 1, seed, mode, room: 'base',
    unlocked: ['base'], inv: [], selected: null,
    solved: {}, flags: {}, explored: {}, clues: [],
    badges: 0, letters: [], hints: 0, hintTiers: {},
    hintPenalty: 0, elapsed: 0, combosDone: [], attempts: {},
    answers: makeAnswers(seed),
    chapterStart: 0, chapterHints: 0, ended: null,
    tutorialStep: meta.tutorialDone ? 99 : 0,
  };
}

function hasItem(id) { return S && S.inv.includes(id); }
function giveItem(id, silent) {
  if (!hasItem(id)) S.inv.push(id);
  if (!silent) {
    message(`${t('gotItem')}${itemName(id)}`, 'ok');
    sfx('pickup');
  }
  if (id === 'clockMouse') unlockAchievement('mouse');
  unlockAchievement('firstItem');
  renderInventory(); renderHud(); autosave();
}
function removeItem(id) {
  S.inv = S.inv.filter(i => i !== id);
  if (S.selected === id) S.selected = null;
}
function itemName(id) { const it = ITEMS[id]; return it ? (lang() === 'zh' ? it[1] : it[2]) : id; }
function itemDesc(id) { const it = ITEMS[id]; return it ? (lang() === 'zh' ? it[3] : it[4]) : ''; }
function roomName(room) { return lang() === 'zh' ? room.zh : room.en; }
function chapterName(ch) {
  const c = CHAPTERS[ch - 1];
  return lang() === 'zh' ? c.zh : c.en;
}

function currentObjectivePuzzle() {
  for (const id of MAIN_ORDER) if (!S.solved[id]) return id;
  return null;
}
function objectiveText() {
  const pid = currentObjectivePuzzle();
  if (!pid) {
    return lang() === 'zh' ? '去码头出口，做最后的选择' : 'Go to the dock exit and make the final choice';
  }
  const p = PUZZLES[pid];
  const room = ROOM_BY_ID[p.room];
  return `${L(p.obj)} · ${roomName(room)}`;
}

function exploredPct() {
  const total = ROOMS.reduce((n, r) => n + r.hs.length, 0);
  const done = Object.keys(S.explored).length;
  return Math.round(done / total * 100);
}
function score() {
  const solvedN = Object.keys(S.solved).length;
  const base = solvedN * 500 + S.badges * 200 + S.letters.length * 150 +
    S.combosDone.length * 60 + Object.keys(S.explored).length * 10;
  const timePenalty = S.mode === 'casual' ? 0 : Math.floor(S.elapsed / 60) * 6;
  return Math.max(0, base - S.hintPenalty - timePenalty);
}
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m >= 60) return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/* ---------------- achievements ---------------- */
function unlockAchievement(id) {
  if (meta.achievements[id]) return;
  meta.achievements[id] = Date.now();
  saveMeta();
  const a = ACH_BY_ID[id];
  if (a) toast(`${t('achUnlocked')}${lang() === 'zh' ? a[2] : a[3]}`);
  sfx('achieve');
}
function checkCountAchievements() {
  const solvedN = Object.keys(S.solved).length;
  if (solvedN >= 1) unlockAchievement('firstPuzzle');
  if (solvedN >= 5) unlockAchievement('puzzles5');
  if (solvedN >= 10) unlockAchievement('puzzles10');
  if (solvedN >= 14) unlockAchievement('puzzlesAll');
  if (S.combosDone.length >= 1) unlockAchievement('firstCombo');
  if (S.combosDone.length >= 5) unlockAchievement('combos5');
  if (S.combosDone.length >= 16) unlockAchievement('combosAll');
  if (S.badges >= 1) unlockAchievement('firstBadge');
  if (S.badges >= 6) unlockAchievement('badges6');
  if (S.badges >= 12) unlockAchievement('badgesAll');
  if (S.letters.length >= 1) unlockAchievement('firstLetter');
  if (S.letters.length >= 6) unlockAchievement('lettersAll');
  if (exploredPct() >= 90) unlockAchievement('explorer');
}

/* ---------------- audio: synthesized, no assets ---------------- */
let audioCtx = null, masterGain = null, musicTimer = null, ambienceNodes = null;
function ensureAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = meta.volume;
    masterGain.connect(audioCtx.destination);
    startAmbience();
    if (meta.music) startMusic();
  } catch (e) { audioCtx = null; }
}
function tone(freq, dur, type, vol, when) {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime + (when || 0);
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol || 0.16, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(masterGain);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
function noiseBurst(dur, vol, freq) {
  if (!audioCtx) return;
  const n = Math.floor(audioCtx.sampleRate * dur);
  const buf = audioCtx.createBuffer(1, n, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = audioCtx.createBufferSource(); src.buffer = buf;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq || 900;
  const g = audioCtx.createGain(); g.gain.value = vol || 0.12;
  src.connect(filter); filter.connect(g); g.connect(masterGain);
  src.start();
}
function sfx(kind) {
  if (!audioCtx) return;
  try {
    if (kind === 'click') tone(660, 0.07, 'triangle', 0.08);
    else if (kind === 'pickup') { tone(880, 0.12, 'sine', 0.13); tone(1320, 0.16, 'sine', 0.11, 0.08); }
    else if (kind === 'unlock') { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.14, i * 0.11)); }
    else if (kind === 'wrong') { tone(140, 0.28, 'sawtooth', 0.07); tone(117, 0.32, 'sawtooth', 0.06, 0.05); }
    else if (kind === 'paper') noiseBurst(0.22, 0.10, 2400);
    else if (kind === 'gear') { noiseBurst(0.12, 0.14, 420); tone(196, 0.16, 'square', 0.05); }
    else if (kind === 'door') { noiseBurst(0.4, 0.10, 300); tone(98, 0.4, 'sine', 0.10); }
    else if (kind === 'achieve') { [784, 988, 1175].forEach((f, i) => tone(f, 0.3, 'sine', 0.12, i * 0.09)); }
    else if (kind === 'splash') noiseBurst(0.5, 0.12, 700);
    else if (kind === 'bellBig') { [196, 294, 392, 587].forEach(f => tone(f, 2.6, 'sine', 0.16)); }
  } catch (e) { /* audio is decorative */ }
}
const BELL_FREQS = [523.25, 587.33, 659.25, 783.99];
function bellTone(i) {
  if (!audioCtx) return;
  tone(BELL_FREQS[i], 1.5, 'sine', 0.20);
  tone(BELL_FREQS[i] * 2.76, 0.7, 'sine', 0.06);
  tone(BELL_FREQS[i] * 5.4, 0.3, 'sine', 0.025);
}
function startAmbience() {
  if (!audioCtx || ambienceNodes) return;
  try {
    const n = audioCtx.sampleRate * 4;
    const buf = audioCtx.createBuffer(1, n, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    const g = audioCtx.createGain(); g.gain.value = 0.16;
    const lfo = audioCtx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = audioCtx.createGain(); lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain); lfoGain.connect(g.gain);
    src.connect(filter); filter.connect(g); g.connect(masterGain);
    src.start(); lfo.start();
    ambienceNodes = { src, lfo };
  } catch (e) { /* ignore */ }
}
const CHORDS = [[220, 261.63, 329.63], [174.61, 220, 261.63],
  [196, 246.94, 293.66], [164.81, 196, 246.94]];
let chordIdx = 0;
function startMusic() {
  if (!audioCtx || musicTimer) return;
  const playChord = () => {
    if (!meta.music) return;
    const chord = CHORDS[chordIdx % CHORDS.length];
    chordIdx++;
    chord.forEach((f, i) => tone(f, 5.6, 'triangle', 0.035, i * 0.35));
    tone(chord[0] / 2, 5.6, 'sine', 0.045);
  };
  playChord();
  musicTimer = setInterval(playChord, 5600);
}
function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}

/* ---------------- small UI helpers ---------------- */
let toastTimer = null;
function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}
function message(text, cls) {
  const bar = $('message-bar');
  bar.innerHTML = '';
  const span = document.createElement('span');
  if (cls) span.className = cls;
  span.textContent = text;
  bar.appendChild(span);
}
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
function button(cls, text, onClick) {
  const b = el('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', ev => { ensureAudio(); onClick(ev); });
  return b;
}

/* ---------------- modal ---------------- */
let modalOnClose = null;
function openModal(title, build, onClose) {
  $('modal-title').textContent = title;
  const body = $('modal-body');
  body.innerHTML = '';
  build(body);
  $('modal-root').classList.remove('hidden');
  modalOnClose = onClose || null;
  const first = body.querySelector('button, input');
  if (first) first.focus();
  return body;
}
function closeModal() {
  if ($('modal-root').classList.contains('hidden')) return;
  $('modal-root').classList.add('hidden');
  const cb = modalOnClose;
  modalOnClose = null;
  if (cb) cb();
}
function shakeModal() {
  const box = $('modal-box');
  box.classList.remove('shake');
  void box.offsetWidth;
  box.classList.add('shake');
}

/* ---------------- rendering ---------------- */
function applySettings() {
  document.body.classList.toggle('reduced-motion', meta.motion);
  document.body.classList.toggle('hc-hotspots', meta.hc);
  document.documentElement.style.setProperty('--font-scale', meta.fontScale);
  if (masterGain) masterGain.gain.value = meta.volume;
}
function applyLang() {
  document.documentElement.lang = lang() === 'zh' ? 'zh-CN' : 'en';
  $('btn-new').textContent = t('newGame');
  $('btn-continue').textContent = t('continueGame');
  $('btn-speed').textContent = t('speedrun');
  $('btn-casual').textContent = t('casual');
  $('btn-load').textContent = t('loadGame');
  $('btn-gallery').textContent = t('gallery');
  $('btn-achievements-title').textContent = t('achievements');
  $('btn-settings-title').textContent = t('settings');
  $('btn-lang-title').textContent = t('language');
  $('title-kicker').textContent = lang() === 'zh' ? '雾港 · 凌晨四点四十七分' : 'FOGHARBOUR · 04:47';
  $('title-sub').textContent = lang() === 'zh'
    ? '钟停了。门锁了。天亮之前，把时间找回来。'
    : 'The clock stopped. The door locked. Bring back time before dawn.';
  $('title-foot').textContent = t('titleFoot');
  const rail = [['btn-notebook', 'notebook'], ['btn-map', 'map'], ['btn-hint', 'hint'],
    ['btn-achievements', 'achievements'], ['btn-save', 'save'], ['btn-settings', 'settings'],
    ['btn-lang', 'language'], ['btn-menu', 'menu']];
  for (const [id, key] of rail) {
    const label = $(id).querySelector('.rail-label');
    if (label) label.textContent = t(key);
    $(id).title = t(key);
  }
  $('inv-label').textContent = t('inventory');
  $('btn-examine').textContent = t('examine');
  $('btn-combine').textContent = t('combine');
  if (S) { renderHud(); renderInventory(); renderHotspots(); }
}
function renderHud() {
  if (!S) return;
  const room = ROOM_BY_ID[S.room];
  $('hud-chapter').textContent = chapterName(room.ch);
  $('hud-room').textContent = roomName(room);
  $('hud-objective').textContent = objectiveText();
  $('hud-objective').title = t('objective');
  $('hud-collect').textContent = `🏅 ${S.badges}/12 · ✉ ${S.letters.length}/6`;
  $('hud-score').textContent = `${t('score')} ${score()}`;
  $('hud-timer').textContent = S.mode === 'casual' ? t('casualNoTimer') : fmtTime(S.elapsed);
}
function renderInventory() {
  const box = $('inventory');
  box.innerHTML = '';
  if (!S || S.inv.length === 0) {
    box.appendChild(el('div', 'inv-empty', t('emptyInv')));
    return;
  }
  for (const id of S.inv) {
    const b = button('inv-item', '', () => onInventoryClick(id));
    b.setAttribute('role', 'option');
    b.setAttribute('aria-selected', S.selected === id ? 'true' : 'false');
    if (S.selected === id) b.classList.add(combineArmed ? 'combine-armed' : 'selected');
    b.appendChild(el('span', 'inv-icon', ITEMS[id][0]));
    b.appendChild(el('span', 'inv-name', itemName(id)));
    b.title = itemName(id);
    box.appendChild(b);
  }
}
function renderHotspots() {
  const box = $('hotspots');
  box.innerHTML = '';
  if (!S) return;
  const room = ROOM_BY_ID[S.room];
  for (const hs of room.hs) {
    const [id, x, y, w, h, zh, en, kind, arg] = hs;
    const b = button('hotspot', '', () => onHotspot(hs));
    b.style.left = x + '%'; b.style.top = y + '%';
    b.style.width = w + '%'; b.style.height = h + '%';
    b.dataset.hs = id;
    if (S.explored[id]) b.classList.add('explored');
    if (kind === 'd' && !S.unlocked.includes(arg)) b.classList.add('locked');
    b.appendChild(el('span', 'hs-dot'));
    b.appendChild(el('span', 'hs-label', lang() === 'zh' ? zh : en));
    b.setAttribute('aria-label', lang() === 'zh' ? zh : en);
    box.appendChild(b);
  }
}
function renderAll() { renderHud(); renderInventory(); renderHotspots(); updateTutorial(); }

function travel(roomId) {
  S.room = roomId;
  combineArmed = false;
  sfx('door');
  const room = ROOM_BY_ID[roomId];
  message(L(room.sub));
  renderAll();
  autosave();
}

/* ---------------- inventory actions ---------------- */
function onInventoryClick(id) {
  sfx('click');
  if (combineArmed && S.selected && S.selected !== id) {
    tryCombine(S.selected, id);
    combineArmed = false;
    $('btn-combine').classList.remove('armed');
    renderInventory();
    return;
  }
  S.selected = S.selected === id ? null : id;
  if (S.selected) message(`${itemName(id)} — ${t('useHint')}`);
  renderInventory();
}
function tryCombine(a, b) {
  const combo = COMBOS.find(c =>
    (c[0] === a && c[1] === b) || (c[0] === b && c[1] === a));
  if (!combo) {
    message(t('combineFail'), 'warn');
    sfx('wrong');
    return false;
  }
  removeItem(a); removeItem(b);
  const key = [a, b].sort().join('+');
  if (!S.combosDone.includes(key)) S.combosDone.push(key);
  S.selected = null;
  if (!hasItem(combo[2])) S.inv.push(combo[2]);
  message(`${lang() === 'zh' ? combo[3] : combo[4]} ${t('combineOk')}${itemName(combo[2])}`, 'ok');
  sfx('unlock');
  lastProgressAt = Date.now();
  checkCountAchievements();
  renderAll(); autosave();
  advanceTutorial();
  return true;
}
function examineSelected() {
  if (!S.selected) { message(t('selectFirst'), 'warn'); return; }
  const id = S.selected;
  openModal(t('itemDetail'), body => {
    const wrap = el('div', 'item-detail');
    wrap.appendChild(el('div', 'big-icon', ITEMS[id][0]));
    const info = el('div');
    info.appendChild(el('h3', '', itemName(id)));
    info.appendChild(el('p', '', itemDesc(id)));
    wrap.appendChild(info);
    body.appendChild(wrap);
  });
}

/* ---------------- clues, letters, badges ---------------- */
function addClue(clueId, showModal) {
  const clue = CLUES[clueId];
  if (!clue) return;
  const isNew = !S.clues.includes(clueId);
  if (isNew) {
    S.clues.push(clueId);
    unlockAchievement('firstClue');
    toast(t('newClue'));
  }
  sfx('paper');
  if (showModal) {
    openModal(lang() === 'zh' ? clue[0] : clue[1], body => {
      const box = el('div', 'clue-box');
      box.appendChild(el('p', '', fillTokens(lang() === 'zh' ? clue[2] : clue[3], S.answers)));
      body.appendChild(box);
      body.appendChild(el('p', 'muted', t('newClue')));
    });
  }
  autosave();
}
function collectBadge(hsId) {
  if (S.flags['badge_' + hsId]) return;
  S.flags['badge_' + hsId] = true;
  S.badges++;
  toast(`${t('gotBadge')} ${S.badges}/12`);
  message(`${t('gotBadge')} (${S.badges}/12)`, 'ok');
  sfx('unlock');
  lastProgressAt = Date.now();
  checkCountAchievements();
  renderHud(); autosave();
}
function collectLetter(letterId) {
  const letter = LETTERS[letterId];
  if (!S.letters.includes(letterId)) {
    S.letters.push(letterId);
    toast(`${t('gotLetter')} ${S.letters.length}/6`);
    checkCountAchievements();
  }
  sfx('paper');
  openModal(`${t('letterTitle')} · ${lang() === 'zh' ? letter[0] : letter[1]}`, body => {
    const box = el('div', 'clue-box');
    box.appendChild(el('p', '', lang() === 'zh' ? letter[2] : letter[3]));
    body.appendChild(box);
  });
  renderHud(); autosave();
}

/* ---------------- hotspot interaction ---------------- */
function wrongUse(itemId) {
  const pair = WRONG_USE[itemId];
  message(pair ? L(pair) : t('wrongUse'), 'warn');
  sfx('wrong');
  S.selected = null;
  renderInventory();
}
function onHotspot(hs) {
  ensureAudio();
  const [id, , , , , zh, en, kind, arg] = hs;
  const name = lang() === 'zh' ? zh : en;
  const firstTime = !S.explored[id];
  S.explored[id] = true;
  if (firstTime) checkCountAchievements();

  if (S.selected && kind === 'u') {
    const [needItem, flag, result] = arg.split('|');
    if (S.selected === needItem) {
      if (S.flags[flag]) { message(t('puzzleDone')); renderHotspots(); return; }
      S.flags[flag] = true;
      S.selected = null;
      lastProgressAt = Date.now();
      if (result === 'badge') collectBadge(id);
      else if (result.startsWith('text:')) {
        message(L(TEXTS[result.slice(5)]), 'ok');
        sfx('unlock');
      }
      renderAll(); autosave();
      return;
    }
    wrongUse(S.selected);
    renderHotspots();
    return;
  }
  if (S.selected && kind === 'p') {
    const p = PUZZLES[arg];
    if (!p.need.includes(S.selected)) { wrongUse(S.selected); renderHotspots(); return; }
  } else if (S.selected && kind !== 'd' && kind !== 's') {
    wrongUse(S.selected);
    renderHotspots();
    return;
  }

  sfx('click');
  if (kind === 't') {
    message(L(TEXTS[arg]));
  } else if (kind === 'i') {
    if (S.flags['taken_' + id]) message(lang() === 'zh' ? '这里已经拿过了。' : 'Already taken.');
    else {
      S.flags['taken_' + id] = true;
      giveItem(arg);
      lastProgressAt = Date.now();
      advanceTutorial();
    }
  } else if (kind === 'b') {
    if (S.flags['badge_' + id]) message(lang() === 'zh' ? '徽章已经拿走了。' : 'The badge is already yours.');
    else collectBadge(id);
  } else if (kind === 'l') {
    collectLetter(arg);
  } else if (kind === 'c') {
    addClue(arg, true);
  } else if (kind === 'u') {
    const needItem = arg.split('|')[0];
    message(lang() === 'zh'
      ? `${name}——似乎需要「${itemName(needItem)}」。选中它再点这里。`
      : `${name} — it seems to need the ${itemName(needItem)}. Select it, then tap here.`);
  } else if (kind === 'd') {
    if (S.unlocked.includes(arg)) travel(arg);
    else {
      message(`${t('doorLocked')} ${t('objective')}：${objectiveText()}`, 'warn');
      sfx('wrong');
    }
  } else if (kind === 'p') {
    openPuzzle(arg);
  } else if (kind === 's') {
    openFinalChoice();
  }
  renderHotspots(); renderHud();
}

/* ---------------- tutorial ---------------- */
function updateTutorial() {
  const box = $('tutorial');
  if (!S || S.tutorialStep >= 3 || S.room !== 'base' || S.mode === 'speed') {
    box.classList.add('hidden');
    return;
  }
  box.innerHTML = '';
  box.appendChild(el('div', '', t('tutorial' + (S.tutorialStep + 1))));
  if (S.tutorialStep === 2) {
    box.appendChild(button('', t('tutorialBtn'), () => {
      S.tutorialStep = 99;
      meta.tutorialDone = true;
      saveMeta();
      updateTutorial();
    }));
  }
  box.classList.remove('hidden');
}
function advanceTutorial() {
  if (!S || S.tutorialStep >= 3) return;
  if (S.tutorialStep === 0 && hasItem('lamp') && hasItem('matches')) S.tutorialStep = 1;
  else if (S.tutorialStep === 1 && hasItem('litLamp')) S.tutorialStep = 2;
  updateTutorial();
}

/* ---------------- notebook / map / hints ---------------- */
function openNotebook() {
  sfx('paper');
  openModal(t('notebookTitle'), body => {
    if (S.clues.length === 0 && S.letters.length === 0) {
      body.appendChild(el('p', 'muted', t('notebookEmpty')));
      return;
    }
    const list = el('div', 'note-list');
    for (const clueId of S.clues) {
      const clue = CLUES[clueId];
      const card = el('div', 'note-card');
      card.appendChild(el('h3', '', lang() === 'zh' ? clue[0] : clue[1]));
      card.appendChild(el('p', '', fillTokens(lang() === 'zh' ? clue[2] : clue[3], S.answers)));
      list.appendChild(card);
    }
    for (const letterId of S.letters) {
      const letter = LETTERS[letterId];
      const card = el('div', 'note-card');
      card.appendChild(el('h3', '', `✉ ${lang() === 'zh' ? letter[0] : letter[1]}`));
      card.appendChild(el('p', '', lang() === 'zh' ? letter[2] : letter[3]));
      list.appendChild(card);
    }
    body.appendChild(list);
  });
}
function openMap() {
  openModal(t('mapTitle'), body => {
    const grid = el('div', 'map-grid');
    for (let ch = 1; ch <= 4; ch++) {
      const col = el('div', 'map-chapter');
      col.appendChild(el('h3', '', chapterName(ch)));
      for (const room of ROOMS.filter(r => r.ch === ch)) {
        const unlocked = S.unlocked.includes(room.id);
        const b = button('map-room', '', () => {
          if (!unlocked) return;
          closeModal();
          travel(room.id);
        });
        if (room.id === S.room) b.classList.add('current');
        if (!unlocked) b.classList.add('locked');
        b.appendChild(el('span', '', unlocked ? roomName(room) : '？？？'));
        b.appendChild(el('small', '',
          room.id === S.room ? t('current') : unlocked ? t('unlocked') : t('locked')));
        col.appendChild(b);
      }
      grid.appendChild(col);
    }
    body.appendChild(grid);
    const foot = el('div', 'map-foot');
    foot.appendChild(el('span', '', `${t('objective')}：${objectiveText()}`));
    foot.appendChild(el('span', '', `${t('badges')} ${S.badges}/12`));
    foot.appendChild(el('span', '', `${t('letters')} ${S.letters.length}/6`));
    foot.appendChild(el('span', '', `${t('explored')} ${exploredPct()}%`));
    body.appendChild(foot);
  });
}
function answerDescription(pid) {
  const a = S.answers;
  const zh = lang() === 'zh';
  switch (pid) {
    case 'codeLock': return zh ? `密码就是 ${a.code}。` : `The code is ${a.code}.`;
    case 'gearAlign': return zh
      ? `三只齿轮的指针分别转到 ${a.gear.map(g => g * 30 + '°').join('、')}（绿刻位置）。`
      : `Turn the needles to ${a.gear.map(g => g * 30 + '°').join(', ')} (the green marks).`;
    case 'clockSet': return zh
      ? `把钟拨到 ${a.clockH}:${String(a.clockM).padStart(2, '0')}。`
      : `Set the clock to ${a.clockH}:${String(a.clockM).padStart(2, '0')}.`;
    case 'starAlign': return zh
      ? `三圈星盘指针分别转到 ${a.star.map(g => g * 30 + '°').join('、')}。`
      : `Turn the rings to ${a.star.map(g => g * 30 + '°').join(', ')}.`;
    case 'bellMelody': return zh
      ? `顺序是第 ${a.bell.map(i => i + 1).join(' → ')} 口钟。`
      : `The order is bell ${a.bell.map(i => i + 1).join(' → ')}.`;
    case 'colourSeq': {
      const names = zh ? ['红', '橙', '绿', '蓝'] : ['red', 'amber', 'green', 'blue'];
      return (zh ? '顺序是 ' : 'The order is ') + a.colour.map(i => names[i]).join(' → ') + '。';
    }
    case 'sliding': return zh ? '拼成 1 2 3 / 4 5 6 / 7 8 空格，柜门自开。'
      : 'Arrange 1 2 3 / 4 5 6 / 7 8 with the gap last.';
    case 'morse': return zh
      ? `敲出 ${a.morseWord}：${a.morseWord.split('').map(c => MORSE[c]).join(' ')}`
      : `Key ${a.morseWord}: ${a.morseWord.split('').map(c => MORSE[c]).join(' ')}`;
    case 'chem': return zh
      ? `蓝矾 ${a.chem[0]} 份、硫磺 ${a.chem[1]} 份、清水 ${a.chem[2]} 份。`
      : `${a.chem[0]} vitriol, ${a.chem[1]} sulphur, ${a.chem[2]} water.`;
    case 'pipe': return zh ? '让水路从左到右贯通：每段接口与邻段相对。'
      : 'Connect left to right: every mouth meets its neighbour.';
    case 'mirror': return zh
      ? `三面镜子的角度档位是 ${a.mirror.join('、')}（每档 45°）。`
      : `Mirror angle steps are ${a.mirror.join(', ')} (45° each).`;
    case 'buoyancy': return zh
      ? `目标深度 ${a.buoy} 米：浮筒抬 2 米/只，配重沉 3 米/块，基准 10 米。`
      : `Target ${a.buoy} m: floats lift 2 m, weights sink 3 m, base 10 m.`;
    case 'balance': return zh ? `凑出 ${a.balance} 斤。` : `Make ${a.balance} jin.`;
    case 'keyTeeth': return zh
      ? `齿高从左到右：${a.teeth.join(' · ')}。`
      : `Tooth heights left to right: ${a.teeth.join(' · ')}.`;
    default: return '';
  }
}
const HINT_COSTS = [50, 120, 250];
function openHints() {
  const pid = currentObjectivePuzzle();
  openModal(t('hintTitle'), body => {
    body.appendChild(el('p', 'muted', `${t('objective')}：${objectiveText()}`));
    if (!pid) {
      body.appendChild(el('p', '', lang() === 'zh'
        ? '机关都解开了。去码头做最后的选择吧。'
        : 'Every mechanism is solved. Make the final choice at the dock.'));
      return;
    }
    body.appendChild(el('p', 'muted', t('hintCost')));
    const p = PUZZLES[pid];
    const tiers = [p.hint1, p.hint2, null];
    const revealed = S.hintTiers[pid] || 0;
    tiers.forEach((hint, i) => {
      const card = el('div', 'hint-tier');
      card.appendChild(el('h4', '', `${t('hintTier' + (i + 1))}`));
      if (i < revealed) {
        card.appendChild(el('p', '', i === 2 ? answerDescription(pid) : L(hint)));
      } else if (i === revealed) {
        const cost = HINT_COSTS[i];
        card.appendChild(button('ghost-btn',
          t('hintReveal').replace('%d', cost), () => {
            S.hintTiers[pid] = revealed + 1;
            S.hints++;
            S.hintPenalty += cost;
            meta.stats.totalHints++;
            saveMeta();
            sfx('paper');
            renderHud(); autosave();
            openHints();
          }));
      } else {
        card.classList.add('hint-locked');
        card.appendChild(el('p', 'muted', '……'));
      }
      body.appendChild(card);
    });
  });
}

/* ---------------- settings / saves / meta screens ---------------- */
function openSettings() {
  openModal(t('settingsTitle'), body => {
    const row = (label, control) => {
      const r = el('div', 'setting-row');
      r.appendChild(el('label', '', label));
      r.appendChild(control);
      body.appendChild(r);
      return r;
    };
    const vol = el('input'); vol.type = 'range'; vol.min = 0; vol.max = 100;
    vol.value = Math.round(meta.volume * 100);
    vol.addEventListener('input', () => {
      meta.volume = vol.value / 100;
      applySettings(); saveMeta();
    });
    row(t('volume'), vol);
    const toggle = (key, onChange) => {
      const b = button('toggle-btn' + (meta[key] ? ' on' : ''),
        meta[key] ? t('on') : t('off'), () => {
          meta[key] = !meta[key];
          b.textContent = meta[key] ? t('on') : t('off');
          b.classList.toggle('on', meta[key]);
          applySettings(); saveMeta();
          if (onChange) onChange();
        });
      return b;
    };
    row(t('music'), toggle('music', () => {
      if (meta.music) { ensureAudio(); startMusic(); } else stopMusic();
    }));
    row(t('motion'), toggle('motion'));
    row(t('hcHotspots'), toggle('hc'));
    const font = el('input'); font.type = 'range'; font.min = 85; font.max = 125;
    font.value = Math.round(meta.fontScale * 100);
    font.addEventListener('input', () => {
      meta.fontScale = font.value / 100;
      applySettings(); saveMeta();
    });
    row(t('fontSize'), font);
    const langBtn = button('toggle-btn', t('language'), () => {
      switchLanguage();
      openSettings();
    });
    row(lang() === 'zh' ? '语言' : 'Language', langBtn);
  });
}
function switchLanguage() {
  meta.lang = meta.lang === 'zh' ? 'en' : 'zh';
  saveMeta();
  unlockAchievement('bilingual');
  applyLang();
  sfx('click');
}

function snapshot() { return JSON.parse(JSON.stringify(S)); }
function autosave() {
  if (!S || S.ended) return;
  try { localStorage.setItem('fogharbour_auto', JSON.stringify(snapshot())); } catch (e) { /* ignore */ }
}
function readSlot(key) {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
}
function slotInfo(state) {
  if (!state) return t('emptySlot');
  const room = ROOM_BY_ID[state.room];
  const modeName = state.mode === 'speed' ? t('modeSpeed')
    : state.mode === 'casual' ? t('modeCasual') : t('modeNormal');
  return `${room ? roomName(room) : state.room} · ${fmtTime(state.elapsed)} · ` +
    `${t('badges')} ${state.badges}/12 · ${modeName} · ${t('seedLabel')} ${state.seed}`;
}
function openSaveLoad() {
  openModal(t('saveTitle'), body => {
    const list = el('div', 'slot-list');
    const auto = readSlot('fogharbour_auto');
    const autoRow = el('div', 'slot-row');
    const autoInfo = el('div', 'slot-info');
    autoInfo.appendChild(el('span', '', t('autoSlot')));
    autoInfo.appendChild(el('small', '', slotInfo(auto)));
    autoRow.appendChild(autoInfo);
    if (auto && S) {
      autoRow.appendChild(button('small-btn', t('doLoad'), () => {
        loadState(auto);
        closeModal();
        toast(t('loadedSlot'));
      }));
    }
    list.appendChild(autoRow);
    for (let i = 1; i <= 3; i++) {
      const key = 'fogharbour_slot' + i;
      const state = readSlot(key);
      const rowEl = el('div', 'slot-row');
      const info = el('div', 'slot-info');
      info.appendChild(el('span', '', `${t('manualSlot')} ${i}`));
      info.appendChild(el('small', '', slotInfo(state)));
      rowEl.appendChild(info);
      if (S && !S.ended) {
        rowEl.appendChild(button('small-btn', t('doSave'), () => {
          try { localStorage.setItem(key, JSON.stringify(snapshot())); } catch (e) { /* ignore */ }
          toast(`${t('savedSlot')} ${i}`);
          sfx('paper');
          openSaveLoad();
        }));
      }
      if (state) {
        rowEl.appendChild(button('small-btn', t('doLoad'), () => {
          loadState(state);
          closeModal();
          toast(`${t('loadedSlot')} ${i}`);
        }));
      }
      list.appendChild(rowEl);
    }
    body.appendChild(list);
  });
}
function loadState(state) {
  S = state;
  combineArmed = false;
  showGame();
  renderAll();
  message(L(ROOM_BY_ID[S.room].sub));
}

function openAchievements() {
  openModal(t('achTitle'), body => {
    const unlocked = Object.keys(meta.achievements).length;
    body.appendChild(el('p', 'muted', `${unlocked} / ${ACHIEVEMENTS.length}`));
    const grid = el('div', 'ach-grid');
    for (const [id, icon, zh, en, dzh, den] of ACHIEVEMENTS) {
      const has = !!meta.achievements[id];
      const card = el('div', 'ach-card ' + (has ? 'unlocked' : 'locked'));
      card.appendChild(el('span', 'ach-icon', has ? icon : '🔒'));
      const info = el('div');
      info.appendChild(el('h4', '', lang() === 'zh' ? zh : en));
      info.appendChild(el('p', '', lang() === 'zh' ? dzh : den));
      card.appendChild(info);
      grid.appendChild(card);
    }
    body.appendChild(grid);
    body.appendChild(el('h3', '', t('statsTitle')));
    const table = el('table', 'stat-table');
    const rows = [
      [t('completions'), meta.stats.completions],
      [t('bestTime'), meta.stats.bestTime ? fmtTime(meta.stats.bestTime) : '—'],
      [t('totalHints'), meta.stats.totalHints],
      [t('achievements'), `${unlocked}/${ACHIEVEMENTS.length}`],
      [t('gallery'), `${Object.keys(meta.endings).length}/3`],
    ];
    for (const [k, v] of rows) {
      const tr = el('tr');
      tr.appendChild(el('td', '', k));
      tr.appendChild(el('td', '', String(v)));
      table.appendChild(tr);
    }
    body.appendChild(table);
  });
}
function openGallery() {
  openModal(t('galleryTitle'), body => {
    const grid = el('div', 'gallery-grid');
    for (const [id, ending] of Object.entries(ENDINGS)) {
      const has = !!meta.endings[id];
      const card = el('div', 'gallery-card' + (has ? '' : ' locked'));
      card.appendChild(el('div', 'gallery-icon', has ? ending.icon : '🌫️'));
      card.appendChild(el('h4', '', has ? (lang() === 'zh' ? ending.zh : ending.en) : '？？？'));
      card.appendChild(el('p', '', has
        ? (lang() === 'zh' ? ending.body[0] : ending.body[1])
        : t('endingLocked')));
      grid.appendChild(card);
    }
    body.appendChild(grid);
  });
}
function openMenu() {
  openModal(t('menu'), body => {
    const list = el('div', 'choice-list');
    const add = (label, fn) => list.appendChild(button('choice-btn', label, fn));
    add(t('next'), () => closeModal());
    add(t('save'), () => openSaveLoad());
    add(t('settings'), () => openSettings());
    add(t('achievements'), () => openAchievements());
    add(t('gallery'), () => openGallery());
    add(t('toTitle'), () => { closeModal(); showTitle(); });
    body.appendChild(list);
    if (S) body.appendChild(el('p', 'muted',
      `${t('seedLabel')} ${S.seed} · ${S.mode === 'speed' ? t('modeSpeed') : S.mode === 'casual' ? t('modeCasual') : t('modeNormal')}`));
  });
}

/* ---------------- story cards & chapter summary ---------------- */
let storyDone = null;
function showStory(key, done) {
  const card = STORY[key];
  if (!card || (S && S.mode === 'speed')) { if (done) done(); return; }
  storyDone = done || null;
  $('story-kicker').textContent = L(card.kicker);
  $('story-title').textContent = L(card.title);
  $('story-text').textContent = L(card.body);
  $('story-next').textContent = t('next');
  $('story-skip').textContent = t('skip');
  $('story-root').classList.remove('hidden');
  sfx('paper');
}
function hideStory() {
  $('story-root').classList.add('hidden');
  const done = storyDone;
  storyDone = null;
  if (done) done();
}
function chapterSummary(chapter) {
  const chapterTime = S.elapsed - S.chapterStart;
  const chapterHints = S.hints - S.chapterHints;
  const stars = chapterHints === 0 ? 3 : chapterHints <= 2 ? 2 : 1;
  if (chapterHints === 0) unlockAchievement('noHintChapter');
  unlockAchievement('chapter' + chapter);
  S.chapterStart = S.elapsed;
  S.chapterHints = S.hints;
  openModal(`${t('chapterDone')} · ${chapterName(chapter)}`, body => {
    body.appendChild(el('div', 'summary-stars', '★'.repeat(stars) + '☆'.repeat(3 - stars)));
    const table = el('table', 'stat-table');
    const rows = [
      [t('time'), fmtTime(chapterTime)],
      [t('hintsUsed'), chapterHints],
      [t('badges'), `${S.badges}/12`],
      [t('letters'), `${S.letters.length}/6`],
      [t('explored'), exploredPct() + '%'],
      [t('score'), score()],
    ];
    for (const [k, v] of rows) {
      const tr = el('tr');
      tr.appendChild(el('td', '', k));
      tr.appendChild(el('td', '', String(v)));
      table.appendChild(tr);
    }
    body.appendChild(table);
    body.appendChild(button('big-check', t('next'), () => closeModal()));
  }, () => {
    const nextKey = 'ch' + (chapter + 1);
    if (STORY[nextKey]) showStory(nextKey);
  });
}

/* ---------------- final choice & endings ---------------- */
function openFinalChoice() {
  if (!hasItem('harbourKey')) {
    message(lang() === 'zh'
      ? '码头大门锁着。需要一把齿形完美的钥匙。'
      : 'The dock gate is locked. It needs a perfectly cut key.', 'warn');
    sfx('wrong');
    return;
  }
  openModal(t('finalChoice'), body => {
    body.appendChild(el('p', '', lang() === 'zh'
      ? '钥匙转动，门开了。雾在身后，船在雾里。天亮前，你只能选一条路。'
      : 'The key turns; the gate opens. Fog behind you, ships within it. Before dawn, you may choose one road.'));
    const list = el('div', 'choice-list');
    for (const choice of FINAL_CHOICES) {
      const b = button('choice-btn', '', () => finishGame(choice.id));
      b.appendChild(el('b', '', lang() === 'zh' ? choice.zh : choice.en));
      let desc = lang() === 'zh' ? choice.desc[0] : choice.desc[1];
      if (choice.id === 'leave' && !hasItem('ledger')) {
        desc = S.flags.burnLedger
          ? (lang() === 'zh' ? '账本已经烧了。这条路不存在了。' : 'The ledger is ash. This road no longer exists.')
          : (lang() === 'zh' ? '你手里没有账本（在档案室）。' : 'You do not carry the ledger (it is in the archive).');
        b.disabled = true;
        b.style.opacity = '0.45';
      }
      b.appendChild(el('small', '', desc));
      list.appendChild(b);
    }
    body.appendChild(list);
  });
}
function rating() {
  const minutes = S.elapsed / 60;
  let points = 1000 - minutes * 9 - S.hints * 38 +
    S.badges * 26 + S.letters.length * 22 + exploredPct() * 2.2;
  if (S.mode === 'casual') points = 1000 - S.hints * 30 +
    S.badges * 26 + S.letters.length * 22 + exploredPct() * 2.2;
  if (points >= 880) return 'S';
  if (points >= 720) return 'A';
  if (points >= 540) return 'B';
  return 'C';
}
function finishGame(choiceId) {
  let endingId;
  if (choiceId === 'leave') endingId = 'secret';
  else if (choiceId === 'wait') endingId = 'late';
  else endingId = (S.mode === 'casual' || S.elapsed <= 2700 || S.badges >= 8) ? 'bell' : 'late';
  S.ended = endingId;
  meta.endings[endingId] = Date.now();
  meta.stats.completions++;
  if (!meta.stats.bestTime || S.elapsed < meta.stats.bestTime) meta.stats.bestTime = Math.floor(S.elapsed);
  saveMeta();
  unlockAchievement('chapter4');
  unlockAchievement(endingId === 'bell' ? 'endingBell' : endingId === 'late' ? 'endingLate' : 'endingSecret');
  if (Object.keys(meta.endings).length >= 3) unlockAchievement('allEndings');
  if (S.hints === 0) unlockAchievement('noHintGame');
  if (S.elapsed <= 1800) unlockAchievement('speed30');
  if (S.elapsed <= 900) unlockAchievement('speed15');
  const r = rating();
  if (r === 'S') unlockAchievement('rankS');
  checkCountAchievements();
  try { localStorage.removeItem('fogharbour_auto'); } catch (e) { /* ignore */ }
  if (endingId === 'bell') sfx('bellBig');
  else sfx('unlock');
  const ending = ENDINGS[endingId];
  openModal(`${ending.icon} ${lang() === 'zh' ? ending.zh : ending.en}`, body => {
    body.appendChild(el('p', '', lang() === 'zh' ? ending.body[0] : ending.body[1]));
    if (endingId === 'secret' && S.letters.length >= 6) {
      body.appendChild(el('p', '', lang() === 'zh'
        ? '六封信在怀里发烫。守夜人的路，你替他走完了。'
        : 'Six letters warm against your chest. You finished the keeper\u2019s road for him.'));
    }
    body.appendChild(el('div', 'rating-big', r));
    body.appendChild(el('p', 'muted', `${t('rating')} ${r} · ${t('score')} ${score()}`));
    const table = el('table', 'stat-table');
    const rows = [
      [t('time'), fmtTime(S.elapsed)],
      [t('hintsUsed'), S.hints],
      [t('badges'), `${S.badges}/12`],
      [t('letters'), `${S.letters.length}/6`],
      [t('explored'), exploredPct() + '%'],
      [t('seedLabel'), S.seed],
    ];
    for (const [k, v] of rows) {
      const tr = el('tr');
      tr.appendChild(el('td', '', k));
      tr.appendChild(el('td', '', String(v)));
      table.appendChild(tr);
    }
    body.appendChild(table);
    const actions = el('div', 'morse-keys');
    actions.appendChild(button('big-check', t('playAgain'), () => {
      closeModal();
      startGame(S.mode);
    }));
    actions.appendChild(button('ghost-btn', t('gallery'), () => openGallery()));
    actions.appendChild(button('ghost-btn', t('toTitle'), () => {
      closeModal();
      showTitle();
    }));
    body.appendChild(actions);
  });
}

/* ---------------- puzzles ---------------- */
const TYPE_HINT = {
  code: 'codeHint', gear: 'gearHint', clock: 'clockHint', star: 'starHint',
  bell: 'bellHint', colour: 'colourHint', sliding: 'slideHint', morse: 'morseHint',
  chem: 'chemHint', pipe: 'pipeHint', mirror: 'mirrorHint', buoyancy: 'buoyHint',
  balance: 'balanceHint', keyteeth: 'keyHint',
};

function solvePuzzle(pid) {
  const p = PUZZLES[pid];
  if (S.solved[pid]) return;
  S.solved[pid] = true;
  lastProgressAt = Date.now();
  nudgeShownFor = '';
  closeModal();
  sfx('unlock');
  let msg = `${lang() === 'zh' ? p.zh : p.en} — ${t('solved')}`;
  for (const itemId of p.reward) {
    if (!hasItem(itemId)) {
      S.inv.push(itemId);
      msg += ` ${t('gotItem')}${itemName(itemId)}`;
    }
  }
  message(msg, 'ok');
  toast(t('solved'));
  let chapterCrossed = null;
  if (p.unlock && !S.unlocked.includes(p.unlock)) {
    S.unlocked.push(p.unlock);
    const fromCh = ROOM_BY_ID[p.room].ch;
    const toCh = ROOM_BY_ID[p.unlock].ch;
    if (toCh > fromCh) chapterCrossed = fromCh;
  }
  if (pid === 'bellMelody') toast(lang() === 'zh' ? '四钟齐鸣，雾都退了一步。' : 'Four bells ring; even the fog steps back.');
  checkCountAchievements();
  renderAll();
  autosave();
  if (chapterCrossed) setTimeout(() => chapterSummary(chapterCrossed), 650);
}

function openPuzzle(pid) {
  const p = PUZZLES[pid];
  if (S.solved[pid]) {
    openModal(lang() === 'zh' ? p.zh : p.en, body => {
      body.appendChild(el('p', '', `✓ ${t('puzzleDone')}`));
      if (p.clue && CLUES[p.clue]) {
        const clue = CLUES[p.clue];
        const box = el('div', 'clue-box');
        box.appendChild(el('p', '', fillTokens(lang() === 'zh' ? clue[2] : clue[3], S.answers)));
        body.appendChild(box);
      }
    });
    return;
  }
  const missing = p.need.filter(id => !hasItem(id));
  if (missing.length) {
    message(`${t('puzzleNeed')}${missing.map(itemName).join(lang() === 'zh' ? '、' : ', ')}`, 'warn');
    sfx('wrong');
    return;
  }
  const body = openModal(lang() === 'zh' ? p.zh : p.en, bodyEl => {
    bodyEl.appendChild(el('p', 'muted', t(TYPE_HINT[p.type])));
    if (p.clue && S.clues.includes(p.clue)) {
      const clue = CLUES[p.clue];
      const box = el('div', 'clue-box');
      box.appendChild(el('p', '', fillTokens(lang() === 'zh' ? clue[2] : clue[3], S.answers)));
      bodyEl.appendChild(box);
    } else if (p.clue) {
      bodyEl.appendChild(el('p', 'muted', lang() === 'zh'
        ? '（相关线索还没找到——在房间里多看看，或用提示。）'
        : '(The related clue is still unfound — search the room, or use a hint.)'));
    }
    const stage = el('div', 'puzzle-stage');
    stage.id = 'puzzle-stage';
    bodyEl.appendChild(stage);
    const feedback = el('div', 'puzzle-feedback');
    feedback.id = 'puzzle-feedback';
    bodyEl.appendChild(feedback);
  });
  const stage = body.querySelector('#puzzle-stage');
  const feedback = body.querySelector('#puzzle-feedback');
  const fail = () => {
    S.attempts[pid] = (S.attempts[pid] || 0) + 1;
    feedback.textContent = t('wrongTry');
    feedback.className = 'puzzle-feedback bad';
    shakeModal();
    sfx('wrong');
  };
  const succeed = () => {
    feedback.textContent = t('solved');
    feedback.className = 'puzzle-feedback good';
    setTimeout(() => solvePuzzle(pid), 420);
  };
  PUZZLE_WIDGETS[p.type](stage, { pid, fail, succeed, feedback });
}

function checkButton(stage, onCheck) {
  stage.appendChild(button('big-check', t('check'), onCheck));
}

const PUZZLE_WIDGETS = {
  code(stage, ctx) {
    let entry = '';
    const display = el('div', 'code-display');
    const digits = [];
    for (let i = 0; i < 4; i++) {
      const d = el('div', 'code-digit', '–');
      digits.push(d);
      display.appendChild(d);
    }
    stage.appendChild(display);
    const render = () => digits.forEach((d, i) => { d.textContent = entry[i] || '–'; });
    const pad = el('div', 'keypad');
    const press = key => {
      sfx('click');
      if (key === 'C') entry = '';
      else if (key === '⌫') entry = entry.slice(0, -1);
      else if (entry.length < 4) entry += key;
      render();
      if (entry.length === 4) {
        if (Number(entry) === S.answers.code) ctx.succeed();
        else { ctx.fail(); entry = ''; setTimeout(render, 450); }
      }
    };
    for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫']) {
      pad.appendChild(button('', key, () => press(key)));
    }
    stage.appendChild(pad);
    render();
  },

  gear(stage, ctx) { dialWidget(stage, ctx, S.answers.gear, '⚙'); },
  star(stage, ctx) { dialWidget(stage, ctx, S.answers.star, '✦'); },

  clock(stage, ctx) {
    let hh = 12, mm = 0;
    const display = el('div', 'code-display');
    const hEl = el('div', 'code-digit', '12');
    const colon = el('div', 'code-digit', ':');
    colon.style.width = '34px';
    const mEl = el('div', 'code-digit', '00');
    display.append(hEl, colon, mEl);
    stage.appendChild(display);
    const render = () => {
      hEl.textContent = String(hh);
      mEl.textContent = String(mm).padStart(2, '0');
    };
    const row = el('div', 'dial-row');
    const stepper = (label, delta, apply) => {
      const unit = el('div', 'dial-unit');
      unit.appendChild(el('span', 'dial-label', label));
      const st = el('div', 'stepper');
      st.appendChild(button('', '−', () => { apply(-delta); render(); sfx('gear'); }));
      st.appendChild(button('', '+', () => { apply(delta); render(); sfx('gear'); }));
      unit.appendChild(st);
      return unit;
    };
    row.appendChild(stepper(t('hour'), 1, d => { hh = ((hh - 1 + d + 12) % 12) + 1; }));
    row.appendChild(stepper(t('minute'), 5, d => { mm = (mm + d + 60) % 60; }));
    stage.appendChild(row);
    checkButton(stage, () => {
      if (hh === S.answers.clockH && mm === S.answers.clockM) ctx.succeed();
      else ctx.fail();
    });
    render();
  },

  bell(stage, ctx) { sequenceWidget(stage, ctx, S.answers.bell, 'bell'); },
  colour(stage, ctx) { sequenceWidget(stage, ctx, S.answers.colour, 'colour'); },

  sliding(stage, ctx) {
    const rnd = mulberry(S.answers.slideSeed);
    let tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0];
    const neighbours = idx => {
      const r = Math.floor(idx / 3), c = idx % 3, out = [];
      if (r > 0) out.push(idx - 3);
      if (r < 2) out.push(idx + 3);
      if (c > 0) out.push(idx - 1);
      if (c < 2) out.push(idx + 1);
      return out;
    };
    for (let i = 0; i < 60; i++) {
      const gap = tiles.indexOf(0);
      const options = neighbours(gap);
      const pick = options[Math.floor(rnd() * options.length)];
      [tiles[gap], tiles[pick]] = [tiles[pick], tiles[gap]];
    }
    if (tiles.every((v, i) => v === (i + 1) % 9)) [tiles[7], tiles[8]] = [tiles[8], tiles[7]];
    let moves = 0;
    const grid = el('div', 'tile-grid');
    const movesEl = el('div', 'dial-label', `${t('moves')} 0`);
    const render = () => {
      grid.innerHTML = '';
      tiles.forEach((v, idx) => {
        const cell = button('tile-cell' + (v === 0 ? ' empty' : ''), v ? String(v) : '', () => {
          const gap = tiles.indexOf(0);
          if (!neighbours(gap).includes(idx)) { sfx('wrong'); return; }
          [tiles[gap], tiles[idx]] = [tiles[idx], tiles[gap]];
          moves++;
          movesEl.textContent = `${t('moves')} ${moves}`;
          sfx('gear');
          render();
          if (tiles.every((val, i) => val === (i + 1) % 9)) ctx.succeed();
        });
        grid.appendChild(cell);
      });
    };
    stage.appendChild(grid);
    stage.appendChild(movesEl);
    render();
  },

  morse(stage, ctx) {
    let entry = '';
    const display = el('div', 'morse-display', '·');
    stage.appendChild(display);
    const target = el('p', 'muted',
      `${lang() === 'zh' ? '目标词' : 'Target'}: ${S.answers.morseWord}`);
    stage.appendChild(target);
    const render = () => { display.textContent = entry || '·'; };
    const keys = el('div', 'morse-keys');
    const beep = long => { tone(880, long ? 0.34 : 0.12, 'sine', 0.14); };
    keys.appendChild(button('', t('dot'), () => { entry += '.'; beep(false); render(); }));
    keys.appendChild(button('', t('dash'), () => { entry += '-'; beep(true); render(); }));
    keys.appendChild(button('', t('letterGap'), () => {
      if (entry && !entry.endsWith(' ')) entry += ' ';
      render();
    }));
    keys.appendChild(button('', t('clear'), () => { entry = ''; render(); }));
    stage.appendChild(keys);
    stage.appendChild(button('big-check', t('send'), () => {
      const expected = S.answers.morseWord.split('').map(c => MORSE[c]).join(' ');
      if (entry.trim() === expected) ctx.succeed();
      else ctx.fail();
    }));
    render();
  },

  chem(stage, ctx) {
    const labels = lang() === 'zh'
      ? ['蓝矾', '硫磺', '清水'] : ['Blue vitriol', 'Sulphur', 'Water'];
    const values = [0, 0, 0];
    labels.forEach((label, i) => {
      const row = el('div', 'slider-row');
      row.appendChild(el('label', '', label));
      const input = el('input');
      input.type = 'range'; input.min = 0; input.max = 6; input.value = 0;
      const out = el('output', '', '0');
      input.addEventListener('input', () => {
        values[i] = Number(input.value);
        out.textContent = input.value;
      });
      row.appendChild(input);
      row.appendChild(out);
      stage.appendChild(row);
    });
    checkButton(stage, () => {
      if (values.every((v, i) => v === S.answers.chem[i])) ctx.succeed();
      else ctx.fail();
    });
  },

  pipe(stage, ctx) {
    /* 3x2 grid. Shapes: corner openings N,E; straight openings E,W.
       Solution rotations make one path from left edge to right edge. */
    const shapes = ['corner', 'straight', 'corner', 'corner', 'straight', 'corner'];
    const solution = [2, 1, 1, 0, 0, 3];
    const rnd = mulberry(S.answers.pipeSeed);
    const rots = solution.map(sol => (sol + 1 + Math.floor(rnd() * 3)) % 4);
    const grid = el('div', 'pipe-grid');
    grid.style.gridTemplateColumns = 'repeat(3, 92px)';
    const svgFor = (shape, rot) => {
      const paths = shape === 'straight'
        ? '<path d="M0 50 H100" />'
        : '<path d="M50 0 V50 H100" />';
      return `<svg viewBox="0 0 100 100" style="transform:rotate(${rot * 90}deg)">
        <rect width="100" height="100" fill="#16223a"/>
        <g fill="none" stroke="#7d8aa0" stroke-width="26" stroke-linecap="round">${paths}</g>
        <g fill="none" stroke="#cfe2f5" stroke-width="9" stroke-linecap="round">${paths}</g>
        <circle cx="50" cy="50" r="10" fill="#c9a45c"/></svg>`;
    };
    const render = () => {
      grid.innerHTML = '';
      shapes.forEach((shape, i) => {
        const cell = button('pipe-cell', '', () => {
          rots[i] = (rots[i] + 1) % 4;
          sfx('gear');
          render();
        });
        cell.innerHTML = svgFor(shape, rots[i]);
        cell.title = t('rotateHint');
        grid.appendChild(cell);
      });
    };
    const flow = el('p', 'muted', lang() === 'zh' ? '水 → 从左下进，右上出' : 'Water → in at lower-left, out at upper-right');
    stage.appendChild(flow);
    stage.appendChild(grid);
    checkButton(stage, () => {
      const ok = rots.every((rot, i) =>
        shapes[i] === 'straight' ? rot % 2 === solution[i] % 2 : rot === solution[i]);
      if (ok) { sfx('splash'); ctx.succeed(); } else ctx.fail();
    });
    render();
  },

  mirror(stage, ctx) {
    const angles = [0, 0, 0];
    const box = el('div', 'beam-box');
    stage.appendChild(box);
    const renderBeam = () => {
      const correct = angles.filter((a, i) => a === S.answers.mirror[i]).length;
      const pts = [[30, 60], [170, 60], [300, 150], [430, 60], [560, 60]];
      const mirrorSvg = [170, 300, 430].map((mx, i) => {
        const my = i === 1 ? 150 : 60;
        const deg = angles[i] * 45;
        return `<g transform="translate(${mx} ${my}) rotate(${deg})">
          <rect x="-6" y="-46" width="12" height="92" rx="5" fill="#dfeaf8" stroke="#c9a45c" stroke-width="3"/></g>
          <circle cx="${mx}" cy="${my}" r="7" fill="#c9a45c"/>`;
      }).join('');
      box.innerHTML = `<svg viewBox="0 0 600 220">
        <rect width="600" height="220" fill="#0a1222"/>
        <polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none"
          stroke="rgba(255,233,187,${0.25 + correct * 0.25})" stroke-width="5" stroke-linejoin="round"/>
        <circle cx="30" cy="60" r="14" fill="#ffd9a0"/>
        <rect x="548" y="18" width="24" height="88" rx="6" fill="${correct === 3 ? '#7fd08c' : '#46536a'}"/>
        ${mirrorSvg}</svg>`;
    };
    const row = el('div', 'dial-row');
    const labels = lang() === 'zh' ? ['镜一', '镜二', '镜三'] : ['Mirror 1', 'Mirror 2', 'Mirror 3'];
    labels.forEach((label, i) => {
      const unit = el('div', 'dial-unit');
      unit.appendChild(el('span', 'dial-label', label));
      const value = el('span', 'dial-value', '0°');
      const st = el('div', 'stepper');
      const step = d => {
        angles[i] = (angles[i] + d + 8) % 8;
        value.textContent = (angles[i] * 45) + '°';
        sfx('gear');
        renderBeam();
      };
      st.appendChild(button('', '↺', () => step(-1)));
      st.appendChild(button('', '↻', () => step(1)));
      unit.appendChild(value);
      unit.appendChild(st);
      row.appendChild(unit);
    });
    stage.appendChild(row);
    checkButton(stage, () => {
      if (angles.every((a, i) => a === S.answers.mirror[i])) ctx.succeed();
      else ctx.fail();
    });
    renderBeam();
  },

  buoyancy(stage, ctx) {
    let floats = 2, weights = 1;
    const depth = () => 10 + weights * 3 - floats * 2;
    const display = el('div', 'code-display');
    const depthEl = el('div', 'code-digit', '');
    depthEl.style.width = '150px';
    display.appendChild(depthEl);
    stage.appendChild(display);
    const info = el('p', 'muted', '');
    stage.appendChild(info);
    const render = () => {
      depthEl.textContent = depth() + ' m';
      info.textContent = `${t('targetDepth')} ${S.answers.buoy} m · ` +
        `${lang() === 'zh' ? '浮筒' : 'Floats'} ${floats} · ${lang() === 'zh' ? '配重' : 'Weights'} ${weights}`;
    };
    const keys = el('div', 'morse-keys');
    const adjust = (which, d) => {
      if (which === 'f') floats = clamp(floats + d, 0, 6);
      else weights = clamp(weights + d, 0, 6);
      sfx('splash');
      render();
    };
    keys.appendChild(button('', t('addFloat'), () => adjust('f', 1)));
    keys.appendChild(button('', t('removeFloat'), () => adjust('f', -1)));
    keys.appendChild(button('', t('addWeight'), () => adjust('w', 1)));
    keys.appendChild(button('', t('removeWeight'), () => adjust('w', -1)));
    stage.appendChild(keys);
    checkButton(stage, () => {
      if (depth() === S.answers.buoy) ctx.succeed();
      else ctx.fail();
    });
    render();
  },

  balance(stage, ctx) {
    const weights = [1, 2, 4, 7];
    const on = new Set();
    const info = el('p', '', '');
    stage.appendChild(info);
    const row = el('div', 'weight-row');
    const render = () => {
      const sum = [...on].reduce((a, b) => a + b, 0);
      info.textContent = `${t('balanceTarget')} ${S.answers.balance} · ${t('balanceNow')} ${sum}`;
      row.querySelectorAll('button').forEach((b, i) => {
        b.classList.toggle('on', on.has(weights[i]));
      });
    };
    for (const w of weights) {
      row.appendChild(button('weight-btn', `${w} ${lang() === 'zh' ? '斤' : 'jin'}`, () => {
        if (on.has(w)) on.delete(w); else on.add(w);
        sfx('gear');
        render();
      }));
    }
    stage.appendChild(row);
    checkButton(stage, () => {
      const sum = [...on].reduce((a, b) => a + b, 0);
      if (sum === S.answers.balance) ctx.succeed();
      else ctx.fail();
    });
    render();
  },

  keyteeth(stage, ctx) {
    const heights = [0, 0, 0, 0, 0];
    const row = el('div', 'teeth-row');
    const render = () => {
      row.innerHTML = '';
      heights.forEach((h, i) => {
        const unit = el('div', 'tooth-unit');
        const bar = el('div', 'tooth-bar');
        bar.style.height = (18 + h * 38) + 'px';
        unit.appendChild(bar);
        unit.appendChild(button('small-btn', String(h), () => {
          heights[i] = (heights[i] + 1) % 4;
          sfx('gear');
          render();
        }));
        row.appendChild(unit);
      });
    };
    stage.appendChild(row);
    stage.appendChild(el('p', 'muted', t('toothHint')));
    checkButton(stage, () => {
      if (heights.every((h, i) => h === S.answers.teeth[i])) ctx.succeed();
      else ctx.fail();
    });
    render();
  },
};

function dialWidget(stage, ctx, targets, glyph) {
  const values = targets.map(target => (target + 5) % 12);
  const row = el('div', 'dial-row');
  const labels = lang() === 'zh' ? ['一', '二', '三'] : ['I', 'II', 'III'];
  const needles = [];
  const valueEls = [];
  const render = () => {
    values.forEach((v, i) => {
      needles[i].style.transform = `rotate(${v * 30}deg)`;
      valueEls[i].textContent = `${glyph} ${v * 30}°`;
    });
  };
  targets.forEach((target, i) => {
    const unit = el('div', 'dial-unit');
    unit.appendChild(el('span', 'dial-label', labels[i]));
    const face = button('dial-face', '', () => {
      values[i] = (values[i] + 1) % 12;
      sfx('gear');
      render();
    });
    face.title = t('rotateHint');
    for (let k = 0; k < 12; k++) {
      const tick = el('span', 'dial-tick' + (k === target ? ' target' : ''));
      tick.style.transform = `rotate(${k * 30}deg)`;
      face.appendChild(tick);
    }
    const needle = el('span', 'dial-needle');
    face.appendChild(needle);
    face.appendChild(el('span', 'dial-hub'));
    needles.push(needle);
    unit.appendChild(face);
    const value = el('span', 'dial-value', '');
    valueEls.push(value);
    unit.appendChild(value);
    const st = el('div', 'stepper');
    st.appendChild(button('', '↺', () => { values[i] = (values[i] + 11) % 12; sfx('gear'); render(); }));
    st.appendChild(button('', '↻', () => { values[i] = (values[i] + 1) % 12; sfx('gear'); render(); }));
    unit.appendChild(st);
    row.appendChild(unit);
  });
  stage.appendChild(row);
  checkButton(stage, () => {
    if (values.every((v, i) => v === targets[i])) ctx.succeed();
    else ctx.fail();
  });
  render();
}

function sequenceWidget(stage, ctx, sequence, kind) {
  const names = kind === 'bell'
    ? (lang() === 'zh' ? ['一钟', '二钟', '三钟', '四钟'] : ['Bell I', 'Bell II', 'Bell III', 'Bell IV'])
    : (lang() === 'zh' ? ['红', '橙', '绿', '蓝'] : ['Red', 'Amber', 'Green', 'Blue']);
  const colours = ['#e05545', '#e8a13c', '#57b06a', '#4a86c9'];
  let input = [];
  let playing = false;
  const status = el('p', 'muted', t('listenFirst'));
  const progress = el('p', '', '○ ○ ○ ○ ○');
  const row = el('div', kind === 'bell' ? 'bell-row' : 'lamp-row');
  const buttons = [];
  const renderProgress = () => {
    progress.textContent = sequence.map((_, i) => i < input.length ? '●' : '○').join(' ');
  };
  const flash = i => {
    const b = buttons[i];
    b.classList.add(kind === 'bell' ? 'ringing' : 'lit');
    if (kind === 'bell') bellTone(i);
    else tone([392, 494, 587, 740][i], 0.4, 'sine', 0.15);
    setTimeout(() => b.classList.remove('ringing', 'lit'), 460);
  };
  const play = () => {
    if (playing) return;
    playing = true;
    input = [];
    renderProgress();
    status.textContent = t('listenFirst');
    sequence.forEach((note, i) => {
      setTimeout(() => flash(note), 650 + i * 720);
    });
    setTimeout(() => {
      playing = false;
      status.textContent = t('yourTurn');
    }, 650 + sequence.length * 720);
  };
  names.forEach((name, i) => {
    const b = button(kind === 'bell' ? 'bell-btn' : 'lamp-btn', name, () => {
      if (playing) return;
      flash(i);
      if (sequence[input.length] === i) {
        input.push(i);
        renderProgress();
        if (input.length === sequence.length) ctx.succeed();
      } else {
        input = [];
        renderProgress();
        ctx.feedback.textContent = t('seqWrong');
        ctx.feedback.className = 'puzzle-feedback bad';
        shakeModal();
        sfx('wrong');
        setTimeout(play, 800);
      }
    });
    if (kind === 'colour') {
      b.style.background = colours[i];
      b.style.color = colours[i];
    }
    buttons.push(b);
    row.appendChild(b);
  });
  stage.appendChild(status);
  stage.appendChild(row);
  stage.appendChild(progress);
  stage.appendChild(button('ghost-btn', t('replaySeq'), play));
  renderProgress();
  setTimeout(play, 500);
}

/* ---------------- game flow ---------------- */
function showTitle() {
  $('title-screen').classList.remove('hidden');
  $('game-screen').classList.add('hidden');
  $('btn-continue').disabled = !readSlot('fogharbour_auto');
  applyLang();
}
function showGame() {
  $('title-screen').classList.add('hidden');
  $('game-screen').classList.remove('hidden');
}
function startGame(mode, seed) {
  const useSeed = seed || Math.floor(Math.random() * 900000000) + 10000000;
  S = freshState(useSeed, mode || 'normal');
  meta.stats.games++;
  saveMeta();
  combineArmed = false;
  lastProgressAt = Date.now();
  showGame();
  renderAll();
  message(L(ROOM_BY_ID.base.sub));
  autosave();
  if (mode !== 'speed') showStory('intro');
  sfx('door');
}
function continueGame() {
  const auto = readSlot('fogharbour_auto');
  if (auto) loadState(auto);
  else startGame('normal');
}

/* ---------------- screenshot presets (?shot=room|puzzle|map|title) --- */
function presetState() {
  const state = freshState(20261222, 'normal');
  state.tutorialStep = 99;
  state.elapsed = 754;
  state.badges = 2;
  state.letters = ['letter1'];
  state.clues = ['codePlaque', 'gearMarks', 'keeperDiary'];
  state.explored = { baseWindow: true, basePlaque: true, baseCabinet: true, gearDial: true };
  return state;
}
function applyShot(shot) {
  document.body.classList.add('show-labels');
  if (shot === 'title') { showTitle(); return; }
  S = presetState();
  if (shot === 'room') {
    S.room = 'gear';
    S.unlocked = ['base', 'gear'];
    S.solved = { codeLock: true };
    S.inv = ['litLamp', 'greasedCrank', 'brassKey', 'screwdriver', 'oilCan'];
    S.selected = 'greasedCrank';
    showGame();
    renderAll();
    message(lang() === 'zh'
      ? '三只巨齿轮咬着雾港的时间。把指针转到绿色刻度。'
      : 'Three great gears hold Fogharbour\u2019s time. Turn the needles to the green marks.');
  } else if (shot === 'puzzle') {
    S.room = 'base';
    S.inv = ['litLamp', 'screwdriver', 'oilCan', 'brassFrame'];
    showGame();
    renderAll();
    openPuzzle('codeLock');
    const body = $('modal-body');
    const notes = el('div', 'note-list');
    notes.style.marginTop = '16px';
    const head = el('h3', '', `✎ ${t('notebookTitle')}`);
    notes.appendChild(head);
    for (const clueId of ['codePlaque']) {
      const clue = CLUES[clueId];
      const card = el('div', 'note-card');
      card.appendChild(el('h3', '', lang() === 'zh' ? clue[0] : clue[1]));
      card.appendChild(el('p', '', fillTokens(lang() === 'zh' ? clue[2] : clue[3], S.answers)));
      notes.appendChild(card);
    }
    body.appendChild(notes);
  } else if (shot === 'map') {
    S.room = 'lookout';
    S.unlocked = ROOMS.map(r => r.id);
    S.solved = { codeLock: true, gearAlign: true, clockSet: true, starAlign: true,
      colourSeq: true, sliding: true, morse: true, chem: true, pipe: true };
    S.badges = 7;
    S.letters = ['letter1', 'letter2', 'letter3', 'letter4'];
    S.elapsed = 2130;
    S.explored = Object.fromEntries(
      ROOMS.flatMap(r => r.hs.map(h => h[0])).slice(0, 96).map(id => [id, true]));
    S.inv = ['litLamp', 'telescope', 'mirror', 'grapple'];
    showGame();
    renderAll();
    openMap();
  }
}

/* ---------------- wiring ---------------- */
function wire() {
  const on = (id, fn) => $(id).addEventListener('click', () => { ensureAudio(); fn(); });
  on('btn-new', () => startGame('normal'));
  on('btn-continue', continueGame);
  on('btn-speed', () => startGame('speed'));
  on('btn-casual', () => startGame('casual'));
  on('btn-load', () => {
    if (!S) { S = freshState(1, 'normal'); }
    openSaveLoad();
  });
  on('btn-gallery', openGallery);
  on('btn-achievements-title', openAchievements);
  on('btn-settings-title', openSettings);
  on('btn-lang-title', switchLanguage);
  on('btn-notebook', openNotebook);
  on('btn-map', openMap);
  on('btn-hint', openHints);
  on('btn-achievements', openAchievements);
  on('btn-save', openSaveLoad);
  on('btn-settings', openSettings);
  on('btn-lang', switchLanguage);
  on('btn-menu', openMenu);
  on('btn-examine', examineSelected);
  on('btn-combine', () => {
    if (!S.selected) { message(t('selectFirst'), 'warn'); return; }
    combineArmed = !combineArmed;
    $('btn-combine').classList.toggle('armed', combineArmed);
    message(combineArmed ? t('combineArm') : t('useHint'));
    renderInventory();
  });
  on('modal-close', closeModal);
  $('modal-backdrop').addEventListener('click', closeModal);
  on('story-next', hideStory);
  on('story-skip', hideStory);
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      if (!$('story-root').classList.contains('hidden')) hideStory();
      else closeModal();
      return;
    }
    if (!S || $('game-screen').classList.contains('hidden')) return;
    if (!$('modal-root').classList.contains('hidden')) return;
    const key = ev.key.toLowerCase();
    if (key === 'n') openNotebook();
    else if (key === 'm') openMap();
    else if (key === 'h') openHints();
  });
  document.addEventListener('pointerdown', ensureAudio, { once: true });
}

/* ---------------- loops ---------------- */
let lastFrame = 0;
function drawLoop(now) {
  requestAnimationFrame(drawLoop);
  if (!window.FHScenes) return;
  if (meta.motion && now - lastFrame < 240) return;
  lastFrame = now;
  const t = meta.motion ? 1200 : now;
  if (!$('story-root').classList.contains('hidden')) {
    const ctx = $('story-canvas').getContext('2d');
    window.FHScenes.drawTitle(ctx, t, false);
  } else if (!$('title-screen').classList.contains('hidden')) {
    const ctx = $('title-canvas').getContext('2d');
    window.FHScenes.drawTitle(ctx, t, false);
  } else if (S) {
    const ctx = $('scene').getContext('2d');
    window.FHScenes.drawScene(ctx, ROOM_BY_ID[S.room], S, t);
  }
}
setInterval(() => {
  if (!S || S.ended) return;
  if ($('game-screen').classList.contains('hidden')) return;
  S.elapsed += 0.5;
  $('hud-timer').textContent = S.mode === 'casual' ? t('casualNoTimer') : fmtTime(S.elapsed);
  if (Math.floor(S.elapsed) % 10 === 0) {
    $('hud-score').textContent = `${t('score')} ${score()}`;
    autosave();
  }
  const pid = currentObjectivePuzzle();
  if (pid && Date.now() - lastProgressAt > 180000 && nudgeShownFor !== pid &&
      $('modal-root').classList.contains('hidden')) {
    nudgeShownFor = pid;
    toast(t('stuckNudge'));
  }
}, 500);

/* ---------------- init ---------------- */
(function init() {
  const params = new URLSearchParams(location.search);
  if (params.get('lang') === 'en') meta.lang = 'en';
  if (params.get('lang') === 'zh') meta.lang = 'zh';
  applySettings();
  wire();
  applyLang();
  const shot = params.get('shot');
  if (shot) applyShot(shot);
  else if (params.get('seed')) startGame(params.get('mode') || 'normal', Number(params.get('seed')));
  else showTitle();
  requestAnimationFrame(drawLoop);
})();

/* Small public API: used by the automated walkthrough test and handy
   for curious players in the console. */
window.Fogharbour = {
  state: () => S,
  meta: () => meta,
  startGame, travel, giveItem, solvePuzzle, openPuzzle,
  answers: () => (S ? S.answers : null),
  score, exploredPct, rating,
};
