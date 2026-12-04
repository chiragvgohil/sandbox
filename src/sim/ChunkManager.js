import { CONFIG } from '../data/config.js';

/**
 * Tracks 16x16 dirty chunks so sleeping regions of the grid are skipped
 * during cellular automata updates, keeping 60 FPS on mobile devices.
 */
export class ChunkManager {
  constructor(width = CONFIG.GRID_WIDTH, height = CONFIG.GRID_HEIGHT, chunkSize = CONFIG.CHUNK_SIZE) {
    this.width = width;
    this.height = height;
    this.chunkSize = chunkSize;
    this.cols = Math.ceil(width / chunkSize);
    this.rows = Math.ceil(height / chunkSize);
    this.total = this.cols * this.rows;

    // Double-buffered dirty flags: `active` is read this frame, `next` is populated for next frame
    this.active = new Uint8Array(this.total);
    this.next = new Uint8Array(this.total);
    this.active.fill(1);
    this.next.fill(1);
  }

  markCell(x, y) {
    const cx = (x / this.chunkSize) | 0;
    const cy = (y / this.chunkSize) | 0;
    if (cx < 0 || cx >= this.cols || cy < 0 || cy >= this.rows) return;
    this.next[cy * this.cols + cx] = 1;

    // Wake neighboring chunks if the cell is on a chunk boundary
    const lx = x % this.chunkSize;
    const ly = y % this.chunkSize;
    if (lx === 0 && cx > 0) this.next[cy * this.cols + (cx - 1)] = 1;
    else if (lx === this.chunkSize - 1 && cx + 1 < this.cols) this.next[cy * this.cols + (cx + 1)] = 1;

    if (ly === 0 && cy > 0) this.next[(cy - 1) * this.cols + cx] = 1;
    else if (ly === this.chunkSize - 1 && cy + 1 < this.rows) this.next[(cy + 1) * this.cols + cx] = 1;
  }

  markRect(x0, y0, x1, y1) {
    const cx0 = Math.max(0, (x0 / this.chunkSize) | 0);
    const cy0 = Math.max(0, (y0 / this.chunkSize) | 0);
    const cx1 = Math.min(this.cols - 1, (x1 / this.chunkSize) | 0);
    const cy1 = Math.min(this.rows - 1, (y1 / this.chunkSize) | 0);
    for (let cy = cy0; cy <= cy1; cy++) {
      const rowOffset = cy * this.cols;
      for (let cx = cx0; cx <= cx1; cx++) {
        this.next[rowOffset + cx] = 1;
      }
    }
  }

  markAll() {
    this.active.fill(1);
    this.next.fill(1);
  }

  beginStep() {
    // Swap buffers: `next` becomes `active`, and `next` is cleared
    const tmp = this.active;
    this.active = this.next;
    this.next = tmp;
    this.next.fill(0);
  }

  isChunkActive(cx, cy) {
    return this.active[cy * this.cols + cx] === 1;
  }
}
