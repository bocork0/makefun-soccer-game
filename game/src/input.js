// Keyboard and pointer input for Derby at Dusk. Held keys give a steering direction;
// one-shot presses (pass, shoot, pause, confirm, restart) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost or counted twice.
// A mouse click is a shot toward the clicked spot on the pitch (logical coordinates).

import { VIEW } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_RESTART = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Enter']);
const PASS = new Set(['Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

/** Convert a client pixel on the canvas to logical game coordinates. */
function toLogical(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW.width,
    y: ((clientY - rect.top) / rect.height) * VIEW.height,
  };
}

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  /** The last click's logical spot; consumed by the loop as a shot. Null when none. */
  let clickShot = null;
  /** Where the pointer is now, in logical coordinates (for the aim marker). */
  let pointer = { x: VIEW.width / 2, y: VIEW.height / 2 };

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code) || RIGHT.has(event.code) || UP.has(event.code) || DOWN.has(event.code)) {
      keys.add(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PASS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (SPRINT.has(event.code)) {
      keys.add(event.code);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    keys.clear();
  });
  canvas.addEventListener('pointermove', (event) => {
    pointer = toLogical(canvas, event.clientX, event.clientY);
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointer = toLogical(canvas, event.clientX, event.clientY);
    clickShot = { ...pointer };
    actions |= ACTION_CONFIRM;
  });

  const has = (set) => [...set].some((code) => keys.has(code));

  return {
    /** Steering direction, -1..1 on each axis (normalised when diagonal). */
    direction() {
      const x = (has(RIGHT) ? 1 : 0) - (has(LEFT) ? 1 : 0);
      const y = (has(DOWN) ? 1 : 0) - (has(UP) ? 1 : 0);
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        return { x: x * inv, y: y * inv };
      }
      return { x, y };
    },
    sprinting() {
      return has(SPRINT);
    },
    pointer() {
      return pointer;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The clicked spot since the last call, or null. */
    takeClickShot() {
      const taken = clickShot;
      clickShot = null;
      return taken;
    },
  };
}
