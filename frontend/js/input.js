export class InputManager {
  constructor() {
    this.keys = new Set();
    this.justPressed = new Set();
    this._prevKeys = new Set();

    window.addEventListener("keydown", (e) => {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD", "KeyE", "KeyQ", "Tab"].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });
  }

  update() {
    this.justPressed.clear();
    for (const key of this.keys) {
      if (!this._prevKeys.has(key)) {
        this.justPressed.add(key);
      }
    }
    this._prevKeys = new Set(this.keys);
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.justPressed.has(code);
  }

  get moveX() {
    let x = 0;
    if (this.isDown("ArrowLeft") || this.isDown("KeyA")) x -= 1;
    if (this.isDown("ArrowRight") || this.isDown("KeyD")) x += 1;
    return x;
  }

  get moveY() {
    let y = 0;
    if (this.isDown("ArrowUp") || this.isDown("KeyW")) y -= 1;
    if (this.isDown("ArrowDown") || this.isDown("KeyS")) y += 1;
    return y;
  }

  get kick() { return this.isDown("Space"); }
  get kickJustPressed() { return this.wasPressed("Space"); }
  get ability() { return this.wasPressed("KeyE"); }
  get switchPlayer() { return this.wasPressed("Tab"); }
  get callPass() { return this.wasPressed("KeyQ"); }
}
