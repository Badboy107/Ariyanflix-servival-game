import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  BUILDING_TIER_DURABILITY,
  BUILDING_TIER_NAMES,
  BUILDING_UPGRADE_COSTS,
  CRAFTING_RECIPES,
  ITEMS,
  UPGRADABLE_BUILDINGS,
  WEAPON_STATS,
} from './items';
import {
  applyCharacterProfile,
  createBuildingMesh,
  createCreatureModel,
  createPlayerRig,
  CreatureRig,
  PlayerAttackAnimKind,
  PlayerRig,
  updatePlayerAnimation,
} from './models';
import { loadCharacterProfile, writeSavedGame } from './storage';
import {
  buildTerrainMesh,
  getBiomeAt,
  getTerrainHeight,
  ISLAND_RADIUS,
  isFreshWaterAt,
  LANDMARKS,
  WATER_LEVEL,
} from './terrain';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  AnimalKind,
  BuildingKind,
  BuildingTier,
  CharacterProfile,
  CraftingProgressState,
  GamePhase,
  GameSettings,
  HudSnapshot,
  InventorySlot,
  MinimapEntity,
  MultiplayerPeerState,
  MultiplayerSessionConfig,
  MysteryProgress,
  PlacedBuildingData,
  ResourceNotification,
  SaveGameData,
  TargetNodeHud,
  UpgradeTargetHud,
  WeaponKind,
  WeatherType,
} from './types';
import {
  createDroppedResourceMesh,
  DroppedResource,
  populateWorld,
  ResourceNode,
  WorldObjects,
} from './worldBuilder';

const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _vec3c = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();

interface ActiveCreature {
  id: string;
  kind: AnimalKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  attackDamage: number;
  aggressive: boolean;
  state: 'wander' | 'chase' | 'flee' | 'windup' | 'dead';
  stateTimer: number;
  wanderTargetX: number;
  wanderTargetZ: number;
  attackCooldown: number;
  hitFlashTimer: number;
  hitReactTimer: number;
  deathProgress: number;
  respawnTimer: number;
  rig: CreatureRig;
}

interface ActiveProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  life: number;
  isArrow: boolean;
}

interface PlacedBuildingRuntime {
  data: PlacedBuildingData;
  group: THREE.Group;
  doorPivot?: THREE.Group;
  fireLight?: THREE.PointLight;
  lanternLight?: THREE.PointLight;
  flames?: THREE.Mesh[];
}

interface PooledParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  active: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onInventoryChange: (inventory: (InventorySlot | null)[], hotbar: (string | null)[]) => void;
  onNotification: (notif: ResourceNotification) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onOpenStorage: (buildingId: string, slots: InventorySlot[]) => void;
}

export class SurvivalEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private sound = new SoundEngine();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;

  private textures!: ProceduralTextureSet;
  private world!: WorldObjects;
  private terrainMesh!: THREE.Mesh;
  private terrainMaterial!: THREE.MeshStandardMaterial;
  private waterMesh!: THREE.Mesh;
  private waterMaterial!: THREE.MeshStandardMaterial;
  private skyDome!: THREE.Mesh;
  private skyDomeMat!: THREE.ShaderMaterial;

  // Lighting & Sky
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private starsPoints!: THREE.Points;
  private rainPoints!: THREE.Points;
  private rainPositions!: Float32Array;
  private fog!: THREE.FogExp2;

  // Player
  private playerRig!: PlayerRig;
  private playerPos = new THREE.Vector3(0, 2.2, 476);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI; // Facing island interior
  private isGrounded = true;
  private wasGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private landTimer = 0;
  private isCrouching = false;
  private isSwimming = false;
  private isClimbing = false;
  private footstepTimer = 0;

  // Camera (Over-The-Shoulder Mobile Shooter Style, camYaw=0 looks North behind player)
  private camYaw = 0;
  private camPitch = 0.2;
  private camDistance = 4.35;
  private camActualDist = 4.35;
  private camTargetPos = new THREE.Vector3();
  private camShake = 0;
  private camManualHoldTimer = 0;
  private titleAngle = 0;

  // Combat & Weapons
  private attackCooldown = 0;
  private attackAnimTimer = 0;
  private attackDuration = 0.28;
  private attackKind: PlayerAttackAnimKind = 'melee';
  private muzzleFlashTimer = 0;
  private reloadTimer = 0;
  private reloadDuration = 1.0;
  private equipTimer = 0;
  private playerHitReactTimer = 0;
  private hitMarkerTimer = 0;
  private lastDamageDealt: { amount: number; label: string; isKill: boolean; crit?: boolean } | null = null;
  private lastDamageTimer = 0;
  private targetEnemy: ActiveCreature | null = null;
  private targetEnemyTimer = 0;
  private isAiming = false;
  private hitstopTimer = 0;
  private activeHotbarIndex = 0;
  private ammoInMag: Record<WeaponKind, number> = {
    wooden_axe: 0,
    stone_axe: 0,
    iron_axe: 0,
    stone_pickaxe: 0,
    iron_pickaxe: 0,
    hunting_knife: 0,
    spear: 0,
    stone_spear: 0,
    iron_spear: 0,
    torch: 0,
    bow: 1,
    crossbow: 1,
    pistol: 12,
    rifle: 24,
    shotgun: 6,
  };
  private projectiles: ActiveProjectile[] = [];
  private particlePool: PooledParticle[] = [];
  private particleGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  private particleCap = 64;
  private droppedResources: DroppedResource[] = [];
  private dropSeq = 1;
  private criticalWarnCooldown = 0;

  // Survival & World State
  private phase: GamePhase = 'title';
  private settings: GameSettings;
  private stats: {
    health: number;
    maxHealth: number;
    hunger: number;
    thirst: number;
    stamina: number;
    temperature: number;
    energy: number;
  } = {
    health: 100,
    maxHealth: 100,
    hunger: 100,
    thirst: 100,
    stamina: 100,
    temperature: 36.8,
    energy: 100,
  };
  private timeOfDay = 8.5; // 8:30 AM
  private dayCount = 1;
  private weather: WeatherType = 'clear';
  private weatherTimer = 95;
  private lightningTimer = 0;
  private lightningFlash = 0;
  private kills = 0;
  private mystery: MysteryProgress = {
    blackBoxFound: false,
    militaryCipherFound: false,
    caveArtifactFound: false,
    beaconRepaired: false,
  };
  private exploredLandmarks = new Set<string>(['Flight 404 Crash Beach']);

  // Inventory (30 slots) & Hotbar (6 slots)
  private inventory: (InventorySlot | null)[] = new Array(30).fill(null);
  private hotbar: (string | null)[] = ['stone_axe', null, null, null, null, null];

  // Building & Timed Crafting System
  private buildings: PlacedBuildingRuntime[] = [];
  private buildModeItem: BuildingKind | null = null;
  private buildPreviewGroup: THREE.Group | null = null;
  private buildPreviewMat: THREE.MeshStandardMaterial | null = null;
  private buildPreviewValid = false;
  private buildRotationY = 0;
  private buildDistance = 4.4;
  private buildPreviewPos = new THREE.Vector3();
  private activeCraft: {
    recipeId: string;
    itemId: string;
    itemName: string;
    outputQuantity: number;
    totalTime: number;
    elapsed: number;
    ingredients: { itemId: string; quantity: number }[];
  } | null = null;

  // AI Creatures
  private creatures: ActiveCreature[] = [];

  // Input State
  private heldKeys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private mobileSprint = false;
  private isSprinting = false;
  private uiBlocked = false;
  private gamepadMoveX = 0;
  private gamepadMoveY = 0;
  private gamepadSprint = false;
  private prevGamepadBtns: boolean[] = [];
  private isDraggingCam = false;
  private mouseDownBtn = -1;
  private mouseDownX = 0;
  private mouseDownY = 0;
  private mouseDragged = false;
  private activeTouchCamId: number | null = null;
  private activeTouchPoints = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Timers & FPS
  private lastTime = performance.now();
  private lastRenderTime = performance.now();
  private fpsLastSample = performance.now();
  private fpsFrames = 0;
  private currentFps = 60;
  private hudSyncTimer = 0;
  private autoSaveTimer = 0;
  private notifId = 1;
  private activeStorageId: string | null = null;

  // Character Appearance & Local Co-op Broadcast Sync
  private characterProfile: CharacterProfile = loadCharacterProfile();
  private localPeerId = `surv_${Math.random().toString(36).slice(2, 8)}`;
  private coopSession: MultiplayerSessionConfig = { active: false, roomCode: 'ISLAND-404', mode: 'host' };
  private coopChannel: BroadcastChannel | null = null;
  private coopPeers = new Map<string, { state: MultiplayerPeerState; rig: PlayerRig }>();
  private coopBroadcastTimer = 0;

  constructor(container: HTMLElement, settings: GameSettings, callbacks: EngineCallbacks) {
    this.container = container;
    this.settings = { ...settings };
    this.callbacks = callbacks;

    this.initRendererAndScene();
    this.initSkyAndWeather();
    this.initWorldAndEntities();
    this.bindEvents();
    this.applySettings(this.settings);
    this.resetNewGameState(false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.startLoop();
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    this.renderer.domElement.style.touchAction = 'none';
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x87c8e8, 0.00145);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x87c8e8);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.25, 1750);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
  }

  private initSkyAndWeather(): void {
    this.hemiLight = new THREE.HemisphereLight(0x9ee0ff, 0x3b522c, 0.88);
    this.scene.add(this.hemiLight);

    // Rich Tropical Sky Dome Gradient Shader
    this.skyDomeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x1e88e5) },
        uMidColor: { value: new THREE.Color(0x5bc0eb) },
        uHorizonColor: { value: new THREE.Color(0xb8e8f8) },
        uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
        uSunColor: { value: new THREE.Color(0xfff1c1) },
        uSunStrength: { value: 1.0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunStrength;
        varying vec3 vWorldDir;
        void main() {
          float h = clamp(vWorldDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.28, 0.85, h));
          float sunAmt = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunAmt, 24.0) * 0.45 * uSunStrength;
          col += uSunColor * smoothstep(0.996, 0.9992, sunAmt) * 1.4 * uSunStrength;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(800, 24, 16), this.skyDomeMat);
    this.scene.add(this.skyDome);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.05);
    this.sunLight.castShadow = true;
    const shadowRes = this.settings.graphicsQuality === 'high' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 220;
    const d = 65;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Phase 3 Rim / Bounce Light for crisp PBR subject separation
    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    this.rimLight.position.set(-45, 28, -55);
    this.scene.add(this.rimLight);

    // Starfield dome
    const starCount = 450;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.45;
      const r = 680;
      starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
      starPos[i * 3 + 1] = Math.sin(phi) * r + 20;
      starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 1.8, transparent: true, opacity: 0.0, fog: false });
    this.starsPoints = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starsPoints);

    // Rain particle box around player
    const rainCount = 900;
    this.rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.rainPositions[i * 3 + 1] = Math.random() * 24;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xbfe3ff,
      size: 0.19,
      transparent: true,
      opacity: 0.65,
    });
    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);
  }

  private initWorldAndEntities(): void {
    const { terrain, terrainMaterial, water, waterMaterial } = buildTerrainMesh(this.textures);
    this.terrainMesh = terrain;
    this.terrainMaterial = terrainMaterial;
    this.waterMesh = water;
    this.waterMaterial = waterMaterial;
    this.scene.add(terrain, water);

    this.world = populateWorld(this.scene, this.textures);
    this.playerRig = createPlayerRig(this.textures);
    applyCharacterProfile(this.playerRig, this.characterProfile);
    this.scene.add(this.playerRig.root);

    // Pre-allocate pooled burst particles (no allocations during gameplay)
    for (let i = 0; i < this.particleCap; i++) {
      const m = new THREE.Mesh(this.particleGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      m.visible = false;
      this.scene.add(m);
      this.particlePool.push({ mesh: m, vel: new THREE.Vector3(), life: 0, active: false });
    }

    this.spawnInitialCreatures();
  }

  private spawnInitialCreatures(): void {
    // Clear existing
    for (const c of this.creatures) {
      this.scene.remove(c.rig.root);
    }
    this.creatures = [];

    const specs: { kind: AnimalKind; count: number; hp: number; speed: number; dmg: number; aggro: boolean }[] = [
      { kind: 'deer', count: 24, hp: 55, speed: 6.8, dmg: 0, aggro: false },
      { kind: 'boar', count: 20, hp: 75, speed: 5.5, dmg: 12, aggro: false },
      { kind: 'wolf', count: 16, hp: 70, speed: 6.4, dmg: 15, aggro: true },
      { kind: 'bear', count: 8, hp: 165, speed: 5.0, dmg: 26, aggro: true },
      { kind: 'zombie', count: 24, hp: 90, speed: 4.1, dmg: 18, aggro: true },
    ];

    let idx = 0;
    for (const s of specs) {
      for (let i = 0; i < s.count; i++) {
        const pos = this.findCreatureSpawnPoint(s.kind);
        const rig = createCreatureModel(s.kind);
        rig.root.position.set(pos.x, pos.y, pos.z);
        this.scene.add(rig.root);
        this.creatures.push({
          id: `${s.kind}_${idx++}`,
          kind: s.kind,
          x: pos.x,
          y: pos.y,
          z: pos.z,
          yaw: Math.random() * Math.PI * 2,
          hp: s.hp,
          maxHp: s.hp,
          speed: s.speed,
          attackDamage: s.dmg,
          aggressive: s.aggro,
          state: 'wander',
          stateTimer: 1 + Math.random() * 4,
          wanderTargetX: pos.x,
          wanderTargetZ: pos.z,
          attackCooldown: 0,
          hitFlashTimer: 0,
          hitReactTimer: 0,
          deathProgress: 0,
          respawnTimer: 0,
          rig,
        });
      }
    }
  }

  private findCreatureSpawnPoint(kind: AnimalKind): { x: number; y: number; z: number } {
    for (let attempt = 0; attempt < 50; attempt++) {
      let x = (Math.random() - 0.5) * 1280;
      let z = (Math.random() - 0.5) * 1280;
      if (kind === 'zombie') {
        // Cluster some zombies around Military Camp, Village, Cave, and Monolith
        const spots = [
          [356, 236],
          [-296, -168],
          [326, -288],
          [-60, -410],
          [45, 70],
        ];
        const spot = spots[Math.floor(Math.random() * spots.length)];
        x = spot[0] + (Math.random() - 0.5) * 110;
        z = spot[1] + (Math.random() - 0.5) * 110;
      }
      if (Math.hypot(x, z - 480) < 60) continue; // Keep crash beach safe initially
      const y = getTerrainHeight(x, z);
      if (y > 1.0 && y < 32 && !isFreshWaterAt(x, z)) {
        return { x, y, z };
      }
    }
    return { x: 65, y: getTerrainHeight(65, 160), z: 160 };
  }

  // =========================================================================
  // PUBLIC LIFECYCLE & UI COMMANDS
  // =========================================================================

  public startNewGame(): void {
    this.sound.unlock();
    this.resetNewGameState(true);
    this.setPhase('playing');
    this.notify('Survived Flight 404! Gather food, water, and shelter.', 'quest');
  }

  public continueGame(save: SaveGameData): void {
    this.sound.unlock();
    this.applySaveData(save);
    this.setPhase('playing');
    this.notify(`Loaded Day ${this.dayCount} survival progress.`, 'info');
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    if (next !== 'playing' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.callbacks.onPhaseChange(next);
    this.syncHud();
  }

  public setCharacterProfile(profile: CharacterProfile): void {
    this.characterProfile = { ...profile };
    if (this.playerRig) {
      applyCharacterProfile(this.playerRig, this.characterProfile);
    }
  }

  public setMultiplayerSession(config: MultiplayerSessionConfig): void {
    this.coopSession = { ...config };
    if (this.coopChannel) {
      this.coopChannel.close();
      this.coopChannel = null;
    }
    for (const entry of this.coopPeers.values()) {
      this.scene.remove(entry.rig.root);
    }
    this.coopPeers.clear();

    if (!config.active || typeof BroadcastChannel === 'undefined') {
      this.syncHud();
      return;
    }

    const ch = new BroadcastChannel(`ariyan_coop_${config.roomCode.toUpperCase()}`);
    ch.onmessage = (ev: MessageEvent<MultiplayerPeerState & { type?: string }>) => {
      const msg = ev.data;
      if (!msg || msg.peerId === this.localPeerId) return;
      if (msg.type === 'leave') {
        const existing = this.coopPeers.get(msg.peerId);
        if (existing) {
          this.scene.remove(existing.rig.root);
          this.coopPeers.delete(msg.peerId);
          this.notify(`${msg.name} left the island session.`, 'info');
        }
        return;
      }
      let peer = this.coopPeers.get(msg.peerId);
      if (!peer) {
        const rig = createPlayerRig(this.textures);
        applyCharacterProfile(rig, {
          ...this.characterProfile,
          name: msg.name,
          outfitColor: msg.outfitColor || '#0284c7',
        });
        this.scene.add(rig.root);
        peer = { state: msg, rig };
        this.coopPeers.set(msg.peerId, peer);
        this.notify(`${msg.name} joined co-op room ${config.roomCode}!`, 'info');
      }
      peer.state = { ...msg, updatedAt: performance.now() };
      peer.rig.root.position.set(msg.x, msg.y, msg.z);
      peer.rig.root.rotation.y = msg.yaw;
    };
    this.coopChannel = ch;
    this.syncHud();
  }

  public applySettings(next: GameSettings): void {
    this.settings = { ...next };
    this.sound.setVolumes(next.masterVolume, next.sfxVolume, next.ambientVolume);
    const q = next.graphicsQuality;
    const resScale = Math.max(0.5, Math.min(1.25, next.resolutionScale ?? 1.0));

    if (!this.isSoftwareGl) {
      const basePr =
        q === 'low'
          ? 1
          : q === 'medium'
            ? Math.min(window.devicePixelRatio, 1.35)
            : q === 'high'
              ? Math.min(window.devicePixelRatio, 1.75)
              : Math.min(window.devicePixelRatio, 2);
      this.renderer.setPixelRatio(Math.max(0.5, Math.min(2.25, basePr * resScale)));
      const shadowQuality = next.shadowQuality ?? (q === 'low' ? 'off' : q === 'ultra' ? 'high' : 'medium');
      const enableShadows = shadowQuality !== 'off';
      this.renderer.shadowMap.enabled = enableShadows;
      this.sunLight.castShadow = enableShadows;
      const targetShadowSize =
        shadowQuality === 'high' ? 2048 : shadowQuality === 'medium' ? 1024 : 512;
      if (this.sunLight.shadow.mapSize.x !== targetShadowSize) {
        this.sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }

    const texQual = next.textureQuality ?? 'high';
    const targetAniso = texQual === 'high' ? Math.min(8, this.renderer.capabilities.getMaxAnisotropy()) : texQual === 'medium' ? 4 : 1;
    this.textures.grass.anisotropy = targetAniso;
    this.textures.forestFloor.anisotropy = targetAniso;
    this.textures.desert.anisotropy = targetAniso;
    this.textures.bark.anisotropy = targetAniso;
    this.textures.sand.anisotropy = targetAniso;

    this.renderer.toneMappingExposure = q === 'ultra' ? 1.14 : q === 'high' ? 1.1 : q === 'medium' ? 1.06 : 1.0;
    this.scene.environmentIntensity = q === 'ultra' ? 1.15 : q === 'high' ? 1.0 : q === 'medium' ? 0.8 : 0.45;
    if (this.rimLight) {
      this.rimLight.intensity = q === 'ultra' ? 0.68 : q === 'high' ? 0.5 : q === 'medium' ? 0.32 : 0;
    }
    if (this.terrainMaterial) {
      const texMult = texQual === 'high' ? 1.0 : texQual === 'medium' ? 0.72 : 0.35;
      this.terrainMaterial.bumpScale = (q === 'ultra' ? 0.28 : q === 'high' ? 0.22 : q === 'medium' ? 0.14 : 0.06) * texMult;
    }
    if (this.waterMaterial) {
      const ns = q === 'ultra' ? 0.62 : q === 'high' ? 0.52 : q === 'medium' ? 0.42 : 0.22;
      this.waterMaterial.normalScale.set(ns, ns);
      this.waterMaterial.opacity = q === 'low' ? 0.94 : 0.84;
    }
    const baseDensity = q === 'ultra' ? 1.0 : q === 'high' ? 0.85 : q === 'medium' ? 0.58 : 0.28;
    const foliageScale = Math.max(0.2, Math.min(1.0, next.foliageDensity ?? 0.85));
    const densityScale = Math.min(1.0, baseDensity * foliageScale);
    const maxG = this.world.maxGrassCount ?? this.world.grassMesh.count;
    this.world.grassMesh.visible = true;
    this.world.grassMesh.count = Math.max(1, Math.floor(maxG * densityScale));
    if (this.world.tallGrassMesh) {
      const maxTg = this.world.maxTallGrassCount ?? this.world.tallGrassMesh.count;
      this.world.tallGrassMesh.visible = q !== 'low';
      this.world.tallGrassMesh.count = Math.max(1, Math.floor(maxTg * densityScale));
    }
    if (this.world.fernMesh) {
      const maxF = this.world.maxFernCount ?? this.world.fernMesh.count;
      this.world.fernMesh.visible = q !== 'low';
      this.world.fernMesh.count = Math.max(1, Math.floor(maxF * densityScale));
    }
    if (this.world.understoryMesh) {
      const maxU = this.world.maxUnderstoryCount ?? this.world.understoryMesh.count;
      this.world.understoryMesh.visible = q !== 'low';
      this.world.understoryMesh.count = Math.max(1, Math.floor(maxU * densityScale));
    }
    this.camera.far = q === 'low' ? 950 : q === 'medium' ? 1350 : q === 'high' ? 1750 : 2200;
    this.camera.updateProjectionMatrix();
  }

  public saveGame(manual = true): boolean {
    const data: SaveGameData = {
      version: 3,
      savedAt: new Date().toISOString(),
      player: {
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
        yaw: this.playerYaw,
      },
      stats: { ...this.stats },
      timeOfDay: this.timeOfDay,
      dayCount: this.dayCount,
      weather: this.weather,
      inventory: this.inventory.map((s) => (s ? { ...s } : null)),
      hotbar: [...this.hotbar],
      activeHotbarIndex: this.activeHotbarIndex,
      equippedArmor: false,
      ammoInMag: { ...this.ammoInMag },
      buildings: this.buildings.map((b) => ({
        ...b.data,
        storage: b.data.storage ? b.data.storage.map((s) => ({ ...s })) : undefined,
      })),
      mystery: { ...this.mystery },
      kills: this.kills,
      lootedCrates: this.world.lootCrates.filter((c) => c.looted).map((c) => c.id),
      searchedHouses: this.world.abandonedHouses.filter((h) => h.searched).map((h) => h.id),
      resourceNodes: this.world.resourceNodes.map((r) => ({
        id: r.id,
        hp: r.hp,
        respawnTimer: r.respawnTimer,
      })),
      droppedResources: this.droppedResources.map((d) => ({
        id: d.id,
        itemId: d.itemId,
        quantity: d.quantity,
        x: d.x,
        y: d.y,
        z: d.z,
      })),
    };
    const ok = writeSavedGame(data);
    if (manual) {
      this.notify(ok ? 'Game saved successfully.' : 'Save failed (storage full).', ok ? 'info' : 'warn');
    }
    return ok;
  }

  private resetNewGameState(giveStarterGear: boolean): void {
    const spawnX = 0;
    const spawnZ = 476;
    this.playerPos.set(spawnX, getTerrainHeight(spawnX, spawnZ), spawnZ);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = 0.24;
    this.camActualDist = this.camDistance;
    this.camManualHoldTimer = 0;
    this.camTargetPos.set(
      this.playerPos.x + Math.cos(this.camYaw) * 0.62,
      this.playerPos.y + 1.56,
      this.playerPos.z - Math.sin(this.camYaw) * 0.62
    );
    this.landTimer = 0;
    this.wasGrounded = true;
    this.activeCraft = null;
    this.stats = {
      health: 100,
      maxHealth: 100,
      hunger: 100,
      thirst: 100,
      stamina: 100,
      temperature: 36.8,
      energy: 100,
    };
    this.criticalWarnCooldown = 0;
    this.timeOfDay = 8.5;
    this.dayCount = 1;
    this.weather = 'clear';
    this.weatherTimer = 100;
    this.kills = 0;
    this.mystery = {
      blackBoxFound: false,
      militaryCipherFound: false,
      caveArtifactFound: false,
      beaconRepaired: false,
    };
    this.exploredLandmarks = new Set<string>(['Flight 404 Crash Beach']);

    for (const c of this.world.lootCrates) {
      c.looted = false;
      c.lidMesh.rotation.x = 0;
    }
    for (const r of this.world.resourceNodes) {
      r.hp = r.maxHp;
      r.respawnTimer = 0;
      r.falling = false;
      r.fallProgress = 0;
      r.shakeTimer = 0;
      r.mesh.rotation.set(0, 0, 0);
      r.mesh.visible = true;
    }
    for (const h of this.world.abandonedHouses) {
      h.searched = false;
    }
    this.clearDroppedResources();
    this.clearPlacedBuildings();

    this.inventory = new Array(30).fill(null);
    this.hotbar = ['stone_axe', 'stone_pickaxe', null, null, null, null];
    this.activeHotbarIndex = 0;
    this.reloadTimer = 0;
    this.equipTimer = 0;
    this.playerHitReactTimer = 0;
    this.hitMarkerTimer = 0;
    this.lastDamageDealt = null;
    this.targetEnemy = null;
    this.isAiming = false;
    this.ammoInMag = {
      wooden_axe: 0,
      stone_axe: 0,
      iron_axe: 0,
      stone_pickaxe: 0,
      iron_pickaxe: 0,
      hunting_knife: 0,
      spear: 0,
      stone_spear: 0,
      iron_spear: 0,
      torch: 0,
      bow: 1,
      crossbow: 1,
      pistol: 12,
      rifle: 24,
      shotgun: 6,
    };

    if (giveStarterGear) {
      this.addItem('stone_axe', 1);
      this.addItem('stone_pickaxe', 1);
      this.addItem('clean_water', 2);
      this.addItem('berries', 3);
      this.addItem('apple', 2);
      this.addItem('bandage', 1);
    }

    this.exitBuildMode();
    this.spawnInitialCreatures();
    this.updatePlayerWeaponVisual();
    this.callbacks.onInventoryChange([...this.inventory], [...this.hotbar]);
    this.syncHud();
  }

  private applySaveData(save: SaveGameData): void {
    this.playerPos.set(save.player.x, save.player.y, save.player.z);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = save.player.yaw;
    this.camYaw = save.player.yaw - Math.PI;
    this.stats = { ...save.stats };
    this.timeOfDay = save.timeOfDay;
    this.dayCount = save.dayCount;
    this.weather = save.weather;
    this.inventory = save.inventory.map((s) => {
      if (!s) return null;
      const def = ITEMS[s.itemId];
      if (def?.maxDurability && s.durability === undefined) {
        return { ...s, durability: def.maxDurability, maxDurability: def.maxDurability };
      }
      return { ...s };
    });
    while (this.inventory.length < 30) this.inventory.push(null);
    this.hotbar = [...save.hotbar];
    while (this.hotbar.length < 6) this.hotbar.push(null);
    this.activeHotbarIndex =
      save.activeHotbarIndex !== undefined ? THREE.MathUtils.clamp(save.activeHotbarIndex, 0, 5) : 0;
    this.ammoInMag = { ...this.ammoInMag, ...save.ammoInMag };
    this.reloadTimer = 0;
    this.equipTimer = 0;
    this.playerHitReactTimer = 0;
    this.hitMarkerTimer = 0;
    this.lastDamageDealt = null;
    this.targetEnemy = null;
    this.isAiming = false;
    this.mystery = { ...save.mystery };
    this.kills = save.kills || 0;
    this.camActualDist = this.camDistance;
    this.camManualHoldTimer = 0;
    this.camTargetPos.set(
      this.playerPos.x + Math.cos(this.camYaw) * 0.62,
      this.playerPos.y + 1.56,
      this.playerPos.z - Math.sin(this.camYaw) * 0.62
    );
    this.landTimer = 0;
    this.wasGrounded = true;
    this.exploredLandmarks = new Set<string>(['Flight 404 Crash Beach']);
    if (this.mystery.militaryCipherFound) this.exploredLandmarks.add('Blackwater Military Camp');
    if (this.mystery.caveArtifactFound) this.exploredLandmarks.add('Crystal Cavern');
    if (this.mystery.beaconRepaired) this.exploredLandmarks.add('Signal Peak Radio Tower');
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -(ISLAND_RADIUS + 40), ISLAND_RADIUS + 40);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -(ISLAND_RADIUS + 40), ISLAND_RADIUS + 40);
    this.playerPos.y = Math.max(this.playerPos.y, getTerrainHeight(this.playerPos.x, this.playerPos.z));
    for (const lm of LANDMARKS) {
      if (Math.hypot(this.playerPos.x - lm.x, this.playerPos.z - lm.z) < 55) {
        this.exploredLandmarks.add(lm.name);
      }
    }

    for (const c of this.world.lootCrates) {
      c.looted = save.lootedCrates.includes(c.id);
      c.lidMesh.rotation.x = c.looted ? -1.1 : 0;
    }
    for (const h of this.world.abandonedHouses) {
      h.searched = save.searchedHouses ? save.searchedHouses.includes(h.id) : false;
    }
    if (save.resourceNodes) {
      const nodeMap = new Map(save.resourceNodes.map((n) => [n.id, n]));
      for (const r of this.world.resourceNodes) {
        const saved = nodeMap.get(r.id);
        r.falling = false;
        r.fallProgress = 0;
        r.shakeTimer = 0;
        r.mesh.rotation.set(0, 0, 0);
        if (saved) {
          r.hp = saved.hp;
          r.respawnTimer = saved.respawnTimer;
          r.mesh.visible = saved.respawnTimer <= 0 && saved.hp > 0;
        }
      }
    }

    this.clearDroppedResources();
    if (save.droppedResources) {
      for (const d of save.droppedResources) {
        this.spawnDroppedResource(d.itemId, d.quantity, d.x, d.z, d.y);
      }
    }

    this.clearPlacedBuildings();
    for (const b of save.buildings) {
      this.spawnBuildingRuntime(b);
    }

    this.exitBuildMode();
    this.updatePlayerWeaponVisual();
    this.callbacks.onInventoryChange([...this.inventory], [...this.hotbar]);
    this.syncHud();
  }

  private disposeMeshGroup(group: THREE.Object3D): void {
    group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mt) => mt.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
  }

  private clearDroppedResources(): void {
    for (const d of this.droppedResources) {
      this.scene.remove(d.mesh);
      this.disposeMeshGroup(d.mesh);
    }
    this.droppedResources = [];
  }

  private clearPlacedBuildings(): void {
    for (const b of this.buildings) {
      this.scene.remove(b.group);
      this.disposeMeshGroup(b.group);
    }
    this.buildings = [];
  }

  // =========================================================================
  // INPUT HANDLERS (Desktop + Mobile Touch)
  // =========================================================================

  public setUiBlocked(blocked: boolean): void {
    this.uiBlocked = blocked;
    if (blocked) {
      this.clearMovementInputs();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
  }

  public clearMovementInputs(): void {
    this.heldKeys.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.mobileSprint = false;
    this.isSprinting = false;
    this.isDraggingCam = false;
    this.mouseDownBtn = -1;
    this.mouseDragged = false;
    this.activeTouchCamId = null;
    this.activeTouchPoints.clear();
    this.lastPinchDist = null;
  }

  public setJoystick(x: number, y: number): void {
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyY = Math.max(-1, Math.min(1, y));
  }

  public setMobileSprint(active: boolean): void {
    this.mobileSprint = active;
    this.syncHud();
  }

  public toggleMobileSprint(): void {
    this.mobileSprint = !this.mobileSprint;
    this.syncHud();
  }

  public triggerJump(): void {
    this.sound.unlock();
    this.jumpBufferTimer = 0.16;
  }

  public toggleCrouch(): void {
    this.isCrouching = !this.isCrouching;
    this.syncHud();
  }

  public triggerAttack(): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    if (this.buildModeItem) {
      this.confirmPlaceBuilding();
      return;
    }
    this.performAttack();
  }

  public triggerReload(): void {
    this.sound.unlock();
    const w = this.getEquippedWeapon();
    if (!w) return;
    const stats = WEAPON_STATS[w];
    if (!stats.isRanged || !stats.ammoItemId || this.reloadTimer > 0) return;
    if (this.ammoInMag[w] >= stats.magSize) return;
    if (this.countItem(stats.ammoItemId) <= 0) {
      this.notify(`Out of ${ITEMS[stats.ammoItemId].name}!`, 'warn');
      return;
    }
    this.reloadDuration = Math.max(0.25, stats.reloadTime);
    this.reloadTimer = this.reloadDuration;
    this.sound.playReload();
    this.syncHud();
  }

  public setAiming(active: boolean): void {
    const w = this.getEquippedWeapon();
    const canAim = !!(w && WEAPON_STATS[w]?.isRanged);
    this.isAiming = active && canAim && this.phase === 'playing';
    this.syncHud();
  }

  public toggleAim(): void {
    this.setAiming(!this.isAiming);
  }

  public triggerInteract(): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    this.performInteract();
  }

  public triggerChop(): void {
    this.sound.unlock();
    if (this.phase !== 'playing' || this.attackCooldown > 0) return;
    const tree = this.findNearestResourceNode(['tree', 'palm'], 3.2);
    if (!tree) {
      this.notify('Move closer to a tree to chop.', 'info');
      return;
    }
    this.attackCooldown = 0.48;
    this.attackDuration = 0.34;
    this.attackAnimTimer = 0.34;
    this.attackKind = 'chop';
    this.playerYaw = Math.atan2(tree.x - this.playerPos.x, tree.z - this.playerPos.z);
    this.sound.playSwing();
    this.hitResourceNode(tree);
    this.syncHud();
  }

  public triggerMine(): void {
    this.sound.unlock();
    if (this.phase !== 'playing' || this.attackCooldown > 0) return;
    const rock = this.findNearestResourceNode(['stone', 'iron'], 3.2);
    if (!rock) {
      this.notify('Move closer to a stone or ore boulder to mine.', 'info');
      return;
    }
    this.attackCooldown = 0.5;
    this.attackDuration = 0.38;
    this.attackAnimTimer = 0.38;
    this.attackKind = 'mine';
    this.playerYaw = Math.atan2(rock.x - this.playerPos.x, rock.z - this.playerPos.z);
    this.sound.playSwing();
    this.hitResourceNode(rock);
    this.syncHud();
  }

  public triggerCollect(): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    const drop = this.findNearestDroppedResource(2.6);
    if (drop) {
      this.collectDroppedResource(drop);
      this.syncHud();
      return;
    }
    const forage = this.findNearestResourceNode(['berry', 'mushroom', 'poison_mushroom', 'apple', 'coconut', 'fish'], 2.6);
    if (forage) {
      this.collectForageNode(forage);
      this.syncHud();
      return;
    }
    this.performInteract();
  }

  public triggerEat(): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    const preferredOrder = ['cooked_meat', 'cooked_fish', 'apple', 'coconut', 'berries', 'mushroom', 'raw_fish', 'raw_meat'];
    for (const foodId of preferredOrder) {
      const idx = this.inventory.findIndex((s) => s && s.itemId === foodId && s.quantity > 0);
      if (idx !== -1) {
        this.useInventoryItem(idx);
        return;
      }
    }
    this.notify('No safe food in inventory! Forage berries, apples, mushrooms, or fish.', 'warn');
  }

  public triggerDrink(): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    // Check nearby freshwater lake/river or rain collector first
    if (this.isNearFreshWater(2.8)) {
      this.drinkFromFreshWater('Fresh Lagoon Water');
      this.syncHud();
      return;
    }
    const rainBox = this.buildings.find(
      (b) => b.data.kind === 'water_container' && Math.hypot(b.data.x - this.playerPos.x, b.data.z - this.playerPos.z) < 3.1
    );
    if (rainBox) {
      this.drinkFromFreshWater('Rain Collector');
      this.syncHud();
      return;
    }
    // Otherwise drink bottled water or coconut water from inventory
    for (const drinkId of ['clean_water', 'coconut']) {
      const idx = this.inventory.findIndex((s) => s && s.itemId === drinkId && s.quantity > 0);
      if (idx !== -1) {
        this.useInventoryItem(idx);
        return;
      }
    }
    this.notify('No water nearby! Find the lake/river, coconuts, or a water bottle.', 'warn');
  }

  public selectHotbarSlot(index: number): void {
    if (index < 0 || index >= 6) return;
    const prevId = this.hotbar[this.activeHotbarIndex];
    this.activeHotbarIndex = index;
    const itemId = this.hotbar[index];
    if (prevId !== itemId) {
      this.reloadTimer = 0;
      this.equipTimer = 0.28;
      this.isAiming = false;
      this.sound.playEquip();
    }
    if (itemId && ITEMS[itemId]?.buildingKind) {
      this.enterBuildMode(ITEMS[itemId].buildingKind!);
    } else {
      this.exitBuildMode();
    }
    this.updatePlayerWeaponVisual();
    this.syncHud();
  }

  public cycleWeapon(): void {
    const next = (this.activeHotbarIndex + 1) % 6;
    this.selectHotbarSlot(next);
  }

  public rotateBuildingPreview(): void {
    this.buildRotationY += Math.PI / 4;
  }

  public adjustBuildDistance(delta: number): void {
    this.buildDistance = THREE.MathUtils.clamp(this.buildDistance + delta, 2.6, 7.6);
    this.syncHud();
  }

  public enterBuildMode(kind: BuildingKind): void {
    this.exitBuildMode();
    this.buildModeItem = kind;
    const preview = createBuildingMesh(kind, 1, this.textures);
    this.buildPreviewMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    preview.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        (o as THREE.Mesh).material = this.buildPreviewMat!;
        o.castShadow = false;
      }
      if ((o as THREE.PointLight).isLight) {
        o.visible = false;
      }
    });
    this.buildPreviewGroup = preview.group;
    this.scene.add(this.buildPreviewGroup);
    this.syncHud();
  }

  public exitBuildMode(): void {
    if (this.buildPreviewGroup) {
      this.scene.remove(this.buildPreviewGroup);
      this.disposeMeshGroup(this.buildPreviewGroup);
      this.buildPreviewGroup = null;
      this.buildPreviewMat = null;
    }
    this.buildModeItem = null;
    this.syncHud();
  }

  // =========================================================================
  // INVENTORY, CRAFTING & STORAGE
  // =========================================================================

  public countItem(itemId: string): number {
    let total = 0;
    for (const slot of this.inventory) {
      if (slot && slot.itemId === itemId) total += slot.quantity;
    }
    return total;
  }

  public addItem(itemId: string, quantity: number): boolean {
    const def = ITEMS[itemId];
    if (!def || quantity <= 0) return false;
    let remaining = quantity;

    if (def.stackable) {
      for (const slot of this.inventory) {
        if (slot && slot.itemId === itemId && slot.quantity < def.maxStack) {
          const add = Math.min(remaining, def.maxStack - slot.quantity);
          slot.quantity += add;
          remaining -= add;
          if (remaining <= 0) break;
        }
      }
    }

    while (remaining > 0) {
      const emptyIdx = this.inventory.findIndex((s) => s === null);
      if (emptyIdx === -1) break;
      const take = def.stackable ? Math.min(remaining, def.maxStack) : 1;
      const slot: InventorySlot = { itemId, quantity: take };
      if (def.maxDurability) {
        slot.durability = def.maxDurability;
        slot.maxDurability = def.maxDurability;
      }
      this.inventory[emptyIdx] = slot;
      remaining -= take;
    }

    // Auto-assign newly gained weapons to empty hotbar slots
    if (def.weaponKind && !this.hotbar.includes(itemId)) {
      const hIdx = this.hotbar.findIndex((h) => h === null);
      if (hIdx !== -1) this.hotbar[hIdx] = itemId;
    }

    this.callbacks.onInventoryChange([...this.inventory], [...this.hotbar]);
    this.updatePlayerWeaponVisual();
    return remaining < quantity;
  }

  public removeItem(itemId: string, quantity: number): boolean {
    if (this.countItem(itemId) < quantity) return false;
    let remaining = quantity;
    for (let i = 0; i < this.inventory.length; i++) {
      const slot = this.inventory[i];
      if (slot && slot.itemId === itemId) {
        const take = Math.min(remaining, slot.quantity);
        slot.quantity -= take;
        remaining -= take;
        if (slot.quantity <= 0) this.inventory[i] = null;
        if (remaining <= 0) break;
      }
    }
    // Remove from hotbar if depleted
    for (let i = 0; i < this.hotbar.length; i++) {
      const hid = this.hotbar[i];
      if (hid && this.countItem(hid) === 0) {
        this.hotbar[i] = null;
      }
    }
    this.callbacks.onInventoryChange([...this.inventory], [...this.hotbar]);
    this.updatePlayerWeaponVisual();
    return true;
  }

  public swapInventorySlots(fromIdx: number, toIdx: number): void {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= 30 || toIdx >= 30) return;
    const fromSlot = this.inventory[fromIdx];
    const toSlot = this.inventory[toIdx];
    if (fromSlot && toSlot && fromSlot.itemId === toSlot.itemId) {
      const def = ITEMS[fromSlot.itemId];
      if (def?.stackable && toSlot.quantity < def.maxStack) {
        const moveQty = Math.min(fromSlot.quantity, def.maxStack - toSlot.quantity);
        toSlot.quantity += moveQty;
        fromSlot.quantity -= moveQty;
        if (fromSlot.quantity <= 0) this.inventory[fromIdx] = null;
        this.sound.playInventory('click');
        this.callbacks.onInventoryChange([...this.inventory], [...this.hotbar]);
        return;
      }
    }
    this.inventory[fromIdx] = toSlot;
    this.inventory[toIdx] = fromSlot;
    this.sound.playInventory('click');
    this.callbacks.onInventoryChange([...this.inventory], [...this.hotbar]);
  }

  public splitInventorySlot(slotIdx: number): boolean {
    if (slotIdx < 0 || slotIdx >= 30) return false;
    const slot = this.inventory[slotIdx];
    if (!slot || slot.quantity < 2) return false;
    const def = ITEMS[slot.itemId];
    if (!def?.stackable) return false;
    const emptyIdx = this.inventory.findIndex((s) => s === null);
    if (emptyIdx === -1) {
      this.notify('No free inventory slot to split stack!', 'warn');
      return false;
    }
    const splitQty = Math.floor(slot.quantity / 2);
    slot.quantity -= splitQty;
    this.inventory[emptyIdx] = { itemId: slot.itemId, quantity: splitQty };
    this.sound.playInventory('split');
    this.callbacks.onInventoryChange([...this.inventory], [...this.hotbar]);
    return true;
  }

  public assignHotbar(itemId: string, hotbarIdx: number): void {
    if (hotbarIdx < 0 || hotbarIdx >= 6) return;
    this.hotbar[hotbarIdx] = itemId;
    this.selectHotbarSlot(hotbarIdx);
    this.callbacks.onInventoryChange([...this.inventory], [...this.hotbar]);
  }

  public unequipHotbarSlot(hotbarIdx?: number): void {
    const idx = hotbarIdx !== undefined ? hotbarIdx : this.activeHotbarIndex;
    if (idx < 0 || idx >= 6) return;
    if (!this.hotbar[idx]) return;
    this.hotbar[idx] = null;
    if (idx === this.activeHotbarIndex) {
      this.reloadTimer = 0;
      this.isAiming = false;
      this.equipTimer = 0.22;
      this.exitBuildMode();
    }
    this.sound.playEquip();
    this.updatePlayerWeaponVisual();
    this.callbacks.onInventoryChange([...this.inventory], [...this.hotbar]);
    this.syncHud();
  }

  public useInventoryItem(slotIndex: number): void {
    const slot = this.inventory[slotIndex];
    if (!slot) return;
    const def = ITEMS[slot.itemId];
    if (!def) return;

    if (def.category === 'consumable') {
      if (def.restoreHealth) {
        this.stats.health = Math.max(0, Math.min(this.stats.maxHealth, this.stats.health + def.restoreHealth));
      }
      if (def.restoreHunger) {
        this.stats.hunger = Math.min(100, this.stats.hunger + def.restoreHunger);
      }
      if (def.restoreThirst) {
        this.stats.thirst = Math.min(100, this.stats.thirst + def.restoreThirst);
      }
      if (def.restoreEnergy) {
        this.stats.energy = Math.min(100, this.stats.energy + def.restoreEnergy);
        this.stats.stamina = Math.min(100, this.stats.stamina + def.restoreEnergy);
      }
      const consumedId = slot.itemId;
      this.removeItem(consumedId, 1);
      if (consumedId === 'clean_water') {
        this.addItem('empty_bottle', 1);
      }
      this.sound.playPickup();
      if (def.restoreHealth && def.restoreHealth < 0) {
        this.sound.playHurt();
        this.notify(`Poisoned by ${def.name}! (${def.restoreHealth} HP)`, 'warn');
        if (this.stats.health <= 0) {
          this.setPhase('dead');
          return;
        }
      } else {
        this.notify(`Consumed ${def.name}`, 'gain');
      }
      this.syncHud();
    } else if (def.weaponKind) {
      const existing = this.hotbar.indexOf(def.id);
      if (existing !== -1) {
        this.selectHotbarSlot(existing);
      } else {
        this.hotbar[this.activeHotbarIndex] = def.id;
        this.selectHotbarSlot(this.activeHotbarIndex);
        this.callbacks.onInventoryChange([...this.inventory], [...this.hotbar]);
      }
    } else if (def.buildingKind) {
      this.enterBuildMode(def.buildingKind);
      this.notify(`Placement mode: ${def.name}. Tap Fire/Click to place, [B] Rotate.`, 'info');
    }
  }

  public dropInventoryItem(slotIndex: number, dropAll = false): void {
    const slot = this.inventory[slotIndex];
    if (!slot) return;
    const itemId = slot.itemId;
    const qty = dropAll ? slot.quantity : 1;
    const dropX = this.playerPos.x + Math.sin(this.playerYaw) * 1.3;
    const dropZ = this.playerPos.z + Math.cos(this.playerYaw) * 1.3;
    this.removeItem(itemId, qty);
    this.spawnDroppedResource(itemId, qty, dropX, dropZ);
    this.sound.playInventory('drop');
    this.notify(`Dropped ${qty}x ${ITEMS[itemId]?.name ?? itemId}`, 'info');
    this.syncHud();
  }

  public craftRecipe(recipeId: string): boolean {
    return this.startCraftRecipe(recipeId);
  }

  public startCraftRecipe(recipeId: string): boolean {
    if (this.activeCraft) {
      this.notify(`Already crafting ${this.activeCraft.itemName}...`, 'info');
      return false;
    }
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    if (recipe.requiresWorkbench && !this.isNearBuildingKind('workbench', 6.5)) {
      this.notify('Requires a Crafting Workbench nearby!', 'warn');
      return false;
    }
    if (
      recipe.requiresCampfire &&
      !this.isNearBuildingKind('campfire', 5.5) &&
      !this.isNearBuildingKind('cooking_station', 5.5)
    ) {
      this.notify('Requires a Campfire or Cooking Station nearby!', 'warn');
      return false;
    }
    for (const ing of recipe.ingredients) {
      if (this.countItem(ing.itemId) < ing.quantity) {
        this.notify(`Missing ${ITEMS[ing.itemId].name}!`, 'warn');
        return false;
      }
    }
    for (const ing of recipe.ingredients) {
      this.removeItem(ing.itemId, ing.quantity);
    }
    const outDef = ITEMS[recipe.outputItemId];
    this.activeCraft = {
      recipeId: recipe.id,
      itemId: recipe.outputItemId,
      itemName: outDef?.name ?? recipe.outputItemId,
      outputQuantity: recipe.outputQuantity,
      totalTime: Math.max(0.4, recipe.craftTime),
      elapsed: 0,
      ingredients: recipe.ingredients.map((i) => ({ ...i })),
    };
    this.sound.playPickup();
    this.syncHud();
    return true;
  }

  public cancelCraftRecipe(): void {
    if (!this.activeCraft) return;
    for (const ing of this.activeCraft.ingredients) {
      this.addItem(ing.itemId, ing.quantity);
    }
    const cancelledName = this.activeCraft.itemName;
    this.activeCraft = null;
    this.notify(`Cancelled ${cancelledName}; resources refunded.`, 'info');
    this.syncHud();
  }

  public selectOrCraftBuilding(itemId: string): void {
    const def = ITEMS[itemId];
    if (!def?.buildingKind) return;
    if (this.countItem(itemId) > 0) {
      this.enterBuildMode(def.buildingKind);
      this.notify(`Placement mode: ${def.name}.`, 'info');
      return;
    }
    const recipe = CRAFTING_RECIPES.find((r) => r.outputItemId === itemId);
    if (!recipe) {
      this.notify(`No blueprint for ${def.name}`, 'warn');
      return;
    }
    for (const ing of recipe.ingredients) {
      if (this.countItem(ing.itemId) < ing.quantity) {
        this.notify(`Need ${ing.quantity}x ${ITEMS[ing.itemId].name} to build ${def.name}!`, 'warn');
        return;
      }
    }
    for (const ing of recipe.ingredients) {
      this.removeItem(ing.itemId, ing.quantity);
    }
    this.addItem(itemId, recipe.outputQuantity);
    this.sound.playCraft();
    this.enterBuildMode(def.buildingKind);
    this.notify(`Built blueprint: ${def.name}. Position & tap Place!`, 'gain');
  }

  public depositToStorage(buildingId: string, invSlotIdx: number): void {
    const b = this.buildings.find((x) => x.data.id === buildingId);
    const slot = this.inventory[invSlotIdx];
    if (!b || !b.data.storage || !slot) return;
    b.data.storage.push({ itemId: slot.itemId, quantity: slot.quantity });
    this.inventory[invSlotIdx] = null;
    this.callbacks.onInventoryChange([...this.inventory], [...this.hotbar]);
    this.callbacks.onOpenStorage(buildingId, [...b.data.storage]);
  }

  public withdrawFromStorage(buildingId: string, storageIdx: number): void {
    const b = this.buildings.find((x) => x.data.id === buildingId);
    if (!b || !b.data.storage) return;
    const item = b.data.storage[storageIdx];
    if (!item) return;
    if (this.addItem(item.itemId, item.quantity)) {
      b.data.storage.splice(storageIdx, 1);
      this.sound.playPickup();
      this.callbacks.onOpenStorage(buildingId, [...b.data.storage]);
    } else {
      this.notify('Inventory full!', 'warn');
    }
  }

  public closeStorage(): void {
    this.activeStorageId = null;
    this.syncHud();
  }

  private getNearbyUpgradeRuntime(): PlacedBuildingRuntime | null {
    let best: PlacedBuildingRuntime | null = null;
    let bestDist = 5.6;
    for (const b of this.buildings) {
      if (UPGRADABLE_BUILDINGS.includes(b.data.kind)) {
        const d = Math.hypot(b.data.x - this.playerPos.x, b.data.z - this.playerPos.z);
        if (d < bestDist) {
          bestDist = d;
          best = b;
        }
      }
    }
    return best;
  }

  private buildUpgradeHud(b: PlacedBuildingRuntime | null): UpgradeTargetHud | null {
    if (!b) return null;
    const tier = (b.data.tier || 1) as BuildingTier;
    const nextTier = tier < 4 ? ((tier + 1) as BuildingTier) : null;
    const maxHp = b.data.maxHp ?? BUILDING_TIER_DURABILITY[tier];
    const hp = b.data.hp ?? maxHp;
    const defName = Object.values(ITEMS).find((i) => i.buildingKind === b.data.kind)?.name ?? 'Structure';
    if (!nextTier) {
      return {
        id: b.data.id,
        label: defName,
        currentTier: tier,
        nextTier: null,
        hp,
        maxHp,
        costLabel: 'Max Level (Reinforced Stone)',
        canAfford: false,
      };
    }
    const cost = BUILDING_UPGRADE_COSTS[tier as 1 | 2 | 3];
    const canAfford =
      this.countItem('wood') >= cost.wood &&
      this.countItem('stone') >= cost.stone &&
      this.countItem('iron') >= cost.iron;
    return {
      id: b.data.id,
      label: defName,
      currentTier: tier,
      nextTier,
      hp,
      maxHp,
      costLabel: cost.label,
      canAfford,
    };
  }

  public upgradeNearbyBuilding(): void {
    const best = this.getNearbyUpgradeRuntime();
    if (!best) {
      this.notify('Stand near a structure to upgrade.', 'info');
      return;
    }
    const currentTier = (best.data.tier || 1) as BuildingTier;
    if (currentTier >= 4) {
      this.notify('Structure is already at Max Level 4 (Reinforced Stone)!', 'info');
      return;
    }
    const cost = BUILDING_UPGRADE_COSTS[currentTier as 1 | 2 | 3];
    if (
      this.countItem('wood') < cost.wood ||
      this.countItem('stone') < cost.stone ||
      this.countItem('iron') < cost.iron
    ) {
      this.notify(`Upgrade to Lv${currentTier + 1} requires ${cost.label}.`, 'warn');
      return;
    }
    if (cost.wood > 0) this.removeItem('wood', cost.wood);
    if (cost.stone > 0) this.removeItem('stone', cost.stone);
    if (cost.iron > 0) this.removeItem('iron', cost.iron);

    const nextTier = (currentTier + 1) as BuildingTier;
    best.data.tier = nextTier;
    best.data.maxHp = BUILDING_TIER_DURABILITY[nextTier];
    best.data.hp = best.data.maxHp;

    this.scene.remove(best.group);
    this.disposeMeshGroup(best.group);
    const rebuilt = createBuildingMesh(best.data.kind, nextTier, this.textures);
    rebuilt.group.position.set(best.data.x, best.data.y, best.data.z);
    rebuilt.group.rotation.y = best.data.rotationY;
    this.scene.add(rebuilt.group);
    best.group = rebuilt.group;
    best.doorPivot = rebuilt.doorPivot;
    best.fireLight = rebuilt.fireLight;
    best.lanternLight = rebuilt.lanternLight;
    best.flames = rebuilt.flames;
    if (best.doorPivot && best.data.isOpen) best.doorPivot.rotation.y = Math.PI * 0.48;

    this.sound.playCraft();
    this.spawnParticleBurst(best.data.x, best.data.y + 1.2, best.data.z, 0x38bdf8, 8);
    this.notify(`Upgraded to Lv${nextTier}: ${BUILDING_TIER_NAMES[nextTier]}!`, 'gain');
    this.syncHud();
  }

  // =========================================================================
  // GAMEPLAY INTERACTIONS & COMBAT
  // =========================================================================

  private getEquippedWeapon(): WeaponKind | null {
    const id = this.hotbar[this.activeHotbarIndex];
    if (!id) return null;
    return ITEMS[id]?.weaponKind ?? null;
  }

  private updatePlayerWeaponVisual(): void {
    const eq = this.getEquippedWeapon();
    (Object.keys(this.playerRig.weaponMeshes) as WeaponKind[]).forEach((k) => {
      this.playerRig.weaponMeshes[k].visible = k === eq;
    });
    if (eq === 'pistol') {
      this.playerRig.muzzleFlash.position.set(0, 0.11, 0.27);
    } else if (eq === 'shotgun') {
      this.playerRig.muzzleFlash.position.set(0, 0.12, 0.75);
    } else {
      this.playerRig.muzzleFlash.position.set(0, 0.105, 0.75);
    }
  }

  private performAttack(): void {
    if (this.attackCooldown > 0 || this.reloadTimer > 0) return;
    const w = this.getEquippedWeapon();
    const stats = w ? WEAPON_STATS[w] : null;
    const damage = stats ? stats.damage : 12; // Bare fists fallback
    const cooldown = stats ? stats.cooldown : 0.45;
    const range = stats ? stats.range : 2.5;

    if (stats?.isRanged && w) {
      if (this.ammoInMag[w] <= 0) {
        this.triggerReload();
        return;
      }
      this.ammoInMag[w]--;
      this.attackCooldown = cooldown;
      this.attackDuration = w === 'bow' ? 0.3 : w === 'crossbow' ? 0.28 : 0.22;
      this.attackAnimTimer = this.attackDuration;
      this.attackKind = w === 'bow' ? 'bow_shoot' : w === 'crossbow' ? 'crossbow_shoot' : 'ranged';
      this.sound.playGunshot(
        w === 'bow'
          ? 'bow'
          : w === 'crossbow'
            ? 'crossbow'
            : w === 'pistol'
              ? 'pistol'
              : w === 'rifle'
                ? 'rifle'
                : 'shotgun'
      );
      this.camShake = Math.max(this.camShake, w === 'shotgun' ? 0.25 : w === 'bow' || w === 'crossbow' ? 0.05 : 0.11);

      const pellets = stats.pellets ?? 1;
      const baseSpread = stats.spread ?? 0.02;
      const spread = this.isAiming ? baseSpread * 0.35 : baseSpread;
      // Face player along camera look when firing
      this.playerYaw = this.camYaw + Math.PI;

      // Trigger Muzzle Flash on firearms
      if (w !== 'bow' && w !== 'crossbow') {
        this.muzzleFlashTimer = 0.065;
        this.playerRig.muzzleFlash.visible = true;
        this.playerRig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
        this.playerRig.muzzleLight.intensity = w === 'shotgun' ? 7.0 : 5.0;
      } else {
        // Bow and crossbow consume 1 durability per shot
        this.damageEquippedTool(1);
      }

      // Compute center-crosshair convergence point from OTS camera
      const camDir = new THREE.Vector3();
      this.camera.getWorldDirection(camDir);
      const aimTarget = this.camera.position.clone().addScaledVector(camDir, 45);

      const rightX = Math.cos(this.camYaw) * 0.34;
      const rightZ = -Math.sin(this.camYaw) * 0.34;
      const fwdX = -Math.sin(this.camYaw) * 0.72;
      const fwdZ = -Math.cos(this.camYaw) * 0.72;
      const origin = new THREE.Vector3(
        this.playerPos.x + rightX + fwdX,
        this.playerPos.y + (this.isCrouching ? 1.05 : 1.44),
        this.playerPos.z + rightZ + fwdZ
      );
      const baseDir = aimTarget.sub(origin).normalize();

      const isArrowOrBolt = w === 'bow' || w === 'crossbow';
      for (let i = 0; i < pellets; i++) {
        const dir = baseDir.clone();
        dir.x += (Math.random() - 0.5) * spread;
        dir.y += (Math.random() - 0.5) * spread;
        dir.z += (Math.random() - 0.5) * spread;
        dir.normalize();
        const pGeo = isArrowOrBolt
          ? new THREE.CylinderGeometry(0.022, 0.022, w === 'crossbow' ? 0.52 : 0.72, 6)
          : new THREE.CylinderGeometry(0.022, 0.022, 1.45, 5);
        pGeo.rotateX(Math.PI / 2);
        const pMat = new THREE.MeshBasicMaterial({
          color: w === 'crossbow' ? 0x38bdf8 : isArrowOrBolt ? 0xfbbf24 : 0xfef08a,
          transparent: !isArrowOrBolt,
          opacity: isArrowOrBolt ? 1.0 : 0.92,
        });
        const mesh = new THREE.Mesh(pGeo, pMat);
        mesh.position.copy(origin);
        mesh.lookAt(origin.clone().add(dir));
        this.scene.add(mesh);
        this.projectiles.push({
          mesh,
          pos: origin.clone(),
          vel: dir.multiplyScalar(w === 'crossbow' ? 62 : isArrowOrBolt ? 46 : 108),
          damage: stats.damage,
          life: isArrowOrBolt ? 1.8 : 0.95,
          isArrow: isArrowOrBolt,
        });
      }
      if (this.ammoInMag[w] === 0 && stats.ammoItemId && this.countItem(stats.ammoItemId) > 0) {
        this.reloadDuration = Math.max(0.25, stats.reloadTime);
        this.reloadTimer = this.reloadDuration;
        this.sound.playReload();
      }
      this.syncHud();
      return;
    }

    // Melee Attack & Resource Harvesting
    const isSpear = w === 'spear' || w === 'stone_spear' || w === 'iron_spear';
    const isKnife = w === 'hunting_knife';
    this.attackCooldown = cooldown;
    this.attackDuration = isKnife ? 0.24 : isSpear ? 0.36 : 0.32;
    this.attackAnimTimer = this.attackDuration;
    this.attackKind = isSpear ? 'thrust' : isKnife ? 'slash' : 'melee';
    this.sound.playSwing();
    this.playerYaw = this.camYaw + Math.PI;

    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);

    // 1. Check Creature Hits
    let hitAny = false;
    for (const c of this.creatures) {
      if (c.state === 'dead') continue;
      const dx = c.x - this.playerPos.x;
      const dz = c.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= range) {
        const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.01, dist);
        if (dot > (isSpear ? 0.38 : 0.25) || dist < 1.6) {
          const isCrit = this.isCrouching || !this.isGrounded;
          const finalDmg = isCrit ? Math.round(damage * 1.35) : damage;
          this.damageCreature(c, finalDmg, isCrit);
          hitAny = true;
        }
      }
    }
    if (hitAny && w) {
      this.damageEquippedTool(1);
    }

    // 2. Check Resource Nodes (Trees, Stone, Iron, Food bushes) within realistic melee reach
    if (!hitAny) {
      const node = this.findNearestResourceNode(
        ['tree', 'palm', 'stone', 'iron', 'berry', 'mushroom', 'poison_mushroom', 'apple', 'coconut'],
        Math.min(3.2, range + 0.25)
      );
      if (node) {
        if (node.kind === 'tree' || node.kind === 'palm') {
          this.attackKind = 'chop';
          this.attackDuration = 0.34;
          this.attackAnimTimer = 0.34;
          this.hitResourceNode(node);
        } else if (node.kind === 'stone' || node.kind === 'iron') {
          this.attackKind = 'mine';
          this.attackDuration = 0.38;
          this.attackAnimTimer = 0.38;
          this.hitResourceNode(node);
        } else {
          this.collectForageNode(node);
        }
      }
    }
  }

  private getEquippedToolSlot(): { index: number; slot: InventorySlot } | null {
    const id = this.hotbar[this.activeHotbarIndex];
    if (!id) return null;
    const index = this.inventory.findIndex((s) => s && s.itemId === id);
    if (index === -1) return null;
    return { index, slot: this.inventory[index]! };
  }

  private damageEquippedTool(cost = 1): void {
    const found = this.getEquippedToolSlot();
    if (!found) return;
    const { index, slot } = found;
    if (slot.durability === undefined) return;
    slot.durability = Math.max(0, slot.durability - cost);
    if (slot.durability <= 0) {
      const name = ITEMS[slot.itemId]?.name ?? slot.itemId;
      this.inventory[index] = null;
      for (let i = 0; i < this.hotbar.length; i++) {
        if (this.hotbar[i] === slot.itemId && this.countItem(slot.itemId) === 0) {
          this.hotbar[i] = null;
        }
      }
      this.sound.playChop(true);
      this.notify(`${name} broke! Craft a new tool.`, 'warn');
      this.updatePlayerWeaponVisual();
    }
    this.callbacks.onInventoryChange([...this.inventory], [...this.hotbar]);
    this.syncHud();
  }

  private spawnDroppedResource(itemId: string, quantity: number, x: number, z: number, yOverride?: number): void {
    const y = yOverride ?? getTerrainHeight(x, z);
    const mesh = createDroppedResourceMesh(itemId, this.textures);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.droppedResources.push({
      id: `drop_${this.dropSeq++}`,
      itemId,
      quantity,
      x,
      y,
      z,
      age: Math.random() * Math.PI * 2,
      mesh,
    });
  }

  private collectDroppedResource(drop: DroppedResource): void {
    const def = ITEMS[drop.itemId];
    if (!this.addItem(drop.itemId, drop.quantity)) {
      this.notify('Inventory full!', 'warn');
      return;
    }
    this.scene.remove(drop.mesh);
    this.disposeMeshGroup(drop.mesh);
    const idx = this.droppedResources.indexOf(drop);
    if (idx !== -1) this.droppedResources.splice(idx, 1);
    this.sound.playPickup();
    this.notify(`+${drop.quantity} ${def?.name ?? drop.itemId}`, 'gain');
  }

  private findNearestDroppedResource(maxDist: number): DroppedResource | null {
    let best: DroppedResource | null = null;
    let bestD = maxDist;
    for (const d of this.droppedResources) {
      const dist = Math.hypot(d.x - this.playerPos.x, d.z - this.playerPos.z);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  private findNearestResourceNode(kinds: ResourceNode['kind'][], maxDist: number): ResourceNode | null {
    let best: ResourceNode | null = null;
    let bestD = maxDist;
    for (const node of this.world.resourceNodes) {
      if (node.respawnTimer > 0 || node.falling) continue;
      if (!kinds.includes(node.kind)) continue;
      const d = Math.hypot(node.x - this.playerPos.x, node.z - this.playerPos.z);
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }

  private hitResourceNode(node: ResourceNode): void {
    const w = this.getEquippedWeapon();
    const isTree = node.kind === 'tree' || node.kind === 'palm';
    const isRock = node.kind === 'stone' || node.kind === 'iron';

    let dmg = 8;
    let durabilityCost = 0;
    if (isTree) {
      if (w === 'iron_axe') {
        dmg = 34;
        durabilityCost = 1;
      } else if (w === 'stone_axe') {
        dmg = 24;
        durabilityCost = 1;
      } else if (w === 'wooden_axe') {
        dmg = 18;
        durabilityCost = 1;
      } else {
        dmg = 8;
        if (w) durabilityCost = 1;
        this.notify('Tip: Equip an Axe to chop trees faster!', 'info');
      }
    } else if (isRock) {
      if (w === 'iron_pickaxe') {
        dmg = 36;
        durabilityCost = 1;
      } else if (w === 'stone_pickaxe') {
        dmg = 26;
        durabilityCost = 1;
      } else if (w === 'iron_axe' || w === 'stone_axe') {
        dmg = 15;
        durabilityCost = 2;
      } else {
        dmg = 7;
        if (w) durabilityCost = 2;
        this.notify('Tip: Equip a Pickaxe to mine rocks faster!', 'info');
      }
    }

    node.hp = Math.max(0, node.hp - dmg);
    node.shakeTimer = 0.22;
    this.stats.energy = Math.max(0, this.stats.energy - 0.35);
    this.sound.playChop(isRock);
    this.spawnParticleBurst(node.x, node.y + 1.1, node.z, isRock ? 0xfbbf24 : 0x8b5a2b, isRock ? 9 : 6);
    this.hitstopTimer = 0.04;
    this.camShake = Math.max(this.camShake, 0.08);
    if (durabilityCost > 0) this.damageEquippedTool(durabilityCost);

    if (isTree) {
      const woodHit = w === 'iron_axe' ? 2 : 1;
      this.addItem('wood', woodHit);
      if (Math.random() < 0.45) this.addItem('leaves', 1);
      if (Math.random() < 0.4) this.addItem('fiber', 1);
      this.notify(`+${woodHit} Wood`, 'gain');
    } else if (node.kind === 'stone') {
      const qty = w === 'iron_pickaxe' ? 3 : w === 'stone_pickaxe' ? 2 : 1;
      this.addItem('stone', qty);
      this.notify(`+${qty} Stone`, 'gain');
    } else if (node.kind === 'iron') {
      const ironQty = w === 'iron_pickaxe' ? 2 : 1;
      this.addItem('iron', ironQty);
      this.addItem('stone', 1);
      this.notify(`+${ironQty} Iron Ore, +1 Stone`, 'gain');
    }

    if (node.hp <= 0) {
      if (isTree) {
        node.falling = true;
        node.fallProgress = 0;
        node.fallAngle = Math.atan2(node.x - this.playerPos.x, node.z - this.playerPos.z);
        const dropCount = node.kind === 'palm' ? 2 : 3;
        for (let i = 0; i < dropCount; i++) {
          const ang = (i / dropCount) * Math.PI * 2 + 0.4;
          this.spawnDroppedResource('wood', 1, node.x + Math.cos(ang) * 1.4, node.z + Math.sin(ang) * 1.4);
        }
        if (node.kind === 'palm') {
          this.spawnDroppedResource('coconut', 1, node.x - 1.1, node.z + 0.8);
        }
        this.notify('Tree felled! Collect fallen wood logs.', 'gain');
      } else {
        node.respawnTimer = 65;
        node.mesh.visible = false;
        if (node.kind === 'iron') {
          this.spawnDroppedResource('iron', 2, node.x + 0.7, node.z);
          this.spawnDroppedResource('stone', 2, node.x - 0.7, node.z + 0.5);
          this.notify('Iron vein shattered! Collect dropped ore.', 'gain');
        } else {
          this.spawnDroppedResource('stone', 2, node.x + 0.6, node.z - 0.5);
          this.notify('Boulder mined! Collect stone chunks.', 'gain');
        }
      }
    }
  }

  private collectForageNode(node: ResourceNode): void {
    node.respawnTimer = 45;
    node.mesh.visible = false;
    this.sound.playPickup();

    if (node.kind === 'berry') {
      this.addItem('berries', 2);
      this.addItem('fiber', 1);
      this.notify('+2 Berries, +1 Fiber', 'gain');
    } else if (node.kind === 'mushroom') {
      this.addItem('mushroom', 2);
      this.notify('+2 Forest Mushrooms', 'gain');
    } else if (node.kind === 'poison_mushroom') {
      this.addItem('poison_mushroom', 2);
      this.notify('+2 Toxic Redcap Mushrooms (Poisonous!)', 'warn');
    } else if (node.kind === 'apple') {
      this.addItem('apple', 2);
      this.notify('+2 Wild Apples', 'gain');
    } else if (node.kind === 'coconut') {
      this.addItem('coconut', 2);
      this.notify('+2 Coconuts', 'gain');
    } else if (node.kind === 'fish') {
      this.addItem('raw_fish', 1);
      this.sound.playFootstep('water');
      this.notify('+1 Fresh Island Fish caught!', 'gain');
    }
  }

  private isNearFreshWater(radius: number): boolean {
    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    if (isFreshWaterAt(px, pz) && this.playerPos.y < WATER_LEVEL + 1.4) return true;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sx = px + Math.cos(a) * radius;
      const sz = pz + Math.sin(a) * radius;
      if (isFreshWaterAt(sx, sz)) return true;
    }
    return false;
  }

  private drinkFromFreshWater(sourceName: string): void {
    this.stats.thirst = Math.min(100, this.stats.thirst + 35);
    const emptyBottles = this.countItem('empty_bottle');
    if (emptyBottles > 0) {
      this.removeItem('empty_bottle', emptyBottles);
      this.addItem('clean_water', emptyBottles);
      this.notify(`Drank ${sourceName} & refilled ${emptyBottles} Water Bottle(s)!`, 'gain');
    } else {
      this.notify(`Drank ${sourceName} (+35 Thirst)`, 'gain');
    }
    this.sound.playFootstep('water');
  }

  private damageCreature(c: ActiveCreature, dmg: number, isCrit = false): void {
    c.hp = Math.max(0, c.hp - dmg);
    c.hitFlashTimer = 0.18;
    c.hitReactTimer = 0.24;
    this.hitstopTimer = 0.04;
    this.camShake = Math.max(this.camShake, isCrit ? 0.13 : 0.09);

    const willKill = c.hp <= 0;
    this.hitMarkerTimer = 0.26;
    this.lastDamageDealt = {
      amount: dmg,
      label: c.kind.toUpperCase(),
      isKill: willKill,
      crit: isCrit,
    };
    this.lastDamageTimer = 1.6;
    this.targetEnemy = c;
    this.targetEnemyTimer = 5.0;

    this.sound.playEnemyHit(willKill);
    this.sound.playHurt();
    this.spawnParticleBurst(c.x, c.y + 0.9, c.z, 0xdc2626, isCrit ? 10 : 7);

    // Subtle knockback impulse away from player
    const kx = c.x - this.playerPos.x;
    const kz = c.z - this.playerPos.z;
    const kLen = Math.max(0.1, Math.hypot(kx, kz));
    const nx = c.x + (kx / kLen) * 0.45;
    const nz = c.z + (kz / kLen) * 0.45;
    if (getTerrainHeight(nx, nz) > WATER_LEVEL + 0.3 && Math.hypot(nx, nz) < ISLAND_RADIUS - 6) {
      c.x = nx;
      c.z = nz;
      c.y = getTerrainHeight(nx, nz);
    }

    if (!c.aggressive && c.kind !== 'deer') {
      c.aggressive = true;
    }
    if (c.kind === 'deer' && !willKill) {
      c.state = 'flee';
      c.stateTimer = 5.0;
    } else if (!willKill) {
      c.state = 'chase';
    }

    if (willKill) {
      c.state = 'dead';
      c.deathProgress = 0;
      c.respawnTimer = 55;
      this.kills++;

      if (c.kind === 'zombie') {
        const ammoKinds = ['ammo_9mm', 'ammo_rifle', 'ammo_shells', 'bolts'];
        const droppedAmmo = ammoKinds[Math.floor(Math.random() * ammoKinds.length)];
        this.spawnDroppedResource('bandage', 1, c.x - 0.35, c.z + 0.2);
        this.spawnDroppedResource(droppedAmmo, 5, c.x + 0.4, c.z - 0.25);
        this.notify(`Defeated Zombie! Collect Bandage & Ammo drop`, 'gain');
      } else {
        const usingKnife = this.getEquippedWeapon() === 'hunting_knife';
        const meatQty = (c.kind === 'bear' ? 3 : 2) + (usingKnife ? 1 : 0);
        const hideQty = (c.kind === 'bear' ? 2 : 1) + (usingKnife ? 1 : 0);
        this.spawnDroppedResource('raw_meat', meatQty, c.x - 0.35, c.z + 0.2);
        this.spawnDroppedResource('skin', hideQty, c.x + 0.35, c.z - 0.2);
        this.notify(
          `Hunted ${c.kind.toUpperCase()}! Dropped Meat & Hide${usingKnife ? ' (Knife Bonus!)' : ''}`,
          'gain'
        );
      }
      this.sound.playPickup();
    }
    this.syncHud();
  }

  private getContextInteractTarget(): { prompt: string; action: () => void } | null {
    const px = this.playerPos.x;
    const pz = this.playerPos.z;

    // 1. Quest Nodes
    for (const q of this.world.questNodes) {
      if (Math.hypot(q.x - px, q.z - pz) < 3.8) {
        if (q.id === 'blackbox' && !this.mystery.blackBoxFound) {
          return {
            prompt: '[E] Inspect Flight 404 Black Box',
            action: () => {
              this.mystery.blackBoxFound = true;
              this.sound.playCraft();
              this.notify('Black Box Log: Signal points to Blackwater Military Camp (NE)!', 'quest');
            },
          };
        }
        if (q.id === 'cipher' && !this.mystery.militaryCipherFound) {
          return {
            prompt: '[E] Download Military Cipher & Transceiver',
            action: () => {
              this.mystery.militaryCipherFound = true;
              this.addItem('radio_part', 1);
              this.sound.playCraft();
              this.notify('Found Transceiver Core! Ancient power source detected in NE Cavern.', 'quest');
            },
          };
        }
        if (q.id === 'artifact' && !this.mystery.caveArtifactFound) {
          return {
            prompt: '[E] Extract Ancient Power Crystal',
            action: () => {
              this.mystery.caveArtifactFound = true;
              this.addItem('radio_part', 1);
              this.sound.playCraft();
              this.notify('Power Crystal secured! Repair the Signal Peak Radio Relay to escape!', 'quest');
            },
          };
        }
        if (q.id === 'beacon' && !this.mystery.beaconRepaired) {
          const ready = this.countItem('radio_part') >= 1 && this.countItem('iron') >= 4;
          return {
            prompt: ready ? '[E] Repair & Activate Rescue Beacon (ESCAPE!)' : 'Need Transceiver Core + 4 Iron Ore to Activate',
            action: () => {
              if (!ready) {
                this.notify('Collect Transceiver Core (Military/Cave/Monolith) & 4 Iron Ore!', 'warn');
                return;
              }
              this.removeItem('radio_part', 1);
              this.removeItem('iron', 4);
              this.mystery.beaconRepaired = true;
              this.sound.playCraft();
              this.saveGame(false);
              this.setPhase('victory');
            },
          };
        }
      }
    }

    // 2. Loot Crates
    for (const c of this.world.lootCrates) {
      if (!c.looted && Math.hypot(c.x - px, c.z - pz) < 3.1) {
        return {
          prompt: `[E] Loot ${c.label}`,
          action: () => {
            c.looted = true;
            c.lidMesh.rotation.x = -1.1;
            for (const it of c.items) this.addItem(it.itemId, it.quantity);
            this.sound.playPickup();
            this.notify(`Looted ${c.label}!`, 'gain');
          },
        };
      }
    }

    // 3. Player Buildings & Interactive Interiors
    for (const b of this.buildings) {
      if (Math.hypot(b.data.x - px, b.data.z - pz) < 3.2) {
        if (b.data.kind === 'wooden_door') {
          return {
            prompt: `[E] ${b.data.isOpen ? 'Close' : 'Open'} Door`,
            action: () => {
              b.data.isOpen = !b.data.isOpen;
              if (b.doorPivot) b.doorPivot.rotation.y = b.data.isOpen ? Math.PI * 0.48 : 0;
              this.sound.playPickup();
            },
          };
        }
        if (b.data.kind === 'lantern') {
          const lit = b.data.isLit !== false;
          return {
            prompt: `[E] Turn Lantern ${lit ? 'OFF' : 'ON'}`,
            action: () => {
              b.data.isLit = !lit;
              if (b.lanternLight) b.lanternLight.intensity = b.data.isLit ? 5.2 : 0;
              const bulb = b.group.getObjectByName('LanternBulb') as THREE.Mesh | undefined;
              if (bulb && bulb.material instanceof THREE.MeshStandardMaterial) {
                bulb.material.emissiveIntensity = b.data.isLit ? 2.0 : 0.0;
              }
              this.sound.playPickup();
              this.notify(`Lantern turned ${b.data.isLit ? 'ON' : 'OFF'}.`, 'info');
            },
          };
        }
        if (b.data.kind === 'campfire' || b.data.kind === 'cooking_station') {
          const stationName = b.data.kind === 'cooking_station' ? 'Cooking Station' : 'Campfire';
          if (this.countItem('raw_meat') > 0) {
            return {
              prompt: `[E] Cook Raw Meat at ${stationName}`,
              action: () => {
                this.removeItem('raw_meat', 1);
                this.addItem('cooked_meat', 1);
                this.sound.playCraft();
                this.notify(`Cooked 1x Steak at ${stationName}!`, 'gain');
              },
            };
          }
          if (this.countItem('raw_fish') > 0) {
            return {
              prompt: `[E] Grill Raw Fish at ${stationName}`,
              action: () => {
                this.removeItem('raw_fish', 1);
                this.addItem('cooked_fish', 1);
                this.sound.playCraft();
                this.notify(`Grilled 1x Island Fish at ${stationName}!`, 'gain');
              },
            };
          }
        }
        if (b.data.kind === 'bed') {
          return {
            prompt: '[E] Sleep in Timber Bed (+100% Energy & +40 HP)',
            action: () => {
              this.stats.energy = 100;
              this.stats.stamina = 100;
              this.stats.health = Math.min(100, this.stats.health + 40);
              this.timeOfDay = (this.timeOfDay + 6) % 24;
              this.sound.playPickup();
              this.notify('Slept comfortably 6 hours. Full Energy & +40 HP!', 'gain');
            },
          };
        }
        if (b.data.kind === 'sleeping_bag' || b.data.kind === 'shelter') {
          const restLabel = b.data.kind === 'sleeping_bag' ? 'Sleeping Bag' : 'Shelter';
          return {
            prompt: `[E] Rest in ${restLabel} (+Energy & Warmth)`,
            action: () => {
              this.stats.energy = Math.min(100, this.stats.energy + 55);
              this.stats.stamina = 100;
              this.stats.health = Math.min(100, this.stats.health + 20);
              this.timeOfDay = (this.timeOfDay + 4) % 24;
              this.sound.playPickup();
              this.notify(`Rested 4 hours in ${restLabel}. Energy & Health restored!`, 'info');
            },
          };
        }
        if (b.data.kind === 'table') {
          return {
            prompt: '[E] Organize Rations at Table (+10 Energy)',
            action: () => {
              this.stats.energy = Math.min(100, this.stats.energy + 10);
              this.sound.playPickup();
              this.notify('Sorted supplies at table (+10 Energy).', 'info');
            },
          };
        }
        if (b.data.kind === 'water_container') {
          return {
            prompt: '[E] Drink Clean Rainwater (+35 Thirst)',
            action: () => this.drinkFromFreshWater('Rain Collector'),
          };
        }
        if (b.data.kind === 'storage_box') {
          return {
            prompt: '[E] Open Storage Chest',
            action: () => {
              this.activeStorageId = b.data.id;
              this.callbacks.onOpenStorage(b.data.id, [...(b.data.storage ?? [])]);
              this.syncHud();
            },
          };
        }
      }
    }

    // 4. Dropped Collectible Resources (Wood Logs, Stone/Iron Chunks, Coconuts)
    const nearbyDrop = this.findNearestDroppedResource(2.6);
    if (nearbyDrop) {
      const def = ITEMS[nearbyDrop.itemId];
      return {
        prompt: `[E] Collect ${nearbyDrop.quantity}x ${def?.name ?? nearbyDrop.itemId}`,
        action: () => this.collectDroppedResource(nearbyDrop),
      };
    }

    // 5. Collectible Food Sources (Berries, Mushrooms, Apples, Coconuts, Fish)
    const forage = this.findNearestResourceNode(['berry', 'mushroom', 'poison_mushroom', 'apple', 'coconut', 'fish'], 2.6);
    if (forage) {
      const labels: Record<string, string> = {
        berry: '[E] Collect Wild Berries',
        mushroom: '[E] Collect Forest Mushroom',
        poison_mushroom: '[E] Collect Redcap Mushroom (Caution!)',
        apple: '[E] Collect Wild Apples',
        coconut: '[E] Collect Coconut',
        fish: '[E] Catch Fresh Fish',
      };
      return {
        prompt: labels[forage.kind] ?? '[E] Collect Food',
        action: () => this.collectForageNode(forage),
      };
    }

    // 6. Fresh Water Drinking (Emerald Lagoon / River)
    if (this.isNearFreshWater(2.8)) {
      return {
        prompt: '[E] Drink Fresh Lagoon Water (+35 Thirst)',
        action: () => this.drinkFromFreshWater('Fresh Lagoon Water'),
      };
    }

    // 7. Abandoned Wooden Houses
    for (const house of this.world.abandonedHouses) {
      if (!house.searched && Math.hypot(house.x - px, house.z - pz) < 3.8) {
        return {
          prompt: `[E] Search ${house.name}`,
          action: () => {
            house.searched = true;
            this.addItem('wood', 4);
            this.addItem('fiber', 3);
            this.addItem('bandage', 1);
            this.sound.playPickup();
            this.notify(`Searched ${house.name}: +4 Wood, +3 Fiber, +1 Bandage`, 'gain');
          },
        };
      }
    }

    // 8. Trees, Palms, Stone & Iron Boulders
    const harvestNode = this.findNearestResourceNode(['tree', 'palm', 'stone', 'iron'], 3.2);
    if (harvestNode) {
      const label =
        harvestNode.kind === 'palm'
          ? '[E] Chop Palm Tree'
          : harvestNode.kind === 'tree'
          ? '[E] Chop Tree'
          : harvestNode.kind === 'iron'
          ? '[E] Mine Iron Ore'
          : '[E] Mine Stone Rock';
      return {
        prompt: label,
        action: () => {
          const isTree = harvestNode.kind === 'tree' || harvestNode.kind === 'palm';
          this.attackKind = isTree ? 'chop' : 'mine';
          this.attackDuration = isTree ? 0.34 : 0.38;
          this.attackAnimTimer = this.attackDuration;
          this.hitResourceNode(harvestNode);
        },
      };
    }

    return null;
  }

  private performInteract(): void {
    const target = this.getContextInteractTarget();
    if (target) {
      target.action();
      this.syncHud();
    }
  }

  // =========================================================================
  // BUILDING SYSTEM (Snapping, Distance Move, Slope & Collision Validation)
  // =========================================================================

  private updateBuildPreview(): void {
    if (!this.buildModeItem || !this.buildPreviewGroup || !this.buildPreviewMat) return;
    const dist = this.buildDistance;
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    let tx = this.playerPos.x + fwdX * dist;
    let tz = this.playerPos.z + fwdZ * dist;
    let ty = getTerrainHeight(tx, tz);

    const snapStructures: BuildingKind[] = [
      'wooden_foundation',
      'wooden_floor',
      'wooden_wall',
      'window_wall',
      'wooden_door',
      'wooden_roof',
      'stairs',
      'pillars',
    ];

    if (snapStructures.includes(this.buildModeItem)) {
      let snapped = false;
      for (const b of this.buildings) {
        const isDeck = b.data.kind === 'wooden_foundation' || b.data.kind === 'wooden_floor';
        if (isDeck) {
          const d = Math.hypot(b.data.x - tx, b.data.z - tz);
          if (d < 4.6 && (this.buildModeItem === 'wooden_foundation' || this.buildModeItem === 'wooden_floor')) {
            const dx = tx - b.data.x;
            const dz = tz - b.data.z;
            if (Math.abs(dx) > Math.abs(dz)) {
              tx = b.data.x + Math.sign(dx) * 4.0;
              tz = b.data.z;
            } else {
              tx = b.data.x;
              tz = b.data.z + Math.sign(dz) * 4.0;
            }
            ty = b.data.y;
            snapped = true;
            break;
          } else if (d < 3.6 && this.buildModeItem !== 'wooden_foundation' && this.buildModeItem !== 'wooden_floor') {
            ty = b.data.kind === 'wooden_foundation' ? b.data.y + 0.62 : b.data.y + 0.22;
            if (this.buildModeItem === 'wooden_roof' || this.buildModeItem === 'stairs') {
              tx = b.data.x;
              tz = b.data.z;
            } else if (this.buildModeItem === 'pillars') {
              const sx = tx >= b.data.x ? 1.85 : -1.85;
              const sz = tz >= b.data.z ? 1.85 : -1.85;
              tx = b.data.x + sx;
              tz = b.data.z + sz;
            } else {
              const dx = tx - b.data.x;
              const dz = tz - b.data.z;
              if (Math.abs(dx) > Math.abs(dz)) {
                tx = b.data.x + Math.sign(dx) * 1.9;
                tz = b.data.z;
                this.buildRotationY = Math.PI / 2;
              } else {
                tx = b.data.x;
                tz = b.data.z + Math.sign(dz) * 1.9;
                this.buildRotationY = 0;
              }
            }
            snapped = true;
            break;
          }
        }
      }
      if (!snapped) {
        tx = Math.round(tx * 2) / 2;
        tz = Math.round(tz * 2) / 2;
      }
    }

    // Place interior furniture nicely atop decks if standing on/aiming at a floor/foundation
    const interiorOrProp: BuildingKind[] = ['bed', 'table', 'lantern', 'cooking_station', 'storage_box', 'workbench', 'sleeping_bag'];
    if (interiorOrProp.includes(this.buildModeItem)) {
      for (const b of this.buildings) {
        if ((b.data.kind === 'wooden_foundation' || b.data.kind === 'wooden_floor') && Math.abs(tx - b.data.x) < 1.95 && Math.abs(tz - b.data.z) < 1.95) {
          ty = Math.max(ty, b.data.kind === 'wooden_foundation' ? b.data.y + 0.63 : b.data.y + 0.22);
          break;
        }
      }
    }

    this.buildPreviewPos.set(tx, ty, tz);
    this.buildPreviewGroup.position.copy(this.buildPreviewPos);
    this.buildPreviewGroup.rotation.y = this.buildRotationY;

    // Comprehensive Placement Collision Check: Water, Steep Slope, Player, Props, Trees/Rocks, Existing Buildings
    let valid = ty > WATER_LEVEL + 0.15;
    const hDiffX = Math.abs(getTerrainHeight(tx + 1.4, tz) - getTerrainHeight(tx - 1.4, tz));
    const hDiffZ = Math.abs(getTerrainHeight(tx, tz + 1.4) - getTerrainHeight(tx, tz - 1.4));
    if (hDiffX > 2.4 || hDiffZ > 2.4) valid = false;

    if (Math.hypot(tx - this.playerPos.x, tz - this.playerPos.z) < 1.15) valid = false;

    if (valid) {
      const pieceRad =
        this.buildModeItem === 'wooden_foundation' || this.buildModeItem === 'wooden_floor' || this.buildModeItem === 'wooden_roof'
          ? 1.9
          : this.buildModeItem === 'watchtower' || this.buildModeItem === 'shelter'
            ? 1.75
            : this.buildModeItem === 'wooden_wall' || this.buildModeItem === 'window_wall' || this.buildModeItem === 'wooden_door'
              ? 1.4
              : 0.9;

      for (const c of this.world.staticColliders) {
        if (Math.hypot(tx - c.x, tz - c.z) < c.radius + pieceRad * 0.65) {
          valid = false;
          break;
        }
      }
      if (valid) {
        for (const box of this.world.staticBoxes) {
          const cosB = Math.cos(box.rotY);
          const sinB = Math.sin(box.rotY);
          const dx = tx - box.x;
          const dz = tz - box.z;
          const lx = Math.abs(dx * cosB - dz * sinB);
          const lz = Math.abs(dx * sinB + dz * cosB);
          if (lx < box.halfW + pieceRad * 0.5 && lz < box.halfD + pieceRad * 0.5 && Math.abs(ty - box.y) < box.halfH + 1.5) {
            valid = false;
            break;
          }
        }
      }
    }
    if (valid) {
      for (const r of this.world.resourceNodes) {
        if (r.respawnTimer <= 0 && (r.kind === 'tree' || r.kind === 'palm' || r.kind === 'stone' || r.kind === 'iron')) {
          if (Math.hypot(tx - r.x, tz - r.z) < r.colliderRadius + 0.9) {
            valid = false;
            break;
          }
        }
      }
    }
    if (valid) {
      const isDeckOrRoof =
        this.buildModeItem === 'wooden_foundation' ||
        this.buildModeItem === 'wooden_floor' ||
        this.buildModeItem === 'wooden_roof';
      for (const b of this.buildings) {
        const dist = Math.hypot(b.data.x - tx, b.data.z - tz);
        if (dist < 0.75 && Math.abs(b.data.y - ty) < 0.8) {
          valid = false;
          break;
        }
        if (isDeckOrRoof && b.data.kind === this.buildModeItem && dist < 3.45 && Math.abs(b.data.y - ty) < 0.8) {
          valid = false;
          break;
        }
      }
    }
    this.buildPreviewValid = valid;
    this.buildPreviewMat.color.setHex(valid ? 0x22c55e : 0xef4444);
  }

  private confirmPlaceBuilding(): void {
    if (!this.buildModeItem || !this.buildPreviewValid) {
      this.notify('Cannot place structure here (blocked or too steep)!', 'warn');
      return;
    }
    const itemEntry = Object.values(ITEMS).find((i) => i.buildingKind === this.buildModeItem);
    if (!itemEntry || !this.removeItem(itemEntry.id, 1)) {
      this.exitBuildMode();
      return;
    }

    const baseHp = BUILDING_TIER_DURABILITY[1];
    const data: PlacedBuildingData = {
      id: `bld_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      kind: this.buildModeItem,
      x: this.buildPreviewPos.x,
      y: this.buildPreviewPos.y,
      z: this.buildPreviewPos.z,
      rotationY: this.buildRotationY,
      tier: 1,
      hp: baseHp,
      maxHp: baseHp,
      isOpen: false,
      isLit: this.buildModeItem === 'lantern' ? true : undefined,
      storage: this.buildModeItem === 'storage_box' ? [] : undefined,
    };
    this.spawnBuildingRuntime(data);
    this.sound.playCraft();
    this.spawnParticleBurst(data.x, data.y + 0.6, data.z, 0xd97706, 6);
    this.notify(`Built ${itemEntry.name}!`, 'gain');

    if (this.countItem(itemEntry.id) <= 0) {
      this.exitBuildMode();
    }
    this.syncHud();
  }

  private spawnBuildingRuntime(data: PlacedBuildingData): void {
    const tier = (data.tier || 1) as BuildingTier;
    const maxHp = data.maxHp ?? BUILDING_TIER_DURABILITY[tier];
    data.tier = tier;
    data.maxHp = maxHp;
    data.hp = data.hp ?? maxHp;

    const built = createBuildingMesh(data.kind, tier, this.textures);
    built.group.position.set(data.x, data.y, data.z);
    built.group.rotation.y = data.rotationY;
    if (built.doorPivot && data.isOpen) built.doorPivot.rotation.y = Math.PI * 0.48;
    if (built.lanternLight && data.isLit === false) {
      built.lanternLight.intensity = 0;
      const bulb = built.group.getObjectByName('LanternBulb') as THREE.Mesh | undefined;
      if (bulb && bulb.material instanceof THREE.MeshStandardMaterial) {
        bulb.material.emissiveIntensity = 0;
      }
    }
    this.scene.add(built.group);
    this.buildings.push({ data, ...built });
  }

  private isNearBuildingKind(kind: BuildingKind, radius: number): boolean {
    return this.buildings.some(
      (b) => b.data.kind === kind && Math.hypot(b.data.x - this.playerPos.x, b.data.z - this.playerPos.z) <= radius
    );
  }

  private spawnParticleBurst(x: number, y: number, z: number, color: number, count: number): void {
    let spawned = 0;
    const maxAllowed = this.settings.graphicsQuality === 'low' ? Math.min(3, count) : count;
    for (let i = 0; i < this.particlePool.length && spawned < maxAllowed; i++) {
      const p = this.particlePool[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0.45 + Math.random() * 0.25;
      p.vel.set((Math.random() - 0.5) * 4.5, 2 + Math.random() * 3.5, (Math.random() - 0.5) * 4.5);
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(1);
      (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      p.mesh.visible = true;
      spawned++;
    }
  }

  // =========================================================================
  // SIMULATION TICK (60fps)
  // =========================================================================

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();

      const fpsCap = this.settings.targetFps ?? 60;
      if (!this.isSoftwareGl && fpsCap > 0) {
        const minInterval = 1000 / fpsCap;
        if (now - this.lastRenderTime < minInterval * 0.92) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
      }
      this.lastRenderTime = now;

      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      this.fpsFrames++;
      const fpsElapsed = now - this.fpsLastSample;
      if (fpsElapsed >= 500) {
        this.currentFps = Math.max(1, Math.round((this.fpsFrames * 1000) / fpsElapsed));
        this.fpsFrames = 0;
        this.fpsLastSample = now;
      }

      this.update(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number): void {
    // Animate ocean water ripples, player splash rings, & instanced grass wind shader
    const elapsed = performance.now() * 0.001;
    if (this.waterMaterial?.userData?.shader) {
      this.waterMaterial.userData.shader.uniforms.uTime.value = elapsed;
      this.waterMaterial.userData.shader.uniforms.uPlayerPos.value.copy(this.playerPos);
    }
    this.textures.waterNormal.offset.set(elapsed * 0.025, elapsed * 0.018);

    const windStrength = this.weather === 'storm' ? 2.1 : this.weather === 'wind' ? 1.75 : 1.0;
    if (this.world.grassMaterial?.userData?.shader) {
      this.world.grassMaterial.userData.shader.uniforms.uTime.value = elapsed;
      this.world.grassMaterial.userData.shader.uniforms.uWindStrength.value = windStrength;
      this.world.grassMaterial.userData.shader.uniforms.uPlayerPos.value.copy(this.playerPos);
    }
    for (const fMat of this.world.foliageMaterials) {
      if (fMat.userData?.shader) {
        fMat.userData.shader.uniforms.uTime.value = elapsed;
        fMat.userData.shader.uniforms.uWindStrength.value = windStrength;
      }
    }

    if (this.phase === 'title') {
      this.titleAngle += dt * 0.085;
      const centerX = 0;
      const centerZ = 60;
      this.camera.position.set(
        centerX + Math.sin(this.titleAngle) * 340,
        105 + Math.sin(this.titleAngle * 1.5) * 16,
        centerZ + Math.cos(this.titleAngle) * 340
      );
      this.camera.lookAt(0, 14, 20);
      this.skyDome.position.copy(this.camera.position);
      this.updateEnvironmentLighting(dt);
      return;
    }

    if (this.phase !== 'playing') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.pollGamepad(dt);
    this.updateTimers(dt);
    this.updatePlayerMovement(dt);
    this.updateCamera(dt);
    this.updateDayNightAndWeather(dt);
    this.updateEnvironmentLighting(dt);
    this.updateProjectilesAndParticles(dt);
    this.updateCreatures(dt);
    this.updateBuildingsAndResources(dt);
    this.updateSurvivalStats(dt);
    this.updateBuildPreview();

    if (this.coopSession.active && this.coopChannel) {
      this.coopBroadcastTimer += dt;
      if (this.coopBroadcastTimer >= 0.1) {
        this.coopBroadcastTimer = 0;
        this.coopChannel.postMessage({
          peerId: this.localPeerId,
          name: this.characterProfile.name || 'Survivor',
          x: this.playerPos.x,
          y: this.playerPos.y,
          z: this.playerPos.z,
          yaw: this.playerYaw,
          outfitColor: this.characterProfile.outfitColor,
          health: this.stats.health,
          updatedAt: performance.now(),
        } satisfies MultiplayerPeerState);
      }
      const nowMs = performance.now();
      for (const [id, entry] of this.coopPeers.entries()) {
        if (nowMs - entry.state.updatedAt > 6000) {
          this.scene.remove(entry.rig.root);
          this.coopPeers.delete(id);
        }
      }
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.syncHud();
    }

    this.autoSaveTimer += dt;
    if (this.autoSaveTimer >= 45) {
      this.autoSaveTimer = 0;
      this.saveGame(false);
    }
  }

  private updateTimers(dt: number): void {
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.attackAnimTimer > 0) this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
    if (this.equipTimer > 0) this.equipTimer = Math.max(0, this.equipTimer - dt);
    if (this.playerHitReactTimer > 0) this.playerHitReactTimer = Math.max(0, this.playerHitReactTimer - dt);
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    if (this.lastDamageTimer > 0) {
      this.lastDamageTimer -= dt;
      if (this.lastDamageTimer <= 0) this.lastDamageDealt = null;
    }
    if (this.targetEnemyTimer > 0) {
      this.targetEnemyTimer -= dt;
      if (this.targetEnemyTimer <= 0) this.targetEnemy = null;
    }
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);
    if (this.camShake > 0) this.camShake = Math.max(0, this.camShake - dt * 1.4);
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.playerRig.muzzleFlash.visible = false;
        this.playerRig.muzzleLight.intensity = 0;
      }
    }

    if (this.activeCraft) {
      this.activeCraft.elapsed += dt;
      if (this.activeCraft.elapsed >= this.activeCraft.totalTime) {
        const finished = this.activeCraft;
        this.activeCraft = null;
        this.addItem(finished.itemId, finished.outputQuantity);
        this.sound.playCraft();
        this.notify(`Crafted ${finished.outputQuantity}x ${finished.itemName}!`, 'gain');
        this.syncHud();
      }
    }

    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const w = this.getEquippedWeapon();
        if (w) {
          const stats = WEAPON_STATS[w];
          if (stats.ammoItemId) {
            const needed = stats.magSize - this.ammoInMag[w];
            const avail = this.countItem(stats.ammoItemId);
            const load = Math.min(needed, avail);
            if (load > 0) {
              this.removeItem(stats.ammoItemId, load);
              this.ammoInMag[w] += load;
            }
          }
        }
      }
    }
  }

  private pollGamepad(dt: number): void {
    this.gamepadMoveX = 0;
    this.gamepadMoveY = 0;
    this.gamepadSprint = false;
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i]!.connected) {
        pad = pads[i];
        break;
      }
    }
    if (!pad) return;

    const dz = this.settings.controls?.gamepadDeadzone ?? 0.16;
    const axisVal = (raw: number) => (Math.abs(raw) < dz ? 0 : (raw - Math.sign(raw) * dz) / (1 - dz));

    this.gamepadMoveX = axisVal(pad.axes[0] ?? 0);
    this.gamepadMoveY = axisVal(pad.axes[1] ?? 0);

    const lookX = axisVal(pad.axes[2] ?? 0);
    const lookY = axisVal(pad.axes[3] ?? 0);
    if (lookX !== 0 || lookY !== 0) {
      const aimMult = this.isAiming ? (this.settings.controls?.aimSensitivity ?? 0.75) : 1.0;
      const ySign = this.settings.controls?.invertY ? -1 : 1;
      const speed = 2.4 * this.settings.cameraSensitivity * aimMult;
      this.camYaw -= lookX * speed * dt;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + lookY * ySign * speed * 0.8 * dt, -0.25, 1.15);
      this.camManualHoldTimer = 1.2;
    }

    const pressed = (idx: number) => Boolean(pad!.buttons[idx]?.pressed || (pad!.buttons[idx]?.value ?? 0) > 0.55);
    const justPressed = (idx: number) => pressed(idx) && !this.prevGamepadBtns[idx];

    this.gamepadSprint = pressed(10); // L3 sprint
    if (justPressed(0)) this.triggerJump(); // A
    if (justPressed(1)) this.toggleCrouch(); // B
    if (justPressed(2)) {
      // X: context interact or reload
      if (this.getContextInteractTarget()) this.triggerInteract();
      else this.triggerReload();
    }
    if (justPressed(3)) this.cycleWeapon(); // Y
    if (justPressed(5) || justPressed(7)) this.triggerAttack(); // RB / RT
    if (pressed(4) || pressed(6)) {
      if (!this.isAiming) this.setAiming(true);
    } else if (this.prevGamepadBtns[4] || this.prevGamepadBtns[6]) {
      this.setAiming(false);
    }
    if (justPressed(14)) this.selectHotbarSlot((this.activeHotbarIndex + 5) % 6); // D-pad left
    if (justPressed(15)) this.selectHotbarSlot((this.activeHotbarIndex + 1) % 6); // D-pad right
    if (justPressed(9)) this.setPhase('paused'); // Start

    this.prevGamepadBtns = pad.buttons.map((b) => Boolean(b.pressed || b.value > 0.55));
  }

  private updatePlayerMovement(dt: number): void {
    const kb = this.settings.controls.keyBindings;
    let moveFwd = this.uiBlocked
      ? 0
      : (this.heldKeys.has(kb.moveForward) || this.heldKeys.has('ArrowUp') ? 1 : 0) -
        (this.heldKeys.has(kb.moveBackward) || this.heldKeys.has('ArrowDown') ? 1 : 0);
    let moveRight = this.uiBlocked
      ? 0
      : (this.heldKeys.has(kb.moveRight) || this.heldKeys.has('ArrowRight') ? 1 : 0) -
        (this.heldKeys.has(kb.moveLeft) || this.heldKeys.has('ArrowLeft') ? 1 : 0);

    if (!this.uiBlocked) {
      moveFwd += -this.joyY - this.gamepadMoveY;
      moveRight += this.joyX + this.gamepadMoveX;
    }

    let inputMag = Math.hypot(moveFwd, moveRight);
    if (inputMag < 0.08) {
      moveFwd = 0;
      moveRight = 0;
      inputMag = 0;
    } else if (inputMag > 1) {
      moveFwd /= inputMag;
      moveRight /= inputMag;
      inputMag = 1;
    }

    if (this.stats.stamina <= 1 || this.isCrouching) {
      this.mobileSprint = false;
    }

    const wantsSprint =
      !this.uiBlocked &&
      (this.heldKeys.has(kb.sprint) || this.heldKeys.has('ShiftRight') || this.mobileSprint || this.gamepadSprint) &&
      inputMag > 0.1 &&
      !this.isCrouching &&
      this.stats.stamina > 3;

    this.isSprinting = wantsSprint;
    this.isSwimming = this.playerPos.y < WATER_LEVEL - 0.35;

    // Ladder climbing check (military watchtower + crafted player watchtowers)
    this.isClimbing = false;
    for (const lad of this.world.ladders) {
      if (Math.hypot(this.playerPos.x - lad.x, this.playerPos.z - lad.z) < lad.radius && (moveFwd > 0.1 || this.jumpBufferTimer > 0)) {
        this.isClimbing = true;
        this.playerPos.y = Math.min(lad.maxY, this.playerPos.y + 4.4 * dt);
        this.playerVel.y = 0;
      }
    }
    if (!this.isClimbing) {
      for (const b of this.buildings) {
        if (b.data.kind === 'watchtower') {
          const lx = b.data.x + Math.sin(b.data.rotationY) * 1.65;
          const lz = b.data.z + Math.cos(b.data.rotationY) * 1.65;
          if (Math.hypot(this.playerPos.x - lx, this.playerPos.z - lz) < 1.35 && (moveFwd > 0.1 || this.jumpBufferTimer > 0)) {
            this.isClimbing = true;
            this.playerPos.y = Math.min(b.data.y + 4.45, this.playerPos.y + 4.4 * dt);
            this.playerVel.y = 0;
            break;
          }
        }
      }
    }

    let speed = 5.6;
    if (this.isCrouching) speed = 3.1;
    else if (this.isSwimming) speed = 4.4;
    else if (wantsSprint) {
      speed = 9.4;
      this.stats.stamina = Math.max(0, this.stats.stamina - 16 * dt);
    } else {
      this.stats.stamina = Math.min(100, this.stats.stamina + 13 * dt);
    }

    // Smart Third-Person Camera Auto-Follow: gently swings behind turning character when not aiming/manually dragging
    if (this.camManualHoldTimer > 0) {
      this.camManualHoldTimer = Math.max(0, this.camManualHoldTimer - dt);
    }
    if (
      !this.uiBlocked &&
      !this.isAiming &&
      !this.isDraggingCam &&
      this.activeTouchCamId === null &&
      this.camManualHoldTimer <= 0 &&
      inputMag > 0.12 &&
      moveFwd > -0.25 &&
      Math.abs(moveRight) > 0.14
    ) {
      const followRate = wantsSprint ? 1.45 : 1.05;
      this.camYaw -= moveRight * followRate * dt;
    }

    // Camera-relative horizontal movement
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const dirX = -sinY * moveFwd + cosY * moveRight;
    const dirZ = -cosY * moveFwd - sinY * moveRight;

    const targetVx = dirX * speed;
    const targetVz = dirZ * speed;
    const accelRate = inputMag > 0.05 ? 16 : 20;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, accelRate, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, accelRate, dt);

    if (inputMag > 0.1) {
      const desiredYaw = Math.atan2(dirX, dirZ);
      let diff = desiredYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-15 * dt));
    }

    // Jump & Gravity
    if (this.isGrounded) this.coyoteTimer = 0.15;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBufferTimer > 0 && (this.coyoteTimer > 0 || this.isSwimming) && !this.uiBlocked) {
      this.playerVel.y = this.isSwimming ? 5.2 : 8.2;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.isCrouching = false;
    }

    if (!this.isClimbing) {
      if (this.isSwimming) {
        this.playerVel.y -= 8.0 * dt;
        const floatY = WATER_LEVEL - 0.85;
        if (this.playerPos.y < floatY) {
          this.playerVel.y += (floatY - this.playerPos.y) * 18 * dt;
        }
        this.playerVel.y *= 0.92;
      } else {
        this.playerVel.y -= 21.0 * dt;
      }
    }

    const prevX = this.playerPos.x;
    const prevY = this.playerPos.y;
    const prevZ = this.playerPos.z;
    const preFallVelY = this.playerVel.y;

    const nextX = prevX + this.playerVel.x * dt;
    const nextZ = prevZ + this.playerVel.z * dt;
    this.playerPos.y += this.playerVel.y * dt;

    const maxBound = ISLAND_RADIUS + 42;
    this.playerPos.x = THREE.MathUtils.clamp(nextX, -maxBound, maxBound);
    this.playerPos.z = THREE.MathUtils.clamp(nextZ, -maxBound, maxBound);

    this.resolvePlayerCollisions();

    // Ground, World Platform & Building Deck / Ramp / Watchtower Walkability
    let floorY = getTerrainHeight(this.playerPos.x, this.playerPos.z);
    let standingOnDeck = false;
    const stepUpHeight = 0.56;

    for (const p of this.world.walkablePlatforms) {
      const cosR = Math.cos(p.rotY);
      const sinR = Math.sin(p.rotY);
      const relX = this.playerPos.x - p.x;
      const relZ = this.playerPos.z - p.z;
      const lx = Math.abs(relX * cosR - relZ * sinR);
      const lz = Math.abs(relX * sinR + relZ * cosR);
      if (lx < p.halfW && lz < p.halfD && this.playerPos.y >= p.y - stepUpHeight) {
        if (p.y >= floorY) standingOnDeck = true;
        floorY = Math.max(floorY, p.y);
      }
    }

    for (const b of this.buildings) {
      if (b.data.kind === 'wooden_foundation' || b.data.kind === 'wooden_floor' || b.data.kind === 'wooden_roof') {
        const half = 2.05;
        if (Math.abs(this.playerPos.x - b.data.x) < half && Math.abs(this.playerPos.z - b.data.z) < half) {
          const deckTop =
            b.data.kind === 'wooden_foundation'
              ? b.data.y + 0.63
              : b.data.kind === 'wooden_floor'
                ? b.data.y + 0.22
                : b.data.y + 3.08;
          if (this.playerPos.y >= deckTop - 0.85) {
            if (deckTop >= floorY) standingOnDeck = true;
            floorY = Math.max(floorY, deckTop);
          }
        }
      } else if (b.data.kind === 'watchtower') {
        if (Math.abs(this.playerPos.x - b.data.x) < 1.72 && Math.abs(this.playerPos.z - b.data.z) < 1.72) {
          const deckTop = b.data.y + 4.41;
          if (this.playerPos.y >= deckTop - 0.9) {
            if (deckTop >= floorY) standingOnDeck = true;
            floorY = Math.max(floorY, deckTop);
          }
        }
      } else if (b.data.kind === 'stairs') {
        const cosR = Math.cos(b.data.rotationY);
        const sinR = Math.sin(b.data.rotationY);
        const relX = this.playerPos.x - b.data.x;
        const relZ = this.playerPos.z - b.data.z;
        const localX = relX * cosR - relZ * sinR;
        const localZ = relX * sinR + relZ * cosR;
        if (Math.abs(localX) < 1.15 && Math.abs(localZ) < 1.95) {
          const t = THREE.MathUtils.clamp((localZ + 1.8) / 3.6, 0, 1);
          const rampY = b.data.y + t * 2.95;
          if (this.playerPos.y >= rampY - 0.95) {
            if (rampY >= floorY) standingOnDeck = true;
            floorY = Math.max(floorY, rampY);
          }
        }
      }
    }

    // Sheer cliff slope blocking (> ~58 deg) with smooth tangent sliding (no jerky rubber-banding)
    if (!standingOnDeck && !this.isClimbing && !this.isSwimming) {
      const h0 = getTerrainHeight(this.playerPos.x, this.playerPos.z);
      const hL = getTerrainHeight(this.playerPos.x - 0.7, this.playerPos.z);
      const hR = getTerrainHeight(this.playerPos.x + 0.7, this.playerPos.z);
      const hD = getTerrainHeight(this.playerPos.x, this.playerPos.z - 0.7);
      const hU = getTerrainHeight(this.playerPos.x, this.playerPos.z + 0.7);
      const gx = (hR - hL) / 1.4;
      const gz = (hU - hD) / 1.4;
      const slopeMag = Math.hypot(gx, gz);
      if (slopeMag > 1.6 && h0 > 6.0) {
        const nx = gx / slopeMag;
        const nz = gz / slopeMag;
        const vDot = this.playerVel.x * nx + this.playerVel.z * nz;
        if (vDot > 0) {
          this.playerVel.x -= nx * vDot;
          this.playerVel.z -= nz * vDot;
        }
        const prevH = getTerrainHeight(prevX, prevZ);
        if (h0 > prevH + 0.14) {
          this.playerPos.x = prevX;
          this.playerPos.z = prevZ;
          floorY = prevH;
        }
      }
    }

    // Overhead ceiling collision under roofs / upper decks
    const playerHeadHeight = this.isCrouching ? 1.25 : 1.78;
    for (const b of this.buildings) {
      if (b.data.kind === 'wooden_roof' || b.data.kind === 'wooden_floor' || b.data.kind === 'watchtower') {
        const half = b.data.kind === 'watchtower' ? 1.7 : 2.05;
        if (Math.abs(this.playerPos.x - b.data.x) < half && Math.abs(this.playerPos.z - b.data.z) < half) {
          const ceilBottom =
            b.data.kind === 'wooden_roof'
              ? b.data.y + 2.83
              : b.data.kind === 'wooden_floor'
                ? b.data.y
                : b.data.y + 4.15;
          if (prevY + playerHeadHeight <= ceilBottom + 0.35 && this.playerPos.y + playerHeadHeight > ceilBottom && this.playerVel.y > 0) {
            this.playerPos.y = ceilBottom - playerHeadHeight;
            this.playerVel.y = 0;
          }
        }
      }
    }

    // Smooth ground & downhill slope snapping so sprinting down hills doesn't micro-bounce
    const stepDownLimit = !this.isClimbing && !this.isSwimming && this.wasGrounded && this.playerVel.y <= 0 ? 0.45 : 0;
    if (!this.isClimbing && this.playerPos.y <= floorY + stepDownLimit) {
      if (!this.wasGrounded && preFallVelY < -4.2) {
        this.landTimer = 0.24;
        const surf = this.playerPos.y < 0.2 ? 'water' : this.playerPos.y < 2.2 ? 'sand' : 'grass';
        this.sound.playFootstep(surf);
      }
      this.playerPos.y = floorY;
      this.playerVel.y = 0;
      this.isGrounded = true;
      this.wasGrounded = true;
    } else if (this.playerPos.y > floorY + 0.18) {
      this.isGrounded = false;
      this.wasGrounded = false;
    }

    // Check Landmark Exploration Discovery
    for (const lm of LANDMARKS) {
      if (!this.exploredLandmarks.has(lm.name) && Math.hypot(this.playerPos.x - lm.x, this.playerPos.z - lm.z) < 55) {
        this.exploredLandmarks.add(lm.name);
        this.notify(`Discovered Landmark: ${lm.name}`, 'quest');
      }
    }

    // Drive Articulated Skeletal AnimationMixer + Ground-Locked Stride Cadence
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;

    const actualHorizSpeed = Math.hypot(this.playerPos.x - prevX, this.playerPos.z - prevZ) / Math.max(0.001, dt);
    const desiredHorizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const horizSpeed = Math.min(desiredHorizSpeed, actualHorizSpeed * 1.15);
    updatePlayerAnimation(this.playerRig, {
      dt,
      horizSpeed,
      isGrounded: this.isGrounded,
      isCrouching: this.isCrouching,
      isSwimming: this.isSwimming,
      isSprinting: wantsSprint && horizSpeed > 5.8,
      isClimbing: this.isClimbing,
      isAiming: this.isAiming,
      isReloading: this.reloadTimer > 0,
      reloadProgress: this.reloadTimer > 0 ? 1 - this.reloadTimer / Math.max(0.1, this.reloadDuration) : 0,
      equipTimer: this.equipTimer,
      hitReactTimer: this.playerHitReactTimer,
      isDead: this.stats.health <= 0,
      landTimer: this.landTimer,
      attackTimer: this.attackAnimTimer,
      attackDuration: this.attackDuration,
      attackKind: this.attackKind,
      equippedWeapon: this.getEquippedWeapon(),
    });

    if (this.isGrounded && horizSpeed > 1.2) {
      this.footstepTimer -= dt * (wantsSprint ? 1.55 : 1.0);
      if (this.footstepTimer <= 0) {
        this.footstepTimer = 0.42;
        const surf = this.playerPos.y < 0.2 ? 'water' : this.playerPos.y < 2.2 ? 'sand' : 'grass';
        this.sound.playFootstep(surf);
      }
    }
  }

  private resolvePlayerCollisions(): void {
    const pRad = 0.44;
    const pHeight = this.isCrouching ? 1.25 : 1.78;
    const py = this.playerPos.y;

    const pushOutCircle = (ox: number, oy: number, oz: number, r: number, h: number) => {
      if (py >= oy + h || py + pHeight <= oy) return;
      const dx = this.playerPos.x - ox;
      const dz = this.playerPos.z - oz;
      const dist = Math.hypot(dx, dz);
      const minD = pRad + r;
      if (dist < minD) {
        if (dist > 0.001) {
          const push = (minD - dist) / dist;
          this.playerPos.x += dx * push;
          this.playerPos.z += dz * push;
        } else {
          this.playerPos.x += minD;
        }
      }
    };

    const pushOutOBB = (bx: number, by: number, bz: number, halfW: number, halfH: number, halfD: number, rotY: number) => {
      if (py >= by + halfH || py + pHeight <= by - halfH) return;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const dx = this.playerPos.x - bx;
      const dz = this.playerPos.z - bz;
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      const ex = halfW + pRad;
      const ez = halfD + pRad;
      if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
        const penX = ex - Math.abs(lx);
        const penZ = ez - Math.abs(lz);
        let pushLx = 0;
        let pushLz = 0;
        if (penX < penZ) {
          pushLx = (lx >= 0 ? 1 : -1) * penX;
        } else {
          pushLz = (lz >= 0 ? 1 : -1) * penZ;
        }
        this.playerPos.x += pushLx * cosR + pushLz * sinR;
        this.playerPos.z += -pushLx * sinR + pushLz * cosR;
      }
    };

    // 2 solver passes eliminate corner wedging between intersecting walls/rocks/trees
    for (let iter = 0; iter < 2; iter++) {
      for (const c of this.world.staticColliders) {
        pushOutCircle(c.x, c.y, c.z, c.radius, c.height);
      }
      for (const box of this.world.staticBoxes) {
        pushOutOBB(box.x, box.y, box.z, box.halfW, box.halfH, box.halfD, box.rotY);
      }
      for (const r of this.world.resourceNodes) {
        if (r.respawnTimer <= 0 && (r.kind === 'tree' || r.kind === 'palm' || r.kind === 'stone' || r.kind === 'iron' || r.kind === 'berry')) {
          const rHeight = r.kind === 'tree' || r.kind === 'palm' ? 7.5 : r.kind === 'iron' || r.kind === 'stone' ? 3.2 : 1.0;
          pushOutCircle(r.x, r.y, r.z, r.colliderRadius, rHeight);
        }
      }
      for (const b of this.buildings) {
        if (
          b.data.kind === 'wooden_wall' ||
          b.data.kind === 'window_wall' ||
          b.data.kind === 'wooden_fence' ||
          (b.data.kind === 'wooden_door' && !b.data.isOpen)
        ) {
          const halfW = b.data.kind === 'wooden_fence' ? 1.55 : 2.0;
          const halfH = b.data.kind === 'wooden_fence' ? 0.72 : 1.45;
          pushOutOBB(b.data.x, b.data.y + halfH, b.data.z, halfW, halfH, 0.18, b.data.rotationY);
        } else if (b.data.kind === 'wooden_foundation') {
          // Allow stepping onto foundation smoothly unless significantly below deck
          if (py < b.data.y + 0.08) {
            pushOutOBB(b.data.x, b.data.y + 0.18, b.data.z, 2.0, 0.25, 2.0, b.data.rotationY);
          }
        } else if (b.data.kind === 'watchtower') {
          const cosR = Math.cos(b.data.rotationY);
          const sinR = Math.sin(b.data.rotationY);
          for (const [lx, lz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
            const wx = b.data.x + lx * cosR + lz * sinR;
            const wz = b.data.z - lx * sinR + lz * cosR;
            pushOutCircle(wx, b.data.y, wz, 0.2, 6.4);
          }
        } else if (b.data.kind === 'shelter') {
          pushOutOBB(b.data.x, b.data.y + 1.0, b.data.z, 1.25, 1.0, 1.45, b.data.rotationY);
        } else if (b.data.kind === 'stairs') {
          const cosR = Math.cos(b.data.rotationY);
          const sinR = Math.sin(b.data.rotationY);
          for (const sx of [-1.08, 1.08]) {
            const rx = b.data.x + sx * cosR;
            const rz = b.data.z - sx * sinR;
            pushOutOBB(rx, b.data.y + 1.5, rz, 0.08, 1.5, 1.9, b.data.rotationY);
          }
        } else if (
          b.data.kind === 'storage_box' ||
          b.data.kind === 'workbench' ||
          b.data.kind === 'water_container' ||
          b.data.kind === 'table' ||
          b.data.kind === 'bed' ||
          b.data.kind === 'cooking_station'
        ) {
          pushOutCircle(b.data.x, b.data.y, b.data.z, 0.68, 1.2);
        } else if (b.data.kind === 'pillars') {
          pushOutCircle(b.data.x, b.data.y, b.data.z, 0.34, 3.0);
        }
      }
    }
  }

  private updateCamera(dt: number): void {
    // Over-The-Right-Shoulder Mobile Battle-Royale Camera:
    // Lock X/Z 1:1 with playerPos (zero horizontal rubber-banding or sprint drift) and smooth Y cleanly for steps/jumps
    const shoulderOffset = this.isAiming ? 0.72 : this.isCrouching ? 0.54 : 0.62;
    const rightX = Math.cos(this.camYaw) * shoulderOffset;
    const rightZ = -Math.sin(this.camYaw) * shoulderOffset;

    const focusY = this.playerPos.y + (this.isCrouching ? 1.18 : 1.56);
    this.camTargetPos.x = this.playerPos.x + rightX;
    this.camTargetPos.z = this.playerPos.z + rightZ;
    this.camTargetPos.y = THREE.MathUtils.damp(this.camTargetPos.y, focusY, 18, dt);

    const dirX = Math.sin(this.camYaw) * Math.cos(this.camPitch);
    const dirY = Math.sin(this.camPitch);
    const dirZ = Math.cos(this.camYaw) * Math.cos(this.camPitch);

    const horizSpd = Math.hypot(this.playerVel.x, this.playerVel.z);
    const desiredDist = this.isAiming
      ? Math.min(this.camDistance, 3.25)
      : this.isSprinting && horizSpd > 5.5
        ? Math.min(11.5, this.camDistance + 0.38)
        : this.camDistance;

    let safeDist = desiredDist;
    const stepSize = 0.35;
    for (let dist = 1.45; dist <= desiredDist; dist += stepSize) {
      const sx = this.camTargetPos.x + dirX * dist;
      const sy = this.camTargetPos.y + dirY * dist;
      const sz = this.camTargetPos.z + dirZ * dist;

      if (sy < getTerrainHeight(sx, sz) + 0.48) {
        safeDist = Math.max(1.65, dist - 0.3);
        break;
      }

      let blocked = false;
      // Only collide camera with large boulders/cliffs (skip thin tree trunks/cacti so passing trees never jerks camera)
      for (const c of this.world.staticColliders) {
        if (c.radius >= 1.1 && c.height >= 2.2) {
          if (Math.hypot(sx - c.x, sz - c.z) < c.radius + 0.16 && sy >= c.y && sy < c.y + c.height + 0.25) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked) {
        for (const box of this.world.staticBoxes) {
          if (sy >= box.y - box.halfH - 0.25 && sy <= box.y + box.halfH + 0.25) {
            const cosB = Math.cos(box.rotY);
            const sinB = Math.sin(box.rotY);
            const dx = sx - box.x;
            const dz = sz - box.z;
            const lx = Math.abs(dx * cosB - dz * sinB);
            const lz = Math.abs(dx * sinB + dz * cosB);
            if (lx < box.halfW + 0.22 && lz < box.halfD + 0.22) {
              blocked = true;
              break;
            }
          }
        }
      }
      if (!blocked) {
        for (const b of this.buildings) {
          if (
            b.data.kind === 'wooden_wall' ||
            b.data.kind === 'window_wall' ||
            (b.data.kind === 'wooden_door' && !b.data.isOpen)
          ) {
            const cosR = Math.cos(b.data.rotationY);
            const sinR = Math.sin(b.data.rotationY);
            const relX = sx - b.data.x;
            const relZ = sz - b.data.z;
            const localX = Math.abs(relX * cosR - relZ * sinR);
            const localZ = Math.abs(relX * sinR + relZ * cosR);
            if (localX < 2.1 && localZ < 0.42 && sy >= b.data.y && sy < b.data.y + 3.0) {
              blocked = true;
              break;
            }
          } else if (b.data.kind === 'wooden_roof' || b.data.kind === 'wooden_floor') {
            const slabY = b.data.kind === 'wooden_roof' ? b.data.y + 2.95 : b.data.y + 0.11;
            if (Math.abs(sx - b.data.x) < 2.1 && Math.abs(sz - b.data.z) < 2.1 && Math.abs(sy - slabY) < 0.35) {
              blocked = true;
              break;
            }
          }
        }
      }
      if (blocked) {
        safeDist = Math.max(1.75, dist - 0.3);
        break;
      }
    }

    // Pull in briskly on collision, glide back out smoothly
    const distRate = safeDist < this.camActualDist ? 22 : 10;
    this.camActualDist = THREE.MathUtils.damp(this.camActualDist, safeDist, distRate, dt);

    let camX = this.camTargetPos.x + dirX * this.camActualDist;
    let camZ = this.camTargetPos.z + dirZ * this.camActualDist;
    let camY = this.camTargetPos.y + dirY * this.camActualDist;

    const groundAtCam = getTerrainHeight(camX, camZ) + 0.65;
    if (camY < groundAtCam) camY = groundAtCam;

    if (this.camShake > 0) {
      camX += (Math.random() - 0.5) * this.camShake;
      camY += (Math.random() - 0.5) * this.camShake;
    }

    // Smooth Aim FOV Zoom + Dynamic Sprint FOV widening
    const eqW = this.getEquippedWeapon();
    const targetFov = this.isAiming
      ? eqW === 'crossbow' || eqW === 'rifle'
        ? 42
        : 48
      : this.isSprinting && horizSpd > 5.5
        ? 70
        : 64;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 11, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.set(camX, camY, camZ);
    const lookDist = 18;
    _vec3b.set(
      this.camTargetPos.x - Math.sin(this.camYaw) * Math.cos(this.camPitch) * lookDist,
      this.camTargetPos.y - Math.sin(this.camPitch) * lookDist,
      this.camTargetPos.z - Math.cos(this.camYaw) * Math.cos(this.camPitch) * lookDist
    );
    this.camera.lookAt(_vec3b);
    this.skyDome.position.copy(this.camera.position);
  }

  private updateDayNightAndWeather(dt: number): void {
    // 1 real second = 2.4 in-game minutes (~10 minutes per full day/night cycle)
    this.timeOfDay += dt * 0.04;
    if (this.timeOfDay >= 24) {
      this.timeOfDay -= 24;
      this.dayCount++;
      this.notify(`Day ${this.dayCount} begins!`, 'info');
    }

    // Weather transitions
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = 65 + Math.random() * 55;
      const roll = Math.random();
      this.weather = roll < 0.45 ? 'clear' : roll < 0.65 ? 'rain' : roll < 0.8 ? 'wind' : roll < 0.92 ? 'fog' : 'storm';
      this.sound.updateWeatherAudio(this.weather);
      if (this.weather !== 'clear') {
        this.notify(`Weather shift: ${this.weather.toUpperCase()}`, 'info');
      }
    }

    // Rain particles
    const raining = this.weather === 'rain' || this.weather === 'storm';
    this.rainPoints.visible = raining;
    if (raining) {
      this.rainPoints.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      const speed = this.weather === 'storm' ? 28 : 20;
      const windDrift = this.weather === 'storm' ? 4.5 : 1.2;
      for (let i = 0; i < this.rainPositions.length; i += 3) {
        this.rainPositions[i] += windDrift * dt;
        this.rainPositions[i + 1] -= speed * dt;
        if (this.rainPositions[i + 1] < -2) {
          this.rainPositions[i] = (Math.random() - 0.5) * 44;
          this.rainPositions[i + 1] = 22;
          this.rainPositions[i + 2] = (Math.random() - 0.5) * 44;
        }
      }
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
    }

    // Thunderstorm Lightning
    if (this.weather === 'storm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 7 + Math.random() * 11;
        this.lightningFlash = 1.0;
        this.sound.playThunder();
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.5);
    }
  }

  private updateEnvironmentLighting(_dt: number): void {
    // 6 = sunrise, 12 = noon, 18 = sunset, 0 = midnight
    const sunAngle = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);

    this.sunLight.position.set(
      this.playerPos.x + sunX * 70,
      Math.max(12, sunY * 85),
      this.playerPos.z + 32
    );
    this.sunLight.target.position.copy(this.playerPos);

    const dayFactor = THREE.MathUtils.clamp((sunY + 0.18) / 0.55, 0, 1);
    const sunsetFactor = Math.max(0, 1 - Math.abs(sunY) * 4.2);

    // Rich Sky Dome Gradient & Horizon-Matched Fog
    const cHorizon = _colorA.setHex(0xb8e8f8);
    const cNightHorizon = _colorB.setHex(0x0c162e);
    cHorizon.lerp(cNightHorizon, 1 - dayFactor);

    const cTop = new THREE.Color(0x1976d2).lerp(new THREE.Color(0x04091a), 1 - dayFactor);
    const cMid = new THREE.Color(0x4fc3f7).lerp(new THREE.Color(0x09142b), 1 - dayFactor);

    if (sunsetFactor > 0.05) {
      cHorizon.lerp(new THREE.Color(0xff9a52), sunsetFactor * 0.7);
      cMid.lerp(new THREE.Color(0xd96b43), sunsetFactor * 0.45);
    }
    if (this.weather === 'rain' || this.weather === 'storm') {
      cHorizon.lerp(new THREE.Color(0x475569), 0.58);
      cMid.lerp(new THREE.Color(0x334155), 0.55);
      cTop.lerp(new THREE.Color(0x1e293b), 0.55);
    } else if (this.weather === 'fog') {
      cHorizon.lerp(new THREE.Color(0xcbd5e1), 0.7);
      cMid.lerp(new THREE.Color(0x94a3b8), 0.55);
    }
    if (this.lightningFlash > 0) {
      cHorizon.lerp(new THREE.Color(0xe0f2fe), this.lightningFlash * 0.65);
    }

    this.skyDomeMat.uniforms.uTopColor.value.copy(cTop);
    this.skyDomeMat.uniforms.uMidColor.value.copy(cMid);
    this.skyDomeMat.uniforms.uHorizonColor.value.copy(cHorizon);
    this.skyDomeMat.uniforms.uSunDir.value.set(sunX, sunY, 0.35).normalize();
    this.skyDomeMat.uniforms.uSunStrength.value = dayFactor;

    this.fog.color.copy(cHorizon);
    const baseFog = this.weather === 'fog' ? 0.0068 : this.weather === 'storm' ? 0.0042 : this.weather === 'rain' ? 0.003 : 0.00145;
    this.fog.density = baseFog + (1 - dayFactor) * 0.0012;

    this.sunLight.intensity = 0.32 + dayFactor * 1.85 + this.lightningFlash * 2.5;
    this.sunLight.color.setHex(dayFactor < 0.25 ? 0x6488cc : sunsetFactor > 0.2 ? 0xffa86b : 0xfff3d6);
    this.hemiLight.intensity = 0.28 + dayFactor * 0.65;
    this.starsPoints.position.set(this.camera.position.x, 0, this.camera.position.z);
    (this.starsPoints.material as THREE.PointsMaterial).opacity = Math.max(0, (1 - dayFactor) * 0.85);

    // Player personal night lantern OR equipped Hand Torch flame illumination
    const hasTorch = this.getEquippedWeapon() === 'torch';
    this.playerRig.torchLight.intensity = hasTorch
      ? 4.6 + Math.sin(performance.now() * 0.02) * 0.4
      : dayFactor < 0.35
        ? (1 - dayFactor / 0.35) * 3.0
        : 0;
  }

  private updateProjectilesAndParticles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.isArrow) p.vel.y -= 9.5 * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      let remove = p.life <= 0 || p.pos.y <= getTerrainHeight(p.pos.x, p.pos.z);
      if (remove && !p.isArrow && p.life > 0) {
        this.spawnParticleBurst(p.pos.x, p.pos.y + 0.1, p.pos.z, 0xfef08a, 5);
      }

      if (!remove) {
        for (const c of this.creatures) {
          if (c.state === 'dead') continue;
          if (Math.hypot(c.x - p.pos.x, c.z - p.pos.z) < 0.95 && Math.abs(c.y + 0.9 - p.pos.y) < 1.2) {
            this.spawnParticleBurst(p.pos.x, p.pos.y, p.pos.z, 0xfbbf24, 6);
            this.damageCreature(c, p.damage);
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = 0; i < this.particlePool.length; i++) {
      const pt = this.particlePool[i];
      if (!pt.active) continue;
      pt.life -= dt;
      pt.vel.y -= 12 * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      pt.mesh.scale.setScalar(Math.max(0.01, pt.life * 2));
      if (pt.life <= 0) {
        pt.active = false;
        pt.mesh.visible = false;
      }
    }
  }

  private updateCreatures(dt: number): void {
    const isNight = this.timeOfDay < 5.5 || this.timeOfDay > 19.5;
    const stealthMult = this.isCrouching ? 0.58 : 1.0;

    for (const c of this.creatures) {
      if (c.state === 'dead') {
        if (c.deathProgress < 1) {
          c.deathProgress = Math.min(1, c.deathProgress + dt * 2.2);
          const eased = 1 - Math.pow(1 - c.deathProgress, 2);
          c.rig.root.rotation.z = Math.PI * 0.48 * eased;
          c.rig.root.position.set(c.x, c.y + 0.16 * eased, c.z);
        }
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          const p = this.findCreatureSpawnPoint(c.kind);
          c.x = p.x;
          c.y = p.y;
          c.z = p.z;
          c.hp = c.maxHp;
          c.state = 'wander';
          c.deathProgress = 0;
          c.hitReactTimer = 0;
          c.rig.root.rotation.set(0, c.yaw, 0);
          c.rig.root.position.set(c.x, c.y, c.z);
        }
        continue;
      }

      if (c.hitFlashTimer > 0) {
        c.hitFlashTimer -= dt;
        for (const m of c.rig.bodyMaterials) m.emissive.setHex(c.hitFlashTimer > 0 ? 0x7f1d1d : 0x000000);
      }
      if (c.hitReactTimer > 0) {
        c.hitReactTimer = Math.max(0, c.hitReactTimer - dt);
      }
      if (c.attackCooldown > 0) c.attackCooldown -= dt;

      const distToPlayer = Math.hypot(this.playerPos.x - c.x, this.playerPos.z - c.z);
      const detectRange = (c.kind === 'zombie' ? (isNight ? 32 : 20) : c.kind === 'wolf' ? 19 : c.kind === 'bear' ? 16 : 14) * stealthMult;

      if (c.kind === 'deer' && distToPlayer < detectRange) {
        c.state = 'flee';
        c.stateTimer = 3.0;
      } else if (c.aggressive && distToPlayer < detectRange) {
        c.state = 'chase';
      } else if (c.state === 'chase' && distToPlayer > detectRange * 1.6) {
        c.state = 'wander';
      }

      let moveSpeed = c.speed * 0.42;
      let targetX = c.wanderTargetX;
      let targetZ = c.wanderTargetZ;

      if (c.state === 'flee') {
        moveSpeed = c.speed * 1.15;
        const dx = c.x - this.playerPos.x;
        const dz = c.z - this.playerPos.z;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        targetX = c.x + (dx / len) * 18;
        targetZ = c.z + (dz / len) * 18;
        c.stateTimer -= dt;
        if (c.stateTimer <= 0) c.state = 'wander';
      } else if (c.state === 'chase') {
        moveSpeed = c.speed * (isNight && c.kind === 'zombie' ? 1.25 : 1.0);
        targetX = this.playerPos.x;
        targetZ = this.playerPos.z;

        if (distToPlayer < 1.85 && c.attackCooldown <= 0 && c.hitReactTimer <= 0) {
          c.attackCooldown = c.kind === 'bear' ? 1.45 : 1.1;
          this.stats.health = Math.max(0, this.stats.health - c.attackDamage);
          this.playerHitReactTimer = 0.28;
          this.camShake = Math.max(this.camShake, 0.28);
          this.sound.playHurt();
          this.sound.playCreatureRoar(true);
          this.notify(`${c.kind.toUpperCase()} hit you for -${c.attackDamage} HP!`, 'warn');
          if (this.stats.health <= 0) {
            updatePlayerAnimation(this.playerRig, {
              dt: 0.016,
              horizSpeed: 0,
              isGrounded: true,
              isCrouching: false,
              isSwimming: false,
              isSprinting: false,
              isClimbing: false,
              isAiming: false,
              isReloading: false,
              reloadProgress: 0,
              equipTimer: 0,
              hitReactTimer: 0,
              isDead: true,
              landTimer: 0,
              attackTimer: 0,
              attackDuration: 0,
              attackKind: 'melee',
              equippedWeapon: this.getEquippedWeapon(),
            });
            this.setPhase('dead');
            return;
          }
        }
      } else {
        c.stateTimer -= dt;
        if (c.stateTimer <= 0 || Math.hypot(targetX - c.x, targetZ - c.z) < 1.5) {
          c.stateTimer = 3 + Math.random() * 5;
          const a = Math.random() * Math.PI * 2;
          const r = 6 + Math.random() * 14;
          targetX = c.x + Math.cos(a) * r;
          targetZ = c.z + Math.sin(a) * r;
          c.wanderTargetX = targetX;
          c.wanderTargetZ = targetZ;
        }
      }

      const dx = targetX - c.x;
      const dz = targetZ - c.z;
      const d = Math.hypot(dx, dz);
      if (c.hitReactTimer <= 0 && d > 0.6 && (c.state !== 'chase' || distToPlayer > 1.45)) {
        const nx = c.x + (dx / d) * moveSpeed * dt;
        const nz = c.z + (dz / d) * moveSpeed * dt;
        const ny = getTerrainHeight(nx, nz);
        if (ny > WATER_LEVEL + 0.35 && Math.hypot(nx, nz) < ISLAND_RADIUS - 6) {
          c.x = nx;
          c.z = nz;
          c.y = ny;
        } else {
          c.wanderTargetX = -c.x * 0.5;
          c.wanderTargetZ = -c.z * 0.5;
        }
        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - c.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        c.yaw += diff * Math.min(1, dt * 7);
      }

      c.rig.root.position.set(c.x, c.y, c.z);
      c.rig.root.rotation.y = c.yaw;
      c.rig.body.rotation.x = c.hitReactTimer > 0 ? -Math.sin((c.hitReactTimer / 0.24) * Math.PI) * 0.26 : 0;
      const swing = Math.sin(performance.now() * 0.01 + c.x) * (c.state === 'wander' ? 0.35 : 0.65);
      c.rig.limbs.forEach((l, idx) => {
        l.rotation.x = idx % 2 === 0 ? swing : -swing;
      });
    }
  }

  private updateBuildingsAndResources(dt: number): void {
    const cullDist = this.settings.graphicsQuality === 'low' ? 140 : this.settings.graphicsQuality === 'medium' ? 185 : 230;
    for (const lod of this.world.lodGroups) {
      if (!lod.parent || lod.parent.visible) lod.update(this.camera);
    }

    for (const r of this.world.resourceNodes) {
      if (r.falling) {
        r.fallProgress = Math.min(1, (r.fallProgress ?? 0) + dt * 1.15);
        const eased = r.fallProgress * r.fallProgress;
        const angle = r.fallAngle ?? 0;
        r.mesh.rotation.z = -Math.sin(angle) * (Math.PI * 0.48) * eased;
        r.mesh.rotation.x = Math.cos(angle) * (Math.PI * 0.48) * eased;
        if (r.fallProgress >= 1) {
          r.falling = false;
          r.respawnTimer = 65;
          r.mesh.visible = false;
          r.mesh.rotation.set(0, 0, 0);
          this.sound.playChop(false);
          this.spawnParticleBurst(r.x, r.y + 0.4, r.z, 0x4ade80, 7);
        }
      } else if (r.shakeTimer && r.shakeTimer > 0) {
        r.shakeTimer = Math.max(0, r.shakeTimer - dt);
        const wob = Math.sin(r.shakeTimer * 48) * 0.06 * (r.shakeTimer / 0.22);
        r.mesh.rotation.z = wob;
      } else if (r.mesh.rotation.z !== 0) {
        r.mesh.rotation.z = 0;
      }

      if (r.respawnTimer > 0) {
        r.respawnTimer -= dt;
        if (r.respawnTimer <= 0) {
          r.respawnTimer = 0;
          r.hp = r.maxHp;
          r.mesh.rotation.set(0, 0, 0);
          r.mesh.visible = true;
        }
      } else if (!r.falling && r.hp > 0) {
        // Distance-based visibility culling for Android FPS optimization
        const dPlayer = Math.hypot(r.x - this.playerPos.x, r.z - this.playerPos.z);
        r.mesh.visible = dPlayer < cullDist;
      }
    }

    for (const d of this.droppedResources) {
      d.age += dt;
      d.mesh.position.y = d.y + Math.sin(d.age * 3.0) * 0.06 + 0.06;
      d.mesh.rotation.y += dt * 1.2;
    }

    const t = performance.now() * 0.012;
    for (const b of this.buildings) {
      if (b.fireLight && b.flames) {
        b.fireLight.intensity = 3.8 + Math.sin(t * 1.3 + b.data.x) * 0.9;
        b.flames.forEach((f, idx) => {
          f.scale.y = 0.85 + Math.sin(t * 2.1 + idx) * 0.25;
        });
      }
    }

    for (const q of this.world.questNodes) {
      if (q.id === 'artifact') {
        q.mesh.children[1].rotation.y += dt * 1.4;
      }
    }
  }

  private updateSurvivalStats(dt: number): void {
    // Hunger & Thirst decrease smoothly over time
    this.stats.hunger = Math.max(0, this.stats.hunger - 0.16 * dt);
    this.stats.thirst = Math.max(0, this.stats.thirst - 0.22 * dt);
    this.stats.energy = Math.max(0, this.stats.energy - 0.08 * dt);

    // Environmental temperature calculation
    const isNight = this.timeOfDay < 6 || this.timeOfDay > 19.5;
    let ambientTemp = isNight ? 18 : 29;
    if (this.weather === 'rain' || this.weather === 'storm') ambientTemp -= 6;
    if (this.isSwimming) ambientTemp -= 5;
    if (this.isNearBuildingKind('campfire', 5.5)) ambientTemp += 12;
    const targetBodyTemp = THREE.MathUtils.clamp(35.2 + (ambientTemp - 18) * 0.12, 34.0, 38.5);
    this.stats.temperature = THREE.MathUtils.damp(this.stats.temperature, targetBodyTemp, 0.25, dt);

    // Critical warning alert
    if (this.criticalWarnCooldown > 0) this.criticalWarnCooldown -= dt;
    if (this.criticalWarnCooldown <= 0 && (this.stats.hunger <= 20 || this.stats.thirst <= 20 || this.stats.health <= 25)) {
      this.criticalWarnCooldown = 14;
      if (this.stats.thirst <= 20) this.notify('CRITICAL THIRST: Drink water immediately!', 'warn');
      else if (this.stats.hunger <= 20) this.notify('CRITICAL HUNGER: Eat food immediately!', 'warn');
      else if (this.stats.health <= 25) this.notify('LOW HEALTH: Use a bandage or eat cooked food!', 'warn');
    }

    // Health consequences if starving, dehydrated, or freezing
    if (this.stats.hunger <= 0 || this.stats.thirst <= 0) {
      this.stats.health = Math.max(0, this.stats.health - 1.6 * dt);
    } else if (this.stats.hunger > 75 && this.stats.thirst > 75 && this.stats.health < this.stats.maxHealth) {
      this.stats.health = Math.min(this.stats.maxHealth, this.stats.health + 0.55 * dt);
    }

    if (this.stats.health <= 0) {
      this.setPhase('dead');
    }
  }

  // =========================================================================
  // HUD SNAPSHOT & NOTIFICATIONS
  // =========================================================================

  private notify(text: string, tone: ResourceNotification['tone']): void {
    this.callbacks.onNotification({ id: this.notifId++, text, tone });
  }

  private syncHud(): void {
    const interact = this.phase === 'playing' ? this.getContextInteractTarget() : null;
    const minimapEntities: MinimapEntity[] = [];

    for (const lm of LANDMARKS) {
      minimapEntities.push({ x: lm.x, z: lm.z, kind: 'landmark', label: lm.name });
    }
    for (const b of this.buildings) {
      minimapEntities.push({ x: b.data.x, z: b.data.z, kind: 'building' });
    }
    for (const r of this.world.resourceNodes) {
      if (r.respawnTimer <= 0 && Math.hypot(r.x - this.playerPos.x, r.z - this.playerPos.z) < 240) {
        const mapKind: MinimapEntity['kind'] =
          r.kind === 'tree' || r.kind === 'palm'
            ? 'tree'
            : r.kind === 'stone'
              ? 'rock'
              : r.kind === 'iron'
                ? 'iron'
                : 'food';
        minimapEntities.push({ x: r.x, z: r.z, kind: mapKind });
      }
    }
    for (const c of this.creatures) {
      if (c.state !== 'dead' && Math.hypot(c.x - this.playerPos.x, c.z - this.playerPos.z) < 180) {
        minimapEntities.push({ x: c.x, z: c.z, kind: c.kind });
      }
    }
    for (const peer of this.coopPeers.values()) {
      minimapEntities.push({ x: peer.state.x, z: peer.state.z, kind: 'peer', label: peer.state.name });
    }

    let foodCount = 0;
    let waterCount = 0;
    for (const s of this.inventory) {
      if (!s) continue;
      const def = ITEMS[s.itemId];
      if (def?.isFood && s.itemId !== 'poison_mushroom') foodCount += s.quantity;
      if (def?.isDrink) waterCount += s.quantity;
    }

    const eqSlot = this.getEquippedToolSlot()?.slot ?? null;
    const nearTree = this.findNearestResourceNode(['tree', 'palm'], 3.2);
    const nearRock = this.findNearestResourceNode(['stone', 'iron'], 3.2);
    const nearForage = this.findNearestResourceNode(['berry', 'mushroom', 'poison_mushroom', 'apple', 'coconut', 'fish'], 2.6);
    const nearDrop = this.findNearestDroppedResource(2.6);
    const nearFreshWater =
      this.isNearFreshWater(2.8) ||
      this.buildings.some(
        (b) => b.data.kind === 'water_container' && Math.hypot(b.data.x - this.playerPos.x, b.data.z - this.playerPos.z) < 3.1
      );

    let targetNode: TargetNodeHud | null = null;
    const primaryTarget = nearTree ?? nearRock;
    if (primaryTarget) {
      const label =
        primaryTarget.kind === 'palm'
          ? 'Palm Tree'
          : primaryTarget.kind === 'tree'
          ? 'Jungle Tree'
          : primaryTarget.kind === 'iron'
          ? 'Iron Ore Vein'
          : 'Stone Boulder';
      targetNode = {
        label,
        hp: primaryTarget.hp,
        maxHp: primaryTarget.maxHp,
        kind: primaryTarget.kind === 'tree' || primaryTarget.kind === 'palm' ? 'tree' : 'rock',
      };
    }

    this.callbacks.onHudUpdate({
      stats: { ...this.stats },
      timeOfDay: this.timeOfDay,
      dayCount: this.dayCount,
      weather: this.weather,
      biome: getBiomeAt(this.playerPos.x, this.playerPos.z),
      playerX: this.playerPos.x,
      playerY: this.playerPos.y,
      playerZ: this.playerPos.z,
      playerYaw: this.camYaw,
      isSwimming: this.isSwimming,
      isCrouching: this.isCrouching,
      isClimbing: this.isClimbing,
      isSprinting: this.isSprinting || this.mobileSprint,
      equippedWeapon: this.getEquippedWeapon(),
      equippedDurability: eqSlot?.durability ?? null,
      equippedMaxDurability: eqSlot?.maxDurability ?? null,
      ammoInMag: { ...this.ammoInMag },
      isReloading: this.reloadTimer > 0,
      activeHotbarIndex: this.activeHotbarIndex,
      interactPrompt: interact?.prompt ?? null,
      canChop: !!nearTree,
      canMine: !!nearRock,
      canCollect: !!(nearDrop || nearForage),
      canEat: foodCount > 0 && this.stats.hunger < 98,
      canDrink: (nearFreshWater || waterCount > 0) && this.stats.thirst < 98,
      targetNode,
      resources: {
        wood: this.countItem('wood'),
        stone: this.countItem('stone'),
        fiber: this.countItem('fiber'),
        iron: this.countItem('iron'),
        food: foodCount,
        water: waterCount,
      },
      nearWorkbench: this.isNearBuildingKind('workbench', 6.5),
      nearCampfire: this.isNearBuildingKind('campfire', 5.5) || this.isNearBuildingKind('cooking_station', 5.5),
      nearWater: nearFreshWater,
      buildModeItem: this.buildModeItem,
      canPlaceBuilding: this.buildPreviewValid,
      buildDistance: this.buildDistance,
      nearbyUpgradeTarget: this.buildUpgradeHud(this.getNearbyUpgradeRuntime()),
      craftingActive: this.activeCraft
        ? ({
            recipeId: this.activeCraft.recipeId,
            itemId: this.activeCraft.itemId,
            itemName: this.activeCraft.itemName,
            progress: Math.min(1, this.activeCraft.elapsed / this.activeCraft.totalTime),
            remainingSec: Math.max(0, this.activeCraft.totalTime - this.activeCraft.elapsed),
          } satisfies CraftingProgressState)
        : null,
      mystery: { ...this.mystery },
      kills: this.kills,
      minimapEntities,
      exploredLandmarks: Array.from(this.exploredLandmarks),
      activeStorageId: this.activeStorageId,
      isAiming: this.isAiming,
      hitMarkerTimer: this.hitMarkerTimer,
      lastDamageDealt: this.lastDamageDealt,
      targetEnemy:
        this.targetEnemy && this.targetEnemyTimer > 0
          ? {
              name:
                this.targetEnemy.kind === 'zombie'
                  ? 'Island Zombie'
                  : this.targetEnemy.kind === 'bear'
                    ? 'Grizzly Bear'
                    : this.targetEnemy.kind === 'wolf'
                      ? 'Wild Wolf'
                      : this.targetEnemy.kind === 'boar'
                        ? 'Wild Boar'
                        : 'Island Deer',
              hp: Math.max(0, this.targetEnemy.hp),
              maxHp: this.targetEnemy.maxHp,
              kind: this.targetEnemy.kind,
            }
          : null,
      fps: this.currentFps,
      coopCount: this.coopSession.active ? 1 + this.coopPeers.size : 0,
    });
  }

  // =========================================================================
  // DOM EVENTS & CLEANUP
  // =========================================================================

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.uiBlocked || this.phase !== 'playing') return;
    this.heldKeys.add(e.code);

    const kb = this.settings.controls.keyBindings;
    if (e.code === kb.jump) {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === kb.crouch) {
      this.toggleCrouch();
    } else if (e.code === kb.interact) {
      this.triggerInteract();
    } else if (e.code === kb.eat) {
      this.triggerEat();
    } else if (e.code === kb.drink) {
      this.triggerDrink();
    } else if (e.code === kb.reload) {
      this.triggerReload();
    } else if (e.code === kb.rotateBuild) {
      if (this.buildModeItem) this.rotateBuildingPreview();
    } else if (e.code === kb.cycleWeapon) {
      this.cycleWeapon();
    } else if (e.code === kb.upgradeBuild) {
      this.upgradeNearbyBuilding();
    } else if (e.code === kb.aim) {
      this.toggleAim();
    } else if (e.code === 'Escape' && this.buildModeItem) {
      this.exitBuildMode();
    } else if (e.code.startsWith('Digit')) {
      const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
      if (idx >= 0 && idx < 6) this.selectHotbarSlot(idx);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onBlur = () => {
    this.clearMovementInputs();
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerDown = (e: PointerEvent) => {
    this.sound.unlock();
    if (this.phase !== 'playing' || this.uiBlocked) return;
    if (e.pointerType === 'touch') {
      try {
        this.renderer.domElement.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic pointers
      }
      this.activeTouchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activeTouchPoints.size === 2) {
        const pts = Array.from(this.activeTouchPoints.values());
        this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.activeTouchCamId = null;
      } else if (this.activeTouchCamId === null) {
        this.activeTouchCamId = e.pointerId;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
      return;
    }

    if (e.button === 0 && document.pointerLockElement === this.renderer.domElement) {
      this.triggerAttack();
      return;
    }
    if (e.button === 2 || e.button === 0) {
      this.mouseDownBtn = e.button;
      this.mouseDownX = e.clientX;
      this.mouseDownY = e.clientY;
      this.mouseDragged = false;
      this.isDraggingCam = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.phase !== 'playing' || this.uiBlocked) return;
    const aimMult = this.isAiming ? (this.settings.controls?.aimSensitivity ?? 0.75) : 1.0;
    const ySign = this.settings.controls?.invertY ? -1 : 1;
    const sens = 0.0052 * this.settings.cameraSensitivity * aimMult;
    if (e.pointerType === 'touch') {
      if (this.activeTouchPoints.has(e.pointerId)) {
        this.activeTouchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (this.activeTouchPoints.size === 2) {
        const pts = Array.from(this.activeTouchPoints.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.lastPinchDist !== null) {
          const delta = this.lastPinchDist - dist;
          this.camDistance = THREE.MathUtils.clamp(this.camDistance + delta * 0.022, 2.8, 11.5);
        }
        this.lastPinchDist = dist;
        return;
      }
      if (e.pointerId === this.activeTouchCamId) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.camYaw -= dx * sens * 1.45;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * ySign * sens * 1.22, -0.25, 1.15);
        if (Math.abs(dx) + Math.abs(dy) > 1.5) this.camManualHoldTimer = 1.2;
      }
      return;
    }

    if (document.pointerLockElement === this.renderer.domElement) {
      this.camYaw -= e.movementX * sens;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * ySign * sens, -0.25, 1.15);
      this.camManualHoldTimer = 1.2;
    } else if (this.isDraggingCam) {
      if (!this.mouseDragged && Math.hypot(e.clientX - this.mouseDownX, e.clientY - this.mouseDownY) > 6) {
        this.mouseDragged = true;
      }
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camYaw -= dx * sens;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * ySign * sens, -0.25, 1.15);
      if (Math.abs(dx) + Math.abs(dy) > 1.5) this.camManualHoldTimer = 1.2;
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      try {
        if (this.renderer.domElement.hasPointerCapture?.(e.pointerId)) {
          this.renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release error
      }
      this.activeTouchPoints.delete(e.pointerId);
      if (this.activeTouchPoints.size < 2) {
        this.lastPinchDist = null;
      }
      if (e.pointerId === this.activeTouchCamId) this.activeTouchCamId = null;
      return;
    }
    if (
      this.mouseDownBtn === 0 &&
      !this.mouseDragged &&
      document.pointerLockElement !== this.renderer.domElement &&
      !this.uiBlocked &&
      this.phase === 'playing'
    ) {
      this.triggerAttack();
    }
    this.mouseDownBtn = -1;
    this.mouseDragged = false;
    this.isDraggingCam = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing') return;
    this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.004, 3.2, 11.5);
  };

  private onContextMenu = (e: MouseEvent) => e.preventDefault();

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('contextmenu', this.onContextMenu);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.coopChannel) {
      try {
        this.coopChannel.postMessage({ type: 'leave', peerId: this.localPeerId, name: this.characterProfile.name });
        this.coopChannel.close();
      } catch {
        // ignore
      }
      this.coopChannel = null;
    }

    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('contextmenu', this.onContextMenu);

    this.textures.dispose();
    this.particleGeo.dispose();
    for (const p of this.particlePool) {
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particlePool = [];
    this.buildPreviewMat?.dispose();
    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
    this.renderer.dispose();
  }
}
