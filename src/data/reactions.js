import { ELEM } from './elements.js';

/**
 * Data-driven pairwise reaction table.
 * Each rule defines what happens when cell `a` touches neighbor `b`.
 * - `aTo`: new element for `a` (or null to leave unchanged)
 * - `bTo`: new element for `b` (or null to leave unchanged)
 * - `prob`: probability [0..1] per contact tick
 * - `sound`: optional audio event name ('sizzle', 'splash', 'explode')
 * - `explode`: optional blast radius if triggered
 * - `symmetric`: if true, also registers (b, a) -> (bTo, aTo)
 */
export const REACTIONS = [
  // Water + Fire -> Steam + Empty
  {
    a: ELEM.WATER,
    b: ELEM.FIRE,
    aTo: ELEM.STEAM,
    bTo: ELEM.EMPTY,
    prob: 0.75,
    sound: 'sizzle',
    symmetric: true
  },
  // Water + Lava -> Stone + Steam
  {
    a: ELEM.WATER,
    b: ELEM.LAVA,
    aTo: ELEM.STEAM,
    bTo: ELEM.STONE,
    prob: 0.6,
    sound: 'sizzle',
    symmetric: true
  },
  // Fire / Lava igniting Gunpowder -> Explosion!
  {
    a: ELEM.FIRE,
    b: ELEM.GUNPOWDER,
    aTo: ELEM.FIRE,
    bTo: ELEM.FIRE,
    prob: 0.95,
    explode: 10,
    sound: 'explode',
    symmetric: true
  },
  {
    a: ELEM.LAVA,
    b: ELEM.GUNPOWDER,
    aTo: ELEM.LAVA,
    bTo: ELEM.FIRE,
    prob: 0.95,
    explode: 10,
    sound: 'explode',
    symmetric: true
  },
  // Fire / Lava igniting Oil
  {
    a: ELEM.FIRE,
    b: ELEM.OIL,
    aTo: ELEM.FIRE,
    bTo: ELEM.FIRE,
    prob: 0.55,
    sound: 'sizzle',
    symmetric: true
  },
  {
    a: ELEM.LAVA,
    b: ELEM.OIL,
    aTo: ELEM.LAVA,
    bTo: ELEM.FIRE,
    prob: 0.75,
    sound: 'sizzle',
    symmetric: true
  },
  // Fire / Lava igniting Wood & Plant
  {
    a: ELEM.FIRE,
    b: ELEM.WOOD,
    aTo: ELEM.FIRE,
    bTo: ELEM.FIRE,
    prob: 0.08,
    symmetric: true
  },
  {
    a: ELEM.LAVA,
    b: ELEM.WOOD,
    aTo: ELEM.LAVA,
    bTo: ELEM.FIRE,
    prob: 0.25,
    symmetric: true
  },
  {
    a: ELEM.FIRE,
    b: ELEM.PLANT,
    aTo: ELEM.FIRE,
    bTo: ELEM.FIRE,
    prob: 0.22,
    symmetric: true
  },
  {
    a: ELEM.LAVA,
    b: ELEM.PLANT,
    aTo: ELEM.LAVA,
    bTo: ELEM.FIRE,
    prob: 0.45,
    symmetric: true
  },
  // Ice + Fire / Lava -> Water
  {
    a: ELEM.ICE,
    b: ELEM.FIRE,
    aTo: ELEM.WATER,
    bTo: ELEM.STEAM,
    prob: 0.4,
    sound: 'sizzle',
    symmetric: true
  },
  {
    a: ELEM.ICE,
    b: ELEM.LAVA,
    aTo: ELEM.STEAM,
    bTo: ELEM.STONE,
    prob: 0.5,
    sound: 'sizzle',
    symmetric: true
  },
  // Acid dissolving Dirt, Wood, Metal, Stone, Plant
  {
    a: ELEM.ACID,
    b: ELEM.DIRT,
    aTo: ELEM.EMPTY,
    bTo: ELEM.SMOKE,
    prob: 0.14,
    sound: 'sizzle',
    symmetric: true
  },
  {
    a: ELEM.ACID,
    b: ELEM.PLANT,
    aTo: ELEM.EMPTY,
    bTo: ELEM.SMOKE,
    prob: 0.2,
    sound: 'sizzle',
    symmetric: true
  },
  {
    a: ELEM.ACID,
    b: ELEM.WOOD,
    aTo: ELEM.EMPTY,
    bTo: ELEM.SMOKE,
    prob: 0.1,
    sound: 'sizzle',
    symmetric: true
  },
  {
    a: ELEM.ACID,
    b: ELEM.STONE,
    aTo: ELEM.EMPTY,
    bTo: ELEM.SMOKE,
    prob: 0.04,
    sound: 'sizzle',
    symmetric: true
  },
  {
    a: ELEM.ACID,
    b: ELEM.METAL,
    aTo: ELEM.EMPTY,
    bTo: ELEM.SMOKE,
    prob: 0.03,
    sound: 'sizzle',
    symmetric: true
  },
  // Plant growing near Water
  {
    a: ELEM.PLANT,
    b: ELEM.WATER,
    aTo: ELEM.PLANT,
    bTo: ELEM.PLANT,
    prob: 0.015,
    symmetric: false
  },
  // Lava turning Sand into Glass
  {
    a: ELEM.LAVA,
    b: ELEM.SAND,
    aTo: ELEM.LAVA,
    bTo: ELEM.GLASS,
    prob: 0.08,
    symmetric: true
  }
];
