import { ELEMENTS, STATE, ELEM } from '../data/elements.js';
import { REACTIONS } from '../data/reactions.js';
import { CONFIG } from '../data/config.js';

export const MAX_GRID_ELEM = 32;
export const NO_CHANGE = 255;

// Sound IDs for zero-allocation event signaling
export const SOUND_NONE = 0;
export const SOUND_SIZZLE = 1;
export const SOUND_EXPLODE = 2;

const SOUND_MAP = {
  sizzle: SOUND_SIZZLE,
  explode: SOUND_EXPLODE
};

class ElementRegistryClass {
  constructor() {
    this.byId = new Array(256).fill(null);
    this.placeableElements = [];

    // Flat typed arrays for O(1) hot-loop access
    this.state = new Uint8Array(MAX_GRID_ELEM);
    this.density = new Int16Array(MAX_GRID_ELEM);
    this.dispersion = new Uint8Array(MAX_GRID_ELEM);
    this.defaultTemp = new Uint8Array(MAX_GRID_ELEM);
    this.defaultLife = new Uint8Array(MAX_GRID_ELEM);

    this.freezeTemp = new Uint8Array(MAX_GRID_ELEM);
    this.freezeTo = new Uint8Array(MAX_GRID_ELEM);
    this.boilTemp = new Uint8Array(MAX_GRID_ELEM);
    this.boilTo = new Uint8Array(MAX_GRID_ELEM);
    this.meltTemp = new Uint8Array(MAX_GRID_ELEM);
    this.meltTo = new Uint8Array(MAX_GRID_ELEM);
    this.condenseTo = new Uint8Array(MAX_GRID_ELEM);
    this.burnTo = new Uint8Array(MAX_GRID_ELEM);

    this.indestructible = new Uint8Array(MAX_GRID_ELEM);
    this.heatSource = new Uint8Array(MAX_GRID_ELEM);
    this.coldSource = new Uint8Array(MAX_GRID_ELEM);
    this.corrosive = new Uint8Array(MAX_GRID_ELEM);
    this.explosive = new Uint8Array(MAX_GRID_ELEM);

    this.baseR = new Uint8Array(MAX_GRID_ELEM);
    this.baseG = new Uint8Array(MAX_GRID_ELEM);
    this.baseB = new Uint8Array(MAX_GRID_ELEM);
    this.variance = new Uint8Array(MAX_GRID_ELEM);

    // Pairwise reaction table: (a << 5) | b -> 1024 slots
    const tableSize = MAX_GRID_ELEM * MAX_GRID_ELEM;
    this.rxProb = new Float32Array(tableSize);
    this.rxATo = new Uint8Array(tableSize).fill(NO_CHANGE);
    this.rxBTo = new Uint8Array(tableSize).fill(NO_CHANGE);
    this.rxExplode = new Uint8Array(tableSize);
    this.rxSound = new Uint8Array(tableSize);

    this._initElements();
    this._initReactions();
  }

  _initElements() {
    for (const el of ELEMENTS) {
      this.byId[el.id] = el;
      if (el.category) {
        this.placeableElements.push(el);
      }
      if (el.id >= MAX_GRID_ELEM) continue;

      const id = el.id;
      this.state[id] = el.state;
      this.density[id] = el.density ?? 0;
      this.dispersion[id] = el.dispersion ?? 1;
      this.defaultTemp[id] = el.defaultTemp ?? CONFIG.TEMP_AMBIENT;
      this.defaultLife[id] = el.life ?? 0;

      this.freezeTemp[id] = el.freezeTemp ?? 0;
      this.freezeTo[id] = el.freezeTo ?? NO_CHANGE;
      this.boilTemp[id] = el.boilTemp ?? 255;
      this.boilTo[id] = el.boilTo ?? NO_CHANGE;
      this.meltTemp[id] = el.meltTemp ?? 255;
      this.meltTo[id] = el.meltTo ?? NO_CHANGE;
      this.condenseTo[id] = el.condenseTo ?? NO_CHANGE;
      this.burnTo[id] = el.burnTo ?? NO_CHANGE;

      this.indestructible[id] = el.indestructible ? 1 : 0;
      this.heatSource[id] = el.heatSource ? 1 : 0;
      this.coldSource[id] = el.coldSource ? 1 : 0;
      this.corrosive[id] = el.corrosive ? 1 : 0;
      this.explosive[id] = el.explosive ? 1 : 0;

      this.baseR[id] = el.color[0];
      this.baseG[id] = el.color[1];
      this.baseB[id] = el.color[2];
      this.variance[id] = el.variance ?? 0;
    }
  }

  _initReactions() {
    for (const r of REACTIONS) {
      this._registerReaction(r.a, r.b, r.aTo, r.bTo, r.prob, r.explode ?? 0, r.sound);
      if (r.symmetric) {
        this._registerReaction(r.b, r.a, r.bTo, r.aTo, r.prob, r.explode ?? 0, r.sound);
      }
    }
  }

  _registerReaction(a, b, aTo, bTo, prob, explode, sound) {
    const idx = (a << 5) | b;
    this.rxProb[idx] = prob;
    this.rxATo[idx] = aTo === null || aTo === undefined ? NO_CHANGE : aTo;
    this.rxBTo[idx] = bTo === null || bTo === undefined ? NO_CHANGE : bTo;
    this.rxExplode[idx] = explode;
    this.rxSound[idx] = sound ? (SOUND_MAP[sound] ?? SOUND_NONE) : SOUND_NONE;
  }

  getById(id) {
    return this.byId[id] || this.byId[ELEM.EMPTY];
  }

  getByCategory(category) {
    return this.placeableElements.filter((e) => e.category === category);
  }

  isSolidOrPowder(id) {
    const s = this.state[id];
    return s === STATE.SOLID || s === STATE.POWDER;
  }

  isLiquid(id) {
    return this.state[id] === STATE.LIQUID;
  }

  isGas(id) {
    return this.state[id] === STATE.GAS;
  }
}

export const ElementRegistry = new ElementRegistryClass();
