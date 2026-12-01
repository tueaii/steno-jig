import { rows, physical, physicalFor, parse } from './keyboard.js';
import { targets } from './curriculum.js';

const glyphs = {
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6 6-6-6 6-6"/>',
  book: '<path d="M4 5h6a2 2 0 0 1 2 2v13a4 4 0 0 0-4-2H4zm16 0h-6a2 2 0 0 0-2 2v13a4 4 0 0 1 4-2h4z"/>',
  pulse: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  chart: '<path d="M4 19h16M7 15v-4m5 4V5m5 10V8"/>',
  keys: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01m3.3 0h.01m3.3 0h.01m3.3 0h.01M8 14h8"/>',
  moon: '<path d="M20 15.2A8 8 0 0 1 8.8 4a8 8 0 1 0 11.2 11.2Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M10 3h4l.5 2.4 2 .9 2.1-1.3 2.8 2.8-1.3 2.1.9 2 2 .5v3.9l-2.4.5-.9 2 1.3 2.1-2.8 2.8" transform="translate(1 0) scale(.9)"/><circle cx="12" cy="12" r="8"/>',
  lock: '<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M9 11V8a3 3 0 1 1 6 0v3"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  chevron: '<path d="m8 10 4 4 4-4"/>',
  replay: '<path d="M4 10a8 8 0 1 1 2 8M4 5v5h5"/>'
};
export const icon = (name, size = 19) => '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + glyphs[name] + '</svg>';
export const escape = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
export const action = (id, label, arrow = 'arrow', style = 'primary') => '<button class="' + style + '" data-action="' + id + '">' + escape(label) + (arrow ? icon(arrow, 17) : '') + '</button>';
export const chapter = number => 'https://lapwing.aerick.ca/Chapter-' + number + '.html';

export function codesFor(stroke) {
  return physicalFor(parse(stroke)).map(key => key.code);
}

export function lessonKeys(ids) {
  return new Set(ids.flatMap(id => targets.get(id).strokes.flatMap(codesFor)));
}

export function fingerHint(codes) {
  const groups = new Map();
  for (const code of codes) {
    const { finger, label } = physical.get(code);
    if (finger) groups.set(finger, [...(groups.get(finger) ?? []), label]);
  }
  return [...groups].map(([finger, labels]) => '<span><kbd>' + labels.map(escape).join(' + ') + '</kbd> ' + escape(finger) + '</span>').join('');
}

export function keyboard(known, highlighted, pulse = false) {
  return '<div class="keyboard" aria-label="MacBook QWERTY layout with steno labels">' +
    rows.map(row => '<div class="key-row">' + row.map(([code]) => {
      const { label, width, steno } = physical.get(code);
      const active = highlighted.includes(code);
      const visible = known.has(code) || active;
      return '<div class="key ' + (visible ? 'known ' : '') + (active ? 'target ' : '') + (active && pulse ? 'pulse' : '') + '" style="--key-width:' + width + '" data-key="' + code + '"><span class="qlabel">' + escape(label) + '</span>' + (steno && visible ? '<strong>' + escape(steno) + '</strong>' : '<strong hidden></strong>') + '</div>';
    }).join('') + '</div>').join('') + '</div>';
}
