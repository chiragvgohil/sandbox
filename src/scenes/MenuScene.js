import { UIButton } from '../ui/Button.js';
import { SaveManager } from '../systems/SaveManager.js';
import { AudioManager } from '../systems/AudioManager.js';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create() {
    const w = this.scale.width;
    const h = this.scale.height;

    // Subtle decorative background grid
    const gfx = this.add.graphics();
    gfx.lineStyle(1, 0x1e293b, 0.45);
    for (let x = 0; x < w; x += 32) gfx.lineBetween(x, 0, x, h);
    for (let y = 0; y < h; y += 32) gfx.lineBetween(0, y, w, y);

    this.add.text(w / 2, 130, 'SANDBOX SURVIVORS', {
      fontSize: '52px',
      fontStyle: 'bold',
      color: '#f9fafb'
    }).setOrigin(0.5);

    this.add.text(w / 2, 185, 'Spawn. React. Survive.', {
      fontSize: '20px',
      color: '#60a5fa',
      fontStyle: 'italic'
    }).setOrigin(0.5);

    // Main menu buttons
    const sandboxBtn = new UIButton(this, w / 2, 290, 280, 56, 'Sandbox Mode', {
      fontSize: '20px',
      bold: true,
      bgColor: 0x2563eb,
      hoverColor: 0x1d4ed8,
      onClick: () => this.scene.start('SandboxScene')
    });
    this.add.existing(sandboxBtn);

    const scenarioBtn = new UIButton(this, w / 2, 366, 280, 56, 'Survival Scenarios', {
      fontSize: '20px',
      bold: true,
      bgColor: 0x059669,
      hoverColor: 0x047857,
      onClick: () => this.scene.start('ScenarioSelectScene')
    });
    this.add.existing(scenarioBtn);

    // Settings panel
    const settings = SaveManager.getSettings();
    const panelY = 515;
    const panel = this.add.rectangle(w / 2, panelY, 440, 150, 0x111827, 0.9);
    panel.setStrokeStyle(1.5, 0x374151);

    this.add.text(w / 2, panelY - 52, 'SETTINGS', {
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#9ca3af'
    }).setOrigin(0.5);

    const ghostBtn = new UIButton(this, w / 2 - 135, panelY + 8, 120, 40, `Ghosts: ${settings.ghostEffect ? 'ON' : 'OFF'}`, {
      fontSize: '13px',
      onClick: () => {
        settings.ghostEffect = !settings.ghostEffect;
        SaveManager.saveSettings(settings);
        ghostBtn.setLabel(`Ghosts: ${settings.ghostEffect ? 'ON' : 'OFF'}`);
      }
    });
    this.add.existing(ghostBtn);

    const muteBtn = new UIButton(this, w / 2, panelY + 8, 120, 40, `Sound: ${settings.muted ? 'OFF' : 'ON'}`, {
      fontSize: '13px',
      onClick: () => {
        settings.muted = !settings.muted;
        AudioManager.setMuted(settings.muted);
        SaveManager.saveSettings(settings);
        muteBtn.setLabel(`Sound: ${settings.muted ? 'OFF' : 'ON'}`);
      }
    });
    this.add.existing(muteBtn);

    const fpsBtn = new UIButton(this, w / 2 + 135, panelY + 8, 120, 40, `FPS: ${settings.showFps ? 'ON' : 'OFF'}`, {
      fontSize: '13px',
      onClick: () => {
        settings.showFps = !settings.showFps;
        SaveManager.saveSettings(settings);
        fpsBtn.setLabel(`FPS: ${settings.showFps ? 'ON' : 'OFF'}`);
      }
    });
    this.add.existing(fpsBtn);

    this.add.text(w / 2, h - 30, 'Drag to paint • Right-click to erase • Shift+Drag for lines • +/- for brush size', {
      fontSize: '13px',
      color: '#6b7280'
    }).setOrigin(0.5);
  }
}
