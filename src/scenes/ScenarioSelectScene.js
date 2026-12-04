import { SCENARIOS } from '../data/scenarios.js';
import { SaveManager } from '../systems/SaveManager.js';
import { UIButton } from '../ui/Button.js';

export class ScenarioSelectScene extends Phaser.Scene {
  constructor() {
    super('ScenarioSelectScene');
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
    const isNarrow = w < 680;
    const savedStars = SaveManager.getScenarioStars();

    this.add.text(w / 2, isNarrow ? 34 : 52, 'SURVIVAL SCENARIOS', {
      fontSize: isNarrow ? '24px' : '36px',
      fontStyle: 'bold',
      color: '#f9fafb'
    }).setOrigin(0.5);

    this.add.text(w / 2, isNarrow ? 64 : 88, 'Protect the villagers before time runs out', {
      fontSize: isNarrow ? '12px' : '15px',
      color: '#9ca3af'
    }).setOrigin(0.5);

    const cardW = Math.min(760, w - 24);
    const availH = h - (isNarrow ? 150 : 190);
    const rowH = Math.min(92, Math.max(66, Math.floor(availH / SCENARIOS.length)));
    const startY = (isNarrow ? 92 : 128) + rowH / 2;

    SCENARIOS.forEach((sc, idx) => {
      const y = startY + idx * rowH;
      const card = this.add.rectangle(w / 2, y, cardW, rowH - 10, 0x111827, 0.94);
      card.setStrokeStyle(1.5, 0x374151);

      const leftX = w / 2 - cardW / 2 + 14;
      this.add.text(leftX, y - 14, `${idx + 1}. ${sc.name}`, {
        fontSize: isNarrow ? '15px' : '19px',
        fontStyle: 'bold',
        color: '#f3f4f6'
      }).setOrigin(0, 0.5);

      this.add.text(leftX, y + 12, sc.objectiveText, {
        fontSize: isNarrow ? '11px' : '13px',
        color: '#9ca3af',
        wordWrap: { width: cardW - (isNarrow ? 150 : 260) }
      }).setOrigin(0, 0.5);

      const stars = savedStars[sc.id] || 0;
      const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      const starX = isNarrow ? (w / 2 + cardW / 2 - 115) : (w / 2 + cardW / 2 - 190);
      this.add.text(starX, y, starStr, {
        fontSize: isNarrow ? '16px' : '22px',
        color: stars > 0 ? '#facc15' : '#4b5563'
      }).setOrigin(0.5);

      const btnW = isNarrow ? 72 : 106;
      const playBtn = new UIButton(this, w / 2 + cardW / 2 - btnW / 2 - 12, y, btnW, isNarrow ? 34 : 40, 'Play', {
        fontSize: isNarrow ? '13px' : '15px',
        bold: true,
        bgColor: 0x2563eb,
        onClick: () => {
          this.scene.start('ScenarioScene', { scenarioIndex: idx });
        }
      });
      this.add.existing(playBtn);
    });

    const backBtn = new UIButton(this, 74, h - 34, 110, 38, '← Menu', {
      onClick: () => this.scene.start('MenuScene')
    });
    this.add.existing(backBtn);
  }
}
