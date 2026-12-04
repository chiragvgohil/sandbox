import { UIButton } from './Button.js';

/**
 * Simple centered modal popup overlay for settings, import/export, and confirmations.
 */
export class UIPopup extends Phaser.GameObjects.Container {
  constructor(scene, title, bodyText, buttons = []) {
    super(scene, scene.scale.width / 2, scene.scale.height / 2);
    this.setDepth(200);

    const w = scene.scale.width;
    const h = scene.scale.height;

    const backdrop = scene.add.rectangle(0, 0, w * 2, h * 2, 0x000000, 0.65);
    backdrop.setInteractive();
    this.add(backdrop);

    const boxW = Math.min(480, w - 40);
    const boxH = 240;
    const panel = scene.add.rectangle(0, 0, boxW, boxH, 0x111827, 0.98);
    panel.setStrokeStyle(2, 0x3b82f6);
    this.add(panel);

    const titleTxt = scene.add.text(0, -boxH / 2 + 28, title, {
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#f9fafb'
    }).setOrigin(0.5);
    this.add(titleTxt);

    const bodyTxt = scene.add.text(0, -10, bodyText, {
      fontSize: '14px',
      color: '#d1d5db',
      align: 'center',
      wordWrap: { width: boxW - 44 }
    }).setOrigin(0.5);
    this.add(bodyTxt);

    const btnCount = buttons.length;
    const spacing = 120;
    const startX = -((btnCount - 1) * spacing) / 2;
    buttons.forEach((b, i) => {
      const btn = new UIButton(scene, startX + i * spacing, boxH / 2 - 36, 108, 34, b.label, {
        bgColor: b.primary ? 0x2563eb : 0x374151,
        onClick: () => {
          if (b.onClick) b.onClick();
          this.destroy();
        }
      });
      this.add(btn);
    });

    scene.add.existing(this);
  }
}
