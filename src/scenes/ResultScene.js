import { SCENARIOS } from '../data/scenarios.js';
import { UIButton } from '../ui/Button.js';

export class ResultScene extends Phaser.Scene {
  constructor() {
    super('ResultScene');
  }

  create(data) {
    this.resultData = data || {};
    this._renderLayout();
    this._onResize = () => this._renderLayout();
    this.scale.on('resize', this._onResize);
    this.events.once('shutdown', () => this.scale.off('resize', this._onResize));
  }

  _renderLayout() {
    this.children.removeAll(true);
    const w = this.scale.width;
    const h = this.scale.height;
    const isNarrow = w < 560;

    const {
      scenarioIndex = 0,
      won = false,
      survivors = 0,
      deaths = 0,
      elapsed = 0,
      stars = 0
    } = this.resultData;

    const scenario = SCENARIOS[scenarioIndex] || SCENARIOS[0];
    const panelW = Math.min(520, w - 24);
    const panelH = Math.min(380, h - 40);

    const panel = this.add.rectangle(w / 2, h / 2, panelW, panelH, 0x111827, 0.96);
    panel.setStrokeStyle(2, won ? 0x10b981 : 0xef4444);

    this.add.text(w / 2, h / 2 - panelH * 0.36, won ? 'SCENARIO COMPLETE!' : 'VILLAGE LOST', {
      fontSize: isNarrow ? '24px' : '32px',
      fontStyle: 'bold',
      color: won ? '#34d399' : '#f87171'
    }).setOrigin(0.5);

    this.add.text(w / 2, h / 2 - panelH * 0.23, scenario.name, {
      fontSize: isNarrow ? '15px' : '18px',
      color: '#9ca3af'
    }).setOrigin(0.5);

    const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    this.add.text(w / 2, h / 2 - panelH * 0.08, starStr, {
      fontSize: isNarrow ? '34px' : '44px',
      color: stars > 0 ? '#facc15' : '#4b5563'
    }).setOrigin(0.5);

    this.add.text(w / 2, h / 2 + panelH * 0.1,
      `Survivors: ${survivors}   |   Deaths: ${deaths}\nTime Survived: ${elapsed.toFixed(1)}s / ${scenario.duration}s`, {
        fontSize: isNarrow ? '14px' : '16px',
        color: '#e5e7eb',
        align: 'center',
        lineSpacing: 8
      }).setOrigin(0.5);

    const hasNext = scenarioIndex + 1 < SCENARIOS.length;
    const btnCount = hasNext ? 3 : 2;
    const btnW = Math.min(126, Math.floor((panelW - 48) / btnCount));
    const spacing = btnW + 12;
    const startX = w / 2 - ((btnCount - 1) * spacing) / 2;
    const btnY = h / 2 + panelH * 0.34;

    const retryBtn = new UIButton(this, startX, btnY, btnW, 44, 'Retry', {
      bgColor: 0x374151,
      onClick: () => this.scene.start('ScenarioScene', { scenarioIndex })
    });
    this.add.existing(retryBtn);

    if (hasNext) {
      const nextBtn = new UIButton(this, startX + spacing, btnY, btnW, 44, 'Next', {
        bgColor: won ? 0x059669 : 0x2563eb,
        bold: true,
        onClick: () => this.scene.start('ScenarioScene', { scenarioIndex: scenarioIndex + 1 })
      });
      this.add.existing(nextBtn);
    }

    const menuBtn = new UIButton(this, startX + (hasNext ? 2 : 1) * spacing, btnY, btnW, 44, 'Menu', {
      bgColor: 0x1f2937,
      onClick: () => this.scene.start('ScenarioSelectScene')
    });
    this.add.existing(menuBtn);
  }
}
