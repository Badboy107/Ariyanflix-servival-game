import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { AnimalKind, BuildingKind, BuildingTier, CharacterProfile, WeaponKind } from './types';

export type PlayerAnimClipName = 'idle' | 'walk' | 'run' | 'sprint' | 'crouch' | 'jump' | 'swim';
export type PlayerAttackAnimKind =
  | 'chop'
  | 'mine'
  | 'melee'
  | 'thrust'
  | 'slash'
  | 'bow_shoot'
  | 'crossbow_shoot'
  | 'ranged';

export interface PlayerAnimationInput {
  dt: number;
  horizSpeed: number;
  isGrounded: boolean;
  isCrouching: boolean;
  isSwimming: boolean;
  isSprinting: boolean;
  isClimbing: boolean;
  isAiming: boolean;
  isReloading: boolean;
  reloadProgress: number;
  equipTimer: number;
  hitReactTimer: number;
  isDead: boolean;
  landTimer: number;
  attackTimer: number;
  attackDuration: number;
  attackKind: PlayerAttackAnimKind;
  equippedWeapon: WeaponKind | null;
}

export interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  leftElbow: THREE.Group;
  rightArm: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  weaponSocket: THREE.Group;
  weaponMeshes: Record<WeaponKind, THREE.Group>;
  muzzleFlash: THREE.Group;
  muzzleLight: THREE.PointLight;
  torchLight: THREE.PointLight;
  mixer: THREE.AnimationMixer;
  actions: Record<PlayerAnimClipName, THREE.AnimationAction>;
  weights: Record<PlayerAnimClipName, number>;
  aimBlend: number;
  materials: {
    skinMat: THREE.MeshStandardMaterial;
    shirtMat: THREE.MeshStandardMaterial;
    vestMat: THREE.MeshStandardMaterial;
    accentMat: THREE.MeshStandardMaterial;
  };
}

export interface CreatureRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  limbs: THREE.Object3D[];
  arms?: THREE.Object3D[];
  bodyMaterials: THREE.MeshStandardMaterial[];
}

function createWeaponModel(kind: WeaponKind, tex: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, color: 0xa46b38, roughness: 0.72, metalness: 0.05 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: tex.bark, color: 0x54361d, roughness: 0.84 });
  const steelMat = new THREE.MeshStandardMaterial({ map: tex.metal, color: 0x94a3b8, roughness: 0.22, metalness: 0.88 });
  const polishedSteelMat = new THREE.MeshStandardMaterial({ map: tex.metal, color: 0xcbd5e1, roughness: 0.18, metalness: 0.92 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.34, metalness: 0.82 });
  const polymerMat = new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.62, metalness: 0.15 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stone, color: 0x9ca3af, roughness: 0.86, metalness: 0.1 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.85 });

  if (kind === 'wooden_axe') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.027, 0.68, 10), woodMat);
    handle.position.y = 0.24;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), darkWoodMat);
    pommel.position.y = -0.1;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.032, 0.17, 10), darkWoodMat);
    grip.position.y = 0.0;
    // Blade oriented forward (+Z) in the Y-Z chop swing plane (narrow in X)
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.085, 0.08), darkWoodMat);
    cheek.position.set(0, 0.52, 0.01);
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.09, 0.17, 6), darkWoodMat);
    blade.rotation.x = -Math.PI / 2;
    blade.scale.set(0.32, 1.0, 1.08);
    blade.position.set(0, 0.52, 0.085);
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 6, 10), brassMat);
    lash.rotation.x = Math.PI / 2;
    lash.position.set(0, 0.5, 0);
    g.add(handle, pommel, grip, cheek, blade, lash);
    g.rotation.x = Math.PI * 0.44;
  } else if (kind === 'stone_axe' || kind === 'iron_axe') {
    const isIron = kind === 'iron_axe';
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.029, 0.74, 10), woodMat);
    handle.position.y = 0.27;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), isIron ? darkMetalMat : darkWoodMat);
    pommel.position.y = -0.1;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.033, 0.19, 10), isIron ? polymerMat : darkWoodMat);
    grip.position.y = 0.0;
    // Axe blade oriented in Y-Z swing plane (sharp edge facing +Z)
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.095, 0.075), isIron ? darkMetalMat : stoneMat);
    eye.position.set(0, 0.56, 0.0);
    const blade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.105, 0.21, 6),
      isIron ? polishedSteelMat : stoneMat
    );
    blade.rotation.x = -Math.PI / 2;
    blade.scale.set(0.3, 1.0, 1.15);
    blade.position.set(0, 0.56, 0.095);
    const edgeBevel = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.2, 0.035),
      isIron ? polishedSteelMat : steelMat
    );
    edgeBevel.position.set(0, 0.56, 0.185);
    const poll = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.085, 0.06), isIron ? darkMetalMat : stoneMat);
    poll.position.set(0, 0.56, -0.055);
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 6, 12), isIron ? steelMat : brassMat);
    lash.rotation.x = Math.PI / 2;
    lash.position.set(0, 0.53, 0);
    g.add(handle, pommel, grip, eye, blade, edgeBevel, poll, lash);
    g.rotation.x = Math.PI * 0.44;
  } else if (kind === 'stone_pickaxe' || kind === 'iron_pickaxe') {
    const isIron = kind === 'iron_pickaxe';
    const headMat = isIron ? polishedSteelMat : stoneMat;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.78, 10), woodMat);
    handle.position.y = 0.29;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.033, 0.19, 10), isIron ? polymerMat : darkWoodMat);
    grip.position.y = 0.0;
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.11), isIron ? darkMetalMat : stoneMat);
    collar.position.set(0, 0.62, 0);
    // Pick spikes aligned in Y-Z vertical swing plane (+Z front pick, -Z rear adze)
    const tipFront = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.25, 5), headMat);
    tipFront.rotation.x = Math.PI / 2 + 0.18;
    tipFront.position.set(0, 0.60, 0.145);
    const tipBack = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.21, 5), headMat);
    tipBack.rotation.x = -Math.PI / 2 - 0.18;
    tipBack.position.set(0, 0.60, -0.13);
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.011, 6, 12), isIron ? steelMat : brassMat);
    lash.rotation.x = Math.PI / 2;
    lash.position.set(0, 0.58, 0);
    g.add(handle, grip, collar, tipFront, tipBack, lash);
    g.rotation.x = Math.PI * 0.44;
  } else if (kind === 'hunting_knife') {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.14, 10), darkWoodMat);
    grip.position.y = 0.0;
    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.024, 0.025, 8), brassMat);
    pommel.position.y = -0.075;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.018, 0.09), brassMat);
    guard.position.y = 0.08;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.26, 4), polishedSteelMat);
    blade.scale.set(0.28, 1.0, 1.25);
    blade.position.set(0, 0.215, 0.006);
    g.add(grip, pommel, guard, blade);
    g.rotation.x = Math.PI * 0.46;
  } else if (kind === 'spear' || kind === 'stone_spear' || kind === 'iron_spear') {
    const isIronTip = kind === 'iron_spear';
    const isStoneTip = kind === 'stone_spear';
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, isIronTip ? 1.92 : 1.86, 10), woodMat);
    shaft.position.y = 0.48;
    const wrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.027, 0.027, 0.3, 10),
      isIronTip ? polymerMat : darkWoodMat
    );
    wrap.position.y = 0.0;
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.028, 0.1, 10),
      isIronTip ? steelMat : brassMat
    );
    collar.position.y = 1.39;
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(isIronTip ? 0.072 : isStoneTip ? 0.064 : 0.05, isIronTip ? 0.36 : isStoneTip ? 0.32 : 0.26, 4),
      isIronTip ? polishedSteelMat : isStoneTip ? stoneMat : darkWoodMat
    );
    blade.scale.set(0.36, 1.0, 1.05);
    blade.position.y = isIronTip ? 1.6 : 1.56;
    if (isIronTip) {
      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.02, 0.15), steelMat);
      crossbar.position.y = 1.42;
      g.add(crossbar);
    }
    g.add(shaft, wrap, collar, blade);
    g.rotation.x = Math.PI * 0.46;
  } else if (kind === 'torch') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.64, 8), darkWoodMat);
    stick.position.y = 0.22;
    const wrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.038, 0.14, 8),
      new THREE.MeshStandardMaterial({ map: tex.clothFabric, color: 0x78350f, roughness: 0.9 })
    );
    wrap.position.y = 0.52;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.065, 0.2, 6),
      new THREE.MeshStandardMaterial({ color: 0xff8c00, emissive: 0xff5500, emissiveIntensity: 2.6, roughness: 0.3 })
    );
    flame.position.y = 0.68;
    flame.name = 'TorchFlame';
    g.add(stick, wrap, flame);
    g.rotation.x = Math.PI * 0.42;
  } else if (kind === 'bow') {
    // Riser grip centered at (0,0,0); limbs extend along Y, arrow points +Z; rotate +0.52*PI so aim aligns forward
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.56, -0.215),
      new THREE.Vector3(0, -0.32, -0.065),
      new THREE.Vector3(0, -0.1, -0.005),
      new THREE.Vector3(0, 0, 0.005),
      new THREE.Vector3(0, 0.1, -0.005),
      new THREE.Vector3(0, 0.32, -0.065),
      new THREE.Vector3(0, 0.56, -0.215),
    ]);
    const limbs = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.022, 8, false), woodMat);
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.2, 10), darkWoodMat);
    riser.position.set(0, 0, 0);
    const stringMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 1.12, 5),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
    );
    stringMesh.position.z = -0.215;
    const arrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.72, 6), woodMat);
    arrowShaft.rotation.x = Math.PI / 2;
    arrowShaft.position.set(0, 0.02, 0.075);
    const arrowTip = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 4), steelMat);
    arrowTip.rotation.x = Math.PI / 2;
    arrowTip.position.set(0, 0.02, 0.455);
    const fletching = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.006, 0.09), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.8 }));
    fletching.position.set(0, 0.02, -0.235);
    g.add(limbs, riser, stringMesh, arrowShaft, arrowTip, fletching);
    g.rotation.set(Math.PI * 0.52, 0, 0.14);
  } else if (kind === 'crossbow') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.095, 0.36), woodMat);
    stock.position.set(0, 0.07, 0.02);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.14, 0.058), darkWoodMat);
    grip.position.set(0, 0, 0);
    grip.rotation.x = -0.2;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.034, 0.44), darkMetalMat);
    rail.position.set(0, 0.125, 0.32);
    const prodCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.13, 0.42),
      new THREE.Vector3(-0.18, 0.13, 0.53),
      new THREE.Vector3(0, 0.13, 0.56),
      new THREE.Vector3(0.18, 0.13, 0.53),
      new THREE.Vector3(0.34, 0.13, 0.42),
    ]);
    const prod = new THREE.Mesh(new THREE.TubeGeometry(prodCurve, 16, 0.016, 6, false), steelMat);
    const stringMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.68, 5),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
    );
    stringMesh.rotation.z = Math.PI / 2;
    stringMesh.position.set(0, 0.13, 0.39);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.36, 6), polishedSteelMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(0, 0.145, 0.46);
    const boltTip = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.055, 4), steelMat);
    boltTip.rotation.x = Math.PI / 2;
    boltTip.position.set(0, 0.145, 0.65);
    const sightRail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.12), brassMat);
    sightRail.position.set(0, 0.155, 0.14);
    g.add(stock, grip, rail, prod, stringMesh, bolt, boltTip, sightRail);
    g.rotation.x = Math.PI * 0.52;
  } else if (kind === 'pistol') {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.14, 0.062), polymerMat);
    grip.position.set(0, 0.0, 0.0);
    grip.rotation.x = -0.18;
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.066), darkMetalMat);
    magBase.position.set(0, -0.07, -0.015);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.038, 0.24), polymerMat);
    frame.position.set(0, 0.075, 0.09);
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.054, 0.26), steelMat);
    slide.position.set(0, 0.112, 0.095);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 10), darkMetalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.11, 0.24);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.016), new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a }));
    sight.position.set(0, 0.145, 0.2);
    g.add(grip, magBase, frame, slide, barrel, sight);
    g.rotation.x = Math.PI * 0.52;
  } else if (kind === 'rifle') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.11, 0.24), polymerMat);
    stock.position.set(0, 0.07, -0.18);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.13, 0.054), polymerMat);
    grip.position.set(0, 0.0, 0.0);
    grip.rotation.x = -0.22;
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.085, 0.3), darkMetalMat);
    receiver.position.set(0, 0.095, 0.09);
    const handguard = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.26, 8), polymerMat);
    handguard.rotation.x = Math.PI / 2;
    handguard.position.set(0, 0.1, 0.36);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.24, 10), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.105, 0.58);
    const flashHider = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.018, 0.06, 8), darkMetalMat);
    flashHider.rotation.x = Math.PI / 2;
    flashHider.position.set(0, 0.105, 0.71);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.17, 0.068), steelMat);
    mag.position.set(0, -0.02, 0.15);
    mag.rotation.x = 0.25;
    const opticHousing = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.046, 0.09), darkMetalMat);
    opticHousing.position.set(0, 0.165, 0.1);
    const opticLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.012, 10),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7, roughness: 0.1 })
    );
    opticLens.rotation.x = Math.PI / 2;
    opticLens.position.set(0, 0.167, 0.14);
    g.add(stock, grip, receiver, handguard, barrel, flashHider, mag, opticHousing, opticLens);
    g.rotation.x = Math.PI * 0.52;
  } else if (kind === 'shotgun') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.11, 0.28), woodMat);
    stock.position.set(0, 0.05, -0.14);
    stock.rotation.x = -0.14;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.11, 0.058), woodMat);
    grip.position.set(0, 0.0, 0.0);
    grip.rotation.x = -0.28;
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.088, 0.26), darkMetalMat);
    receiver.position.set(0, 0.095, 0.1);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.022, 0.52, 10), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.12, 0.48);
    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10), darkMetalMat);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, 0.078, 0.43);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.2, 10), woodMat);
    pump.rotation.x = Math.PI / 2;
    pump.position.set(0, 0.076, 0.4);
    g.add(stock, grip, receiver, barrel, magTube, pump);
    g.rotation.x = Math.PI * 0.52;
  }

  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}

const _qEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _qTemp = new THREE.Quaternion();

function makeQuatTrack(nodeName: string, times: number[], eulers: [number, number, number][]): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  for (const [rx, ry, rz] of eulers) {
    _qEuler.set(rx, ry, rz, 'YXZ');
    _qTemp.setFromEuler(_qEuler);
    values.push(_qTemp.x, _qTemp.y, _qTemp.z, _qTemp.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
}

function makePosTrack(nodeName: string, times: number[], positions: [number, number, number][]): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (const [px, py, pz] of positions) {
    values.push(px, py, pz);
  }
  return new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, values);
}

function createPlayerAnimationClips(): Record<PlayerAnimClipName, THREE.AnimationClip> {
  // 1. IDLE (2.4s loop): gentle breathing chest rise, calm arm sway, balanced stance
  const idleTimes = [0, 1.2, 2.4];
  const idle = new THREE.AnimationClip('idle', 2.4, [
    makePosTrack('BodyRoot', idleTimes, [[0, 0, 0], [0, 0.022, 0], [0, 0, 0]]),
    makeQuatTrack('BodyRoot', idleTimes, [[0.02, 0.04, 0], [0.03, -0.02, 0], [0.02, 0.04, 0]]),
    makeQuatTrack('HeadGroup', idleTimes, [[-0.02, -0.04, 0], [0.01, 0.04, 0], [-0.02, -0.04, 0]]),
    makeQuatTrack('LeftHip', idleTimes, [[-0.04, 0, -0.03], [-0.03, 0, -0.03], [-0.04, 0, -0.03]]),
    makeQuatTrack('LeftKnee', idleTimes, [[0.08, 0, 0], [0.06, 0, 0], [0.08, 0, 0]]),
    makeQuatTrack('RightHip', idleTimes, [[0.03, 0, 0.03], [0.02, 0, 0.03], [0.03, 0, 0.03]]),
    makeQuatTrack('RightKnee', idleTimes, [[0.06, 0, 0], [0.08, 0, 0], [0.06, 0, 0]]),
    makeQuatTrack('LeftShoulder', idleTimes, [[0.04, 0, 0.06], [0.06, 0, 0.08], [0.04, 0, 0.06]]),
    makeQuatTrack('LeftElbow', idleTimes, [[-0.18, 0, 0], [-0.24, 0, 0], [-0.18, 0, 0]]),
    makeQuatTrack('RightShoulder', idleTimes, [[0.04, 0, -0.06], [0.05, 0, -0.08], [0.04, 0, -0.06]]),
    makeQuatTrack('RightElbow', idleTimes, [[-0.22, 0, 0], [-0.27, 0, 0], [-0.22, 0, 0]]),
  ]);

  // 2. WALK (1.0s gait cycle — tuned to ~3.4 m/s base speed)
  const wTimes = [0, 0.25, 0.5, 0.75, 1.0];
  const walk = new THREE.AnimationClip('walk', 1.0, [
    makePosTrack('BodyRoot', wTimes, [[0, -0.015, 0], [0, 0.035, 0], [0, -0.015, 0], [0, 0.035, 0], [0, -0.015, 0]]),
    makeQuatTrack('BodyRoot', wTimes, [[0.04, -0.06, 0], [0.03, 0, 0.015], [0.04, 0.06, 0], [0.03, 0, -0.015], [0.04, -0.06, 0]]),
    makeQuatTrack('HeadGroup', wTimes, [[-0.02, 0.04, 0], [-0.01, 0, 0], [-0.02, -0.04, 0], [-0.01, 0, 0], [-0.02, 0.04, 0]]),
    makeQuatTrack('LeftHip', wTimes, [[-0.52, 0, 0], [0.0, 0, 0], [0.46, 0, 0], [-0.18, 0, 0], [-0.52, 0, 0]]),
    makeQuatTrack('LeftKnee', wTimes, [[0.22, 0, 0], [0.12, 0, 0], [0.28, 0, 0], [0.76, 0, 0], [0.22, 0, 0]]),
    makeQuatTrack('RightHip', wTimes, [[0.46, 0, 0], [-0.18, 0, 0], [-0.52, 0, 0], [0.0, 0, 0], [0.46, 0, 0]]),
    makeQuatTrack('RightKnee', wTimes, [[0.28, 0, 0], [0.76, 0, 0], [0.22, 0, 0], [0.12, 0, 0], [0.28, 0, 0]]),
    makeQuatTrack('LeftShoulder', wTimes, [[0.38, 0, 0.06], [0.04, 0, 0.06], [-0.42, 0, 0.06], [0.02, 0, 0.06], [0.38, 0, 0.06]]),
    makeQuatTrack('LeftElbow', wTimes, [[-0.25, 0, 0], [-0.34, 0, 0], [-0.52, 0, 0], [-0.32, 0, 0], [-0.25, 0, 0]]),
    makeQuatTrack('RightShoulder', wTimes, [[-0.42, 0, -0.06], [0.02, 0, -0.06], [0.38, 0, -0.06], [0.04, 0, -0.06], [-0.42, 0, -0.06]]),
    makeQuatTrack('RightElbow', wTimes, [[-0.52, 0, 0], [-0.32, 0, 0], [-0.25, 0, 0], [-0.34, 0, 0], [-0.52, 0, 0]]),
  ]);

  // 3. RUN (0.72s cycle — tuned to ~5.6 m/s base speed)
  const rTimes = [0, 0.18, 0.36, 0.54, 0.72];
  const run = new THREE.AnimationClip('run', 0.72, [
    makePosTrack('BodyRoot', rTimes, [[0, -0.04, 0], [0, 0.065, 0], [0, -0.04, 0], [0, 0.065, 0], [0, -0.04, 0]]),
    makeQuatTrack('BodyRoot', rTimes, [[0.14, -0.1, 0], [0.12, 0, 0.025], [0.14, 0.1, 0], [0.12, 0, -0.025], [0.14, -0.1, 0]]),
    makeQuatTrack('HeadGroup', rTimes, [[-0.08, 0.08, 0], [-0.06, 0, 0], [-0.08, -0.08, 0], [-0.06, 0, 0], [-0.08, 0.08, 0]]),
    makeQuatTrack('LeftHip', rTimes, [[-0.82, 0, 0], [0.05, 0, 0], [0.72, 0, 0], [-0.35, 0, 0], [-0.82, 0, 0]]),
    makeQuatTrack('LeftKnee', rTimes, [[0.38, 0, 0], [0.22, 0, 0], [0.58, 0, 0], [1.18, 0, 0], [0.38, 0, 0]]),
    makeQuatTrack('RightHip', rTimes, [[0.72, 0, 0], [-0.35, 0, 0], [-0.82, 0, 0], [0.05, 0, 0], [0.72, 0, 0]]),
    makeQuatTrack('RightKnee', rTimes, [[0.58, 0, 0], [1.18, 0, 0], [0.38, 0, 0], [0.22, 0, 0], [0.58, 0, 0]]),
    makeQuatTrack('LeftShoulder', rTimes, [[0.62, 0, 0.08], [0.0, 0, 0.08], [-0.68, 0, 0.08], [0.0, 0, 0.08], [0.62, 0, 0.08]]),
    makeQuatTrack('LeftElbow', rTimes, [[-0.78, 0, 0], [-0.95, 0, 0], [-1.18, 0, 0], [-0.9, 0, 0], [-0.78, 0, 0]]),
    makeQuatTrack('RightShoulder', rTimes, [[-0.68, 0, -0.08], [0.0, 0, -0.08], [0.62, 0, -0.08], [0.0, 0, -0.08], [-0.68, 0, -0.08]]),
    makeQuatTrack('RightElbow', rTimes, [[-1.18, 0, 0], [-0.9, 0, 0], [-0.78, 0, 0], [-0.95, 0, 0], [-1.18, 0, 0]]),
  ]);

  // 4. SPRINT (0.56s cycle — tuned to ~9.4 m/s base speed)
  const sTimes = [0, 0.14, 0.28, 0.42, 0.56];
  const sprint = new THREE.AnimationClip('sprint', 0.56, [
    makePosTrack('BodyRoot', sTimes, [[0, -0.06, 0], [0, 0.085, 0], [0, -0.06, 0], [0, 0.085, 0], [0, -0.06, 0]]),
    makeQuatTrack('BodyRoot', sTimes, [[0.24, -0.14, 0], [0.22, 0, 0.035], [0.24, 0.14, 0], [0.22, 0, -0.035], [0.24, -0.14, 0]]),
    makeQuatTrack('HeadGroup', sTimes, [[-0.16, 0.1, 0], [-0.14, 0, 0], [-0.16, -0.1, 0], [-0.14, 0, 0], [-0.16, 0.1, 0]]),
    makeQuatTrack('LeftHip', sTimes, [[-1.08, 0, 0], [0.1, 0, 0], [0.92, 0, 0], [-0.48, 0, 0], [-1.08, 0, 0]]),
    makeQuatTrack('LeftKnee', sTimes, [[0.48, 0, 0], [0.25, 0, 0], [0.72, 0, 0], [1.45, 0, 0], [0.48, 0, 0]]),
    makeQuatTrack('RightHip', sTimes, [[0.92, 0, 0], [-0.48, 0, 0], [-1.08, 0, 0], [0.1, 0, 0], [0.92, 0, 0]]),
    makeQuatTrack('RightKnee', sTimes, [[0.72, 0, 0], [1.45, 0, 0], [0.48, 0, 0], [0.25, 0, 0], [0.72, 0, 0]]),
    makeQuatTrack('LeftShoulder', sTimes, [[0.85, 0, 0.1], [0.05, 0, 0.1], [-0.95, 0, 0.1], [0.05, 0, 0.1], [0.85, 0, 0.1]]),
    makeQuatTrack('LeftElbow', sTimes, [[-1.12, 0, 0], [-1.32, 0, 0], [-1.52, 0, 0], [-1.25, 0, 0], [-1.12, 0, 0]]),
    makeQuatTrack('RightShoulder', sTimes, [[-0.95, 0, -0.1], [0.05, 0, -0.1], [0.85, 0, -0.1], [0.05, 0, -0.1], [-0.95, 0, -0.1]]),
    makeQuatTrack('RightElbow', sTimes, [[-1.52, 0, 0], [-1.25, 0, 0], [-1.12, 0, 0], [-1.32, 0, 0], [-1.52, 0, 0]]),
  ]);

  // 5. CROUCH (1.8s stealth stance / subtle sneak sway)
  const cTimes = [0, 0.9, 1.8];
  const crouch = new THREE.AnimationClip('crouch', 1.8, [
    makePosTrack('BodyRoot', cTimes, [[0, -0.34, 0], [0, -0.32, 0], [0, -0.34, 0]]),
    makeQuatTrack('BodyRoot', cTimes, [[0.28, 0.05, 0], [0.3, -0.05, 0], [0.28, 0.05, 0]]),
    makeQuatTrack('HeadGroup', cTimes, [[-0.22, -0.04, 0], [-0.24, 0.04, 0], [-0.22, -0.04, 0]]),
    makeQuatTrack('LeftHip', cTimes, [[-0.95, 0, -0.06], [-0.9, 0, -0.06], [-0.95, 0, -0.06]]),
    makeQuatTrack('LeftKnee', cTimes, [[1.35, 0, 0], [1.28, 0, 0], [1.35, 0, 0]]),
    makeQuatTrack('RightHip', cTimes, [[-0.78, 0, 0.06], [-0.84, 0, 0.06], [-0.78, 0, 0.06]]),
    makeQuatTrack('RightKnee', cTimes, [[1.22, 0, 0], [1.3, 0, 0], [1.22, 0, 0]]),
    makeQuatTrack('LeftShoulder', cTimes, [[-0.35, 0, 0.14], [-0.38, 0, 0.14], [-0.35, 0, 0.14]]),
    makeQuatTrack('LeftElbow', cTimes, [[-0.75, 0, 0], [-0.82, 0, 0], [-0.75, 0, 0]]),
    makeQuatTrack('RightShoulder', cTimes, [[-0.45, 0, -0.14], [-0.48, 0, -0.14], [-0.45, 0, -0.14]]),
    makeQuatTrack('RightElbow', cTimes, [[-0.85, 0, 0], [-0.9, 0, 0], [-0.85, 0, 0]]),
  ]);

  // 6. JUMP (0.6s airborne pose: lifted knees, poised arms)
  const jTimes = [0, 0.3, 0.6];
  const jump = new THREE.AnimationClip('jump', 0.6, [
    makePosTrack('BodyRoot', jTimes, [[0, 0.02, 0], [0, 0.04, 0], [0, 0.02, 0]]),
    makeQuatTrack('BodyRoot', jTimes, [[-0.06, 0, 0], [0.06, 0, 0], [0.1, 0, 0]]),
    makeQuatTrack('HeadGroup', jTimes, [[0.04, 0, 0], [-0.04, 0, 0], [-0.08, 0, 0]]),
    makeQuatTrack('LeftHip', jTimes, [[-0.85, 0, -0.05], [-0.72, 0, -0.05], [-0.62, 0, -0.05]]),
    makeQuatTrack('LeftKnee', jTimes, [[1.2, 0, 0], [1.05, 0, 0], [0.85, 0, 0]]),
    makeQuatTrack('RightHip', jTimes, [[-0.35, 0, 0.05], [-0.48, 0, 0.05], [-0.42, 0, 0.05]]),
    makeQuatTrack('RightKnee', jTimes, [[0.65, 0, 0], [0.85, 0, 0], [0.7, 0, 0]]),
    makeQuatTrack('LeftShoulder', jTimes, [[-1.15, 0, 0.38], [-0.85, 0, 0.45], [-0.65, 0, 0.35]]),
    makeQuatTrack('LeftElbow', jTimes, [[-0.55, 0, 0], [-0.65, 0, 0], [-0.75, 0, 0]]),
    makeQuatTrack('RightShoulder', jTimes, [[-0.95, 0, -0.35], [-0.75, 0, -0.4], [-0.55, 0, -0.32]]),
    makeQuatTrack('RightElbow', jTimes, [[-0.65, 0, 0], [-0.75, 0, 0], [-0.85, 0, 0]]),
  ]);

  // 7. SWIM (1.1s freestyle/treading stroke with horizontal pitch & flutter kick)
  const swTimes = [0, 0.275, 0.55, 0.825, 1.1];
  const swim = new THREE.AnimationClip('swim', 1.1, [
    makePosTrack('BodyRoot', swTimes, [[0, -0.18, 0], [0, -0.14, 0], [0, -0.18, 0], [0, -0.14, 0], [0, -0.18, 0]]),
    makeQuatTrack('BodyRoot', swTimes, [[1.15, 0, -0.08], [1.12, 0, 0], [1.15, 0, 0.08], [1.12, 0, 0], [1.15, 0, -0.08]]),
    makeQuatTrack('HeadGroup', swTimes, [[-0.85, 0, 0], [-0.82, 0, 0], [-0.85, 0, 0], [-0.82, 0, 0], [-0.85, 0, 0]]),
    makeQuatTrack('LeftHip', swTimes, [[-0.25, 0, -0.05], [0.22, 0, -0.05], [-0.25, 0, -0.05], [0.22, 0, -0.05], [-0.25, 0, -0.05]]),
    makeQuatTrack('LeftKnee', swTimes, [[0.35, 0, 0], [0.15, 0, 0], [0.35, 0, 0], [0.15, 0, 0], [0.35, 0, 0]]),
    makeQuatTrack('RightHip', swTimes, [[0.22, 0, 0.05], [-0.25, 0, 0.05], [0.22, 0, 0.05], [-0.25, 0, 0.05], [0.22, 0, 0.05]]),
    makeQuatTrack('RightKnee', swTimes, [[0.15, 0, 0], [0.35, 0, 0], [0.15, 0, 0], [0.35, 0, 0], [0.15, 0, 0]]),
    makeQuatTrack('LeftShoulder', swTimes, [[-2.35, 0, 0.35], [-1.35, 0, 0.55], [-0.45, 0, 0.25], [-1.4, 0, 0.15], [-2.35, 0, 0.35]]),
    makeQuatTrack('LeftElbow', swTimes, [[-0.35, 0, 0], [-0.65, 0, 0], [-0.4, 0, 0], [-0.25, 0, 0], [-0.35, 0, 0]]),
    makeQuatTrack('RightShoulder', swTimes, [[-0.45, 0, -0.25], [-1.4, 0, -0.15], [-2.35, 0, -0.35], [-1.35, 0, -0.55], [-0.45, 0, -0.25]]),
    makeQuatTrack('RightElbow', swTimes, [[-0.4, 0, 0], [-0.25, 0, 0], [-0.35, 0, 0], [-0.65, 0, 0], [-0.4, 0, 0]]),
  ]);

  return { idle, walk, run, sprint, crouch, jump, swim };
}

export function createPlayerRig(tex: ProceduralTextureSet): PlayerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'BodyRoot';
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({
    map: tex.skinDetail,
    color: 0xf4c8a8,
    roughness: 0.62,
    metalness: 0.02,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    map: tex.clothFabric,
    color: 0x2f5a47,
    roughness: 0.78,
    metalness: 0.04,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    map: tex.metal,
    color: 0x334155,
    roughness: 0.48,
    metalness: 0.28,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    map: tex.clothFabric,
    color: 0x443b31,
    roughness: 0.84,
    metalness: 0.03,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.54, metalness: 0.2 });
  const packMat = new THREE.MeshStandardMaterial({ map: tex.clothFabric, color: 0x7c5836, roughness: 0.8 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });

  // Soft radial ground contact shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 64;
  shadowCanvas.height = 64;
  const sCtx = shadowCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.48)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 64, 64);
  const contactTex = new THREE.CanvasTexture(shadowCanvas);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  // Sculpted Athletic Torso (LatheGeometry) + Tactical Collar + Armor Plate + Belt Gear + Backpack
  const torsoPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.03),
    new THREE.Vector2(0.16, 0.22),
    new THREE.Vector2(0.225, 0.46),
    new THREE.Vector2(0.215, 0.58),
    new THREE.Vector2(0.095, 0.64),
    new THREE.Vector2(0.0, 0.64),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 16);
  torsoGeo.scale(1.16, 1.0, 0.72);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.y = 0.85;

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.026, 8, 14), shirtMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.47, 0.01);

  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.242, 0.212, 0.44, 14), vestMat);
  vest.scale.set(1.14, 1, 0.77);
  vest.position.y = 1.19;

  const armorChest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.045), vestMat);
  armorChest.position.set(0, 1.24, 0.165);
  const chestPouch = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.075), accentMat);
  chestPouch.position.set(0, 1.09, 0.175);
  for (const sx of [-0.14, 0.14]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.035, 0.24), accentMat);
    strap.position.set(sx, 1.425, 0);
    bodyGroup.add(strap);
  }

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.08, 14), bootMat);
  belt.scale.set(1.15, 1, 0.78);
  belt.position.y = 0.91;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.04), accentMat);
  buckle.position.set(0, 0.91, 0.165);
  const canteen = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 8), packMat);
  canteen.position.set(-0.22, 0.89, -0.02);
  const hipPouch = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.12), vestMat);
  hipPouch.position.set(0.225, 0.89, 0.02);

  const backpack = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.26, 6, 10), packMat);
  backpack.scale.set(1.2, 1.0, 0.75);
  backpack.position.set(0, 1.18, -0.2);
  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.08), vestMat);
  packPocket.position.set(0, 1.12, -0.32);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.4, 10), accentMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.44, -0.22);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.34, 6), bootMat);
  antenna.position.set(-0.14, 1.48, -0.22);
  bodyGroup.add(torso, collar, vest, armorChest, chestPouch, belt, buckle, canteen, hipPouch, backpack, packPocket, bedroll, antenna);

  const headGroup = new THREE.Group();
  headGroup.name = 'HeadGroup';
  headGroup.position.set(0, 1.5, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.084, 0.14, 10), skinMat);
  neck.position.y = 0.05;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), skinMat);
  skull.scale.set(0.92, 1.08, 0.98);
  skull.position.y = 0.21;
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.14), skinMat);
  jaw.position.set(0, 0.125, 0.055);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.055, 5), skinMat);
  nose.rotation.x = Math.PI * 0.38;
  nose.position.set(0, 0.19, 0.168);
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 7), skinMat);
  earL.scale.set(0.45, 1, 0.8);
  earL.position.set(-0.155, 0.205, -0.01);
  const earR = earL.clone();
  earR.position.x = 0.155;
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.168, 12, 10), new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.9 }));
  hairBack.position.set(0, 0.23, -0.025);
  const capCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.172, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ map: tex.clothFabric, color: 0xb45309, roughness: 0.7 })
  );
  capCrown.position.set(0, 0.24, -0.005);
  const capBadge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.038, 0.018), accentMat);
  capBadge.position.set(0, 0.295, 0.158);
  const capVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.024, 12, 1, false, -Math.PI * 0.35, Math.PI * 0.7), vestMat);
  capVisor.position.set(0, 0.25, 0.08);
  const shades = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.052, 0.055),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.82 })
  );
  shades.position.set(0, 0.22, 0.145);
  headGroup.add(neck, skull, jaw, nose, earL, earR, hairBack, capCrown, capBadge, capVisor, shades);
  bodyGroup.add(headGroup);

  const buildArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.name = side < 0 ? 'LeftShoulder' : 'RightShoulder';
    shoulderPivot.position.set(side * 0.3, 1.4, 0);

    const shoulderPad = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), vestMat);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.2, 6, 10), shirtMat);
    upper.position.y = -0.14;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.04, 10), shirtMat);
    cuff.position.y = -0.22;
    shoulderPivot.add(shoulderPad, upper, cuff);

    const elbowPivot = new THREE.Group();
    elbowPivot.name = side < 0 ? 'LeftElbow' : 'RightElbow';
    elbowPivot.position.set(0, -0.27, 0);
    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), vestMat);
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.18, 6, 10), skinMat);
    forearm.position.y = -0.12;
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.054, 0.065, 10), side < 0 ? accentMat : vestMat);
    bracer.position.y = -0.2;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), bootMat);
    glove.scale.set(0.92, 1.12, 1.04);
    glove.position.y = -0.265;
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.032, 4, 6), skinMat);
    thumb.position.set(-side * 0.04, -0.255, 0.035);
    thumb.rotation.x = 0.55;
    elbowPivot.add(elbowJoint, forearm, bracer, glove, thumb);

    shoulderPivot.add(elbowPivot);
    return { shoulder: shoulderPivot, elbow: elbowPivot };
  };

  const leftArmBuilt = buildArm(-1);
  const rightArmBuilt = buildArm(1);
  const leftArm = leftArmBuilt.shoulder;
  const leftElbow = leftArmBuilt.elbow;
  const rightArm = rightArmBuilt.shoulder;
  const rightElbow = rightArmBuilt.elbow;

  // Center weaponSocket right inside the gloved right hand
  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0, -0.265, 0.012);
  rightElbow.add(weaponSocket);
  bodyGroup.add(leftArm, rightArm);

  const buildLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hipPivot = new THREE.Group();
    hipPivot.name = side < 0 ? 'LeftHip' : 'RightHip';
    hipPivot.position.set(side * 0.125, 0.85, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.084, 0.26, 6, 10), pantsMat);
    thigh.position.y = -0.2;
    const thighPocket = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.11), packMat);
    thighPocket.position.set(side * 0.072, -0.22, 0);
    hipPivot.add(thigh, thighPocket);

    const kneePivot = new THREE.Group();
    kneePivot.name = side < 0 ? 'LeftKnee' : 'RightKnee';
    kneePivot.position.set(0, -0.4, 0);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.078, 8, 8), vestMat);
    knee.position.set(0, 0, 0.035);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.25, 6, 10), pantsMat);
    shin.position.y = -0.16;
    const bootUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.16, 10), bootMat);
    bootUpper.position.y = -0.34;
    const bootToe = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.1, 6, 8), bootMat);
    bootToe.rotation.x = Math.PI / 2;
    bootToe.position.set(0, -0.39, 0.06);
    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.035, 0.25), vestMat);
    bootSole.position.set(0, -0.435, 0.045);
    kneePivot.add(knee, shin, bootUpper, bootToe, bootSole);

    hipPivot.add(kneePivot);
    return { hip: hipPivot, knee: kneePivot };
  };

  const leftLegBuilt = buildLeg(-1);
  const rightLegBuilt = buildLeg(1);
  const leftLeg = leftLegBuilt.hip;
  const leftKnee = leftLegBuilt.knee;
  const rightLeg = rightLegBuilt.hip;
  const rightKnee = rightLegBuilt.knee;
  bodyGroup.add(leftLeg, rightLeg);

  const weaponMeshes: Record<WeaponKind, THREE.Group> = {
    wooden_axe: createWeaponModel('wooden_axe', tex),
    stone_axe: createWeaponModel('stone_axe', tex),
    iron_axe: createWeaponModel('iron_axe', tex),
    stone_pickaxe: createWeaponModel('stone_pickaxe', tex),
    iron_pickaxe: createWeaponModel('iron_pickaxe', tex),
    hunting_knife: createWeaponModel('hunting_knife', tex),
    spear: createWeaponModel('spear', tex),
    stone_spear: createWeaponModel('stone_spear', tex),
    iron_spear: createWeaponModel('iron_spear', tex),
    bow: createWeaponModel('bow', tex),
    crossbow: createWeaponModel('crossbow', tex),
    pistol: createWeaponModel('pistol', tex),
    rifle: createWeaponModel('rifle', tex),
    shotgun: createWeaponModel('shotgun', tex),
    torch: createWeaponModel('torch', tex),
  };
  (Object.keys(weaponMeshes) as WeaponKind[]).forEach((k) => {
    weaponMeshes[k].visible = false;
    weaponSocket.add(weaponMeshes[k]);
  });

  // Align muzzleFlash inside a pivot matching the rotated gun orientation (+0.52*PI)
  const muzzlePivot = new THREE.Group();
  muzzlePivot.rotation.x = Math.PI * 0.52;
  weaponSocket.add(muzzlePivot);

  const muzzleFlash = new THREE.Group();
  muzzleFlash.position.set(0, 0.11, 0.72);
  muzzleFlash.visible = false;
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 });
  const flashCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), flashMat);
  const flashSpike1 = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.36, 5), flashMat);
  flashSpike1.rotation.x = Math.PI / 2;
  flashSpike1.position.z = 0.14;
  const flashSpike2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 4), new THREE.MeshBasicMaterial({ color: 0xfb923c }));
  flashSpike2.rotation.z = Math.PI / 2;
  muzzleFlash.add(flashCore, flashSpike1, flashSpike2);
  const muzzleLight = new THREE.PointLight(0xffb74d, 0, 12, 2);
  muzzleFlash.add(muzzleLight);
  muzzlePivot.add(muzzleFlash);

  const torchLight = new THREE.PointLight(0xffcf87, 0, 16, 1.6);
  torchLight.position.set(0.2, 1.5, 0.5);
  bodyGroup.add(torchLight);

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== contactShadow) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  const mixer = new THREE.AnimationMixer(bodyGroup);
  const clips = createPlayerAnimationClips();
  const actions: Record<PlayerAnimClipName, THREE.AnimationAction> = {
    idle: mixer.clipAction(clips.idle),
    walk: mixer.clipAction(clips.walk),
    run: mixer.clipAction(clips.run),
    sprint: mixer.clipAction(clips.sprint),
    crouch: mixer.clipAction(clips.crouch),
    jump: mixer.clipAction(clips.jump),
    swim: mixer.clipAction(clips.swim),
  };

  (Object.keys(actions) as PlayerAnimClipName[]).forEach((name) => {
    const a = actions[name];
    a.enabled = true;
    a.setEffectiveTimeScale(1);
    a.setEffectiveWeight(name === 'idle' ? 1 : 0);
    a.play();
  });

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    leftElbow,
    rightArm,
    rightElbow,
    leftLeg,
    leftKnee,
    rightLeg,
    rightKnee,
    weaponSocket,
    weaponMeshes,
    muzzleFlash,
    muzzleLight,
    torchLight,
    mixer,
    actions,
    weights: {
      idle: 1,
      walk: 0,
      run: 0,
      sprint: 0,
      crouch: 0,
      jump: 0,
      swim: 0,
    },
    aimBlend: 0,
    materials: {
      skinMat,
      shirtMat,
      vestMat,
      accentMat,
    },
  };
}

export function applyCharacterProfile(rig: PlayerRig, profile: CharacterProfile): void {
  rig.materials.shirtMat.color.set(profile.outfitColor);
  rig.materials.vestMat.color.set(profile.vestColor);
  rig.materials.skinMat.color.set(profile.skinColor);
  rig.materials.accentMat.color.set(profile.accentColor);
}

export function updatePlayerAnimation(rig: PlayerRig, input: PlayerAnimationInput): void {
  const { dt, horizSpeed, isGrounded, isCrouching, isSwimming, isSprinting, isClimbing } = input;

  // Target locomotion weights summed cleanly to 1.0
  const target: Record<PlayerAnimClipName, number> = {
    idle: 0,
    walk: 0,
    run: 0,
    sprint: 0,
    crouch: 0,
    jump: 0,
    swim: 0,
  };

  if (isSwimming) {
    target.swim = 1;
  } else if (!isGrounded && !isClimbing) {
    target.jump = 1;
  } else if (isCrouching) {
    if (horizSpeed > 0.35) {
      target.crouch = 0.65;
      target.walk = 0.35;
    } else {
      target.crouch = 1;
    }
  } else if (horizSpeed < 0.25) {
    target.idle = 1;
  } else if (horizSpeed < 4.2) {
    const t = THREE.MathUtils.clamp((horizSpeed - 0.25) / 3.2, 0, 1);
    target.idle = 1 - t;
    target.walk = t;
  } else if (horizSpeed < 6.8 && !isSprinting) {
    const t = THREE.MathUtils.clamp((horizSpeed - 4.2) / 1.6, 0, 1);
    target.walk = 1 - t;
    target.run = t;
  } else {
    const t = THREE.MathUtils.clamp((horizSpeed - 6.2) / 2.8, 0, 1);
    target.run = 1 - t;
    target.sprint = t;
  }

  // Smooth exponential weight blending
  const dampFactor = 1 - Math.exp(-12 * dt);
  (Object.keys(rig.weights) as PlayerAnimClipName[]).forEach((name) => {
    rig.weights[name] += (target[name] - rig.weights[name]) * dampFactor;
    rig.actions[name].setEffectiveWeight(rig.weights[name]);
  });

  // Ground-locked cadence: scale clip speed strictly to horizontal velocity to prevent foot sliding
  rig.actions.walk.setEffectiveTimeScale(Math.max(0.55, horizSpeed / 3.4));
  rig.actions.run.setEffectiveTimeScale(Math.max(0.75, horizSpeed / 5.6));
  rig.actions.sprint.setEffectiveTimeScale(Math.max(0.85, horizSpeed / 9.4));
  rig.actions.swim.setEffectiveTimeScale(horizSpeed > 0.4 ? Math.max(0.8, horizSpeed / 3.2) : 0.45);
  rig.actions.idle.setEffectiveTimeScale(1);
  rig.actions.crouch.setEffectiveTimeScale(horizSpeed > 0.35 ? 1.5 : 1.0);
  rig.actions.jump.setEffectiveTimeScale(1);

  rig.mixer.update(dt);

  // Reset helper rotations modulated additively by combat states
  rig.leftArm.rotation.y = 0;
  rig.rightArm.rotation.y = 0;
  rig.rightArm.rotation.z = 0;

  // Player Death Collapse Animation
  if (input.isDead) {
    rig.bodyGroup.position.y = -0.68;
    rig.bodyGroup.rotation.set(Math.PI * 0.45, 0.25, 0);
    rig.leftArm.rotation.set(-0.35, 0, 0.42);
    rig.rightArm.rotation.set(-0.4, 0, -0.42);
    rig.leftKnee.rotation.x = 0.25;
    rig.rightKnee.rotation.x = 0.15;
    return;
  }

  // Additive landing compression cushion (body drop + knee bend)
  if (input.landTimer > 0) {
    const p = input.landTimer / 0.24;
    const squash = Math.sin(p * Math.PI);
    rig.bodyGroup.position.y -= squash * 0.14;
    rig.leftLeg.rotation.x -= squash * 0.24;
    rig.rightLeg.rotation.x -= squash * 0.24;
    rig.leftKnee.rotation.x += squash * 0.48;
    rig.rightKnee.rotation.x += squash * 0.48;
  }

  // Additive Hit Reaction Flinch
  if (input.hitReactTimer > 0) {
    const flinch = Math.sin((input.hitReactTimer / 0.28) * Math.PI);
    rig.bodyGroup.rotation.x -= flinch * 0.28;
    rig.headGroup.rotation.x -= flinch * 0.22;
    rig.headGroup.rotation.z = flinch * 0.18;
  } else {
    rig.headGroup.rotation.z = 0;
  }

  // Additive Climbing cadence on ladder
  if (isClimbing) {
    const cl = performance.now() * 0.012;
    rig.bodyGroup.rotation.x = 0.1;
    rig.leftArm.rotation.x = -1.7 + Math.sin(cl) * 0.65;
    rig.rightArm.rotation.x = -1.7 - Math.sin(cl) * 0.65;
    rig.leftElbow.rotation.x = -0.65;
    rig.rightElbow.rotation.x = -0.65;
    rig.leftLeg.rotation.x = -0.55 - Math.sin(cl) * 0.45;
    rig.rightLeg.rotation.x = -0.55 + Math.sin(cl) * 0.45;
    rig.leftKnee.rotation.x = 0.85;
    rig.rightKnee.rotation.x = 0.85;
    return;
  }

  // Weapon Equip / Switch Draw Animation
  if (input.equipTimer > 0) {
    const eqP = Math.max(0, Math.min(1, input.equipTimer / 0.28));
    const drawDip = Math.sin(eqP * Math.PI);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, 0.35, drawDip);
    rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.9, drawDip);
    rig.bodyGroup.rotation.y -= drawDip * 0.18;
  }

  // Additive Upper-Body Tool/Weapon Stances (Ranged Aim, Bow Draw, Reloading, Torch, Melee)
  const w = input.equippedWeapon;
  const isBow = w === 'bow';
  const isCrossbow = w === 'crossbow';
  const isFirearm = w === 'pistol' || w === 'rifle' || w === 'shotgun';
  const isRangedWeapon = isBow || isCrossbow || isFirearm;
  const isTorch = w === 'torch';
  const targetAim = isRangedWeapon
    ? input.isAiming
      ? 1.08
      : isSprinting
        ? 0.28
        : 0.88
    : isTorch
      ? 0.68
      : 0;
  rig.aimBlend += (Math.min(1, targetAim) - rig.aimBlend) * (1 - Math.exp(-14 * dt));

  if (input.isReloading && !isSwimming) {
    // Magazine / arrow / bolt reload cycle
    const cyc = Math.sin(input.reloadProgress * Math.PI * 2);
    rig.rightArm.rotation.x = -0.82;
    rig.rightArm.rotation.y = 0.42;
    rig.rightElbow.rotation.x = -0.85;
    rig.leftArm.rotation.x = -0.95 + cyc * 0.28;
    rig.leftArm.rotation.y = 0.55 - cyc * 0.15;
    rig.leftElbow.rotation.x = -1.05 + cyc * 0.25;
  } else if (rig.aimBlend > 0.02 && !isSwimming) {
    const a = rig.aimBlend;
    if (isBow) {
      // Archer stance: extended bow arm, drawn bowstring hand when aiming
      const drawPull = input.isAiming ? 1.0 : 0.45;
      rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -1.48, a);
      rig.rightArm.rotation.y = THREE.MathUtils.lerp(rig.rightArm.rotation.y, 0.18, a);
      rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.18, a);
      rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -1.25, a);
      rig.leftArm.rotation.y = THREE.MathUtils.lerp(rig.leftArm.rotation.y, 0.48 + drawPull * 0.18, a);
      rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.85 - drawPull * 0.65, a);
    } else if (isCrossbow || isFirearm) {
      const tighten = input.isAiming ? 0.12 : 0;
      rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -1.32 - tighten, a);
      rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.34, a);
      rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -1.12 - tighten, a);
      rig.leftArm.rotation.y = THREE.MathUtils.lerp(rig.leftArm.rotation.y, 0.38, a);
      rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.78, a);
    } else if (isTorch) {
      rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -0.78, a);
      rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.4, a);
    }
  }

  // Action / Combat Swings
  if (input.attackTimer > 0 && input.attackDuration > 0 && !input.isReloading) {
    const p = 1 - Math.max(0, Math.min(1, input.attackTimer / input.attackDuration));
    if (input.attackKind === 'chop') {
      const wind = p < 0.32 ? p / 0.32 : 1 - (p - 0.32) / 0.68;
      const strike = p >= 0.32 ? Math.sin(((p - 0.32) / 0.68) * Math.PI) : 0;
      rig.bodyGroup.rotation.y += (0.5 - p) * 0.42;
      rig.rightArm.rotation.x = -0.35 - wind * 1.45 + strike * 0.52;
      rig.rightArm.rotation.z = -0.22 * strike;
      rig.rightElbow.rotation.x = -0.32 - strike * 0.38;
    } else if (input.attackKind === 'mine') {
      const raise = p < 0.4 ? p / 0.4 : 1 - (p - 0.4) / 0.6;
      const strike = p >= 0.4 ? Math.sin(((p - 0.4) / 0.6) * Math.PI) : 0;
      rig.rightArm.rotation.x = -0.45 - raise * 1.85 + strike * 0.58;
      rig.leftArm.rotation.x = -0.4 - raise * 1.45 + strike * 0.4;
      rig.rightElbow.rotation.x = -0.25 - strike * 0.52;
      rig.bodyGroup.rotation.x += strike * 0.24 - raise * 0.14;
    } else if (input.attackKind === 'thrust') {
      // Spear coiled pullback then horizontal forward jab
      const cock = p < 0.3 ? p / 0.3 : 1 - (p - 0.3) / 0.7;
      const lunge = p >= 0.3 ? Math.sin(((p - 0.3) / 0.7) * Math.PI) : 0;
      rig.bodyGroup.rotation.y += (0.4 - p) * 0.48;
      rig.bodyGroup.rotation.x += lunge * 0.16;
      rig.rightArm.rotation.x = THREE.MathUtils.lerp(-0.18, 0.08, lunge) - cock * 0.24;
      rig.rightElbow.rotation.x = -0.95 * cock - 0.05 * lunge;
      rig.leftArm.rotation.x = -0.75 * lunge;
    } else if (input.attackKind === 'slash') {
      // Fast knife horizontal slash
      const slash = Math.sin(p * Math.PI);
      rig.bodyGroup.rotation.y += (0.5 - p) * 0.52;
      rig.rightArm.rotation.x = -1.25;
      rig.rightArm.rotation.y = (0.5 - p) * 1.4;
      rig.rightElbow.rotation.x = -0.55 * slash;
    } else if (input.attackKind === 'bow_shoot') {
      // Release string kick & follow-through
      const rel = Math.sin(p * Math.PI);
      rig.leftElbow.rotation.x = THREE.MathUtils.lerp(-1.45, -0.35, Math.min(1, p * 2));
      rig.rightArm.rotation.x = -1.48 + rel * 0.14;
    } else if (input.attackKind === 'crossbow_shoot' || input.attackKind === 'ranged') {
      const recoil = Math.sin(p * Math.PI);
      rig.rightArm.rotation.x = -1.35 - recoil * 0.26;
      rig.rightElbow.rotation.x = -0.25 - recoil * 0.18;
      rig.bodyGroup.rotation.x -= recoil * 0.08;
    } else {
      const slash = Math.sin(p * Math.PI);
      rig.bodyGroup.rotation.y += (0.45 - p) * 0.34;
      rig.rightArm.rotation.x = -1.55 * slash;
      rig.rightElbow.rotation.x = -0.45 * slash;
    }
  }
}

export function createCreatureModel(kind: AnimalKind): CreatureRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  const limbs: THREE.Object3D[] = [];
  const arms: THREE.Object3D[] = [];
  const bodyMaterials: THREE.MeshStandardMaterial[] = [];

  const makeMat = (color: number, roughness = 0.8, emissive = 0x000000, metalness = 0.04) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, emissive, metalness });
    bodyMaterials.push(m);
    return m;
  };
  const makeStaticMat = (color: number, roughness = 0.25, emissive = 0x000000, emissiveIntensity = 1.0) =>
    new THREE.MeshStandardMaterial({ color, roughness, emissive, emissiveIntensity });

  if (kind === 'deer') {
    const fur = makeMat(0xb4733d, 0.78);
    const dorsalFur = makeMat(0x7c4922, 0.82);
    const belly = makeMat(0xeadac0, 0.88);
    const earInnerMat = makeMat(0xdca892, 0.85);
    const hoofMat = makeMat(0x1f2937, 0.45, 0, 0.15);
    const antlerMat = makeMat(0xefe6d4, 0.56);
    const eyeMat = makeStaticMat(0x111827, 0.18);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.8, 7, 12), fur);
    torso.rotation.x = Math.PI / 2;
    torso.position.y = 0.96;
    const dorsalStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.68, 5, 8), dorsalFur);
    dorsalStripe.rotation.x = Math.PI / 2;
    dorsalStripe.position.set(0, 1.15, -0.02);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), belly);
    chest.scale.set(0.86, 1.02, 1.1);
    chest.position.set(0, 0.88, 0.36);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.145, 0.46, 10), fur);
    neck.position.set(0, 1.28, 0.52);
    neck.rotation.x = 0.38;
    const throatBib = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.26, 5, 8), belly);
    throatBib.position.set(0, 1.22, 0.57);
    throatBib.rotation.x = 0.38;
    const tailFlag = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 7), belly);
    tailFlag.position.set(0, 1.06, -0.56);
    tailFlag.rotation.x = -0.65;
    body.add(torso, dorsalStripe, chest, neck, throatBib, tailFlag);

    head.position.set(0, 1.56, 0.68);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), fur);
    skull.scale.set(0.88, 0.92, 1.15);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.088, 0.19, 9), fur);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, -0.025, 0.14);
    const chin = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.035, 0.14), belly);
    chin.position.set(0, -0.068, 0.13);
    const nosePad = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), hoofMat);
    nosePad.scale.set(1.15, 0.8, 0.8);
    nosePad.position.set(0, -0.015, 0.235);
    head.add(skull, muzzle, chin, nosePad);

    for (const side of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(side * 0.11, 0.11, -0.05);
      ear.rotation.z = -side * 0.62;
      ear.rotation.x = -0.15;
      const earOuter = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.18, 7), fur);
      const earInner = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.13, 6), earInnerMat);
      earInner.position.set(0, -0.005, 0.024);
      ear.add(earOuter, earInner);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), eyeMat);
      eye.position.set(side * 0.098, 0.028, 0.082);

      // Multi-tine branched antlers
      const antler = new THREE.Group();
      antler.position.set(side * 0.06, 0.11, -0.02);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.34, 7), antlerMat);
      beam.position.set(side * 0.05, 0.15, -0.02);
      beam.rotation.z = -side * 0.32;
      beam.rotation.x = -0.18;
      const browTine = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.14, 6), antlerMat);
      browTine.position.set(side * 0.04, 0.12, 0.07);
      browTine.rotation.x = 0.72;
      const forkTine = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.18, 6), antlerMat);
      forkTine.position.set(side * 0.11, 0.29, -0.08);
      forkTine.rotation.z = -side * 0.5;
      forkTine.rotation.x = -0.35;
      const tipTine = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.15, 6), antlerMat);
      tipTine.position.set(side * 0.06, 0.33, 0.04);
      tipTine.rotation.x = 0.35;
      antler.add(beam, browTine, forkTine, tipTine);
      head.add(ear, eye, antler);
    }
    body.add(head);

    for (const [lx, lz] of [[-0.18, 0.44], [0.18, 0.44], [-0.18, -0.44], [0.18, -0.44]]) {
      const piv = new THREE.Group();
      piv.position.set(lx, 0.74, lz);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.28, 6, 8), fur);
      upper.position.y = -0.16;
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.32, 8), fur);
      lower.position.y = -0.46;
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.065, 8), hoofMat);
      hoof.position.set(0, -0.64, 0.01);
      piv.add(upper, lower, hoof);
      body.add(piv);
      limbs.push(piv);
    }
  } else if (kind === 'boar') {
    const hide = makeMat(0x4e3626, 0.86);
    const crestMat = makeMat(0x231710, 0.94);
    const snoutMat = makeMat(0xa16258, 0.7);
    const tusk = makeMat(0xf8fafc, 0.32);
    const hoofMat = makeMat(0x18181b, 0.5, 0, 0.15);
    const eyeMat = makeStaticMat(0x1f140d, 0.22);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.56, 7, 12), hide);
    torso.rotation.x = Math.PI / 2;
    torso.position.y = 0.56;
    const shoulderHump = new THREE.Mesh(new THREE.SphereGeometry(0.31, 10, 8), hide);
    shoulderHump.scale.set(0.95, 1.06, 0.92);
    shoulderHump.position.set(0, 0.65, 0.2);
    body.add(torso, shoulderHump);

    // Dorsal bristled ridge
    for (let i = 0; i < 4; i++) {
      const bristle = new THREE.Mesh(new THREE.ConeGeometry(0.055 - i * 0.008, 0.14 - i * 0.015, 5), crestMat);
      bristle.position.set(0, 0.91 - i * 0.02, 0.26 - i * 0.17);
      bristle.rotation.x = -0.35;
      body.add(bristle);
    }

    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 6, 10, Math.PI * 1.4), hide);
    tail.position.set(0, 0.64, -0.58);
    tail.rotation.y = Math.PI / 2;
    body.add(tail);

    head.position.set(0, 0.6, 0.52);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 11, 10), hide);
    skull.scale.set(0.95, 0.92, 1.08);
    const snoutBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.14, 0.18, 10), hide);
    snoutBridge.rotation.x = Math.PI / 2;
    snoutBridge.position.set(0, -0.02, 0.16);
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.096, 0.045, 12), snoutMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, -0.03, 0.255);
    head.add(skull, snoutBridge, nose);

    for (const side of [-1, 1]) {
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), hoofMat);
      nostril.position.set(side * 0.032, -0.025, 0.275);
      const tuskLower = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.17, 7), tusk);
      tuskLower.position.set(side * 0.115, -0.04, 0.21);
      tuskLower.rotation.x = 0.62;
      tuskLower.rotation.z = -side * 0.42;
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.03, 0.06), crestMat);
      brow.position.set(side * 0.125, 0.08, 0.14);
      brow.rotation.z = -side * 0.25;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 7, 6), eyeMat);
      eye.position.set(side * 0.135, 0.045, 0.145);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 6), crestMat);
      ear.position.set(side * 0.15, 0.18, -0.03);
      ear.rotation.z = -side * 0.48;
      head.add(nostril, tuskLower, brow, eye, ear);
    }
    body.add(head);

    for (const [lx, lz] of [[-0.21, 0.33], [0.21, 0.33], [-0.21, -0.33], [0.21, -0.33]]) {
      const piv = new THREE.Group();
      piv.position.set(lx, 0.36, lz);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.21, 6, 8), hide);
      leg.position.y = -0.14;
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.07, 8), hoofMat);
      hoof.position.y = -0.29;
      piv.add(leg, hoof);
      body.add(piv);
      limbs.push(piv);
    }
  } else if (kind === 'wolf') {
    const fur = makeMat(0x5b6a7d, 0.8);
    const saddleFur = makeMat(0x2c3645, 0.85);
    const chestMat = makeMat(0xdbeafe, 0.88);
    const noseMat = makeMat(0x0f172a, 0.35, 0, 0.15);
    const fangMat = makeMat(0xf8fafc, 0.3);
    const eyeMat = makeStaticMat(0xfbbf24, 0.18, 0xea580c, 1.35);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.225, 0.68, 7, 12), fur);
    torso.rotation.x = Math.PI / 2;
    torso.position.y = 0.74;
    const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.56, 6, 10), saddleFur);
    saddle.rotation.x = Math.PI / 2;
    saddle.position.set(0, 0.84, -0.02);
    const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 9), chestMat);
    ruff.scale.set(0.92, 1.05, 0.96);
    ruff.position.set(0, 0.78, 0.34);
    const tail = new THREE.Group();
    tail.position.set(0, 0.78, -0.52);
    tail.rotation.x = -0.88;
    const tailBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.32, 6, 8), fur);
    tailBase.position.y = -0.18;
    const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.14, 7), saddleFur);
    tailTip.rotation.x = Math.PI;
    tailTip.position.y = -0.38;
    tail.add(tailBase, tailTip);
    body.add(torso, saddle, ruff, tail);

    head.position.set(0, 0.94, 0.62);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.175, 11, 10), fur);
    skull.scale.set(0.96, 0.92, 1.05);
    const muzzle = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.15, 6, 8), chestMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, -0.035, 0.18);
    const muzzleTop = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.045, 0.17), saddleFur);
    muzzleTop.position.set(0, 0.005, 0.17);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), noseMat);
    nose.position.set(0, -0.02, 0.275);
    head.add(skull, muzzle, muzzleTop, nose);

    for (const side of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(side * 0.1, 0.18, -0.02);
      ear.rotation.z = -side * 0.15;
      const earOut = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.17, 7), saddleFur);
      const earIn = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.12, 6), chestMat);
      earIn.position.set(0, -0.01, 0.022);
      ear.add(earOut, earIn);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.022, 0.05), saddleFur);
      brow.position.set(side * 0.082, 0.078, 0.135);
      brow.rotation.z = side * 0.28;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 7, 7), eyeMat);
      eye.position.set(side * 0.082, 0.048, 0.145);
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.042, 5), fangMat);
      fang.rotation.x = Math.PI;
      fang.position.set(side * 0.04, -0.08, 0.21);
      head.add(ear, brow, eye, fang);
    }
    body.add(head);

    for (const [lx, lz] of [[-0.16, 0.36], [0.16, 0.36], [-0.16, -0.36], [0.16, -0.36]]) {
      const piv = new THREE.Group();
      piv.position.set(lx, 0.54, lz);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.38, 6, 8), fur);
      leg.position.y = -0.23;
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), saddleFur);
      paw.scale.set(1.0, 0.58, 1.25);
      paw.position.set(0, -0.45, 0.025);
      piv.add(leg, paw);
      body.add(piv);
      limbs.push(piv);
    }
  } else if (kind === 'bear') {
    const fur = makeMat(0x422a1a, 0.88);
    const darkFur = makeMat(0x27180e, 0.92);
    const muzzleMat = makeMat(0x9a7052, 0.8);
    const clawMat = makeMat(0xe2e8f0, 0.35);
    const noseMat = makeMat(0x111827, 0.3, 0, 0.15);
    const eyeMat = makeStaticMat(0xf59e0b, 0.2, 0xb45309, 0.75);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.86, 8, 14), fur);
    torso.rotation.x = Math.PI / 2;
    torso.position.y = 0.98;
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), darkFur);
    hump.scale.set(0.96, 0.95, 1.05);
    hump.position.set(0, 1.24, 0.3);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 9), muzzleMat);
    chest.scale.set(0.9, 0.95, 0.7);
    chest.position.set(0, 0.88, 0.54);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 7), fur);
    tail.position.set(0, 1.02, -0.78);
    body.add(torso, hump, chest, tail);

    head.position.set(0, 1.18, 0.88);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), fur);
    skull.scale.set(1.05, 0.95, 1.0);
    const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.16, 6, 10), muzzleMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.055, 0.25);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 7), noseMat);
    nose.scale.set(1.25, 0.88, 0.85);
    nose.position.set(0, -0.02, 0.365);
    head.add(skull, snout, nose);

    for (const side of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(side * 0.22, 0.24, -0.04);
      const earOut = new THREE.Mesh(new THREE.SphereGeometry(0.098, 9, 8), darkFur);
      const earIn = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 7), muzzleMat);
      earIn.position.set(0, -0.01, 0.045);
      ear.add(earOut, earIn);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.036, 0.06), darkFur);
      brow.position.set(side * 0.135, 0.105, 0.21);
      brow.rotation.z = side * 0.18;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 7), eyeMat);
      eye.position.set(side * 0.135, 0.065, 0.225);
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.058, 6), clawMat);
      fang.rotation.x = Math.PI;
      fang.position.set(side * 0.06, -0.115, 0.295);
      head.add(ear, brow, eye, fang);
    }
    body.add(head);

    for (const [lx, lz] of [[-0.32, 0.52], [0.32, 0.52], [-0.32, -0.52], [0.32, -0.52]]) {
      const piv = new THREE.Group();
      piv.position.set(lx, 0.62, lz);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.4, 7, 10), fur);
      leg.position.y = -0.28;
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.13, 9, 7), darkFur);
      paw.scale.set(1.05, 0.56, 1.25);
      paw.position.set(0, -0.53, 0.045);
      piv.add(leg, paw);
      for (const cx of [-0.05, 0, 0.05]) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.07, 5), clawMat);
        claw.rotation.x = Math.PI / 2;
        claw.position.set(cx, -0.55, 0.175);
        piv.add(claw);
      }
      body.add(piv);
      limbs.push(piv);
    }
  } else {
    // Detailed Infected Zombie Character
    const skin = makeMat(0x62865f, 0.78);
    const wound = makeMat(0x7f1d1d, 0.55);
    const cloth = makeMat(0x334155, 0.88);
    const rag = makeMat(0x1f2937, 0.9);
    const pants = makeMat(0x1e293b, 0.92);
    const boneMat = makeMat(0xe2e8f0, 0.45);
    const eyeGlow = makeStaticMat(0xf87171, 0.15, 0xdc2626, 1.7);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.4, 7, 12), cloth);
    torso.scale.set(1.16, 1, 0.76);
    torso.position.y = 1.15;
    torso.rotation.set(0.18, 0, 0.05);
    const jacketTrim = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.34), rag);
    jacketTrim.position.set(0, 0.93, 0.02);
    const woundPatch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.03), wound);
    woundPatch.position.set(0.06, 1.2, 0.17);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.065, 12), rag);
    belt.scale.set(1.12, 1, 0.78);
    belt.position.set(0, 0.89, 0);
    body.add(torso, jacketTrim, woundPatch, belt);

    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.018, 0.035), boneMat);
      rib.position.set(0.06, 1.24 - r * 0.04, 0.175);
      body.add(rib);
    }

    head.position.set(0, 1.54, 0.1);
    head.rotation.z = 0.08;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.162, 12, 10), skin);
    skull.scale.set(0.9, 1.08, 0.96);
    skull.position.y = 0.155;
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.042, 0.07), skin);
    brow.position.set(0, 0.215, 0.13);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.095, 0.12), skin);
    jaw.position.set(0, 0.045, 0.075);
    const mouthVoid = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.052, 0.04), wound);
    mouthVoid.position.set(0, 0.072, 0.135);
    head.add(skull, brow, jaw, mouthVoid);

    for (const tx of [-0.034, -0.012, 0.012, 0.034]) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.025, 4), boneMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(tx, 0.088, 0.154);
      head.add(tooth);
    }
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 7, 7), eyeGlow);
      eye.position.set(side * 0.065, 0.17, 0.145);
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.065, 0.04), skin);
      ear.position.set(side * 0.15, 0.15, 0);
      head.add(eye, ear);
    }
    body.add(head);

    for (const ax of [-0.31, 0.31]) {
      const armPiv = new THREE.Group();
      armPiv.position.set(ax, 1.38, 0.06);
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.18, 5, 8), cloth);
      sleeve.position.y = -0.11;
      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.24, 5, 8), skin);
      forearm.position.y = -0.31;
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.06, 0.08, 8), rag);
      wrap.position.y = -0.27;
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.1, 0.075), skin);
      hand.position.y = -0.47;
      armPiv.add(sleeve, forearm, wrap, hand);
      armPiv.rotation.x = -1.28;
      body.add(armPiv);
      arms.push(armPiv);
    }

    for (const lx of [-0.13, 0.13]) {
      const legPiv = new THREE.Group();
      legPiv.position.set(lx, 0.84, 0);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.46, 6, 8), pants);
      leg.position.y = -0.32;
      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.14, 6, 8), rag);
      boot.position.set(0, -0.64, 0.03);
      legPiv.add(leg, boot);
      body.add(legPiv);
      limbs.push(legPiv);
    }
  }

  root.add(body);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return { root, body, head, limbs, arms, bodyMaterials };
}

export function createBuildingMesh(
  kind: BuildingKind,
  tier: BuildingTier,
  tex: ProceduralTextureSet
): {
  group: THREE.Group;
  doorPivot?: THREE.Group;
  fireLight?: THREE.PointLight;
  lanternLight?: THREE.PointLight;
  flames?: THREE.Mesh[];
} {
  const group = new THREE.Group();

  // 4-Tier Structural Materials:
  // Lv1: Basic Wood | Lv2: Reinforced Wood + Steel | Lv3: Cut Stone Masonry | Lv4: Reinforced Cut Stone + Armor Steel
  const mainMat =
    tier === 4
      ? new THREE.MeshStandardMaterial({ map: tex.stoneBrick, color: 0x64748b, roughness: 0.5, metalness: 0.36, bumpMap: tex.surfaceBump, bumpScale: 0.09 })
      : tier === 3
        ? new THREE.MeshStandardMaterial({ map: tex.stoneBrick, color: 0x94a3b8, roughness: 0.72, metalness: 0.12, bumpMap: tex.surfaceBump, bumpScale: 0.08 })
        : tier === 2
          ? new THREE.MeshStandardMaterial({ map: tex.woodPlank, color: 0x7c4d25, roughness: 0.74, metalness: 0.14 })
          : new THREE.MeshStandardMaterial({ map: tex.woodPlank, color: 0x9b6434, roughness: 0.84 });

  const frameMat =
    tier >= 2
      ? new THREE.MeshStandardMaterial({ map: tex.metal, color: tier === 4 ? 0x334155 : 0x526072, roughness: 0.34, metalness: 0.82 })
      : new THREE.MeshStandardMaterial({ map: tex.bark, color: 0x4b3019, roughness: 0.9 });

  const darkWood = new THREE.MeshStandardMaterial({ map: tex.bark, color: 0x4b3019, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ map: tex.foliage, color: 0x3b7a38, roughness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ map: tex.metal, color: 0x64748b, roughness: 0.34, metalness: 0.82 });
  const clothMat = new THREE.MeshStandardMaterial({ map: tex.clothFabric, color: 0xbe123c, roughness: 0.82 });

  let doorPivot: THREE.Group | undefined;
  let fireLight: THREE.PointLight | undefined;
  let lanternLight: THREE.PointLight | undefined;
  const flames: THREE.Mesh[] = [];

  if (kind === 'wooden_foundation') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.35, 4.0), mainMat);
    deck.position.y = 0.45;
    group.add(deck);
    for (const [px, pz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.95, 8), frameMat);
      post.position.set(px, 0.12, pz);
      group.add(post);
    }
    if (tier >= 2) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(4.08, 0.12, 4.08), frameMat);
      trim.position.y = 0.58;
      group.add(trim);
    }
  } else if (kind === 'wooden_floor') {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.22, 4.0), mainMat);
    slab.position.y = 0.11;
    group.add(slab);
    if (tier >= 2) {
      const border = new THREE.Mesh(new THREE.BoxGeometry(4.06, 0.12, 0.16), frameMat);
      border.position.set(0, 0.16, 1.94);
      const borderB = border.clone();
      borderB.position.z = -1.94;
      group.add(border, borderB);
    }
  } else if (kind === 'wooden_wall') {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.8, 0.28), mainMat);
    wall.position.y = 1.4;
    const beamTop = new THREE.Mesh(new THREE.BoxGeometry(4.06, 0.18, 0.36), frameMat);
    beamTop.position.y = 2.75;
    const beamBot = beamTop.clone();
    beamBot.position.y = 0.1;
    group.add(wall, beamTop, beamBot);
    if (tier === 4) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(4.08, 0.16, 0.38), frameMat);
      rib.position.y = 1.4;
      group.add(rib);
    }
  } else if (kind === 'window_wall') {
    const leftSide = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.8, 0.28), mainMat);
    leftSide.position.set(-1.425, 1.4, 0);
    const rightSide = leftSide.clone();
    rightSide.position.x = 1.425;
    const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.05, 0.28), mainMat);
    lowerWall.position.set(0, 0.525, 0);
    const upperWall = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.65, 0.28), mainMat);
    upperWall.position.set(0, 2.475, 0);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.12, 0.38), frameMat);
    sill.position.set(0, 1.06, 0);
    const bar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), ironMat);
    bar1.position.set(-0.42, 1.62, 0);
    const bar2 = bar1.clone();
    bar2.position.x = 0.42;
    group.add(leftSide, rightSide, lowerWall, upperWall, sill, bar1, bar2);
  } else if (kind === 'wooden_door') {
    const leftSide = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.8, 0.28), mainMat);
    leftSide.position.set(-1.375, 1.4, 0);
    const rightSide = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.8, 0.28), mainMat);
    rightSide.position.set(1.375, 1.4, 0);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 0.3), mainMat);
    lintel.position.set(0, 2.475, 0);

    doorPivot = new THREE.Group();
    doorPivot.position.set(-0.72, 0, 0);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.44, 2.12, 0.15), tier >= 3 ? frameMat : darkWood);
    doorLeaf.position.set(0.72, 1.06, 0);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), ironMat);
    knob.position.set(1.26, 1.05, 0.09);
    doorPivot.add(doorLeaf, knob);
    group.add(leftSide, rightSide, lintel, doorPivot);
  } else if (kind === 'wooden_roof') {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.24, 4.25), mainMat);
    slab.position.y = 2.95;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 0.4), frameMat);
    ridge.position.y = 3.1;
    group.add(slab, ridge);
  } else if (kind === 'stairs') {
    const stepCount = 9;
    for (let s = 0; s < stepCount; s++) {
      const t = (s + 0.5) / stepCount;
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 0.48), mainMat);
      step.position.set(0, t * 2.85, -1.7 + t * 3.4);
      group.add(step);
    }
    for (const sx of [-1.08, 1.08]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 4.65), frameMat);
      rail.position.set(sx, 1.55, 0);
      rail.rotation.x = -0.68;
      group.add(rail);
    }
  } else if (kind === 'pillars') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.58), frameMat);
    base.position.y = 0.11;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 2.8, 10), mainMat);
    col.position.y = 1.5;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.62), frameMat);
    cap.position.y = 2.9;
    group.add(base, col, cap);
  } else if (kind === 'wooden_fence') {
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.35, 0.22), frameMat);
    postL.position.set(-1.35, 0.675, 0);
    const postM = postL.clone();
    postM.position.x = 0;
    const postR = postL.clone();
    postR.position.x = 1.35;
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.16, 0.14), mainMat);
    railTop.position.set(0, 1.12, 0);
    const railBot = railTop.clone();
    railBot.position.y = 0.58;
    group.add(postL, postM, postR, railTop, railBot);
  } else if (kind === 'watchtower') {
    for (const [lx, lz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.4, 0.24), frameMat);
      leg.position.set(lx, 3.2, lz);
      group.add(leg);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.26, 3.4), mainMat);
    deck.position.y = 4.28;
    const railN = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 0.12), frameMat);
    railN.position.set(0, 4.82, -1.64);
    const railS = railN.clone();
    railS.position.z = 1.64;
    const railW = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 3.4), frameMat);
    railW.position.set(-1.64, 4.82, 0);
    const railE = railW.clone();
    railE.position.x = 1.64;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 3.8), mainMat);
    roof.position.y = 6.45;
    // Ladder rungs on front (+Z side)
    for (let r = 0; r < 9; r++) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.65, 6), ironMat);
      rung.rotation.z = Math.PI / 2;
      rung.position.set(0, 0.42 + r * 0.46, 1.65);
      group.add(rung);
    }
    group.add(deck, railN, railS, railW, railE, roof);
  } else if (kind === 'campfire') {
    const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stone, color: 0x78716c, roughness: 0.9 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), stoneMat);
      rock.position.set(Math.cos(a) * 0.55, 0.12, Math.sin(a) * 0.55);
      group.add(rock);
    }
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.72, 8), darkWood);
      log.position.y = 0.14;
      log.rotation.z = Math.PI / 2 - 0.25;
      log.rotation.y = (i * Math.PI) / 3;
      group.add(log);
    }
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xff7b00,
      emissive: 0xff5500,
      emissiveIntensity: 2.2,
      roughness: 0.3,
    });
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.14 - i * 0.03, 0.52 - i * 0.08, 6), flameMat);
      f.position.set((i - 1) * 0.08, 0.34, (i % 2) * 0.05);
      group.add(f);
      flames.push(f);
    }
    fireLight = new THREE.PointLight(0xff8c33, 4.5, 16, 1.6);
    fireLight.position.set(0, 0.65, 0);
    group.add(fireLight);
  } else if (kind === 'storage_box') {
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.75), mainMat);
    chest.position.y = 0.36;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 0.8), darkWood);
    lid.position.y = 0.76;
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.08), ironMat);
    latch.position.set(0, 0.66, 0.4);
    group.add(chest, lid, latch);
  } else if (kind === 'shelter') {
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 2.9), darkWood);
    frameL.position.set(-0.85, 1.0, 0);
    frameL.rotation.z = -0.52;
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 2.9), darkWood);
    frameR.position.set(0.85, 1.0, 0);
    frameR.rotation.z = 0.52;
    const roofL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.45, 3.05), leafMat);
    roofL.position.set(-0.92, 1.05, 0);
    roofL.rotation.z = -0.52;
    const roofR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.45, 3.05), leafMat);
    roofR.position.set(0.92, 1.05, 0);
    roofR.rotation.z = 0.52;
    const matBed = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 2.2), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9 }));
    matBed.position.y = 0.08;
    group.add(frameL, frameR, roofL, roofR, matBed);
  } else if (kind === 'workbench') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 0.95), mainMat);
    top.position.y = 0.92;
    for (const [lx, lz] of [[-0.82, -0.36], [0.82, -0.36], [-0.82, 0.36], [0.82, 0.36]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), darkWood);
      leg.position.set(lx, 0.45, lz);
      group.add(leg);
    }
    const vise = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.28), ironMat);
    vise.position.set(-0.65, 1.04, 0.36);
    const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.22), ironMat);
    anvil.position.set(0.42, 1.08, 0);
    group.add(top, vise, anvil);
  } else if (kind === 'water_container') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 1.1, 12), mainMat);
    barrel.position.y = 0.58;
    const hoop1 = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.03, 6, 16), ironMat);
    hoop1.rotation.x = Math.PI / 2;
    hoop1.position.y = 0.32;
    const hoop2 = hoop1.clone();
    hoop2.position.y = 0.85;
    const waterSurface = new THREE.Mesh(
      new THREE.CircleGeometry(0.47, 12),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.1, metalness: 0.25 })
    );
    waterSurface.rotation.x = -Math.PI / 2;
    waterSurface.position.y = 1.06;
    const funnel = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.3, 10, 1, true), leafMat);
    funnel.rotation.x = Math.PI;
    funnel.position.y = 1.32;
    group.add(barrel, hoop1, hoop2, waterSurface, funnel);
  } else if (kind === 'sleeping_bag') {
    const mat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 2.05), clothMat);
    mat.position.y = 0.07;
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.36), new THREE.MeshStandardMaterial({ map: tex.clothFabric, color: 0xf1f5f9, roughness: 0.8 }));
    pillow.position.set(0, 0.16, -0.74);
    const fold = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 0.55), new THREE.MeshStandardMaterial({ map: tex.clothFabric, color: 0x334155, roughness: 0.85 }));
    fold.position.set(0, 0.16, -0.2);
    group.add(mat, pillow, fold);
  } else if (kind === 'bed') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.26, 2.25), darkWood);
    frame.position.y = 0.34;
    for (const [lx, lz] of [[-0.6, -1.0], [0.6, -1.0], [-0.6, 1.0], [0.6, 1.0]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.14), darkWood);
      leg.position.set(lx, 0.18, lz);
      group.add(leg);
    }
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.72, 0.14), darkWood);
    headboard.position.set(0, 0.68, -1.06);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.22, 2.06), new THREE.MeshStandardMaterial({ map: tex.clothFabric, color: 0xf8fafc, roughness: 0.85 }));
    mattress.position.y = 0.54;
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.24, 1.38), clothMat);
    blanket.position.set(0, 0.55, 0.34);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.38), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 }));
    pillow.position.set(0, 0.68, -0.75);
    group.add(frame, headboard, mattress, blanket, pillow);
  } else if (kind === 'table') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 1.05), mainMat);
    top.position.y = 0.86;
    for (const [lx, lz] of [[-0.75, -0.4], [0.75, -0.4], [-0.75, 0.4], [0.75, 0.4]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.12), darkWood);
      leg.position.set(lx, 0.41, lz);
      group.add(leg);
    }
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.14, 8), ironMat);
    mug.position.set(0.38, 0.99, 0.12);
    group.add(top, mug);
  } else if (kind === 'lantern') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.45, 8), darkWood);
    post.position.y = 0.725;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.07), ironMat);
    arm.position.set(0.18, 1.42, 0);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.28, 8), ironMat);
    body.position.set(0.36, 1.24, 0);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2.0, roughness: 0.2 })
    );
    bulb.position.set(0.36, 1.24, 0);
    bulb.name = 'LanternBulb';
    lanternLight = new THREE.PointLight(0xffcf70, 5.2, 19, 1.4);
    lanternLight.position.set(0.36, 1.24, 0);
    group.add(post, arm, body, bulb, lanternLight);
  } else if (kind === 'cooking_station') {
    const stoneBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.85, 0.95),
      new THREE.MeshStandardMaterial({ map: tex.stoneBrick, color: 0x78716c, roughness: 0.88 })
    );
    stoneBase.position.y = 0.425;
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.48), new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95 }));
    hearth.position.set(0, 0.32, 0.32);
    const grate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.86), ironMat);
    grate.position.y = 0.88;
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.15, 8), ironMat);
    chimney.position.set(-0.46, 1.42, -0.22);
    const flameMat = new THREE.MeshStandardMaterial({ color: 0xff7b00, emissive: 0xff5500, emissiveIntensity: 2.2, roughness: 0.3 });
    for (let i = 0; i < 2; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 6), flameMat);
      f.position.set((i - 0.5) * 0.2, 0.34, 0.24);
      group.add(f);
      flames.push(f);
    }
    fireLight = new THREE.PointLight(0xff8c33, 4.2, 14, 1.6);
    fireLight.position.set(0, 0.65, 0.45);
    group.add(stoneBase, hearth, grate, chimney, fireLight);
  }

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return { group, doorPivot, fireLight, lanternLight, flames };
}
