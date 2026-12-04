import { CONFIG } from '../data/config.js';
import { ELEM, STATE } from '../data/elements.js';
import { ElementRegistry, NO_CHANGE, SOUND_EXPLODE, SOUND_SIZZLE } from './ElementRegistry.js';
import { ChunkManager } from './ChunkManager.js';

// Precompute 4-neighbor offsets
const DX4 = [0, 0, -1, 1];
const DY4 = [-1, 1, 0, 0];

/**
 * Core cellular automata simulation world.
 * Uses flat typed arrays and dirty-chunk tracking with zero per-frame allocations in the hot loop.
 */
export class World {
  constructor(width = CONFIG.GRID_WIDTH, height = CONFIG.GRID_HEIGHT) {
    this.width = width;
    this.height = height;
    this.size = width * height;

    this.cells = new Uint8Array(this.size);
    this.temp = new Uint8Array(this.size);
    this.life = new Uint8Array(this.size);
    this.colorVar = new Uint8Array(this.size);
    this.updated = new Uint8Array(this.size);

    this.ambientTemp = CONFIG.TEMP_AMBIENT;
    this.tickCount = 0;

    this.chunks = new ChunkManager(width, height, CONFIG.CHUNK_SIZE);

    // Undo history (ring-like array of { cells, temp, life })
    this.undoStack = [];

    // Pre-allocated event buffers for audio & people knockback (no per-frame GC)
    this.explosions = []; // Cleared each step; stores flat triplets [x, y, radius]
    this.explosionCount = 0;
    this.soundFlags = 0; // Bitmask: 1=sizzle, 2=explode, 4=splash

    // Pre-seed color variance buffer
    for (let i = 0; i < this.size; i++) {
      this.colorVar[i] = (Math.random() * 32) | 0;
    }
    this.temp.fill(this.ambientTemp);

    // Detect endianness for Uint32Array pixel packing
    const buf = new ArrayBuffer(4);
    const u8 = new Uint8Array(buf);
    const u32 = new Uint32Array(buf);
    u8[0] = 0x11;
    u8[1] = 0x22;
    u8[2] = 0x33;
    u8[3] = 0x44;
    this.isLittleEndian = u32[0] === 0x44332211;
  }

  clear(ambientTemp = CONFIG.TEMP_AMBIENT) {
    this.cells.fill(ELEM.EMPTY);
    this.ambientTemp = ambientTemp;
    this.temp.fill(ambientTemp);
    this.life.fill(0);
    this.updated.fill(0);
    this.chunks.markAll();
  }

  saveUndoSnapshot() {
    this.undoStack.push({
      cells: new Uint8Array(this.cells),
      temp: new Uint8Array(this.temp),
      life: new Uint8Array(this.life)
    });
    if (this.undoStack.length > CONFIG.MAX_UNDO_SNAPSHOTS) {
      this.undoStack.shift();
    }
  }

  undo() {
    if (this.undoStack.length === 0) return false;
    const snap = this.undoStack.pop();
    this.cells.set(snap.cells);
    this.temp.set(snap.temp);
    this.life.set(snap.life);
    this.chunks.markAll();
    return true;
  }

  inBounds(x, y) {
    return x >= 0 && x < this.width && y >= 0 && y < this.height;
  }

  getCell(x, y) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return ELEM.WALL;
    return this.cells[y * this.width + x];
  }

  getTemp(x, y) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return this.ambientTemp;
    return this.temp[y * this.width + x];
  }

  setCell(x, y, elemId, customTemp = -1) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    const idx = y * this.width + x;
    this.cells[idx] = elemId;
    this.temp[idx] = customTemp >= 0 ? customTemp : ElementRegistry.defaultTemp[elemId];
    const baseLife = ElementRegistry.defaultLife[elemId];
    this.life[idx] = baseLife > 0 ? ((baseLife * (0.75 + Math.random() * 0.5)) | 0) : 0;
    this.colorVar[idx] = (Math.random() * 32) | 0;
    this.chunks.markCell(x, y);
  }

  /**
   * Paint a circular brush of an element or virtual tool (Heat/Cool/Eraser).
   * Returns number of cells actually modified (used for scenario budgets).
   */
  paintCircle(cx, cy, radius, elemId, overwriteSolid = false) {
    let changed = 0;
    const r2 = radius * radius;
    const x0 = Math.max(0, Math.floor(cx - radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + radius));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + radius));

    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      const row = y * this.width;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy > r2) continue;

        const idx = row + x;
        const cur = this.cells[idx];

        if (elemId === ELEM.TOOL_ERASER) {
          if (cur !== ELEM.EMPTY && !ElementRegistry.indestructible[cur]) {
            this.cells[idx] = ELEM.EMPTY;
            this.temp[idx] = this.ambientTemp;
            this.life[idx] = 0;
            changed++;
          }
          continue;
        }

        if (elemId === ELEM.TOOL_HEAT) {
          this.temp[idx] = Math.min(255, this.temp[idx] + 24);
          if (cur === ELEM.EMPTY && Math.random() < 0.08) {
            this.setCell(x, y, ELEM.FIRE);
          }
          changed++;
          continue;
        }

        if (elemId === ELEM.TOOL_COOL) {
          this.temp[idx] = Math.max(0, this.temp[idx] - 24);
          changed++;
          continue;
        }

        // Normal element placement
        if (cur === elemId) continue;
        if (ElementRegistry.indestructible[cur]) continue;
        if (!overwriteSolid && cur !== ELEM.EMPTY && ElementRegistry.state[elemId] !== STATE.SOLID) {
          // Allow replacing gases or lighter liquids when painting, but don't overwrite solids with sand/water
          if (ElementRegistry.state[cur] === STATE.SOLID || ElementRegistry.state[cur] === STATE.POWDER) {
            continue;
          }
        }

        // Slight spray randomness for gases/powders so they look natural
        if ((ElementRegistry.state[elemId] === STATE.POWDER || ElementRegistry.state[elemId] === STATE.GAS) && radius > 2 && Math.random() < 0.15) {
          continue;
        }

        this.cells[idx] = elemId;
        this.temp[idx] = ElementRegistry.defaultTemp[elemId];
        const baseLife = ElementRegistry.defaultLife[elemId];
        this.life[idx] = baseLife > 0 ? ((baseLife * (0.75 + Math.random() * 0.5)) | 0) : 0;
        this.colorVar[idx] = (Math.random() * 32) | 0;
        changed++;
      }
    }

    if (changed > 0) {
      this.chunks.markRect(x0 - 1, y0 - 1, x1 + 1, y1 + 1);
    }
    return changed;
  }

  /**
   * Paint a line between two grid points (for smooth fast strokes and Shift+drag).
   */
  paintLine(x0, y0, x1, y1, radius, elemId, overwriteSolid = false) {
    let totalChanged = 0;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const step = Math.max(1, radius * 0.45);
    const steps = Math.max(1, Math.ceil(dist / step));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = Math.round(x0 + dx * t);
      const py = Math.round(y0 + dy * t);
      totalChanged += this.paintCircle(px, py, radius, elemId, overwriteSolid);
    }
    return totalChanged;
  }

  explode(cx, cy, radius) {
    // Record explosion for people knockback & audio
    const base = this.explosionCount * 3;
    this.explosions[base] = cx;
    this.explosions[base + 1] = cy;
    this.explosions[base + 2] = radius;
    this.explosionCount++;
    this.soundFlags |= 2;

    const r2 = radius * radius;
    const x0 = Math.max(0, Math.floor(cx - radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + radius));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + radius));

    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      const row = y * this.width;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;

        const idx = row + x;
        const cur = this.cells[idx];
        if (ElementRegistry.indestructible[cur]) continue;

        // Chain-react nearby gunpowder
        if (cur === ELEM.GUNPOWDER && d2 > 4 && Math.random() < 0.6) {
          this.cells[idx] = ELEM.FIRE;
          this.temp[idx] = 250;
          this.life[idx] = 20;
          continue;
        }

        const norm = Math.sqrt(d2) / radius;
        if (norm < 0.55) {
          this.cells[idx] = Math.random() < 0.55 ? ELEM.FIRE : ELEM.EMPTY;
          this.temp[idx] = 250;
          this.life[idx] = 22;
        } else if (norm < 0.85) {
          if (cur === ELEM.EMPTY || Math.random() < 0.7) {
            this.cells[idx] = Math.random() < 0.5 ? ELEM.SMOKE : ELEM.FIRE;
            this.temp[idx] = 220;
            this.life[idx] = 40;
          }
        } else {
          this.temp[idx] = Math.min(255, this.temp[idx] + 80);
        }
        this.updated[idx] = 1;
      }
    }
    this.chunks.markRect(x0 - 2, y0 - 2, x1 + 2, y1 + 2);
  }

  /**
   * Swap two cells and mark their chunks dirty.
   */
  _swap(idxA, idxB, xA, yA, xB, yB) {
    const tmpCell = this.cells[idxA];
    const tmpTemp = this.temp[idxA];
    const tmpLife = this.life[idxA];
    const tmpVar = this.colorVar[idxA];

    this.cells[idxA] = this.cells[idxB];
    this.temp[idxA] = this.temp[idxB];
    this.life[idxA] = this.life[idxB];
    this.colorVar[idxA] = this.colorVar[idxB];

    this.cells[idxB] = tmpCell;
    this.temp[idxB] = tmpTemp;
    this.life[idxB] = tmpLife;
    this.colorVar[idxB] = tmpVar;

    this.updated[idxA] = 1;
    this.updated[idxB] = 1;
    this.chunks.markCell(xA, yA);
    this.chunks.markCell(xB, yB);
  }

  /**
   * Advance the cellular automata simulation by one fixed tick.
   */
  step() {
    this.tickCount++;
    this.updated.fill(0);
    this.explosionCount = 0;
    this.soundFlags = 0;
    this.chunks.beginStep();

    const w = this.width;
    const h = this.height;
    const cs = CONFIG.CHUNK_SIZE;
    const cCols = this.chunks.cols;
    const reg = ElementRegistry;
    const cells = this.cells;
    const temp = this.temp;
    const life = this.life;
    const updated = this.updated;

    // Randomize scan direction per frame to prevent directional bias
    const flipX = (this.tickCount & 1) === 1;

    // Bottom-to-top scan
    for (let y = h - 1; y >= 0; y--) {
      const cy = (y / cs) | 0;
      const chunkRow = cy * cCols;
      const rowOffset = y * w;
      const rowFlip = flipX ? ((y & 1) === 0) : ((y & 1) === 1);

      for (let cStep = 0; cStep < cCols; cStep++) {
        const cx = rowFlip ? (cCols - 1 - cStep) : cStep;
        if (this.chunks.active[chunkRow + cx] === 0) continue;

        const xStart = cx * cs;
        const xEnd = Math.min(w - 1, xStart + cs - 1);

        for (let i = 0; i <= xEnd - xStart; i++) {
          const x = rowFlip ? (xEnd - i) : (xStart + i);
          const idx = rowOffset + x;
          if (updated[idx]) continue;

          const id = cells[idx];
          if (id === ELEM.EMPTY) {
            // Slowly normalize empty cell temperature toward ambient
            const t = temp[idx];
            if (t !== this.ambientTemp && ((this.tickCount + idx) & 7) === 0) {
              temp[idx] = t > this.ambientTemp ? t - 1 : t + 1;
              this.chunks.markCell(x, y);
            }
            continue;
          }

          // --- 1. LIFE / DECAY ---
          if (life[idx] > 0) {
            life[idx]--;
            this.chunks.markCell(x, y);
            if (life[idx] === 0) {
              if (id === ELEM.FIRE) {
                cells[idx] = Math.random() < 0.35 ? ELEM.SMOKE : ELEM.EMPTY;
                life[idx] = cells[idx] === ELEM.SMOKE ? 90 : 0;
                temp[idx] = this.ambientTemp + 20;
              } else if (id === ELEM.STEAM) {
                if (Math.random() < 0.45) {
                  cells[idx] = ELEM.WATER;
                  temp[idx] = this.ambientTemp;
                } else {
                  cells[idx] = ELEM.EMPTY;
                }
              } else {
                cells[idx] = ELEM.EMPTY;
              }
              continue;
            }
          }

          // --- 2. THERMAL DIFFUSION & PHASE CHANGES ---
          let curTemp = temp[idx];
          if (reg.heatSource[id]) {
            curTemp = Math.max(curTemp, id === ELEM.LAVA ? 245 : 225);
            temp[idx] = curTemp;
          } else if (reg.coldSource[id]) {
            curTemp = Math.min(curTemp, 50);
            temp[idx] = curTemp;
          }

          // Exchange heat with one random neighbor per tick (fast & smooth)
          if (((this.tickCount + x + y) & 1) === 0) {
            const dir = (Math.random() * 4) | 0;
            const nx = x + DX4[dir];
            const ny = y + DY4[dir];
            if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
              const nIdx = ny * w + nx;
              const nTemp = temp[nIdx];
              const diff = nTemp - curTemp;
              if (diff > 2 || diff < -2) {
                const delta = diff >> 2;
                curTemp += delta;
                temp[idx] = curTemp;
                temp[nIdx] = nTemp - delta;
                this.chunks.markCell(nx, ny);
                this.chunks.markCell(x, y);
              }
            } else if (curTemp !== this.ambientTemp) {
              curTemp += curTemp > this.ambientTemp ? -1 : 1;
              temp[idx] = curTemp;
            }
          }

          // Check thermal phase transitions
          const freezeTo = reg.freezeTo[id];
          if (freezeTo !== NO_CHANGE && curTemp <= reg.freezeTemp[id]) {
            cells[idx] = freezeTo;
            this.chunks.markCell(x, y);
            continue;
          }
          const boilTo = reg.boilTo[id];
          if (boilTo !== NO_CHANGE && curTemp >= reg.boilTemp[id]) {
            cells[idx] = boilTo;
            life[idx] = reg.defaultLife[boilTo];
            this.soundFlags |= 1;
            this.chunks.markCell(x, y);
            continue;
          }
          const meltTo = reg.meltTo[id];
          if (meltTo !== NO_CHANGE && curTemp >= reg.meltTemp[id]) {
            cells[idx] = meltTo;
            this.chunks.markCell(x, y);
            continue;
          }
          // Auto-ignite flammable solids/liquids at high temperature
          if (curTemp >= CONFIG.TEMP_HOT && (id === ELEM.WOOD || id === ELEM.PLANT || id === ELEM.OIL || id === ELEM.GUNPOWDER)) {
            if (id === ELEM.GUNPOWDER) {
              this.explode(x, y, 10);
              continue;
            }
            if (Math.random() < 0.08) {
              cells[idx] = ELEM.FIRE;
              life[idx] = reg.defaultLife[ELEM.FIRE];
              this.chunks.markCell(x, y);
              continue;
            }
          }

          // --- 3. PAIRWISE REACTIONS ---
          let reacted = false;
          for (let d = 0; d < 4; d++) {
            const nx = x + DX4[d];
            const ny = y + DY4[d];
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            const nIdx = ny * w + nx;
            const nId = cells[nIdx];
            if (nId === ELEM.EMPTY || nId === id) continue;

            const rxIdx = (id << 5) | nId;
            const prob = reg.rxProb[rxIdx];
            if (prob > 0 && Math.random() < prob) {
              const expR = reg.rxExplode[rxIdx];
              if (expR > 0) {
                this.explode(nx, ny, expR);
                reacted = true;
                break;
              }
              const snd = reg.rxSound[rxIdx];
              if (snd === SOUND_SIZZLE) this.soundFlags |= 1;
              else if (snd === SOUND_EXPLODE) this.soundFlags |= 2;

              const aTo = reg.rxATo[rxIdx];
              const bTo = reg.rxBTo[rxIdx];
              if (aTo !== NO_CHANGE) {
                cells[idx] = aTo;
                life[idx] = reg.defaultLife[aTo];
                temp[idx] = reg.defaultTemp[aTo];
              }
              if (bTo !== NO_CHANGE) {
                cells[nIdx] = bTo;
                life[nIdx] = reg.defaultLife[bTo];
                temp[nIdx] = reg.defaultTemp[bTo];
              }
              updated[idx] = 1;
              updated[nIdx] = 1;
              this.chunks.markCell(x, y);
              this.chunks.markCell(nx, ny);
              reacted = true;
              break;
            }
          }
          if (reacted) continue;

          // --- 4. MOVEMENT BY STATE ---
          const st = reg.state[id];
          if (st === STATE.SOLID) continue;

          const myDensity = reg.density[id];

          if (st === STATE.POWDER) {
            if (y + 1 < h) {
              const belowIdx = (y + 1) * w + x;
              const belowId = cells[belowIdx];
              const belowState = reg.state[belowId];
              if (belowId === ELEM.EMPTY || (belowState === STATE.LIQUID && myDensity > reg.density[belowId]) || belowState === STATE.GAS) {
                this._swap(idx, belowIdx, x, y, x, y + 1);
                continue;
              }
              // Diagonal fall
              const dir = Math.random() < 0.5 ? -1 : 1;
              for (let k = 0; k < 2; k++) {
                const dx = k === 0 ? dir : -dir;
                const nx = x + dx;
                if (nx >= 0 && nx < w) {
                  const diagIdx = (y + 1) * w + nx;
                  const diagId = cells[diagIdx];
                  const diagState = reg.state[diagId];
                  if (diagId === ELEM.EMPTY || (diagState === STATE.LIQUID && myDensity > reg.density[diagId]) || diagState === STATE.GAS) {
                    this._swap(idx, diagIdx, x, y, nx, y + 1);
                    break;
                  }
                }
              }
            }
          } else if (st === STATE.LIQUID) {
            if (y + 1 < h) {
              const belowIdx = (y + 1) * w + x;
              const belowId = cells[belowIdx];
              const belowState = reg.state[belowId];
              if (belowId === ELEM.EMPTY || belowState === STATE.GAS || (belowState === STATE.LIQUID && myDensity > reg.density[belowId])) {
                this._swap(idx, belowIdx, x, y, x, y + 1);
                continue;
              }
              // Diagonal down
              const dir = Math.random() < 0.5 ? -1 : 1;
              let moved = false;
              for (let k = 0; k < 2; k++) {
                const dx = k === 0 ? dir : -dir;
                const nx = x + dx;
                if (nx >= 0 && nx < w) {
                  const diagIdx = (y + 1) * w + nx;
                  const diagId = cells[diagIdx];
                  const diagState = reg.state[diagId];
                  if (diagId === ELEM.EMPTY || diagState === STATE.GAS || (diagState === STATE.LIQUID && myDensity > reg.density[diagId])) {
                    this._swap(idx, diagIdx, x, y, nx, y + 1);
                    moved = true;
                    break;
                  }
                }
              }
              if (moved) continue;
            }
            // Horizontal dispersion
            const disp = reg.dispersion[id];
            const dir = Math.random() < 0.5 ? -1 : 1;
            let bestX = x;
            for (let step = 1; step <= disp; step++) {
              const nx = x + dir * step;
              if (nx < 0 || nx >= w) break;
              const nIdx = rowOffset + nx;
              const nId = cells[nIdx];
              const nState = reg.state[nId];
              if (nId === ELEM.EMPTY || nState === STATE.GAS || (nState === STATE.LIQUID && myDensity > reg.density[nId] && Math.random() < 0.5)) {
                bestX = nx;
              } else {
                break;
              }
            }
            if (bestX !== x) {
              this._swap(idx, rowOffset + bestX, x, y, bestX, y);
            }
          } else if (st === STATE.GAS) {
            // Gases rise and drift
            if (y > 0) {
              const upIdx = (y - 1) * w + x;
              const upId = cells[upIdx];
              if (upId === ELEM.EMPTY || (reg.state[upId] === STATE.GAS && myDensity < reg.density[upId])) {
                if (Math.random() < 0.8) {
                  this._swap(idx, upIdx, x, y, x, y - 1);
                  continue;
                }
              }
              // Diagonal up
              const dir = Math.random() < 0.5 ? -1 : 1;
              const nx = x + dir;
              if (nx >= 0 && nx < w) {
                const diagUpIdx = (y - 1) * w + nx;
                if (cells[diagUpIdx] === ELEM.EMPTY) {
                  this._swap(idx, diagUpIdx, x, y, nx, y - 1);
                  continue;
                }
              }
            }
            // Drift sideways
            const dir = Math.random() < 0.5 ? -1 : 1;
            const nx = x + dir;
            if (nx >= 0 && nx < w && cells[rowOffset + nx] === ELEM.EMPTY) {
              this._swap(idx, rowOffset + nx, x, y, nx, y);
            }
          }
        }
      }
    }
  }

  /**
   * Write the grid into a 32-bit pixel buffer (ImageData) and flush to Phaser CanvasTexture.
   */
  renderToBuffer(uint32Pixels) {
    const size = this.size;
    const cells = this.cells;
    const temp = this.temp;
    const cVar = this.colorVar;
    const reg = ElementRegistry;
    const tick = this.tickCount;
    const le = this.isLittleEndian;

    for (let i = 0; i < size; i++) {
      const id = cells[i];
      let r = reg.baseR[id];
      let g = reg.baseG[id];
      let b = reg.baseB[id];

      if (id !== ELEM.EMPTY) {
        const v = cVar[i] - 16; // -16..15
        const varScale = reg.variance[id];
        if (varScale > 0) {
          const delta = (v * varScale) >> 4;
          r = r + delta;
          g = g + delta;
          b = b + delta;
        }

        // Dynamic flicker for Fire and Lava
        if (id === ELEM.FIRE) {
          const flick = ((tick * 7 + i * 13) & 31) - 16;
          r = 255;
          g = 110 + flick * 3;
          b = 20 + (flick > 0 ? flick : 0);
        } else if (id === ELEM.LAVA) {
          const pulse = ((tick * 3 + i * 5) & 15) - 8;
          r = 245;
          g = 86 + pulse * 3;
          b = 20;
        } else {
          // Subtle thermal tinting
          const t = temp[i];
          if (t > 185) {
            const heat = (t - 185) >> 1;
            r += heat;
            g += heat >> 2;
          } else if (t < 85 && id !== ELEM.ICE) {
            const cold = (85 - t) >> 1;
            b += cold;
            g += cold >> 2;
          }
        }

        // Clamp 0..255
        r = r < 0 ? 0 : (r > 255 ? 255 : r);
        g = g < 0 ? 0 : (g > 255 ? 255 : g);
        b = b < 0 ? 0 : (b > 255 ? 255 : b);
      }

      uint32Pixels[i] = le
        ? ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0
        : ((r << 24) | (g << 16) | (b << 8) | 255) >>> 0;
    }
  }

  /**
   * Export grid to a compact base64 RLE string for sharing/importing.
   */
  exportToCode() {
    const runs = [];
    let cur = this.cells[0];
    let count = 1;
    for (let i = 1; i < this.size; i++) {
      const c = this.cells[i];
      if (c === cur && count < 255) {
        count++;
      } else {
        runs.push(count, cur);
        cur = c;
        count = 1;
      }
    }
    runs.push(count, cur);
    const bytes = new Uint8Array(runs);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return 'SS1:' + btoa(bin);
  }

  /**
   * Import grid from an exported RLE code string.
   */
  importFromCode(code) {
    if (!code || !code.startsWith('SS1:')) return false;
    try {
      const bin = atob(code.slice(4).trim());
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      this.clear();
      let idx = 0;
      for (let i = 0; i + 1 < bytes.length && idx < this.size; i += 2) {
        const count = bytes[i];
        const elem = bytes[i + 1];
        for (let k = 0; k < count && idx < this.size; k++) {
          this.cells[idx] = elem;
          this.temp[idx] = ElementRegistry.defaultTemp[elem];
          this.life[idx] = ElementRegistry.defaultLife[elem];
          idx++;
        }
      }
      this.chunks.markAll();
      return true;
    } catch {
      return false;
    }
  }
}
