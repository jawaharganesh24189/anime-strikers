export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 640;

export const FIELD = {
  padding: 40,
  get width() { return CANVAS_WIDTH - this.padding * 2; },
  get height() { return CANVAS_HEIGHT - this.padding * 2; },
  get left() { return this.padding; },
  get right() { return CANVAS_WIDTH - this.padding; },
  get top() { return this.padding; },
  get bottom() { return CANVAS_HEIGHT - this.padding; },
  get centerX() { return CANVAS_WIDTH / 2; },
  get centerY() { return CANVAS_HEIGHT / 2; },
  goalWidth: 16,
  goalHeight: 140,
  lineWidth: 3,
  centerCircleRadius: 70
};

export const BALL = {
  radius: 8,
  friction: 0.988,
  maxSpeed: 14,
  restitution: 0.65,
  wallRestitution: 0.7,
  mass: 1
};

export const PLAYER = {
  radius: 16,
  mass: 5,
  baseSpeed: 3.5,
  basePower: 5,
  baseTechnique: 5,
  kickRange: 30,
  kickPowerMultiplier: 1.8,
  tackleRange: 25,
  friction: 0.88,
  switchCooldown: 500
};

export const GAME = {
  matchDuration: 120,
  goalsToWin: 3,
  kickoffDelay: 1500,
  goalCelebrationDuration: 2000,
  tickRate: 60,
  get tickInterval() { return 1000 / this.tickRate; }
};

export const AI = {
  updateInterval: 10,
  shootDistance: 250,
  passDistance: 200,
  chaseThreshold: 150,
  defendDistance: 120,
  goalkeeperSpeed: 2.5
};

export const SPECIAL_ABILITY = {
  cooldownBase: 8000,
  cooldownReductionPerStamina: 400,
  duration: 3000
};
