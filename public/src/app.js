import { ChordInput, physical } from './keyboard.js';
import { lessons, modules, targets, introduced } from './curriculum.js';
import { strokeTranslation, translate } from './translation.js';
import { repository, eligible, recordStroke, recordTarget, recordSession } from './progress.js';
import { exercises, passed, reviewQueue } from './exercises.js';
import { icon, escape, action, chapter, codesFor, lessonKeys, fingerHint, keyboard } from './view.js';
import { createCloudSync } from './cloud-progress.js';

const main = document.querySelector('#main');
const sidebar = document.querySelector('#sidebar');
const topbar = document.querySelector('#topbar');
const settings = document.querySelector('#settings');
const cloud = document.querySelector('#cloud');
let storage;
try { storage = window.localStorage; } catch { /* Embedded browsers can block local storage. */ }
const repo = repository(storage);
const progress = repo.load();
let saved = Boolean(storage);
let screen = progress.started ? 'course' : 'welcome';
let lessonIndex = 0;
let stage = 'discover';
let session = null;
let demoIndex = 0;
let demoStep = 0;
let accents = true;
let reveal = false;
let feedback = null;
let pending = 0;
let hardware = null;
let chartMode = 'guided';
let visibleModule = 0;
const total = () => lessons.filter(lesson => progress.mastered[lesson.id]).length;
const nextIndex = () => lessons.findIndex(lesson => !progress.mastered[lesson.id] && eligible(lesson, progress.mastered));
const learned = () => [...new Set(lessons.filter(lesson => progress.mastered[lesson.id]).flatMap(lesson => [
  ...lesson.newItems, ...(lesson.applicationItems ?? [])
]))];
const current = () => lessons[lessonIndex];
const item = () => session?.queue[session.index];
const target = () => targets.get(item()?.id);
const isReview = () => session?.kind === 'review' || session?.kind === 'daily';
const isDark = () => progress.settings.theme === 'dark' || (progress.settings.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
const paintTheme = () => document.documentElement.dataset.theme = isDark() ? 'dark' : 'light';
let syncStatus = '';
const cloudSync = createCloudSync({
  storage, initial: progress,
  onUpdate: state => {
    saved = repo.save(state);
    if (screen === 'course' || screen === 'welcome') {
      screen = state.started ? 'course' : 'welcome';
      visibleModule = lessons[nextIndex()]?.module ?? 0;
      renderLanding();
      renderSidebar();
    } else if (screen === 'progress') renderProgress();
  },
  onStatus: message => {
    syncStatus = message;
    topbar.querySelector('[data-action="cloud"]')?.setAttribute('title', message);
    const status = cloud.querySelector('.sync-status');
    if (status) status.textContent = message;
  }
});
const save = () => { saved = repo.save(progress); cloudSync.capture(progress); };
const toggle = (name, value, on) => '<button class="segment" data-action="' + name + ':' + value + '" aria-pressed="' + on + '">' + escape(value === 'roll' ? 'Arpeggiation' : value === 'chord' ? 'Simultaneous' : value[0].toUpperCase() + value.slice(1)) + '</button>';

const input = new ChordInput(receiveStroke, (held, buffered) => {
  main.querySelectorAll('[data-key]').forEach(key => {
    key.classList.toggle('held', held.has(key.dataset.key));
    key.classList.toggle('buffered', buffered.has(key.dataset.key) && !held.has(key.dataset.key));
  });
});
input.setMode(progress.settings.input);
paintTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { paintTheme(); renderTop(); });

function renderTop() {
  topbar.innerHTML = '<button class="brand" data-action="home"><img src="./mark.svg" alt="" width="34" height="34"><span>Lapwing<span class="brand-studio"> Studio</span></span></button>' +
    '<div class="top-actions"><span class="local-label"><i></i>' + (saved ? 'Progress saved on this device' : 'Progress available for this session') + '</span>' +
    '<button class="secondary sync-button" data-action="cloud" title="' + escape(syncStatus || 'Sync progress across devices') + '">Cloud sync</button>' +
    '<button class="icon-button" data-action="theme" aria-label="Switch to ' + (isDark() ? 'light' : 'dark') + ' mode" title="Toggle color mode">' + icon(isDark() ? 'sun' : 'moon') + '</button>' +
    '<button class="icon-button" data-action="settings" aria-label="Settings" title="Settings">' + icon('gear') + '</button></div>';
}

function renderSidebar() {
  const nav = (id, label, glyph, active) => '<button class="nav-item ' + (active ? 'selected' : '') + '" data-action="' + id + '"' + (active ? ' aria-current="page"' : '') + '>' + icon(glyph, 18) + '<span>' + label + '</span></button>';
  sidebar.innerHTML = '<nav class="nav">' +
    nav('home', 'Learn', 'book', ['welcome', 'course', 'lesson'].includes(screen) && !isReview()) +
    nav('practice', 'Practice', 'pulse', screen === 'practice' || isReview()) +
    nav('progress', 'Progress', 'chart', screen === 'progress') +
    nav('hardware', 'Keyboard test', 'keys', screen === 'hardware') + '</nav>' +
    '<div class="sidebar-course"><div class="sidebar-label">COURSE OUTLINE</div>' +
    modules.map((module, index) => {
      const list = lessons.map((lesson, idx) => ({ lesson, idx })).filter(({ lesson }) => lesson.module === index);
      const open = visibleModule === index;
      return '<button class="module-nav" aria-expanded="' + open + '" data-action="module:' + index + '"><span>' + escape(module.name) + '</span>' + icon('chevron', 14) + '</button>' +
        (open ? '<ul class="subnav">' + list.map(({ lesson, idx }) => {
          const complete = Boolean(progress.mastered[lesson.id]);
          const available = eligible(lesson, progress.mastered);
          return '<li><button data-action="lesson:' + idx + '" ' + (available ? '' : 'disabled ') + 'class="' + (lessonIndex === idx && screen === 'lesson' && !isReview() ? 'current' : '') + '">' +
            (complete ? icon('check', 14) : available ? '<i></i>' : icon('lock', 13)) +
            '<span>' + escape(lesson.title) + '</span></button></li>';
        }).join('') + '</ul>' : '');
    }).join('') + '</div><footer class="sidebar-footer"><a href="https://lapwing.aerick.ca/" target="_blank" rel="noreferrer">Lapwing for Beginners ↗</a><a href="./credits.html">Credits &amp; sources</a></footer>';
}

function heroArt() {
  return '<div class="hero-art" aria-hidden="true"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="hero-keys"><div><small>A</small><strong>S</strong></div><div><small>C</small><strong>A</strong></div><div><small>P</small><strong>−T</strong></div></div><div class="art-result"><code>SAT</code><i></i><span>sat</span></div></div>';
}

function renderLanding() {
  const index = nextIndex();
  const fresh = !progress.started;
  const percent = Math.round(total() / lessons.length * 100);
  const next = lessons[index];
  const heroTitle = fresh ? 'Learn steno,<br>one chord at a time.' : next ? 'Pick up where<br>you left off.' : 'Keep your chords<br>feeling familiar.';
  main.innerHTML = '<div class="page"><div class="eyebrow">LAPWING THEORY</div><section class="hero"><div class="hero-copy"><h1>' + heroTitle + '</h1><p>' +
    (fresh ? 'A guided course for your MacBook keyboard. Start with a single key and build up to your first words.' :
      next ? 'Next up · ' + escape(next.title) : 'Review the shapes that need another pass and build a steady rhythm.') + '</p>' +
    action(fresh ? 'start' : next ? 'lesson:' + index : 'practice', fresh ? 'Start Learning' : next ? 'Continue learning' : 'Open practice', 'arrow', 'primary hero-action') +
    '</div>' + heroArt() + '</section>' +
    '<section class="path-section"><div class="section-title"><div><h2>Your learning path</h2><p>' + total() + ' of ' + lessons.length + ' lessons mastered</p></div><div class="course-percent"><div class="meter"><span style="width:' + percent + '%"></span></div><span>' + percent + '%</span></div></div>' +
    '<div class="module-grid">' + modules.map((module, idx) => {
      const members = lessons.filter(lesson => lesson.module === idx);
      const done = members.filter(lesson => progress.mastered[lesson.id]).length;
      const open = eligible(members[0], progress.mastered);
      return '<button class="module-card" data-action="lesson:' + lessons.indexOf(members.find(lesson => !progress.mastered[lesson.id]) ?? members[0]) + '" ' + (open ? '' : 'disabled') + '><span class="module-icon">' + icon(open ? (done === members.length ? 'check' : 'book') : 'lock', 18) + '</span><span><strong>' + escape(module.name) + '</strong><small>' + escape(module.detail) + '</small></span><span class="module-count">' + done + '/' + members.length + '</span></button>';
    }).join('') + '</div></section></div>';
}

function openLesson(index) {
  const lesson = lessons[index];
  if (!lesson || !eligible(lesson, progress.mastered)) return;
  resetInteraction();
  progress.started = true;
  save();
  lessonIndex = index;
  visibleModule = lesson.module;
  screen = 'lesson';
  stage = 'discover';
  demoIndex = 0;
  demoStep = 0;
  accents = true;
  render(true);
}

function resetInteraction() {
  clearTimeout(pending);
  pending = 0;
  input.clear();
  session = null;
  feedback = null;
  reveal = false;
  chartMode = 'guided';
}

function showScreen(name) {
  resetInteraction();
  screen = name;
  if (name === 'hardware') hardware = { index: 0, step: 0, misses: 0, result: null };
  render(true);
}

function renderLesson() {
  const lesson = current();
  const review = isReview();
  const phase = stage === 'active' ? item().phase : stage;
  const steps = ['Discover', 'Demonstrate', 'Imitate', 'Practice', 'Recall', 'Master'];
  const activeStep = steps.findIndex(step => step.toLowerCase() === phase.toLowerCase());
  const indexText = 'Lesson ' + (lessonIndex + 1) + ' of ' + lessons.length;
  main.innerHTML = '<div class="page lesson-page"><div class="crumb"><button data-action="' + (review ? 'practice' : 'home') + '">' + icon('back', 15) + (review ? 'Practice' : 'All lessons') + '</button><span>' + (review ? 'Guided practice' : indexText) + '</span></div>' +
    (review ? '' : '<ol class="stage-track" aria-label="Lesson stages">' + steps.map((step, index) => '<li ' + (index === activeStep ? 'aria-current="step"' : '') + ' class="' + (index === activeStep ? 'active' : index < activeStep ? 'past' : '') + '"><i></i>' + step + '</li>').join('') + '</ol>') +
    '<div id="lesson-body"></div></div>';
  const body = document.querySelector('#lesson-body');
  if (stage === 'discover') {
    const known = lessonKeys(introduced(lessonIndex - 1));
    const first = lesson.newItems[0] && targets.get(lesson.newItems[0]).strokes[0];
    body.innerHTML = '<section class="lesson-intro"><div class="eyebrow">' + escape(modules[lesson.module].name) + '</div><h1>' + escape(lesson.title) + '</h1><p>' + escape(lesson.intro) + '</p>' + action('demo', 'See the keys') + '</section>' +
      board(known, first ? codesFor(first) : [], false) +
      '<p class="lesson-note">Mastery requires ' + (lesson.mastery.minimumFirstTry * 100) + '% first-try recall. Take as much time as you need. <a href="' + chapter(lesson.chapter) + '" target="_blank" rel="noreferrer">Lapwing reference ↗</a></p>';
    return;
  }
  if (stage === 'demonstrate') {
    const ids = lesson.newItems.length ? lesson.newItems : lesson.priorItems.slice(0, 1);
    const sample = targets.get(ids[demoIndex]);
    const stroke = sample.strokes[demoStep];
    const through = [...introduced(lessonIndex - 1), ...ids.slice(0, demoIndex)];
    const highlighted = codesFor(stroke);
    const known = lessonKeys(through);
    sample.strokes.slice(0, demoStep).flatMap(codesFor).forEach(code => known.add(code));
    body.innerHTML = '<section class="lesson-intro compact"><div class="eyebrow">Watch the shape' + (ids.length > 1 ? ' · ' + (demoIndex + 1) + '/' + ids.length : '') + '</div><h1>' + escape(sample.label) + '</h1><p>' +
      (sample.strokes.length > 1 ? 'Stroke ' + (demoStep + 1) + ' of ' + sample.strokes.length + ' · ' : '') + '<code>' + escape(stroke) + '</code>' +
      ' · ' + (highlighted.length > 1 ? 'Press the highlighted keys together.' : 'Press the highlighted key.') +
      '</p></section>' + board(known, highlighted, accents) +
      '<div class="controls">' + action('replay', 'Replay', 'replay', 'secondary') + action('demo-next', demoIndex === ids.length - 1 && demoStep === sample.strokes.length - 1 ? 'Try it now' : 'Show next shape') + '</div>';
    return;
  }
  if (stage === 'master') {
    renderResult(body);
    return;
  }
  const exercise = target();
  const expected = exercise.strokes[session.strokeIndex];
  const recall = phase === 'Recall';
  const guided = (chartMode === 'guided' && !recall) || reveal;
  const highlighted = guided ? codesFor(expected) : [];
  const known = lessonKeys(review ? learned() : introduced(lessonIndex));
  const title = review ? session.title : lesson.title;
  body.innerHTML = '<div class="exercise-bar"><span>' + escape(title) + '</span><div class="meter"><span style="width:' + Math.round(session.index / session.queue.length * 100) + '%"></span></div>' +
    '<span>' + (session.kind === 'daily' ? '<span id="time-left">' + timeLeft() + '</span> left' : (session.index + 1) + ' / ' + session.queue.length) + '</span></div>' +
    '<section class="exercise-card"><div class="exercise-top"><div class="eyebrow">' + (item().application ? 'Apply the rule' : phase) + '</div>' +
    (recall ? '<span class="mode-label">Recall mode</span>' : '<div class="segments">' + toggle('view', 'guided', chartMode === 'guided') + toggle('view', 'recall', chartMode === 'recall') + '</div>') +
    '</div><h1>' + escape(exercise.label) + '</h1><p>' +
    (exercise.strokes.length > 1 ? 'Stroke ' + (session.strokeIndex + 1) + ' of ' + exercise.strokes.length + ' · ' : '') +
    (progress.settings.input === 'roll' ? 'Tap the keys, then press Space to submit.' : 'Press the keys, then release to submit.') + '</p>' +
    '<div class="stroke-slot">' + (guided ? '<code>' + escape(expected) + '</code>' : '<span>Think of the shape, then play it.</span>') + '</div></section>' +
    board(known, highlighted, false) + '<div class="feedback ' + (feedback?.ok ? 'success' : feedback ? 'retry' : '') + '" role="status">' +
    (feedback ? (feedback.ok ? icon('check', 17) : '') + '<span>' + escape(feedback.message) + '</span><code>' + escape(feedback.outline) + '</code>' + (feedback.translation ? '<span class="translation">→ ' + escape(feedback.translation) + '</span>' : '') :
      '<span>Listening for your stroke</span><i></i>') + '</div>' +
    '<div class="exercise-footer">' + (recall && !pending ? action('hint', reveal ? 'Hide hint' : 'Show hint', '', 'text-button') : '<span></span>') +
    (review ? action('finish', 'Finish session', '', 'text-button') : '<button class="text-button" data-action="settings">Input settings</button>') + '</div>';
}

function board(known, highlighted, pulse) {
  return '<section class="board"><div class="board-top"><div>' + icon('keys', 18) + '<span>MacBook keyboard</span></div><div class="board-legend"><i></i><span>Target key</span><i></i><span>Pressed key</span></div></div><div class="board-scroll">' +
    keyboard(known, highlighted, pulse) + '</div><div class="finger-hints">' +
    (highlighted.length ? fingerHint(highlighted) : '<span>Steno labels appear on the keys you’ve learned.</span>') + '</div>' +
    '<details class="hand-position" ' + (showHands ? 'open' : '') + '><summary>Where do my fingers go?</summary>' +
    '<p>Let your fingers curl lightly over the gaps between the top and home rows. For ending T, let your right pinky move up to <kbd>P</kbd> from the gap above <kbd>;</kbd>.</p>' +
    '<div class="hand-grid"><div><strong>Left hand</strong><span>Pinky <kbd>A</kbd></span><span>Ring <kbd>W / S</kbd></span><span>Middle <kbd>E / D</kbd></span><span>Index <kbd>R / F</kbd></span><span>Thumb <kbd>C / V</kbd></span></div>' +
    '<div><strong>Right hand</strong><span>Index <kbd>U / J</kbd></span><span>Middle <kbd>I / K</kbd></span><span>Ring <kbd>O / L</kbd></span><span>Pinky <kbd>P / ;</kbd></span><span>Thumb <kbd>N / M</kbd></span></div></div></details></section>';
}

let showHands = false;
main.addEventListener('toggle', event => {
  if (event.target.matches('.hand-position')) showHands = event.target.open;
}, true);

function renderCloud() {
  const connected = cloudSync.connected();
  cloud.innerHTML = '<div class="dialog-heading"><h2 id="cloud-title">Cloud sync</h2><button data-action="close-cloud" class="icon-button" aria-label="Close cloud sync">×</button></div>' +
    '<p>Sign in with the same Google account on each device to sync your mastered lessons and practice history. Your first sign-in includes the progress already on this browser.</p>' +
    (connected ? '<div class="controls">' + action('cloud-sign-out', 'Sign out', '', 'secondary') + action('sync-now', 'Sync now', '') + '</div>' :
    '<div class="controls"><a class="primary" href="./api/lapwing?action=sign-in">Continue with Google</a></div>') +
    '<p class="sync-status" role="status">' + escape(syncStatus || (connected ? 'Cloud sync is enabled' : 'Progress is saved on this device')) + '</p>';
}

function renderResult(body) {
  const review = isReview();
  const success = review || passed(current(), session.recallFirst, session.recallCount);
  const percent = session.recallCount ? Math.round(session.recallFirst / session.recallCount * 100) : undefined;
  const next = nextIndex();
  body.innerHTML = '<section class="result-card"><div class="result-icon">' + icon(success ? 'check' : 'replay', 28) + '</div><div class="eyebrow">' + (review ? 'Practice complete' : 'Mastery check') + '</div><h1>' +
    (review ? 'Session complete' : success ? 'Lesson mastered' : 'Give recall another pass') + '</h1><p>' +
    (percent === undefined ? session.attempts + ' strokes played.' : percent + '% first-try recall · ' + session.recallFirst + ' of ' + session.recallCount + ' prompts.') + '</p>' +
    (!success ? '<p>Another guided pass is available. Next lesson unlocks at ' + current().mastery.minimumFirstTry * 100 + '%.</p>' : '') +
    action(review ? (next >= 0 ? 'lesson:' + next : 'practice') : success ? (next >= 0 ? 'lesson:' + next : 'home') : 'exercises',
      review ? (next >= 0 ? 'Continue learning' : 'Back to practice') : success ? (next >= 0 ? 'Next lesson' : 'Back to course') : 'Practice again') + '</section>';
}

function newSession(kind, title, queue) {
  return { kind, title, queue, index: 0, strokeIndex: 0, clean: true, attempts: 0,
    correct: 0, recallFirst: 0, recallCount: 0, deadline: kind === 'daily' ? Date.now() + 12 * 60_000 : null,
    started: performance.now(), strokeStarted: performance.now() };
}

function startExercises() {
  resetInteraction();
  session = newSession('lesson', current().title, exercises(current()));
  stage = 'active';
  render(true);
}

function startReview(kind) {
  const ids = learned();
  if (!ids.length) return openLesson(nextIndex() >= 0 ? nextIndex() : 0);
  resetInteraction();
  session = newSession(kind, kind === 'daily' ? 'Daily practice' : 'Adaptive review', reviewQueue(ids, progress.targets).slice(0, 10));
  screen = 'lesson';
  stage = 'active';
  render(true);
}

function timeLeft() {
  const seconds = Math.max(0, Math.ceil((session.deadline - Date.now()) / 1000));
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function finishSession() {
  clearTimeout(pending);
  pending = 0;
  input.clear();
  if (session.kind === 'lesson' && passed(current(), session.recallFirst, session.recallCount)) {
    progress.mastered[current().id] ??= Date.now();
  }
  recordSession(progress, session.kind, session.title, session.correct, session.attempts);
  save();
  stage = 'master';
  render(true);
}

function receiveStroke(stroke) {
  if (screen === 'hardware') return checkHardware(stroke);
  if (screen !== 'lesson' || stage !== 'active' || pending || settings.open) return;
  const example = target();
  const expected = example.strokes[session.strokeIndex];
  const now = performance.now();
  const ok = stroke.notation === expected;
  session.attempts++;
  session.correct += Number(ok);
  session.clean &&= ok;
  recordStroke(progress, expected, stroke.notation, Math.max(0, now - session.strokeStarted));
  const partial = example.strokes.slice(0, session.strokeIndex).concat(stroke.notation);
  const text = example.strokes.length === 1 ? strokeTranslation(stroke.notation) : translate(partial);
  const missing = codesFor(expected).filter(code => !stroke.codes.includes(code));
  const possibleRollover = missing.length && codesFor(expected).length > 1 && stroke.codes.every(code => codesFor(expected).includes(code));
  const message = ok ? (partial.length === example.strokes.length ? 'Correct stroke' : 'Correct. Keep going.') :
    (possibleRollover && progress.settings.input === 'chord'
      ? 'A key was missing. Try again, or run the keyboard test if it keeps happening.'
      : 'Different shape. Release all keys and try again.');
  feedback = { ok, message, outline: partial.join('/'), translation: text };
  save();
  if (!ok) {
    session.strokeStarted = now;
    renderLesson();
    return;
  }
  pending = setTimeout(() => {
    pending = 0;
    input.clear();
    feedback = null;
    session.strokeIndex++;
    session.strokeStarted = performance.now();
    if (session.strokeIndex < example.strokes.length) return renderLesson();
    if (item().phase === 'Recall') {
      session.recallCount++;
      session.recallFirst += Number(session.clean && !reveal);
    }
    recordTarget(progress, example.id, session.clean && !reveal, now - session.started);
    save();
    session.strokeIndex = 0;
    session.clean = true;
    session.started = performance.now();
    session.strokeStarted = session.started;
    reveal = false;
    session.index++;
    if (session.index >= session.queue.length) {
      if (session.kind !== 'daily' || Date.now() >= session.deadline) return finishSession();
      session.queue = reviewQueue(learned(), progress.targets, example.id).slice(0, 10);
      if (session.queue.length === 1) session.queue.push({ ...session.queue[0], phase: 'Recall' });
      session.index = 0;
    }
    renderLesson();
  }, 650);
  renderLesson();
}

const checks = [
  { name: 'Two keys', codes: ['KeyC', 'KeyP'] },
  { name: 'Three keys', codes: ['KeyA', 'KeyC', 'KeyP'] },
  { name: 'Four keys', codes: ['KeyW', 'KeyS', 'KeyV', 'KeyP'] },
  { name: 'Five keys', codes: ['KeyE', 'KeyC', 'KeyV', 'KeyN', 'KeyM'] }
];

function checkHardware(stroke) {
  if (!hardware || hardware.result) return;
  const check = checks[hardware.index];
  const wanted = hardware.step < check.codes.length ? [check.codes[hardware.step]] : check.codes;
  if (wanted.every(code => stroke.peak.includes(code)) && stroke.codes.length === wanted.length) {
    hardware.misses = 0;
    if (hardware.step < check.codes.length) hardware.step++;
    else hardware.result = 'pass';
  } else if (wanted.length > 1 && stroke.codes.every(code => wanted.includes(code))) {
    hardware.misses++;
    if (hardware.misses >= 3) hardware.result = 'possible limit';
  }
  hardware.last = stroke.peak.map(code => physical.get(code).label).join(' + ');
  if (hardware.result) {
    progress.rollover[check.name] = { result: hardware.result, time: Date.now() };
    save();
  }
  renderHardware();
}

function renderHardware() {
  const check = checks[hardware.index];
  const single = hardware.step < check.codes.length;
  const highlight = hardware.result ? [] : single ? [check.codes[hardware.step]] : check.codes;
  const result = hardware.result;
  main.innerHTML = '<div class="page"><div class="eyebrow">INPUT TOOLS</div><div class="page-heading"><h1>Keyboard rollover test</h1><p>Check which combinations your keyboard reports when you hold several keys at once.</p></div>' +
    '<div class="hardware-test"><div class="eyebrow">' + escape(check.name) + ' · Test ' + (hardware.index + 1) + ' of ' + checks.length + '</div><h2>' +
    (result === 'pass' ? 'Combination registered' : result ? 'Possible keyboard limit' : single ? 'Tap ' + escape(physical.get(highlight[0]).label) + ' on its own' : 'Hold the highlighted keys together') +
    '</h2><p>' + (result === 'pass' ? 'The browser saw every key held at the same time.' :
      result ? 'Each key worked alone, but three attempts returned only part of the chord at once. Timing can also cause this. Arpeggiation lets you enter the same chord in smaller groups.' :
      single ? 'First, check that each key works by itself.' : 'Keep the keys down briefly, then release them together. Attempt ' + (hardware.misses + 1) + ' of 3.') + '</p>' +
    (hardware.last ? '<div class="hardware-observed">Browser saw together · <code>' + escape(hardware.last) + '</code></div>' : '') + '</div>' +
    board(new Set(check.codes), highlight, false) +
    '<div class="controls">' + action('retest', 'Restart this test', 'replay', 'secondary') +
    (result === 'possible limit' ? action('enable-roll', progress.settings.input === 'roll' ? 'Arpeggiation enabled' : 'Enable arpeggiation', '', 'secondary') : '') +
    (result ? action('hardware-next', hardware.index + 1 < checks.length ? 'Next combination' : 'Back to course') : '') + '</div>' +
    '<p class="lesson-note">Results apply to the tested combinations. A browser can only observe the key events your keyboard sends.</p></div>';
}

function renderPractice() {
  const count = learned().length;
  const index = nextIndex();
  main.innerHTML = '<div class="page"><div class="eyebrow">PRACTICE</div><div class="page-heading"><h1>Make it a habit.</h1><p>Build accuracy with familiar chords and revisit the ones that need attention.</p></div>' +
    '<div class="practice-grid"><section class="plain-card"><div class="module-icon">' + icon('clock') + '</div><h2>Daily practice</h2><p>' +
    (count ? 'A 12-minute session that brings back due and frequently missed shapes.' : 'Learn your first key to start building a daily review queue.') +
    '</p>' + action(count ? 'daily' : 'lesson:' + index, count ? 'Start daily practice' : 'Start first lesson') + '</section>' +
    '<section class="plain-card"><div class="module-icon">' + icon('pulse') + '</div><h2>Adaptive review</h2><p>Work through up to ten prompts selected from the skills you’ve mastered.</p>' +
    (count ? action('review', 'Start review', 'arrow', 'secondary') : '<span class="mode-label">Unlocks after your first lesson</span>') + '</section></div></div>';
}

function renderProgress() {
  const rows = Object.entries(progress.chords).sort((a, b) => a[0].localeCompare(b[0]));
  const oldest = Object.entries(progress.targets).filter(([id, value]) => learned().includes(id) && value.due <= Date.now());
  const physicalLearned = lessonKeys(learned()).size;
  const countAttempts = rows.reduce((sum, [, value]) => sum + value.attempts, 0);
  const accuracy = countAttempts ? Math.round(100 * rows.reduce((sum, [, value]) => sum + value.correct, 0) / countAttempts) + '%' : '—';
  main.innerHTML = '<div class="page"><div class="eyebrow">YOUR PRACTICE</div><div class="page-heading"><h1>Progress</h1><p>See which shapes feel familiar and which could use another pass.</p></div>' +
    '<div class="stats-grid">' + [[total() + '/' + lessons.length, 'Lessons mastered'], [physicalLearned, 'Keys learned'], [accuracy, 'Stroke accuracy'], [oldest.length, 'Prompts due']].map(([value, label]) => '<div class="plain-card stat"><strong>' + value + '</strong><span>' + label + '</span></div>').join('') + '</div>' +
    '<section class="plain-card stats-section"><h2>Chord accuracy</h2>' +
    (!rows.length ? '<p>Your strokes will appear here after you start practicing.</p>' : '<div class="table-wrap"><table><thead><tr><th>Stroke</th><th>Attempts</th><th>Accuracy</th><th>Mean response</th><th>Most confused with</th></tr></thead><tbody>' + rows.map(([key, r]) => {
      const confusion = Object.entries(r.confused).sort((a, b) => b[1] - a[1])[0];
      return '<tr><td><code>' + escape(key) + '</code></td><td>' + r.attempts + '</td><td>' + Math.round(100 * r.correct / r.attempts) + '%</td><td>' + (r.millis / r.attempts / 1000).toFixed(1) + ' s</td><td>' + (confusion ? '<code>' + escape(confusion[0]) + '</code> (' + confusion[1] + ')' : '—') + '</td></tr>';
    }).join('') + '</tbody></table></div>') + '</section>' +
    '<section class="plain-card stats-section"><h2>Due for review</h2><p>' + (oldest.length ? oldest.map(([id]) => escape(targets.get(id).label)).join(' · ') : 'Nothing due right now.') + '</p></section>' +
    '<section class="plain-card stats-section"><h2>Practice history</h2>' + (progress.history.length ? '<ul class="history">' +
      progress.history.map(entry => '<li><span>' + escape(entry.title) + '</span><span>' + entry.correct + '/' + entry.attempts + ' strokes · ' + escape(new Date(entry.time).toLocaleDateString()) + '</span></li>').join('') + '</ul>' : '<p>Your completed sessions will appear here.</p>') + '</section></div>';
}

function renderSettings() {
  settings.innerHTML = '<div class="dialog-heading"><h2 id="settings-title">Settings</h2><button data-action="close-settings" class="icon-button" aria-label="Close settings">×</button></div>' +
    '<h3>Input mode</h3><div class="segments">' + toggle('input', 'chord', progress.settings.input === 'chord') +
    toggle('input', 'roll', progress.settings.input === 'roll') + '</div><p>In arpeggiation mode, tap individual keys or smaller groups, release them, then press Space to send the full chord. Escape clears a chord in progress.</p>' +
    '<h3>Appearance</h3><div class="segments">' + ['system', 'light', 'dark'].map(mode => toggle('appearance', mode, progress.settings.theme === mode)).join('') + '</div>';
}

function render(focus = false) {
  renderTop();
  renderSidebar();
  if (screen === 'lesson') renderLesson();
  else if (screen === 'hardware') renderHardware();
  else if (screen === 'practice') renderPractice();
  else if (screen === 'progress') renderProgress();
  else renderLanding();
  if (focus) {
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function demoNext() {
  const ids = current().newItems.length ? current().newItems : current().priorItems.slice(0, 1);
  const count = targets.get(ids[demoIndex]).strokes.length;
  if (demoStep + 1 < count) demoStep++;
  else if (demoIndex + 1 < ids.length) { demoIndex++; demoStep = 0; }
  else return startExercises();
  renderLesson();
}

const handlers = {
  home: () => showScreen(progress.started ? 'course' : 'welcome'),
  start: () => openLesson(0),
  lesson: value => openLesson(Number(value)),
  module: value => { visibleModule = visibleModule === Number(value) ? -1 : Number(value); renderSidebar(); },
  practice: () => showScreen('practice'),
  progress: () => showScreen('progress'),
  hardware: () => showScreen('hardware'),
  demo: () => { stage = 'demonstrate'; render(true); },
  'demo-next': demoNext,
  replay: () => renderLesson(),
  exercises: startExercises,
  view: value => { chartMode = value; renderLesson(); },
  hint: () => { reveal = !reveal; session.clean = false; renderLesson(); },
  review: () => startReview('review'),
  daily: () => startReview('daily'),
  finish: finishSession,
  cloud: () => { input.clear(); renderCloud(); cloud.showModal(); },
  'close-cloud': () => cloud.close(),
  'cloud-sign-out': async () => { await cloudSync.signOut(); renderCloud(); },
  'sync-now': () => cloudSync.sync(true),
  settings: () => { input.clear(); renderSettings(); settings.showModal(); },
  'close-settings': () => settings.close(),
  theme: () => { progress.settings.theme = isDark() ? 'light' : 'dark'; paintTheme(); save(); renderTop(); },
  appearance: value => { progress.settings.theme = value; paintTheme(); save(); renderTop(); renderSettings(); settings.querySelector('[data-action="appearance:' + value + '"]').focus(); },
  input: value => { progress.settings.input = value; if (screen !== 'hardware') input.setMode(value); save(); render(); renderSettings(); settings.querySelector('[data-action="input:' + value + '"]').focus(); },
  retest: () => { hardware = { index: hardware.index, step: 0, misses: 0, result: null }; input.clear(); renderHardware(); },
  'enable-roll': () => { progress.settings.input = 'roll'; save(); renderHardware(); },
  'hardware-next': () => {
    if (hardware.index + 1 === checks.length) return showScreen(progress.started ? 'course' : 'welcome');
    hardware = { index: hardware.index + 1, step: 0, misses: 0, result: null };
    input.clear();
    renderHardware();
  }
};

document.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const [name, value] = button.dataset.action.split(':');
  if (name === 'hardware') input.setMode('chord');
  else if (screen === 'hardware' && ['home', 'lesson', 'practice', 'progress', 'hardware-next', 'start'].includes(name)) input.setMode(progress.settings.input);
  handlers[name]?.(value);
  if (screen === 'hardware') input.setMode('chord');
});

function listening() {
  return !settings.open && !cloud.open && ((screen === 'lesson' && stage === 'active' && !pending) || (screen === 'hardware' && !hardware.result));
}

document.addEventListener('keydown', event => {
  if (!listening() || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
  if (event.code === 'Space' && event.target.closest('button') && event.target.matches(':focus-visible')) return;
  if (input.down(event.code, event.repeat)) event.preventDefault();
});
document.addEventListener('keyup', event => {
  if (input.up(event.code)) event.preventDefault();
});
window.addEventListener('blur', () => input.clear());
window.addEventListener('focus', () => cloudSync.sync());
window.addEventListener('online', () => cloudSync.sync());
document.addEventListener('visibilitychange', () => { if (document.hidden) input.clear(); });
setInterval(() => {
  if (stage !== 'active' || session?.kind !== 'daily') return;
  const clock = document.querySelector('#time-left');
  if (clock) clock.textContent = timeLeft();
  if (Date.now() >= session.deadline && !pending) finishSession();
}, 1000);

if (progress.started) visibleModule = lessons[nextIndex()]?.module ?? 0;
render();
const callback = new URL(window.location.href);
const signInResult = callback.searchParams.get('sync');
if (signInResult) {
  callback.searchParams.delete('sync');
  history.replaceState(null, '', callback);
  if (signInResult === 'error') syncStatus = 'Google sign-in could not finish. Your local progress is still here.';
  renderCloud();
  cloud.showModal();
}
if (signInResult !== 'error') {
  cloudSync.sync(signInResult === 'connected').then(() => {
    if (cloud.open && signInResult === 'connected') renderCloud();
  });
}
