const finger = (hand, name) => hand + ' ' + name;
const left = name => finger('Left', name);
const right = name => finger('Right', name);
export const rows = [
  [['Backquote', '`'], ...'1234567890'.split('').map(key => ['Digit' + key, key, '#']), ['Minus', '-', '#'], ['Equal', '=', '#'], ['Backspace', 'delete', '', '', 1.6]],
  [['Tab', 'tab', '', '', 1.5], ['KeyQ', 'Q', '#', left('pinky')], ['KeyW', 'W', 'T-', left('ring')], ['KeyE', 'E', 'P-', left('middle')], ['KeyR', 'R', 'H-', left('index')], ['KeyT', 'T', '*', left('index')], ['KeyY', 'Y', '*', right('index')], ['KeyU', 'U', '-F', right('index')], ['KeyI', 'I', '-P', right('middle')], ['KeyO', 'O', '-L', right('ring')], ['KeyP', 'P', '-T', right('pinky')], ['BracketLeft', '[', '-D', right('pinky')], ['BracketRight', ']'], ['Backslash', '\\', '', '', 1.1]],
  [['CapsLock', 'caps lock', '', '', 1.8], ['KeyA', 'A', 'S-', left('pinky')], ['KeyS', 'S', 'K-', left('ring')], ['KeyD', 'D', 'W-', left('middle')], ['KeyF', 'F', 'R-', left('index')], ['KeyG', 'G', '*', left('index')], ['KeyH', 'H', '*', right('index')], ['KeyJ', 'J', '-R', right('index')], ['KeyK', 'K', '-B', right('middle')], ['KeyL', 'L', '-G', right('ring')], ['Semicolon', ';', '-S', right('pinky')], ['Quote', "'", '-Z', right('pinky')], ['Enter', 'return', '', '', 1.8]],
  [['ShiftLeft', 'shift', '', '', 2.35], ['KeyZ', 'Z'], ['KeyX', 'X'], ['KeyC', 'C', 'A', left('thumb')], ['KeyV', 'V', 'O', left('thumb')], ['KeyB', 'B'], ['KeyN', 'N', 'E', right('thumb')], ['KeyM', 'M', 'U', right('thumb')], ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', 'shift', '', '', 2.25]],
  [['Fn', 'fn'], ['ControlLeft', 'control'], ['AltLeft', 'option'], ['MetaLeft', '⌘', '', '', 1.25], ['Space', 'space', '', 'Thumb', 5.35], ['MetaRight', '⌘', '', '', 1.25], ['AltRight', 'option'], ['ArrowLeft', '←'], ['ArrowDown', '↓'], ['ArrowRight', '→']]
];

export const physical = new Map(rows.flat().map(([code, label, steno, fingerName, width = 1]) =>
  [code, { code, label, steno, finger: fingerName, width }]));
export const order = '# S- T- K- P- W- H- R- A O * E U -F -R -P -B -L -G -T -S -D -Z'.split(' ');
const middle = order.slice(8, 13);
const rightBank = order.slice(13);
const symbol = key => key.replace('-', '');

export function serialize(keys) {
  const set = new Set(keys);
  const start = order.slice(0, 8).filter(key => set.has(key)).map(symbol).join('');
  const center = middle.filter(key => set.has(key)).join('');
  const end = rightBank.filter(key => set.has(key)).map(symbol).join('');
  return start + (end && !center ? '-' : '') + center + end;
}

export function parse(stroke) {
  const explicit = stroke.indexOf('-');
  const implicit = [...stroke].findIndex(key => middle.includes(key));
  const boundary = explicit >= 0 ? explicit : implicit >= 0 ? implicit : stroke.length;
  const keys = [...stroke].flatMap((key, index) => {
    if (key === '-') return [];
    if (key === '#' || middle.includes(key)) return [key];
    return [index < boundary ? key + '-' : '-' + key];
  });
  if (!keys.length || serialize(keys) !== stroke) throw new Error('Invalid steno stroke ' + stroke);
  return keys;
}

export function physicalFor(keys) {
  const mapped = [...physical.values()];
  return keys.map(key => key === '#' ? physical.get('KeyQ') : mapped.find(item => item.steno === key));
}

export class ChordInput {
  constructor(onStroke, onState = () => {}) {
    this.onStroke = onStroke;
    this.onState = onState;
    this.mode = 'chord';
    this.clear();
  }

  clear() {
    this.held = new Set();
    this.collected = new Set();
    this.peak = new Set();
    this.spaceHeld = false;
    this.notify();
  }

  setMode(mode) {
    this.mode = mode;
    this.clear();
  }

  notify() {
    this.onState(this.held, this.mode === 'roll' ? this.collected : this.held);
  }

  down(code, repeat = false) {
    if (code === 'Escape') {
      this.clear();
      return true;
    }
    if (code === 'Space' && this.mode === 'roll') {
      if (!repeat && !this.spaceHeld && this.held.size === 0) this.emit();
      this.spaceHeld = true;
      return true;
    }
    if (!physical.get(code)?.steno) return false;
    if (repeat || this.held.has(code)) return true;
    this.held.add(code);
    this.collected.add(code);
    if (this.held.size > this.peak.size) this.peak = new Set(this.held);
    this.notify();
    return true;
  }

  up(code) {
    if (code === 'Space' && this.mode === 'roll') {
      this.spaceHeld = false;
      return true;
    }
    if (!this.held.delete(code)) return false;
    this.notify();
    if (!this.held.size && this.mode === 'chord') this.emit();
    return true;
  }

  emit() {
    if (!this.collected.size) return;
    const codes = [...this.collected];
    const keys = [...new Set(codes.map(code => physical.get(code).steno))];
    const result = { notation: serialize(keys), keys, codes, peak: [...this.peak] };
    this.clear();
    this.onStroke(result);
  }
}
