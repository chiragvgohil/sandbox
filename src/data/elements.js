import { CONFIG } from './config.js';

export const STATE = {
  EMPTY: 0,
  SOLID: 1,
  POWDER: 2,
  LIQUID: 3,
  GAS: 4,
  TOOL: 5
};

export const CATEGORY = {
  POWDERS: 'Powders',
  LIQUIDS: 'Liquids',
  GASES: 'Gases',
  SOLIDS: 'Solids',
  TOOLS: 'Tools',
  PEOPLE: 'People'
};

export const ELEM = {
  EMPTY: 0,
  SAND: 1,
  DIRT: 2,
  GUNPOWDER: 3,
  ASH: 4,
  WATER: 5,
  OIL: 6,
  LAVA: 7,
  ACID: 8,
  STEAM: 9,
  SMOKE: 10,
  FIRE: 11,
  STONE: 12,
  WOOD: 13,
  METAL: 14,
  ICE: 15,
  GLASS: 16,
  PLANT: 17,
  WALL: 18,

  // Virtual tool IDs (not stored in grid)
  TOOL_ERASER: 100,
  TOOL_HEAT: 101,
  TOOL_COOL: 102,
  TOOL_PERSON: 103
};

/**
 * Data-driven element definitions.
 * Adding a new element only requires adding an entry here and in ELEM above
 * (plus any reactions in reactions.js).
 */
export const ELEMENTS = [
  {
    id: ELEM.EMPTY,
    name: 'Empty',
    category: null,
    state: STATE.EMPTY,
    color: [13, 17, 23],
    variance: 0,
    density: 0,
    flammability: 0,
    defaultTemp: CONFIG.TEMP_AMBIENT
  },
  // --- POWDERS ---
  {
    id: ELEM.SAND,
    name: 'Sand',
    category: CATEGORY.POWDERS,
    state: STATE.POWDER,
    color: [228, 194, 114],
    variance: 18,
    density: 60,
    flammability: 0,
    defaultTemp: CONFIG.TEMP_AMBIENT,
    meltTemp: CONFIG.TEMP_EXTREME,
    meltTo: ELEM.GLASS
  },
  {
    id: ELEM.DIRT,
    name: 'Dirt',
    category: CATEGORY.POWDERS,
    state: STATE.POWDER,
    color: [122, 84, 52],
    variance: 14,
    density: 58,
    flammability: 0,
    defaultTemp: CONFIG.TEMP_AMBIENT,
    dissolvable: true
  },
  {
    id: ELEM.GUNPOWDER,
    name: 'Gunpowder',
    category: CATEGORY.POWDERS,
    state: STATE.POWDER,
    color: [68, 68, 76],
    variance: 12,
    density: 55,
    flammability: 0.9,
    explosive: true,
    defaultTemp: CONFIG.TEMP_AMBIENT
  },
  {
    id: ELEM.ASH,
    name: 'Ash',
    category: CATEGORY.POWDERS,
    state: STATE.POWDER,
    color: [145, 145, 150],
    variance: 16,
    density: 38,
    flammability: 0,
    defaultTemp: CONFIG.TEMP_AMBIENT
  },
  // --- LIQUIDS ---
  {
    id: ELEM.WATER,
    name: 'Water',
    category: CATEGORY.LIQUIDS,
    state: STATE.LIQUID,
    color: [44, 132, 224],
    variance: 12,
    density: 30,
    flammability: 0,
    dispersion: 5,
    defaultTemp: CONFIG.TEMP_AMBIENT,
    freezeTemp: CONFIG.TEMP_FREEZE,
    freezeTo: ELEM.ICE,
    boilTemp: CONFIG.TEMP_HOT,
    boilTo: ELEM.STEAM
  },
  {
    id: ELEM.OIL,
    name: 'Oil',
    category: CATEGORY.LIQUIDS,
    state: STATE.LIQUID,
    color: [66, 48, 32],
    variance: 10,
    density: 20, // Floats on water
    flammability: 0.75,
    dispersion: 5,
    defaultTemp: CONFIG.TEMP_AMBIENT,
    burnTo: ELEM.FIRE
  },
  {
    id: ELEM.LAVA,
    name: 'Lava',
    category: CATEGORY.LIQUIDS,
    state: STATE.LIQUID,
    color: [248, 92, 24],
    variance: 22,
    density: 50, // Sinks below water
    flammability: 0,
    dispersion: 2,
    defaultTemp: CONFIG.TEMP_MAX,
    heatSource: true,
    freezeTemp: 170, // Cools into stone if cooled significantly
    freezeTo: ELEM.STONE
  },
  {
    id: ELEM.ACID,
    name: 'Acid',
    category: CATEGORY.LIQUIDS,
    state: STATE.LIQUID,
    color: [110, 238, 64],
    variance: 16,
    density: 32,
    flammability: 0,
    dispersion: 4,
    corrosive: true,
    defaultTemp: CONFIG.TEMP_AMBIENT
  },
  // --- GASES ---
  {
    id: ELEM.STEAM,
    name: 'Steam',
    category: CATEGORY.GASES,
    state: STATE.GAS,
    color: [208, 224, 240],
    variance: 14,
    density: -10,
    flammability: 0,
    dispersion: 3,
    defaultTemp: 185,
    life: 240,
    condenseTo: ELEM.WATER
  },
  {
    id: ELEM.SMOKE,
    name: 'Smoke',
    category: CATEGORY.GASES,
    state: STATE.GAS,
    color: [86, 88, 96],
    variance: 12,
    density: -8,
    flammability: 0,
    dispersion: 3,
    defaultTemp: 155,
    life: 160
  },
  {
    id: ELEM.FIRE,
    name: 'Fire',
    category: CATEGORY.GASES,
    state: STATE.GAS,
    color: [255, 138, 34],
    variance: 28,
    density: -15,
    flammability: 0,
    dispersion: 2,
    defaultTemp: 235,
    heatSource: true,
    life: 28
  },
  // --- SOLIDS ---
  {
    id: ELEM.STONE,
    name: 'Stone',
    category: CATEGORY.SOLIDS,
    state: STATE.SOLID,
    color: [126, 130, 138],
    variance: 14,
    density: 100,
    flammability: 0,
    defaultTemp: CONFIG.TEMP_AMBIENT,
    dissolvable: true,
    meltTemp: 250,
    meltTo: ELEM.LAVA
  },
  {
    id: ELEM.WOOD,
    name: 'Wood',
    category: CATEGORY.SOLIDS,
    state: STATE.SOLID,
    color: [138, 92, 48],
    variance: 12,
    density: 90,
    flammability: 0.35,
    defaultTemp: CONFIG.TEMP_AMBIENT,
    dissolvable: true,
    burnTo: ELEM.ASH
  },
  {
    id: ELEM.METAL,
    name: 'Metal',
    category: CATEGORY.SOLIDS,
    state: STATE.SOLID,
    color: [176, 188, 202],
    variance: 10,
    density: 120,
    flammability: 0,
    conductive: true,
    defaultTemp: CONFIG.TEMP_AMBIENT,
    dissolvable: true
  },
  {
    id: ELEM.ICE,
    name: 'Ice',
    category: CATEGORY.SOLIDS,
    state: STATE.SOLID,
    color: [164, 224, 250],
    variance: 10,
    density: 85,
    flammability: 0,
    defaultTemp: 55,
    coldSource: true,
    meltTemp: 118,
    meltTo: ELEM.WATER
  },
  {
    id: ELEM.GLASS,
    name: 'Glass',
    category: CATEGORY.SOLIDS,
    state: STATE.SOLID,
    color: [198, 238, 248],
    variance: 8,
    density: 95,
    flammability: 0,
    defaultTemp: CONFIG.TEMP_AMBIENT
  },
  {
    id: ELEM.PLANT,
    name: 'Plant',
    category: CATEGORY.SOLIDS,
    state: STATE.SOLID,
    color: [64, 172, 68],
    variance: 18,
    density: 80,
    flammability: 0.55,
    defaultTemp: CONFIG.TEMP_AMBIENT,
    dissolvable: true,
    burnTo: ELEM.ASH
  },
  {
    id: ELEM.WALL,
    name: 'Wall',
    category: CATEGORY.SOLIDS,
    state: STATE.SOLID,
    color: [72, 76, 88],
    variance: 6,
    density: 255,
    flammability: 0,
    indestructible: true,
    defaultTemp: CONFIG.TEMP_AMBIENT
  },
  // --- VIRTUAL TOOLS ---
  {
    id: ELEM.TOOL_ERASER,
    name: 'Eraser',
    category: CATEGORY.TOOLS,
    state: STATE.TOOL,
    color: [220, 80, 90],
    variance: 0,
    density: 0
  },
  {
    id: ELEM.TOOL_HEAT,
    name: 'Heat',
    category: CATEGORY.TOOLS,
    state: STATE.TOOL,
    color: [255, 110, 48],
    variance: 0,
    density: 0
  },
  {
    id: ELEM.TOOL_COOL,
    name: 'Cool',
    category: CATEGORY.TOOLS,
    state: STATE.TOOL,
    color: [96, 198, 255],
    variance: 0,
    density: 0
  },
  {
    id: ELEM.TOOL_PERSON,
    name: 'Villager',
    category: CATEGORY.PEOPLE,
    state: STATE.TOOL,
    color: [245, 205, 165],
    variance: 0,
    density: 0
  }
];
