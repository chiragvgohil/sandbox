import { UIButton } from '../ui/Button.js';
import { SaveManager, isVerticalLayout } from '../systems/SaveManager.js';
import { AudioManager } from '../systems/AudioManager.js';

const LAYOUT_MODES = ['auto', 'horizontal', 'vertical'];
const LAYOUT_LABELS = { auto: 'Auto', horizontal: 'Horiz', vertical: 'Vert' };

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create() {
    this._renderLayout();
    this._onResize = () => this._renderLayout();
    this.scale.on('resize', this._onResize);
    this.events.once('shutdown', () => this.scale.off('resize', this._onResize));
  }

  _renderLayout() {
    this.children.removeAll(true);
    const w = this.scale.width;
    const h = this.scale.height;
    const settings = SaveManager.getSettings();
    const isNarrow = isVerticalLayout(w, h, settings.layoutMode) || w < 600;

    // Subtle decorative background grid
    const gfx = this.add.graphics();
    gfx.lineStyle(1, 0x1e293b, 0.45);
    for (let x = 0; x < w; x += 32) gfx.lineBetween(x, 0, x, h);
    for (let y = 0; y < h; y += 32) gfx.lineBetween(0, y, w, y);

    const titleSize = Math.min(52, Math.max(26, Math.floor(w * 0.075)));
    const topY = Math.max(70, h * 0.16);

    this.add.text(w / 2, topY, 'SANDBOX SURVIVORS', {
      fontSize: `${titleSize}px`,
      fontStyle: 'bold',
      color: '#f9fafb'
    }).setOrigin(0.5);

    this.add.text(w / 2, topY + (isNarrow ? 34 : 52), 'Spawn. React. Survive.', {
      fontSize: isNarrow ? '16px' : '20px',
      color: '#60a5fa',
      fontStyle: 'italic'
    }).setOrigin(0.5);

    const btnW = Math.min(280, w - 48);
    const btnY1 = topY + (isNarrow ? 96 : 150);

    const sandboxBtn = new UIButton(this, w / 2, btnY1, btnW, 52, 'Sandbox Mode', {
      fontSize: '18px',
      bold: true,
      bgColor: 0x2563eb,
      hoverColor: 0x1d4ed8,
      onClick: () => this.scene.start('SandboxScene')
    });
    this.add.existing(sandboxBtn);

    const scenarioBtn = new UIButton(this, w / 2, btnY1 + 70, btnW, 52, 'Survival Scenarios', {
      fontSize: '18px',
      bold: true,
      bgColor: 0x059669,
      hoverColor: 0x047857,
      onClick: () => this.scene.start('ScenarioSelectScene')
    });
    this.add.existing(scenarioBtn);

    // Settings panel
    const panelW = Math.min(520, w - 24);
    const panelY = Math.min(h - 105, btnY1 + 190);
    const panel = this.add.rectangle(w / 2, panelY, panelW, 130, 0x111827, 0.9);
    panel.setStrokeStyle(1.5, 0x374151);

    this.add.text(w / 2, panelY - 42, 'SETTINGS', {
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#9ca3af'
    }).setOrigin(0.5);

    const sBtnW = Math.floor((panelW - 50) / 4);
    const sSpacing = sBtnW + 8;
    const sStartX = w / 2 - 1.5 * sSpacing;

    const ghostBtn = new UIButton(this, sStartX, panelY + 10, sBtnW, 40, `Ghosts: ${settings.ghostEffect ? 'ON' : 'OFF'}`, {
      fontSize: isNarrow ? '10px' : '12px',
      onClick: () => {
        settings.ghostEffect = !settings.ghostEffect;
        SaveManager.saveSettings(settings);
        ghostBtn.setLabel(`Ghosts: ${settings.ghostEffect ? 'ON' : 'OFF'}`);
      }
    });
    this.add.existing(ghostBtn);

    const muteBtn = new UIButton(this, sStartX + sSpacing, panelY + 10, sBtnW, 40, `Sound: ${settings.muted ? 'OFF' : 'ON'}`, {
      fontSize: isNarrow ? '10px' : '12px',
      onClick: () => {
        settings.muted = !settings.muted;
        AudioManager.setMuted(settings.muted);
        SaveManager.saveSettings(settings);
        muteBtn.setLabel(`Sound: ${settings.muted ? 'OFF' : 'ON'}`);
      }
    });
    this.add.existing(muteBtn);

    const fpsBtn = new UIButton(this, sStartX + sSpacing * 2, panelY + 10, sBtnW, 40, `FPS: ${settings.showFps ? 'ON' : 'OFF'}`, {
      fontSize: isNarrow ? '10px' : '12px',
      onClick: () => {
        settings.showFps = !settings.showFps;
        SaveManager.saveSettings(settings);
        fpsBtn.setLabel(`FPS: ${settings.showFps ? 'ON' : 'OFF'}`);
      }
    });
    this.add.existing(fpsBtn);

    const layoutBtn = new UIButton(this, sStartX + sSpacing * 3, panelY + 10, sBtnW, 40, `View: ${LAYOUT_LABELS[settings.layoutMode] || 'Auto'}`, {
      fontSize: isNarrow ? '10px' : '12px',
      onClick: () => {
        const idx = (LAYOUT_MODES.indexOf(settings.layoutMode) + 1) % LAYOUT_MODES.length;
        settings.layoutMode = LAYOUT_MODES[idx];
        SaveManager.saveSettings(settings);
        this._renderLayout();
      }
    });
    this.add.existing(layoutBtn);

    const hint = isNarrow
      ? 'Touch drag to paint • Two fingers to zoom'
      : 'Drag to paint • Right-click to erase • Shift+Drag for lines • +/- for brush size';
    this.add.text(w / 2, h - 22, hint, {
      fontSize: isNarrow ? '11px' : '13px',
      color: '#6b7280'
    }).setOrigin(0.5);
  }
}
