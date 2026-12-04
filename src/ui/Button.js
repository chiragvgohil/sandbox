import { AudioManager } from '../systems/AudioManager.js';

/**
 * Reusable Phaser UI button with hover/press states and optional color swatch.
 */
export class UIButton extends Phaser.GameObjects.Container {
  constructor(scene, x, y, width, height, label, opts = {}) {
    super(scene, x, y);
    this.width = width;
    this.height = height;
    this.bgColor = opts.bgColor ?? 0x1f2937;
    this.hoverColor = opts.hoverColor ?? 0x374151;
    this.activeColor = opts.activeColor ?? 0x2563eb;
    this.borderColor = opts.borderColor ?? 0x4b5563;
    this.isActive = false;
    this.onClick = opts.onClick || null;

    this.bg = scene.add.rectangle(0, 0, width, height, this.bgColor, opts.alpha ?? 0.94);
    this.bg.setStrokeStyle(opts.borderWidth ?? 1.5, this.borderColor);
    this.add(this.bg);

    let textX = 0;
    if (opts.swatchColor !== undefined) {
      this.swatch = scene.add.rectangle(-width / 2 + 12, 0, 10, 10, opts.swatchColor);
      this.swatch.setStrokeStyle(1, 0xffffff, 0.4);
      this.add(this.swatch);
      textX = 6;
    }

    this.labelObj = scene.add.text(textX, 0, label, {
      fontSize: opts.fontSize ?? '13px',
      fontFamily: 'Segoe UI, system-ui, sans-serif',
      color: opts.textColor ?? '#f3f4f6',
      fontStyle: opts.bold ? 'bold' : 'normal'
    }).setOrigin(0.5);
    this.add(this.labelObj);

    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true });

    this.on('pointerover', () => {
      if (!this.isActive) this.bg.setFillStyle(this.hoverColor, opts.alpha ?? 0.94);
    });
    this.on('pointerout', () => {
      this.bg.setFillStyle(this.isActive ? this.activeColor : this.bgColor, opts.alpha ?? 0.94);
    });
    this.on('pointerdown', (pointer) => {
      pointer.event?.stopPropagation?.();
      this.setScale(0.95);
    });
    this.on('pointerup', (pointer) => {
      pointer.event?.stopPropagation?.();
      this.setScale(1);
      if (!opts.silent) AudioManager.playClick();
      if (this.onClick) this.onClick();
    });
  }

  setActive(active) {
    this.isActive = active;
    this.bg.setFillStyle(active ? this.activeColor : this.bgColor, 0.96);
    this.bg.setStrokeStyle(active ? 2 : 1.5, active ? 0x93c5fd : this.borderColor);
  }

  setLabel(text) {
    this.labelObj.setText(text);
  }
}
