import { ELEM, STATE } from '../data/elements.js';
import { ElementRegistry } from '../sim/ElementRegistry.js';

/**
 * Local sampling-based threat and safety evaluator for villagers.
 * Avoids expensive full-grid pathfinding while giving believable fleeing & rescue behavior.
 */
export const SafetyMap = {
  /**
   * Evaluate how dangerous a grid position (gx, gy) is.
   * Returns a score: negative = dangerous, positive = safe, >100 = water (good if burning).
   */
  scoreSpot(world, gx, gy, isBurning) {
    if (!world.inBounds(gx, gy)) return -50;

    let score = 0;
    const centerCell = world.getCell(gx, gy);

    // Standing inside solid is bad
    if (ElementRegistry.isSolidOrPowder(centerCell)) {
      return -80;
    }

    // Check immediate cell and surroundings in a small 5x5 neighborhood
    for (let dy = -4; dy <= 4; dy += 2) {
      for (let dx = -4; dx <= 4; dx += 2) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (!world.inBounds(nx, ny)) continue;
        const c = world.getCell(nx, ny);
        if (c === ELEM.FIRE || c === ELEM.LAVA || c === ELEM.ACID) {
          score -= isBurning && c === ELEM.FIRE ? 5 : 40;
        } else if (c === ELEM.WATER) {
          score += isBurning ? 65 : -4; // Burning villagers seek water!
        } else if (c === ELEM.SMOKE || c === ELEM.STEAM) {
          score -= 6;
        } else if (c === ELEM.ICE) {
          score -= 8;
        }
      }
    }

    // Bonus for having solid ground below
    if (gy + 2 < world.height) {
      const below = world.getCell(gx, gy + 2);
      if (ElementRegistry.isSolidOrPowder(below)) {
        score += 15;
      }
    }

    // Temperature penalty
    const t = world.getTemp(gx, gy);
    if (t > 190 && !isBurning) score -= 25;
    if (t < 80) score -= 20;

    return score;
  },

  /**
   * Sample left/right/up/down candidates and return the best horizontal direction (-1, 0, or 1)
   * and whether jumping/swimming up is desirable.
   */
  findSafestDirection(world, gx, gy, isBurning) {
    let bestDir = 0;
    let bestScore = this.scoreSpot(world, gx, gy, isBurning);

    const offsets = [-16, -10, -5, 5, 10, 16];
    for (let i = 0; i < offsets.length; i++) {
      const dx = offsets[i];
      const tx = gx + dx;
      if (tx < 2 || tx >= world.width - 2) continue;

      // Sample at current height and slightly above
      const s0 = this.scoreSpot(world, tx, gy, isBurning);
      const sUp = this.scoreSpot(world, tx, Math.max(2, gy - 6), isBurning);
      const s = Math.max(s0, sUp);
      if (s > bestScore) {
        bestScore = s;
        bestDir = dx < 0 ? -1 : 1;
      }
    }

    return { dir: bestDir, bestScore };
  },

  /**
   * Detect if there is an immediate threat near (gx, gy).
   */
  detectThreat(world, gx, gy, radius = 14) {
    let threatDir = 0;
    let maxDanger = 0;

    for (let dy = -radius; dy <= radius; dy += 4) {
      for (let dx = -radius; dx <= radius; dx += 4) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (!world.inBounds(nx, ny)) continue;
        const c = world.getCell(nx, ny);
        let danger = 0;
        if (c === ELEM.LAVA || c === ELEM.ACID) danger = 3;
        else if (c === ELEM.FIRE) danger = 2;
        else if (c === ELEM.GUNPOWDER && world.getTemp(nx, ny) > 160) danger = 3;

        if (danger > maxDanger) {
          maxDanger = danger;
          threatDir = dx >= 0 ? 1 : -1;
        }
      }
    }

    return { hasThreat: maxDanger > 0, threatDir, dangerLevel: maxDanger };
  }
};
