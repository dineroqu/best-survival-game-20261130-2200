// Emberfall — keyboard and mouse. One object owns every key and click so the
// game loop never touches a DOM event directly.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressedKeys = new Set();
    this.mouse = { x: 0, y: 0, screenX: 0, screenY: 0, down: false };
    this.clickQueue = [];
    this.canvas = canvas;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressedKeys.add(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.mouse.screenX = (event.clientX - rect.left) * scaleX;
      this.mouse.screenY = (event.clientY - rect.top) * scaleY;
    });
    canvas.addEventListener('mousedown', (event) => {
      if (event.button === 0) {
        this.mouse.down = true;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        this.clickQueue.push({
          screenX: (event.clientX - rect.left) * scaleX,
          screenY: (event.clientY - rect.top) * scaleY,
        });
      }
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  down(code) {
    return this.keys.has(code);
  }

  pressed(code) {
    return this.pressedKeys.has(code);
  }

  takeClick() {
    return this.clickQueue.shift() || null;
  }

  endFrame() {
    this.pressedKeys.clear();
  }
}
