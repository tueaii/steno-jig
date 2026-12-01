import { nextModules } from './curriculum-next.js';
import { advancedModules } from './curriculum-advanced.js';

const extensionModules = [...nextModules, ...advancedModules];

const raw = (id, label, stroke) => ({ id, label, strokes: [stroke] });
const word = (label, outline) => ({ id: label, label, strokes: outline.split('/') });
const keys = [
  raw('left-s', 'Starting S', 'S'), raw('a', 'Short A', 'A'),
  raw('right-t', 'Ending T', '-T'), raw('left-p', 'Starting P', 'P'),
  raw('left-t', 'Starting T', 'T'), raw('o', 'Short O', 'O'),
  raw('h', 'Starting H', 'H'), raw('k', 'Starting K', 'K'),
  raw('e', 'Short E', 'E'), raw('right-p', 'Ending P', '-P'),
  raw('right-d', 'Ending D', '-D'), raw('d-sound', 'Starting D sound', 'TK'),
  raw('i', 'Short I', 'EU'), raw('f-sound', 'Starting F sound', 'TP'),
  raw('python-tail', 'Second stroke of python', 'THOPB'),
  raw('number', 'Number key', '#')
];
const words = [
  word('at', 'AT'), word('sat', 'SAT'), word('pat', 'PAT'),
  word('pot', 'POT'), word('hot', 'HOT'), word('hat', 'HAT'),
  word('cat', 'KAT'), word('cot', 'KOT'), word('set', 'SET'), word('pet', 'PET'),
  word('sap', 'SAP'), word('tap', 'TAP'), word('top', 'TOP'),
  word('sad', 'SAD'), word('pad', 'PAD'), word('dot', 'TKOT'),
  word('sit', 'SEUT'), word('pit', 'PEUT'), word('hit', 'HEUT'), word('tip', 'TEUP'),
  word('fat', 'TPAT'), word('head', 'HED'), word('pie', 'PAOEU'),
  word('python', 'PAOEU/THOPB'), word('is it', 'ST'), word('it is', 'T-S'),
  word('Period', 'TP-PL'), word('Question mark', 'KW-PL'),
  word('0', '#E'), word('1', '#-R'), word('2', '#-B'), word('3', '#-G'),
  word('It is.', 'T/S/TP-PL'), word('Is it?', 'S/T/KW-PL')
];
const nextTargets = extensionModules.flatMap(module => module.lessons.flatMap(lesson => [
  ...lesson.newItems, ...(lesson.applicationItems ?? [])
]));
export const targets = new Map([...keys, ...words, ...nextTargets].map(target => [target.id, target]));

export const modules = [
  { name: 'Find your keys', detail: 'Orientation, fingers, and your first chord', source: '04' },
  { name: 'Write your first words', detail: 'Initials, vowels, and finals', source: '05' },
  { name: 'Build new sounds', detail: 'Compound consonants and phonetic spelling', source: '06' },
  { name: 'Beyond one stroke', detail: 'Long vowels, syllables, and briefs', source: '15' },
  { name: 'Write in context', detail: 'Punctuation, numbers, and sentences', source: '20' },
  { name: 'Find your rhythm', detail: 'Accuracy and fluency practice', source: '03' },
  ...extensionModules.map(({ name, detail, source }) => ({ name, detail, source }))
];

const steps = [
  [0, 'Your first key', 'Steno uses a smaller set of keys to represent sounds. On your MacBook, the physical A key represents the starting S sound. Rest your left pinky on A.', ['left-s'], [], '04'],
  [0, 'Meet short A', 'The vowel sits between the beginning and ending sounds. Use your left thumb on C for the short A sound, like the vowel in “cat.”', ['a'], ['left-s'], '05'],
  [0, 'The other side', 'Ending sounds live on the right. The hyphen in -T points to the ending bank. Use your right pinky on P for that T sound.', ['right-t'], ['left-s', 'a'], '04'],
  [0, 'Two keys, one stroke', 'Listen to “at” as A plus an ending T. Press C and P together, then release both to send one stroke.', ['at'], ['a', 'right-t'], '05'],
  [1, 'Start, middle, end', 'Say “sat” slowly. Add your starting S to the “at” chord, and let the left hand, thumb, and right hand work together.', ['sat'], ['at'], '05'],
  [1, 'Starting P', 'Starting P sits under your left middle finger on E. Swap the starting sound in “sat” for P and keep the vowel and ending the same.', ['left-p', 'pat'], ['sat'], '05'],
  [1, 'Starting T', 'You already know ending T. Starting T sits under your left ring finger on W. Try the two sides separately so the position becomes familiar.', ['left-t'], ['right-t', 'pat'], '05'],
  [1, 'Swap in short O', 'Short O uses V under your left thumb. Swap A for O in “pat” to write “pot” with the same starting and ending sounds.', ['o', 'pot'], ['pat'], '05'],
  [1, 'Starting H', 'Use your left index on R for starting H. Keep your right hand steady as you compare “hat” and “hot.”', ['h', 'hat', 'hot'], ['pat', 'pot'], '05'],
  [1, 'Hear the K sound', 'The C in “cat” and “cot” sounds like K. Use your left ring finger on S, which is the steno starting K.', ['k', 'cat', 'cot'], ['hat', 'hot'], '05'],
  [1, 'Meet short E', 'Your right thumb presses N for short E. Swap just the vowel to move from “sat” to “set” or from “pat” to “pet.”', ['e', 'set', 'pet'], ['sat', 'pat'], '05'],
  [1, 'Put P at the end', 'Ending P lives on I under your right middle finger. Use it to build “sap,” “tap,” and “top” from sounds you already know.', ['right-p', 'sap', 'tap', 'top'], ['sat', 'pot'], '05'],
  [1, 'Put D at the end', 'The bracket key just right of P gives you ending D. Keep your left hand in place and compare “sat” with “sad.”', ['right-d', 'sad', 'pad'], ['sat', 'pat'], '05'],
  [2, 'Two keys for starting D', 'Steno has an ending D key. To make a starting D, press W and S together with your left ring finger across both keys. Add the vowel and ending to write “dot.”', ['d-sound', 'dot'], ['pot'], '05'],
  [2, 'Two vowels make short I', 'There is no dedicated steno key for short I. Press N and M together with your right thumb to form EU, the vowel in “sit.”', ['i', 'sit', 'pit', 'hit', 'tip'], ['set', 'pet', 'tap'], '05'],
  [2, 'Two keys for starting F', 'Starting F combines the starting T and P keys. Press W and E with your left ring and middle fingers while the other fingers finish “fat.”', ['f-sound', 'fat'], ['pat', 'hat'], '06'],
  [2, 'Hear past the spelling', 'The vowels in “head” sound like the E in “set.” For a short vowel spelled with several letters, use the steno vowel for the sound you hear.', ['head'], ['set', 'sad'], '05'],
  [3, 'A different I sound', '“Pie” has the long I sound. Lapwing uses all four vowel keys for that sound, so each thumb spans two adjacent keys.', ['pie'], ['pit', 'tip'], '07'],
  [3, 'One word, two strokes', 'The slash separates two strokes. For “python,” use the same stroke as “pie,” release everything, then use the second shape to complete the word.', ['python-tail', 'python'], ['pie'], '04'],
  [3, 'Common words in one chord', 'A brief is a shortcut for a frequent word or phrase. You already know S for “is” and T for “it.” Try ST for “is it” and T-S for “it is.”', ['is it', 'it is'], ['left-s', 'left-t'], '24'],
  [4, 'End with punctuation', 'Punctuation has its own stroke. The period uses a mirrored shape, and the question mark shares its right-hand shape with the period.', ['Period', 'Question mark'], ['is it', 'it is'], '05'],
  [4, 'Number chords', 'Hold the number key on Q along with a right-hand key to write a digit. Try N for zero, then J, K, and L for one, two, and three.', ['number', '0', '1', '2', '3'], [], '20'],
  [4, 'Write a short sentence', 'Submit one stroke for each word and one for the closing punctuation. Watch how the translation joins your strokes into a sentence.', ['It is.', 'Is it?'], ['it is', 'is it', 'Period', 'Question mark'], '05'],
  [5, 'Build a steady rhythm', 'Repeat familiar outlines at an even pace. Once the shapes feel reliable, notice your response times and let your pace increase naturally.', [], ['at', 'sat', 'pat', 'pot', 'cat', 'sit', 'head', 'python', 'It is.', 'Is it?'], '03']
];

// Published lesson IDs are positional. Add lessons at the end to preserve saved progress.
const followOn = extensionModules.flatMap((module, index) => module.lessons.map(lesson => [
  modules.length - extensionModules.length + index, lesson.title, lesson.intro,
  lesson.newItems.map(target => target.id), lesson.priorItems, lesson.source,
  lesson.applicationItems?.map(target => target.id)
]));
export const lessons = [...steps, ...followOn].map(([module, title, intro, newItems, priorItems, chapter, applicationItems], index) => ({
  id: 'lesson-' + (index + 1), module, title, intro, newItems, priorItems, chapter,
  ...(applicationItems?.length ? { applicationItems } : {}),
  prerequisites: index ? ['lesson-' + index] : [],
  mastery: { minimumFirstTry: 0.8 }
}));

export function introduced(lessonIndex) {
  return [...new Set(lessons.slice(0, lessonIndex + 1).flatMap(lesson => lesson.newItems))];
}
