import { BALL, FIELD } from "./constants.js";

export class Ball {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = FIELD.centerX;
    this.y = FIELD.centerY;
    this.vx = 0;
    this.vy = 0;
    this.radius = BALL.radius;
    this.possessor = null;
    this.lastKicker = null;
    this.bounceCount = 0;
    this.maxBounces = 0;
    this.ownerTeam = -1;
  }

  update(dt, field) {
    if (this.possessor) {
      const p = this.possessor;
      const angle = p.angle || 0;
      const dist = p.radius + this.radius + 4;
      this.x = p.x + Math.cos(angle) * dist;
      this.y = p.y + Math.sin(angle) * dist;
      this.vx = p.vx * 0.5;
      this.vy = p.vy * 0.5;
      return;
    }

    this.x += this.vx * dt * 60;
    this.y += this.vy * dt * 60;

    this.vx *= BALL.friction;
    this.vy *= BALL.friction;

    const speed = Math.hypot(this.vx, this.vy);
    if (speed > BALL.maxSpeed) {
      this.vx = (this.vx / speed) * BALL.maxSpeed;
      this.vy = (this.vy / speed) * BALL.maxSpeed;
    }
    if (speed < 0.05) {
      this.vx = 0;
      this.vy = 0;
    }

    this._handleWalls(field);
  }

  _handleWalls(field) {
    const goalLeft = field.goalLeft;
    const goalRight = field.goalRight;

    if (this.y - this.radius < FIELD.top) {
      this.y = FIELD.top + this.radius;
      this.vy = -this.vy * BALL.wallRestitution;
    }
    if (this.y + this.radius > FIELD.bottom) {
      this.y = FIELD.bottom - this.radius;
      this.vy = -this.vy * BALL.wallRestitution;
    }

    if (this.x - this.radius < FIELD.left) {
      if (this.y > goalLeft.topPost && this.y < goalLeft.bottomPost) {
        return;
      }
      this.x = FIELD.left + this.radius;
      this.vx = -this.vx * BALL.wallRestitution;
      if (this.maxBounces > 0 && this.bounceCount < this.maxBounces) {
        this.bounceCount++;
        this.vx *= 1.3;
      }
    }
    if (this.x + this.radius > FIELD.right) {
      if (this.y > goalRight.topPost && this.y < goalRight.bottomPost) {
        return;
      }
      this.x = FIELD.right - this.radius;
      this.vx = -this.vx * BALL.wallRestitution;
      if (this.maxBounces > 0 && this.bounceCount < this.maxBounces) {
        this.bounceCount++;
        this.vx *= 1.3;
      }
    }
  }

  kick(angle, power, kicker) {
    this.possessor = null;
    this.vx = Math.cos(angle) * power;
    this.vy = Math.sin(angle) * power;
    this.lastKicker = kicker;
    this.bounceCount = 0;
    this.ownerTeam = kicker ? kicker.team : -1;
  }

  isMoving() {
    return Math.hypot(this.vx, this.vy) > 0.3;
  }

  getSpeed() {
    return Math.hypot(this.vx, this.vy);
  }
}
