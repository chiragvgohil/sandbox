import { CATEGORY, ELEM } from '../data/elements.js';
import { CONFIG } from '../data/config.js';
import { ElementRegistry } from '../sim/ElementRegistry.js';
import { isVerticalLayout } from '../systems/SaveManager.js';
import { UIButton } from './Button.js';
import { UISlider } from './Slider.js';

const CATEGORIES = [
  CATEGORY.POWDERS,
  CATEGORY.LIQUIDS,
  CATEGORY.GASES,
  CATEGORY.SOLIDS,
  CATEGORY.TOOLS,
  CATEGORY.PEOPLE
];

/**
 * Responsive bottom HUD toolbar with touch-scrollable element palette,
 * brush slider, simulation speed controls, and sandbox actions.
 */
export class Toolbar extends Phaser.GameObjects.Container {
  constructor(scene, opts = {}) {
    super(scene, 0, 0);
    this.setDepth(100);
    this.scene = scene;
    this.opts = opts;
    this.isScenario = Boolean(opts.allowedElements);
    this.allowedSet = opts.allowedElements ? new Set(opts.allowedElements) : null;

    this.selectedElement = opts.initialElement ?? ELEM.SAND;
    this.activeCategory = CATEGORY.POWDERS;
    this.currentSpeed = 1;
    this.currentBrush = opts.brushSize ?? CONFIG.DEFAULT_BRUSH_SIZE;
    this.isMuted = Boolean(opts.muted);
    this.layoutMode = opts.layoutMode || 'auto';

    this.elementButtons = [];
    this.categoryButtons = {};
    this.speedButtons = {};

    this.onSelectElement = opts.onSelectElement || (() => {});
    this.onBrushSizeChange = opts.onBrushSizeChange || (() => {});
    this.onSpeedChange = opts.onSpeedChange || (() => {});
    this.onUndo = opts.onUndo || (() => {});
    this.onClear = opts.onClear || (() => {});
    this.onSaveLoad = opts.onSaveLoad || (() => {});
    this.onToggleMute = opts.onToggleMute || (() => {});
    this.onToggleFps = opts.onToggleFps || (() => {});
    this.onToggleLayout = opts.onToggleLayout || (() => {});
    this.onMenu = opts.onMenu || (() => {});

    this.layout(scene.scale.width, scene.scale.height, this.layoutMode);
    scene.add.existing(this);
  }

  static getHeightForSize(w, h, layoutMode = 'auto') {
    if (isVerticalLayout(w, h, layoutMode)) return 156;
    return h < 500 ? 92 : 108;
  }

  getHeight() {
    return this.toolbarHeight;
  }

  layout(screenW, screenH, layoutMode = this.layoutMode) {
    this.layoutMode = layoutMode;
    this.removeAll(true);
    this.elementButtons = [];
    this.categoryButtons = {};
    this.speedButtons = {};

    const isVertical = isVerticalLayout(screenW, screenH, layoutMode);
    this.toolbarHeight = Toolbar.getHeightForSize(screenW, screenH, layoutMode);
    this.y = screenH - this.toolbarHeight;
    this.x = 0;

    // Backdrop that blocks world painting underneath
    const bg = this.scene.add.rectangle(screenW / 2, this.toolbarHeight / 2, screenW, this.toolbarHeight, 0x0b101b, 0.94);
    bg.setStrokeStyle(1, 0x1f2937);
    bg.setInteractive();
    bg.on('pointerdown', (p) => p.event?.stopPropagation?.());
    this.add(bg);

    if (isVertical) {
      this._buildMobileLayout(screenW);
    } else {
      this._buildDesktopLayout(screenW, screenH);
    }

    this.setSpeedActive(this.currentSpeed);
    this.setMuteLabel(this.isMuted);
  }

  _buildDesktopLayout(w, h) {
    const compactH = h < 500;
    const topRowY = compactH ? 16 : 18;
    const topRowContainer = this.scene.add.container(0, topRowY);
    this.add(topRowContainer);

    // Row 1: Categories + Brush + Speed + Utils (horizontally scrollable if w < 1220)
    let tabX = 50;
    if (!this.isScenario) {
      for (const cat of CATEGORIES) {
        const btn = new UIButton(this.scene, tabX, 0, 82, 26, cat, {
          fontSize: '12px',
          onClick: () => this.setCategory(cat)
        });
        this.categoryButtons[cat] = btn;
        topRowContainer.add(btn);
        tabX += 86;
      }
    } else {
      const lbl = this.scene.add.text(14, 0, 'TOOLS:', {
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#9ca3af'
      }).setOrigin(0, 0.5);
      topRowContainer.add(lbl);
      tabX = 80;
    }

    // Brush
    this.brushText = this.scene.add.text(Math.max(tabX + 8, w >= 1220 ? 580 : tabX + 8), 0, `Brush: ${this.currentBrush}`, {
      fontSize: '12px',
      color: '#e5e7eb'
    }).setOrigin(0, 0.5);
    topRowContainer.add(this.brushText);

    this.brushSlider = new UISlider(
      this.scene,
      this.brushText.x + 114,
      0,
      90,
      CONFIG.MIN_BRUSH_SIZE,
      CONFIG.MAX_BRUSH_SIZE,
      this.currentBrush,
      (val) => {
        this.currentBrush = val;
        this.brushText.setText(`Brush: ${val}`);
        this.onBrushSizeChange(val);
      }
    );
    topRowContainer.add(this.brushSlider);

    // Speed buttons
    const speeds = [
      { label: 'II', val: 0 },
      { label: '0.5x', val: 0.5 },
      { label: '1x', val: 1 },
      { label: '2x', val: 2 }
    ];
    let sx = this.brushSlider.x + 76;
    for (const sp of speeds) {
      const btn = new UIButton(this.scene, sx, 0, 38, 26, sp.label, {
        fontSize: '11px',
        onClick: () => {
          this.setSpeedActive(sp.val);
          this.onSpeedChange(sp.val);
        }
      });
      this.speedButtons[sp.val] = btn;
      topRowContainer.add(btn);
      sx += 42;
    }

    // Utility buttons
    const viewLbl = this.layoutMode === 'auto' ? 'Auto' : (this.layoutMode === 'horizontal' ? 'Horiz' : 'Vert');
    const utilBtns = [
      { label: 'Undo', w: 46, cb: () => this.onUndo() },
      ...(!this.isScenario ? [
        { label: 'Clear', w: 46, cb: () => this.onClear() },
        { label: 'Save', w: 46, cb: () => this.onSaveLoad() }
      ] : []),
      { label: 'Mute', w: 46, cb: () => this.onToggleMute(), isMute: true },
      { label: 'FPS', w: 38, cb: () => this.onToggleFps() },
      { label: viewLbl, w: 46, cb: () => this.onToggleLayout() },
      { label: 'Menu', w: 48, cb: () => this.onMenu() }
    ];

    let totalUtilW = utilBtns.reduce((acc, u) => acc + u.w + 4, 0);
    let ux = Math.max(sx + 10, w - totalUtilW - 8);
    for (const u of utilBtns) {
      const btn = new UIButton(this.scene, ux + u.w / 2, 0, u.w, 26, u.label, {
        fontSize: '11px',
        onClick: u.cb
      });
      if (u.isMute) this.muteBtn = btn;
      topRowContainer.add(btn);
      ux += u.w + 4;
    }
    topRowContainer.contentWidth = ux + 10;
    this._setupHorizontalScroll(topRowContainer, w, 0, 34);

    // Row 2: Scrollable Element Palette
    this.paletteY = compactH ? 60 : 68;
    this.paletteContainer = this.scene.add.container(0, this.paletteY);
    this.add(this.paletteContainer);
    this._setupHorizontalScroll(this.paletteContainer, w, 36, this.toolbarHeight);

    if (this.isScenario) this._renderAllowedPalette(w);
    else this.setCategory(this.activeCategory);
  }

  _buildMobileLayout(w) {
    // Row 1 (y=22): Categories (horizontally scrollable if needed)
    if (!this.isScenario) {
      this.catContainer = this.scene.add.container(0, 22);
      this.add(this.catContainer);
      let cx = 50;
      for (const cat of CATEGORIES) {
        const btn = new UIButton(this.scene, cx, 0, 86, 32, cat, {
          fontSize: '12px',
          onClick: () => this.setCategory(cat)
        });
        this.categoryButtons[cat] = btn;
        this.catContainer.add(btn);
        cx += 92;
      }
      this.catContainer.contentWidth = cx;
      this._setupHorizontalScroll(this.catContainer, w, 6, 38);
    } else {
      const lbl = this.scene.add.text(12, 22, 'ALLOWED TOOLS:', {
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#9ca3af'
      }).setOrigin(0, 0.5);
      this.add(lbl);
    }

    // Row 2 (y=70): Element Palette (horizontally swipeable)
    this.paletteY = 70;
    this.paletteContainer = this.scene.add.container(0, this.paletteY);
    this.add(this.paletteContainer);
    this._setupHorizontalScroll(this.paletteContainer, w, 44, 96);

    if (this.isScenario) this._renderAllowedPalette(w);
    else this.setCategory(this.activeCategory);

    // Row 3 (y=124): Brush + Speed + Compact Actions (horizontally scrollable if < 520px)
    const ctrlContainer = this.scene.add.container(0, 124);
    this.add(ctrlContainer);

    this.brushText = this.scene.add.text(10, 0, `B:${this.currentBrush}`, {
      fontSize: '12px',
      color: '#e5e7eb'
    }).setOrigin(0, 0.5);
    ctrlContainer.add(this.brushText);

    this.brushSlider = new UISlider(
      this.scene,
      92,
      0,
      78,
      CONFIG.MIN_BRUSH_SIZE,
      CONFIG.MAX_BRUSH_SIZE,
      this.currentBrush,
      (val) => {
        this.currentBrush = val;
        this.brushText.setText(`B:${val}`);
        this.onBrushSizeChange(val);
      }
    );
    ctrlContainer.add(this.brushSlider);

    let bx = 166;
    const speeds = [
      { label: 'II', val: 0 },
      { label: '1x', val: 1 },
      { label: '2x', val: 2 }
    ];
    for (const sp of speeds) {
      const btn = new UIButton(this.scene, bx, 0, 36, 34, sp.label, {
        fontSize: '12px',
        onClick: () => {
          this.setSpeedActive(sp.val);
          this.onSpeedChange(sp.val);
        }
      });
      this.speedButtons[sp.val] = btn;
      ctrlContainer.add(btn);
      bx += 40;
    }

    const viewLbl = this.layoutMode === 'auto' ? 'Auto' : (this.layoutMode === 'horizontal' ? 'Horiz' : 'Vert');
    const utilBtns = [
      { label: 'Undo', w: 46, cb: () => this.onUndo() },
      ...(!this.isScenario ? [
        { label: 'Clear', w: 46, cb: () => this.onClear() },
        { label: 'Save', w: 46, cb: () => this.onSaveLoad() }
      ] : []),
      { label: 'Mute', w: 46, cb: () => this.onToggleMute(), isMute: true },
      { label: viewLbl, w: 46, cb: () => this.onToggleLayout() },
      { label: 'Menu', w: 48, cb: () => this.onMenu() }
    ];

    for (const u of utilBtns) {
      const btn = new UIButton(this.scene, bx + u.w / 2 - 18, 0, u.w, 34, u.label, {
        fontSize: '11px',
        onClick: u.cb
      });
      if (u.isMute) this.muteBtn = btn;
      ctrlContainer.add(btn);
      bx += u.w + 4;
    }

    ctrlContainer.contentWidth = bx + 12;
    this._setupHorizontalScroll(ctrlContainer, w, 102, 150);
  }

  _setupHorizontalScroll(container, screenW, minY, maxY) {
    let dragging = false;
    let startX = 0;
    let startContainerX = 0;

    this.scene.input.on('pointerdown', (p) => {
      const localY = p.y - this.y;
      if (localY >= minY && localY <= maxY) {
        dragging = true;
        startX = p.x;
        startContainerX = container.x;
      }
    });
    this.scene.input.on('pointermove', (p) => {
      if (!dragging || !p.isDown) return;
      const contentW = container.contentWidth || 0;
      if (contentW <= screenW) return;
      const minX = screenW - contentW - 16;
      const dx = p.x - startX;
      container.x = Phaser.Math.Clamp(startContainerX + dx, minX, 0);
    });
    this.scene.input.on('pointerup', () => {
      dragging = false;
    });
  }

  setCategory(cat) {
    this.activeCategory = cat;
    for (const [k, btn] of Object.entries(this.categoryButtons)) {
      btn.setActive(k === cat);
    }
    const items = ElementRegistry.getByCategory(cat);
    this._renderPaletteItems(items);
  }

  _renderAllowedPalette() {
    const items = ElementRegistry.placeableElements.filter((e) => this.allowedSet.has(e.id));
    this._renderPaletteItems(items);
  }

  _renderPaletteItems(items) {
    this.paletteContainer.removeAll(true);
    this.paletteContainer.x = 0;
    this.elementButtons = [];

    const isVertical = isVerticalLayout(this.scene.scale.width, this.scene.scale.height, this.layoutMode);
    const btnW = isVertical ? 96 : 104;
    const btnH = this.scene.scale.height < 500 && !isVertical ? 38 : 44;
    const spacing = btnW + 8;

    let x = btnW / 2 + 10;
    for (const el of items) {
      const hexColor = (el.color[0] << 16) | (el.color[1] << 8) | el.color[2];
      const btn = new UIButton(this.scene, x, 0, btnW, btnH, el.name, {
        fontSize: isVertical ? '12px' : '13px',
        swatchColor: hexColor,
        onClick: () => {
          this.selectElement(el.id);
        }
      });
      btn.elemId = el.id;
      btn.setActive(el.id === this.selectedElement);
      this.paletteContainer.add(btn);
      this.elementButtons.push(btn);
      x += spacing;
    }
    this.paletteContainer.contentWidth = x;
  }

  selectElement(elemId) {
    this.selectedElement = elemId;
    for (const btn of this.elementButtons) {
      btn.setActive(btn.elemId === elemId);
    }
    this.onSelectElement(elemId);
  }

  setSpeedActive(val) {
    this.currentSpeed = val;
    for (const [k, btn] of Object.entries(this.speedButtons)) {
      btn.setActive(Number(k) === val);
    }
  }

  setBrushSize(val) {
    this.currentBrush = val;
    if (this.brushSlider) this.brushSlider.setValue(val);
    if (this.brushText) {
      const prefix = isVerticalLayout(this.scene.scale.width, this.scene.scale.height, this.layoutMode) ? 'B:' : 'Brush: ';
      this.brushText.setText(`${prefix}${val}`);
    }
  }

  setMuteLabel(muted) {
    this.isMuted = muted;
    if (this.muteBtn) {
      this.muteBtn.setLabel(muted ? 'Unmute' : 'Mute');
      this.muteBtn.setActive(muted);
    }
  }
}
