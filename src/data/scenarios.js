import { ELEM } from './elements.js';
import { CONFIG } from './config.js';
import { Person } from '../entities/Person.js';

function fillRect(world, x0, y0, x1, y1, elemId) {
  for (let y = Math.max(0, y0); y <= Math.min(world.height - 1, y1); y++) {
    for (let x = Math.max(0, x0); x <= Math.min(world.width - 1, x1); x++) {
      world.setCell(x, y, elemId);
    }
  }
}

/**
 * Data-driven Survival Scenarios.
 * Adding a new scenario only requires adding an entry here.
 */
export const SCENARIOS = [
  {
    id: 'flood',
    name: 'Flood',
    subtitle: 'Dam the rising lake',
    description: 'A mountain lake is overflowing above the valley village. Build walls or dig drainage channels to save the villagers!',
    objectiveText: 'Keep at least 4 of 6 villagers alive for 45s',
    duration: 45,
    targetSurvivors: 4,
    totalPeople: 6,
    ambientTemp: CONFIG.TEMP_AMBIENT,
    allowedElements: [ELEM.STONE, ELEM.DIRT, ELEM.SAND, ELEM.TOOL_ERASER],
    budget: 2800,
    build(world, people) {
      // Valley floor
      fillRect(world, 0, 158, 319, 179, ELEM.STONE);
      fillRect(world, 0, 152, 319, 157, ELEM.DIRT);
      // Mountain reservoir on the left
      fillRect(world, 0, 60, 105, 157, ELEM.STONE);
      fillRect(world, 10, 40, 95, 105, ELEM.EMPTY); // Basin
      fillRect(world, 10, 58, 95, 105, ELEM.WATER); // Initial lake
      // Weak dirt lip holding water back
      fillRect(world, 96, 55, 105, 90, ELEM.DIRT);
      // Village huts on the right
      fillRect(world, 170, 140, 190, 142, ELEM.WOOD);
      fillRect(world, 225, 140, 245, 142, ELEM.WOOD);

      const spawns = [155, 175, 195, 215, 235, 260];
      for (const sx of spawns) {
        people.push(new Person(sx, 150));
      }
    },
    onTick(world, elapsed) {
      // Continuous water inflow into the upper lake
      if (elapsed < 40 && Math.random() < 0.75) {
        world.paintCircle(28, 36, 3, ELEM.WATER, false);
      }
    }
  },
  {
    id: 'wildfire',
    name: 'Wildfire',
    subtitle: 'Stop the forest blaze',
    description: 'A wildfire is racing through the dry woods toward the villagers. Cut a firebreak or douse the flames with water!',
    objectiveText: 'Keep at least 4 of 6 villagers alive for 45s',
    duration: 45,
    targetSurvivors: 4,
    totalPeople: 6,
    ambientTemp: CONFIG.TEMP_AMBIENT,
    allowedElements: [ELEM.WATER, ELEM.DIRT, ELEM.STONE, ELEM.TOOL_ERASER],
    budget: 2600,
    build(world, people) {
      fillRect(world, 0, 158, 319, 179, ELEM.STONE);
      fillRect(world, 0, 150, 319, 157, ELEM.DIRT);

      // Forest trees across the map
      for (let tx = 20; tx <= 210; tx += 18) {
        fillRect(world, tx, 128, tx + 3, 149, ELEM.WOOD);
        fillRect(world, tx - 5, 114, tx + 8, 127, ELEM.PLANT);
      }
      // Dense brush
      fillRect(world, 15, 146, 215, 149, ELEM.PLANT);

      // Initial fire on the far left
      world.paintCircle(22, 125, 6, ELEM.FIRE, false);
      world.paintCircle(35, 138, 5, ELEM.FIRE, false);

      // Villagers on the right
      const spawns = [235, 248, 262, 276, 290, 302];
      for (const sx of spawns) {
        people.push(new Person(sx, 148));
      }
    },
    onTick(world, elapsed) {
      // Occasional ember gust from the left for first 20s
      if (elapsed < 20 && Math.random() < 0.12) {
        world.setCell(20 + ((Math.random() * 25) | 0), 112, ELEM.FIRE);
      }
    }
  },
  {
    id: 'lava_island',
    name: 'Lava Island',
    subtitle: 'Bridge the molten sea',
    description: 'Villagers are trapped on a small stone island surrounded by lava! Cool the lava with water or build a safe shelter.',
    objectiveText: 'Keep at least 3 of 5 villagers alive for 45s',
    duration: 45,
    targetSurvivors: 3,
    totalPeople: 5,
    ambientTemp: 138,
    allowedElements: [ELEM.WATER, ELEM.STONE, ELEM.METAL, ELEM.TOOL_COOL],
    budget: 2400,
    build(world, people) {
      // Indestructible bedrock
      fillRect(world, 0, 170, 319, 179, ELEM.WALL);
      // Lava sea
      fillRect(world, 0, 145, 319, 169, ELEM.LAVA);
      // Center island
      fillRect(world, 125, 118, 195, 169, ELEM.STONE);
      fillRect(world, 132, 112, 188, 117, ELEM.DIRT);
      // Safe high ledges on far left & right
      fillRect(world, 0, 95, 45, 169, ELEM.STONE);
      fillRect(world, 275, 95, 319, 169, ELEM.STONE);

      const spawns = [142, 152, 160, 170, 180];
      for (const sx of spawns) {
        people.push(new Person(sx, 110));
      }
    },
    onTick(world, elapsed) {
      // Lava rain drops from above
      if (elapsed > 3 && Math.random() < 0.08) {
        const rx = 60 + ((Math.random() * 200) | 0);
        world.paintCircle(rx, 8, 2, ELEM.LAVA, false);
      }
    }
  },
  {
    id: 'cave_in',
    name: 'Cave-In',
    subtitle: 'Rescue the trapped miners',
    description: 'The mine roof is collapsing with falling sand! Dig escape tunnels and shield the villagers before they suffocate.',
    objectiveText: 'Keep at least 4 of 6 villagers alive for 40s',
    duration: 40,
    targetSurvivors: 4,
    totalPeople: 6,
    ambientTemp: CONFIG.TEMP_AMBIENT,
    allowedElements: [ELEM.TOOL_ERASER, ELEM.STONE, ELEM.METAL, ELEM.WOOD],
    budget: 2600,
    build(world, people) {
      // Underground cavern
      fillRect(world, 0, 0, 319, 45, ELEM.SAND);
      fillRect(world, 0, 46, 319, 65, ELEM.DIRT);
      // Cavern walls
      fillRect(world, 0, 66, 319, 179, ELEM.STONE);
      // Hollow pocket for villagers
      fillRect(world, 85, 105, 235, 152, ELEM.EMPTY);
      // Weak dirt ceiling holding back sand
      fillRect(world, 95, 66, 225, 76, ELEM.DIRT);
      // Support pillars
      fillRect(world, 120, 105, 124, 152, ELEM.WOOD);
      fillRect(world, 195, 105, 199, 152, ELEM.WOOD);

      const spawns = [100, 138, 155, 172, 210, 224];
      for (const sx of spawns) {
        people.push(new Person(sx, 150));
      }
    },
    onTick(world, elapsed) {
      // Sand keeps pouring from top cracks
      if (elapsed < 32 && Math.random() < 0.45) {
        const rx = 100 + ((Math.random() * 120) | 0);
        world.paintCircle(rx, 10, 2, ELEM.SAND, false);
      }
      // Breach ceiling around 4s
      if (elapsed > 3 && elapsed < 3.2) {
        world.paintCircle(160, 70, 6, ELEM.EMPTY, true);
      }
    }
  },
  {
    id: 'ice_age',
    name: 'Ice Age',
    subtitle: 'Keep the camp warm',
    description: 'A bitter freeze is sweeping the land. Use controlled fire, wood, and heat to keep the villagers from freezing!',
    objectiveText: 'Keep at least 4 of 6 villagers alive for 45s',
    duration: 45,
    targetSurvivors: 4,
    totalPeople: 6,
    ambientTemp: 72,
    allowedElements: [ELEM.WOOD, ELEM.FIRE, ELEM.TOOL_HEAT, ELEM.STONE],
    budget: 2400,
    build(world, people) {
      world.ambientTemp = 72;
      world.temp.fill(72);

      fillRect(world, 0, 155, 319, 179, ELEM.STONE);
      fillRect(world, 0, 148, 319, 154, ELEM.ICE);
      // Small shelter walls
      fillRect(world, 110, 120, 115, 147, ELEM.STONE);
      fillRect(world, 205, 120, 210, 147, ELEM.STONE);
      fillRect(world, 110, 116, 210, 120, ELEM.WOOD);

      const spawns = [125, 140, 155, 170, 185, 196];
      for (const sx of spawns) {
        people.push(new Person(sx, 146));
      }
    },
    onTick(world, elapsed) {
      // Temperature drops further over time
      world.ambientTemp = Math.max(35, Math.round(72 - elapsed * 0.8));
      if (Math.random() < 0.15) {
        const rx = 20 + ((Math.random() * 280) | 0);
        world.setCell(rx, 5, ELEM.ICE, 30);
      }
    }
  }
];
