export type GamePhase = 'title' | 'playing' | 'paused' | 'dead' | 'victory';

export type WeatherType = 'clear' | 'rain' | 'storm' | 'fog' | 'wind';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type TouchControlsMode = 'auto' | 'on' | 'off';

export type ItemCategory = 'resource' | 'consumable' | 'weapon' | 'ammo' | 'building' | 'quest';

export type WeaponKind =
  | 'wooden_axe'
  | 'stone_axe'
  | 'iron_axe'
  | 'stone_pickaxe'
  | 'iron_pickaxe'
  | 'hunting_knife'
  | 'spear'
  | 'stone_spear'
  | 'iron_spear'
  | 'torch'
  | 'bow'
  | 'crossbow'
  | 'pistol'
  | 'rifle'
  | 'shotgun';

export type BuildingKind =
  | 'wooden_foundation'
  | 'wooden_floor'
  | 'wooden_wall'
  | 'window_wall'
  | 'wooden_door'
  | 'wooden_roof'
  | 'stairs'
  | 'pillars'
  | 'wooden_fence'
  | 'watchtower'
  | 'campfire'
  | 'storage_box'
  | 'shelter'
  | 'sleeping_bag'
  | 'workbench'
  | 'water_container'
  | 'bed'
  | 'table'
  | 'lantern'
  | 'cooking_station';

export type BuildingTier = 1 | 2 | 3 | 4;

export interface ItemDefinition {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  stackable: boolean;
  maxStack: number;
  iconKey: string;
  accentColor: string;
  weaponKind?: WeaponKind;
  buildingKind?: BuildingKind;
  buildingGroup?: 'structure' | 'defense' | 'survival' | 'interior';
  maxDurability?: number;
  isFood?: boolean;
  isDrink?: boolean;
  restoreHealth?: number;
  restoreHunger?: number;
  restoreThirst?: number;
  restoreEnergy?: number;
}

export interface InventorySlot {
  itemId: string;
  quantity: number;
  durability?: number;
  maxDurability?: number;
}

export interface WeaponStats {
  kind: WeaponKind;
  itemId: string;
  name: string;
  damage: number;
  range: number;
  cooldown: number;
  isRanged: boolean;
  ammoItemId?: string;
  magSize: number;
  reloadTime: number;
  pellets?: number;
  spread?: number;
  harvestBonus?: number;
  maxDurability?: number;
}

export type CraftingCategory =
  | 'tools'
  | 'weapons'
  | 'building'
  | 'food'
  | 'medical'
  | 'survival'
  | 'interior';

export interface CraftingRecipe {
  id: string;
  outputItemId: string;
  outputQuantity: number;
  category: CraftingCategory;
  craftTime: number; // seconds
  requiresWorkbench: boolean;
  requiresCampfire?: boolean;
  ingredients: { itemId: string; quantity: number }[];
}

export interface CraftingProgressState {
  recipeId: string;
  itemId: string;
  itemName: string;
  progress: number; // 0..1
  remainingSec: number;
}

export interface SurvivalStats {
  health: number;
  maxHealth: number;
  hunger: number;
  thirst: number;
  stamina: number;
  temperature: number; // Celsius, ideal ~36.8
  energy: number;
}

export type TouchLayoutPreset = 'default' | 'claw' | 'left_handed' | 'compact' | 'custom';

export type TouchControlKey =
  | 'joystick'
  | 'attackCluster'
  | 'utilityCluster'
  | 'contextCluster'
  | 'hotbar'
  | 'menuTabs';

export interface TouchElementTransform {
  dx: number;
  dy: number;
  scale: number;
}

export type KeyBindAction =
  | 'moveForward'
  | 'moveBackward'
  | 'moveLeft'
  | 'moveRight'
  | 'jump'
  | 'sprint'
  | 'crouch'
  | 'interact'
  | 'reload'
  | 'aim'
  | 'cycleWeapon'
  | 'eat'
  | 'drink'
  | 'rotateBuild'
  | 'upgradeBuild'
  | 'inventory'
  | 'crafting'
  | 'building'
  | 'map';

export interface ControllerSettings {
  touchPreset: TouchLayoutPreset;
  buttonScale: number;
  joystickScale: number;
  touchOpacity: number;
  aimSensitivity: number;
  invertY: boolean;
  gamepadDeadzone: number;
  touchPositions: Record<TouchControlKey, TouchElementTransform>;
  keyBindings: Record<KeyBindAction, string>;
}

export type ShadowQuality = 'off' | 'low' | 'medium' | 'high';
export type TextureQuality = 'low' | 'medium' | 'high';
export type LanguageCode = 'en' | 'es' | 'bn' | 'hi';
export type TargetFpsMode = 30 | 60 | 0; // 0 = uncapped native refresh

export interface CharacterProfile {
  name: string;
  roleClass: 'ranger' | 'commando' | 'scout' | 'medic';
  outfitColor: string;
  vestColor: string;
  skinColor: string;
  accentColor: string;
}

export interface MultiplayerSessionConfig {
  active: boolean;
  roomCode: string;
  mode: 'host' | 'join';
}

export interface MultiplayerPeerState {
  peerId: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  outfitColor: string;
  health: number;
  updatedAt: number;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  resolutionScale: number; // 0.5 .. 1.25
  shadowQuality: ShadowQuality;
  textureQuality: TextureQuality;
  foliageDensity: number; // 0.25 .. 1.0
  targetFps: TargetFpsMode;
  showFps: boolean;
  language: LanguageCode;
  masterVolume: number;
  sfxVolume: number;
  ambientVolume: number; // Music & Island Ambience
  cameraSensitivity: number;
  touchControls: TouchControlsMode;
  controls: ControllerSettings;
}

export interface PlacedBuildingData {
  id: string;
  kind: BuildingKind;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  tier: BuildingTier; // 1 = Wood, 2 = Reinforced Wood, 3 = Stone, 4 = Reinforced Stone
  hp?: number;
  maxHp?: number;
  isOpen?: boolean; // For doors
  isLit?: boolean; // For lanterns
  storage?: InventorySlot[];
}

export interface UpgradeTargetHud {
  id: string;
  label: string;
  currentTier: BuildingTier;
  nextTier: BuildingTier | null;
  hp: number;
  maxHp: number;
  costLabel: string;
  canAfford: boolean;
}

export type AnimalKind = 'deer' | 'boar' | 'wolf' | 'bear' | 'zombie';

export interface MinimapEntity {
  x: number;
  z: number;
  kind: AnimalKind | 'building' | 'landmark' | 'crate' | 'tree' | 'rock' | 'iron' | 'food' | 'peer';
  label?: string;
}

export interface MysteryProgress {
  blackBoxFound: boolean;
  militaryCipherFound: boolean;
  caveArtifactFound: boolean;
  beaconRepaired: boolean;
}

export interface ResourceCounts {
  wood: number;
  stone: number;
  fiber: number;
  iron: number;
  food: number;
  water: number;
}

export interface TargetNodeHud {
  label: string;
  hp: number;
  maxHp: number;
  kind: 'tree' | 'rock';
}

export interface HudSnapshot {
  stats: SurvivalStats;
  timeOfDay: number; // 0..24
  dayCount: number;
  weather: WeatherType;
  biome: string;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  isSwimming: boolean;
  isCrouching: boolean;
  isClimbing: boolean;
  isSprinting: boolean;
  equippedWeapon: WeaponKind | null;
  equippedDurability: number | null;
  equippedMaxDurability: number | null;
  ammoInMag: Record<WeaponKind, number>;
  isReloading: boolean;
  activeHotbarIndex: number;
  interactPrompt: string | null;
  canChop: boolean;
  canMine: boolean;
  canCollect: boolean;
  canEat: boolean;
  canDrink: boolean;
  targetNode: TargetNodeHud | null;
  resources: ResourceCounts;
  nearWorkbench: boolean;
  nearCampfire: boolean;
  nearWater: boolean;
  buildModeItem: BuildingKind | null;
  canPlaceBuilding: boolean;
  buildDistance: number;
  nearbyUpgradeTarget: UpgradeTargetHud | null;
  craftingActive: CraftingProgressState | null;
  mystery: MysteryProgress;
  exploredLandmarks: string[];
  kills: number;
  minimapEntities: MinimapEntity[];
  activeStorageId: string | null;
  isAiming: boolean;
  hitMarkerTimer: number;
  lastDamageDealt: { amount: number; label: string; isKill: boolean; crit?: boolean } | null;
  targetEnemy: { name: string; hp: number; maxHp: number; kind: AnimalKind } | null;
  fps: number;
  coopCount: number;
}

export interface ResourceNotification {
  id: number;
  text: string;
  tone: 'gain' | 'warn' | 'quest' | 'info';
}

export interface SavedResourceNodeState {
  id: string;
  hp: number;
  respawnTimer: number;
}

export interface SavedDroppedResource {
  id: string;
  itemId: string;
  quantity: number;
  x: number;
  y: number;
  z: number;
}

export interface SaveGameData {
  version: number;
  savedAt: string;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
  };
  stats: SurvivalStats;
  timeOfDay: number;
  dayCount: number;
  weather: WeatherType;
  inventory: (InventorySlot | null)[];
  hotbar: (string | null)[]; // itemIds in slots 0..5
  activeHotbarIndex?: number;
  equippedArmor: boolean;
  ammoInMag: Record<WeaponKind, number>;
  buildings: PlacedBuildingData[];
  mystery: MysteryProgress;
  kills: number;
  lootedCrates: string[];
  searchedHouses?: string[];
  resourceNodes?: SavedResourceNodeState[];
  droppedResources?: SavedDroppedResource[];
}
