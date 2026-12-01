import { shuffle } from './jig-shuffle.js';

export function exercises(lesson) {
  const all = [...new Set([...lesson.newItems, ...lesson.priorItems])];
  const imitation = lesson.newItems.length ? lesson.newItems : all.slice(0, 2);
  const practice = shuffle([...all]);
  while (practice.length < 4) practice.push(all[practice.length % all.length]);
  const recall = shuffle([...all]);
  while (recall.length < 5) recall.push(all[recall.length % all.length]);
  return [
    ...imitation.map(id => ({ id, phase: 'Imitate' })),
    ...practice.map(id => ({ id, phase: 'Practice' })),
    ...recall.map(id => ({ id, phase: 'Recall' })),
    ...(lesson.applicationItems ?? []).map(id => ({ id, phase: 'Recall', application: true }))
  ];
}

export function passed(lesson, firstTry, rounds) {
  return rounds > 0 && firstTry / rounds >= lesson.mastery.minimumFirstTry;
}

export function reviewQueue(ids, records, previous, now = Date.now()) {
  const rank = id => {
    const item = records[id];
    if (!item) return 3;
    return (item.due <= now ? 2 : 0) + 1 - item.correct / item.attempts;
  };
  const sorted = shuffle([...ids]).sort((a, b) => rank(b) - rank(a));
  const index = sorted.findIndex(id => id !== previous);
  if (index !== -1) sorted.push(...sorted.splice(0, index));
  return sorted.map((id, index) => ({ id, phase: index === 0 ? 'Practice' : 'Recall' }));
}
