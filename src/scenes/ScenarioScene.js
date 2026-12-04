import { SandboxScene } from './SandboxScene.js';
import { SCENARIOS } from '../data/scenarios.js';
import { PERSON_STATE } from '../ai/PersonAI.js';
import { SaveManager, isVerticalLayout } from '../systems/SaveManager.js';
import { AudioManager } from '../systems/AudioManager.js';
import { CONFIG } from '../data/config.js';

export class ScenarioScene extends SandboxScene {
  constructor() {
    super('ScenarioScene');
  }

  initMode(data) {
    this.scenarioIndex = data?.scenarioIndex ?? 0;
    this.scenario = SCENARIOS[this.scenarioIndex] || SCENARIOS[0];
    this.allowedElements = this.scenario.allowedElements;
    this.selectedElement = this.allowedElements[0];

    this.budgetRemaining = this.scenario.budget;
    this.elapsed = 0;
    this.finished = false;

    this.world.clear(this.scenario.ambientTemp);
    this.scenario.build(this.world, this.people);

    // Scenario objective/timer/budget HUD on top right
    this.scenarioHudText = this.add.text(CONFIG.GAME_WIDTH / 2 + 40, 18, '', {
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#fde047'
    }).setOrigin(0.5).setDepth(95).setScrollFactor(0);

    this._updateScenarioHUD();
  }

  canPaintCells() {
    return !this.finished && this.budgetRemaining > 0;
  }

  onCellsPainted(count) {
    this.budgetRemaining = Math.max(0, this.budgetRemaining - count);
    this._updateScenarioHUD();
  }

  onSimStep(dt) {
    if (this.finished) return;
    this.elapsed += dt;

    if (this.scenario.onTick) {
      this.scenario.onTick(this.world, this.elapsed, dt);
    }

    let alive = 0;
    for (let i = 0; i < this.people.length; i++) {
      if (this.people[i].state !== PERSON_STATE.DEAD) alive++;
    }

    this._updateScenarioHUD();

    // Lose check
    if (alive < this.scenario.targetSurvivors) {
      this._finishScenario(false, alive);
      return;
    }

    // Win check
    if (this.elapsed >= this.scenario.duration) {
      this._finishScenario(true, alive);
    }
  }

  _updateScenarioHUD() {
    if (!this.scenarioHudText) return;
    const timeLeft = Math.max(0, this.scenario.duration - this.elapsed);
    const isVert = isVerticalLayout(this.scale.width, this.scale.height, this.settings?.layoutMode);
    if (isVert || this.scale.width < 900) {
      this.scenarioHudText.setText(
        `${this.scenario.name} | Goal: ${this.scenario.targetSurvivors}+ | ${timeLeft.toFixed(0)}s | Bud: ${this.budgetRemaining}`
      );
    } else {
      this.scenarioHudText.setText(
        `${this.scenario.name}  |  Goal: ${this.scenario.targetSurvivors}+ alive  |  Time: ${timeLeft.toFixed(1)}s  |  Budget: ${this.budgetRemaining}`
      );
    }
  }

  _finishScenario(won, alive) {
    this.finished = true;
    let stars = 0;
    if (won) {
      if (alive >= this.scenario.totalPeople) stars = 3;
      else if (alive >= this.scenario.targetSurvivors + 1) stars = 2;
      else stars = 1;
      SaveManager.saveScenarioStar(this.scenario.id, stars);
      AudioManager.playVictory();
    }

    this.time.delayedCall(600, () => {
      this.scene.start('ResultScene', {
        scenarioIndex: this.scenarioIndex,
        won,
        survivors: alive,
        deaths: this.deadCount,
        elapsed: Math.min(this.elapsed, this.scenario.duration),
        stars
      });
    });
  }
}
