import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export const WORLD_SIZE = 2000;
export const ISLAND_RADIUS = 820;
export const WATER_LEVEL = 0.0;

export interface LandmarkPoint {
  id: string;
  name: string;
  x: number;
  z: number;
  kind: 'crash' | 'village' | 'military' | 'cave' | 'temple' | 'lake' | 'summit';
}

export const LANDMARKS: LandmarkPoint[] = [
  { id: 'crash', name: 'Flight 404 Crash Site', x: 0, z: 480, kind: 'crash' },
  { id: 'lake', name: 'Emerald Lagoon', x: -160, z: 106, kind: 'lake' },
  { id: 'village', name: 'Abandoned Village', x: -296, z: -168, kind: 'village' },
  { id: 'military', name: 'Blackwater Military Camp', x: 356, z: 236, kind: 'military' },
  { id: 'cave', name: 'Crystal Cavern', x: 326, z: -288, kind: 'cave' },
  { id: 'temple', name: 'Sunken Monolith', x: -60, z: -410, kind: 'temple' },
  { id: 'summit', name: 'Signal Peak', x: 22, z: -68, kind: 'summit' },
];

function hash2(ix: number, iz: number): number {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * smoothNoise(x * freq, z * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getTerrainHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const angle = Math.atan2(z, x);

  const coastNoise = Math.sin(angle * 3.0 + 0.5) * 48 + Math.cos(angle * 5.0 - 1.1) * 32;
  const effectiveRadius = ISLAND_RADIUS + coastNoise;

  const radial = Math.max(0, 1 - dist / effectiveRadius);
  const islandMask = smoothstep(0.0, 0.34, radial);
  const oceanDepth = -11.5 * (1 - islandMask);

  const baseHills = (fbm(x * 0.0036 + 12.3, z * 0.0036 - 7.1, 4) - 0.32) * 32;
  const microDetail = (fbm(x * 0.017 - 4.1, z * 0.017 + 9.2, 2) - 0.5) * 4.2;

  const summitDist = Math.hypot(x - 22, z + 68);
  const mountain = Math.max(0, 1 - summitDist / 230);
  const mountainHeight = Math.pow(mountain, 1.8) * 58;

  const ridgeDist = Math.hypot(x + 360, z + 45);
  const westRidge = Math.pow(Math.max(0, 1 - ridgeDist / 185), 1.7) * 28;

  let h = oceanDepth + islandMask * (3.4 + Math.max(0, baseHills) + microDetail + mountainHeight + westRidge);

  const lakeDist = Math.hypot(x + 160, z - 106);
  if (lakeDist < 96) {
    const lakeFactor = 1 - smoothstep(36, 96, lakeDist);
    h = THREE.MathUtils.lerp(h, -1.8, lakeFactor);
  }
  const riverT = Math.max(0, Math.min(1, (z - 106) / 460));
  const riverCenterX = -160 - riverT * 145 + Math.sin(riverT * Math.PI * 2) * 28;
  const riverDist = Math.abs(x - riverCenterX);
  if (z >= 96 && z <= 590 && riverDist < 34) {
    const riverFactor = 1 - smoothstep(14, 34, riverDist);
    h = THREE.MathUtils.lerp(h, -1.2, riverFactor * 0.9);
  }

  const crashDist = Math.hypot(x, z - 480);
  if (crashDist < 60) {
    h = THREE.MathUtils.lerp(h, 1.8, 1 - smoothstep(26, 60, crashDist));
  }
  const milDist = Math.hypot(x - 356, z - 236);
  if (milDist < 78) {
    h = THREE.MathUtils.lerp(h, 6.2, 1 - smoothstep(42, 78, milDist));
  }
  const vilDist = Math.hypot(x + 296, z + 168);
  if (vilDist < 72) {
    h = THREE.MathUtils.lerp(h, 5.4, 1 - smoothstep(38, 72, vilDist));
  }
  const caveDist = Math.hypot(x - 326, z + 288);
  if (caveDist < 62) {
    h = THREE.MathUtils.lerp(h, 7.0, 1 - smoothstep(30, 62, caveDist));
  }
  const templeDist = Math.hypot(x + 60, z + 410);
  if (templeDist < 58) {
    h = THREE.MathUtils.lerp(h, 5.8, 1 - smoothstep(28, 58, templeDist));
  }

  return h;
}

export function isFreshWaterAt(x: number, z: number): boolean {
  const lakeDist = Math.hypot(x + 160, z - 106);
  if (lakeDist < 76) return true;
  const riverT = Math.max(0, Math.min(1, (z - 106) / 460));
  const riverCenterX = -160 - riverT * 145 + Math.sin(riverT * Math.PI * 2) * 28;
  return z >= 100 && z <= 575 && Math.abs(x - riverCenterX) < 24;
}

/** Returns 0..1 weight for the Eastern/Northeastern Sun-Scorched Desert biome */
export function getDesertWeight(x: number, z: number): number {
  // Primary arid dune basin centered east-northeast (+X, slight -Z), clear of Emerald Lagoon (-160,106) and Crash Beach (0,480)
  const dx = (x - 375) / 235;
  const dz = (z + 65) / 265;
  const radial = Math.hypot(dx, dz);
  const warp =
    Math.sin(x * 0.013 + 0.8) * 0.16 +
    Math.cos(z * 0.012 - 1.1) * 0.16;
  return 1 - smoothstep(0.58, 1.08, radial + warp);
}

export function getBiomeAt(x: number, z: number): string {
  const h = getTerrainHeight(x, z);
  if (Math.hypot(x - 326, z + 288) < 48) return 'Crystal Cavern';
  if (Math.hypot(x - 356, z - 236) < 68) return 'Military Outpost';
  if (Math.hypot(x + 296, z + 168) < 64) return 'Abandoned Village';
  if (Math.hypot(x, z - 480) < 56) return 'Crash Beach';
  if (Math.hypot(x + 60, z + 410) < 52) return 'Sunken Monolith';
  if (isFreshWaterAt(x, z)) return 'Emerald Lagoon';
  if (h < WATER_LEVEL - 0.1) return 'Coastal Waters';
  if (h < 2.2) return 'Sandy Shore';
  if (h > 25) return 'Volcanic Highlands';
  if (getDesertWeight(x, z) > 0.52) return 'Sun-Scorched Desert';
  if (h > 6.5) return 'Dense Rainforest';
  return 'Tropical Jungle';
}

export function buildTerrainMesh(tex: ProceduralTextureSet): {
  terrain: THREE.Mesh;
  terrainMaterial: THREE.MeshStandardMaterial;
  water: THREE.Mesh;
  waterMaterial: THREE.MeshStandardMaterial;
} {
  const segments = 280;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getTerrainHeight(x, z));
  }
  geo.computeVertexNormals();

  // Phase 3 Multi-biome PBR Terrain with Triplanar Cliffs, 3-Scale Anti-Tiling Detail, Wet Shoreline & AO
  const terrainMaterial = new THREE.MeshStandardMaterial({
    map: tex.grass,
    bumpMap: tex.surfaceBump,
    bumpScale: 0.22,
    roughness: 0.85,
    metalness: 0.04,
  });

  terrainMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uSandMap = { value: tex.sand };
    shader.uniforms.uSoilMap = { value: tex.soil };
    shader.uniforms.uStoneMap = { value: tex.stone };
    shader.uniforms.uForestMap = { value: tex.forestFloor };
    shader.uniforms.uDesertMap = { value: tex.desert };

    shader.vertexShader =
      `
      varying vec3 vTerrainWorldPos;
      varying vec3 vTerrainWorldNormal;
      varying float vTerrainSlope;
      ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrainWorldNormal = normalize(mat3(modelMatrix) * normal);
        vTerrainSlope = 1.0 - clamp(vTerrainWorldNormal.y, 0.0, 1.0);
        `
      );

    shader.fragmentShader =
      `
      uniform sampler2D uSandMap;
      uniform sampler2D uSoilMap;
      uniform sampler2D uStoneMap;
      uniform sampler2D uForestMap;
      uniform sampler2D uDesertMap;
      varying vec3 vTerrainWorldPos;
      varying vec3 vTerrainWorldNormal;
      varying float vTerrainSlope;
      ` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        vec2 microUv = vTerrainWorldPos.xz * 0.145;
        vec2 worldUv = vTerrainWorldPos.xz * 0.056;
        // Rotated macro sampling eliminates visible grid repetition
        vec2 macroUv = vec2(
          vTerrainWorldPos.x * 0.017 - vTerrainWorldPos.z * 0.012,
          vTerrainWorldPos.x * 0.012 + vTerrainWorldPos.z * 0.017
        ) + vec2(0.37, 0.71);

        // 3-scale Lush Grass blending (crisp foot-level blades + organic meadow blotches)
        vec3 grassMicro = texture2D(map, microUv).rgb;
        vec3 grassMid = texture2D(map, worldUv).rgb;
        vec3 grassMacro = texture2D(map, macroUv).rgb;
        float meadowVar = 0.5 + 0.5 * sin(vTerrainWorldPos.x * 0.032 + 0.6) * cos(vTerrainWorldPos.z * 0.028 - 0.9);
        vec3 grassCol = mix(mix(grassMid, grassMicro, 0.42), grassMacro, 0.28);
        grassCol *= mix(vec3(0.94, 1.04, 0.88), vec3(1.12, 1.16, 0.92), meadowVar);

        // Moisture richness near Emerald Lagoon (-160, 106)
        float lagoonDist = length(vTerrainWorldPos.xz - vec2(-160.0, 106.0));
        float moistureBoost = 1.0 - smoothstep(60.0, 175.0, lagoonDist);
        grassCol = mix(grassCol, grassCol * vec3(0.88, 1.18, 0.9), moistureBoost * 0.55);

        vec3 forestCol = mix(
          mix(texture2D(uForestMap, worldUv * 1.18).rgb, texture2D(uForestMap, microUv * 0.85).rgb, 0.35),
          texture2D(uForestMap, macroUv * 1.2).rgb,
          0.26
        );
        vec3 soilCol = mix(
          texture2D(uSoilMap, worldUv * 1.15).rgb,
          texture2D(uSoilMap, microUv * 0.95).rgb,
          0.38
        );
        vec3 sandCol = mix(
          texture2D(uSandMap, worldUv).rgb,
          texture2D(uSandMap, microUv * 0.9).rgb,
          0.36
        );
        vec3 desertCol = mix(
          mix(texture2D(uDesertMap, worldUv * 0.95).rgb, texture2D(uDesertMap, microUv * 0.75).rgb, 0.34),
          texture2D(uDesertMap, macroUv * 0.85).rgb,
          0.32
        );

        // Triplanar stone projection so steep cliffs stay crisp without UV stretching
        vec3 triW = abs(vTerrainWorldNormal);
        triW = pow(triW, vec3(3.0));
        triW /= max(0.001, triW.x + triW.y + triW.z);
        vec3 stoneX = texture2D(uStoneMap, vTerrainWorldPos.zy * 0.068).rgb;
        vec3 stoneY = texture2D(uStoneMap, worldUv * 0.92).rgb;
        vec3 stoneZ = texture2D(uStoneMap, vTerrainWorldPos.xy * 0.068).rgb;
        vec3 rawStone = stoneX * triW.x + stoneY * triW.y + stoneZ * triW.z;

        // Forest interior mask (mossy leaf-litter under lush jungle/hillside elevations)
        float forestNoise = 0.5 + 0.5 * sin(vTerrainWorldPos.x * 0.018 + 0.4) * cos(vTerrainWorldPos.z * 0.017 - 0.7);
        float forestElev = smoothstep(3.4, 7.2, vTerrainWorldPos.y) * (1.0 - smoothstep(22.0, 32.0, vTerrainWorldPos.y));
        float forestMask = clamp(forestElev * (0.48 + forestNoise * 0.52), 0.0, 0.9);

        // Eastern/Northeastern Sun-Scorched Desert biome mask (smooth organic transition)
        vec2 dCoord = vec2((vTerrainWorldPos.x - 375.0) / 235.0, (vTerrainWorldPos.z + 65.0) / 265.0);
        float dWarp = sin(vTerrainWorldPos.x * 0.013 + 0.8) * 0.16 + cos(vTerrainWorldPos.z * 0.012 - 1.1) * 0.16;
        float desertZone = 1.0 - smoothstep(0.58, 1.08, length(dCoord) + dWarp);
        float desertMask = clamp(desertZone * smoothstep(1.2, 3.0, vTerrainWorldPos.y) * (1.0 - smoothstep(24.0, 32.0, vTerrainWorldPos.y)), 0.0, 0.98);

        float sandMask = 1.0 - smoothstep(1.3, 2.9, vTerrainWorldPos.y);
        float soilPatch = 0.5 + 0.5 * sin(vTerrainWorldPos.x * 0.04) * cos(vTerrainWorldPos.z * 0.04 + 1.2);
        float soilSlope = smoothstep(0.08, 0.22, vTerrainSlope) * (1.0 - smoothstep(0.24, 0.42, vTerrainSlope));
        float soilMask = clamp(max(soilPatch * 0.36, soilSlope * 0.82) * (1.0 - sandMask) * (1.0 - desertMask * 0.82), 0.0, 0.8);

        float stoneElevMask = smoothstep(24.0, 36.0, vTerrainWorldPos.y);
        float stoneSlopeMask = smoothstep(0.22, 0.4, vTerrainSlope);
        float stoneMask = clamp(max(stoneElevMask, stoneSlopeMask), 0.0, 1.0);
        // Warm sandstone cliffs inside the desert zone vs volcanic slate elsewhere
        vec3 stoneCol = mix(rawStone, rawStone * vec3(1.24, 0.96, 0.7), desertZone * 0.8);

        // Wet shoreline sand darkening near waterline
        float wetShore = 1.0 - smoothstep(-0.35, 0.7, vTerrainWorldPos.y);
        sandCol *= mix(1.0, 0.6, wetShore * 0.88);

        vec3 blended = mix(grassCol, forestCol, forestMask);
        blended = mix(blended, soilCol, soilMask);
        blended = mix(blended, desertCol, desertMask);
        blended = mix(blended, sandCol, sandMask);
        blended = mix(blended, stoneCol, stoneMask);

        // Micro-relief contrast & slope Ambient Occlusion approximation
        float microContrast = mix(0.92, 1.08, fract(sin(dot(floor(vTerrainWorldPos.xz * 2.5), vec2(12.9898, 78.233))) * 43758.5453) * 0.35 + 0.35);
        float aoCrevice = 1.0 - smoothstep(0.18, 0.72, vTerrainSlope) * 0.32;
        float valleyAO = mix(0.86, 1.02, smoothstep(0.2, 7.5, vTerrainWorldPos.y));
        diffuseColor.rgb *= blended * microContrast * aoCrevice * valleyAO;
        `
      );
  };

  const terrain = new THREE.Mesh(geo, terrainMaterial);
  terrain.receiveShadow = true;
  terrain.name = 'IslandTerrain';

  // Phase 3 Animated Tropical Water with Shoreline Foam, Fresnel Sky Reflection & Player Ripples
  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE + 800, WORLD_SIZE + 800, 96, 96);
  waterGeo.rotateX(-Math.PI / 2);

  const waterMaterial = new THREE.MeshStandardMaterial({
    color: 0x1ca3b8,
    roughness: 0.08,
    metalness: 0.54,
    normalMap: tex.waterNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    transparent: true,
    opacity: 0.84,
  });

  waterMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uPlayerPos = { value: new THREE.Vector3(0, 0, 480) };
    waterMaterial.userData.shader = shader;

    shader.vertexShader =
      `
      uniform float uTime;
      varying vec3 vWaterWorldPos;
      ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec4 wPos = modelMatrix * vec4(transformed, 1.0);
        float wave1 = sin(wPos.x * 0.14 + uTime * 1.9) * cos(wPos.z * 0.12 + uTime * 1.4) * 0.16;
        float wave2 = sin(wPos.x * 0.34 - uTime * 2.3 + wPos.z * 0.28) * 0.07;
        transformed.y += wave1 + wave2;
        vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `
      );

    shader.fragmentShader =
      `
      uniform float uTime;
      uniform vec3 uPlayerPos;
      varying vec3 vWaterWorldPos;
      ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        float distFromCenter = length(vWaterWorldPos.xz);
        float shallowTint = 1.0 - smoothstep(560.0, 890.0, distFromCenter);
        vec3 turquoise = vec3(0.08, 0.66, 0.76);
        vec3 deepOcean = vec3(0.02, 0.22, 0.38);
        diffuseColor.rgb = mix(deepOcean, turquoise, shallowTint);

        // Coastal shoreline foam ring
        float shoreBand = smoothstep(755.0, 812.0, distFromCenter) * (1.0 - smoothstep(822.0, 855.0, distFromCenter));
        float foamWave = 0.5 + 0.5 * sin(distFromCenter * 0.65 - uTime * 3.2);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.98, 1.0), shoreBand * foamWave * 0.55);

        // Player wading water ripple rings
        float pDist = length(vWaterWorldPos.xz - uPlayerPos.xz);
        float inWater = 1.0 - smoothstep(-0.1, 0.55, uPlayerPos.y);
        if (pDist < 6.5 && inWater > 0.05) {
          float ripple = sin(pDist * 6.5 - uTime * 7.5);
          float fade = (1.0 - pDist / 6.5) * inWater;
          diffuseColor.rgb += vec3(0.28, 0.36, 0.42) * max(0.0, ripple) * fade * 0.7;
        }

        // Fresnel grazing sky reflection approximation
        vec3 viewDirW = normalize(cameraPosition - vWaterWorldPos);
        float fresnel = pow(1.0 - max(0.0, viewDirW.y), 3.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.85, 0.98), fresnel * 0.42);

        float shimmer = sin(vWaterWorldPos.x * 0.55 + uTime * 2.5) * cos(vWaterWorldPos.z * 0.55 - uTime * 2.1);
        diffuseColor.rgb += vec3(0.06, 0.11, 0.14) * max(0.0, shimmer);
        `
      );
  };

  const water = new THREE.Mesh(waterGeo, waterMaterial);
  water.position.y = WATER_LEVEL;
  water.receiveShadow = true;
  water.name = 'OceanWater';

  return { terrain, terrainMaterial, water, waterMaterial };
}
