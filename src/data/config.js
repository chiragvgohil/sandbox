export const CONFIG = {
  GAME_WIDTH: 1280,
  GAME_HEIGHT: 720,
  GRID_WIDTH: 320,
  GRID_HEIGHT: 180,
  CELL_SCALE: 4, // 320 * 4 = 1280, 180 * 4 = 720
  CHUNK_SIZE: 16,
  FIXED_DT: 1 / 60,
  MAX_STEPS_PER_FRAME: 4,

  // Temperature scale (0..255 Uint8)
  TEMP_MIN: 0,
  TEMP_FREEZE: 95,
  TEMP_AMBIENT: 128,
  TEMP_WARM: 170,
  TEMP_HOT: 205,
  TEMP_EXTREME: 235,
  TEMP_MAX: 255,

  // Brush defaults
  DEFAULT_BRUSH_SIZE: 5,
  MIN_BRUSH_SIZE: 1,
  MAX_BRUSH_SIZE: 24,
  MAX_UNDO_SNAPSHOTS: 12,

  // People limits
  MAX_PEOPLE: 200,

  // Storage keys
  STORAGE_KEY_WORLDS: 'sandbox_survivors_worlds_v1',
  STORAGE_KEY_STARS: 'sandbox_survivors_stars_v1',
  STORAGE_KEY_SETTINGS: 'sandbox_survivors_settings_v1'
};
