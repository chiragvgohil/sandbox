import { SCENARIOS } from '../data/scenarios.js';
import { SaveManager } from '../systems/SaveManager.js';
import { UIButton } from '../ui/Button.js';

export class ScenarioSelectScene extends Phaser.Scene {
  constructor() {
    super('ScenarioSelectScene');
  }

  create() {
    const w = this.scale.width;
    const h = this.scale.height;
    const savedStars = SaveManager.getScenarioStars();

    this.add.text(w / 2, 58, 'SURVIVAL SCENARIOS', {
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#f9fafb'
    }).setOrigin(0.5);

    this.add.text(w / 2, 96, 'Protect the villagers with limited elements before time runs out', {
      fontSize: '15px',
      color: '#9ca3af'
    }).setOrigin(0.5);

    const startY = 175;
    const rowH = 92;

    SCENARIOS.forEach((sc, idx) => {
      const y = startY + idx * rowH;
      const card = this.add.rectangle(w / 2, y, 760, 76, 0x111827, 0.94);
      card.setStrokeStyle(1.5, 0x374151);

      this.add.text(w / 2 - 355, y - 16, `${idx + 1}. ${sc.name}`, {
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#f3f4f6'
      }).setOrigin(0, 0.5);

      this.add.text(w / 2 - 355, y + 12, sc.objectiveText, {
        fontSize: '13px',
        color: '#9ca3af'
      }).setOrigin(0, 0.5);

      const stars = savedStars[sc.id] || 0;
      const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      this.add.text(w / 2 + 165, y, starStr, {
        fontSize: '24px',
        color: stars > 0 ? '#facc15' : '#4b5563'
      }).setOrigin(0.5);

      const playBtn = new UIButton(this, w / 2 + 300, y, 110, 42, 'Play', {
        fontSize: '15px',
        bold: true,
        bgColor: 0x2563eb,
        onClick: () => {
          this.scene.start('ScenarioScene', { scenarioIndex: idx });
        }
      });
      this.add.existing(playBtn);
    });

    const backBtn = new UIButton(this, 84, h - 42, 110, 38, '← Menu', {
      onClick: () => this.scene.start('MenuScene')
    });
    this.add.existing(backBtn);
  }
}
