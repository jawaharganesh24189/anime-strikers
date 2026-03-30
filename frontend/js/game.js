import { GAME, FIELD, PLAYER } from "./constants.js";
import { CHARACTERS } from "./characters.js";
import { Field } from "./field.js";
import { Ball } from "./ball.js";
import { GamePlayer } from "./player.js";
import { AIController } from "./ai.js";
import { Renderer } from "./renderer.js";
import { InputManager } from "./input.js";
import { circleCollision, playerBallInteraction, kickBall, distanceBetween } from "./physics.js";

export class Game {
  constructor(canvas, team0Chars, team1Chars) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.input = new InputManager();
    this.field = new Field();
    this.ball = new Ball();
    this.ai = new AIController(this.field);

    this.score = [0, 0];
    this.timeRemaining = GAME.matchDuration;
    this.state = "KICKOFF";
    this.stateTimer = GAME.kickoffDelay;
    this.goalText = "";
    this.goalTextTimer = 0;
    this.matchOver = false;

    this.activeZones = [];

    this.team0 = team0Chars.map((char, i) => new GamePlayer(char, 0, i, i === 0));
    this.team1 = team1Chars.map((char, i) => new GamePlayer(char, 1, i, false));

    this.allPlayers = [...this.team0, ...this.team1];
    this.controlledPlayer = this.team0[0];

    this.stats = {
      shots: [0, 0],
      passes: [0, 0],
      possession: [0, 0]
    };

    this._setupKickoff();
  }

  _setupKickoff() {
    this.ball.reset();

    this.team0.forEach((p, i) => {
      const pos = this.field.getKickoffPosition(0, i, this.team0.length);
      p.setPosition(pos.x, pos.y);
      p.angle = 0;
    });

    this.team1.forEach((p, i) => {
      const pos = this.field.getKickoffPosition(1, i, this.team1.length);
      p.setPosition(pos.x, pos.y);
      p.angle = Math.PI;
    });

    this.controlledPlayer = this.team0[0];
    this.team0.forEach(p => p.isControlled = false);
    this.controlledPlayer.isControlled = true;
    this.controlledPlayer.isAI = false;
    this.team0.forEach(p => { if (!p.isControlled) p.isAI = true; });

    this.state = "KICKOFF";
    this.stateTimer = GAME.kickoffDelay;
  }

  update(dt) {
    this.input.update();

    if (this.matchOver) return;

    if (this.state === "KICKOFF") {
      this.stateTimer -= dt * 1000;
      if (this.stateTimer <= 0) {
        this.state = "PLAYING";
      }
      return;
    }

    if (this.state === "GOAL_SCORED") {
      this.stateTimer -= dt * 1000;
      if (this.stateTimer <= 0) {
        if (this.score[0] >= GAME.goalsToWin || this.score[1] >= GAME.goalsToWin) {
          this.state = "MATCH_OVER";
          this.matchOver = true;
        } else {
          this._setupKickoff();
        }
      }
      return;
    }

    this.timeRemaining -= dt;
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.state = "MATCH_OVER";
      this.matchOver = true;
      return;
    }

    this._handlePlayerSwitch();
    this._updatePlayers(dt);
    this._updateAI(dt);
    this._updateBall(dt);
    this._checkCollisions();
    this._checkGoals();
    this._updateSpecialAbilities(dt);
    this._updateZones(dt);
    this._updateGoalText(dt);

    this.renderer.render(this);
  }

  _handlePlayerSwitch() {
    if (this.input.switchPlayer) {
      const currentIdx = this.team0.indexOf(this.controlledPlayer);
      const nextIdx = (currentIdx + 1) % this.team0.length;

      this.controlledPlayer.isControlled = false;
      this.controlledPlayer.isAI = true;

      this.controlledPlayer = this.team0[nextIdx];
      this.controlledPlayer.isControlled = true;
      this.controlledPlayer.isAI = false;
    }
  }

  _updatePlayers(dt) {
    for (const player of this.allPlayers) {
      if (player.isControlled) {
        player.update(dt, this.input);
      } else if (!player.isAI) {
        player.update(dt, null);
      }
    }
  }

  _updateAI(dt) {
    for (const player of this.team1) {
      if (player.role === "Defender" && (player.index === 0 || this._isGoalkeeper(player))) {
        this.ai.updateGoalkeeper(player, this.ball, dt);
      } else {
        this.ai.updatePlayer(player, this.ball, this.team1, this.team0, dt);
      }
    }

    for (const player of this.team0) {
      if (player.isAI) {
        if (player.role === "Defender" && player.index === 0) {
          this.ai.updateGoalkeeper(player, this.ball, dt);
        } else {
          this.ai.updatePlayer(player, this.ball, this.team0, this.team1, dt);
        }
      }
    }
  }

  _isGoalkeeper(player) {
    return player.role === "Defender" && player.index === 0;
  }

  _updateBall(dt) {
    this.ball.update(dt, this.field);
  }

  _checkCollisions() {
    for (const player of this.allPlayers) {
      playerBallInteraction(player, this.ball);
    }

    for (let i = 0; i < this.allPlayers.length; i++) {
      for (let j = i + 1; j < this.allPlayers.length; j++) {
        circleCollision(this.allPlayers[i], this.allPlayers[j]);
      }
    }

    if (this.input.kickJustPressed && this.controlledPlayer && this.ball.possessor === this.controlledPlayer) {
      const power = this.controlledPlayer.getKickPower();
      kickBall(this.controlledPlayer, this.ball, power / PLAYER.kickPowerMultiplier);
      this.stats.shots[0]++;
      this.renderer.triggerScreenShake(3);
    }

    if (this.controlledPlayer && this.ball.possessor === this.controlledPlayer && !this.input.kick) {
      this.controlledPlayer.kickCharge = 0;
      this.controlledPlayer.isChargingKick = false;
    }
  }

  _checkGoals() {
    if (this.ball.possessor) return;

    if (this.field.isGoalLeft(this.ball.x, this.ball.y)) {
      this._scoreGoal(1);
    } else if (this.field.isGoalRight(this.ball.x, this.ball.y)) {
      this._scoreGoal(0);
    }
  }

  _scoreGoal(team) {
    this.score[team]++;
    this.state = "GOAL_SCORED";
    this.stateTimer = GAME.goalCelebrationDuration;
    this.goalText = "GOAL!";
    this.goalTextTimer = 2;

    this.renderer.triggerGoalFlash();
    this.renderer.triggerScreenShake(8);

    const goalPos = team === 0 ? this.field.goalRight : this.field.goalLeft;
    this.renderer.addParticles(goalPos.x, FIELD.centerY, "#FFD700", 30);
    this.renderer.addParticles(goalPos.x, FIELD.centerY, team === 0 ? "#4FC3F7" : "#EF5350", 20);
  }

  _updateSpecialAbilities(dt) {
    if (this.input.ability && this.controlledPlayer) {
      this._activateAbility(this.controlledPlayer);
    }
  }

  _activateAbility(player) {
    if (!player.activateAbility()) return;

    const charId = player.character.id;
    switch (charId) {
      case 0:
        this.ball.maxBounces = 1;
        break;
      case 1:
        this.renderer.addParticles(player.x, player.y, "#FF8C00", 15);
        break;
      case 2:
        if (this.ball.possessor === player) {
          this.ball.vx *= 1.5;
          this.ball.vy *= 1.5;
        }
        break;
      case 3:
        break;
      case 4:
        for (const opp of (player.team === 0 ? this.team1 : this.team0)) {
          if (distanceBetween(player, opp) < 100 && this.ball.possessor === opp) {
            this.ball.possessor = player;
            this.renderer.addParticles(this.ball.x, this.ball.y, "#5B6DCD", 10);
          }
        }
        break;
      case 5:
        this.activeZones.push({
          type: "slow", x: player.x, y: player.y,
          radius: 120, duration: 5000, timer: 5000, alpha: 1,
          team: player.team
        });
        for (const opp of (player.team === 0 ? this.team1 : this.team0)) {
          if (distanceBetween(player, opp) < 120) {
            opp.applySlow(0.6, 5000);
          }
        }
        break;
      case 6:
        for (const opp of (player.team === 0 ? this.team1 : this.team0)) {
          if (distanceBetween(player, opp) < 50) {
            opp.stun(1500);
            this.renderer.addParticles(opp.x, opp.y, "#FDD835", 10);
          }
        }
        break;
      case 7:
        if (this.ball.possessor && this.ball.possessor.team !== player.team) {
          this.ball.possessor = player;
          this.renderer.addParticles(this.ball.x, this.ball.y, "#1B5E20", 10);
        }
        break;
      case 8:
        for (const opp of (player.team === 0 ? this.team1 : this.team0)) {
          if (distanceBetween(player, opp) < 80) {
            opp.stun(1000);
          }
        }
        if (this.ball.possessor && this.ball.possessor.team !== player.team) {
          const clearAngle = player.team === 0 ? 0 : Math.PI;
          this.ball.kick(clearAngle, 10, player);
        }
        this.renderer.triggerScreenShake(6);
        this.renderer.addParticles(player.x, player.y, "#F5D020", 20);
        break;
      case 9:
        this.activeZones.push({
          type: "wall", x: player.x, y: player.y,
          radius: 60, duration: 3000, timer: 3000, alpha: 1,
          team: player.team
        });
        break;
      case 10:
        this.activeZones.push({
          type: "shadow", x: player.x, y: player.y,
          radius: 100, duration: 3000, timer: 3000, alpha: 1,
          team: player.team
        });
        for (const opp of (player.team === 0 ? this.team1 : this.team0)) {
          if (this.ball.possessor === opp && distanceBetween(player, opp) < 100) {
            opp.applySlow(0.5, 3000);
          }
        }
        break;
      case 11:
        if (this.ball.possessor === player) {
          const forwards = this.team0.filter(p => p.role === "Forward");
          const target = forwards.length > 0 ? forwards[0] : this.team0[1];
          const angle = Math.atan2(target.y - player.y, target.x - player.x);
          this.ball.kick(angle, 15, player);
          this.renderer.triggerScreenShake(10);
          this.renderer.addParticles(this.ball.x, this.ball.y, "#FFEB3B", 25);
        }
        break;
    }
  }

  _updateZones(dt) {
    for (let i = this.activeZones.length - 1; i >= 0; i--) {
      const zone = this.activeZones[i];
      zone.timer -= dt * 1000;
      zone.alpha = Math.max(0, zone.timer / zone.duration);
      if (zone.timer <= 0) {
        this.activeZones.splice(i, 1);
      }
    }
  }

  _updateGoalText(dt) {
    if (this.goalTextTimer > 0) {
      this.goalTextTimer -= dt;
      if (this.goalTextTimer <= 0) {
        this.goalText = "";
      }
    }
  }

  getWinner() {
    if (this.score[0] > this.score[1]) return 0;
    if (this.score[1] > this.score[0]) return 1;
    return -1;
  }
}
