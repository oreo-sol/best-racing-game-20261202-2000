// Keyboard and mouse for Monsoon Grand Prix. The game reads a plain object of
// held keys each frame; menus read clicks and single key presses through a
// small queue, so a tap on ENTER never fires twice.

export class Input {
  constructor(canvas) {
    this.keys = {};
    this.pressed = [];
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this.touchSteer = 0;
    this.touchThrottle = 0;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!this.keys[e.code]) this.pressed.push(e.code);
      this.keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
    window.addEventListener('blur', () => {
      this.keys = {};
    });
    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
      this.mouse.clicked = true;
      this.mouse.clickX = this.mouse.x;
      this.mouse.clickY = this.mouse.y;
    });
    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
    });
    // Touch: left half steers, right half is the throttle.
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.handleTouch(e, canvas);
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      this.handleTouch(e, canvas);
    }, { passive: false });
    canvas.addEventListener('touchend', () => {
      this.touchSteer = 0;
      this.touchThrottle = 0;
    });
  }

  handleTouch(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    for (let i = 0; i < e.touches.length; i += 1) {
      const t = e.touches[i];
      const x = t.clientX - rect.left;
      const y = t.clientY - rect.top;
      if (x < rect.width / 2) this.touchSteer = x < rect.width / 4 ? -1 : 1;
      else this.touchThrottle = y < rect.height / 2 ? 1 : -0.6;
    }
  }

  /** Driving controls for this frame: throttle -1..1, steer -1..1, handbrake. */
  drive() {
    let throttle = 0;
    if (this.keys.ArrowUp || this.keys.KeyW) throttle += 1;
    if (this.keys.ArrowDown || this.keys.KeyS) throttle -= 1;
    throttle += this.touchThrottle;
    let steer = 0;
    if (this.keys.ArrowLeft || this.keys.KeyA) steer -= 1;
    if (this.keys.ArrowRight || this.keys.KeyD) steer += 1;
    steer += this.touchSteer;
    return {
      throttle: Math.max(-1, Math.min(1, throttle)),
      steer: Math.max(-1, Math.min(1, steer)),
      handbrake: Boolean(this.keys.Space),
    };
  }

  /** Was this key pressed since the last frame? Consumes the press. */
  wasPressed(code) {
    const i = this.pressed.indexOf(code);
    if (i === -1) return false;
    this.pressed.splice(i, 1);
    return true;
  }

  /** Was the mouse clicked since the last frame? Consumes the click. */
  takeClick() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.clickX, y: this.mouse.clickY };
  }

  /** Clear the per-frame queues at the end of a frame. */
  endFrame() {
    this.pressed.length = 0;
    this.mouse.clicked = false;
  }
}
