import { SCENARIOS } from '../data/scenarios.js';
import { UIButton } from '../ui/Button.js';

export class ResultScene extends Phaser.Scene {
  constructor() {
    super('ResultScene');
  }

  create(data) {
    const w = this.scale.width;
    const h = this.scale.height;

    const {
      scenarioIndex = 0,
      won = false,
      survivors = 0,
      deaths = 0,
      elapsed = 0,
      stars = 0
    } = data || {};

    const scenario = SCENARIOS[scenarioIndex] || SCENARIOS[0];

    const panel = this.add.rectangle(w / 2, h / 2, 520, 380, 0x111827, 0.96);
    panel.setStrokeStyle(2, won ? 0x10b981 : 0xef4444);

    this.add.text(w / 2, h / 2 - 140, won ? 'SCENARIO COMPLETE!' : 'VILLAGE LOST', {
      fontSize: '34px',
      fontStyle: 'bold',
      color: won ? '#34d399' : '#f87171'
    }).setOrigin(0.5);

    this.add.text(w / 2, h / 2 - 98, scenario.name, {
      fontSize: '18px',
      color: '#9ca3af'
    }).setOrigin(0.5);

    const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    this.add.text(w / 2, h / 2 - 42, starStr, {
      fontSize: '44px',
      color: stars > 0 ? '#facc15' : '#4b5563'
    }).setOrigin(0.5);

    this.add.text(w / 2, h / 2 + 28,
      `Survivors: ${survivors}   |   Deaths: ${deaths}\nTime Survived: ${elapsed.toFixed(1)}s / ${scenario.duration}s`, {
        fontSize: '16px',
        color: '#e5e7eb',
        align: 'center',
        lineSpacing: 8
      }).setOrigin(0.5);

    const retryBtn = new UIButton(this, w / 2 - 140, h / 2 + 125, 120, 44, 'Retry', {
      bgColor: 0x374151,
      onClick: () => this.scene.start('ScenarioScene', { scenarioIndex })
    });
    this.add.existing(retryBtn);

    const hasNext = scenarioIndex + 1 < SCENARIOS.length;
    if (hasNext) {
      const nextBtn = new UIButton(this, w / 2, h / 2 + 125, 130, 44, 'Next', {
        bgColor: won ? 0x059669 : 0x2563eb,
        bold: true,
        onClick: () => this.scene.start('ScenarioScene', { scenarioIndex: scenarioIndex + 1 })
      });
      this.add.existing(nextBtn);
    }

    const menuBtn = new UIButton(this, w / 2 + (hasNext ? 140 : 100), h / 2 + 125, 120, 44, 'Menu', {
      bgColor: 0x1f2937,
      onClick: () => this.scene.start('ScenarioSelectScene')
    });
    this.add.existing(menuBtn);
  }
}
