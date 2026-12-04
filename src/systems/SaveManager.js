import { CONFIG } from '../data/config.js';

const DEFAULT_SETTINGS = {
  muted: false,
  ghostEffect: true,
  showFps: false,
  layoutMode: 'auto' // 'auto' | 'horizontal' | 'vertical'
};

export function isVerticalLayout(w, h, layoutMode = 'auto') {
  if (layoutMode === 'horizontal') return false;
  if (layoutMode === 'vertical') return true;
  return h > w;
}

/**
 * Handles localStorage persistence for settings, scenario stars, and saved worlds.
 * All storage access is wrapped in try/catch for private browsing / quota safety.
 */
export const SaveManager = {
  getSettings() {
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_KEY_SETTINGS);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  },

  saveSettings(settings) {
    try {
      localStorage.setItem(CONFIG.STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  },

  getScenarioStars() {
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_KEY_STARS);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  },

  saveScenarioStar(scenarioId, stars) {
    try {
      const all = this.getScenarioStars();
      all[scenarioId] = Math.max(all[scenarioId] || 0, stars);
      localStorage.setItem(CONFIG.STORAGE_KEY_STARS, JSON.stringify(all));
    } catch {
      // Ignore storage errors
    }
  },

  saveWorld(slotName, worldCode) {
    try {
      const worlds = this.listWorlds();
      worlds[slotName] = { code: worldCode, savedAt: Date.now() };
      localStorage.setItem(CONFIG.STORAGE_KEY_WORLDS, JSON.stringify(worlds));
      return true;
    } catch {
      return false;
    }
  },

  loadWorld(slotName) {
    try {
      const worlds = this.listWorlds();
      return worlds[slotName]?.code || null;
    } catch {
      return null;
    }
  },

  listWorlds() {
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_KEY_WORLDS);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }
};
