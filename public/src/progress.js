const DAY = 86_400_000;
const key = 'lapwing-studio.progress.v1';

export function emptyProgress() {
  return { version: 1, started: false, mastered: {}, targets: {}, chords: {}, history: [], settings: { theme: 'system', input: 'chord' }, rollover: {} };
}

export function repository(storage) {
  return {
    load() {
      try {
        const value = JSON.parse(storage.getItem(key));
        if (value?.version === 1) return value;
      } catch { /* A fresh session is usable when storage is inaccessible. */ }
      return emptyProgress();
    },
    save(state) {
      try {
        storage.setItem(key, JSON.stringify(state));
        return true;
      } catch {
        return false;
      }
    }
  };
}

function stat(table, id) {
  return table[id] ??= { attempts: 0, correct: 0, millis: 0, streak: 0, due: 0, confused: {} };
}

function update(record, correct, millis, now) {
  record.attempts++;
  record.correct += Number(correct);
  record.millis += millis;
  record.streak = correct ? record.streak + 1 : 0;
  record.updated = now;
  const days = [1, 3, 7, 14, 30];
  record.due = now + (correct ? days[Math.min(record.streak - 1, days.length - 1)] * DAY : 0);
}

export function recordStroke(state, expected, entered, millis, now = Date.now()) {
  const record = stat(state.chords, expected);
  const correct = expected === entered;
  update(record, correct, millis, now);
  if (!correct) record.confused[entered] = (record.confused[entered] ?? 0) + 1;
}

export function recordTarget(state, id, correctFirstTry, millis, now = Date.now()) {
  update(stat(state.targets, id), correctFirstTry, millis, now);
}

export function recordSession(state, kind, title, correct, attempts, now = Date.now()) {
  state.history.unshift({ kind, title, correct, attempts, time: now });
  state.history.length = Math.min(state.history.length, 100);
}

export function eligible(lesson, mastered) {
  return lesson.prerequisites.every(id => Boolean(mastered[id]));
}
