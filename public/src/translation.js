import { dictionary } from './dictionary.js';

export const entries = new Map(Object.entries(dictionary));
const maxLength = Math.max(...[...entries.keys()].map(outline => outline.split('/').length));

function append(output, value) {
  if (/^\{[.,?!]\}$/.test(value)) return output + value[1];
  if (/^\{&[0-9]+\}$/.test(value)) {
    const digits = value.slice(2, -1);
    return output + (output && !/\d$/.test(output) ? ' ' : '') + digits;
  }
  if (/^\{\^[a-z]+\}$/.test(value)) return output + value.slice(2, -1);
  if (/^\{[a-z]+\^\}$/.test(value)) return (output ? output + ' ' : '') + value.slice(1, -2);
  return (output ? output + ' ' : '') + value;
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
  return segments.reduce((output, segment) => append(output, segment.value), '')
    .replace(/(^|[.!?] )([a-z])/g, (_, boundary, letter) => boundary + letter.toUpperCase());
}

export function strokeTranslation(outline) {
  const value = entries.get(outline);
  if (!value) return '';
  if (/^\{[a-z]+\^\}$/.test(value)) return value.slice(1, -2) + '… (prefix)';
  if (/^\{\^[a-z]+\}$/.test(value)) return '…' + value.slice(2, -1) + ' (suffix)';
  return value.replace(/^\{&?([^{}]+)\}$/, '$1');
}
