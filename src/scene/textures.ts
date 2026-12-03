import * as THREE from 'three';

const WEATHERED_CONCRETE_URL = '/src/assets/images/tex_weathered_concrete_1796173352536.jpg';
const WEATHERED_STUCCO_URL = '/src/assets/images/tex_weathered_stucco_1796173354075.jpg';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function loadSeamlessAlbedo(
  loader: THREE.TextureLoader,
  url: string,
  anisotropy: number,
  repeatX: number,
  repeatY: number,
): THREE.Texture {
  const tex = loader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  return tex;
}

/** Deterministic PRNG for organic noise */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seamless tileable 2D value noise (periodic on periodX x periodY) */
function makeTileableNoise(seed: number, gridSize: number): (u: number, v: number) => number {
  const rand = mulberry32(seed);
  const grid = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();

  return (u: number, v: number): number => {
    const x = (((u % 1) + 1) % 1) * gridSize;
    const y = (((v % 1) + 1) % 1) * gridSize;
    const x0 = Math.floor(x) % gridSize;
    const y0 = Math.floor(y) % gridSize;
    const x1 = (x0 + 1) % gridSize;
    const y1 = (y0 + 1) % gridSize;
    const fx = x - Math.floor(x);
    const fy = y - Math.floor(y);
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);

    const n00 = grid[y0 * gridSize + x0];
    const n10 = grid[y0 * gridSize + x1];
    const n01 = grid[y1 * gridSize + x0];
    const n11 = grid[y1 * gridSize + x1];

    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  };
}

/** Seamless 4-octave fractal Brownian motion (0..1) */
function makeTileableFbm(seed: number, baseFreq = 6): (u: number, v: number) => number {
  const n1 = makeTileableNoise(seed + 11, baseFreq);
  const n2 = makeTileableNoise(seed + 29, baseFreq * 2);
  const n3 = makeTileableNoise(seed + 53, baseFreq * 4);
  const n4 = makeTileableNoise(seed + 97, baseFreq * 8);
  return (u: number, v: number): number =>
    n1(u, v) * 0.48 + n2(u, v) * 0.27 + n3(u, v) * 0.16 + n4(u, v) * 0.09;
}

function buildOrganicNoiseCanvas(
  size: number,
  seed: number,
  baseFreq: number,
  contrast = 1.0,
): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const fbm = makeTileableFbm(seed, baseFreq);
  const rand = mulberry32(seed + 503);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const base = fbm(u, v);
      const grain = (rand() - 0.5) * 0.14;
      const val = Math.max(0, Math.min(1, 0.5 + (base - 0.5) * contrast + grain));
      const byte = Math.round(val * 255);
      const idx = (y * size + x) * 4;
      img.data[idx] = byte;
      img.data[idx + 1] = byte;
      img.data[idx + 2] = byte;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export interface ProceduralTextureBundle {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  dirtMap: THREE.Texture;
  dirtBump: THREE.CanvasTexture;
  concreteMap: THREE.Texture;
  concreteBump: THREE.CanvasTexture;
  stuccoMap: THREE.Texture;
  stuccoBump: THREE.CanvasTexture;
  corrugatedMap: THREE.CanvasTexture;
  corrugatedBump: THREE.CanvasTexture;
  rustMetalBump: THREE.CanvasTexture;
  rustMetalRoughness: THREE.CanvasTexture;
  woodPlankMap: THREE.CanvasTexture;
  woodPlankBump: THREE.CanvasTexture;
  canvasFabricBump: THREE.CanvasTexture;
  pylonSignMap: THREE.CanvasTexture;
  storeSignMap: THREE.CanvasTexture;
  restroomSignMap: THREE.CanvasTexture;
  shelfSnacksSignMap: THREE.CanvasTexture;
  shelfOilSignMap: THREE.CanvasTexture;
  shelfPartsSignMap: THREE.CanvasTexture;
  labelWaterMap: THREE.CanvasTexture;
  labelSnackMap: THREE.CanvasTexture;
  labelOil15w40Map: THREE.CanvasTexture;
  labelOil5w30Map: THREE.CanvasTexture;
  labelCoolantMap: THREE.CanvasTexture;
  labelSparkPlugMap: THREE.CanvasTexture;
  labelBulbBoxMap: THREE.CanvasTexture;
  pumpDisplayMap: THREE.CanvasTexture;
  roadSignCurveMap: THREE.CanvasTexture;
  roadSignKmMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(anisotropy: number): ProceduralTextureBundle {
  const rand = mulberry32(4401);
  const loader = new THREE.TextureLoader();

  // 1. Natural Real-World Neutral Daylight Earth / Gravel Albedo (crisp sandy-limestone & dry grass flecks, zero orange cast)
  const earthSize = 512;
  const [earthC, earthCtx] = makeCanvas(earthSize, earthSize);
  const earthFbm = makeTileableFbm(118, 7);
  const patchFbm = makeTileableFbm(229, 4);
  const earthImg = earthCtx.createImageData(earthSize, earthSize);
  for (let y = 0; y < earthSize; y++) {
    const v = y / earthSize;
    for (let x = 0; x < earthSize; x++) {
      const u = x / earthSize;
      const n = earthFbm(u, v);
      const p = patchFbm(u, v);
      const pebble = (rand() - 0.5) * 20;

      // Natural sun-drenched daylight roadside gravel & dry beige-grey soil (zero orange cast, zero snow glare)
      let r = 136 + n * 38 + pebble;
      let g = 132 + n * 36 + pebble;
      let b = 116 + n * 30 + pebble;

      // Subtle dry olive-sage roadside grass & limestone grit patches
      const grassMix = Math.max(0, p - 0.52) * 0.95;
      r = r * (1 - grassMix) + (112 + n * 26) * grassMix;
      g = g * (1 - grassMix) + (126 + n * 28) * grassMix;
      b = b * (1 - grassMix) + (90 + n * 20) * grassMix;

      const idx = (y * earthSize + x) * 4;
      earthImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      earthImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      earthImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      earthImg.data[idx + 3] = 255;
    }
  }
  earthCtx.putImageData(earthImg, 0, 0);
  const dirtMap = finalizeColorTexture(earthC, anisotropy, 28, 28);

  // Photorealistic seamless concrete & stucco albedo maps
  const concreteMap = loadSeamlessAlbedo(loader, WEATHERED_CONCRETE_URL, anisotropy, 7.6, 4.6);
  const stuccoMap = loadSeamlessAlbedo(loader, WEATHERED_STUCCO_URL, anisotropy, 2.8, 1.1);

  // Paired smooth multi-octave organic bump maps for soil, concrete, and stucco
  const dirtBump = finalizeDataTexture(buildOrganicNoiseCanvas(256, 101, 8, 1.45), anisotropy, 28, 28);
  const concreteBump = finalizeDataTexture(buildOrganicNoiseCanvas(256, 202, 7, 1.2), anisotropy, 7.6, 4.6);
  const stuccoBump = finalizeDataTexture(buildOrganicNoiseCanvas(256, 303, 6, 1.35), anisotropy, 2.8, 1.1);

  // 2. High-Naturalism Weathered Rural Highway Asphalt (organic mineral fBm + worn wheel ruts + dust-feathered edges)
  const asphSize = 512;
  const [asphC, asphCtx] = makeCanvas(asphSize, asphSize);
  const [asphBC, asphBCtx] = makeCanvas(256, 256);
  const [asphRC, asphRCtx] = makeCanvas(256, 256);

  const asphFbm = makeTileableFbm(404, 8);
  const dustFbm = makeTileableFbm(409, 5);
  const asphImg = asphCtx.createImageData(asphSize, asphSize);
  for (let y = 0; y < asphSize; y++) {
    const v = y / asphSize;
    // Wheel-polished tracks around v=0.28 and v=0.72
    const rutA = Math.exp(-Math.pow((v - 0.27) * 9.5, 2));
    const rutB = Math.exp(-Math.pow((v - 0.73) * 9.5, 2));
    const rutWear = Math.max(rutA, rutB);
    // Feathered red-earth shoulder drift along edges
    const edgeDist = Math.min(v, 1 - v);

    for (let x = 0; x < asphSize; x++) {
      const u = x / asphSize;
      const n = asphFbm(u, v);
      const d = dustFbm(u, v);
      const micro = (rand() - 0.5) * 18;

      // Natural warm charcoal aggregate tarmac
      let r = 46 + n * 34 - rutWear * 10 + micro;
      let g = 43 + n * 31 - rutWear * 9 + micro;
      let b = 40 + n * 28 - rutWear * 8 + micro;

      // Subtle windblown pale sandy-gravel shoulder drift along asphalt edges (natural daylight, not orange)
      const edgeDust = Math.max(0, 1 - edgeDist / (0.13 + d * 0.12));
      const patchDust = Math.max(0, d - 0.6) * 0.55;
      const dustMix = Math.min(0.92, Math.pow(edgeDust, 1.4) + patchDust * (1 - rutWear * 0.7));

      r = r * (1 - dustMix) + (164 + n * 28) * dustMix;
      g = g * (1 - dustMix) + (158 + n * 26) * dustMix;
      b = b * (1 - dustMix) + (144 + n * 24) * dustMix;

      const idx = (y * asphSize + x) * 4;
      asphImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      asphImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      asphImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      asphImg.data[idx + 3] = 255;
    }
  }
  asphCtx.putImageData(asphImg, 0, 0);

  // Organic branching tar cracks
  asphCtx.strokeStyle = 'rgba(18, 15, 13, 0.68)';
  asphCtx.lineWidth = 1.4;
  for (let c = 0; c < 14; c++) {
    let cx = rand() * 512;
    let cy = 72 + rand() * 368;
    asphCtx.beginPath();
    asphCtx.moveTo(cx, cy);
    for (let s = 0; s < 8; s++) {
      cx += (rand() - 0.5) * 34;
      cy += (rand() - 0.5) * 20;
      asphCtx.lineTo(cx, cy);
    }
    asphCtx.stroke();
  }

  // Sun-faded chipped dashed centerline & soft worn edge paint
  for (let x = 22; x < 512; x += 128) {
    asphCtx.fillStyle = 'rgba(216, 174, 92, 0.58)';
    asphCtx.fillRect(x, 251, 70, 10);
    // Natural worn asphalt speckles chipping through road paint
    for (let k = 0; k < 28; k++) {
      asphCtx.fillStyle = 'rgba(54, 48, 44, 0.55)';
      asphCtx.fillRect(x + rand() * 70, 250 + rand() * 12, 2 + rand() * 4, 2 + rand() * 3);
    }
  }
  asphCtx.fillStyle = 'rgba(208, 198, 182, 0.24)';
  asphCtx.fillRect(0, 62, 512, 4);
  asphCtx.fillRect(0, 446, 512, 4);

  // Matching asphalt bump + roughness maps (tire tracks smoother, dusty shoulders rougher)
  const bImg = asphBCtx.createImageData(256, 256);
  const rImg = asphRCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    const rutA = Math.exp(-Math.pow((v - 0.27) * 9.5, 2));
    const rutB = Math.exp(-Math.pow((v - 0.73) * 9.5, 2));
    const rutWear = Math.max(rutA, rutB);
    for (let x = 0; x < 256; x++) {
      const u = x / 256;
      const n = asphFbm(u, v);
      const bumpByte = Math.max(0, Math.min(255, Math.round((n * 0.75 + rand() * 0.25) * 255)));
      const roughVal = Math.max(0.55, Math.min(0.98, 0.88 - rutWear * 0.22 + (n - 0.5) * 0.16));
      const roughByte = Math.round(roughVal * 255);
      const idx = (y * 256 + x) * 4;
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bumpByte;
      bImg.data[idx + 3] = 255;
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = roughByte;
      rImg.data[idx + 3] = 255;
    }
  }
  asphBCtx.putImageData(bImg, 0, 0);
  asphRCtx.putImageData(rImg, 0, 0);

  // 3. Natural Weathered Corrugated Galvanized Iron + Organic Rust Patina
  const [corrC, corrCtx] = makeCanvas(256, 256);
  const [corrBC, corrBCtx] = makeCanvas(256, 256);
  const rustFbm = makeTileableFbm(607, 6);
  const corrImg = corrCtx.createImageData(256, 256);
  const corrBImg = corrBCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    for (let x = 0; x < 256; x++) {
      const u = x / 256;
      const rib = Math.sin(u * Math.PI * 36) * 0.5 + 0.5;
      const rustNoise = rustFbm(u, v);
      const streak = rustFbm(u * 2.5, v * 0.4);
      const rustMask = Math.max(0, Math.min(1, (rustNoise * 0.65 + streak * 0.45 - 0.44) * 3.1));

      // Aged zinc metal -> oxidized terracotta rust
      const metalBase = 104 + rib * 44 + (rand() - 0.5) * 8;
      const r = metalBase * (1 - rustMask) + (126 + rib * 24) * rustMask;
      const g = (metalBase - 4) * (1 - rustMask) + (62 + rib * 12) * rustMask;
      const b = (metalBase - 10) * (1 - rustMask) + (34 + rib * 8) * rustMask;

      const idx = (y * 256 + x) * 4;
      corrImg.data[idx] = Math.round(r);
      corrImg.data[idx + 1] = Math.round(g);
      corrImg.data[idx + 2] = Math.round(b);
      corrImg.data[idx + 3] = 255;

      const bVal = Math.round((rib * 0.72 + rustNoise * 0.28) * 255);
      corrBImg.data[idx] = corrBImg.data[idx + 1] = corrBImg.data[idx + 2] = bVal;
      corrBImg.data[idx + 3] = 255;
    }
  }
  corrCtx.putImageData(corrImg, 0, 0);
  corrBCtx.putImageData(corrBImg, 0, 0);

  // 4. Organic Metal Patina Bump & Roughness Maps (for painted steel canopy, pumps, columns, drums)
  const rustMetalBump = finalizeDataTexture(buildOrganicNoiseCanvas(256, 707, 6, 1.25), anisotropy, 2, 2);
  const rustMetalRoughness = finalizeDataTexture(buildOrganicNoiseCanvas(256, 719, 5, 0.9), anisotropy, 2, 2);

  // 5. Natural Weathered Timber Wood Plank Texture + Bump (for truck cargo beds & utility poles)
  const [woodC, woodCtx] = makeCanvas(256, 256);
  const [woodBC, woodBCtx] = makeCanvas(256, 256);
  const woodFbm = makeTileableFbm(811, 5);
  const wImg = woodCtx.createImageData(256, 256);
  const wBImg = woodBCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    // Plank seam lines every 64px
    const plankEdge = y % 64 < 2 ? 0.52 : 1.0;
    const plankShift = Math.floor(y / 64) * 0.27;
    for (let x = 0; x < 256; x++) {
      const u = x / 256;
      const grainWarp = woodFbm(u + plankShift, v * 0.5) * 0.35;
      const rings = Math.sin((v * 26 + grainWarp * 18) * Math.PI) * 0.5 + 0.5;
      const fine = woodFbm(u * 3, v * 12);
      const tone = (0.55 + rings * 0.28 + fine * 0.17) * plankEdge;

      const idx = (y * 256 + x) * 4;
      wImg.data[idx] = Math.round(Math.min(255, 134 * tone));
      wImg.data[idx + 1] = Math.round(Math.min(255, 92 * tone));
      wImg.data[idx + 2] = Math.round(Math.min(255, 58 * tone));
      wImg.data[idx + 3] = 255;

      const bv = Math.round(Math.min(255, (rings * 0.5 + fine * 0.5) * plankEdge * 255));
      wBImg.data[idx] = wBImg.data[idx + 1] = wBImg.data[idx + 2] = bv;
      wBImg.data[idx + 3] = 255;
    }
  }
  woodCtx.putImageData(wImg, 0, 0);
  woodBCtx.putImageData(wBImg, 0, 0);

  // 6. Woven Canvas Tarpaulin Bump (for freight truck cover)
  const [fabC, fabCtx] = makeCanvas(128, 128);
  const fabImg = fabCtx.createImageData(128, 128);
  const fabFbm = makeTileableFbm(919, 4);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const weave = (Math.sin(x * 1.57) * 0.5 + 0.5) * 0.3 + (Math.sin(y * 1.57) * 0.5 + 0.5) * 0.3;
      const fold = fabFbm(x / 128, y / 128) * 0.4;
      const bv = Math.round((weave + fold) * 255);
      const idx = (y * 128 + x) * 4;
      fabImg.data[idx] = fabImg.data[idx + 1] = fabImg.data[idx + 2] = bv;
      fabImg.data[idx + 3] = 255;
    }
  }
  fabCtx.putImageData(fabImg, 0, 0);

  // 7. Main Pylon Backlit Signboard ("DUSKLINE · HIGHWAY PETROL BUNK")
  const [pylC, pylCtx] = makeCanvas(512, 640);
  pylCtx.fillStyle = '#1b1411';
  pylCtx.fillRect(0, 0, 512, 640);
  pylCtx.strokeStyle = '#d96b27';
  pylCtx.lineWidth = 14;
  pylCtx.strokeRect(16, 16, 480, 608);

  pylCtx.fillStyle = '#9c3219';
  pylCtx.fillRect(28, 28, 456, 185);
  pylCtx.fillStyle = '#ffdfab';
  pylCtx.font = '700 72px "Barlow Condensed", sans-serif';
  pylCtx.textAlign = 'center';
  pylCtx.fillText('DUSKLINE', 256, 114);
  pylCtx.fillStyle = '#ffb25c';
  pylCtx.font = '700 42px "Barlow Condensed", sans-serif';
  pylCtx.fillText('HIGHWAY PETROL BUNK', 256, 174);

  const drawPriceRow = (y: number, label: string, price: string, color: string) => {
    pylCtx.fillStyle = '#120d0a';
    pylCtx.fillRect(36, y, 440, 112);
    pylCtx.strokeStyle = '#4c382a';
    pylCtx.lineWidth = 3;
    pylCtx.strokeRect(36, y, 440, 112);

    pylCtx.textAlign = 'left';
    pylCtx.fillStyle = '#e7d5bf';
    pylCtx.font = '600 42px "Barlow Condensed", sans-serif';
    pylCtx.fillText(label, 58, y + 70);

    pylCtx.textAlign = 'right';
    pylCtx.fillStyle = color;
    pylCtx.font = '700 56px "JetBrains Mono", monospace';
    pylCtx.fillText(price, 456, y + 74);
  };
  drawPriceRow(242, 'PETROL', '1.48', '#ff9b42');
  drawPriceRow(376, 'DIESEL', '1.32', '#ffd166');

  pylCtx.fillStyle = '#2b2019';
  pylCtx.fillRect(36, 514, 440, 88);
  pylCtx.textAlign = 'center';
  pylCtx.fillStyle = '#ffd9a8';
  pylCtx.font = '600 34px "Barlow Condensed", sans-serif';
  pylCtx.fillText('OPEN 24 HRS  ·  OIL & SPARES', 256, 570);

  // Organic weathered dust patina along bottom & corners of sign
  const signGrime = pylCtx.createRadialGradient(256, 320, 140, 256, 320, 390);
  signGrime.addColorStop(0, 'rgba(42, 26, 16, 0)');
  signGrime.addColorStop(1, 'rgba(32, 18, 11, 0.42)');
  pylCtx.fillStyle = signGrime;
  pylCtx.fillRect(0, 0, 512, 640);

  // 8. Storefront Fascia Sign
  const [stSignC, stSignCtx] = makeCanvas(768, 160);
  stSignCtx.fillStyle = '#241c16';
  stSignCtx.fillRect(0, 0, 768, 160);
  stSignCtx.fillStyle = '#c45b22';
  stSignCtx.fillRect(0, 0, 768, 16);
  stSignCtx.fillRect(0, 144, 768, 16);
  stSignCtx.textAlign = 'center';
  stSignCtx.fillStyle = '#f8e6ce';
  stSignCtx.font = '700 58px "Barlow Condensed", sans-serif';
  stSignCtx.fillText('HIGHWAY MART  &  SPARES', 384, 86);
  stSignCtx.fillStyle = '#e5a35a';
  stSignCtx.font = '600 26px "Barlow Condensed", sans-serif';
  stSignCtx.fillText('COFFEE · SNACKS · 15W-40 ENGINE OIL · BELTS · BULBS', 384, 128);
  const stGrime = stSignCtx.createLinearGradient(0, 0, 0, 160);
  stGrime.addColorStop(0, 'rgba(38, 22, 14, 0.28)');
  stGrime.addColorStop(0.5, 'rgba(38, 22, 14, 0)');
  stGrime.addColorStop(1, 'rgba(64, 38, 22, 0.34)');
  stSignCtx.fillStyle = stGrime;
  stSignCtx.fillRect(0, 0, 768, 160);

  // 8b. Outdoor Restroom Painted Fascia Sign ("RESTROOMS · MEN | WOMEN")
  const [rrC, rrCtx] = makeCanvas(512, 128);
  rrCtx.fillStyle = '#25343f';
  rrCtx.fillRect(0, 0, 512, 128);
  rrCtx.strokeStyle = '#d4c3a3';
  rrCtx.lineWidth = 6;
  rrCtx.strokeRect(8, 8, 496, 112);
  rrCtx.fillStyle = '#f2e8d5';
  rrCtx.textAlign = 'center';
  rrCtx.font = '700 54px "Barlow Condensed", sans-serif';
  rrCtx.fillText('RESTROOMS', 256, 68);
  rrCtx.fillStyle = '#e0a958';
  rrCtx.font = '600 24px "Barlow Condensed", sans-serif';
  rrCtx.fillText('MEN  ·  WASHBASIN  ·  WOMEN', 256, 104);
  const rrGrime = rrCtx.createLinearGradient(0, 0, 0, 128);
  rrGrime.addColorStop(0, 'rgba(20, 15, 12, 0.22)');
  rrGrime.addColorStop(0.5, 'rgba(20, 15, 12, 0)');
  rrGrime.addColorStop(1, 'rgba(64, 42, 24, 0.3)');
  rrCtx.fillStyle = rrGrime;
  rrCtx.fillRect(0, 0, 512, 128);

  // 9. Fuel Pump Dispenser Meter Screen
  const [pumpC, pumpCtx] = makeCanvas(256, 256);
  pumpCtx.fillStyle = '#181918';
  pumpCtx.fillRect(0, 0, 256, 256);
  pumpCtx.strokeStyle = '#686259';
  pumpCtx.lineWidth = 6;
  pumpCtx.strokeRect(10, 10, 236, 236);
  pumpCtx.fillStyle = '#1c2b21';
  pumpCtx.fillRect(24, 32, 208, 72);
  pumpCtx.fillRect(24, 124, 208, 64);
  pumpCtx.fillStyle = '#9be89d';
  pumpCtx.font = '700 38px "JetBrains Mono", monospace';
  pumpCtx.textAlign = 'right';
  pumpCtx.fillText('046.0 L', 218, 82);
  pumpCtx.fillStyle = '#ffb866';
  pumpCtx.font = '700 34px "JetBrains Mono", monospace';
  pumpCtx.fillText('$ 60.72', 218, 168);
  pumpCtx.fillStyle = '#d4c8b8';
  pumpCtx.font = '600 22px "Barlow Condensed", sans-serif';
  pumpCtx.textAlign = 'center';
  pumpCtx.fillText('PETROL / HIGH-SPEED DIESEL', 128, 224);

  // 10. Rusty Rural Road Signs with organic rust blooms
  const [sign1C, sign1Ctx] = makeCanvas(256, 256);
  sign1Ctx.fillStyle = '#c4832c';
  sign1Ctx.fillRect(0, 0, 256, 256);
  sign1Ctx.strokeStyle = '#241b15';
  sign1Ctx.lineWidth = 12;
  sign1Ctx.strokeRect(14, 14, 228, 228);
  sign1Ctx.fillStyle = '#241b15';
  sign1Ctx.textAlign = 'center';
  sign1Ctx.font = '700 50px "Barlow Condensed", sans-serif';
  sign1Ctx.fillText('FUEL', 128, 96);
  sign1Ctx.font = '700 34px "Barlow Condensed", sans-serif';
  sign1Ctx.fillText('SLOW DOWN', 128, 152);
  sign1Ctx.font = '600 28px "Barlow Condensed", sans-serif';
  sign1Ctx.fillText('50 METERS', 128, 202);
  for (let i = 0; i < 42; i++) {
    const rx = rand() * 256;
    const ry = rand() * 256;
    const rr = 6 + rand() * 18;
    const rg = sign1Ctx.createRadialGradient(rx, ry, 1, rx, ry, rr);
    rg.addColorStop(0, 'rgba(98, 40, 18, 0.42)');
    rg.addColorStop(1, 'rgba(98, 40, 18, 0)');
    sign1Ctx.fillStyle = rg;
    sign1Ctx.beginPath();
    sign1Ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    sign1Ctx.fill();
  }

  const [sign2C, sign2Ctx] = makeCanvas(256, 256);
  sign2Ctx.fillStyle = '#d4c9b9';
  sign2Ctx.fillRect(0, 0, 256, 256);
  sign2Ctx.fillStyle = '#d68b26';
  sign2Ctx.fillRect(0, 0, 256, 86);
  sign2Ctx.fillStyle = '#1f1916';
  sign2Ctx.textAlign = 'center';
  sign2Ctx.font = '700 44px "Barlow Condensed", sans-serif';
  sign2Ctx.fillText('NH - 44', 128, 60);
  sign2Ctx.font = '700 66px "Barlow Condensed", sans-serif';
  sign2Ctx.fillText('KM 44', 128, 174);
  sign2Ctx.font = '600 28px "Barlow Condensed", sans-serif';
  sign2Ctx.fillText('DUSKLINE', 128, 224);
  const kmDust = sign2Ctx.createLinearGradient(0, 170, 0, 256);
  kmDust.addColorStop(0, 'rgba(116, 68, 38, 0)');
  kmDust.addColorStop(1, 'rgba(104, 58, 32, 0.55)');
  sign2Ctx.fillStyle = kmDust;
  sign2Ctx.fillRect(0, 170, 256, 86);

  // 11. Soft radial contact shadow disc texture
  const [shadC, shadCtx] = makeCanvas(128, 128);
  const sg = shadCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  sg.addColorStop(0, 'rgba(10, 7, 5, 0.78)');
  sg.addColorStop(0.55, 'rgba(10, 7, 5, 0.34)');
  sg.addColorStop(1, 'rgba(10, 7, 5, 0)');
  shadCtx.fillStyle = sg;
  shadCtx.fillRect(0, 0, 128, 128);

  // 12. Retail Shelf Header Signs & Product Packaging Labels for Highway Mart
  const makeShelfBanner = (title: string, bg: string, accent: string): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(512, 96);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 512, 10);
    ctx.fillRect(0, 86, 512, 10);
    ctx.fillStyle = '#fff9f0';
    ctx.font = '700 44px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 50);
    return finalizeColorTexture(c, anisotropy);
  };

  const makeProductLabel = (
    bg: string,
    band: string,
    title: string,
    sub: string,
    textColor = '#ffffff',
  ): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = band;
    ctx.fillRect(0, 44, 256, 118);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 38, 256, 6);
    ctx.fillRect(0, 162, 256, 6);
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 50px "Barlow Condensed", sans-serif';
    ctx.fillText(title, 128, 92);
    ctx.font = '700 26px "Barlow Condensed", sans-serif';
    ctx.fillText(sub, 128, 136);
    // Small barcode / net weight block at bottom
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(72, 192, 112, 34);
    ctx.fillStyle = '#1d1c1a';
    for (let bx = 80; bx < 176; bx += 6) {
      ctx.fillRect(bx, 198, (bx % 12 === 0 ? 3 : 1.5), 22);
    }
    return finalizeColorTexture(c, anisotropy);
  };

  const shelfSnacksSignMap = makeShelfBanner('COFFEE · DRINKS · SNACKS', '#3a2415', '#e8a43c');
  const shelfOilSignMap = makeShelfBanner('MOTOR OIL · COOLANT', '#2a1c17', '#d94b29');
  const shelfPartsSignMap = makeShelfBanner('AUTO SPARE PARTS', '#1c2a36', '#568fb3');

  const labelWaterMap = makeProductLabel('#d8f0ff', '#1b72b8', 'PURE AQUA', '1L SPRING WATER', '#ffffff');
  const labelSnackMap = makeProductLabel('#c83e2b', '#f2be42', 'CRUNCH', 'ROASTED SNACKS', '#24140a');
  const labelOil15w40Map = makeProductLabel('#1e1d1c', '#e6a522', '15W-40', 'HEAVY DIESEL 4L', '#181410');
  const labelOil5w30Map = makeProductLabel('#1d3557', '#d4dce6', '5W-30', 'SYNTHETIC OIL', '#142238');
  const labelCoolantMap = makeProductLabel('#1b5e3c', '#74e39a', 'COOLANT', 'DESERT GRADE 2L', '#0c2919');
  const labelSparkPlugMap = makeProductLabel('#2c333b', '#e06b2b', 'SPARK 4X', 'COPPER PLUG SET', '#ffffff');
  const labelBulbBoxMap = makeProductLabel('#223247', '#f0c43c', 'H4 12V', 'HALOGEN BULB', '#181510');

  const asphaltMap = finalizeColorTexture(asphC, anisotropy, 16, 1);
  const asphaltBump = finalizeDataTexture(asphBC, anisotropy, 16, 1);
  const asphaltRoughness = finalizeDataTexture(asphRC, anisotropy, 16, 1);
  const corrugatedMap = finalizeColorTexture(corrC, anisotropy, 4, 2);
  const corrugatedBump = finalizeDataTexture(corrBC, anisotropy, 4, 2);
  const woodPlankMap = finalizeColorTexture(woodC, anisotropy, 2, 2);
  const woodPlankBump = finalizeDataTexture(woodBC, anisotropy, 2, 2);
  const canvasFabricBump = finalizeDataTexture(fabC, anisotropy, 4, 4);
  const pylonSignMap = finalizeColorTexture(pylC, anisotropy);
  const storeSignMap = finalizeColorTexture(stSignC, anisotropy);
  const restroomSignMap = finalizeColorTexture(rrC, anisotropy);
  const pumpDisplayMap = finalizeColorTexture(pumpC, anisotropy);
  const roadSignCurveMap = finalizeColorTexture(sign1C, anisotropy);
  const roadSignKmMap = finalizeColorTexture(sign2C, anisotropy);
  const contactShadowMap = finalizeColorTexture(shadC, 1);

  const all: THREE.Texture[] = [
    asphaltMap,
    asphaltBump,
    asphaltRoughness,
    dirtMap,
    dirtBump,
    concreteMap,
    concreteBump,
    stuccoMap,
    stuccoBump,
    corrugatedMap,
    corrugatedBump,
    rustMetalBump,
    rustMetalRoughness,
    woodPlankMap,
    woodPlankBump,
    canvasFabricBump,
    pylonSignMap,
    storeSignMap,
    restroomSignMap,
    shelfSnacksSignMap,
    shelfOilSignMap,
    shelfPartsSignMap,
    labelWaterMap,
    labelSnackMap,
    labelOil15w40Map,
    labelOil5w30Map,
    labelCoolantMap,
    labelSparkPlugMap,
    labelBulbBoxMap,
    pumpDisplayMap,
    roadSignCurveMap,
    roadSignKmMap,
    contactShadowMap,
  ];

  return {
    asphaltMap,
    asphaltBump,
    asphaltRoughness,
    dirtMap,
    dirtBump,
    concreteMap,
    concreteBump,
    stuccoMap,
    stuccoBump,
    corrugatedMap,
    corrugatedBump,
    rustMetalBump,
    rustMetalRoughness,
    woodPlankMap,
    woodPlankBump,
    canvasFabricBump,
    pylonSignMap,
    storeSignMap,
    restroomSignMap,
    shelfSnacksSignMap,
    shelfOilSignMap,
    shelfPartsSignMap,
    labelWaterMap,
    labelSnackMap,
    labelOil15w40Map,
    labelOil5w30Map,
    labelCoolantMap,
    labelSparkPlugMap,
    labelBulbBoxMap,
    pumpDisplayMap,
    roadSignCurveMap,
    roadSignKmMap,
    contactShadowMap,
    dispose: () => {
      for (const tex of all) tex.dispose();
    },
  };
}
