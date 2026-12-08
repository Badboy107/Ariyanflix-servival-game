import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BuildingMenuModal } from './components/BuildingMenuModal';
import { CharacterModal } from './components/CharacterModal';
import { CraftingModal } from './components/CraftingModal';
import { DeathVictoryModal, ExitOverlay, PauseOverlay } from './components/GameModals';
import { GameHUD } from './components/GameHUD';
import { InventoryModal } from './components/InventoryModal';
import { IslandMapModal } from './components/IslandMapModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import {
  hasSavedGame,
  loadCharacterProfile,
  loadSavedGame,
  loadSettings,
  saveCharacterProfile,
  saveSettings,
} from './game/storage';
import { SurvivalEngine } from './game/SurvivalEngine';
import {
  CharacterProfile,
  GamePhase,
  GameSettings,
  HudSnapshot,
  InventorySlot,
  MultiplayerSessionConfig,
  ResourceNotification,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  stats: {
    health: 100,
    maxHealth: 100,
    hunger: 100,
    thirst: 100,
    stamina: 100,
    temperature: 36.8,
    energy: 100,
  },
  timeOfDay: 8.5,
  dayCount: 1,
  weather: 'clear',
  biome: 'Crash Beach',
  playerX: 0,
  playerY: 1.8,
  playerZ: 476,
  playerYaw: 0,
  isSwimming: false,
  isCrouching: false,
  isClimbing: false,
  isSprinting: false,
  equippedWeapon: 'stone_axe',
  equippedDurability: 80,
  equippedMaxDurability: 80,
  ammoInMag: {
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
  },
  isReloading: false,
  activeHotbarIndex: 0,
  interactPrompt: null,
  canChop: false,
  canMine: false,
  canCollect: false,
  canEat: false,
  canDrink: false,
  targetNode: null,
  resources: {
    wood: 0,
    stone: 0,
    fiber: 0,
    iron: 0,
    food: 0,
    water: 0,
  },
  nearWorkbench: false,
  nearCampfire: false,
  nearWater: false,
  buildModeItem: null,
  canPlaceBuilding: false,
  buildDistance: 4.4,
  nearbyUpgradeTarget: null,
  craftingActive: null,
  mystery: {
    blackBoxFound: false,
    militaryCipherFound: false,
    caveArtifactFound: false,
    beaconRepaired: false,
  },
  kills: 0,
  minimapEntities: [],
  exploredLandmarks: ['Flight 404 Crash Beach'],
  activeStorageId: null,
  isAiming: false,
  hitMarkerTimer: 0,
  lastDamageDealt: null,
  targetEnemy: null,
  fps: 60,
  coopCount: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SurvivalEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [character, setCharacter] = useState<CharacterProfile>(() => loadCharacterProfile());
  const [coopSession, setCoopSession] = useState<MultiplayerSessionConfig>({
    active: false,
    roomCode: 'ISLAND-404',
    mode: 'host',
  });
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [inventory, setInventory] = useState<(InventorySlot | null)[]>(() => new Array(30).fill(null));
  const [hotbar, setHotbar] = useState<(string | null)[]>([
    'stone_axe',
    'stone_pickaxe',
    null,
    null,
    null,
    null,
  ]);
  const [notifications, setNotifications] = useState<ResourceNotification[]>([]);
  const [saveExists, setSaveExists] = useState<boolean>(() => hasSavedGame());

  const [showInventory, setShowInventory] = useState(false);
  const [showCrafting, setShowCrafting] = useState(false);
  const [showBuildingMenu, setShowBuildingMenu] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCharacter, setShowCharacter] = useState(false);
  const [showMultiplayer, setShowMultiplayer] = useState(false);
  const [showExitScreen, setShowExitScreen] = useState(false);
  const [storageSlots, setStorageSlots] = useState<InventorySlot[] | null>(null);

  const isTouchDevice = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }, []);

  const showTouchControls =
    settings.touchControls === 'on' || (settings.touchControls === 'auto' && isTouchDevice);

  const pushNotification = useCallback((notif: ResourceNotification) => {
    setNotifications((prev) => [...prev.slice(-3), notif]);
    window.setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
    }, 3600);
  }, []);

  // Initialize Three.js Engine once on isolated ref container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new SurvivalEngine(mount, settings, {
      onHudUpdate: (snap) => setHud(snap),
      onInventoryChange: (inv, hb) => {
        setInventory(inv);
        setHotbar(hb);
      },
      onNotification: pushNotification,
      onPhaseChange: (nextPhase) => {
        setPhase(nextPhase);
        if (nextPhase !== 'playing') {
          setShowInventory(false);
          setShowCrafting(false);
          setShowBuildingMenu(false);
          setShowMap(false);
        }
        setSaveExists(hasSavedGame());
      },
      onOpenStorage: (_id, slots) => {
        setStorageSlots(slots);
        setShowInventory(true);
      },
    });
    engine.setCharacterProfile(character);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const anyModalOpen =
    showInventory ||
    showCrafting ||
    showBuildingMenu ||
    showMap ||
    showSettings ||
    showCharacter ||
    showMultiplayer ||
    showExitScreen;

  useEffect(() => {
    engineRef.current?.setUiBlocked(anyModalOpen);
  }, [anyModalOpen]);

  useEffect(() => {
    const kb = settings.controls.keyBindings;
    const onKeyDown = (e: KeyboardEvent) => {
      if (showSettings) {
        if (e.code === 'Escape') setShowSettings(false);
        return;
      }
      if (showCharacter) {
        if (e.code === 'Escape') setShowCharacter(false);
        return;
      }
      if (showMultiplayer) {
        if (e.code === 'Escape') setShowMultiplayer(false);
        return;
      }
      if (e.code === kb.inventory && phase === 'playing') {
        setShowCrafting(false);
        setShowBuildingMenu(false);
        setShowMap(false);
        setShowInventory((v) => {
          if (v) engineRef.current?.closeStorage();
          return !v;
        });
      } else if (e.code === kb.crafting && phase === 'playing') {
        setShowInventory(false);
        setShowBuildingMenu(false);
        setShowMap(false);
        engineRef.current?.closeStorage();
        setShowCrafting((v) => !v);
      } else if (e.code === kb.building && phase === 'playing') {
        setShowInventory(false);
        setShowCrafting(false);
        setShowMap(false);
        engineRef.current?.closeStorage();
        setShowBuildingMenu((v) => !v);
      } else if (e.code === kb.map && phase === 'playing') {
        setShowInventory(false);
        setShowCrafting(false);
        setShowBuildingMenu(false);
        engineRef.current?.closeStorage();
        setShowMap((v) => !v);
      } else if (e.code === 'Escape') {
        if (showMap) {
          setShowMap(false);
        } else if (showInventory) {
          setShowInventory(false);
          engineRef.current?.closeStorage();
        } else if (showCrafting) {
          setShowCrafting(false);
        } else if (showBuildingMenu) {
          setShowBuildingMenu(false);
        } else if (phase === 'playing') {
          engineRef.current?.setPhase('paused');
        } else if (phase === 'paused') {
          engineRef.current?.setPhase('playing');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    showInventory,
    showCrafting,
    showBuildingMenu,
    showMap,
    showSettings,
    showCharacter,
    showMultiplayer,
    settings.controls.keyBindings,
  ]);

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.applySettings(next);
  };

  const handleSaveCharacter = (next: CharacterProfile) => {
    setCharacter(next);
    saveCharacterProfile(next);
    engineRef.current?.setCharacterProfile(next);
  };

  const handleStartMultiplayer = (config: MultiplayerSessionConfig) => {
    setCoopSession(config);
    engineRef.current?.setMultiplayerSession(config);
    setShowMultiplayer(false);
    if (phase === 'title') {
      engineRef.current?.startNewGame();
    }
  };

  const handleDisconnectMultiplayer = () => {
    const next: MultiplayerSessionConfig = { ...coopSession, active: false };
    setCoopSession(next);
    engineRef.current?.setMultiplayerSession(next);
  };

  const handleNewGame = () => {
    setShowInventory(false);
    setShowCrafting(false);
    setShowBuildingMenu(false);
    setShowMap(false);
    setStorageSlots(null);
    engineRef.current?.startNewGame();
  };

  const handleContinue = () => {
    const saved = loadSavedGame();
    if (saved) {
      engineRef.current?.continueGame(saved);
    } else {
      handleNewGame();
    }
  };

  const handleExit = () => {
    try {
      window.close();
    } catch {
      // ignore browser tab restrictions
    }
    setShowExitScreen(true);
  };

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-slate-950 select-none">
      {/* Isolated WebGL Mount Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* Title Screen */}
      {phase === 'title' && !showExitScreen && (
        <TitleScreen
          hasSave={saveExists}
          language={settings.language}
          character={character}
          coopSession={coopSession}
          onNewGame={handleNewGame}
          onContinue={handleContinue}
          onOpenMultiplayer={() => setShowMultiplayer(true)}
          onOpenCharacter={() => setShowCharacter(true)}
          onOpenSettings={() => setShowSettings(true)}
          onExit={handleExit}
        />
      )}

      {/* Active Gameplay HUD */}
      {phase === 'playing' && (
        <GameHUD
          hud={hud}
          inventory={inventory}
          hotbar={hotbar}
          notifications={notifications}
          settings={settings}
          showTouchControls={showTouchControls}
          onJoystickMove={(x, y) => engineRef.current?.setJoystick(x, y)}
          onSprintChange={(active) => engineRef.current?.setMobileSprint(active)}
          onToggleSprint={() => engineRef.current?.toggleMobileSprint()}
          onJump={() => engineRef.current?.triggerJump()}
          onCrouch={() => engineRef.current?.toggleCrouch()}
          onAttack={() => engineRef.current?.triggerAttack()}
          onChop={() => engineRef.current?.triggerChop()}
          onMine={() => engineRef.current?.triggerMine()}
          onCollect={() => engineRef.current?.triggerCollect()}
          onEat={() => engineRef.current?.triggerEat()}
          onDrink={() => engineRef.current?.triggerDrink()}
          onReload={() => engineRef.current?.triggerReload()}
          onToggleAim={() => engineRef.current?.toggleAim()}
          onInteract={() => engineRef.current?.triggerInteract()}
          onSelectHotbar={(idx) => engineRef.current?.selectHotbarSlot(idx)}
          onCycleWeapon={() => engineRef.current?.cycleWeapon()}
          onOpenInventory={() => {
            setShowCrafting(false);
            setShowBuildingMenu(false);
            setShowMap(false);
            setShowInventory((v) => !v);
          }}
          onOpenCrafting={() => {
            setShowInventory(false);
            setShowBuildingMenu(false);
            setShowMap(false);
            setShowCrafting((v) => !v);
          }}
          onOpenBuildingMenu={() => {
            setShowInventory(false);
            setShowCrafting(false);
            setShowMap(false);
            setShowBuildingMenu((v) => !v);
          }}
          onOpenMap={() => {
            setShowInventory(false);
            setShowCrafting(false);
            setShowBuildingMenu(false);
            setShowMap((v) => !v);
          }}
          onOpenSettings={() => setShowSettings(true)}
          onCancelCraft={() => engineRef.current?.cancelCraftRecipe()}
          onPause={() => engineRef.current?.setPhase('paused')}
          onSave={() => {
            engineRef.current?.saveGame(true);
            setSaveExists(true);
          }}
          onRotateBuild={() => engineRef.current?.rotateBuildingPreview()}
          onAdjustBuildDist={(delta) => engineRef.current?.adjustBuildDistance(delta)}
          onCancelBuild={() => engineRef.current?.exitBuildMode()}
          onUpgradeBuild={() => engineRef.current?.upgradeNearbyBuilding()}
        />
      )}

      {/* Expandable Full-Screen Interactive Island Map Modal */}
      {phase === 'playing' && showMap && (
        <IslandMapModal hud={hud} onClose={() => setShowMap(false)} />
      )}

      {/* Inventory & Storage Modal */}
      {phase === 'playing' && showInventory && (
        <InventoryModal
          inventory={inventory}
          hotbar={hotbar}
          activeHotbarIndex={hud.activeHotbarIndex}
          storageSlots={storageSlots}
          activeStorageId={hud.activeStorageId}
          language={settings.language}
          playerName={character.name}
          onClose={() => {
            setShowInventory(false);
            engineRef.current?.closeStorage();
          }}
          onSwapSlots={(from, to) => engineRef.current?.swapInventorySlots(from, to)}
          onSplitSlot={(idx) => engineRef.current?.splitInventorySlot(idx)}
          onUseItem={(idx) => engineRef.current?.useInventoryItem(idx)}
          onDropItem={(idx, dropAll) => engineRef.current?.dropInventoryItem(idx, dropAll)}
          onAssignHotbar={(id, hIdx) => engineRef.current?.assignHotbar(id, hIdx)}
          onUnequipHotbar={(hIdx) => engineRef.current?.unequipHotbarSlot(hIdx)}
          onDepositToStorage={(slotIdx) => {
            if (hud.activeStorageId) engineRef.current?.depositToStorage(hud.activeStorageId, slotIdx);
          }}
          onWithdrawFromStorage={(sIdx) => {
            if (hud.activeStorageId) engineRef.current?.withdrawFromStorage(hud.activeStorageId, sIdx);
          }}
        />
      )}

      {/* Crafting Modal */}
      {phase === 'playing' && showCrafting && (
        <CraftingModal
          inventory={inventory}
          nearWorkbench={hud.nearWorkbench}
          nearCampfire={hud.nearCampfire}
          craftingActive={hud.craftingActive}
          language={settings.language}
          onCraft={(recipeId) => engineRef.current?.startCraftRecipe(recipeId)}
          onCancelCraft={() => engineRef.current?.cancelCraftRecipe()}
          onClose={() => setShowCrafting(false)}
        />
      )}

      {/* Base Building & Interior Modal */}
      {phase === 'playing' && showBuildingMenu && (
        <BuildingMenuModal
          inventory={inventory}
          nearbyUpgradeTarget={hud.nearbyUpgradeTarget}
          onSelectBuilding={(itemId) => engineRef.current?.selectOrCraftBuilding(itemId)}
          onUpgradeNearby={() => engineRef.current?.upgradeNearbyBuilding()}
          onClose={() => setShowBuildingMenu(false)}
        />
      )}

      {/* Pause Overlay */}
      {phase === 'paused' && (
        <PauseOverlay
          language={settings.language}
          onResume={() => engineRef.current?.setPhase('playing')}
          onSave={() => {
            engineRef.current?.saveGame(true);
            setSaveExists(true);
          }}
          onOpenSettings={() => setShowSettings(true)}
          onMainMenu={() => engineRef.current?.setPhase('title')}
        />
      )}

      {/* Death / Victory Modal */}
      {(phase === 'dead' || phase === 'victory') && (
        <DeathVictoryModal
          mode={phase}
          dayCount={hud.dayCount}
          kills={hud.kills}
          hasSave={saveExists}
          onRestart={handleNewGame}
          onLoadSave={handleContinue}
          onMainMenu={() => engineRef.current?.setPhase('title')}
        />
      )}

      {/* Character Loadout & Appearance Modal */}
      {showCharacter && (
        <CharacterModal
          profile={character}
          onSave={handleSaveCharacter}
          onClose={() => setShowCharacter(false)}
        />
      )}

      {/* Co-op Multiplayer Lobby Modal */}
      {showMultiplayer && (
        <MultiplayerModal
          session={coopSession}
          playerName={character.name}
          onStartSession={handleStartMultiplayer}
          onDisconnect={handleDisconnectMultiplayer}
          onClose={() => setShowMultiplayer(false)}
        />
      )}

      {/* Settings & Performance Modal */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={handleUpdateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Clean Exit / Standby Overlay */}
      {showExitScreen && <ExitOverlay onReturnToMenu={() => setShowExitScreen(false)} />}
    </div>
  );
}
