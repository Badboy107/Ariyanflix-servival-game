import * as THREE from 'three';
import { getDesertWeight, getTerrainHeight, isFreshWaterAt, ISLAND_RADIUS } from './terrain';
import { ProceduralTextureSet } from './textures';

export type ResourceKind =
  | 'tree'
  | 'palm'
  | 'stone'
  | 'iron'
  | 'berry'
  | 'coconut'
  | 'mushroom'
  | 'poison_mushroom'
  | 'apple'
  | 'fish';

export interface ResourceNode {
  id: string;
  kind: ResourceKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  respawnTimer: number;
  falling?: boolean;
  fallProgress?: number;
  fallAngle?: number;
  shakeTimer?: number;
  mesh: THREE.Group;
  colliderRadius: number;
  colliderHeight?: number;
}

export interface DroppedResource {
  id: string;
  itemId: string;
  quantity: number;
  x: number;
  y: number;
  z: number;
  age: number;
  mesh: THREE.Group;
}

export interface LootCrate {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  looted: boolean;
  mesh: THREE.Group;
  lidMesh: THREE.Mesh;
  items: { itemId: string; quantity: number }[];
}

export interface ClimbableLadder {
  x: number;
  z: number;
  minY: number;
  maxY: number;
  radius: number;
}

export interface QuestNode {
  id: 'blackbox' | 'cipher' | 'artifact' | 'beacon';
  label: string;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  light?: THREE.PointLight;
}

export interface AbandonedHouse {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  searched: boolean;
}

export interface StaticBoxCollider {
  x: number;
  y: number;
  z: number;
  halfW: number;
  halfH: number;
  halfD: number;
  rotY: number;
}

export interface StaticCircleCollider {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

export interface WalkablePlatform {
  x: number;
  y: number;
  z: number;
  halfW: number;
  halfD: number;
  rotY: number;
}

export interface WorldObjects {
  resourceNodes: ResourceNode[];
  lootCrates: LootCrate[];
  ladders: ClimbableLadder[];
  questNodes: QuestNode[];
  abandonedHouses: AbandonedHouse[];
  staticColliders: StaticCircleCollider[];
  staticBoxes: StaticBoxCollider[];
  walkablePlatforms: WalkablePlatform[];
  grassMesh: THREE.InstancedMesh;
  tallGrassMesh?: THREE.InstancedMesh;
  fernMesh: THREE.InstancedMesh;
  understoryMesh?: THREE.InstancedMesh;
  grassMaterial: THREE.MeshStandardMaterial;
  foliageMaterials: THREE.MeshStandardMaterial[];
  lodGroups: THREE.LOD[];
  maxGrassCount?: number;
  maxTallGrassCount?: number;
  maxFernCount?: number;
  maxUnderstoryCount?: number;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Displace geometry vertices organically using deterministic noise so canopies & rocks look sculpted rather than geometric */
function perturbGeometry(geo: THREE.BufferGeometry, seed: number, amp: number, squashY = 1): THREE.BufferGeometry {
  const g = geo.clone();
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 3.1 + seed * 1.7) * Math.cos(y * 2.9 + seed * 2.3) * Math.sin(z * 3.3 + seed * 0.9);
    const factor = 1 + n * amp;
    pos.setXYZ(i, x * factor, y * factor * squashY, z * factor);
  }
  g.computeVertexNormals();
  return g;
}

function applyFoliageWindShader(
  mat: THREE.MeshStandardMaterial,
  swayAmount: number,
  canopyShading = true
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uWindStrength = { value: 1.0 };
    mat.userData.shader = shader;

    shader.vertexShader =
      `
      uniform float uTime;
      uniform float uWindStrength;
      varying float vCanopyLight;
      ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec4 worldBase = modelMatrix * vec4(transformed, 1.0);
        float heightWeight = clamp((worldBase.y - 1.0) * 0.15, 0.12, 1.0);
        float gust = sin(uTime * 2.0 + worldBase.x * 0.42 + worldBase.z * 0.35);
        float flutter = cos(uTime * 3.9 + position.x * 3.4 + position.z * 3.4) * 0.28;
        transformed.x += (gust + flutter) * ${swayAmount.toFixed(3)} * heightWeight * uWindStrength;
        transformed.z += sin(uTime * 1.7 + worldBase.z * 0.5) * ${(swayAmount * 0.65).toFixed(3)} * heightWeight * uWindStrength;
        vec3 nUp = normalize(mat3(modelMatrix) * objectNormal);
        vCanopyLight = clamp(0.76 + nUp.y * 0.24 + clamp(position.y * 0.14, -0.1, 0.2), 0.68, 1.18);
        `
      );

    if (canopyShading) {
      shader.fragmentShader =
        `varying float vCanopyLight;\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
          #include <color_fragment>
          diffuseColor.rgb *= vCanopyLight;
          `
        );
    }
  };
}

export function populateWorld(scene: THREE.Scene, tex: ProceduralTextureSet): WorldObjects {
  const rand = seededRand(4042026);
  const resourceNodes: ResourceNode[] = [];
  const lootCrates: LootCrate[] = [];
  const ladders: ClimbableLadder[] = [];
  const questNodes: QuestNode[] = [];
  const abandonedHouses: AbandonedHouse[] = [];
  const staticColliders: StaticCircleCollider[] = [];
  const staticBoxes: StaticBoxCollider[] = [];
  const walkablePlatforms: WalkablePlatform[] = [];
  const lodGroups: THREE.LOD[] = [];
  const foliageMaterials: THREE.MeshStandardMaterial[] = [];

  const barkMat = new THREE.MeshStandardMaterial({
    map: tex.bark,
    bumpMap: tex.surfaceBump,
    bumpScale: 0.14,
    color: 0x6f4d31,
    roughness: 0.91,
  });
  const mossyBarkMat = new THREE.MeshStandardMaterial({
    map: tex.mossyBark,
    bumpMap: tex.surfaceBump,
    bumpScale: 0.15,
    color: 0x6d583c,
    roughness: 0.92,
  });
  const darkBarkMat = new THREE.MeshStandardMaterial({
    map: tex.mossyBark,
    bumpMap: tex.surfaceBump,
    bumpScale: 0.15,
    color: 0x4c3420,
    roughness: 0.94,
  });
  const vineMat = new THREE.MeshStandardMaterial({
    map: tex.vineBark,
    bumpMap: tex.surfaceBump,
    bumpScale: 0.09,
    color: 0x5c6838,
    roughness: 0.88,
  });
  const palmBarkMat = new THREE.MeshStandardMaterial({
    map: tex.palmBark,
    bumpMap: tex.surfaceBump,
    bumpScale: 0.11,
    color: 0x8b6a48,
    roughness: 0.88,
  });
  const crownShaftMat = new THREE.MeshStandardMaterial({
    map: tex.palmBark,
    color: 0x5c7238,
    roughness: 0.82,
  });

  // Rich natural shaded inner leaf palette with wind + AO shading
  const leafPalette = [0x1c5722, 0x246b2a, 0x2e7d32, 0x184a1e].map((col) => {
    const m = new THREE.MeshStandardMaterial({
      map: tex.foliage,
      color: col,
      roughness: 0.86,
      metalness: 0.01,
    });
    applyFoliageWindShader(m, 0.13);
    foliageMaterials.push(m);
    return m;
  });

  // Alpha-cutout crossed botanical leaf spray materials + depth shadow material
  const leafSprayMats = [0x3d9b40, 0x53b848, 0x2c7e32].map((col) => {
    const m = new THREE.MeshStandardMaterial({
      map: tex.leafSpray,
      color: col,
      alphaTest: 0.42,
      roughness: 0.74,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    applyFoliageWindShader(m, 0.22);
    foliageMaterials.push(m);
    return m;
  });
  const sprayDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex.leafSpray,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });

  // Wide tropical broadleaf fig/monstera canopy sprays
  const broadSprayMats = [0x3b963d, 0x4dae46].map((col) => {
    const m = new THREE.MeshStandardMaterial({
      map: tex.leafSprayBroad,
      color: col,
      alphaTest: 0.4,
      roughness: 0.72,
      metalness: 0.03,
      side: THREE.DoubleSide,
    });
    applyFoliageWindShader(m, 0.2);
    foliageMaterials.push(m);
    return m;
  });
  const broadDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex.leafSprayBroad,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
  });

  // Alpha-cutout Royal Poinciana blossom spray
  const blossomSprayMat = new THREE.MeshStandardMaterial({
    map: tex.blossomSpray,
    color: 0xffffff,
    emissive: 0x3b0f05,
    emissiveIntensity: 0.16,
    alphaTest: 0.4,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  applyFoliageWindShader(blossomSprayMat, 0.22);
  foliageMaterials.push(blossomSprayMat);
  const blossomDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex.blossomSpray,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
  });

  const palmLeafMat = new THREE.MeshStandardMaterial({
    map: tex.palmFrond,
    color: 0x62bd4f,
    alphaTest: 0.38,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  applyFoliageWindShader(palmLeafMat, 0.27);
  foliageMaterials.push(palmLeafMat);
  const dryFrondMat = new THREE.MeshStandardMaterial({
    map: tex.palmFrond,
    color: 0xa6894c,
    alphaTest: 0.38,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  applyFoliageWindShader(dryFrondMat, 0.21);
  foliageMaterials.push(dryFrondMat);
  const palmDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex.palmFrond,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.stone,
    bumpMap: tex.surfaceBump,
    bumpScale: 0.14,
    color: 0x78808a,
    roughness: 0.88,
    metalness: 0.08,
  });
  const mossyStoneMat = new THREE.MeshStandardMaterial({
    map: tex.stone,
    bumpMap: tex.surfaceBump,
    bumpScale: 0.14,
    color: 0x5f7165,
    roughness: 0.9,
    metalness: 0.05,
  });
  const ironOreMat = new THREE.MeshStandardMaterial({
    map: tex.metal,
    bumpMap: tex.surfaceBump,
    bumpScale: 0.1,
    color: 0x94a3b8,
    roughness: 0.36,
    metalness: 0.74,
  });
  const metalMat = new THREE.MeshStandardMaterial({ map: tex.metal, color: 0x64748b, roughness: 0.34, metalness: 0.78 });
  const whiteMetalMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.38, metalness: 0.52 });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, color: 0x8b5a2b, roughness: 0.84 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: tex.bark, color: 0x4b3019, roughness: 0.9 });
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xc026d3, roughness: 0.4, emissive: 0x4a044e });

  // Pre-build reusable organic leaf cluster, botanical spray dome, curved branch, buttress & rock geometries
  const canopyGeos = [
    perturbGeometry(new THREE.IcosahedronGeometry(0.95, 2), 1.1, 0.24, 0.68),
    perturbGeometry(new THREE.IcosahedronGeometry(0.68, 2), 2.7, 0.26, 0.65),
    perturbGeometry(new THREE.IcosahedronGeometry(0.55, 2), 4.3, 0.22, 0.72),
  ];
  const rockGeos = [
    perturbGeometry(new THREE.DodecahedronGeometry(1.05, 1), 3.1, 0.32, 0.78),
    perturbGeometry(new THREE.DodecahedronGeometry(0.72, 1), 5.4, 0.35, 0.84),
    perturbGeometry(new THREE.DodecahedronGeometry(0.58, 1), 7.8, 0.3, 0.74),
  ];

  // Helper to merge multiple PlaneGeometry transforms into 1 BufferGeometry (0 extra draw calls)
  const mergePlanes = (planes: THREE.PlaneGeometry[]): THREE.BufferGeometry => {
    const pos: number[] = [];
    const norm: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    let vOff = 0;
    for (const p of planes) {
      const gPos = p.attributes.position.array as Float32Array;
      const gNorm = p.attributes.normal.array as Float32Array;
      const gUv = p.attributes.uv.array as Float32Array;
      const gIdx = p.index!.array;
      for (let i = 0; i < gPos.length; i++) pos.push(gPos[i]);
      for (let i = 0; i < gNorm.length; i++) norm.push(gNorm[i]);
      for (let i = 0; i < gUv.length; i++) uv.push(gUv[i]);
      for (let i = 0; i < gIdx.length; i++) idx.push(gIdx[i] + vOff);
      vOff += p.attributes.position.count;
      p.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    return geo;
  };

  // Multi-angle curved botanical leaf spray cluster (3 crossed arched cards)
  const buildCrossedLeafSprayGeo = (width = 2.45, height = 2.25): THREE.BufferGeometry => {
    const planes: THREE.PlaneGeometry[] = [];
    const angles = [0, Math.PI / 3, (Math.PI * 2) / 3];
    for (let k = 0; k < angles.length; k++) {
      const p = new THREE.PlaneGeometry(width, height, 3, 3);
      const pPos = p.attributes.position;
      for (let i = 0; i < pPos.count; i++) {
        const px = pPos.getX(i);
        const py = pPos.getY(i);
        pPos.setZ(i, -0.22 * (px * px + py * py * 0.35));
      }
      p.rotateX(k % 2 === 0 ? 0.34 : -0.28);
      p.rotateY(angles[k]);
      p.computeVertexNormals();
      planes.push(p);
    }
    return mergePlanes(planes);
  };
  const crossedSprayGeo = buildCrossedLeafSprayGeo(2.55, 2.35);

  // Full umbrella canopy dome (4 tilted perimeter sprays + 2 curved horizontal cap sprays in 1 draw call)
  const buildCanopyDomeGeo = (): THREE.BufferGeometry => {
    const planes: THREE.PlaneGeometry[] = [];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const p = new THREE.PlaneGeometry(2.8, 2.45, 3, 3);
      const pPos = p.attributes.position;
      for (let i = 0; i < pPos.count; i++) {
        const px = pPos.getX(i);
        const py = pPos.getY(i);
        pPos.setZ(i, -0.18 * (px * px + py * py * 0.45));
      }
      p.rotateX(-0.72);
      p.rotateY(a);
      p.translate(Math.sin(a) * 0.45, 0.05, Math.cos(a) * 0.45);
      p.computeVertexNormals();
      planes.push(p);
    }
    for (let c = 0; c < 2; c++) {
      const cap = new THREE.PlaneGeometry(2.65, 2.65, 3, 3);
      const cPos = cap.attributes.position;
      for (let i = 0; i < cPos.count; i++) {
        const px = cPos.getX(i);
        const py = cPos.getY(i);
        cPos.setZ(i, 0.24 - 0.16 * (px * px + py * py));
      }
      cap.rotateX(-Math.PI * 0.5);
      cap.rotateY(c * 0.85);
      cap.translate(0, 0.42 + c * 0.14, 0);
      cap.computeVertexNormals();
      planes.push(cap);
    }
    return mergePlanes(planes);
  };
  const canopyDomeGeo = buildCanopyDomeGeo();

  // Reusable sculpted buttress root (flares smoothly from trunk down deep into soil at y=-0.5)
  const buildButtressRootGeo = (): THREE.BufferGeometry => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08, 1.45, 0),
      new THREE.Vector3(0.32, 0.68, 0),
      new THREE.Vector3(0.72, 0.15, 0),
      new THREE.Vector3(1.12, -0.48, 0),
    ]);
    const geo = new THREE.TubeGeometry(curve, 10, 0.24, 6, false);
    const rPos = geo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const px = rPos.getX(i);
      const t = Math.max(0, Math.min(1, (px - 0.08) / 1.04));
      const cPt = curve.getPoint(t);
      const scaleW = 1.15 - t * 0.72;
      const scaleH = 1.45 - t * 0.85;
      rPos.setY(i, cPt.y + (rPos.getY(i) - cPt.y) * scaleH);
      rPos.setZ(i, cPt.z + (rPos.getZ(i) - cPt.z) * scaleW);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const buttressRootGeo = buildButtressRootGeo();

  // Reusable curved tapered primary bough + forked secondary twig geometries (anchored at origin, extending +X/+Y)
  const buildCurvedBoughGeo = (len: number, rise: number, rBase: number, rTip: number): THREE.BufferGeometry => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(len * 0.36, rise * 0.56, len * 0.08),
      new THREE.Vector3(len * 0.72, rise * 0.88, -len * 0.06),
      new THREE.Vector3(len, rise, 0),
    ]);
    const geo = new THREE.TubeGeometry(curve, 9, rBase, 6, false);
    const bPos = geo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const px = bPos.getX(i);
      const t = Math.max(0, Math.min(1, px / len));
      const cPt = curve.getPoint(t);
      const taper = 1 - t * (1 - rTip / rBase);
      bPos.setXYZ(
        i,
        cPt.x + (bPos.getX(i) - cPt.x) * taper,
        cPt.y + (bPos.getY(i) - cPt.y) * taper,
        cPt.z + (bPos.getZ(i) - cPt.z) * taper
      );
    }
    geo.computeVertexNormals();
    return geo;
  };
  const primaryBoughGeo = buildCurvedBoughGeo(2.45, 1.05, 0.21, 0.065);
  const forkTwigGeo = buildCurvedBoughGeo(1.15, 0.58, 0.065, 0.022);

  // Reusable spiraling trunk vine & hanging liana curtain
  const spiralVineGeo = (() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const ang = t * Math.PI * 3.4;
      const rad = 0.44 - t * 0.14;
      pts.push(new THREE.Vector3(Math.cos(ang) * rad, -0.25 + t * 4.9, Math.sin(ang) * rad));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.036, 5, false);
  })();
  const hangingLianaGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.14, -1.1, 0.08),
      new THREE.Vector3(-0.08, -2.2, -0.06),
      new THREE.Vector3(0.06, -3.15, 0.04),
    ]),
    10,
    0.026,
    4,
    false
  );

  // Arched curved pinnate palm frond blade geometry (UV Y=0 at stem base, Y=1 at frond tip)
  const frondGeo = new THREE.PlaneGeometry(1.38, 3.25, 4, 9);
  frondGeo.translate(0, 1.625, 0);
  frondGeo.rotateX(Math.PI / 2);
  const fPos = frondGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const z = fPos.getZ(i);
    const x = fPos.getX(i);
    const t = Math.max(0, Math.min(1, z / 3.25));
    const archY = Math.sin(t * Math.PI * 0.78) * 0.56 - t * t * 1.32;
    const vDroop = -Math.abs(x) * (0.28 + t * 0.16);
    fPos.setXYZ(i, x, archY + vDroop, z);
  }
  frondGeo.computeVertexNormals();

  const createCrate = (
    id: string,
    label: string,
    x: number,
    z: number,
    items: { itemId: string; quantity: number }[],
    military = false,
    yOverride?: number
  ) => {
    const y = yOverride ?? getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const bodyMat = military
      ? new THREE.MeshStandardMaterial({ map: tex.militaryCrate, roughness: 0.48, metalness: 0.38 })
      : new THREE.MeshStandardMaterial({ map: tex.woodPlank, roughness: 0.82, metalness: 0.06 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.65, 0.78), bodyMat);
    base.position.y = 0.325;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.15, 0.84), military ? metalMat : darkWoodMat);
    lid.position.y = 0.72;
    const clasp = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.16, 0.08),
      new THREE.MeshStandardMaterial({ color: military ? 0xf59e0b : 0x94a3b8, roughness: 0.35, metalness: 0.75 })
    );
    clasp.position.set(0, 0.62, 0.41);
    g.add(base, lid, clasp);
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    scene.add(g);
    lootCrates.push({ id, label, x, y, z, looted: false, mesh: g, lidMesh: lid, items });
  };

  // ==========================================================
  // 1. FLIGHT 404 CRASH SITE (0, 480)
  // ==========================================================
  {
    const cx = 0;
    const cz = 480;
    const cy = getTerrainHeight(cx, cz);
    const plane = new THREE.Group();
    plane.position.set(cx + 5, cy, cz - 7);
    plane.rotation.y = -0.55;

    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.65, 11.5, 14), whiteMetalMat);
    fuselage.rotation.z = Math.PI / 2;
    fuselage.rotation.y = 0.12;
    fuselage.position.set(0, 1.55, 0);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.65, 12, 10), metalMat);
    nose.position.set(5.7, 1.45, -0.65);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 7.8), whiteMetalMat);
    wingL.position.set(0.4, 1.4, 4.4);
    wingL.rotation.x = 0.08;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 5.2), whiteMetalMat);
    wingR.position.set(-0.2, 1.1, -3.5);
    wingR.rotation.x = -0.22;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.2, 0.26), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45 }));
    tail.position.set(-5.2, 3.1, 0.6);
    tail.rotation.z = 0.28;
    const engineBurn = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 1.8, 10), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.6 }));
    engineBurn.rotation.z = Math.PI / 2;
    engineBurn.position.set(1.2, 0.9, 3.6);
    plane.add(fuselage, nose, wingL, wingR, tail, engineBurn);
    plane.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    scene.add(plane);
    staticBoxes.push({ x: cx + 5, y: cy + 1.6, z: cz - 7, halfW: 5.8, halfH: 1.9, halfD: 2.0, rotY: -0.55 });

    const bx = cx - 2.5;
    const bz = cz - 3.5;
    const by = getTerrainHeight(bx, bz);
    const boxGroup = new THREE.Group();
    boxGroup.position.set(bx, by, bz);
    const bbBody = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.48, 0.55), new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35, metalness: 0.4 }));
    bbBody.position.y = 0.24;
    const bbBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 2 }));
    bbBeacon.position.set(0.2, 0.54, 0);
    const bbLight = new THREE.PointLight(0x38bdf8, 2.5, 8);
    bbLight.position.set(0.2, 0.7, 0);
    boxGroup.add(bbBody, bbBeacon, bbLight);
    scene.add(boxGroup);
    questNodes.push({ id: 'blackbox', label: 'Flight 404 Black Box', x: bx, y: by, z: bz, mesh: boxGroup, light: bbLight });

    createCrate('crate_beach_1', 'Emergency Supply Crate', cx - 6, cz + 3, [
      { itemId: 'clean_water', quantity: 2 },
      { itemId: 'bandage', quantity: 2 },
      { itemId: 'berries', quantity: 4 },
      { itemId: 'wood', quantity: 8 },
    ]);
    createCrate('crate_beach_2', 'Cargo Luggage', cx + 10, cz + 1, [
      { itemId: 'stone', quantity: 6 },
      { itemId: 'fiber', quantity: 6 },
      { itemId: 'coconut', quantity: 2 },
    ]);
  }

  // ==========================================================
  // 2. ABANDONED VILLAGE (-296, -168)
  // ==========================================================
  {
    const cabins = [
      { id: 'cabin_1', name: 'Abandoned Cabin #1', x: -302, z: -172, rot: 0.3 },
      { id: 'cabin_2', name: 'Abandoned Cabin #2', x: -288, z: -162, rot: -1.1 },
      { id: 'cabin_3', name: 'Abandoned Cabin #3', x: -296, z: -182, rot: 2.4 },
    ];
    for (const c of cabins) {
      const y = getTerrainHeight(c.x, c.z);
      const house = new THREE.Group();
      house.position.set(c.x, y, c.z);
      house.rotation.y = c.rot;

      const floor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.3, 4.8), darkWoodMat);
      floor.position.y = 0.15;
      const wallBack = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.7, 0.25), woodMat);
      wallBack.position.set(0, 1.5, -2.2);
      const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.7, 4.6), woodMat);
      wallL.position.set(-2.6, 1.5, 0);
      const wallR = wallL.clone();
      wallR.position.x = 2.6;
      const roofL = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.22, 3.1), darkWoodMat);
      roofL.position.set(0, 3.25, -1.25);
      roofL.rotation.x = 0.42;
      const roofR = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.22, 3.1), darkWoodMat);
      roofR.position.set(0, 3.25, 1.25);
      roofR.rotation.x = -0.42;

      house.add(floor, wallBack, wallL, wallR, roofL, roofR);
      house.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      scene.add(house);

      const cosR = Math.cos(c.rot);
      const sinR = Math.sin(c.rot);
      // Accurate rotated wall OBB colliders (front stays open so players can step inside onto cabin floor)
      const localToWorld = (lx: number, lz: number) => ({
        x: c.x + lx * cosR + lz * sinR,
        z: c.z - lx * sinR + lz * cosR,
      });
      const backW = localToWorld(0, -2.2);
      staticBoxes.push({ x: backW.x, y: y + 1.5, z: backW.z, halfW: 2.75, halfH: 1.45, halfD: 0.22, rotY: c.rot });
      const leftW = localToWorld(-2.6, 0);
      staticBoxes.push({ x: leftW.x, y: y + 1.5, z: leftW.z, halfW: 0.22, halfH: 1.45, halfD: 2.35, rotY: c.rot });
      const rightW = localToWorld(2.6, 0);
      staticBoxes.push({ x: rightW.x, y: y + 1.5, z: rightW.z, halfW: 0.22, halfH: 1.45, halfD: 2.35, rotY: c.rot });

      abandonedHouses.push({ id: c.id, name: c.name, x: c.x, y, z: c.z, searched: false });
      walkablePlatforms.push({ x: c.x, y: y + 0.3, z: c.z, halfW: 2.8, halfD: 2.4, rotY: c.rot });
    }

    createCrate(
      'crate_village_1',
      'Cabin Pantry Chest',
      -301.5,
      -171.5,
      [
        { itemId: 'cooked_meat', quantity: 2 },
        { itemId: 'clean_water', quantity: 2 },
        { itemId: 'arrows', quantity: 10 },
        { itemId: 'bow', quantity: 1 },
      ],
      false,
      getTerrainHeight(-302, -172) + 0.3
    );
    createCrate(
      'crate_village_2',
      'Workshop Chest',
      -288.5,
      -162.2,
      [
        { itemId: 'iron', quantity: 6 },
        { itemId: 'wood', quantity: 10 },
        { itemId: 'bandage', quantity: 2 },
      ],
      false,
      getTerrainHeight(-288, -162) + 0.3
    );
  }

  // ==========================================================
  // 3. BLACKWATER MILITARY CAMP (356, 236)
  // ==========================================================
  {
    const mx = 356;
    const mz = 236;
    const my = getTerrainHeight(mx, mz);

    const tower = new THREE.Group();
    tower.position.set(mx - 8, my, mz - 6);
    for (const [lx, lz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.2, 0.28), metalMat);
      leg.position.set(lx, 3.6, lz);
      tower.add(leg);
      staticColliders.push({ x: mx - 8 + lx, y: my, z: mz - 6 + lz, radius: 0.28, height: 7.2 });
    }
    const plat = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.3, 3.8), darkWoodMat);
    plat.position.y = 5.4;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 0.14), metalMat);
    rail.position.set(0, 6.0, -1.8);
    const railF = rail.clone();
    railF.position.z = 1.8;
    const tRoof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 4.2), metalMat);
    tRoof.position.y = 7.3;
    for (let r = 0; r < 11; r++) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), metalMat);
      rung.rotation.z = Math.PI / 2;
      rung.position.set(0, 0.45 + r * 0.48, 1.75);
      tower.add(rung);
    }
    tower.add(plat, rail, railF, tRoof);
    tower.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    scene.add(tower);
    ladders.push({ x: mx - 8, z: mz - 6 + 1.75, minY: my, maxY: my + 5.6, radius: 1.6 });
    walkablePlatforms.push({ x: mx - 8, y: my + 5.55, z: mz - 6, halfW: 1.9, halfD: 1.9, rotY: 0 });

    const barracks = new THREE.Group();
    barracks.position.set(mx + 6, my, mz + 4);
    const bBody = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3.2, 5.2), new THREE.MeshStandardMaterial({ map: tex.metal, color: 0x3b4938, roughness: 0.65, metalness: 0.3 }));
    bBody.position.y = 1.6;
    const bRoof = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.3, 5.6), metalMat);
    bRoof.position.y = 3.35;
    const radarDish = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.8, 12, 1, true), metalMat);
    radarDish.position.set(-2.5, 4.3, 0);
    radarDish.rotation.x = 0.6;
    barracks.add(bBody, bRoof, radarDish);
    barracks.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    scene.add(barracks);
    staticBoxes.push({ x: mx + 6, y: my + 1.7, z: mz + 4, halfW: 4.35, halfH: 1.8, halfD: 2.7, rotY: 0 });

    const qx = mx - 1;
    const qz = mz + 7;
    const qy = getTerrainHeight(qx, qz);
    const consoleGroup = new THREE.Group();
    consoleGroup.position.set(qx, qy, qz);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 0.8), metalMat);
    desk.position.y = 0.5;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.1), new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 1.6 }));
    screen.position.set(0, 1.25, -0.15);
    const qLight = new THREE.PointLight(0x10b981, 2.2, 9);
    qLight.position.set(0, 1.6, 0);
    consoleGroup.add(desk, screen, qLight);
    scene.add(consoleGroup);
    staticBoxes.push({ x: qx, y: qy + 0.6, z: qz, halfW: 0.72, halfH: 0.8, halfD: 0.45, rotY: 0 });
    questNodes.push({ id: 'cipher', label: 'Military Cipher & Transceiver', x: qx, y: qy, z: qz, mesh: consoleGroup, light: qLight });

    createCrate('crate_mil_1', 'Armory Sidearm Case', mx - 4, mz + 1, [
      { itemId: 'pistol', quantity: 1 },
      { itemId: 'ammo_9mm', quantity: 24 },
      { itemId: 'crossbow', quantity: 1 },
      { itemId: 'bolts', quantity: 12 },
      { itemId: 'bandage', quantity: 2 },
    ], true);
    createCrate('crate_mil_2', 'Heavy Weapons Locker', mx + 2, mz - 7, [
      { itemId: 'rifle', quantity: 1 },
      { itemId: 'ammo_rifle', quantity: 45 },
      { itemId: 'shotgun', quantity: 1 },
      { itemId: 'ammo_shells', quantity: 12 },
      { itemId: 'iron_spear', quantity: 1 },
    ], true);
  }

  // ==========================================================
  // 4. UNDERGROUND CRYSTAL CAVERN (326, -288)
  // ==========================================================
  {
    const vx = 326;
    const vz = -288;
    const vy = getTerrainHeight(vx, vz);
    const cave = new THREE.Group();
    cave.position.set(vx, vy, vz);

    const caveMat = new THREE.MeshStandardMaterial({ map: tex.stone, bumpMap: tex.surfaceBump, bumpScale: 0.15, color: 0x3b4252, roughness: 0.94, metalness: 0.1 });
    for (let i = 0; i < 8; i++) {
      const angle = (i / 7) * Math.PI;
      const arch = new THREE.Mesh(rockGeos[0], caveMat);
      arch.scale.setScalar(2.9);
      const ax = Math.cos(angle) * 6.5;
      const ay = Math.sin(angle) * 5.2 + 0.5;
      arch.position.set(ax, ay, 0);
      cave.add(arch);
      if (ay < 2.2) {
        staticColliders.push({ x: vx + ax, y: vy, z: vz, radius: 2.3, height: 4.5 });
      }
    }
    const domeBack = new THREE.Mesh(rockGeos[0], caveMat);
    domeBack.position.set(0, 3.2, -7.2);
    domeBack.scale.set(7.6, 5.2, 6.8);
    cave.add(domeBack);
    staticColliders.push({ x: vx, y: vy, z: vz - 8.2, radius: 5.0, height: 6.5 });

    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.3,
    });
    for (let i = 0; i < 6; i++) {
      const cr = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.9, 5), crystalMat);
      cr.position.set((i - 2.5) * 1.9, 0.9, -4.5 + (i % 2) * 1.6);
      cr.rotation.z = (i - 2.5) * 0.18;
      cave.add(cr);
    }
    const caveLight = new THREE.PointLight(0x22d3ee, 4.5, 20);
    caveLight.position.set(0, 3.2, -3.5);
    cave.add(caveLight);
    scene.add(cave);

    const ax = vx;
    const az = vz - 3.5;
    const artGroup = new THREE.Group();
    artGroup.position.set(ax, vy, az);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.0, 8), stoneMat);
    ped.position.y = 0.5;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crystalMat);
    core.position.y = 1.45;
    artGroup.add(ped, core);
    scene.add(artGroup);
    staticColliders.push({ x: ax, y: vy, z: az, radius: 0.72, height: 1.8 });
    questNodes.push({ id: 'artifact', label: 'Ancient Power Crystal', x: ax, y: vy, z: az, mesh: artGroup, light: caveLight });

    createCrate('crate_cave_1', 'Miner Supply Box', vx - 3.2, vz - 2.2, [
      { itemId: 'iron', quantity: 10 },
      { itemId: 'stone', quantity: 10 },
      { itemId: 'ammo_shells', quantity: 8 },
    ], true, vy);
  }

  // ==========================================================
  // 5. SUNKEN MONOLITH (-60, -410) & ESCAPE RADIO BEACON (22, -68)
  // ==========================================================
  {
    const tx = -60;
    const tz = -410;
    const ty = getTerrainHeight(tx, tz);
    const temple = new THREE.Group();
    temple.position.set(tx, ty, tz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(7, 0.6, 7), stoneMat);
    base.position.y = 0.3;
    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 6.2, 4), stoneMat);
    obelisk.position.y = 3.4;
    obelisk.rotation.y = Math.PI / 4;
    temple.add(base, obelisk);
    scene.add(temple);
    staticColliders.push({ x: tx, y: ty, z: tz, radius: 1.15, height: 6.5 });
    walkablePlatforms.push({ x: tx, y: ty + 0.6, z: tz, halfW: 3.5, halfD: 3.5, rotY: 0 });
    createCrate('crate_temple_1', 'Explorer Relic Chest', tx + 2.2, tz + 2.2, [
      { itemId: 'radio_part', quantity: 1 },
      { itemId: 'cooked_meat', quantity: 2 },
      { itemId: 'ammo_rifle', quantity: 20 },
    ], false, ty);

    const sx = 22;
    const sz = -68;
    const sy = getTerrainHeight(sx, sz);
    const beacon = new THREE.Group();
    beacon.position.set(sx, sy, sz);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.4, 8), stoneMat);
    pad.position.y = 0.2;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 8.5, 6), metalMat);
    mast.position.y = 4.4;
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.16), metalMat);
    crossBar.position.y = 7.4;
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 1.2 }));
    dish.position.y = 8.7;
    const bLight = new THREE.PointLight(0xf59e0b, 3.0, 22);
    bLight.position.set(0, 8.8, 0);
    beacon.add(pad, mast, crossBar, dish, bLight);
    scene.add(beacon);
    staticColliders.push({ x: sx, y: sy, z: sz, radius: 0.55, height: 8.6 });
    walkablePlatforms.push({ x: sx, y: sy + 0.4, z: sz, halfW: 3.1, halfD: 3.1, rotY: 0 });
    questNodes.push({ id: 'beacon', label: 'Rescue Radio Relay Tower', x: sx, y: sy, z: sz, mesh: beacon, light: bLight });
  }

  // ==========================================================
  // 6. MULTI-SPECIES REALISTIC TREES, SCULPTED ROCKS & VEGETATION
  // ==========================================================
  const createPalmTree = (x: number, z: number, scale: number, yaw: number): THREE.Group => {
    const g = new THREE.Group();
    const y = getTerrainHeight(x, z);
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    g.scale.setScalar(scale);

    const lod = new THREE.LOD();
    const hi = new THREE.Group();

    const lean = 0.75 + rand() * 0.85;
    const swayZ = (rand() - 0.5) * 0.35;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.35, 0),
      new THREE.Vector3(-lean * 0.26, 1.9, swayZ * 0.4),
      new THREE.Vector3(-lean * 0.68, 4.1, swayZ * 0.8),
      new THREE.Vector3(-lean, 6.25, swayZ),
    ]);
    const trunkGeo = new THREE.TubeGeometry(curve, 14, 0.25, 9, false);
    const tPos = trunkGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const py = tPos.getY(i);
      const t = Math.max(0, Math.min(1, py / 6.25));
      const cPt = curve.getPoint(t);
      const rootFlare = t < 0.1 ? 1 + (0.1 - t) * 3.2 : 1;
      const ringRidge = 1 + Math.sin(t * Math.PI * 26) * 0.045;
      const taper = (1.18 - t * 0.56) * rootFlare * ringRidge;
      tPos.setX(i, cPt.x + (tPos.getX(i) - cPt.x) * taper);
      tPos.setZ(i, cPt.z + (tPos.getZ(i) - cPt.z) * taper);
    }
    trunkGeo.computeVertexNormals();
    const trunk = new THREE.Mesh(trunkGeo, palmBarkMat);
    hi.add(trunk);

    // Fibrous root flare & 3 small coastal anchor roots at base
    const rootBole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.54, 0.58, 8), darkBarkMat);
    rootBole.position.y = 0.12;
    hi.add(rootBole);
    for (let r = 0; r < 3; r++) {
      const root = new THREE.Mesh(buttressRootGeo, darkBarkMat);
      root.rotation.y = (r / 3) * Math.PI * 2 + rand() * 0.4;
      root.scale.set(0.45, 0.42, 0.45);
      hi.add(root);
    }

    const crownPos = new THREE.Vector3(-lean, 6.25, swayZ);
    // Green-brown palm crownshaft collar
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.58, 8), crownShaftMat);
    shaft.position.set(crownPos.x, crownPos.y - 0.18, crownPos.z);
    hi.add(shaft);

    // 3 golden-brown dry lower fronds hanging realistically below the fresh crown
    for (let d = 0; d < 3; d++) {
      const df = new THREE.Mesh(frondGeo, dryFrondMat);
      df.customDepthMaterial = palmDepthMat;
      df.position.set(crownPos.x, crownPos.y - 0.24, crownPos.z);
      df.rotation.y = (d / 3) * Math.PI * 2 + rand() * 0.5;
      df.rotation.x = 0.52 + rand() * 0.14;
      df.scale.setScalar(0.86);
      hi.add(df);
    }

    // 14 layered feathered palm fronds (upper upright, mid sweeping, lower drooping)
    const frondCount = 14;
    for (let i = 0; i < frondCount; i++) {
      const tier = i < 4 ? 0 : i < 10 ? 1 : 2;
      const a = (i / frondCount) * Math.PI * 2 + (rand() - 0.5) * 0.32;
      const frond = new THREE.Mesh(frondGeo, palmLeafMat);
      frond.customDepthMaterial = palmDepthMat;
      frond.position.set(crownPos.x, crownPos.y + (tier === 0 ? 0.14 : tier === 1 ? 0.02 : -0.09), crownPos.z);
      frond.rotation.y = a;
      frond.rotation.x = tier === 0 ? -0.52 : tier === 1 ? -0.14 : 0.24;
      frond.scale.setScalar(tier === 0 ? 0.82 + rand() * 0.15 : 0.94 + rand() * 0.28);
      hi.add(frond);
    }

    // Coconut cluster nestled under crownshaft
    for (let c = 0; c < 5; c++) {
      const ca = (c / 5) * Math.PI * 2 + rand() * 0.4;
      const coco = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 7), darkBarkMat);
      coco.scale.set(0.95, 1.18, 0.95);
      coco.position.set(
        crownPos.x + Math.cos(ca) * 0.25,
        crownPos.y - 0.28 - (c % 2) * 0.11,
        crownPos.z + Math.sin(ca) * 0.25
      );
      hi.add(coco);
    }

    const lo = new THREE.Group();
    const loTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 6.2, 5), palmBarkMat);
    loTrunk.position.set(-lean * 0.48, 3.1, swayZ * 0.5);
    loTrunk.rotation.z = lean * 0.15;
    const loTop = new THREE.Mesh(canopyDomeGeo, palmLeafMat);
    loTop.position.set(crownPos.x, crownPos.y + 0.1, crownPos.z);
    loTop.scale.set(1.55, 0.58, 1.55);
    lo.add(loTrunk, loTop);

    lod.addLevel(hi, 0);
    lod.addLevel(lo, 62);
    lodGroups.push(lod);
    g.add(lod);

    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return g;
  };

  type BroadleafVariant = 'kapok' | 'banyan' | 'flame' | 'fig';

  const createNaturalBroadleafTree = (
    x: number,
    z: number,
    scale: number,
    yaw: number,
    variant: BroadleafVariant
  ): THREE.Group => {
    const g = new THREE.Group();
    const y = getTerrainHeight(x, z);
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    g.scale.setScalar(scale);

    const lod = new THREE.LOD();
    const hi = new THREE.Group();
    const tBark = variant === 'banyan' ? darkBarkMat : variant === 'kapok' || variant === 'fig' ? mossyBarkMat : barkMat;
    const isTall = variant === 'kapok' || variant === 'fig';
    const height = variant === 'kapok' ? 6.8 : variant === 'fig' ? 5.9 : variant === 'banyan' ? 4.7 : 5.1;
    const leanX = (rand() - 0.5) * (variant === 'flame' ? 0.78 : 0.46);
    const leanZ = (rand() - 0.5) * (variant === 'flame' ? 0.78 : 0.46);

    // 1. Curved organic main trunk with sculpted base flare
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.45, 0),
      new THREE.Vector3(leanX * 0.28, height * 0.35, leanZ * 0.28),
      new THREE.Vector3(leanX * 0.72, height * 0.72, leanZ * 0.72),
      new THREE.Vector3(leanX, height, leanZ),
    ]);
    const baseRad = variant === 'banyan' ? 0.48 : variant === 'fig' ? 0.43 : isTall ? 0.39 : 0.33;
    const trunkGeo = new THREE.TubeGeometry(trunkCurve, 12, baseRad, 9, false);
    const pos = trunkGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      const t = Math.max(0, Math.min(1, py / height));
      const cPt = trunkCurve.getPoint(t);
      const rootFlare = t < 0.22 ? 1 + (0.22 - t) * 3.1 : 1;
      const taper = (1.16 - t * 0.64) * rootFlare;
      pos.setX(i, cPt.x + (pos.getX(i) - cPt.x) * taper);
      pos.setZ(i, cPt.z + (pos.getZ(i) - cPt.z) * taper);
    }
    trunkGeo.computeVertexNormals();
    const trunk = new THREE.Mesh(trunkGeo, tBark);
    hi.add(trunk);

    // Sculpted curved root buttresses gripping into terrain (no sharp boxes)
    const buttressCount = variant === 'banyan' ? 6 : isTall ? 5 : 4;
    for (let r = 0; r < buttressCount; r++) {
      const ra = (r / buttressCount) * Math.PI * 2 + rand() * 0.35;
      const root = new THREE.Mesh(buttressRootGeo, tBark);
      root.rotation.y = ra;
      const rScale = variant === 'banyan' ? 1.05 + rand() * 0.25 : 0.82 + rand() * 0.25;
      root.scale.set(rScale, rScale * (0.9 + rand() * 0.25), rScale);
      hi.add(root);
    }

    // Climbing woody jungle vines spiraling around trunk on rainforest trees
    if (variant === 'kapok' || variant === 'fig' || variant === 'banyan') {
      const vine = new THREE.Mesh(spiralVineGeo, vineMat);
      vine.rotation.y = rand() * Math.PI * 2;
      vine.scale.set(baseRad / 0.39, height / 5.4, baseRad / 0.39);
      hi.add(vine);
    }

    // 2. Curved primary boughs, forked secondary limbs, lianas/aerial roots & layered botanical crowns
    const branchCount = variant === 'banyan' ? 6 : variant === 'fig' ? 5 : 5;
    for (let b = 0; b < branchCount; b++) {
      const ang = (b / branchCount) * Math.PI * 2 + rand() * 0.42;
      const startY = height * (0.52 + (b % 2) * 0.19);
      const startPt = trunkCurve.getPoint(Math.min(1, startY / height));
      const bScale = (variant === 'banyan' ? 1.15 : variant === 'fig' ? 1.08 : isTall ? 1.0 : 0.94) * (0.86 + rand() * 0.28);

      const tiltZ = (variant === 'banyan' ? -0.14 : 0.08) + (rand() - 0.5) * 0.12;
      const bough = new THREE.Mesh(primaryBoughGeo, tBark);
      bough.position.copy(startPt);
      bough.rotation.y = -ang;
      bough.rotation.z = tiltZ;
      bough.scale.setScalar(bScale);
      hi.add(bough);

      const localReach = (2.45 * Math.cos(tiltZ) - 1.05 * Math.sin(tiltZ)) * bScale;
      const localRise = (2.45 * Math.sin(tiltZ) + 1.05 * Math.cos(tiltZ)) * bScale;
      const endX = startPt.x + Math.cos(ang) * localReach;
      const endY = startPt.y + localRise;
      const endZ = startPt.z + Math.sin(ang) * localReach;

      // Two forked secondary twigs splitting seamlessly from the primary bough near its outer curve
      for (let f = -1; f <= 1; f += 2) {
        const fork = new THREE.Mesh(forkTwigGeo, tBark);
        fork.position.set(
          startPt.x + (endX - startPt.x) * 0.78,
          startPt.y + (endY - startPt.y) * 0.78,
          startPt.z + (endZ - startPt.z) * 0.78
        );
        fork.rotation.y = -ang + f * 0.56;
        fork.rotation.z = 0.1 + rand() * 0.14;
        fork.scale.setScalar(0.85 * bScale);
        hi.add(fork);
      }

      // Hanging aerial roots on Banyan & trailing jungle lianas on Fig/Kapok
      if (variant === 'banyan' && b % 2 === 0) {
        const dropH = Math.max(1.4, endY - 0.15);
        const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.042, dropH, 5), darkBarkMat);
        aerial.position.set(
          startPt.x + (endX - startPt.x) * 0.72,
          dropH * 0.5,
          startPt.z + (endZ - startPt.z) * 0.72
        );
        hi.add(aerial);
      } else if ((variant === 'fig' || variant === 'kapok') && b % 2 === 1) {
        const liana = new THREE.Mesh(hangingLianaGeo, vineMat);
        liana.position.set(
          startPt.x + (endX - startPt.x) * 0.72,
          startPt.y + (endY - startPt.y) * 0.85,
          startPt.z + (endZ - startPt.z) * 0.72
        );
        liana.rotation.y = rand() * Math.PI * 2;
        liana.scale.setScalar(0.7 + rand() * 0.35);
        hi.add(liana);
      }

      // Compact deep shaded inner core tucked inside sprays for volume (never poking outside!)
      const coreMat = leafPalette[(b + Math.floor(rand() * 4)) % leafPalette.length];
      const core = new THREE.Mesh(canopyGeos[(b + 1) % canopyGeos.length], coreMat);
      core.position.set(endX, endY + 0.22, endZ);
      core.scale.set(0.88, 0.62, 0.88);
      hi.add(core);

      // Multi-layered alpha-cutout botanical canopy sprays (Broadleaf Fig/Banyan mix + classic tropical sprays)
      const useBroad = variant === 'fig' || (variant === 'banyan' && b % 2 === 0);
      const sprayMat = useBroad
        ? broadSprayMats[b % broadSprayMats.length]
        : leafSprayMats[(b + Math.floor(rand() * 3)) % leafSprayMats.length];
      const sDepth = useBroad ? broadDepthMat : sprayDepthMat;

      const sprayDome = new THREE.Mesh(crossedSprayGeo, sprayMat);
      sprayDome.customDepthMaterial = sDepth;
      sprayDome.position.set(endX * 1.04, endY + 0.42, endZ * 1.04);
      sprayDome.rotation.set((rand() - 0.5) * 0.32, rand() * Math.PI * 2, (rand() - 0.5) * 0.32);
      sprayDome.scale.setScalar(1.12 + rand() * 0.34);
      hi.add(sprayDome);

      // Flame-of-the-Forest scarlet/gold botanical blossom spray clusters (no geometric spheres!)
      if (variant === 'flame') {
        const bloom = new THREE.Mesh(crossedSprayGeo, blossomSprayMat);
        bloom.customDepthMaterial = blossomDepthMat;
        bloom.position.set(endX * 0.98, endY + 0.74, endZ * 0.98);
        bloom.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
        bloom.scale.setScalar(0.96 + rand() * 0.24);
        hi.add(bloom);
      }
    }

    // Lush emergent upper crown dome (shaded core + umbrella canopyDomeGeo + spire spray)
    const topCore = new THREE.Mesh(canopyGeos[0], leafPalette[0]);
    topCore.position.set(leanX, height + 0.95, leanZ);
    topCore.scale.set(0.95, 0.68, 0.95);
    hi.add(topCore);

    const topMat = variant === 'flame' ? blossomSprayMat : variant === 'fig' ? broadSprayMats[1] : leafSprayMats[1];
    const topDepth = variant === 'flame' ? blossomDepthMat : variant === 'fig' ? broadDepthMat : sprayDepthMat;
    const crownDome = new THREE.Mesh(canopyDomeGeo, topMat);
    crownDome.customDepthMaterial = topDepth;
    crownDome.position.set(leanX, height + 1.15, leanZ);
    crownDome.rotation.y = rand() * Math.PI * 2;
    crownDome.scale.setScalar(variant === 'kapok' ? 1.45 : variant === 'fig' ? 1.38 : 1.24);
    hi.add(crownDome);

    // Simplified LOD proxy beyond 62m
    const lo = new THREE.Group();
    const loTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.48, height, 5), tBark);
    loTrunk.position.y = height * 0.5;
    const loCanopy = new THREE.Mesh(canopyDomeGeo, topMat);
    loCanopy.position.set(leanX, height + 0.75, leanZ);
    loCanopy.scale.set(1.55, 1.15, 1.55);
    lo.add(loTrunk, loCanopy);

    lod.addLevel(hi, 0);
    lod.addLevel(lo, 62);
    lodGroups.push(lod);
    g.add(lod);

    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return g;
  };

  const createBoulder = (x: number, z: number, isIron: boolean, scale: number): THREE.Group => {
    const g = new THREE.Group();
    const y = getTerrainHeight(x, z);
    g.position.set(x, y - 0.12, z);
    g.rotation.y = rand() * Math.PI * 2;
    g.scale.setScalar(scale);

    const lod = new THREE.LOD();
    const hi = new THREE.Group();
    const baseStone = rand() > 0.45 ? mossyStoneMat : stoneMat;
    const m1 = new THREE.Mesh(rockGeos[0], baseStone);
    m1.position.y = 0.65;
    m1.rotation.set(rand() * 0.4, rand() * Math.PI, rand() * 0.4);
    const m2 = new THREE.Mesh(rockGeos[1], isIron ? ironOreMat : baseStone);
    m2.position.set(0.62, 0.45, 0.34);
    m2.rotation.set(rand(), rand(), rand());
    const m3 = new THREE.Mesh(rockGeos[2], isIron ? ironOreMat : stoneMat);
    m3.position.set(-0.52, 0.38, -0.38);
    m3.rotation.set(rand(), rand(), rand());
    hi.add(m1, m2, m3);

    const lo = new THREE.Group();
    const single = new THREE.Mesh(rockGeos[0], isIron ? ironOreMat : baseStone);
    single.position.y = 0.65;
    lo.add(single);

    lod.addLevel(hi, 0);
    lod.addLevel(lo, 56);
    lodGroups.push(lod);
    g.add(lod);

    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return g;
  };

  const createBerryBush = (x: number, z: number): THREE.Group => {
    const g = new THREE.Group();
    const y = getTerrainHeight(x, z);
    g.position.set(x, y, z);
    for (let c = 0; c < 3; c++) {
      const clump = new THREE.Mesh(canopyGeos[2], leafPalette[(c + 1) % leafPalette.length]);
      clump.position.set((c - 1) * 0.34, 0.38 + (c === 1 ? 0.12 : 0), (c % 2 - 0.5) * 0.28);
      clump.scale.set(0.62, 0.46, 0.62);
      g.add(clump);
    }
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), berryMat);
      b.position.set((rand() - 0.5) * 0.9, 0.38 + rand() * 0.38, (rand() - 0.5) * 0.85);
      g.add(b);
    }
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return g;
  };

  const isNearLandmark = (x: number, z: number): boolean => {
    if (Math.hypot(x, z - 480) < 28) return true;
    if (Math.hypot(x - 356, z - 236) < 30) return true;
    if (Math.hypot(x + 296, z + 168) < 28) return true;
    if (Math.hypot(x - 326, z + 288) < 24) return true;
    if (Math.hypot(x + 60, z + 410) < 22) return true;
    if (Math.hypot(x - 22, z + 68) < 18) return true;
    return false;
  };

  // Spawn 720 Multi-Species Tropical Trees across the 2000m Island
  let treeIdx = 0;
  for (let attempt = 0; attempt < 3200 && treeIdx < 720; attempt++) {
    const angle = rand() * Math.PI * 2;
    const radius = 16 + Math.sqrt(rand()) * (ISLAND_RADIUS - 32);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getTerrainHeight(x, z);
    const desertW = getDesertWeight(x, z);
    if (y < 0.7 || y > 28 || isFreshWaterAt(x, z) || isNearLandmark(x, z)) continue;
    // Keep dense rainforest trees out of the dry desert core (allow occasional edge palm)
    if (desertW > 0.56 || (desertW > 0.35 && y >= 3.55)) continue;

    // Avoid overlapping existing trees too closely
    if (resourceNodes.some((n) => Math.hypot(n.x - x, n.z - z) < 5.5)) continue;

    const isPalm = y < 3.55;
    const scale = isPalm ? 0.88 + rand() * 0.46 : 0.86 + rand() * 0.58;
    const yaw = rand() * Math.PI * 2;
    const variant: BroadleafVariant =
      treeIdx % 5 === 0
        ? 'flame'
        : treeIdx % 4 === 1
          ? 'fig'
          : treeIdx % 2 === 0
            ? 'kapok'
            : 'banyan';
    const mesh = isPalm
      ? createPalmTree(x, z, scale, yaw)
      : createNaturalBroadleafTree(x, z, scale, yaw, variant);
    scene.add(mesh);
    resourceNodes.push({
      id: `tree_${treeIdx}`,
      kind: isPalm ? 'palm' : 'tree',
      x,
      y,
      z,
      radius: 1.65,
      hp: 60,
      maxHp: 60,
      respawnTimer: 0,
      mesh,
      colliderRadius: (isPalm ? 0.42 : 0.56) * scale,
      colliderHeight: 5.5 * scale,
    });
    treeIdx++;
  }

  // Spawn 110 Sculpted Desert Saguaro Cacti in the Sun-Scorched Desert Basin
  const cactusMat = new THREE.MeshStandardMaterial({
    map: tex.skinDetail,
    color: 0x3b7a3c,
    roughness: 0.78,
  });
  let cactusIdx = 0;
  for (let attempt = 0; attempt < 950 && cactusIdx < 110; attempt++) {
    const x = 150 + rand() * 460;
    const z = -315 + rand() * 500;
    const y = getTerrainHeight(x, z);
    if (getDesertWeight(x, z) < 0.52 || y < 2.2 || y > 23 || isFreshWaterAt(x, z) || isNearLandmark(x, z)) continue;
    if (resourceNodes.some((n) => Math.hypot(n.x - x, n.z - z) < 5.0)) continue;

    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    cg.rotation.y = rand() * Math.PI * 2;
    const cs = 0.8 + rand() * 0.55;
    cg.scale.setScalar(cs);
    const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.9, 6, 9), cactusMat);
    trunk.position.y = 1.08;
    cg.add(trunk);
    for (const side of [-1, 1]) {
      if (side === 1 && cactusIdx % 3 === 0) continue;
      const armH = 0.72 + rand() * 0.45;
      const armY = 0.9 + (side > 0 ? 0.32 : 0.12);
      const horiz = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.34, 5, 8), cactusMat);
      horiz.rotation.z = Math.PI / 2;
      horiz.position.set(side * 0.34, armY, 0);
      const vert = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, armH, 5, 8), cactusMat);
      vert.position.set(side * 0.52, armY + armH * 0.5 + 0.08, 0);
      cg.add(horiz, vert);
    }
    cg.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    scene.add(cg);
    staticColliders.push({ x, y, z, radius: 0.45 * cs, height: 2.6 * cs });
    cactusIdx++;
  }

  // Spawn 220 Sculpted Stone & Iron Ore Boulders
  let rockIdx = 0;
  for (let attempt = 0; attempt < 1100 && rockIdx < 220; attempt++) {
    const angle = rand() * Math.PI * 2;
    const radius = 16 + Math.sqrt(rand()) * (ISLAND_RADIUS - 42);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getTerrainHeight(x, z);
    if (y < 1.2 || isFreshWaterAt(x, z) || isNearLandmark(x, z)) continue;
    if (resourceNodes.some((n) => Math.hypot(n.x - x, n.z - z) < 4.5)) continue;

    const isIron = y > 13.5 || rand() < 0.35;
    const scale = 0.82 + rand() * 0.62;
    const mesh = createBoulder(x, z, isIron, scale);
    scene.add(mesh);
    resourceNodes.push({
      id: `rock_${rockIdx}`,
      kind: isIron ? 'iron' : 'stone',
      x,
      y,
      z,
      radius: 1.75,
      hp: isIron ? 80 : 60,
      maxHp: isIron ? 80 : 60,
      respawnTimer: 0,
      mesh,
      colliderRadius: 0.98 * scale,
      colliderHeight: 1.85 * scale,
    });
    rockIdx++;
  }

  // Spawn 140 Berry Bushes
  let bushIdx = 0;
  for (let attempt = 0; attempt < 720 && bushIdx < 140; attempt++) {
    const angle = rand() * Math.PI * 2;
    const radius = 16 + Math.sqrt(rand()) * (ISLAND_RADIUS - 48);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getTerrainHeight(x, z);
    if (y < 2.1 || y > 24 || isFreshWaterAt(x, z) || isNearLandmark(x, z)) continue;

    const mesh = createBerryBush(x, z);
    scene.add(mesh);
    resourceNodes.push({
      id: `berry_${bushIdx}`,
      kind: 'berry',
      x,
      y,
      z,
      radius: 1.4,
      hp: 20,
      maxHp: 20,
      respawnTimer: 0,
      mesh,
      colliderRadius: 0.42,
      colliderHeight: 0.8,
    });
    bushIdx++;
  }

  // Spawn 85 Edible & Poisonous Mushroom Patches in Jungle
  const mushroomCapMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
  const poisonCapMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.55, emissive: 0x4c0519, emissiveIntensity: 0.35 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });
  const spotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });

  const createMushroomPatch = (x: number, z: number, toxic: boolean): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, getTerrainHeight(x, z), z);
    for (let i = 0; i < 3; i++) {
      const ox = (i - 1) * 0.22;
      const oz = (i % 2 === 0 ? 1 : -1) * 0.14;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.24, 6), stemMat);
      stem.position.set(ox, 0.12, oz);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), toxic ? poisonCapMat : mushroomCapMat);
      cap.position.set(ox, 0.22, oz);
      g.add(stem, cap);
      if (toxic) {
        const sp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 5, 5), spotMat);
        sp.position.set(ox + 0.06, 0.34, oz + 0.04);
        g.add(sp);
      }
    }
    return g;
  };

  let mushIdx = 0;
  for (let attempt = 0; attempt < 600 && mushIdx < 85; attempt++) {
    const angle = rand() * Math.PI * 2;
    const radius = 18 + Math.sqrt(rand()) * (ISLAND_RADIUS - 48);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getTerrainHeight(x, z);
    if (y < 2.6 || y > 25 || isFreshWaterAt(x, z) || isNearLandmark(x, z)) continue;
    const toxic = mushIdx % 3 === 1;
    const mesh = createMushroomPatch(x, z, toxic);
    scene.add(mesh);
    resourceNodes.push({
      id: `mush_${mushIdx}`,
      kind: toxic ? 'poison_mushroom' : 'mushroom',
      x,
      y,
      z,
      radius: 1.2,
      hp: 10,
      maxHp: 10,
      respawnTimer: 0,
      mesh,
      colliderRadius: 0.12,
      colliderHeight: 0.3,
    });
    mushIdx++;
  }

  // Spawn 65 Wild Apple Clusters & Beach Coconuts
  const appleMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const cocoMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });

  let fruitIdx = 0;
  for (let attempt = 0; attempt < 550 && fruitIdx < 65; attempt++) {
    const angle = rand() * Math.PI * 2;
    const radius = 20 + Math.sqrt(rand()) * (ISLAND_RADIUS - 44);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getTerrainHeight(x, z);
    if (y < 1.0 || y > 20 || isFreshWaterAt(x, z) || isNearLandmark(x, z)) continue;
    const isCoco = y < 3.0;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(isCoco ? 0.19 : 0.13, 7, 7),
        isCoco ? cocoMat : appleMat
      );
      m.position.set((i - 0.5) * 0.34, isCoco ? 0.18 : 0.13, (i % 2) * 0.18);
      g.add(m);
    }
    scene.add(g);
    resourceNodes.push({
      id: `fruit_${fruitIdx}`,
      kind: isCoco ? 'coconut' : 'apple',
      x,
      y,
      z,
      radius: 1.2,
      hp: 10,
      maxHp: 10,
      respawnTimer: 0,
      mesh: g,
      colliderRadius: 0.12,
      colliderHeight: 0.3,
    });
    fruitIdx++;
  }

  // Spawn 26 Fish Schools in Emerald Lagoon & River Shallows
  const fishMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.35 });
  const fishSpots: [number, number][] = [
    [-140, 96], [-165, 84], [-182, 112], [-134, 122], [-156, 134],
    [-148, 70], [-188, 92], [-172, 146], [-196, 128], [-126, 102],
    [-178, 175], [-192, 210], [-208, 255], [-215, 295], [-210, 335],
    [-228, 375], [-252, 415], [-276, 455], [-292, 495], [-302, 535],
    [-152, 114], [-198, 106], [-165, 62], [-136, 82], [-222, 320], [-265, 435],
  ];
  fishSpots.forEach(([fx, fz], idx) => {
    const g = new THREE.Group();
    g.position.set(fx, -0.22, fz);
    for (let i = 0; i < 2; i++) {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.28, 4, 6), fishMat);
      body.rotation.x = Math.PI / 2;
      body.position.set(i * 0.28, 0, i * 0.18);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 4), fishMat);
      tail.rotation.x = -Math.PI / 2;
      tail.position.set(i * 0.28, 0, i * 0.18 - 0.22);
      g.add(body, tail);
    }
    scene.add(g);
    resourceNodes.push({
      id: `fish_${idx}`,
      kind: 'fish',
      x: fx,
      y: -0.22,
      z: fz,
      radius: 1.5,
      hp: 10,
      maxHp: 10,
      respawnTimer: 0,
      mesh: g,
      colliderRadius: 0.08,
      colliderHeight: 0.2,
    });
  });

  // ==========================================================
  // 7. DENSE GPU WIND-ANIMATED CURVED 7-BLADE GRASS FIELD (42,000 clumps, 1 draw call + GPU range cull)
  // ==========================================================
  const grassCount = 42000;
  // Build sculpted 7-blade curved tuft (3 vertical segments per blade with natural outward arch & root-to-tip gradient)
  const tuftPositions: number[] = [];
  const tuftNormals: number[] = [];
  const tuftUvs: number[] = [];
  const tuftIndices: number[] = [];
  let gVert = 0;

  const bladeDefs = [
    { ang: 0.0, r: 0.03, bend: 0.16, h: 0.98, w: 0.068 },
    { ang: 0.92, r: 0.11, bend: 0.25, h: 0.88, w: 0.062 },
    { ang: 1.88, r: 0.12, bend: 0.27, h: 0.82, w: 0.06 },
    { ang: 2.78, r: 0.09, bend: 0.22, h: 0.94, w: 0.064 },
    { ang: 3.68, r: 0.13, bend: 0.29, h: 0.76, w: 0.058 },
    { ang: 4.58, r: 0.1, bend: 0.24, h: 0.9, w: 0.062 },
    { ang: 5.45, r: 0.14, bend: 0.31, h: 0.72, w: 0.056 },
  ];

  for (const bd of bladeDefs) {
    const dirX = Math.cos(bd.ang);
    const dirZ = Math.sin(bd.ang);
    const perpX = -dirZ;
    const perpZ = dirX;
    const bx = dirX * bd.r;
    const bz = dirZ * bd.r;

    const segs = 3;
    const rowStart = gVert;
    for (let s = 0; s < segs; s++) {
      const t = s / segs;
      const arch = t * t * bd.bend;
      const hw = bd.w * (1 - t * 0.72);
      const y = t * bd.h;
      const cx = bx + dirX * arch;
      const cz = bz + dirZ * arch;

      tuftPositions.push(cx - perpX * hw, y, cz - perpZ * hw);
      tuftPositions.push(cx + perpX * hw, y, cz + perpZ * hw);

      const ny = 0.86;
      const nr = 0.45;
      tuftNormals.push(dirX * nr, ny, dirZ * nr, dirX * nr, ny, dirZ * nr);
      tuftUvs.push(0, t, 1, t);
      gVert += 2;
    }

    // Pointed blade tip
    const tipX = bx + dirX * bd.bend * 1.18;
    const tipZ = bz + dirZ * bd.bend * 1.18;
    tuftPositions.push(tipX, bd.h, tipZ);
    tuftNormals.push(dirX * 0.52, 0.85, dirZ * 0.52);
    tuftUvs.push(0.5, 1.0);
    const tipIdx = gVert;
    gVert += 1;

    for (let s = 0; s < segs - 1; s++) {
      const i0 = rowStart + s * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      tuftIndices.push(i0, i1, i2, i1, i3, i2);
    }
    const lastL = rowStart + (segs - 1) * 2;
    tuftIndices.push(lastL, lastL + 1, tipIdx);
  }

  const grassGeo = new THREE.BufferGeometry();
  grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(tuftPositions, 3));
  grassGeo.setAttribute('normal', new THREE.Float32BufferAttribute(tuftNormals, 3));
  grassGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tuftUvs, 2));
  grassGeo.setIndex(tuftIndices);

  const grassMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  grassMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uWindStrength = { value: 1.0 };
    shader.uniforms.uPlayerPos = { value: new THREE.Vector3(0, 0, 480) };
    grassMaterial.userData.shader = shader;

    shader.vertexShader =
      `
      uniform float uTime;
      uniform float uWindStrength;
      uniform vec3 uPlayerPos;
      varying float vBladeTip;
      ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float tipFactor = clamp(position.y / 0.98, 0.0, 1.0);
        vBladeTip = tipFactor;
        #ifdef USE_INSTANCING
          vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float phase = instWorld.x * 0.28 + instWorld.z * 0.24;
          vec2 toGrass = instWorld.xz - uPlayerPos.xz;
        #else
          float phase = position.x;
          vec2 toGrass = vec2(99.0);
        #endif
        float pDistSq = dot(toGrass, toGrass);
        // GPU vertex-stage distance fade & collapse beyond 145m to preserve Android FPS across 2000m island
        if (pDistSq > 21025.0) {
          transformed = vec3(0.0);
        } else {
          float distFade = 1.0 - smoothstep(13225.0, 21025.0, pDistSq);
          transformed *= distFade;
          float sway = (sin(uTime * 2.4 + phase) + cos(uTime * 1.45 + phase * 0.55) * 0.45) * 0.16 * tipFactor * tipFactor * uWindStrength;
          transformed.x += sway;
          transformed.z += cos(uTime * 1.95 + phase * 1.25) * 0.11 * tipFactor * tipFactor * uWindStrength;

          // Subtle physical parting when player walks through grass
          if (pDistSq < 2.25) {
            float pDist = max(0.08, sqrt(pDistSq));
            float push = (1.0 - pDist / 1.5) * 0.42 * tipFactor;
            transformed.x += (toGrass.x / pDist) * push;
            transformed.z += (toGrass.y / pDist) * push;
            transformed.y -= push * 0.22;
          }
        }
        `
      );

    shader.fragmentShader =
      `varying float vBladeTip;\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        // Rich soil-root AO transitioning to sunlit translucent green-gold blade tips
        float tipShade = mix(0.42, 1.28, pow(vBladeTip, 0.72));
        diffuseColor.rgb *= tipShade;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, 1.15, 0.78), vBladeTip * 0.35);
        `
      );
  };

  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMaterial, grassCount);
  const dummy = new THREE.Object3D();
  const cGrass = new THREE.Color();

  let gPlaced = 0;
  for (let attempt = 0; attempt < 115000 && gPlaced < grassCount; attempt++) {
    const angle = rand() * Math.PI * 2;
    const radius = Math.sqrt(rand()) * (ISLAND_RADIUS - 36);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getTerrainHeight(x, z);
    if (y < 2.05 || y > 24.5 || isFreshWaterAt(x, z)) continue;
    // Skip steep rocky cliffs so grass sits naturally on slopes and meadows
    const slopeEst =
      Math.abs(getTerrainHeight(x + 1.2, z) - y) + Math.abs(getTerrainHeight(x, z + 1.2) - y);
    if (slopeEst > 1.15) continue;

    const dw = getDesertWeight(x, z);
    if (dw > 0.64) continue;
    if (dw > 0.36 && rand() < (dw - 0.36) * 2.2) continue;

    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI * 2, (rand() - 0.5) * 0.22);
    const sx = 0.78 + rand() * 0.85;
    const sy = 0.65 + rand() * 0.72;
    dummy.scale.set(sx, sy, sx);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gPlaced, dummy.matrix);

    // Rich emerald-meadow, rainforest moss, and golden-savanna desert-edge color variation
    const hue = 0.275 - dw * 0.13 + (rand() - 0.5) * 0.055;
    const sat = 0.56 - dw * 0.12 + rand() * 0.14;
    const lit = 0.28 + rand() * 0.17;
    cGrass.setHSL(hue, sat, lit);
    grassMesh.setColorAt(gPlaced, cGrass);
    gPlaced++;
  }
  grassMesh.count = gPlaced;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  grassMesh.receiveShadow = true;
  scene.add(grassMesh);

  // ==========================================================
  // 7b. TALL WILDGRASS, MEADOW FLOWERS & SAVANNA REEDS (8,500 clumps, 1 draw call)
  // ==========================================================
  const tallGrassCount = 8500;
  const tallGrassGeo = (() => {
    const planes: THREE.PlaneGeometry[] = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI;
      const p = new THREE.PlaneGeometry(1.05, 1.18, 1, 3);
      const pPos = p.attributes.position;
      for (let i = 0; i < pPos.count; i++) {
        const py = pPos.getY(i) + 0.59;
        const bend = Math.pow(Math.max(0, py / 1.18), 1.6) * 0.14;
        pPos.setZ(i, bend);
      }
      p.translate(0, 0.54, 0);
      p.rotateY(a);
      p.computeVertexNormals();
      planes.push(p);
    }
    return mergePlanes(planes);
  })();

  const tallGrassMat = new THREE.MeshStandardMaterial({
    map: tex.grassTuft,
    color: 0xffffff,
    alphaTest: 0.36,
    roughness: 0.76,
    side: THREE.DoubleSide,
  });
  applyFoliageWindShader(tallGrassMat, 0.14);
  foliageMaterials.push(tallGrassMat);

  const tallGrassMesh = new THREE.InstancedMesh(tallGrassGeo, tallGrassMat, tallGrassCount);
  let tgPlaced = 0;
  for (let attempt = 0; attempt < 28000 && tgPlaced < tallGrassCount; attempt++) {
    const angle = rand() * Math.PI * 2;
    const radius = 12 + Math.sqrt(rand()) * (ISLAND_RADIUS - 42);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getTerrainHeight(x, z);
    if (y < 2.15 || y > 22.5 || isFreshWaterAt(x, z) || isNearLandmark(x, z)) continue;
    const dw = getDesertWeight(x, z);
    if (dw > 0.72) continue;

    dummy.position.set(x, y - 0.05, z);
    dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
    const ts = 0.74 + rand() * 0.68;
    dummy.scale.set(ts, ts * (0.85 + rand() * 0.45), ts);
    dummy.updateMatrix();
    tallGrassMesh.setMatrixAt(tgPlaced, dummy.matrix);
    cGrass.setHSL(0.26 - dw * 0.15 + (rand() - 0.5) * 0.05, 0.55 - dw * 0.14, 0.42 + rand() * 0.16);
    tallGrassMesh.setColorAt(tgPlaced, cGrass);
    tgPlaced++;
  }
  tallGrassMesh.count = tgPlaced;
  tallGrassMesh.instanceMatrix.needsUpdate = true;
  if (tallGrassMesh.instanceColor) tallGrassMesh.instanceColor.needsUpdate = true;
  tallGrassMesh.computeBoundingSphere();
  tallGrassMesh.receiveShadow = true;
  scene.add(tallGrassMesh);

  // ==========================================================
  // 8. INSTANCED FOREST SWORD FERNS (2,800 lush ferns, 1 draw call)
  // ==========================================================
  const fernCount = 2800;
  const fernGeo = (() => {
    const pos: number[] = [];
    const norm: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    let vOff = 0;
    for (let f = 0; f < 4; f++) {
      const a = (f / 4) * Math.PI * 2 + 0.2;
      const p = new THREE.PlaneGeometry(0.68, 0.98, 1, 3);
      p.translate(0, 0.48, 0);
      p.rotateX(0.62);
      p.rotateY(a);
      p.computeVertexNormals();
      const gPos = p.attributes.position.array as Float32Array;
      const gNorm = p.attributes.normal.array as Float32Array;
      const gUv = p.attributes.uv.array as Float32Array;
      const gIdx = p.index!.array;
      for (let i = 0; i < gPos.length; i++) pos.push(gPos[i]);
      for (let i = 0; i < gNorm.length; i++) norm.push(gNorm[i]);
      for (let i = 0; i < gUv.length; i++) uv.push(gUv[i]);
      for (let i = 0; i < gIdx.length; i++) idx.push(gIdx[i] + vOff);
      vOff += p.attributes.position.count;
      p.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  })();

  const fernMat = new THREE.MeshStandardMaterial({
    map: tex.fern,
    color: 0x4fb348,
    alphaTest: 0.36,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  applyFoliageWindShader(fernMat, 0.09);
  foliageMaterials.push(fernMat);

  const fernMesh = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
  let fPlaced = 0;
  for (let attempt = 0; attempt < 9500 && fPlaced < fernCount; attempt++) {
    const angle = rand() * Math.PI * 2;
    const radius = 16 + Math.sqrt(rand()) * (ISLAND_RADIUS - 42);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getTerrainHeight(x, z);
    if (y < 2.5 || y > 24 || isFreshWaterAt(x, z) || isNearLandmark(x, z) || getDesertWeight(x, z) > 0.45) continue;
    dummy.position.set(x, y - 0.02, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const fs = 0.8 + rand() * 0.78;
    dummy.scale.setScalar(fs);
    dummy.updateMatrix();
    fernMesh.setMatrixAt(fPlaced, dummy.matrix);
    cGrass.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.55, 0.38 + rand() * 0.14);
    fernMesh.setColorAt(fPlaced, cGrass);
    fPlaced++;
  }
  fernMesh.count = fPlaced;
  fernMesh.instanceMatrix.needsUpdate = true;
  if (fernMesh.instanceColor) fernMesh.instanceColor.needsUpdate = true;
  fernMesh.computeBoundingSphere();
  fernMesh.receiveShadow = true;
  scene.add(fernMesh);

  // ==========================================================
  // 9. INSTANCED TROPICAL BROADLEAF JUNGLE UNDERSTORY (1,600 plants, 1 draw call)
  // ==========================================================
  const understoryCount = 1600;
  const understoryGeo = (() => {
    const planes: THREE.PlaneGeometry[] = [];
    for (let f = 0; f < 3; f++) {
      const a = (f / 3) * Math.PI * 2 + 0.15;
      const p = new THREE.PlaneGeometry(1.55, 1.65, 2, 2);
      const pPos = p.attributes.position;
      for (let i = 0; i < pPos.count; i++) {
        const px = pPos.getX(i);
        const py = pPos.getY(i);
        pPos.setZ(i, -0.18 * (px * px + (py + 0.5) * 0.25));
      }
      p.translate(0, 0.78, 0);
      p.rotateX(0.36);
      p.rotateY(a);
      p.computeVertexNormals();
      planes.push(p);
    }
    return mergePlanes(planes);
  })();

  const understoryMat = new THREE.MeshStandardMaterial({
    map: tex.leafSprayBroad,
    color: 0x4eb548,
    alphaTest: 0.4,
    roughness: 0.74,
    side: THREE.DoubleSide,
  });
  applyFoliageWindShader(understoryMat, 0.11);
  foliageMaterials.push(understoryMat);

  const understoryMesh = new THREE.InstancedMesh(understoryGeo, understoryMat, understoryCount);
  let uPlaced = 0;
  for (let attempt = 0; attempt < 6200 && uPlaced < understoryCount; attempt++) {
    const angle = rand() * Math.PI * 2;
    const radius = 18 + Math.sqrt(rand()) * (ISLAND_RADIUS - 44);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getTerrainHeight(x, z);
    if (y < 2.8 || y > 24 || isFreshWaterAt(x, z) || isNearLandmark(x, z) || getDesertWeight(x, z) > 0.42) continue;
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const us = 0.72 + rand() * 0.72;
    dummy.scale.set(us, us * (0.85 + rand() * 0.4), us);
    dummy.updateMatrix();
    understoryMesh.setMatrixAt(uPlaced, dummy.matrix);
    cGrass.setHSL(0.28 + (rand() - 0.5) * 0.06, 0.58, 0.34 + rand() * 0.14);
    understoryMesh.setColorAt(uPlaced, cGrass);
    uPlaced++;
  }
  understoryMesh.count = uPlaced;
  understoryMesh.instanceMatrix.needsUpdate = true;
  if (understoryMesh.instanceColor) understoryMesh.instanceColor.needsUpdate = true;
  understoryMesh.computeBoundingSphere();
  understoryMesh.receiveShadow = true;
  scene.add(understoryMesh);

  return {
    resourceNodes,
    lootCrates,
    ladders,
    questNodes,
    abandonedHouses,
    staticColliders,
    staticBoxes,
    walkablePlatforms,
    grassMesh,
    tallGrassMesh,
    fernMesh,
    understoryMesh,
    grassMaterial,
    foliageMaterials,
    lodGroups,
    maxGrassCount: gPlaced,
    maxTallGrassCount: tgPlaced,
    maxFernCount: fPlaced,
    maxUnderstoryCount: uPlaced,
  };
}

export function createDroppedResourceMesh(itemId: string, tex: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  if (itemId === 'wood') {
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.72, 7),
      new THREE.MeshStandardMaterial({ map: tex.bark, color: 0x7c4f2b, roughness: 0.9 })
    );
    log.rotation.z = Math.PI / 2;
    log.position.y = 0.16;
    g.add(log);
  } else if (itemId === 'stone' || itemId === 'iron') {
    const chunk = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({
        map: itemId === 'iron' ? tex.metal : tex.stone,
        color: itemId === 'iron' ? 0x94a3b8 : 0x78808a,
        roughness: itemId === 'iron' ? 0.38 : 0.88,
        metalness: itemId === 'iron' ? 0.72 : 0.08,
      })
    );
    chunk.position.y = 0.2;
    g.add(chunk);
  } else if (itemId === 'coconut') {
    const coco = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 7, 7),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 })
    );
    coco.position.y = 0.2;
    g.add(coco);
  } else {
    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.22),
      new THREE.MeshStandardMaterial({ map: tex.foliage, color: 0x4ade80, roughness: 0.8 })
    );
    leaf.position.y = 0.14;
    g.add(leaf);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}
