import { SaveManager } from '../systems/SaveManager.js';
import { AudioManager } from '../systems/AudioManager.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create() {
    const w = this.scale.width;
    const h = this.scale.height;

    this.add.text(w / 2, h / 2 - 40, 'SANDBOX SURVIVORS', {
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#f9fafb'
    }).setOrigin(0.5);

    const barBg = this.add.rectangle(w / 2, h / 2 + 20, 320, 14, 0x1f2937);
    barBg.setStrokeStyle(1, 0x374151);
    const barFill = this.add.rectangle(w / 2 - 158, h / 2 + 20, 4, 10, 0x3b82f6).setOrigin(0, 0.5);

    const settings = SaveManager.getSettings();
    AudioManager.setMuted(settings.muted);

    this.tweens.add({
      targets: barFill,
      width: 316,
      duration: 280,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.scene.start('MenuScene');
      }
    });
  }
}
