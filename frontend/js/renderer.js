import { FIELD, CANVAS_WIDTH, CANVAS_HEIGHT, BALL } from "./constants.js";

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
    this.particles = [];
    this.goalFlash = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeDecay = 0.9;
  }

  clear() {
    this.ctx.fillStyle = "#1a472a";
    this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }

  render(game) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(this.shakeX, this.shakeY);

    this.clear();
    this._drawField(ctx, game.field);
    this._drawZones(ctx, game);
    this._drawPlayers(ctx, game);
    this._drawBall(ctx, game.ball);
    this._drawParticles(ctx);
    this._drawHUD(ctx, game);

    ctx.restore();

    this._updateShake();
    this._updateParticles();
    if (this.goalFlash > 0) this.goalFlash -= 0.03;
  }

  _drawField(ctx, field) {
    ctx.fillStyle = "#1a472a";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = FIELD.lineWidth;

    ctx.strokeRect(FIELD.left, FIELD.top, FIELD.width, FIELD.height);

    ctx.beginPath();
    ctx.moveTo(FIELD.centerX, FIELD.top);
    ctx.lineTo(FIELD.centerX, FIELD.bottom);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(FIELD.centerX, FIELD.centerY, FIELD.centerCircleRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(FIELD.centerX, FIELD.centerY, 5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fill();

    this._drawGoal(ctx, field.goalLeft, true);
    this._drawGoal(ctx, field.goalRight, false);

    ctx.fillStyle = "rgba(255,255,255,0.04)";
    ctx.fillRect(FIELD.left, FIELD.top, FIELD.width * 0.2, FIELD.height);
    ctx.fillRect(FIELD.right - FIELD.width * 0.2, FIELD.top, FIELD.width * 0.2, FIELD.height);

    if (this.goalFlash > 0) {
      ctx.fillStyle = `rgba(255, 215, 0, ${this.goalFlash * 0.3})`;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }
  }

  _drawGoal(ctx, goal, isLeft) {
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.fillRect(goal.x, goal.y, goal.width, goal.height);

    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(goal.x + goal.width, goal.topPost);
      ctx.lineTo(goal.x, goal.topPost);
      ctx.lineTo(goal.x, goal.bottomPost);
      ctx.lineTo(goal.x + goal.width, goal.bottomPost);
    } else {
      ctx.moveTo(goal.x, goal.topPost);
      ctx.lineTo(goal.x + goal.width, goal.topPost);
      ctx.lineTo(goal.x + goal.width, goal.bottomPost);
      ctx.lineTo(goal.x, goal.bottomPost);
    }
    ctx.stroke();
    ctx.lineWidth = FIELD.lineWidth;

    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.setLineDash([4, 4]);
    const netLines = 5;
    for (let i = 1; i < netLines; i++) {
      const t = i / netLines;
      const y = goal.topPost + goal.height * t;
      ctx.beginPath();
      ctx.moveTo(goal.x, y);
      ctx.lineTo(goal.x + goal.width, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  _drawZones(ctx, game) {
    for (const zone of game.activeZones) {
      ctx.save();
      if (zone.type === "slow") {
        const grad = ctx.createRadialGradient(zone.x, zone.y, 0, zone.x, zone.y, zone.radius);
        grad.addColorStop(0, `rgba(46, 204, 250, ${zone.alpha * 0.4})`);
        grad.addColorStop(1, `rgba(46, 204, 250, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (zone.type === "wall") {
        ctx.fillStyle = `rgba(33, 33, 33, ${zone.alpha * 0.7})`;
        ctx.strokeStyle = `rgba(139, 0, 0, ${zone.alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (zone.type === "shadow") {
        for (let i = 0; i < 3; i++) {
          const offset = (Date.now() / 200 + i * 2) % 6 - 3;
          ctx.fillStyle = `rgba(139, 0, 0, ${zone.alpha * 0.3})`;
          ctx.beginPath();
          ctx.arc(zone.x + offset * 10, zone.y + offset * 5, 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  _drawPlayers(ctx, game) {
    for (const player of game.allPlayers) {
      const isControlled = player.isControlled;
      const isTeammate = player.team === 0;

      ctx.save();
      ctx.translate(player.x, player.y);

      ctx.beginPath();
      ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
      ctx.fillStyle = player.colors.primary;
      ctx.fill();
      ctx.strokeStyle = isControlled ? "#FFD700" : player.colors.secondary;
      ctx.lineWidth = isControlled ? 3 : 2;
      ctx.stroke();

      if (player.abilityActive) {
        ctx.beginPath();
        ctx.arc(0, 0, player.radius + 5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 215, 0, ${0.5 + Math.sin(Date.now() / 100) * 0.3})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      if (player.stunned) {
        ctx.fillStyle = "rgba(255, 0, 0, 0.5)";
        ctx.beginPath();
        ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      const angle = player.angle;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * player.radius * 0.5, Math.sin(angle) * player.radius * 0.5);
      ctx.lineTo(Math.cos(angle) * (player.radius + 6), Math.sin(angle) * (player.radius + 6));
      ctx.strokeStyle = player.colors.secondary;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(-20, -player.radius - 18, 40, 14);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText(player.character.name, 0, -player.radius - 8);

      if (player.abilityCooldown <= 0 && !player.abilityActive) {
        ctx.fillStyle = "#FFD700";
        ctx.font = "bold 8px monospace";
        ctx.fillText("E", 0, player.radius + 14);
      } else if (player.abilityCooldown > 0) {
        const pct = 1 - player.abilityCooldown / player.abilityCooldownMs;
        ctx.strokeStyle = "rgba(255,255,255,0.4)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, player.radius + 3, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  _drawBall(ctx, ball) {
    ctx.save();
    ctx.translate(ball.x, ball.y);

    ctx.beginPath();
    ctx.arc(2, 2, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.strokeStyle = "#333";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (ball.isMoving()) {
      const speed = ball.getSpeed();
      const alpha = Math.min(0.5, speed / 20);
      ctx.beginPath();
      ctx.arc(-ball.vx * 0.5, -ball.vy * 0.5, ball.radius * 0.7, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.fill();
    }

    ctx.restore();
  }

  _drawHUD(ctx, game) {
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(CANVAS_WIDTH / 2 - 120, 5, 240, 30);

    ctx.fillStyle = "#4FC3F7";
    ctx.font = "bold 20px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`${game.score[0]}`, CANVAS_WIDTH / 2 - 15, 28);

    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.fillText("vs", CANVAS_WIDTH / 2, 28);

    ctx.fillStyle = "#EF5350";
    ctx.textAlign = "left";
    ctx.fillText(`${game.score[1]}`, CANVAS_WIDTH / 2 + 15, 28);

    const mins = Math.floor(game.timeRemaining / 60);
    const secs = Math.floor(game.timeRemaining % 60);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "bold 14px monospace";
    ctx.fillText(`${mins}:${secs.toString().padStart(2, "0")}`, CANVAS_WIDTH / 2, 18);

    if (game.goalText) {
      ctx.save();
      ctx.font = "bold 48px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#FFD700";
      ctx.shadowColor = "#FF6B00";
      ctx.shadowBlur = 20;
      ctx.fillText(game.goalText, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
      ctx.restore();
    }

    if (game.state === "KICKOFF") {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(0, CANVAS_HEIGHT / 2 - 20, CANVAS_WIDTH, 40);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 24px monospace";
      ctx.textAlign = "center";
      ctx.fillText("KICK OFF!", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 8);
    }
  }

  addParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 4;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.015 + Math.random() * 0.02,
        color,
        size: 2 + Math.random() * 4
      });
    }
  }

  triggerGoalFlash() {
    this.goalFlash = 1;
  }

  triggerScreenShake(intensity = 5) {
    this.shakeX = (Math.random() - 0.5) * intensity * 2;
    this.shakeY = (Math.random() - 0.5) * intensity * 2;
  }

  _updateShake() {
    this.shakeX *= this.shakeDecay;
    this.shakeY *= this.shakeDecay;
  }

  _updateParticles() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.1;
      p.life -= p.decay;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  _drawParticles(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}
