import * as THREE from 'three';

export interface ProceduralTextureSet {
  grass: THREE.CanvasTexture;
  forestFloor: THREE.CanvasTexture;
  desert: THREE.CanvasTexture;
  soil: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  stoneBrick: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  mossyBark: THREE.CanvasTexture;
  palmBark: THREE.CanvasTexture;
  vineBark: THREE.CanvasTexture;
  foliage: THREE.CanvasTexture;
  leafSpray: THREE.CanvasTexture;
  leafSprayBroad: THREE.CanvasTexture;
  blossomSpray: THREE.CanvasTexture;
  palmFrond: THREE.CanvasTexture;
  fern: THREE.CanvasTexture;
  grassTuft: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  metal: THREE.CanvasTexture;
  militaryCrate: THREE.CanvasTexture;
  clothFabric: THREE.CanvasTexture;
  skinDetail: THREE.CanvasTexture;
  surfaceBump: THREE.DataTexture;
  waterNormal: THREE.DataTexture;
  dispose: () => void;
}

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. High-Res Lush Tropical Meadow Grass Terrain Texture (512x512)
  const [grassCanvas, gCtx] = makeCanvas(512);
  gCtx.fillStyle = '#31762f';
  gCtx.fillRect(0, 0, 512, 512);
  // Deep mossy/loam ground breakup
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 6 + Math.random() * 20;
    gCtx.fillStyle =
      i % 5 === 0
        ? 'rgba(24, 62, 22, 0.42)'
        : i % 3 === 0
          ? 'rgba(72, 134, 46, 0.32)'
          : i % 2 === 0
            ? 'rgba(116, 192, 68, 0.24)'
            : 'rgba(54, 88, 34, 0.26)';
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();
  }
  // Radial grass rosettes & clover clusters
  for (let i = 0; i < 320; i++) {
    const cx = Math.random() * 512;
    const cy = Math.random() * 512;
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2 + Math.random() * 0.5;
      const len = 6 + Math.random() * 9;
      gCtx.strokeStyle = b % 2 === 0 ? 'rgba(142, 218, 86, 0.45)' : 'rgba(34, 96, 32, 0.55)';
      gCtx.lineWidth = 1.6;
      gCtx.beginPath();
      gCtx.moveTo(cx, cy);
      gCtx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      gCtx.stroke();
    }
  }
  // Crisp dense multi-tone blade strokes & micro wildflower specks
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const h = 5 + Math.random() * 11;
    gCtx.strokeStyle =
      i % 6 === 0
        ? 'rgba(154, 226, 94, 0.72)'
        : i % 3 === 0
          ? 'rgba(30, 82, 28, 0.76)'
          : 'rgba(84, 168, 62, 0.65)';
    gCtx.lineWidth = 1.25;
    gCtx.beginPath();
    gCtx.moveTo(x, y);
    gCtx.lineTo(x + (Math.random() - 0.5) * 5.5, y - h);
    gCtx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    gCtx.fillStyle = i % 3 === 0 ? 'rgba(253, 224, 71, 0.72)' : 'rgba(248, 250, 252, 0.55)';
    gCtx.fillRect(Math.random() * 512, Math.random() * 512, 2.2, 2.2);
  }
  const grass = finalizeColorTexture(grassCanvas, 28, 28, aniso);

  // 1a. Dense Rainforest Moss & Fallen Leaf-Litter Forest Floor (512x512)
  const [forestCanvas, fCtx] = makeCanvas(512);
  fCtx.fillStyle = '#26401e';
  fCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1200; i++) {
    const fx = Math.random() * 512;
    const fy = Math.random() * 512;
    const fr = 8 + Math.random() * 22;
    fCtx.fillStyle =
      i % 4 === 0
        ? 'rgba(30, 66, 24, 0.46)'
        : i % 3 === 0
          ? 'rgba(66, 46, 24, 0.42)'
          : i % 2 === 0
            ? 'rgba(56, 114, 40, 0.34)'
            : 'rgba(20, 32, 14, 0.38)';
    fCtx.beginPath();
    fCtx.arc(fx, fy, fr, 0, Math.PI * 2);
    fCtx.fill();
  }
  for (let i = 0; i < 1650; i++) {
    const lx = Math.random() * 512;
    const ly = Math.random() * 512;
    fCtx.save();
    fCtx.translate(lx, ly);
    fCtx.rotate(Math.random() * Math.PI * 2);
    if (i % 5 === 0) {
      fCtx.strokeStyle = 'rgba(92, 62, 34, 0.72)';
      fCtx.lineWidth = 1.6;
      fCtx.beginPath();
      fCtx.moveTo(-9, 0);
      fCtx.lineTo(9, 1.8);
      fCtx.stroke();
    } else if (i % 7 === 0) {
      fCtx.fillStyle = 'rgba(104, 114, 124, 0.42)';
      fCtx.beginPath();
      fCtx.arc(0, 0, 2 + Math.random() * 2.5, 0, Math.PI * 2);
      fCtx.fill();
    } else {
      fCtx.fillStyle =
        i % 3 === 0
          ? 'rgba(136, 92, 42, 0.62)'
          : i % 2 === 0
            ? 'rgba(92, 126, 46, 0.56)'
            : 'rgba(164, 118, 56, 0.48)';
      const rx = 5 + Math.random() * 6;
      const ry = 2 + Math.random() * 3;
      fCtx.beginPath();
      fCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      fCtx.fill();
      fCtx.strokeStyle = 'rgba(48, 34, 18, 0.35)';
      fCtx.lineWidth = 0.7;
      fCtx.beginPath();
      fCtx.moveTo(-rx * 0.8, 0);
      fCtx.lineTo(rx * 0.8, 0);
      fCtx.stroke();
    }
    fCtx.restore();
  }
  const forestFloor = finalizeColorTexture(forestCanvas, 28, 28, aniso);

  // 1b. Rich Tropical Forest Soil, Roots & Loam Texture (512x512)
  const [soilCanvas, soCtx] = makeCanvas(512);
  soCtx.fillStyle = '#4a3524';
  soCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1100; i++) {
    const r = 5 + Math.random() * 17;
    soCtx.fillStyle =
      i % 4 === 0
        ? 'rgba(46, 30, 17, 0.46)'
        : i % 2 === 0
          ? 'rgba(102, 74, 46, 0.32)'
          : 'rgba(54, 72, 34, 0.2)';
    soCtx.beginPath();
    soCtx.arc(Math.random() * 512, Math.random() * 512, r, 0, Math.PI * 2);
    soCtx.fill();
  }
  for (let i = 0; i < 160; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    soCtx.strokeStyle = 'rgba(64, 42, 24, 0.45)';
    soCtx.lineWidth = 1.4;
    soCtx.beginPath();
    soCtx.moveTo(rx, ry);
    soCtx.quadraticCurveTo(rx + (Math.random() - 0.5) * 26, ry + (Math.random() - 0.5) * 26, rx + (Math.random() - 0.5) * 44, ry + (Math.random() - 0.5) * 44);
    soCtx.stroke();
  }
  for (let i = 0; i < 2400; i++) {
    soCtx.fillStyle = i % 6 === 0 ? 'rgba(148, 124, 94, 0.48)' : 'rgba(28, 18, 10, 0.48)';
    const sz = 1.5 + Math.random() * 2.8;
    soCtx.fillRect(Math.random() * 512, Math.random() * 512, sz, sz);
  }
  const soil = finalizeColorTexture(soilCanvas, 28, 28, aniso);

  // 1c. Sun-Baked Golden-Ochre Desert Sand Dunes & Arid Grit (512x512)
  const [desertCanvas, dCtx] = makeCanvas(512);
  dCtx.fillStyle = '#d4a056';
  dCtx.fillRect(0, 0, 512, 512);
  // Dual-scale sweeping wind-carved dune crests & shadow troughs
  for (let y = 0; y < 512; y += 10) {
    dCtx.fillStyle = y % 20 === 0 ? 'rgba(168, 106, 44, 0.36)' : 'rgba(248, 214, 146, 0.34)';
    dCtx.beginPath();
    dCtx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 16) {
      dCtx.lineTo(x, y + Math.sin(x * 0.025 + y * 0.05) * 6 + Math.cos(x * 0.06) * 1.8);
    }
    dCtx.lineTo(512, y + 6);
    dCtx.lineTo(0, y + 6);
    dCtx.closePath();
    dCtx.fill();
  }
  for (let i = 0; i < 180; i++) {
    dCtx.fillStyle = 'rgba(166, 114, 58, 0.18)';
    dCtx.beginPath();
    dCtx.ellipse(Math.random() * 512, Math.random() * 512, 12 + Math.random() * 24, 6 + Math.random() * 12, Math.random() * Math.PI, 0, Math.PI * 2);
    dCtx.fill();
  }
  for (let i = 0; i < 4200; i++) {
    dCtx.fillStyle =
      i % 14 === 0
        ? 'rgba(148, 84, 38, 0.56)'
        : i % 8 === 0
          ? 'rgba(255, 234, 178, 0.58)'
          : 'rgba(196, 138, 72, 0.38)';
    const sz = i % 21 === 0 ? 3.5 : 1.8;
    dCtx.fillRect(Math.random() * 512, Math.random() * 512, sz, sz);
  }
  const desert = finalizeColorTexture(desertCanvas, 24, 24, aniso);

  // 2. High-Res Warm Sandy Beach Texture (512x512)
  const [sandCanvas, saCtx] = makeCanvas(512);
  saCtx.fillStyle = '#e5cf99';
  saCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 8) {
    saCtx.fillStyle = y % 16 === 0 ? 'rgba(194, 160, 102, 0.3)' : 'rgba(252, 240, 204, 0.28)';
    saCtx.beginPath();
    saCtx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 24) {
      saCtx.lineTo(x, y + Math.sin(x * 0.03 + y * 0.08) * 3.5);
    }
    saCtx.lineTo(512, y + 5.5);
    saCtx.lineTo(0, y + 5.5);
    saCtx.closePath();
    saCtx.fill();
  }
  for (let i = 0; i < 4400; i++) {
    const v = 186 + Math.floor(Math.random() * 62);
    saCtx.fillStyle =
      i % 16 === 0
        ? 'rgba(255,250,242,0.75)'
        : i % 29 === 0
          ? 'rgba(176, 144, 98, 0.55)'
          : `rgba(${v}, ${v - 22}, ${v - 62}, 0.42)`;
    const sz = i % 37 === 0 ? 3.2 : 1.8;
    saCtx.fillRect(Math.random() * 512, Math.random() * 512, sz, sz);
  }
  const sand = finalizeColorTexture(sandCanvas, 28, 28, aniso);

  // 3. Fractured Layered Volcanic & Cliff Stone Texture (512x512)
  const [stoneCanvas, sCtx] = makeCanvas(512);
  sCtx.fillStyle = '#68717d';
  sCtx.fillRect(0, 0, 512, 512);
  // Subtle geological rock strata bands
  for (let y = 0; y < 512; y += 16) {
    const band = 86 + Math.floor(Math.sin(y * 0.08) * 18 + Math.random() * 14);
    sCtx.fillStyle = `rgba(${band}, ${band + 4}, ${band + 10}, 0.26)`;
    sCtx.fillRect(0, y, 512, 8 + Math.random() * 10);
  }
  for (let i = 0; i < 1150; i++) {
    const v = 64 + Math.floor(Math.random() * 92);
    sCtx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 9}, 0.46)`;
    sCtx.beginPath();
    const sx = Math.random() * 512;
    const sy = Math.random() * 512;
    sCtx.moveTo(sx, sy);
    sCtx.lineTo(sx + (Math.random() - 0.5) * 95, sy + (Math.random() - 0.5) * 95);
    sCtx.lineWidth = 1.4 + Math.random() * 4.5;
    sCtx.strokeStyle = `rgba(${v - 24}, ${v - 20}, ${v - 14}, 0.48)`;
    sCtx.stroke();
    sCtx.fillRect(Math.random() * 512, Math.random() * 512, 5 + Math.random() * 18, 5 + Math.random() * 18);
  }
  for (let i = 0; i < 240; i++) {
    sCtx.fillStyle = i % 3 === 0 ? 'rgba(84, 114, 62, 0.24)' : 'rgba(218, 224, 232, 0.24)';
    sCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  const stone = finalizeColorTexture(stoneCanvas, 20, 20, aniso);

  // 4. Cut Masonry Stone Brick Texture for Lv3/Lv4 Structures (512x512)
  const [sbCanvas, sbCtx] = makeCanvas(512);
  sbCtx.fillStyle = '#475569';
  sbCtx.fillRect(0, 0, 512, 512);
  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 64;
    for (let x = -64; x < 512; x += 128) {
      const shade = 104 + Math.floor(Math.random() * 34);
      sbCtx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 14})`;
      sbCtx.fillRect(x + offset + 3, r * rowH + 3, 122, rowH - 6);
      sbCtx.fillStyle = 'rgba(255,255,255,0.12)';
      sbCtx.fillRect(x + offset + 4, r * rowH + 4, 120, 4);
      sbCtx.fillStyle = 'rgba(15,23,42,0.22)';
      sbCtx.fillRect(x + offset + 4, (r + 1) * rowH - 7, 120, 4);
      for (let g = 0; g < 18; g++) {
        sbCtx.fillStyle = `rgba(30,41,59,${0.08 + Math.random() * 0.14})`;
        sbCtx.fillRect(x + offset + 6 + Math.random() * 110, r * rowH + 8 + Math.random() * (rowH - 16), 4, 3);
      }
    }
  }
  const stoneBrick = finalizeColorTexture(sbCanvas, 1, 1, aniso);

  // 5. Deeply Grooved Hardwood Bark with Fissures, Knots, Lichen & Moss (512x512)
  const [barkCanvas, bCtx] = makeCanvas(512);
  bCtx.fillStyle = '#472f1d';
  bCtx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 5) {
    const ridge = Math.sin(x * 0.13) * 18 + Math.cos(x * 0.31) * 10;
    const shade = 56 + Math.floor(ridge + Math.random() * 24);
    bCtx.fillStyle = `rgb(${Math.min(255, shade + 24)}, ${Math.min(255, shade + 6)}, ${Math.max(12, shade - 12)})`;
    bCtx.fillRect(x, 0, 3 + Math.random() * 4, 512);
  }
  // Vertical wavy bark plates & deep crevice shadows
  for (let i = 0; i < 900; i++) {
    const bx = Math.random() * 512;
    const by = Math.random() * 512;
    const bw = 1.5 + Math.random() * 4.5;
    const bh = 24 + Math.random() * 96;
    bCtx.fillStyle =
      i % 8 === 0
        ? 'rgba(64, 112, 42, 0.44)'
        : i % 3 === 0
          ? 'rgba(24, 14, 7, 0.72)'
          : 'rgba(148, 110, 74, 0.34)';
    bCtx.fillRect(bx, by, bw, bh);
  }
  // Horizontal lenticel scars & pale jungle lichen flecks
  for (let i = 0; i < 160; i++) {
    bCtx.fillStyle = i % 4 === 0 ? 'rgba(176, 184, 142, 0.28)' : 'rgba(28, 18, 10, 0.45)';
    bCtx.fillRect(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 18, 1.5 + Math.random() * 2.5);
  }
  for (let k = 0; k < 16; k++) {
    const kx = Math.random() * 512;
    const ky = Math.random() * 512;
    bCtx.strokeStyle = 'rgba(26, 15, 7, 0.72)';
    bCtx.lineWidth = 2.4;
    bCtx.beginPath();
    bCtx.ellipse(kx, ky, 6 + Math.random() * 8, 14 + Math.random() * 16, (Math.random() - 0.5) * 0.2, 0, Math.PI * 2);
    bCtx.stroke();
  }
  const bark = finalizeColorTexture(barkCanvas, 1, 3, aniso);

  // 5a. Damp Rainforest Mossy Trunk Bark (512x512)
  const [mossBarkCanvas, mbCtx] = makeCanvas(512);
  mbCtx.drawImage(barkCanvas, 0, 0);
  for (let i = 0; i < 240; i++) {
    const mx = Math.random() * 512;
    const my = Math.random() * 512;
    const mw = 8 + Math.random() * 24;
    const mh = 18 + Math.random() * 68;
    const gCol = i % 3 === 0 ? 'rgba(54, 104, 34, 0.36)' : i % 2 === 0 ? 'rgba(78, 132, 46, 0.3)' : 'rgba(128, 152, 86, 0.22)';
    mbCtx.fillStyle = gCol;
    mbCtx.beginPath();
    mbCtx.ellipse(mx, my, mw * 0.5, mh * 0.5, (Math.random() - 0.5) * 0.3, 0, Math.PI * 2);
    mbCtx.fill();
  }
  const mossyBark = finalizeColorTexture(mossBarkCanvas, 1, 3, aniso);

  // 5b. Ringed Coconut Palm Bark with Leaf Scars & Fibrous Cross-Hatch (512x512)
  const [pBarkCanvas, pbCtx] = makeCanvas(512);
  pbCtx.fillStyle = '#755438';
  pbCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 22) {
    pbCtx.fillStyle = y % 44 === 0 ? 'rgba(92, 66, 44, 0.55)' : 'rgba(138, 108, 78, 0.45)';
    pbCtx.fillRect(0, y, 512, 18);
    // Dark leaf-scar groove ring
    pbCtx.fillStyle = 'rgba(44, 28, 16, 0.72)';
    pbCtx.beginPath();
    pbCtx.moveTo(0, y + 18);
    for (let x = 0; x <= 512; x += 32) {
      pbCtx.lineTo(x, y + 18 + Math.sin(x * 0.05 + y) * 2.4);
    }
    pbCtx.lineTo(512, y + 23);
    pbCtx.lineTo(0, y + 23);
    pbCtx.closePath();
    pbCtx.fill();
  }
  for (let i = 0; i < 900; i++) {
    pbCtx.fillStyle = i % 2 === 0 ? 'rgba(42, 27, 16, 0.25)' : 'rgba(182, 152, 118, 0.2)';
    pbCtx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 8 + Math.random() * 16);
  }
  const palmBark = finalizeColorTexture(pBarkCanvas, 1, 5, aniso);

  // 5c. Twisting Woody Jungle Vine / Liana Bark (256x256)
  const [vineCanvas, vCtx] = makeCanvas(256);
  vCtx.fillStyle = '#3f3522';
  vCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    vCtx.strokeStyle = i % 5 === 0 ? 'rgba(72, 120, 44, 0.45)' : i % 2 === 0 ? 'rgba(30, 22, 12, 0.5)' : 'rgba(104, 84, 52, 0.38)';
    vCtx.lineWidth = 2 + Math.random() * 3;
    const vx = Math.random() * 256;
    vCtx.beginPath();
    vCtx.moveTo(vx, 0);
    vCtx.bezierCurveTo(vx + 18, 85, vx - 18, 170, vx + (Math.random() - 0.5) * 16, 256);
    vCtx.stroke();
  }
  const vineBark = finalizeColorTexture(vineCanvas, 1, 4, aniso);

  // 6. Sunlit Layered Tropical Foliage with Leaf Veins (512x512)
  const [leafCanvas, lCtx] = makeCanvas(512);
  lCtx.fillStyle = '#1b4f21';
  lCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 920; i++) {
    const lx = Math.random() * 512;
    const ly = Math.random() * 512;
    const rx = 10 + Math.random() * 19;
    const ry = 5 + Math.random() * 9;
    const rot = Math.random() * Math.PI * 2;
    const g = 78 + Math.floor(Math.random() * 114);
    lCtx.save();
    lCtx.translate(lx, ly);
    lCtx.rotate(rot);
    lCtx.fillStyle = `rgba(${Math.floor(g * 0.32)}, ${g}, ${Math.floor(g * 0.27)}, 0.92)`;
    lCtx.beginPath();
    lCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    lCtx.fill();
    lCtx.strokeStyle = `rgba(${Math.floor(g * 0.55)}, ${Math.min(255, g + 34)}, ${Math.floor(g * 0.38)}, 0.55)`;
    lCtx.lineWidth = 1;
    lCtx.beginPath();
    lCtx.moveTo(-rx * 0.8, 0);
    lCtx.lineTo(rx * 0.8, 0);
    lCtx.stroke();
    lCtx.restore();
  }
  const foliage = finalizeColorTexture(leafCanvas, 2, 2, aniso);

  // Helper to paint a veined botanical leaf with crisp opaque edges
  const drawLeafBlade = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    len: number,
    wid: number,
    ang: number,
    hueShift: number,
    darkPass = false
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    const baseG = darkPass ? Math.floor(72 + hueShift * 42) : Math.floor(124 + hueShift * 68);
    const r = Math.floor(baseG * (darkPass ? 0.34 : 0.42));
    const b = Math.floor(baseG * 0.24);
    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, `rgb(${Math.floor(r * 0.7)}, ${Math.floor(baseG * 0.72)}, ${Math.floor(b * 0.74)})`);
    grad.addColorStop(0.55, `rgb(${r}, ${baseG}, ${b})`);
    grad.addColorStop(1, `rgb(${Math.min(230, r + 32)}, ${Math.min(242, baseG + 38)}, ${b + 14})`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.24, -wid * 1.15, len * 0.72, -wid * 0.82, len, 0);
    ctx.bezierCurveTo(len * 0.72, wid * 0.82, len * 0.24, wid * 1.15, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Central midrib & lateral leaf veins
    ctx.strokeStyle = darkPass ? 'rgba(90, 148, 64, 0.38)' : 'rgba(196, 238, 128, 0.56)';
    ctx.lineWidth = Math.max(1.2, wid * 0.08);
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(len * 0.92, 0);
    ctx.stroke();

    ctx.lineWidth = Math.max(0.8, wid * 0.045);
    for (let v = 1; v <= 4; v++) {
      const vx = len * (v * 0.19);
      const vw = wid * (1 - v * 0.16) * 0.68;
      ctx.beginPath();
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + len * 0.11, -vw);
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + len * 0.11, vw);
      ctx.stroke();
    }
    ctx.restore();
  };

  // 6b. Rich Multi-Layered Botanical Leaf Spray (512x512, alpha-cutout)
  const [sprayCanvas, spCtx] = makeCanvas(512);
  spCtx.clearRect(0, 0, 512, 512);
  // Forked woody twigs
  spCtx.strokeStyle = '#53351d';
  spCtx.lineWidth = 8;
  spCtx.lineCap = 'round';
  spCtx.beginPath();
  spCtx.moveTo(256, 502);
  spCtx.quadraticCurveTo(250, 340, 256, 125);
  spCtx.moveTo(256, 385);
  spCtx.quadraticCurveTo(165, 315, 96, 225);
  spCtx.moveTo(256, 355);
  spCtx.quadraticCurveTo(350, 285, 418, 200);
  spCtx.moveTo(190, 285);
  spCtx.quadraticCurveTo(175, 215, 165, 145);
  spCtx.moveTo(324, 270);
  spCtx.quadraticCurveTo(345, 205, 360, 140);
  spCtx.stroke();

  const sprayBranches = [
    { x: 256, y: 128, count: 11, spread: 2.25, baseAng: -Math.PI * 0.5 },
    { x: 102, y: 228, count: 9, spread: 2.1, baseAng: -Math.PI * 0.72 },
    { x: 410, y: 204, count: 9, spread: 2.1, baseAng: -Math.PI * 0.28 },
    { x: 168, y: 158, count: 9, spread: 2.1, baseAng: -Math.PI * 0.6 },
    { x: 356, y: 152, count: 9, spread: 2.1, baseAng: -Math.PI * 0.4 },
    { x: 204, y: 295, count: 8, spread: 2.3, baseAng: -Math.PI * 0.64 },
    { x: 308, y: 288, count: 8, spread: 2.3, baseAng: -Math.PI * 0.36 },
    { x: 256, y: 245, count: 9, spread: 2.4, baseAng: -Math.PI * 0.5 },
  ];
  // Pass 1: deeper shaded interior leaves for volume
  for (const br of sprayBranches) {
    for (let i = 0; i < br.count; i++) {
      const a = br.baseAng + ((i / (br.count - 1)) - 0.5) * br.spread + (Math.random() - 0.5) * 0.25;
      drawLeafBlade(spCtx, br.x, br.y, 78 + Math.random() * 54, 18 + Math.random() * 12, a, Math.random(), true);
    }
  }
  // Pass 2: sunlit outer veined leaves
  for (const br of sprayBranches) {
    for (let i = 0; i < br.count; i++) {
      const a = br.baseAng + ((i / (br.count - 1)) - 0.5) * br.spread + (Math.random() - 0.5) * 0.2;
      drawLeafBlade(spCtx, br.x, br.y, 68 + Math.random() * 48, 16 + Math.random() * 11, a, Math.random(), false);
    }
  }
  const leafSpray = new THREE.CanvasTexture(sprayCanvas);
  leafSpray.colorSpace = THREE.SRGBColorSpace;
  leafSpray.anisotropy = aniso;
  leafSpray.needsUpdate = true;

  // 6b2. Wide Tropical Broadleaf / Fig / Monstera-Style Compound Spray (512x512, alpha-cutout)
  const [broadCanvas, brCtx] = makeCanvas(512);
  brCtx.clearRect(0, 0, 512, 512);
  brCtx.strokeStyle = '#475c28';
  brCtx.lineWidth = 9;
  brCtx.lineCap = 'round';
  brCtx.beginPath();
  brCtx.moveTo(256, 504);
  brCtx.quadraticCurveTo(254, 345, 256, 170);
  brCtx.moveTo(256, 405);
  brCtx.quadraticCurveTo(178, 345, 130, 285);
  brCtx.moveTo(256, 395);
  brCtx.quadraticCurveTo(334, 340, 384, 280);
  brCtx.stroke();

  const broadClusters = [
    { x: 256, y: 205, ang: -Math.PI * 0.5, len: 192, wid: 54, dark: true },
    { x: 165, y: 270, ang: -Math.PI * 0.72, len: 175, wid: 48, dark: true },
    { x: 348, y: 268, ang: -Math.PI * 0.28, len: 175, wid: 48, dark: true },
    { x: 256, y: 240, ang: -Math.PI * 0.62, len: 168, wid: 46, dark: false },
    { x: 256, y: 235, ang: -Math.PI * 0.38, len: 168, wid: 46, dark: false },
    { x: 256, y: 175, ang: -Math.PI * 0.5, len: 160, wid: 44, dark: false },
    { x: 132, y: 295, ang: -Math.PI * 0.84, len: 144, wid: 38, dark: false },
    { x: 380, y: 292, ang: -Math.PI * 0.16, len: 144, wid: 38, dark: false },
    { x: 210, y: 345, ang: -Math.PI * 0.9, len: 122, wid: 34, dark: true },
    { x: 302, y: 345, ang: -Math.PI * 0.1, len: 122, wid: 34, dark: true },
  ];
  for (const c of broadClusters) {
    drawLeafBlade(brCtx, c.x, c.y, c.len, c.wid, c.ang, Math.random(), c.dark);
  }
  const leafSprayBroad = new THREE.CanvasTexture(broadCanvas);
  leafSprayBroad.colorSpace = THREE.SRGBColorSpace;
  leafSprayBroad.anisotropy = aniso;
  leafSprayBroad.needsUpdate = true;

  // 6b3. Tropical Flame-of-the-Forest Flower + Leaf Spray (512x512, alpha-cutout)
  const [blossomCanvas, blCtx] = makeCanvas(512);
  blCtx.clearRect(0, 0, 512, 512);
  blCtx.drawImage(sprayCanvas, 0, 0);
  const blossomCenters = [
    [256, 132], [178, 178], [336, 174], [128, 232], [386, 224], [256, 210],
  ];
  for (const [fx, fy] of blossomCenters) {
    for (let p = 0; p < 7; p++) {
      const pa = (p / 7) * Math.PI * 2 + Math.random() * 0.3;
      const pr = 16 + Math.random() * 14;
      const px = fx + Math.cos(pa) * pr;
      const py = fy + Math.sin(pa) * pr;
      blCtx.save();
      blCtx.translate(px, py);
      blCtx.rotate(pa);
      const petalGrad = blCtx.createRadialGradient(0, 0, 2, 0, 0, 18);
      petalGrad.addColorStop(0, '#fde047');
      petalGrad.addColorStop(0.45, '#f97316');
      petalGrad.addColorStop(1, '#dc2626');
      blCtx.fillStyle = petalGrad;
      blCtx.beginPath();
      blCtx.ellipse(6, 0, 14, 9, 0, 0, Math.PI * 2);
      blCtx.fill();
      blCtx.restore();
    }
  }
  const blossomSpray = new THREE.CanvasTexture(blossomCanvas);
  blossomSpray.colorSpace = THREE.SRGBColorSpace;
  blossomSpray.anisotropy = aniso;
  blossomSpray.needsUpdate = true;

  // 6c. Alpha-Cutout Pinnate Coconut Palm Frond (512x512, transparent background)
  const [frondCanvas, frCtx] = makeCanvas(512);
  frCtx.clearRect(0, 0, 512, 512);
  // Central golden-olive stem / rachis from bottom (y=505) to tip (y=18)
  const rachisGrad = frCtx.createLinearGradient(256, 508, 256, 16);
  rachisGrad.addColorStop(0, '#787d2e');
  rachisGrad.addColorStop(1, '#9cd14f');
  frCtx.strokeStyle = rachisGrad;
  frCtx.lineWidth = 8;
  frCtx.lineCap = 'round';
  frCtx.beginPath();
  frCtx.moveTo(256, 506);
  frCtx.lineTo(256, 18);
  frCtx.stroke();
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const py = 472 - t * 438;
    const bladeLen = Math.sin(t * Math.PI * 0.92 + 0.16) * 218 + 26;
    const sweep = -0.34 - t * 0.52;
    for (const side of [-1, 1]) {
      frCtx.save();
      frCtx.translate(256 + side * 2, py);
      frCtx.rotate(side === 1 ? sweep : Math.PI - sweep);
      const shade = Math.floor(110 + (1 - t * 0.2) * 58 + (i % 3) * 14);
      frCtx.fillStyle = `rgb(${Math.floor(shade * 0.36)}, ${shade}, ${Math.floor(shade * 0.25)})`;
      frCtx.beginPath();
      frCtx.moveTo(0, 0);
      frCtx.quadraticCurveTo(bladeLen * 0.45, -10, bladeLen, 5);
      frCtx.quadraticCurveTo(bladeLen * 0.42, 7, 0, 4);
      frCtx.closePath();
      frCtx.fill();
      frCtx.restore();
    }
  }
  const palmFrond = new THREE.CanvasTexture(frondCanvas);
  palmFrond.colorSpace = THREE.SRGBColorSpace;
  palmFrond.anisotropy = aniso;
  palmFrond.needsUpdate = true;

  // 6d. Alpha-Cutout Tropical Forest Sword Fern (256x256)
  const [fernCanvas, feCtx] = makeCanvas(256);
  feCtx.clearRect(0, 0, 256, 256);
  feCtx.strokeStyle = '#3f7a2c';
  feCtx.lineWidth = 4;
  feCtx.beginPath();
  feCtx.moveTo(128, 252);
  feCtx.lineTo(128, 14);
  feCtx.stroke();
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const fy = 236 - t * 210;
    const w = Math.sin(t * Math.PI * 0.88 + 0.18) * 92 + 12;
    for (const side of [-1, 1]) {
      feCtx.fillStyle = i % 2 === 0 ? '#3a9439' : '#4fb045';
      feCtx.beginPath();
      feCtx.moveTo(128, fy);
      feCtx.quadraticCurveTo(128 + side * w * 0.55, fy - 12, 128 + side * w, fy - 4);
      feCtx.quadraticCurveTo(128 + side * w * 0.5, fy + 4, 128, fy + 5);
      feCtx.closePath();
      feCtx.fill();
    }
  }
  const fern = new THREE.CanvasTexture(fernCanvas);
  fern.colorSpace = THREE.SRGBColorSpace;
  fern.anisotropy = aniso;
  fern.needsUpdate = true;

  // 6e. Alpha-Cutout Lush Wildgrass & Flowering Savanna Reed Clump (256x256)
  const [tuftCanvas, tfCtx] = makeCanvas(256);
  tfCtx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const bx = 56 + t * 144 + (Math.random() - 0.5) * 8;
    const lean = (t - 0.5) * 96 + (Math.random() - 0.5) * 26;
    const h = 115 + Math.sin(t * Math.PI) * 105 + Math.random() * 22;
    const gCol = i % 3 === 0 ? '#8ae05a' : i % 2 === 0 ? '#4cb848' : '#2d7d2e';
    const bGrad = tfCtx.createLinearGradient(bx, 254, bx + lean, 254 - h);
    bGrad.addColorStop(0, '#1e4a1c');
    bGrad.addColorStop(0.45, gCol);
    bGrad.addColorStop(1, '#c6f68d');
    tfCtx.fillStyle = bGrad;
    tfCtx.beginPath();
    tfCtx.moveTo(bx - 5.5, 254);
    tfCtx.quadraticCurveTo(bx + lean * 0.35 - 3, 254 - h * 0.55, bx + lean, 254 - h);
    tfCtx.quadraticCurveTo(bx + lean * 0.35 + 3.5, 254 - h * 0.5, bx + 5.5, 254);
    tfCtx.closePath();
    tfCtx.fill();
    if (i % 6 === 2) {
      tfCtx.fillStyle = i % 12 === 2 ? '#fde047' : '#fef3c7';
      tfCtx.beginPath();
      tfCtx.ellipse(bx + lean, 252 - h, 4.5, 7, lean * 0.008, 0, Math.PI * 2);
      tfCtx.fill();
    }
  }
  const grassTuft = new THREE.CanvasTexture(tuftCanvas);
  grassTuft.colorSpace = THREE.SRGBColorSpace;
  grassTuft.anisotropy = aniso;
  grassTuft.needsUpdate = true;

  // 7. Beveled Wood Plank with Grain & Nails (512x512)
  const [woodCanvas, wCtx] = makeCanvas(512);
  wCtx.fillStyle = '#925e2e';
  wCtx.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 8; p++) {
    const y = p * 64;
    wCtx.fillStyle = p % 2 === 0 ? '#9e6835' : '#855529';
    wCtx.fillRect(0, y, 512, 60);
    wCtx.fillStyle = '#472910';
    wCtx.fillRect(0, y + 60, 512, 4);
    for (let g = 0; g < 38; g++) {
      wCtx.fillStyle = `rgba(52, 26, 8, ${0.08 + Math.random() * 0.14})`;
      wCtx.fillRect(0, y + Math.random() * 56, 512, 1.5 + Math.random() * 2);
    }
    wCtx.fillStyle = '#334155';
    wCtx.beginPath();
    wCtx.arc(28, y + 30, 3.8, 0, Math.PI * 2);
    wCtx.arc(484, y + 30, 3.8, 0, Math.PI * 2);
    wCtx.fill();
  }
  const woodPlank = finalizeColorTexture(woodCanvas, 1, 1, aniso);

  // 8. Brushed Gunmetal & Tactical Steel (256x256)
  const [metalCanvas, mCtx] = makeCanvas(256);
  mCtx.fillStyle = '#475569';
  mCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const v = 64 + Math.floor(Math.random() * 28);
    mCtx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 16})`;
    mCtx.fillRect(0, y, 256, 2);
  }
  mCtx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  mCtx.lineWidth = 4;
  mCtx.strokeRect(4, 4, 248, 248);
  const metal = finalizeColorTexture(metalCanvas, 1, 1, aniso);

  // 9. Military Supply Crate Texture (256x256)
  const [milCanvas, mcCtx] = makeCanvas(256);
  mcCtx.fillStyle = '#43533d';
  mcCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    mcCtx.fillStyle = i % 2 === 0 ? 'rgba(30, 42, 26, 0.25)' : 'rgba(92, 114, 78, 0.2)';
    mcCtx.fillRect(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 22, 2);
  }
  mcCtx.strokeStyle = '#263022';
  mcCtx.lineWidth = 10;
  mcCtx.strokeRect(5, 5, 246, 246);
  mcCtx.fillStyle = '#eab308';
  mcCtx.fillRect(16, 114, 224, 16);
  mcCtx.fillStyle = '#1e293b';
  mcCtx.font = 'bold 14px sans-serif';
  mcCtx.fillText('BLACKWATER SUPPLY', 48, 104);
  mcCtx.fillStyle = '#94a3b8';
  for (const [rx, ry] of [[20, 20], [236, 20], [20, 236], [236, 236]]) {
    mcCtx.beginPath();
    mcCtx.arc(rx, ry, 4, 0, Math.PI * 2);
    mcCtx.fill();
  }
  const militaryCrate = finalizeColorTexture(milCanvas, 1, 1, aniso);

  // 10. Woven Ripstop Tactical Cloth Fabric (256x256)
  const [clothCanvas, cCtx] = makeCanvas(256);
  cCtx.fillStyle = '#d4d8dd';
  cCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    cCtx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.08)';
    cCtx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 4) {
    cCtx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)';
    cCtx.fillRect(x, 0, 2, 256);
  }
  const clothFabric = finalizeColorTexture(clothCanvas, 4, 4, aniso);

  // 11. Subtle Natural Skin Shading Detail (128x128)
  const [skinCanvas, skCtx] = makeCanvas(128);
  skCtx.fillStyle = '#e5aa80';
  skCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 400; i++) {
    skCtx.fillStyle = i % 2 === 0 ? 'rgba(195, 125, 86, 0.08)' : 'rgba(255, 224, 198, 0.08)';
    skCtx.fillRect(Math.random() * 128, Math.random() * 128, 3, 3);
  }
  const skinDetail = finalizeColorTexture(skinCanvas, 1, 1, aniso);

  // 12. High-Detail 256x256 Micro-Surface Bump DataTexture for terrain & stone relief (linear)
  const bSize = 256;
  const bData = new Uint8Array(bSize * bSize * 4);
  for (let y = 0; y < bSize; y++) {
    for (let x = 0; x < bSize; x++) {
      const idx = (y * bSize + x) * 4;
      const v = Math.floor(
        128 +
          Math.sin(x * 0.24) * Math.cos(y * 0.24) * 34 +
          Math.sin((x + y) * 0.52) * 28 +
          Math.cos(x * 1.15 - y * 0.85) * 18 +
          (Math.random() - 0.5) * 32
      );
      const c = Math.max(0, Math.min(255, v));
      bData[idx] = c;
      bData[idx + 1] = c;
      bData[idx + 2] = c;
      bData[idx + 3] = 255;
    }
  }
  const surfaceBump = new THREE.DataTexture(bData, bSize, bSize, THREE.RGBAFormat);
  surfaceBump.wrapS = THREE.RepeatWrapping;
  surfaceBump.wrapT = THREE.RepeatWrapping;
  surfaceBump.repeat.set(24, 24);
  surfaceBump.needsUpdate = true;

  // 13. Animated Water Normal DataTexture (linear space)
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const nx = Math.cos(u * 4 + Math.sin(v * 3)) * 0.42;
      const ny = Math.sin(v * 5 + Math.cos(u * 3)) * 0.42;
      data[idx] = Math.floor((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = 242;
      data[idx + 3] = 255;
    }
  }
  const waterNormal = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  waterNormal.wrapS = THREE.RepeatWrapping;
  waterNormal.wrapT = THREE.RepeatWrapping;
  waterNormal.repeat.set(30, 30);
  waterNormal.needsUpdate = true;

  return {
    grass,
    forestFloor,
    desert,
    soil,
    sand,
    stone,
    stoneBrick,
    bark,
    mossyBark,
    palmBark,
    vineBark,
    foliage,
    leafSpray,
    leafSprayBroad,
    blossomSpray,
    palmFrond,
    fern,
    grassTuft,
    woodPlank,
    metal,
    militaryCrate,
    clothFabric,
    skinDetail,
    surfaceBump,
    waterNormal,
    dispose: () => {
      grass.dispose();
      forestFloor.dispose();
      desert.dispose();
      soil.dispose();
      sand.dispose();
      stone.dispose();
      stoneBrick.dispose();
      bark.dispose();
      mossyBark.dispose();
      palmBark.dispose();
      vineBark.dispose();
      foliage.dispose();
      leafSpray.dispose();
      leafSprayBroad.dispose();
      blossomSpray.dispose();
      palmFrond.dispose();
      fern.dispose();
      grassTuft.dispose();
      woodPlank.dispose();
      metal.dispose();
      militaryCrate.dispose();
      clothFabric.dispose();
      skinDetail.dispose();
      surfaceBump.dispose();
      waterNormal.dispose();
    },
  };
}
