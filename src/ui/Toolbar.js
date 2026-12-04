import { CATEGORY, ELEM } from '../data/elements.js';
import { CONFIG } from '../data/config.js';
import { ElementRegistry } from '../sim/ElementRegistry.js';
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
 * Bottom HUD toolbar with categorized element palette, brush slider,
 * simulation speed controls, and sandbox actions.
 */
export class Toolbar extends Phaser.GameObjects.Container {
  constructor(scene, opts = {}) {
    super(scene, 0, CONFIG.GAME_HEIGHT - 108);
    this.setDepth(100);
    this.scene = scene;
    this.isScenario = Boolean(opts.allowedElements);
    this.allowedSet = opts.allowedElements ? new Set(opts.allowedElements) : null;

    this.selectedElement = opts.initialElement ?? ELEM.SAND;
    this.activeCategory = CATEGORY.POWDERS;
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
    this.onMenu = opts.onMenu || (() => {});

    this._buildUI(opts);
    scene.add.existing(this);
  }

  _buildUI(opts) {
    const w = CONFIG.GAME_WIDTH;
    // Semi-transparent backdrop
    const bg = this.scene.add.rectangle(w / 2, 54, w, 108, 0x0b101b, 0.9);
    bg.setStrokeStyle(1, 0x1f2937);
    bg.setInteractive(); // Block canvas painting underneath toolbar
    bg.on('pointerdown', (p) => p.event?.stopPropagation?.());
    this.add(bg);

    // --- Top row: Category tabs (in Sandbox) + Speed & Utility controls ---
    let tabX = 56;
    if (!this.isScenario) {
      for (const cat of CATEGORIES) {
        const btn = new UIButton(this.scene, tabX, 18, 86, 26, cat, {
          fontSize: '12px',
          onClick: () => this.setCategory(cat)
        });
        this.categoryButtons[cat] = btn;
        this.add(btn);
        tabX += 90;
      }
    } else {
      const lbl = this.scene.add.text(16, 18, 'ALLOWED TOOLS:', {
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#9ca3af'
      }).setOrigin(0, 0.5);
      this.add(lbl);
    }

    // Brush size label + slider
    this.brushText = this.scene.add.text(628, 18, `Brush: ${opts.brushSize ?? CONFIG.DEFAULT_BRUSH_SIZE}`, {
      fontSize: '12px',
      color: '#e5e7eb'
    }).setOrigin(0, 0.5);
    this.add(this.brushText);

    this.brushSlider = new UISlider(
      this.scene,
      748,
      18,
      100,
      CONFIG.MIN_BRUSH_SIZE,
      CONFIG.MAX_BRUSH_SIZE,
      opts.brushSize ?? CONFIG.DEFAULT_BRUSH_SIZE,
      (val) => {
        this.brushText.setText(`Brush: ${val}`);
        this.onBrushSizeChange(val);
      }
    );
    this.add(this.brushSlider);

    // Speed buttons
    const speeds = [
      { label: 'II', val: 0 },
      { label: '0.5x', val: 0.5 },
      { label: '1x', val: 1 },
      { label: '2x', val: 2 }
    ];
    let sx = 835;
    for (const sp of speeds) {
      const btn = new UIButton(this.scene, sx, 18, 42, 26, sp.label, {
        fontSize: '12px',
        onClick: () => {
          this.setSpeedActive(sp.val);
          this.onSpeedChange(sp.val);
        }
      });
      this.speedButtons[sp.val] = btn;
      this.add(btn);
      sx += 46;
    }
    this.setSpeedActive(1);

    // Utility buttons on top right
    const utilBtns = [
      { label: 'Undo', w: 52, cb: () => this.onUndo() },
      ...(!this.isScenario ? [
        { label: 'Clear', w: 52, cb: () => this.onClear() },
        { label: 'Save/Code', w: 76, cb: () => this.onSaveLoad() }
      ] : []),
      { label: 'Mute', w: 50, cb: () => this.onToggleMute(), isMute: true },
      { label: 'FPS', w: 42, cb: () => this.onToggleFps() },
      { label: 'Menu', w: 54, cb: () => this.onMenu() }
    ];

    let ux = 1030;
    if (this.isScenario) ux = 1090;
    for (const u of utilBtns) {
      const btn = new UIButton(this.scene, ux + u.w / 2, 18, u.w, 26, u.label, {
        fontSize: '11px',
        onClick: u.cb
      });
      if (u.isMute) this.muteBtn = btn;
      this.add(btn);
      ux += u.w + 5;
    }

    // --- Bottom row: Element palette ---
    this.paletteContainer = this.scene.add.container(0, 68);
    this.add(this.paletteContainer);

    if (this.isScenario) {
      this._renderAllowedPalette();
    } else {
      this.setCategory(CATEGORY.POWDERS);
    }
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
    this.elementButtons = [];

    let x = 68;
    const spacing = 114;
    for (const el of items) {
      const hexColor = (el.color[0] << 16) | (el.color[1] << 8) | el.color[2];
      const btn = new UIButton(this.scene, x, 0, 106, 44, el.name, {
        fontSize: '13px',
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
  }

  selectElement(elemId) {
    this.selectedElement = elemId;
    for (const btn of this.elementButtons) {
      btn.setActive(btn.elemId === elemId);
    }
    this.onSelectElement(elemId);
  }

  setSpeedActive(val) {
    for (const [k, btn] of Object.entries(this.speedButtons)) {
      btn.setActive(Number(k) === val);
    }
  }

  setBrushSize(val) {
    this.brushSlider.setValue(val);
    this.brushText.setText(`Brush: ${val}`);
  }

  setMuteLabel(muted) {
    if (this.muteBtn) {
      this.muteBtn.setLabel(muted ? 'Unmute' : 'Mute');
      this.muteBtn.setActive(muted);
    }
  }
}
