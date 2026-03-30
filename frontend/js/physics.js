import { BALL, PLAYER } from "./constants.js";

export function circleCollision(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.radius + b.radius;

  if (dist < minDist && dist > 0.001) {
    const nx = dx / dist;
    const ny = dy / dist;

    const dvx = a.vx - b.vx;
    const dvy = a.vy - b.vy;
    const dvn = dvx * nx + dvy * ny;

    if (dvn > 0) {
      const restitution = 0.5;
      const impulse = dvn * (1 + restitution);
      const massA = a.mass || 1;
      const massB = b.mass || 1;
      const totalMass = massA + massB;

      a.vx -= impulse * nx * (massB / totalMass);
      a.vy -= impulse * ny * (massB / totalMass);
      b.vx += impulse * nx * (massA / totalMass);
      b.vy += impulse * ny * (massA / totalMass);
    }

    const overlap = minDist - dist;
    const massA = a.mass || 1;
    const massB = b.mass || 1;
    const totalMass = massA + massB;
    a.x -= overlap * nx * (massB / totalMass);
    a.y -= overlap * ny * (massB / totalMass);
    b.x += overlap * nx * (massA / totalMass);
    b.y += overlap * ny * (massA / totalMass);

    return true;
  }
  return false;
}

export function playerBallInteraction(player, ball) {
  if (ball.possessor === player) return;

  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const dist = Math.hypot(dx, dy);

  if (dist < player.radius + ball.radius + 4) {
    if (!ball.possessor || ball.possessor.team !== player.team) {
      ball.possessor = player;
      ball.vx = 0;
      ball.vy = 0;
    }
  }
}

export function kickBall(player, ball, powerMultiplier = 1) {
  if (ball.possessor !== player) return false;

  const angle = player.angle;
  const power = (PLAYER.basePower + player.stats.power) * PLAYER.kickPowerMultiplier * powerMultiplier;
  ball.kick(angle, power, player);
  return true;
}

export function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function angleBetween(from, to) {
  return Math.atan2(to.y - from.y, to.x - from.x);
}
