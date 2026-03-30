import { FIELD, CANVAS_WIDTH, CANVAS_HEIGHT } from "./constants.js";

export class Field {
  constructor() {
    this.goalLeft = {
      x: FIELD.left - FIELD.goalWidth,
      y: FIELD.centerY - FIELD.goalHeight / 2,
      width: FIELD.goalWidth,
      height: FIELD.goalHeight,
      topPost: FIELD.centerY - FIELD.goalHeight / 2,
      bottomPost: FIELD.centerY + FIELD.goalHeight / 2,
      lineX: FIELD.left
    };
    this.goalRight = {
      x: FIELD.right,
      y: FIELD.centerY - FIELD.goalHeight / 2,
      width: FIELD.goalWidth,
      height: FIELD.goalHeight,
      topPost: FIELD.centerY - FIELD.goalHeight / 2,
      bottomPost: FIELD.centerY + FIELD.goalHeight / 2,
      lineX: FIELD.right
    };
  }

  isInGoalZone(x, y) {
    return (x < FIELD.left && y > this.goalLeft.topPost && y < this.goalLeft.bottomPost) ||
           (x > FIELD.right && y > this.goalRight.topPost && y < this.goalRight.bottomPost);
  }

  isGoalLeft(x, y) {
    return x < FIELD.left - FIELD.goalWidth && y > this.goalLeft.topPost && y < this.goalLeft.bottomPost;
  }

  isGoalRight(x, y) {
    return x > FIELD.right + FIELD.goalWidth && y > this.goalRight.topPost && y < this.goalRight.bottomPost;
  }

  getBoundary(x, y, radius) {
    if (x - radius < FIELD.left) return "left";
    if (x + radius > FIELD.right) return "right";
    if (y - radius < FIELD.top) return "top";
    if (y + radius > FIELD.bottom) return "bottom";
    return null;
  }

  clampToField(x, y, radius) {
    return {
      x: Math.max(FIELD.left + radius, Math.min(FIELD.right - radius, x)),
      y: Math.max(FIELD.top + radius, Math.min(FIELD.bottom - radius, y))
    };
  }

  getKickoffPosition(team, index, total) {
    const baseX = team === 0 ? FIELD.centerX - 60 : FIELD.centerX + 60;
    const spacing = 50;
    const startY = FIELD.centerY - ((total - 1) * spacing) / 2;
    return { x: baseX, y: startY + index * spacing };
  }

  getHomePosition(team, role, index) {
    const thirdWidth = FIELD.width / 3;
    const halfHeight = FIELD.height / 2;

    let baseX, baseY;
    if (team === 0) {
      if (role === "Forward") {
        baseX = FIELD.left + thirdWidth * 2.2;
        baseY = FIELD.centerY + (index % 2 === 0 ? -40 : 40);
      } else if (role === "Midfielder") {
        baseX = FIELD.left + thirdWidth * 1.3;
        baseY = FIELD.centerY + (index % 2 === 0 ? -60 : 60);
      } else {
        baseX = FIELD.left + thirdWidth * 0.4;
        baseY = FIELD.centerY + (index % 2 === 0 ? -50 : 50);
      }
    } else {
      if (role === "Forward") {
        baseX = FIELD.left + thirdWidth * 0.8;
        baseY = FIELD.centerY + (index % 2 === 0 ? -40 : 40);
      } else if (role === "Midfielder") {
        baseX = FIELD.left + thirdWidth * 1.7;
        baseY = FIELD.centerY + (index % 2 === 0 ? -60 : 60);
      } else {
        baseX = FIELD.left + thirdWidth * 2.6;
        baseY = FIELD.centerY + (index % 2 === 0 ? -50 : 50);
      }
    }
    return { x: baseX, y: baseY };
  }
}
