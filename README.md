# Sandbox Survivors

**Spawn. React. Survive.**

A 2D falling-sand cellular automata sandbox and survival simulation built with **JavaScript**, **Phaser 3**, and **Vite**. Runs smoothly on desktop and mobile browsers with zero external image or audio assets.

## Controls
- **Left-click / Touch drag**: Paint selected element or spawn villagers
- **Right-click**: Erase cells
- **Shift + Drag**: Draw straight lines
- **Two-finger pinch**: Zoom in/out on touch devices
- **`+` / `-` or `[` / `]`**: Adjust brush size
- **`Space`**: Pause / Resume simulation
- **Toolbar**: Switch element categories (`Powders`, `Liquids`, `Gases`, `Solids`, `Tools`, `People`), adjust speed (`II`, `0.5x`, `1x`, `2x`), Undo, Clear, Save/Load/Export code, Mute, FPS counter

## Project Structure
```
src/
  main.js                 # Phaser 3 entry point (1280x720, Scale.FIT, pixelArt)
  data/
    config.js             # Grid dimensions, thermal thresholds, brush & storage config
    elements.js           # Data-driven element definitions
    reactions.js          # Pairwise reaction rules
    scenarios.js          # Handcrafted survival scenarios
  sim/
    ElementRegistry.js    # Flat typed-array lookup tables for O(1) hot-loop access
    ChunkManager.js       # 16x16 dirty-chunk tracking to skip sleeping regions
    World.js              # Cellular automata engine, ImageData rendering, RLE export/import
  entities/
    Person.js             # Code-generated pixel-art villager, vitals, physics & ghost effect
  ai/
    PersonAI.js           # Finite-state machine (Idle, Walk, Swim, Climb, Flee, Panic, Rescue, etc.)
    SafetyMap.js          # Local sampling-based threat & safety evaluator
  systems/
    AudioManager.js       # Procedural WebAudio SFX (sizzle, splash, explosion, chimes)
    SaveManager.js        # localStorage persistence (wrapped in try/catch)
  ui/
    Button.js, Slider.js, Popup.js, Toolbar.js
  scenes/
    BootScene.js, MenuScene.js, SandboxScene.js,
    ScenarioSelectScene.js, ScenarioScene.js, ResultScene.js
```

## How to Add a New Element or Reaction
1. **Add an ID** in `ELEM` inside `src/data/elements.js` (keep grid element IDs `< 32`, or increase `MAX_GRID_ELEM` in `src/sim/ElementRegistry.js`).
2. **Add the element definition** object to `ELEMENTS` in `src/data/elements.js` with `id`, `name`, `category`, `state`, `color`, `variance`, `density`, and optional thermal thresholds (`meltTemp`, `boilTemp`, `freezeTemp`, `life`, etc.).
3. **Add reactions** to `REACTIONS` in `src/data/reactions.js` specifying `{ a, b, aTo, bTo, prob, explode, sound, symmetric }`.

## How to Add a New Scenario
Add a new entry to `SCENARIOS` in `src/data/scenarios.js` with `id`, `name`, `objectiveText`, `duration`, `targetSurvivors`, `totalPeople`, `allowedElements`, `budget`, `build(world, people)`, and optional `onTick(world, elapsed, dt)`.

## Performance Tuning
- **Grid resolution**: Adjust `GRID_WIDTH` / `GRID_HEIGHT` and `CELL_SCALE` in `src/data/config.js` (keep `GRID_WIDTH * CELL_SCALE = 1280` and `GRID_HEIGHT * CELL_SCALE = 720`).
- **Chunk size**: `CHUNK_SIZE` (`16` by default) controls dirty-region granularity in `ChunkManager.js`.
- **Simulation cap**: `MAX_STEPS_PER_FRAME` (`4`) prevents spiral-of-death on slow devices.

## Development & Build
```bash
npm install
npm run dev      # Start Vite dev server
npm run build    # Production build in dist/ with relative paths
```
