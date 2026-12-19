// Keyboard and mouse controls. The keyboard is the primary control; the mouse
// nudges the same axes the way a joystick would, and a held key always wins.

const KEYMAP = {
  ArrowUp: 'pitchUp', KeyW: 'pitchUp',
  ArrowDown: 'pitchDown', KeyS: 'pitchDown',
  ArrowLeft: 'turnLeft', KeyA: 'turnLeft',
  ArrowRight: 'turnRight', KeyD: 'turnRight',
  ShiftLeft: 'throttleUp', ShiftRight: 'throttleUp',
  ControlLeft: 'throttleDown', ControlRight: 'throttleDown',
};

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, active: false };
    this.action = null;

    addEventListener('keydown', (event) => {
      if (KEYMAP[event.code]) { this.keys.add(KEYMAP[event.code]); event.preventDefault(); }
      if (event.repeat) return;
      if (event.code === 'Enter' || event.code === 'Space') this.action = 'confirm';
      if (event.code === 'KeyR') this.action = 'restart';
      if (event.code === 'KeyM') this.action = 'mute';
      if (event.code === 'Escape') this.action = 'menu';
    });
    addEventListener('keyup', (event) => {
      const name = KEYMAP[event.code];
      if (name) this.keys.delete(name);
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      this.mouse.active = true;
    });
    canvas.addEventListener('mousedown', () => { this.action = this.action ?? 'confirm'; });
    addEventListener('blur', () => this.keys.clear());
  }

  // The one-shot action (confirm / restart / menu / mute), consumed once.
  takeAction() {
    const action = this.action;
    this.action = null;
    return action;
  }

  // The three analogue axes, each in [-1, 1]: pitch, turn and throttle.
  axes() {
    const held = (name) => (this.keys.has(name) ? 1 : 0);
    let pitch = held('pitchDown') - held('pitchUp');
    let turn = held('turnRight') - held('turnLeft');
    const throttle = held('throttleUp') - held('throttleDown');
    if (pitch === 0 && this.mouse.active) pitch = Math.max(-1, Math.min(1, this.mouse.y * 1.4));
    if (turn === 0 && this.mouse.active) turn = Math.max(-1, Math.min(1, this.mouse.x * 1.4));
    return { pitch, turn, throttle };
  }
}
