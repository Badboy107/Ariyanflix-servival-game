import {
  CharacterProfile,
  ControllerSettings,
  GameSettings,
  KeyBindAction,
  SaveGameData,
  TouchControlKey,
  TouchElementTransform,
  TouchLayoutPreset,
} from './types';

const SAVE_KEY = 'ariyan_survival_3d_save_v1';
const SETTINGS_KEY = 'ariyan_survival_3d_settings_v1';
const CHARACTER_KEY = 'ariyan_survival_3d_character_v1';

export const DEFAULT_KEY_BINDINGS: Record<KeyBindAction, string> = {
  moveForward: 'KeyW',
  moveBackward: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  jump: 'Space',
  sprint: 'ShiftLeft',
  crouch: 'KeyC',
  interact: 'KeyE',
  reload: 'KeyR',
  aim: 'KeyV',
  cycleWeapon: 'KeyQ',
  eat: 'KeyF',
  drink: 'KeyG',
  rotateBuild: 'KeyB',
  upgradeBuild: 'KeyU',
  inventory: 'KeyI',
  crafting: 'KeyK',
  building: 'KeyH',
  map: 'KeyM',
};

export function createTouchPresetPositions(
  preset: TouchLayoutPreset
): Record<TouchControlKey, TouchElementTransform> {
  if (preset === 'left_handed') {
    return {
      joystick: { dx: 0, dy: 0, scale: 1 },
      attackCluster: { dx: 0, dy: 0, scale: 1 },
      utilityCluster: { dx: 0, dy: 0, scale: 1 },
      contextCluster: { dx: 0, dy: 0, scale: 1 },
      hotbar: { dx: 0, dy: 0, scale: 1 },
      menuTabs: { dx: 0, dy: 0, scale: 1 },
    };
  }
  if (preset === 'claw') {
    return {
      joystick: { dx: 0, dy: -6, scale: 0.95 },
      attackCluster: { dx: -8, dy: -26, scale: 1.08 },
      utilityCluster: { dx: -12, dy: -16, scale: 1.0 },
      contextCluster: { dx: 0, dy: -12, scale: 0.95 },
      hotbar: { dx: 0, dy: 0, scale: 0.95 },
      menuTabs: { dx: 0, dy: 0, scale: 0.95 },
    };
  }
  if (preset === 'compact') {
    return {
      joystick: { dx: -4, dy: 4, scale: 0.86 },
      attackCluster: { dx: 4, dy: 4, scale: 0.86 },
      utilityCluster: { dx: 4, dy: 4, scale: 0.86 },
      contextCluster: { dx: 0, dy: 4, scale: 0.86 },
      hotbar: { dx: 0, dy: 2, scale: 0.88 },
      menuTabs: { dx: 0, dy: 2, scale: 0.88 },
    };
  }
  return {
    joystick: { dx: 0, dy: 0, scale: 1 },
    attackCluster: { dx: 0, dy: 0, scale: 1 },
    utilityCluster: { dx: 0, dy: 0, scale: 1 },
    contextCluster: { dx: 0, dy: 0, scale: 1 },
    hotbar: { dx: 0, dy: 0, scale: 1 },
    menuTabs: { dx: 0, dy: 0, scale: 1 },
  };
}

export const DEFAULT_CONTROLS: ControllerSettings = {
  touchPreset: 'default',
  buttonScale: 1.0,
  joystickScale: 1.0,
  touchOpacity: 0.92,
  aimSensitivity: 0.75,
  invertY: false,
  gamepadDeadzone: 0.16,
  touchPositions: createTouchPresetPositions('default'),
  keyBindings: { ...DEFAULT_KEY_BINDINGS },
};

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'medium',
  resolutionScale: 1.0,
  shadowQuality: 'medium',
  textureQuality: 'high',
  foliageDensity: 0.75,
  targetFps: 60,
  showFps: false,
  language: 'en',
  masterVolume: 0.75,
  sfxVolume: 0.85,
  ambientVolume: 0.6,
  cameraSensitivity: 1.0,
  touchControls: 'auto',
  controls: DEFAULT_CONTROLS,
};

export const DEFAULT_CHARACTER: CharacterProfile = {
  name: 'ARIYAN',
  roleClass: 'ranger',
  outfitColor: '#2f5a47',
  vestColor: '#334155',
  skinColor: '#f4c8a8',
  accentColor: '#d97706',
};

export function loadCharacterProfile(): CharacterProfile {
  try {
    const raw = localStorage.getItem(CHARACTER_KEY);
    if (!raw) return { ...DEFAULT_CHARACTER };
    return { ...DEFAULT_CHARACTER, ...(JSON.parse(raw) as Partial<CharacterProfile>) };
  } catch {
    return { ...DEFAULT_CHARACTER };
  }
}

export function saveCharacterProfile(profile: CharacterProfile): void {
  try {
    localStorage.setItem(CHARACTER_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SETTINGS,
        controls: {
          ...DEFAULT_CONTROLS,
          touchPositions: createTouchPresetPositions('default'),
          keyBindings: { ...DEFAULT_KEY_BINDINGS },
        },
      };
    }
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const rawCtrl = parsed.controls;
    const basePos = createTouchPresetPositions('default');
    const mergedPositions: Record<TouchControlKey, TouchElementTransform> = {
      joystick: { ...basePos.joystick, ...(rawCtrl?.touchPositions?.joystick ?? {}) },
      attackCluster: { ...basePos.attackCluster, ...(rawCtrl?.touchPositions?.attackCluster ?? {}) },
      utilityCluster: { ...basePos.utilityCluster, ...(rawCtrl?.touchPositions?.utilityCluster ?? {}) },
      contextCluster: { ...basePos.contextCluster, ...(rawCtrl?.touchPositions?.contextCluster ?? {}) },
      hotbar: { ...basePos.hotbar, ...(rawCtrl?.touchPositions?.hotbar ?? {}) },
      menuTabs: { ...basePos.menuTabs, ...(rawCtrl?.touchPositions?.menuTabs ?? {}) },
    };
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      controls: {
        ...DEFAULT_CONTROLS,
        ...(rawCtrl ?? {}),
        touchPositions: mergedPositions,
        keyBindings: { ...DEFAULT_KEY_BINDINGS, ...(rawCtrl?.keyBindings ?? {}) },
      },
    };
  } catch {
    return {
      ...DEFAULT_SETTINGS,
      controls: {
        ...DEFAULT_CONTROLS,
        touchPositions: createTouchPresetPositions('default'),
        keyBindings: { ...DEFAULT_KEY_BINDINGS },
      },
    };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function hasSavedGame(): boolean {
  try {
    return localStorage.getItem(SAVE_KEY) !== null;
  } catch {
    return false;
  }
}

export function loadSavedGame(): SaveGameData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveGameData;
    if (!parsed || typeof parsed.version !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeSavedGame(data: SaveGameData): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}
