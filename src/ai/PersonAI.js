import { ELEM, STATE } from '../data/elements.js';
import { ElementRegistry } from '../sim/ElementRegistry.js';
import { SafetyMap } from './SafetyMap.js';

export const PERSON_STATE = {
  IDLE: 'Idle',
  WALK: 'Walk',
  FALL: 'Fall',
  SWIM: 'Swim',
  CLIMB: 'Climb',
  FLEE: 'Flee',
  PANIC: 'Panic',
  RESCUE: 'Rescue',
  BURNING: 'Burning',
  FROZEN: 'Frozen',
  HURT: 'Hurt',
  DEAD: 'Dead'
};

/**
 * Finite-state machine driving villager behavior.
 */
export const PersonAI = {
  update(person, world, allPeople, dt) {
    if (person.state === PERSON_STATE.DEAD) return;

    const gx = Math.round(person.x);
    const gy = Math.round(person.y);

    // 1. Check frozen state
    if (person.bodyTemp <= 60) {
      person.state = PERSON_STATE.FROZEN;
      person.vx = 0;
      person.hp -= 5 * dt;
      if (person.hp <= 0) {
        person.die('frozen');
      }
      return;
    } else if (person.state === PERSON_STATE.FROZEN && person.bodyTemp > 85) {
      person.state = PERSON_STATE.IDLE;
    }

    // 2. Check burning state
    if (person.burningTimer > 0) {
      person.state = PERSON_STATE.BURNING;
      person.panic = Math.min(100, person.panic + 60 * dt);
      person.stateTimer -= dt;
      if (person.stateTimer <= 0) {
        const { dir } = SafetyMap.findSafestDirection(world, gx, gy, true);
        person.dir = dir !== 0 ? dir : (Math.random() < 0.5 ? -1 : 1);
        person.stateTimer = 0.35;
      }
      person.vx = person.dir * 28;
      if (person.onGround && Math.random() < 0.08) {
        person.vy = -28; // Jump frantically while burning
      }
      return;
    }

    // 3. Check if submerged / swimming
    const headCell = world.getCell(gx, gy - 4);
    const bodyCell = world.getCell(gx, gy - 2);
    const feetCell = world.getCell(gx, gy);
    const inWater = headCell === ELEM.WATER || bodyCell === ELEM.WATER || feetCell === ELEM.WATER;

    if (inWater) {
      person.state = PERSON_STATE.SWIM;
      // Try to swim up toward air and toward shore
      if (headCell === ELEM.WATER) {
        person.vy = -18;
      } else {
        person.vy = -6;
      }
      person.stateTimer -= dt;
      if (person.stateTimer <= 0) {
        const { dir } = SafetyMap.findSafestDirection(world, gx, gy, false);
        if (dir !== 0) person.dir = dir;
        else if (Math.random() < 0.3) person.dir = -person.dir;
        person.stateTimer = 0.5;
      }
      person.vx = person.dir * 16;
      return;
    }

    // 4. Check if buried in loose sand/dirt
    if (ElementRegistry.state[headCell] === STATE.POWDER && ElementRegistry.state[bodyCell] === STATE.POWDER) {
      person.state = PERSON_STATE.CLIMB;
      person.panic = Math.min(100, person.panic + 30 * dt);
      // Dig upward/outward through loose powder
      if (Math.random() < 0.35) {
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -5; dy <= -2; dy++) {
            const c = world.getCell(gx + dx, gy + dy);
            if (ElementRegistry.state[c] === STATE.POWDER) {
              world.setCell(gx + dx, gy + dy, ELEM.EMPTY);
            }
          }
        }
        person.vy = -14;
      }
      return;
    }

    // 5. Falling
    if (!person.onGround) {
      person.state = PERSON_STATE.FALL;
      return;
    }

    // 6. Threat awareness -> Flee or Panic
    person.aiCheckTimer -= dt;
    if (person.aiCheckTimer <= 0) {
      person.aiCheckTimer = 0.25 + Math.random() * 0.15;
      const threat = SafetyMap.detectThreat(world, gx, gy, 15);
      if (threat.hasThreat) {
        person.panic = Math.min(100, person.panic + 45);
        const { dir } = SafetyMap.findSafestDirection(world, gx, gy, false);
        person.dir = dir !== 0 ? dir : -threat.threatDir;
        person.state = person.panic > 75 ? PERSON_STATE.PANIC : PERSON_STATE.FLEE;
        person.stateTimer = 0.8;
      } else if (person.brave && person.hp > 50) {
        // Check for a nearby drowning villager to rescue
        let target = null;
        let bestDist = 45;
        for (let i = 0; i < allPeople.length; i++) {
          const other = allPeople[i];
          if (other === person || other.state === PERSON_STATE.DEAD) continue;
          if (other.oxygen < 65 && other.state === PERSON_STATE.SWIM) {
            const d = Math.hypot(other.x - person.x, other.y - person.y);
            if (d < bestDist) {
              bestDist = d;
              target = other;
            }
          }
        }
        if (target) {
          person.state = PERSON_STATE.RESCUE;
          person.dir = target.x >= person.x ? 1 : -1;
          person.stateTimer = 1.0;
          // If close enough, give them an upward boost & oxygen
          if (bestDist < 8) {
            target.vy = -26;
            target.oxygen = Math.min(100, target.oxygen + 25 * dt * 4);
          }
        }
      }
    }

    // 7. Execute current ground state
    if (person.state === PERSON_STATE.FLEE || person.state === PERSON_STATE.PANIC) {
      person.stateTimer -= dt;
      const speed = person.state === PERSON_STATE.PANIC ? 26 : 21;
      person.vx = person.dir * speed;
      if (person.stateTimer <= 0) {
        person.state = PERSON_STATE.IDLE;
      }
      return;
    }

    if (person.state === PERSON_STATE.RESCUE) {
      person.stateTimer -= dt;
      person.vx = person.dir * 20;
      if (person.stateTimer <= 0) {
        person.state = PERSON_STATE.IDLE;
      }
      return;
    }

    // Default Idle / Walk cycle
    person.stateTimer -= dt;
    if (person.stateTimer <= 0) {
      if (person.state === PERSON_STATE.IDLE) {
        person.state = PERSON_STATE.WALK;
        person.dir = Math.random() < 0.5 ? -1 : 1;
        person.stateTimer = 1.0 + Math.random() * 2.0;
      } else {
        person.state = PERSON_STATE.IDLE;
        person.stateTimer = 0.6 + Math.random() * 1.5;
      }
    }

    if (person.state === PERSON_STATE.WALK) {
      const slowFactor = person.bodyTemp < 95 ? 0.5 : 1.0;
      person.vx = person.dir * 12 * slowFactor;
    } else {
      person.vx = 0;
    }
  }
};
