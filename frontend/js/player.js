import { PLAYER, FIELD, SPECIAL_ABILITY } from "./constants.js";

export class GamePlayer {
  constructor(character, team, index, isControlled = false) {
    this.character = character;
    this.team = team;
    this.index = index;
    this.isControlled = isControlled;
    this.isAI = !isControlled;

    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.angle = team === 0 ? 0 : Math.PI;
    this.radius = PLAYER.radius;
    this.mass = PLAYER.mass;

    this.stats = { ...character.stats };
    this.role = character.position;
    this.colors = character.colors;

    this.abilityCooldown = 0;
    this.abilityActive = false;
    this.abilityTimer = 0;
    this.stunned = false;
    this.stunTimer = 0;
    this.slowed = false;
    this.slowTimer = 0;
    this.slowAmount = 1;

    this.kickCharge = 0;
    this.maxKickCharge = 30;
    this.isChargingKick = false;
  }

  get speed() {
    const base = PLAYER.baseSpeed + this.stats.speed * 0.35;
    return this.slowed ? base * this.slowAmount : base;
  }

  get kickPower() {
    return PLAYER.basePower + this.stats.power * 0.8;
  }

  get controlRadius() {
    return PLAYER.kickRange + this.stats.technique * 2;
  }

  get abilityCooldownMs() {
    return SPECIAL_ABILITY.cooldownBase - this.stats.stamina * SPECIAL_ABILITY.cooldownReductionPerStamina;
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
  }

  update(dt, input) {
    if (this.stunned) {
      this.stunTimer -= dt * 1000;
      if (this.stunTimer <= 0) this.stunned = false;
      this.vx *= 0.85;
      this.vy *= 0.85;
      this.x += this.vx * dt * 60;
      this.y += this.vy * dt * 60;
      return;
    }

    if (this.slowed) {
      this.slowTimer -= dt * 1000;
      if (this.slowTimer <= 0) {
        this.slowed = false;
        this.slowAmount = 1;
      }
    }

    if (this.abilityCooldown > 0) {
      this.abilityCooldown -= dt * 1000;
      if (this.abilityCooldown < 0) this.abilityCooldown = 0;
    }

    if (this.abilityActive) {
      this.abilityTimer -= dt * 1000;
      if (this.abilityTimer <= 0) {
        this.abilityActive = false;
      }
    }

    if (this.isControlled && input) {
      this._handleInput(input, dt);
    }

    this.vx *= PLAYER.friction;
    this.vy *= PLAYER.friction;

    const spd = Math.hypot(this.vx, this.vy);
    if (spd > this.speed) {
      this.vx = (this.vx / spd) * this.speed;
      this.vy = (this.vy / spd) * this.speed;
    }

    this.x += this.vx * dt * 60;
    this.y += this.vy * dt * 60;

    this.x = Math.max(FIELD.left + this.radius, Math.min(FIELD.right - this.radius, this.x));
    this.y = Math.max(FIELD.top + this.radius, Math.min(FIELD.bottom - this.radius, this.y));

    if (spd > 0.5) {
      this.angle = Math.atan2(this.vy, this.vx);
    }
  }

  _handleInput(input, dt) {
    const mx = input.moveX;
    const my = input.moveY;
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      this.vx += (mx / len) * this.speed * 0.8;
      this.vy += (my / len) * this.speed * 0.8;
    }

    if (input.kick) {
      this.isChargingKick = true;
      this.kickCharge = Math.min(this.kickCharge + 1, this.maxKickCharge);
    }
  }

  activateAbility() {
    if (this.abilityCooldown <= 0) {
      this.abilityActive = true;
      this.abilityTimer = SPECIAL_ABILITY.duration;
      this.abilityCooldown = this.abilityCooldownMs;
      return true;
    }
    return false;
  }

  stun(duration = 1500) {
    this.stunned = true;
    this.stunTimer = duration;
  }

  applySlow(amount = 0.6, duration = 3000) {
    this.slowed = true;
    this.slowAmount = amount;
    this.slowTimer = duration;
  }

  getKickPower() {
    const charge = this.kickCharge / this.maxKickCharge;
    const power = this.kickPower * (0.5 + charge * 0.5);
    this.kickCharge = 0;
    this.isChargingKick = false;
    return power;
  }
}
