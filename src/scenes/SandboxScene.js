import { CONFIG } from '../data/config.js';
import { ELEM } from '../data/elements.js';
import { World } from '../sim/World.js';
import { ElementRegistry } from '../sim/ElementRegistry.js';
import { Person } from '../entities/Person.js';
import { PERSON_STATE } from '../ai/PersonAI.js';
import { Toolbar } from '../ui/Toolbar.js';
import { UIPopup } from '../ui/Popup.js';
import { AudioManager } from '../systems/AudioManager.js';
import { SaveManager } from '../systems/SaveManager.js';

export class SandboxScene extends Phaser.Scene {
  constructor(key = 'SandboxScene') {
    super(key);
  }

  create(data) {
    this.settings = SaveManager.getSettings();
    AudioManager.setMuted(this.settings.muted);

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w;

    if (!this.useFixedGrid && isPortrait) {
      const topH = 50;
      const tbH = Toolbar.getHeightForSize(w, h);
      const availH = Math.max(180, h - topH - tbH);
      this.gridW = 180;
      this.gridH = Math.max(180, Math.round(180 * (availH / w)));
    } else {
      this.gridW = CONFIG.GRID_WIDTH;
      this.gridH = CONFIG.GRID_HEIGHT;
    }

    this.world = new World(this.gridW, this.gridH);
    this.people = [];
    this.deadCount = 0;

    this.selectedElement = ELEM.SAND;
    this.brushSize = CONFIG.DEFAULT_BRUSH_SIZE;
    this.simSpeed = 1;
    this.accumulator = 0;
    this.wasPausedByTab = false;

    this.worldScale = CONFIG.CELL_SCALE;
    this.worldOffsetX = 0;
    this.worldOffsetY = 0;
    this.topHudH = 36;
    this.toolbarH = 108;

    // Create Phaser CanvasTexture matching grid dimensions
    if (this.textures.exists('world_tex')) {
      this.textures.remove('world_tex');
    }
    this.canvasTex = this.textures.createCanvas('world_tex', this.gridW, this.gridH);
    this.ctx = this.canvasTex.getContext();
    this.imgData = this.ctx.createImageData(this.gridW, this.gridH);
    this.uint32Pixels = new Uint32Array(this.imgData.data.buffer);

    this.worldImage = this.add.image(0, 0, 'world_tex').setOrigin(0);
    this.entityGfx = this.add.graphics().setDepth(20);
    this.cursorGfx = this.add.graphics().setDepth(30);

    // Top HUD bar (fixed to camera)
    this._createTopHUD();

    // Hook for subclasses (ScenarioScene)
    this.initMode(data);

    // Bottom Toolbar (fixed to camera)
    this.toolbar = new Toolbar(this, {
      brushSize: this.brushSize,
      initialElement: this.selectedElement,
      allowedElements: this.allowedElements || null,
      muted: this.settings.muted,
      onSelectElement: (id) => { this.selectedElement = id; },
      onBrushSizeChange: (size) => { this.brushSize = size; },
      onSpeedChange: (spd) => { this.simSpeed = spd; },
      onUndo: () => { this.world.undo(); },
      onClear: () => {
        this.world.saveUndoSnapshot();
        this.world.clear();
        this.people = [];
        this.deadCount = 0;
      },
      onSaveLoad: () => this._openSaveModal(),
      onToggleMute: () => {
        this.settings.muted = !this.settings.muted;
        AudioManager.setMuted(this.settings.muted);
        SaveManager.saveSettings(this.settings);
        this.toolbar.setMuteLabel(this.settings.muted);
      },
      onToggleFps: () => {
        this.settings.showFps = !this.settings.showFps;
        SaveManager.saveSettings(this.settings);
        this.fpsText.setVisible(this.settings.showFps);
      },
      onMenu: () => this.scene.start('MenuScene')
    });
    this.toolbar.setScrollFactor(0);
    this.toolbar.setMuteLabel(this.settings.muted);

    this._layoutWorldAndHUD();
    this._setupUICamera();
    this._onResize = () => {
      this.uiCamera?.setSize(this.scale.width, this.scale.height);
      this.toolbar?.layout(this.scale.width, this.scale.height);
      this._layoutWorldAndHUD();
    };
    this.scale.on('resize', this._onResize);
    this.events.once('shutdown', () => this.scale.off('resize', this._onResize));

    this._setupInput();
    this._setupVisibilityHandler();
  }

  /**
   * Override in ScenarioScene to populate starting world and objective HUD.
   */
  initMode() {
    const floorTop = this.gridH - 15;
    for (let x = 0; x < this.gridW; x++) {
      for (let y = floorTop; y < this.gridH; y++) {
        this.world.setCell(x, y, y < floorTop + 4 ? ELEM.DIRT : ELEM.STONE);
      }
    }
  }

  _createTopHUD() {
    this.hudBg = this.add.rectangle(0, 0, 100, 36, 0x0b101b, 0.85)
      .setDepth(90)
      .setScrollFactor(0);
    this.hudBg.setStrokeStyle(1, 0x1f2937);

    this.cursorInfoText = this.add.text(12, 18, 'Empty', {
      fontSize: '12px',
      color: '#d1d5db'
    }).setOrigin(0, 0.5).setDepth(95).setScrollFactor(0);

    this.popText = this.add.text(180, 18, 'Alive: 0 | Dead: 0', {
      fontSize: '12px',
      color: '#93c5fd'
    }).setOrigin(0, 0.5).setDepth(95).setScrollFactor(0);

    this.fpsText = this.add.text(100, 18, 'FPS: 60', {
      fontSize: '12px',
      color: '#34d399'
    }).setOrigin(1, 0.5).setDepth(95).setScrollFactor(0);
    this.fpsText.setVisible(this.settings.showFps);
  }

  _setupUICamera() {
    this.uiCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.uiCamera.ignore([this.worldImage, this.entityGfx, this.cursorGfx]);

    const uiItems = [this.hudBg, this.cursorInfoText, this.popText, this.fpsText, this.toolbar];
    if (this.scenarioHudText) uiItems.push(this.scenarioHudText);
    this.cameras.main.ignore(uiItems);
  }

  _layoutWorldAndHUD() {
    const w = this.scale.width;
    const h = this.scale.height;
    const isVertical = h > w;

    this.toolbarH = Toolbar.getHeightForSize(w, h);
    this.topHudH = isVertical ? 50 : 34;

    // Position top HUD
    this.hudBg.setPosition(w / 2, this.topHudH / 2);
    this.hudBg.setSize(w, this.topHudH);

    if (isVertical) {
      this.cursorInfoText.setPosition(10, 14);
      this.popText.setPosition(w - 10, 14).setOrigin(1, 0.5);
      this.fpsText.setPosition(w - 10, 36).setOrigin(1, 0.5);
      if (this.scenarioHudText) {
        this.scenarioHudText.setPosition(10, 36).setOrigin(0, 0.5).setFontSize('11px');
      }
    } else {
      this.cursorInfoText.setPosition(14, 17);
      this.popText.setPosition(185, 17).setOrigin(0, 0.5);
      this.fpsText.setPosition(w - 14, 17).setOrigin(1, 0.5);
      if (this.scenarioHudText) {
        this.scenarioHudText.setPosition(w - (this.settings.showFps ? 85 : 14), 17).setOrigin(1, 0.5).setFontSize('12px');
      }
    }

    // Fit world grid crisply in available space
    const availH = Math.max(120, h - this.topHudH - this.toolbarH);
    if (!isVertical && h >= 550) {
      this.worldScale = Math.min(w / this.gridW, h / this.gridH);
      this.worldOffsetX = (w - this.gridW * this.worldScale) / 2;
      this.worldOffsetY = (h - this.gridH * this.worldScale) / 2;
    } else {
      this.worldScale = Math.min(w / this.gridW, availH / this.gridH);
      this.worldOffsetX = (w - this.gridW * this.worldScale) / 2;
      this.worldOffsetY = this.topHudH + (availH - this.gridH * this.worldScale) / 2;
    }

    this.worldImage.setPosition(this.worldOffsetX, this.worldOffsetY);
    this.worldImage.setScale(this.worldScale);
    this.entityGfx.setPosition(this.worldOffsetX, this.worldOffsetY);
    this.cursorGfx.setPosition(this.worldOffsetX, this.worldOffsetY);
  }

  _screenToGrid(pointer) {
    const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return {
      gx: Math.floor((wp.x - this.worldOffsetX) / this.worldScale),
      gy: Math.floor((wp.y - this.worldOffsetY) / this.worldScale)
    };
  }

  _setupInput() {
    this.input.addPointer(2);
    this.input.mouse.disableContextMenu();

    this.isPainting = false;
    this.lastGridX = null;
    this.lastGridY = null;
    this.lineStartX = null;
    this.lineStartY = null;
    this.pinchDist = 0;
    this.pinchMidX = 0;
    this.pinchMidY = 0;
    this.wasPinching = false;
    this.personSpawnCooldown = 0;

    this.input.on('pointerdown', (pointer) => {
      if (pointer.y > this.scale.height - this.toolbarH || pointer.y < this.topHudH) return;

      if (this.input.pointer1.isDown && this.input.pointer2.isDown) {
        this.isPainting = false;
        this.wasPinching = true;
        this.pinchDist = Phaser.Math.Distance.Between(
          this.input.pointer1.x, this.input.pointer1.y,
          this.input.pointer2.x, this.input.pointer2.y
        );
        this.pinchMidX = (this.input.pointer1.x + this.input.pointer2.x) * 0.5;
        this.pinchMidY = (this.input.pointer1.y + this.input.pointer2.y) * 0.5;
        return;
      }

      if (this.wasPinching) return;

      const { gx, gy } = this._screenToGrid(pointer);

      this.isPainting = true;
      this.world.saveUndoSnapshot();
      this.lastGridX = gx;
      this.lastGridY = gy;
      this.lineStartX = gx;
      this.lineStartY = gy;

      this._applyBrushAt(gx, gy, pointer.rightButtonDown());
    });

    this.input.on('pointermove', (pointer) => {
      if (this.input.pointer1.isDown && this.input.pointer2.isDown) {
        const p1 = this.input.pointer1;
        const p2 = this.input.pointer2;
        const d = Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y);
        const midX = (p1.x + p2.x) * 0.5;
        const midY = (p1.y + p2.y) * 0.5;
        const cam = this.cameras.main;

        if (this.pinchDist > 5) {
          let nextZoom = Phaser.Math.Clamp(cam.zoom * (d / this.pinchDist), 1, 4);
          if (nextZoom < 1.03) nextZoom = 1;
          cam.setZoom(nextZoom);

          // Pan camera with two-finger midpoint movement
          if (nextZoom > 1) {
            cam.scrollX -= (midX - this.pinchMidX) / cam.zoom;
            cam.scrollY -= (midY - this.pinchMidY) / cam.zoom;
          } else {
            cam.scrollX = 0;
            cam.scrollY = 0;
          }
          this._clampCamera();
        }
        this.pinchDist = d;
        this.pinchMidX = midX;
        this.pinchMidY = midY;
        return;
      }

      if (this.wasPinching || !this.isPainting || !pointer.isDown) return;
      if (pointer.y > this.scale.height - this.toolbarH || pointer.y < this.topHudH) return;

      const { gx, gy } = this._screenToGrid(pointer);
      const erase = pointer.rightButtonDown();

      const shiftDown = this.input.keyboard?.addKey('SHIFT', false)?.isDown;
      if (shiftDown && this.lineStartX !== null) {
        this.lastGridX = gx;
        this.lastGridY = gy;
        return;
      }

      if (this.lastGridX !== null) {
        this._applyBrushLine(this.lastGridX, this.lastGridY, gx, gy, erase);
      } else {
        this._applyBrushAt(gx, gy, erase);
      }
      this.lastGridX = gx;
      this.lastGridY = gy;
    });

    this.input.on('pointerup', (pointer) => {
      if (this.isPainting && this.lineStartX !== null) {
        const shiftDown = this.input.keyboard?.addKey('SHIFT', false)?.isDown;
        if (shiftDown) {
          const { gx, gy } = this._screenToGrid(pointer);
          this._applyBrushLine(this.lineStartX, this.lineStartY, gx, gy, pointer.rightButtonDown());
        }
      }
      this.isPainting = false;
      this.lastGridX = null;
      this.lastGridY = null;
      this.lineStartX = null;
      this.lineStartY = null;
      this.pinchDist = 0;
      if (!this.input.pointer1.isDown && !this.input.pointer2.isDown) {
        this.wasPinching = false;
      }
    });

    this.input.keyboard.on('keydown-SPACE', () => {
      this.simSpeed = this.simSpeed === 0 ? 1 : 0;
      this.toolbar.setSpeedActive(this.simSpeed);
    });
    this.input.keyboard.on('keydown-PLUS', () => this._adjustBrush(1));
    this.input.keyboard.on('keydown-EQUALS', () => this._adjustBrush(1));
    this.input.keyboard.on('keydown-MINUS', () => this._adjustBrush(-1));
    this.input.keyboard.on('keydown-OPEN_BRACKET', () => this._adjustBrush(-2));
    this.input.keyboard.on('keydown-CLOSED_BRACKET', () => this._adjustBrush(2));
  }

  _adjustBrush(delta) {
    this.brushSize = Phaser.Math.Clamp(this.brushSize + delta, CONFIG.MIN_BRUSH_SIZE, CONFIG.MAX_BRUSH_SIZE);
    this.toolbar.setBrushSize(this.brushSize);
  }

  _clampCamera() {
    const cam = this.cameras.main;
    if (cam.zoom <= 1) {
      cam.scrollX = 0;
      cam.scrollY = 0;
      return;
    }
    const w = this.scale.width;
    const h = this.scale.height;
    const maxScrollX = Math.max(0, (w - w / cam.zoom) * 0.5);
    const maxScrollY = Math.max(0, (h - h / cam.zoom) * 0.5);
    cam.scrollX = Phaser.Math.Clamp(cam.scrollX, -maxScrollX, maxScrollX);
    cam.scrollY = Phaser.Math.Clamp(cam.scrollY, -maxScrollY, maxScrollY);
  }

  _applyBrushAt(gx, gy, forceErase = false) {
    const tool = forceErase ? ELEM.TOOL_ERASER : this.selectedElement;
    if (tool === ELEM.TOOL_PERSON) {
      if (this.people.length < CONFIG.MAX_PEOPLE && this.personSpawnCooldown <= 0) {
        this.people.push(new Person(
          Phaser.Math.Clamp(gx, 2, this.gridW - 3),
          Phaser.Math.Clamp(gy, 5, this.gridH - 2)
        ));
        this.personSpawnCooldown = 0.08;
      }
      return;
    }

    if (!this.canPaintCells(1)) return;
    const changed = this.world.paintCircle(gx, gy, this.brushSize, tool, false);
    this.onCellsPainted(changed);
  }

  _applyBrushLine(x0, y0, x1, y1, forceErase = false) {
    const tool = forceErase ? ELEM.TOOL_ERASER : this.selectedElement;
    if (tool === ELEM.TOOL_PERSON) {
      this._applyBrushAt(x1, y1, false);
      return;
    }
    if (!this.canPaintCells(1)) return;
    const changed = this.world.paintLine(x0, y0, x1, y1, this.brushSize, tool, false);
    this.onCellsPainted(changed);
  }

  canPaintCells() {
    return true;
  }

  onCellsPainted() {}

  _setupVisibilityHandler() {
    this._onVisChange = () => {
      if (document.hidden && this.simSpeed > 0) {
        this.wasPausedByTab = true;
        this._prevSpeed = this.simSpeed;
        this.simSpeed = 0;
        this.toolbar?.setSpeedActive(0);
      } else if (!document.hidden && this.wasPausedByTab) {
        this.wasPausedByTab = false;
        this.simSpeed = this._prevSpeed || 1;
        this.toolbar?.setSpeedActive(this.simSpeed);
      }
    };
    document.addEventListener('visibilitychange', this._onVisChange);
    this.events.once('shutdown', () => {
      document.removeEventListener('visibilitychange', this._onVisChange);
    });
  }

  _openSaveModal() {
    const code = this.world.exportToCode();
    new UIPopup(
      this,
      'Save / Load / Export',
      'Save to browser storage or export/import a world text code.',
      [
        {
          label: 'Save Slot 1',
          primary: true,
          onClick: () => {
            SaveManager.saveWorld('slot1', this.world.exportToCode());
          }
        },
        {
          label: 'Load Slot 1',
          onClick: () => {
            const loaded = SaveManager.loadWorld('slot1');
            if (loaded) this.world.importFromCode(loaded);
          }
        },
        {
          label: 'Export/Import',
          onClick: () => {
            const input = window.prompt('Copy this code to export, or paste a code to import:', code);
            if (input && input !== code) {
              this.world.importFromCode(input);
            }
          }
        },
        { label: 'Close' }
      ]
    );
  }

  update(time, delta) {
    if (this.personSpawnCooldown > 0) {
      this.personSpawnCooldown -= delta / 1000;
    }

    const dtSec = Math.min(0.1, delta / 1000) * this.simSpeed;
    this.accumulator += dtSec;

    let steps = 0;
    while (this.accumulator >= CONFIG.FIXED_DT && steps < CONFIG.MAX_STEPS_PER_FRAME) {
      this.world.step();

      if (this.world.soundFlags & 1) AudioManager.playSizzle();
      if (this.world.soundFlags & 2) AudioManager.playExplode();

      for (let e = 0; e < this.world.explosionCount; e++) {
        const base = e * 3;
        const ex = this.world.explosions[base];
        const ey = this.world.explosions[base + 1];
        const er = this.world.explosions[base + 2];
        for (let i = 0; i < this.people.length; i++) {
          this.people[i].applyExplosion(ex, ey, er);
        }
      }

      for (let i = this.people.length - 1; i >= 0; i--) {
        const p = this.people[i];
        const wasAlive = p.state !== PERSON_STATE.DEAD;
        p.update(this.world, this.people, CONFIG.FIXED_DT, this.settings.ghostEffect);
        if (wasAlive && p.state === PERSON_STATE.DEAD) {
          this.deadCount++;
        }
        if (p.removeFlag) {
          this.people.splice(i, 1);
        }
      }

      this.onSimStep(CONFIG.FIXED_DT);
      this.accumulator -= CONFIG.FIXED_DT;
      steps++;
    }

    this.world.renderToBuffer(this.uint32Pixels);
    this.ctx.putImageData(this.imgData, 0, 0);
    this.canvasTex.refresh();

    this.entityGfx.clear();
    for (let i = 0; i < this.people.length; i++) {
      this.people[i].draw(this.entityGfx, this.worldScale);
    }

    this._updateCursorPreview();

    let alive = 0;
    for (let i = 0; i < this.people.length; i++) {
      if (this.people[i].state !== PERSON_STATE.DEAD) alive++;
    }
    this.popText.setText(`Alive: ${alive}/${CONFIG.MAX_PEOPLE} | Dead: ${this.deadCount}`);
    if (this.settings.showFps) {
      this.fpsText.setText(`FPS: ${Math.round(this.game.loop.actualFps)}`);
    }
  }

  onSimStep() {}

  _updateCursorPreview() {
    this.cursorGfx.clear();
    const pointer = this.input.activePointer;
    if (!pointer || pointer.y > this.scale.height - this.toolbarH || pointer.y < this.topHudH) return;

    const { gx, gy } = this._screenToGrid(pointer);

    if (this.world.inBounds(gx, gy)) {
      const cellId = this.world.getCell(gx, gy);
      const el = ElementRegistry.getById(cellId);
      const tempC = Math.round((this.world.getTemp(gx, gy) - 128) * 0.8 + 20);
      this.cursorInfoText.setText(`${el.name} (${tempC}°C)`);
    }

    const rPx = (this.selectedElement === ELEM.TOOL_PERSON ? 2 : this.brushSize) * this.worldScale;
    this.cursorGfx.lineStyle(1.5, 0xffffff, 0.7);
    this.cursorGfx.strokeCircle(gx * this.worldScale, gy * this.worldScale, rPx);
  }
}
