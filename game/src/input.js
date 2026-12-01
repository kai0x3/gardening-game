// Keyboard and pointer input for Verdant Acres. One-shot presses (confirm, pause, mute,
// end the day) are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice; clicks are queued with their logical position.
import { CROP_ORDER } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_END_DAY = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SEED_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5 };

export function createInput(canvas, toLogical) {
  let actions = 0;
  let clicks = [];
  let seedKey = -1;
  let toolKey = '';
  const mouse = { x: 640, y: 360, inside: false };

  function trackPointer(event) {
    const point = toLogical(event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
    return point;
  }

  window.addEventListener('keydown', (event) => {
    if (event.code in SEED_KEYS) {
      seedKey = SEED_KEYS[event.code];
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyW' || event.code === 'KeyC') {
      toolKey = 'can';
      event.preventDefault();
    } else if (event.code === 'KeyH') {
      toolKey = 'harvest';
      event.preventDefault();
    } else if (event.code === 'KeyS') {
      toolKey = 'seed';
      event.preventDefault();
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'KeyE') {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else {
      return;
    }
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerdown', (event) => {
    const point = trackPointer(event);
    clicks.push(point);
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });
  // A key released while the tab is hidden never sends keyup: nothing here is held, so
  // there is nothing to let go of on blur.

  return {
    mouse,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Click positions (logical garden coordinates) since the last call. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
    /** The seed key pressed since the last call, as an index into CROP_ORDER, or -1. */
    takeSeedKey() {
      const taken = seedKey;
      seedKey = -1;
      return taken;
    },
    /** The tool key pressed since the last call ('can', 'harvest' or 'seed'), or ''. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = '';
      return taken;
    },
  };
}

export { CROP_ORDER };
