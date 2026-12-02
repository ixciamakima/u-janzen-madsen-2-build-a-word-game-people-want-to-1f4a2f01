// Keyboard and pointer input. One-shot presses (start, sell, close, mute, clear) are queued
// as bit flags and taken once by the loop, so a press between two frames is never lost and
// never counted twice. Typed letters go through a queue the loop drains. Pointer clicks are
// reported as logical coordinates; main.js asks the renderer what the player hit.

export const ACTION_CONFIRM = 1;
export const ACTION_SELL = 2;
export const ACTION_CLOSE = 4;
export const ACTION_CLEAR = 8;
export const ACTION_MUTE = 16;
export const ACTION_PAUSE = 32;

export function createInput(canvas) {
  let actions = 0;
  const letters = [];
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const code = event.code;
    if (code === 'Space') actions |= ACTION_CONFIRM;
    else if (code === 'Enter' || code === 'KeyS') actions |= ACTION_SELL;
    else if (code === 'KeyN') actions |= ACTION_CLOSE;
    else if (code === 'Escape' || code === 'Backspace') actions |= ACTION_CLEAR;
    else if (code === 'KeyM') actions |= ACTION_MUTE;
    else if (code === 'KeyP') actions |= ACTION_PAUSE;
    else if (code.startsWith('Key') && code.length === 4) letters.push(code[3]);
    else return;
    event.preventDefault();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: (event.clientX - rect.left) * (1280 / rect.width),
      y: (event.clientY - rect.top) * (720 / rect.height),
    };
  });

  return {
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Letters typed since the last call, in order. */
    takeLetters() {
      return letters.splice(0, letters.length);
    },
    /** The last pointer click in logical 1280x720 coordinates, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
