import test from 'node:test';
import assert from 'node:assert/strict';
import { ChordInput, parse, serialize } from '../public/src/keyboard.js';
import { lessons, targets } from '../public/src/curriculum.js';
import { translate, strokeTranslation } from '../public/src/translation.js';
import { codesFor } from '../public/src/view.js';
import { exercises, passed, reviewQueue } from '../public/src/exercises.js';
import { emptyProgress, eligible, recordStroke, recordTarget, recordSession, repository } from '../public/src/progress.js';

test('nested releases commit precisely one chord when all keys are up', () => {
  const strokes = [];
  const input = new ChordInput(stroke => strokes.push(stroke));
  input.down('KeyA');
  input.down('KeyA', true);
  input.down('KeyC');
  input.down('KeyP');
  input.up('KeyC');
  input.up('KeyA');
  assert.equal(strokes.length, 0);
  input.up('KeyP');
  assert.equal(strokes[0].notation, 'SAT');
  assert.equal(strokes[0].peak.length, 3);
  assert.equal(strokes.length, 1);
});

test('arpeggiation submits released keys on Space and Escape clears buffered input', () => {
  const strokes = [];
  const input = new ChordInput(stroke => strokes.push(stroke));
  input.setMode('roll');
  input.down('KeyA');
  input.up('KeyA');
  input.down('Escape');
  input.down('KeyC');
  input.up('KeyC');
  input.down('KeyP');
  input.down('Space');
  assert.equal(strokes.length, 0);
  input.up('KeyP');
  input.up('Space');
  input.down('Space');
  input.down('Space', true);
  assert.deepEqual(strokes.map(s => s.notation), ['AT']);
});

test('number key aliases deduplicate and opposite bank keys remain distinct', () => {
  const strokes = [];
  const input = new ChordInput(stroke => strokes.push(stroke));
  for (const code of ['KeyQ', 'Digit1', 'KeyJ']) input.down(code);
  for (const code of ['KeyQ', 'Digit1', 'KeyJ']) input.up(code);
  assert.equal(strokes[0].notation, '#-R');
  assert.deepEqual(parse('T-T'), ['T-', '-T']);
  assert.deepEqual(codesFor('T-T'), ['KeyW', 'KeyP']);
  assert.deepEqual(codesFor('S'), ['KeyA']);
  assert.deepEqual(codesFor('#'), ['KeyQ']);
});

test('dictionary uses Lapwing strokes and composes common outputs', () => {
  assert.equal(strokeTranslation('SAT'), 'sat');
  assert.equal(strokeTranslation('S'), 'is');
  assert.equal(strokeTranslation('A'), 'a… (prefix)');
  assert.equal(translate(['PAOEU']), 'Pie');
  assert.equal(translate(['PAOEU', 'THOPB']), 'Python');
  assert.equal(translate(['S', 'T', 'KW-PL']), 'Is it?');
  assert.equal(translate(['T', 'S', 'TP-PL']), 'It is.');
  assert.equal(translate(['#-R', '#-B', '#-G']), '123');
});

test('every lesson tests only demonstrated or previously mastered targets', () => {
  const known = new Set();
  const mastered = {};
  for (const [index, lesson] of lessons.entries()) {
    assert.equal(eligible(lesson, {}), index === 0);
    assert.ok(eligible(lesson, mastered));
    lesson.priorItems.forEach(id => assert.ok(known.has(id), id));
    lesson.newItems.forEach(id => {
      assert.ok(!known.has(id), id + ' is already introduced');
      known.add(id);
    });
    const queue = exercises(lesson);
    assert.ok(queue.filter(item => item.phase === 'Recall').length >= 5);
    queue.forEach(item => assert.ok(known.has(item.id)));
    assert.equal(passed(lesson, 4, 5), true);
    assert.equal(passed(lesson, 3, 5), false);
    mastered[lesson.id] = 1;
  }
  for (const target of targets.values()) {
    target.strokes.forEach(stroke => {
      assert.equal(serialize(parse(stroke)), stroke);
      assert.ok(codesFor(stroke).every(Boolean));
    });
    if (target.id !== target.label) continue;
    const outline = target.strokes.join('/');
    const rendered = target.strokes.length === 1 ? strokeTranslation(outline) : translate(target.strokes);
    const expected = ({ Period: '.', 'Question mark': '?', Comma: ',' })[target.label] ?? target.label;
    assert.equal(rendered.toLowerCase(), expected.toLowerCase(), outline);
  }
});

test('progress persists accuracy, confusion, timing and review scheduling', () => {
  const db = new Map();
  const repo = repository({ getItem: name => db.get(name), setItem: (name, value) => db.set(name, value) });
  assert.deepEqual(repo.load(), emptyProgress());
  const state = repo.load();
  const now = 1000;
  recordStroke(state, 'SAT', 'AT', 400, now);
  recordStroke(state, 'SAT', 'SAT', 300, now);
  recordTarget(state, 'sat', false, 700, now);
  recordTarget(state, 'at', true, 300, now);
  recordSession(state, 'lesson', 'First chords', 1, 2, now);
  state.mastered['lesson-1'] = now;
  assert.ok(repo.save(state));
  const loaded = repo.load();
  assert.deepEqual(loaded.chords.SAT.confused, { AT: 1 });
  assert.equal(loaded.chords.SAT.millis, 700);
  assert.equal(loaded.history.length, 1);
  assert.equal(loaded.mastered['lesson-1'], now);
  assert.equal(reviewQueue(['at', 'sat'], loaded.targets, null, now)[0].id, 'sat');
});

test('storage errors preserve a usable session', () => {
  const fail = () => { throw new Error('storage unavailable'); };
  const repo = repository({ getItem: fail, setItem: fail });
  assert.deepEqual(repo.load(), emptyProgress());
  assert.equal(repo.save(emptyProgress()), false);
});
