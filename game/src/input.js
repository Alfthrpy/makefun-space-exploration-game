// Keyboard and mouse. The game is keyboard-first (thrust, turn, scan, dock, map) with
// the mouse for menus and the station shop.
export function createInput() {
  return {
    keys: new Set(),
    clicks: [],
    pressed: new Set(),
  };
}

const KEYMAP = {
  ArrowUp: 'thrust', KeyW: 'thrust',
  ArrowDown: 'brake', KeyS: 'brake',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  KeyE: 'scan',
  KeyF: 'dock',
  KeyM: 'map',
  KeyP: 'pause', Escape: 'pause',
  KeyU: 'mute',
  Enter: 'confirm', Space: 'confirm',
  KeyR: 'restart',
  Digit1: 'slot1', Digit2: 'slot2', Digit3: 'slot3',
  Digit4: 'slot4', Digit5: 'slot5', Digit6: 'slot6', Digit7: 'slot7',
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(action);
    input.keys.add(action);
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  });
}

/** The held/derived control state for this frame. */
export function readControls(input) {
  return {
    thrust: input.keys.has('thrust'),
    brake: input.keys.has('brake'),
    rotate: (input.keys.has('right') ? 1 : 0) - (input.keys.has('left') ? 1 : 0),
    scan: input.keys.has('scan'),
    dock: input.keys.has('dock'),
  };
}

/** True once per physical key press; call at the end of the frame to clear. */
export function wasPressed(input, action) {
  return input.pressed.has(action);
}

/**
 * Clear the per-press flags. Call after each simulation step, never at the end of
 * the frame: a press belongs to exactly one step, and a frame shorter than a step
 * must not swallow a press the step never saw.
 */
export function endFrame(input) {
  input.pressed.clear();
}
