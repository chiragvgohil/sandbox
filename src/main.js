import Phaser from 'phaser';
import { CONFIG } from './data/config.js';
import { BootScene } from './scenes/BootScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { SandboxScene } from './scenes/SandboxScene.js';
import { ScenarioSelectScene } from './scenes/ScenarioSelectScene.js';
import { ScenarioScene } from './scenes/ScenarioScene.js';
import { ResultScene } from './scenes/ResultScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: window.innerWidth,
  height: window.innerHeight,
  backgroundColor: '#0d1117',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: [
    BootScene,
    MenuScene,
    SandboxScene,
    ScenarioSelectScene,
    ScenarioScene,
    ResultScene
  ]
};

new Phaser.Game(config);
