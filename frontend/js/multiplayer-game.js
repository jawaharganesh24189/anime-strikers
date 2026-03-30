import { CHARACTERS } from "./characters.js";
import { Game } from "./game.js";
import { InputManager } from "./input.js";
import { Renderer } from "./renderer.js";
import { Field } from "./field.js";
import { GamePlayer } from "./player.js";
import { CANVAS_WIDTH, CANVAS_HEIGHT, FIELD, BALL } from "./constants.js";
import { playerBallInteraction, circleCollision, kickBall } from "./physics.js";
import * as mp from "./multiplayer.js";

export class HostGame {
  constructor(canvas, hostChars, guestChars) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.field = new Field();
    this.input = new InputManager();

    this.score = [0, 0];
    this.timeRemaining = 120;
    this.state = "KICKOFF";
    this.stateTimer = 1500;
    this.goalText = "";
    this.goalTextTimer = 0;
    this.matchOver = false;
    this.activeZones = [];

    this._hostChars = hostChars;
    this._guestChars = guestChars;

    this._initPlayers();
    this.ball = { x: FIELD.centerX, y: FIELD.centerY, vx: 0, vy: 0, radius: BALL.radius, possessor: null, lastKicker: null };

    this._guestInput = { moveX: 0, moveY: 0, kick: false, kickPressed: false, ability: false, switchPlayer: false };
    this._lastStateSend = 0;
    this._stateSendInterval = 1000 / 20;
    this._tickCount = 0;

    this._goalScored = false;

    mp.on("guest_input", (data) => {
      this._guestInput = data.input;
    });
  }

  _initPlayers() {
    this.hostPlayers = this._hostChars.map((char, i) => {
      const p = new GamePlayer(char, 0, i, i === 0);
      const pos = this.field.getKickoffPosition(0, i, 3);
      p.setPosition(pos.x, pos.y);
      p.angle = 0;
      return p;
    });

    this.guestPlayers = this._guestChars.map((char, i) => {
      const p = new GamePlayer(char, 1, i, i === 0);
      const pos = this.field.getKickoffPosition(1, i, 3);
      p.setPosition(pos.x, pos.y);
      p.angle = Math.PI;
      return p;
    });

    this.allPlayers = [...this.hostPlayers, ...this.guestPlayers];
    this.controlledPlayer = this.hostPlayers[0];
  }

  _resetPositions() {
    this.ball = { x: FIELD.centerX, y: FIELD.centerY, vx: 0, vy: 0, radius: BALL.radius, possessor: null, lastKicker: null, ownerTeam: -1, getSpeed() { return Math.hypot(this.vx, this.vy); }, isMoving() { return this.getSpeed() > 0.3; } };

    this.hostPlayers.forEach((p, i) => {
      const pos = this.field.getKickoffPosition(0, i, 3);
      p.setPosition(pos.x, pos.y);
      p.angle = 0;
    });
    this.guestPlayers.forEach((p, i) => {
      const pos = this.field.getKickoffPosition(1, i, 3);
      p.setPosition(pos.x, pos.y);
      p.angle = Math.PI;
    });

    this.state = "KICKOFF";
    this.stateTimer = 1500;
  }

  update(dt) {
    this.input.update();

    if (this.matchOver) return;

    if (this.state === "KICKOFF") {
      this.stateTimer -= dt * 1000;
      if (this.stateTimer <= 0) this.state = "PLAYING";
      this._sendState();
      return;
    }

    if (this.state === "GOAL_SCORED") {
      this.stateTimer -= dt * 1000;
      if (this.goalTextTimer > 0) {
        this.goalTextTimer -= dt;
        if (this.goalTextTimer <= 0) this.goalText = "";
      }
      if (this.stateTimer <= 0) {
        if (this.score[0] >= 3 || this.score[1] >= 3) {
          this.state = "MATCH_OVER";
          this.matchOver = true;
          mp.sendGameOver(this.getWinner(), this.score);
        } else {
          this._resetPositions();
        }
      }
      this._sendState();
      return;
    }

    this.timeRemaining -= dt;
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.matchOver = true;
      this.state = "MATCH_OVER";
      mp.sendGameOver(this.getWinner(), this.score);
      return;
    }

    this._updateHostPlayer(dt);
    this._updateGuestPlayer(dt);
    this._updateAIFallback(dt);
    this._updateBallPhysics(dt);
    this._checkCollisions();
    this._checkGoals();
    this._sendState();

    this._tickCount++;
  }

  _updateHostPlayer(dt) {
    const p = this.controlledPlayer;
    if (!p || p.stunned) return;

    const mx = this.input.moveX;
    const my = this.input.moveY;
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      p.vx += (mx / len) * p.speed * 0.8;
      p.vy += (my / len) * p.speed * 0.8;
    }
    p.update(dt, null);

    if (this.input.switchPlayer) {
      const idx = this.hostPlayers.indexOf(this.controlledPlayer);
      this.controlledPlayer.isControlled = false;
      this.controlledPlayer.isAI = true;
      this.controlledPlayer = this.hostPlayers[(idx + 1) % 3];
      this.controlledPlayer.isControlled = true;
      this.controlledPlayer.isAI = false;
    }
  }

  _updateGuestPlayer(dt) {
    const gi = this._guestInput;
    const controlled = this.guestPlayers.find(p => p.isControlled);

    if (controlled && !controlled.stunned) {
      if (gi.moveX !== 0 || gi.moveY !== 0) {
        const len = Math.hypot(gi.moveX, gi.moveY);
        controlled.vx += (gi.moveX / len) * controlled.speed * 0.8;
        controlled.vy += (gi.moveY / len) * controlled.speed * 0.8;
      }
      controlled.update(dt, null);

      if (gi.kickPressed && this.ball.possessor === controlled) {
        const power = controlled.getKickPower();
        kickBall(controlled, this.ball, power / 5);
      }
      if (gi.ability) {
        this._activateGuestAbility(controlled);
      }
    }

    if (gi.switchPlayer) {
      const idx = this.guestPlayers.indexOf(controlled);
      this.guestPlayers.forEach(p => { p.isControlled = false; p.isAI = true; });
      const next = this.guestPlayers[(idx + 1) % 3];
      next.isControlled = true;
      next.isAI = false;
    }
    this._guestInput.switchPlayer = false;
    this._guestInput.ability = false;
    this._guestInput.kickPressed = false;
  }

  _activateGuestAbility(player) {
    if (!player.activateAbility()) return;
    const charId = player.character.id;
    if (charId === 4) {
      for (const opp of this.hostPlayers) {
        if (Math.hypot(player.x - opp.x, player.y - opp.y) < 100 && this.ball.possessor === opp) {
          this.ball.possessor = player;
        }
      }
    }
    if (charId === 7 && this.ball.possessor && this.ball.possessor.team !== player.team) {
      this.ball.possessor = player;
    }
  }

  _updateAIFallback(dt) {
    for (const p of this.hostPlayers) {
      if (p.isAI) {
        if (p.role === "Defender" && p.index === 0) {
          this._updateGoalkeeper(p, dt);
        } else {
          this._updateAIPlayer(p, this.hostPlayers, this.guestPlayers, dt);
        }
      }
    }
    for (const p of this.guestPlayers) {
      if (p.isAI) {
        if (p.role === "Defender" && p.index === 0) {
          this._updateGoalkeeper(p, dt);
        } else {
          this._updateAIPlayer(p, this.guestPlayers, this.hostPlayers, dt);
        }
      }
    }
  }

  _updateGoalkeeper(gk, dt) {
    if (gk.stunned) return;
    const goal = gk.team === 0 ? this.field.goalLeft : this.field.goalRight;
    const goalLineX = gk.team === 0 ? goal.lineX + 20 : goal.lineX - 20;
    const targetY = Math.max(goal.topPost + 20, Math.min(goal.bottomPost - 20, this.ball.y));
    const dx = goalLineX - gk.x;
    const dy = targetY - gk.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 3) {
      gk.vx += (dx / dist) * 2.5 * 0.6;
      gk.vy += (dy / dist) * 2.5 * 0.6;
    }
    gk.vx *= 0.85;
    gk.vy *= 0.85;
    gk.x += gk.vx * dt * 60;
    gk.y += gk.vy * dt * 60;
    gk.y = Math.max(FIELD.top + gk.radius, Math.min(FIELD.bottom - gk.radius, gk.y));
    gk.x = Math.max(FIELD.left + gk.radius, Math.min(FIELD.right - gk.radius, gk.x));
  }

  _updateAIPlayer(player, teammates, opponents, dt) {
    if (player.stunned) return;
    const distToBall = Math.hypot(player.x - this.ball.x, player.y - this.ball.y);
    const opponentGoal = player.team === 0 ? this.field.goalRight : this.field.goalLeft;
    const goalPos = { x: opponentGoal.lineX, y: FIELD.centerY };

    if (this.ball.possessor === player) {
      const distToGoal = Math.hypot(player.x - goalPos.x, player.y - goalPos.y);
      if (distToGoal < 250) {
        const angle = Math.atan2(goalPos.y - player.y, goalPos.x - player.x) + (Math.random() - 0.5) * 0.3;
        this.ball.possessor = null;
        this.ball.vx = Math.cos(angle) * player.getKickPower();
        this.ball.vy = Math.sin(angle) * player.getKickPower();
        this.ball.lastKicker = player;
      } else {
        player.angle = Math.atan2(goalPos.y - player.y, goalPos.x - player.x);
        player.vx += Math.cos(player.angle) * player.speed * 0.5;
        player.vy += Math.sin(player.angle) * player.speed * 0.5;
        if (Math.random() < 0.02) {
          this.ball.possessor = null;
          this.ball.vx = Math.cos(player.angle) * player.getKickPower() * 0.6;
          this.ball.vy = Math.sin(player.angle) * player.getKickPower() * 0.6;
          this.ball.lastKicker = player;
        }
      }
    } else if (!this.ball.possessor && distToBall < 150) {
      const angle = Math.atan2(this.ball.y - player.y, this.ball.x - player.x);
      player.vx += Math.cos(angle) * player.speed * 0.6;
      player.vy += Math.sin(angle) * player.speed * 0.6;
      player.angle = angle;
    } else {
      const homePos = this.field.getHomePosition(player.team, player.role, player.index);
      const bx = homePos.x * 0.7 + this.ball.x * 0.3;
      const by = homePos.y * 0.7 + this.ball.y * 0.3;
      const dx = bx - player.x;
      const dy = by - player.y;
      const d = Math.hypot(dx, dy);
      if (d > 5) {
        player.vx += (dx / d) * player.speed * 0.4;
        player.vy += (dy / d) * player.speed * 0.4;
        player.angle = Math.atan2(dy, dx);
      }
    }

    player.vx *= 0.88;
    player.vy *= 0.88;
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

  _updateBallPhysics(dt) {
    const ball = this.ball;
    if (ball.possessor) {
      const p = ball.possessor;
      const angle = p.angle || 0;
      ball.x = p.x + Math.cos(angle) * (p.radius + ball.radius + 4);
      ball.y = p.y + Math.sin(angle) * (p.radius + ball.radius + 4);
      ball.vx = p.vx * 0.5;
      ball.vy = p.vy * 0.5;
      return;
    }

    ball.x += ball.vx * dt * 60;
    ball.y += ball.vy * dt * 60;
    ball.vx *= 0.988;
    ball.vy *= 0.988;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 14) {
      ball.vx = (ball.vx / speed) * 14;
      ball.vy = (ball.vy / speed) * 14;
    }
    if (speed < 0.05) { ball.vx = 0; ball.vy = 0; }

    if (ball.y - ball.radius < FIELD.top) { ball.y = FIELD.top + ball.radius; ball.vy = -ball.vy * 0.7; }
    if (ball.y + ball.radius > FIELD.bottom) { ball.y = FIELD.bottom - ball.radius; ball.vy = -ball.vy * 0.7; }

    const gl = this.field.goalLeft;
    const gr = this.field.goalRight;
    if (ball.x - ball.radius < FIELD.left) {
      if (!(ball.y > gl.topPost && ball.y < gl.bottomPost)) {
        ball.x = FIELD.left + ball.radius;
        ball.vx = -ball.vx * 0.7;
      }
    }
    if (ball.x + ball.radius > FIELD.right) {
      if (!(ball.y > gr.topPost && ball.y < gr.bottomPost)) {
        ball.x = FIELD.right - ball.radius;
        ball.vx = -ball.vx * 0.7;
      }
    }
  }

  _checkCollisions() {
    const ball = this.ball;

    for (const player of this.allPlayers) {
      if (ball.possessor === player) continue;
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

    for (let i = 0; i < this.allPlayers.length; i++) {
      for (let j = i + 1; j < this.allPlayers.length; j++) {
        circleCollision(this.allPlayers[i], this.allPlayers[j]);
      }
    }

    if (this.input.kickJustPressed && this.controlledPlayer && ball.possessor === this.controlledPlayer) {
      const power = this.controlledPlayer.getKickPower();
      kickBall(this.controlledPlayer, ball, power / 5);
    }
  }

  _checkGoals() {
    const ball = this.ball;
    if (ball.possessor) return;
    if (this.field.isGoalLeft(ball.x, ball.y)) {
      this._scoreGoal(1);
    } else if (this.field.isGoalRight(ball.x, ball.y)) {
      this._scoreGoal(0);
    }
  }

  _scoreGoal(team) {
    this.score[team]++;
    this.state = "GOAL_SCORED";
    this.stateTimer = 2000;
    this.goalText = "GOAL!";
    this.goalTextTimer = 2;
    this.renderer.triggerGoalFlash();
    this.renderer.triggerScreenShake(8);

    const goalPos = team === 0 ? this.field.goalRight : this.field.goalLeft;
    this.renderer.addParticles(goalPos.x, FIELD.centerY, "#FFD700", 30);

    mp.sendGoal(team, this.score);
  }

  _sendState() {
    const now = performance.now();
    if (now - this._lastStateSend < this._stateSendInterval) return;
    this._lastStateSend = now;

    mp.sendGameState({
      players: this.allPlayers.map(p => ({
        x: p.x, y: p.y, vx: p.vx, vy: p.vy,
        angle: p.angle, team: p.team, index: p.index,
        charId: p.character.id,
        isControlled: p.isControlled,
        abilityActive: p.abilityActive,
        stunned: p.stunned,
        abilityCooldown: p.abilityCooldown,
        abilityCooldownMs: p.abilityCooldownMs
      })),
      ball: { x: this.ball.x, y: this.ball.y, vx: this.ball.vx, vy: this.ball.vy },
      score: this.score,
      timeRemaining: this.timeRemaining,
      goalText: this.goalText,
      activeZones: this.activeZones,
      matchOver: this.matchOver,
      state: this.state
    });
  }

  render() {
    const fakeGame = {
      field: this.field,
      ball: this.ball,
      allPlayers: this.allPlayers,
      score: this.score,
      timeRemaining: this.timeRemaining,
      state: this.state,
      goalText: this.goalText,
      activeZones: this.activeZones
    };
    this.renderer.render(fakeGame);
  }

  getWinner() {
    if (this.score[0] > this.score[1]) return 0;
    if (this.score[1] > this.score[0]) return 1;
    return -1;
  }
}

export class GuestGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.field = new Field();
    this.input = new InputManager();

    this.score = [0, 0];
    this.timeRemaining = 120;
    this.goalText = "";
    this.goalTextTimer = 0;
    this.matchOver = false;
    this.activeZones = [];
    this.state = "PLAYING";

    this._lastState = null;
    this._lastInputSend = 0;
    this._inputSendInterval = 1000 / 30;
    this._lastSwitch = false;
    this._lastAbility = false;
    this._lastKick = false;

    mp.on("state_update", (state) => {
      this._lastState = state;
      if (state) {
        this.score = state.score;
        this.timeRemaining = state.timeRemaining;
        this.matchOver = state.matchOver;
        this.activeZones = state.activeZones || [];
        this.state = state.state || "PLAYING";
        if (state.goalText && state.goalText !== this.goalText) {
          this.renderer.triggerGoalFlash();
          this.renderer.triggerScreenShake(8);
        }
        this.goalText = state.goalText || "";
      }
    });

    mp.on("goal_scored", (data) => {
      this.score = data.score;
      this.renderer.triggerGoalFlash();
      this.renderer.triggerScreenShake(8);
    });

    mp.on("match_over", (data) => {
      this.matchOver = true;
      this.score = data.score;
    });
  }

  update(dt) {
    this.input.update();
    this._sendInput();

    if (this.goalTextTimer > 0) {
      this.goalTextTimer -= dt;
      if (this.goalTextTimer <= 0) this.goalText = "";
    }
  }

  _sendInput() {
    const now = performance.now();
    if (now - this._lastInputSend < this._inputSendInterval) return;
    this._lastInputSend = now;

    mp.sendInput({
      moveX: this.input.moveX,
      moveY: this.input.moveY,
      kick: this.input.kick,
      kickPressed: this.input.kickJustPressed,
      ability: this.input.ability,
      switchPlayer: this.input.switchPlayer
    });
  }

  render() {
    if (!this._lastState) {
      this.renderer.clear();
      const ctx = this.renderer.ctx;
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 24px monospace";
      ctx.textAlign = "center";
      ctx.fillText("Waiting for game state...", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
      return;
    }

    const state = this._lastState;
    const ctx = this.renderer.ctx;

    this.renderer.clear();
    this.renderer._drawField(ctx, this.field);

    // Draw zones
    for (const zone of (state.activeZones || [])) {
      ctx.save();
      if (zone.type === "slow") {
        const grad = ctx.createRadialGradient(zone.x, zone.y, 0, zone.x, zone.y, zone.radius);
        grad.addColorStop(0, `rgba(46, 204, 250, ${zone.alpha * 0.4})`);
        grad.addColorStop(1, `rgba(46, 204, 250, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw players
    for (const p of state.players) {
      const char = CHARACTERS[p.charId];
      if (!char) continue;

      ctx.save();
      ctx.translate(p.x, p.y);

      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fillStyle = char.colors.primary;
      ctx.fill();
      ctx.strokeStyle = p.isControlled ? "#FFD700" : char.colors.secondary;
      ctx.lineWidth = p.isControlled ? 3 : 2;
      ctx.stroke();

      if (p.abilityActive) {
        ctx.beginPath();
        ctx.arc(0, 0, 21, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 215, 0, ${0.5 + Math.sin(Date.now() / 100) * 0.3})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      if (p.stunned) {
        ctx.fillStyle = "rgba(255, 0, 0, 0.5)";
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.beginPath();
      ctx.moveTo(Math.cos(p.angle) * 8, Math.sin(p.angle) * 8);
      ctx.lineTo(Math.cos(p.angle) * 22, Math.sin(p.angle) * 22);
      ctx.strokeStyle = char.colors.secondary;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(-20, -34, 40, 14);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText(char.name, 0, -24);

      ctx.restore();
    }

    // Draw ball
    if (state.ball) {
      ctx.save();
      ctx.translate(state.ball.x, state.ball.y);
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.strokeStyle = "#333";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // HUD
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(CANVAS_WIDTH / 2 - 120, 5, 240, 30);
    ctx.fillStyle = "#4FC3F7";
    ctx.font = "bold 20px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`${state.score[0]}`, CANVAS_WIDTH / 2 - 15, 28);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.fillText("vs", CANVAS_WIDTH / 2, 28);
    ctx.fillStyle = "#EF5350";
    ctx.textAlign = "left";
    ctx.fillText(`${state.score[1]}`, CANVAS_WIDTH / 2 + 15, 28);

    const mins = Math.floor(state.timeRemaining / 60);
    const secs = Math.floor(state.timeRemaining % 60);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "bold 14px monospace";
    ctx.fillText(`${mins}:${secs.toString().padStart(2, "0")}`, CANVAS_WIDTH / 2, 18);

    if (state.goalText) {
      ctx.save();
      ctx.font = "bold 48px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#FFD700";
      ctx.shadowColor = "#FF6B00";
      ctx.shadowBlur = 20;
      ctx.fillText(state.goalText, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
      ctx.restore();
    }

    this.renderer._updateShake();
    this.renderer._updateParticles();
  }

  getWinner() {
    if (this.score[0] > this.score[1]) return 0;
    if (this.score[1] > this.score[0]) return 1;
    return -1;
  }
}
