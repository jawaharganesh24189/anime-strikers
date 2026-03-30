import { FIELD, AI, PLAYER } from "./constants.js";
import { distanceBetween, angleBetween } from "./physics.js";

export class AIController {
  constructor(field) {
    this.field = field;
    this.frameCount = 0;
  }

  updatePlayer(player, ball, teammates, opponents, dt) {
    this.frameCount++;
    if (this.frameCount % AI.updateInterval !== 0) return;

    const distToBall = distanceBetween(player, ball);
    const ballHasPossessor = ball.possessor !== null;
    const ballIsOurs = ball.possessor && ball.possessor.team === player.team;
    const iHaveBall = ball.possessor === player;

    if (player.stunned) return;

    if (iHaveBall) {
      this._handlePossession(player, ball, teammates, opponents);
    } else if (ballIsOurs) {
      this._handleSupport(player, ball, teammates, opponents);
    } else {
      if (!ballHasPossessor) {
        if (distToBall < AI.chaseThreshold || this._isClosestToBall(player, ball, teammates)) {
          this._chaseBall(player, ball);
        } else {
          this._defend(player, ball, teammates);
        }
      } else {
        if (this._isClosestToBall(player, ball, teammates)) {
          this._pressBall(player, ball);
        } else {
          this._defend(player, ball, teammates);
        }
      }
    }

    this._applySeparation(player, teammates);
    this._applyMovement(player, dt);
  }

  updateGoalkeeper(goalkeeper, ball, dt) {
    if (goalkeeper.stunned) return;

    const goal = goalkeeper.team === 0 ? this.field.goalLeft : this.field.goalRight;
    const goalLineX = goalkeeper.team === 0 ? goal.lineX + 20 : goal.lineX - 20;

    const targetY = Math.max(goal.topPost + 20, Math.min(goal.bottomPost - 20, ball.y));
    const targetX = goalLineX;

    const dx = targetX - goalkeeper.x;
    const dy = targetY - goalkeeper.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 3) {
      goalkeeper.vx += (dx / dist) * AI.goalkeeperSpeed * 0.6;
      goalkeeper.vy += (dy / dist) * AI.goalkeeperSpeed * 0.6;
    }

    const ballDist = distanceBetween(goalkeeper, ball);
    if (ballDist < goalkeeper.radius + ball.radius + 10 && ball.isMoving()) {
      const ballAngleToGoal = angleBetween(ball, { x: goal.lineX, y: FIELD.centerY });
      const toGoalAngle = goalkeeper.team === 0 ? Math.PI : 0;
      if (Math.abs(Math.cos(ballAngleToGoal) - (goalkeeper.team === 0 ? -1 : 1)) < 0.5) {
        const clearAngle = goalkeeper.team === 0 ? 0 : Math.PI;
        ball.kick(clearAngle, 8, goalkeeper);
      }
    }

    goalkeeper.vx *= 0.85;
    goalkeeper.vy *= 0.85;
    goalkeeper.x += goalkeeper.vx * dt * 60;
    goalkeeper.y += goalkeeper.vy * dt * 60;
    goalkeeper.y = Math.max(FIELD.top + goalkeeper.radius, Math.min(FIELD.bottom - goalkeeper.radius, goalkeeper.y));
  }

  _handlePossession(player, ball, teammates, opponents) {
    const opponentGoal = player.team === 0 ? this.field.goalRight : this.field.goalLeft;
    const goalPos = { x: opponentGoal.lineX, y: FIELD.centerY };
    const distToGoal = distanceBetween(player, goalPos);

    if (distToGoal < AI.shootDistance) {
      this._shoot(player, ball, goalPos);
      return;
    }

    const bestPassTarget = this._findBestPass(player, ball, teammates, opponents);
    if (bestPassTarget && Math.random() > 0.4) {
      this._pass(player, ball, bestPassTarget);
      return;
    }

    this._dribbleTowardGoal(player, goalPos, opponents);
  }

  _shoot(player, ball, goalPos) {
    const angle = angleBetween(player, goalPos);
    const spread = (Math.random() - 0.5) * 0.3;
    const power = player.getKickPower();
    ball.kick(angle + spread, power, player);
  }

  _findBestPass(player, ball, teammates, opponents) {
    let bestTarget = null;
    let bestScore = -1;

    for (const mate of teammates) {
      if (mate === player) continue;
      const dist = distanceBetween(player, mate);
      if (dist > 300 || dist < 30) continue;

      const opponentGoal = player.team === 0 ? this.field.goalRight : this.field.goalLeft;
      const distToGoal = distanceBetween(mate, { x: opponentGoal.lineX, y: FIELD.centerY });

      let score = 100 - distToGoal / 5;

      for (const opp of opponents) {
        const oppDist = distanceBetween(mate, opp);
        if (oppDist < 40) score -= 30;
      }

      if (score > bestScore) {
        bestScore = score;
        bestTarget = mate;
      }
    }

    return bestScore > 20 ? bestTarget : null;
  }

  _pass(player, ball, target) {
    const angle = angleBetween(player, target);
    const dist = distanceBetween(player, target);
    const power = Math.min(12, dist / 25 + 3);
    ball.kick(angle, power, player);
  }

  _dribbleTowardGoal(player, goalPos, opponents) {
    const angle = angleBetween(player, goalPos);

    let avoidAngle = 0;
    for (const opp of opponents) {
      const dist = distanceBetween(player, opp);
      if (dist < 60) {
        const oppAngle = angleBetween(player, opp);
        avoidAngle += (angle - oppAngle) * (60 - dist) / 60 * 0.3;
      }
    }

    player.angle = angle + avoidAngle;
    player.vx += Math.cos(player.angle) * player.speed * 0.5;
    player.vy += Math.sin(player.angle) * player.speed * 0.5;

    if (Math.random() < 0.02) {
      const power = player.getKickPower() * 0.6;
      ball.kick(player.angle, power, player);
    }
  }

  _handleSupport(player, ball, teammates, opponents) {
    const carrier = ball.possessor;
    const opponentGoal = player.team === 0 ? this.field.goalRight : this.field.goalLeft;

    if (player.role === "Forward") {
      const aheadX = player.team === 0 ? carrier.x + 80 : carrier.x - 80;
      const target = { x: Math.max(FIELD.left + 30, Math.min(FIELD.right - 30, aheadX)), y: FIELD.centerY + (player.index % 2 === 0 ? -50 : 50) };
      this._moveToTarget(player, target);
    } else if (player.role === "Midfielder") {
      const target = { x: carrier.x + (player.team === 0 ? -40 : 40), y: FIELD.centerY + (player.index % 2 === 0 ? -80 : 80) };
      this._moveToTarget(player, target);
    } else {
      const homePos = this.field.getHomePosition(player.team, player.role, player.index);
      this._moveToTarget(player, homePos);
    }
  }

  _chaseBall(player, ball) {
    const angle = angleBetween(player, ball);
    player.vx += Math.cos(angle) * player.speed * 0.7;
    player.vy += Math.sin(angle) * player.speed * 0.7;
    player.angle = angle;
  }

  _pressBall(player, ball) {
    if (!ball.possessor) {
      this._chaseBall(player, ball);
      return;
    }
    const angle = angleBetween(player, ball.possessor);
    player.vx += Math.cos(angle) * player.speed * 0.65;
    player.vy += Math.sin(angle) * player.speed * 0.65;
    player.angle = angle;
  }

  _defend(player, ball, teammates) {
    const homePos = this.field.getHomePosition(player.team, player.role, player.index);
    const ballWeight = 0.3;
    const targetX = homePos.x * (1 - ballWeight) + ball.x * ballWeight;
    const targetY = homePos.y * (1 - ballWeight) + ball.y * ballWeight;
    this._moveToTarget(player, { x: targetX, y: targetY });
  }

  _moveToTarget(player, target) {
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 5) {
      player.vx += (dx / dist) * player.speed * 0.5;
      player.vy += (dy / dist) * player.speed * 0.5;
      player.angle = Math.atan2(dy, dx);
    }
  }

  _isClosestToBall(player, ball, teammates) {
    const myDist = distanceBetween(player, ball);
    for (const mate of teammates) {
      if (mate === player) continue;
      if (distanceBetween(mate, ball) < myDist - 15) return false;
    }
    return true;
  }

  _applySeparation(player, teammates) {
    const minDist = 35;
    for (const mate of teammates) {
      if (mate === player) continue;
      const dist = distanceBetween(player, mate);
      if (dist < minDist && dist > 0) {
        const push = (minDist - dist) / minDist * 0.4;
        player.vx -= (mate.x - player.x) / dist * push;
        player.vy -= (mate.y - player.y) / dist * push;
      }
    }
  }

  _applyMovement(player, dt) {
    player.vx *= PLAYER.friction;
    player.vy *= PLAYER.friction;
    const spd = Math.hypot(player.vx, player.vy);
    if (spd > player.speed) {
      player.vx = (player.vx / spd) * player.speed;
      player.vy = (player.vy / spd) * player.speed;
    }
    player.x += player.vx * dt * 60;
    player.y += player.vy * dt * 60;
    player.x = Math.max(FIELD.left + player.radius, Math.min(FIELD.right - player.radius, player.x));
    player.y = Math.max(FIELD.top + player.radius, Math.min(FIELD.bottom - player.radius, player.y));
  }
}
