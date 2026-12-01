import { dictionary } from './dictionary.js';

export const entries = new Map(Object.entries(dictionary));
const maxLength = Math.max(...[...entries.keys()].map(outline => outline.split('/').length));

const glue = /^(?:\{>\})?\{&([A-Za-z0-9]+)\}$/;
const punct = /^\{([.,?!:;])\}$/;
const suffix = /^\{\^([a-z]+)\}$/;
const prefix = /^\{([a-z]+)\^\}$/;
const joinBoth = /^\{\^\}([.:\-/])\{\^\}$/;
const opening = /^\{~\|(["(])\^\}$/;
const closing = /^\{\^~\|([")])\}$/;

function append(state, value) {
  const joined = glue.exec(value)?.[1];
  const marks = punct.exec(value)?.[1];
  const left = suffix.exec(value)?.[1] ?? closing.exec(value)?.[1];
  const right = prefix.exec(value)?.[1] ?? opening.exec(value)?.[1];
  const both = joinBoth.exec(value)?.[1];
  const text = joined ?? marks ?? left ?? right ?? both ?? value;
  const attach = state.joinNext || (state.glue && joined) || marks || left || both;
  const capitalize = state.capitalize && !joined && !opening.test(value) && !marks && !left && !both;
  const output = capitalize ? text.replace(/^[a-z]/, letter => letter.toUpperCase()) : text;
  return {
    output: state.output + (state.output && !attach ? ' ' : '') + output,
    joinNext: Boolean(right || both),
    glue: Boolean(joined),
    capitalize: Boolean(marks && '.?!'.includes(marks)) || (state.capitalize && opening.test(value))
  };
}

export function translate(strokes) {
  const segments = [];
  for (let end = 1; end <= strokes.length; end++) {
    let length = Math.min(end, maxLength);
    while (length > 0 && !entries.has(strokes.slice(end - length, end).join('/'))) length--;
    const start = end - (length || 1);
    if (segments.at(-1)?.end > start && segments.at(-1).start < start) length = 0;
    if (length) {
      while (segments.at(-1)?.start >= start) segments.pop();
      segments.push({ start, end, value: entries.get(strokes.slice(start, end).join('/')) });
    } else {
      segments.push({ start: end - 1, end, value: '[' + strokes[end - 1] + ']' });
    }
  }
  return segments.reduce((state, segment) => append(state, segment.value),
    { output: '', joinNext: false, glue: false, capitalize: true }).output;
}

export function strokeTranslation(outline) {
  const value = entries.get(outline);
  if (!value) return '';
  if (/^\{[a-z]+\^\}$/.test(value)) return value.slice(1, -2) + '… (prefix)';
  if (/^\{\^[a-z]+\}$/.test(value)) return '…' + value.slice(2, -1) + ' (suffix)';
  for (const format of [glue, punct, joinBoth, opening, closing]) {
    const token = format.exec(value);
    if (token) return token[1];
  }
  return value;
}
