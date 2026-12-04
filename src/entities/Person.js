import { CONFIG } from '../data/config.js';
import { ELEM, STATE } from '../data/elements.js';
import { ElementRegistry } from '../sim/ElementRegistry.js';
import { PersonAI, PERSON_STATE } from '../ai/PersonAI.js';

const SHIRT_COLORS = [0xe05a47, 0x3b82f6, 0x10b981, 0xf59e0b, 0xa855f7, 0xec4899, 0x14b8a6];
const HAIR_COLORS = [0x3b2314, 0x1e1e24, 0xd4a03c, 0x9a3b26, 0x6b4423, 0xd9d9e3];
const SKIN_COLORS = [0xf5c8a8, 0xe0ac88, 0xc6865c, 0x8d5524];

/**
 * A pixel-art villager entity that lives on top of the cellular automata grid.
 * Grid coordinates: (x, y) is the bottom-center (feet) of the 3x5 cell villager.
 */
export class Person {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;

    // Vitals
    this.hp = 100;
    this.oxygen = 100;
    this.bodyTemp = CONFIG.TEMP_AMBIENT;
    this.panic = 0;
    this.brave = Math.random() < 0.35;

    // Timers & state
    this.state = PERSON_STATE.IDLE;
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.stateTimer = 0.5 + Math.random();
    this.aiCheckTimer = Math.random() * 0.25;
    this.burningTimer = 0;
    this.buriedTimer = 0;
    this.hurtFlash = 0;
    this.animTime = Math.random() * 10;

    // Death / ghost animation
    this.deathCause = null;
    this.ghostAlpha = 1;
    this.ghostY = y;
    this.removeFlag = false;

    // Procedural appearance
    this.shirtColor = SHIRT_COLORS[(Math.random() * SHIRT_COLORS.length) | 0];
    this.hairColor = HAIR_COLORS[(Math.random() * HAIR_COLORS.length) | 0];
    this.skinColor = SKIN_COLORS[(Math.random() * SKIN_COLORS.length) | 0];
  }

  die(cause) {
    if (this.state === PERSON_STATE.DEAD) return;
    this.state = PERSON_STATE.DEAD;
    this.deathCause = cause;
    this.ghostY = this.y;
    this.ghostAlpha = 1;
    this.vx = 0;
    this.vy = 0;
  }

  applyExplosion(ex, ey, radius) {
    if (this.state === PERSON_STATE.DEAD) return;
    const dx = this.x - ex;
    const dy = (this.y - 2) - ey;
    const dist = Math.hypot(dx, dy);
    if (dist > radius + 6) return;

    const factor = 1 - dist / (radius + 6);
    const nx = dist > 0.1 ? dx / dist : 0;
    const ny = dist > 0.1 ? dy / dist : -1;
    this.vx += nx * 75 * factor;
    this.vy += (ny * 75 - 25) * factor;
    this.hp -= 65 * factor;
    this.hurtFlash = 0.25;
    this.panic = 100;
    if (this.hp <= 0) {
      this.die('explosion');
    }
  }

  update(world, allPeople, dt, showGhost) {
    this.animTime += dt;

    if (this.state === PERSON_STATE.DEAD) {
      if (!showGhost) {
        this.removeFlag = true;
        return;
      }
      this.ghostY -= 14 * dt;
      this.ghostAlpha -= 0.45 * dt;
      if (this.ghostAlpha <= 0) {
        this.removeFlag = true;
      }
      return;
    }

    if (this.hurtFlash > 0) this.hurtFlash -= dt;

    // --- 1. Environment & Vitals ---
    const gx = Math.round(this.x);
    const gy = Math.round(this.y);
    const headCell = world.getCell(gx, gy - 4);
    const bodyCell = world.getCell(gx, gy - 2);
    const feetCell = world.getCell(gx, gy);

    // Check instant/fast-kill hazards (Lava, Acid)
    if (feetCell === ELEM.LAVA || bodyCell === ELEM.LAVA || headCell === ELEM.LAVA) {
      this.hp -= 180 * dt;
      this.burningTimer = 3.0;
      this.hurtFlash = 0.2;
      if (this.hp <= 0) {
        this.die('lava');
        return;
      }
    }
    if (feetCell === ELEM.ACID || bodyCell === ELEM.ACID || headCell === ELEM.ACID) {
      this.hp -= 140 * dt;
      this.hurtFlash = 0.2;
      if (this.hp <= 0) {
        this.die('acid');
        return;
      }
    }

    // Fire contact
    if (feetCell === ELEM.FIRE || bodyCell === ELEM.FIRE || headCell === ELEM.FIRE) {
      this.burningTimer = 3.5;
    }

    // Water extinguishes fire, drains oxygen when head is submerged
    const inWater = headCell === ELEM.WATER || bodyCell === ELEM.WATER;
    if (inWater && this.burningTimer > 0) {
      this.burningTimer = 0;
    }

    if (this.burningTimer > 0) {
      this.burningTimer -= dt;
      this.hp -= 14 * dt;
      this.bodyTemp = Math.min(240, this.bodyTemp + 30 * dt);
      if (Math.random() < 0.25) {
        world.setCell(gx, gy - 4, ELEM.FIRE);
      }
    }

    // Oxygen / Suffocation
    const headSubmergedWater = headCell === ELEM.WATER || headCell === ELEM.OIL;
    const buried = ElementRegistry.isSolidOrPowder(headCell) && ElementRegistry.isSolidOrPowder(bodyCell);

    if (headSubmergedWater) {
      this.oxygen -= 16 * dt; // ~6 seconds of breath
    } else if (buried) {
      this.buriedTimer += dt;
      this.oxygen -= 22 * dt;
    } else {
      this.buriedTimer = Math.max(0, this.buriedTimer - dt * 2);
      this.oxygen = Math.min(100, this.oxygen + 35 * dt);
    }

    if (this.oxygen <= 0) {
      this.hp -= 28 * dt;
    }

    // Smoke / Steam slow damage
    if (headCell === ELEM.SMOKE || headCell === ELEM.STEAM) {
      this.hp -= 6 * dt;
    }

    // Ambient temperature regulation
    const envTemp = world.getTemp(gx, gy - 2);
    this.bodyTemp += (envTemp - this.bodyTemp) * 0.6 * dt;

    // Panic decay
    this.panic = Math.max(0, this.panic - 12 * dt);

    if (this.hp <= 0) {
      this.die(this.oxygen <= 0 ? 'drown' : (this.burningTimer > 0 ? 'fire' : 'hazard'));
      return;
    }

    // --- 2. Run AI ---
    PersonAI.update(this, world, allPeople, dt);

    // --- 3. Physics & Grid Collision ---
    // Gravity
    if (inWater) {
      this.vy += 18 * dt; // Buoyancy reduces gravity
      this.vy *= 0.92;
    } else {
      this.vy += 95 * dt;
    }
    this.vy = Math.max(-75, Math.min(95, this.vy));
    this.vx = Math.max(-75, Math.min(75, this.vx));

    // Horizontal movement with step-up climbing (1-2 cells)
    const nextX = this.x + this.vx * dt;
    const nx = Math.round(nextX);
    if (nx !== gx) {
      const blockedBody = ElementRegistry.isSolidOrPowder(world.getCell(nx, gy - 2));
      const blockedFeet = ElementRegistry.isSolidOrPowder(world.getCell(nx, gy - 1));
      if (!blockedBody && !blockedFeet) {
        this.x = nextX;
      } else {
        // Try stepping up 1 or 2 cells (climb small ledges)
        const canStep1 = !ElementRegistry.isSolidOrPowder(world.getCell(nx, gy - 2)) &&
                         !ElementRegistry.isSolidOrPowder(world.getCell(nx, gy - 3));
        const canStep2 = !ElementRegistry.isSolidOrPowder(world.getCell(nx, gy - 3)) &&
                         !ElementRegistry.isSolidOrPowder(world.getCell(nx, gy - 4));
        if (canStep1) {
          this.x = nextX;
          this.y -= 1;
        } else if (canStep2) {
          this.x = nextX;
          this.y -= 2;
        } else {
          // Turn around if hitting a wall while walking/fleeing
          this.vx = 0;
          if (this.state === PERSON_STATE.WALK || this.state === PERSON_STATE.FLEE || this.state === PERSON_STATE.PANIC) {
            this.dir = -this.dir;
          }
        }
      }
    } else {
      this.x = nextX;
    }

    // Clamp to world bounds
    this.x = Math.max(2, Math.min(world.width - 3, this.x));

    // Vertical movement
    const nextY = this.y + this.vy * dt;
    const ny = Math.round(nextY);
    const curGx = Math.round(this.x);

    if (this.vy >= 0) {
      // Falling / standing
      const groundCell = world.getCell(curGx, ny);
      if (ElementRegistry.isSolidOrPowder(groundCell)) {
        this.y = ny - 0.1;
        this.vy = 0;
        this.onGround = true;
      } else {
        this.y = nextY;
        this.onGround = false;
      }
    } else {
      // Moving up (jumping / swimming)
      const ceilCell = world.getCell(curGx, ny - 4);
      if (ElementRegistry.isSolidOrPowder(ceilCell)) {
        this.vy = 0;
      } else {
        this.y = nextY;
        this.onGround = false;
      }
    }

    // Keep within vertical bounds
    if (this.y >= world.height - 1) {
      this.y = world.height - 1;
      this.vy = 0;
      this.onGround = true;
    } else if (this.y < 5) {
      this.y = 5;
      this.vy = 0;
    }
  }

  /**
   * Draw the villager onto a Phaser Graphics object (scaled by CELL_SCALE = 4).
   */
  draw(gfx, scale = CONFIG.CELL_SCALE) {
    if (this.state === PERSON_STATE.DEAD) {
      // Cute floating ghost
      const px = this.x * scale;
      const py = (this.ghostY - 3) * scale;
      gfx.fillStyle(0xeef6ff, Math.max(0, this.ghostAlpha * 0.85));
      gfx.fillCircle(px, py - 4, 6);
      gfx.fillRect(px - 6, py - 4, 12, 8);
      gfx.fillStyle(0x1e293b, Math.max(0, this.ghostAlpha));
      gfx.fillRect(px - 3, py - 5, 2, 2);
      gfx.fillRect(px + 1, py - 5, 2, 2);
      return;
    }

    const px = Math.round(this.x * scale);
    const py = Math.round(this.y * scale);
    const walkBob = (Math.abs(this.vx) > 2 && this.onGround) ? Math.sin(this.animTime * 16) * 2 : 0;
    const shiver = this.bodyTemp < 95 ? Math.sin(this.animTime * 40) * 1.5 : 0;
    const dx = px + shiver;

    // Frozen ice block overlay
    const isFrozen = this.state === PERSON_STATE.FROZEN;
    const hurtTint = this.hurtFlash > 0 ? 0xff4444 : null;

    // Legs
    gfx.fillStyle(0x283244, 1);
    const legOff = Math.abs(this.vx) > 2 ? Math.sin(this.animTime * 16) * 2 : 0;
    gfx.fillRect(dx - 3, py - 5 + (legOff > 0 ? -1 : 0), 2, 5);
    gfx.fillRect(dx + 1, py - 5 + (legOff < 0 ? -1 : 0), 2, 5);

    // Torso (shirt)
    gfx.fillStyle(hurtTint ?? (isFrozen ? 0x8be9fd : this.shirtColor), 1);
    gfx.fillRect(dx - 4, py - 12 + walkBob, 8, 7);

    // Head
    gfx.fillStyle(hurtTint ?? (isFrozen ? 0xb8f2ff : this.skinColor), 1);
    gfx.fillRect(dx - 3, py - 18 + walkBob, 6, 6);

    // Hair
    gfx.fillStyle(this.hairColor, 1);
    gfx.fillRect(dx - 3, py - 19 + walkBob, 6, 2);

    // Eyes (facing direction)
    gfx.fillStyle(0x111827, 1);
    const eyeX = this.dir >= 0 ? dx + 1 : dx - 2;
    gfx.fillRect(eyeX, py - 16 + walkBob, 1, 2);

    if (isFrozen) {
      gfx.lineStyle(1, 0xa5f3fc, 0.85);
      gfx.strokeRect(dx - 6, py - 20, 12, 20);
    }

    // Status icon above head when in trouble
    const iconY = py - 26 + walkBob;
    if (this.burningTimer > 0) {
      // Flame icon
      gfx.fillStyle(0xff6b1a, 1);
      gfx.fillTriangle(dx - 3, iconY + 3, dx + 3, iconY + 3, dx, iconY - 4);
      gfx.fillStyle(0xffd166, 1);
      gfx.fillTriangle(dx - 1, iconY + 3, dx + 1, iconY + 3, dx, iconY - 1);
    } else if (this.oxygen < 65) {
      // Bubble icon
      gfx.lineStyle(1.5, 0x60a5fa, 1);
      gfx.strokeCircle(dx, iconY, 3.5);
      gfx.fillStyle(0xbfdbfe, 0.8);
      gfx.fillCircle(dx - 1, iconY - 1, 1);
    } else if (this.bodyTemp < 90) {
      // Snowflake icon
      gfx.lineStyle(1.5, 0x93c5fd, 1);
      gfx.lineBetween(dx - 3, iconY, dx + 3, iconY);
      gfx.lineBetween(dx, iconY - 3, dx, iconY + 3);
    } else if (this.panic > 50) {
      // Exclamation mark
      gfx.fillStyle(0xfacc15, 1);
      gfx.fillRect(dx - 1, iconY - 4, 2, 5);
      gfx.fillRect(dx - 1, iconY + 2, 2, 2);
    }
  }
}
