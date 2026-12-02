import * as THREE from 'three';
import type { ZoneConfig } from '../sim/types';
import type { ProceduralTextureBundle } from './textures';

export interface CanopyBuildResult {
  group: THREE.Group;
  bayLightMats: THREE.MeshStandardMaterial[];
  pumpHitboxes: THREE.Mesh[];
  hoseMeshes: THREE.Mesh[];
}

export interface PylonBuildResult {
  group: THREE.Group;
  signEmissiveMat: THREE.MeshStandardMaterial;
  neonAccentMat: THREE.MeshStandardMaterial;
  signLight: THREE.PointLight;
}

export interface StoreBuildResult {
  group: THREE.Group;
  roofCutawayGroup: THREE.Group;
  storeHitbox: THREE.Mesh;
  shelfHitboxes: THREE.Mesh[];
  storeLight: THREE.PointLight;
}

export interface RestroomBuildResult {
  group: THREE.Group;
  restroomHitbox: THREE.Mesh;
  restroomLight: THREE.PointLight;
  sconceBulbMat: THREE.MeshStandardMaterial;
}

export interface RuralZoneBuildResult {
  group: THREE.Group;
  dispose: () => void;
}

function makeSeededRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds the hero Petrol Bunk Canopy, Concrete Apron, Pump Island, Bollards,
 * and 2 composite 10-part Fuel Dispensers with TubeGeometry hoses.
 */
export function buildPetrolBunkCanopy(textures: ProceduralTextureBundle): CanopyBuildResult {
  const group = new THREE.Group();
  const bayLightMats: THREE.MeshStandardMaterial[] = [];
  const pumpHitboxes: THREE.Mesh[] = [];
  const hoseMeshes: THREE.Mesh[] = [];

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.06,
    roughness: 0.88,
    metalness: 0.04,
  });

  const rustedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x52443d,
    bumpMap: textures.rustMetalBump,
    bumpScale: 0.045,
    roughnessMap: textures.rustMetalRoughness,
    roughness: 0.78,
    metalness: 0.52,
  });

  const fasciaRedMat = new THREE.MeshStandardMaterial({
    color: 0x99351e,
    bumpMap: textures.rustMetalBump,
    bumpScale: 0.035,
    roughnessMap: textures.rustMetalRoughness,
    roughness: 0.68,
    metalness: 0.22,
  });

  const fasciaOchreMat = new THREE.MeshStandardMaterial({
    color: 0xcf8434,
    bumpMap: textures.rustMetalBump,
    bumpScale: 0.03,
    roughnessMap: textures.rustMetalRoughness,
    roughness: 0.62,
    metalness: 0.24,
  });

  const roofMetalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.corrugatedMap,
    bumpMap: textures.corrugatedBump,
    bumpScale: 0.08,
    roughness: 0.72,
    metalness: 0.44,
  });

  const soffitMat = new THREE.MeshStandardMaterial({
    color: 0xc7bfb2,
    roughness: 0.82,
    metalness: 0.08,
  });

  const hazardYellowMat = new THREE.MeshStandardMaterial({
    color: 0xd69a2c,
    roughness: 0.55,
    metalness: 0.2,
  });

  const darkRubberMat = new THREE.MeshStandardMaterial({
    color: 0x1e1c1a,
    roughness: 0.88,
    metalness: 0.06,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xc8c0b4,
    roughness: 0.22,
    metalness: 0.86,
  });

  // 1. Expansive 3x Concrete Forecourt Apron Slab (48m x 28m, covering bays, courtyard, store & restroom walkway)
  const apron = new THREE.Mesh(new THREE.BoxGeometry(48.0, 0.16, 28.0), concreteMat);
  apron.position.set(0, 0.08, -0.5);
  apron.receiveShadow = true;
  group.add(apron);

  // Wide concrete entrance & exit ramp skirts connecting forecourt smoothly to highway shoulder
  const rampFront = new THREE.Mesh(new THREE.BoxGeometry(46.0, 0.1, 3.2), concreteMat);
  rampFront.position.set(0, 0.04, 14.9);
  rampFront.rotation.x = 0.032;
  rampFront.receiveShadow = true;
  group.add(rampFront);

  // Subtle painted parking bays & lane arrows in the spacious north courtyard
  const lanePaintMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d4, roughness: 0.85 });
  for (const px of [-2.0, 1.5, 5.0, 8.5]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 4.6), lanePaintMat);
    stripe.position.set(px, 0.165, -10.8);
    group.add(stripe);
  }

  // 2. Long Raised Concrete Pump Island Curb (20.4m wide for spacious 2-bay rig clearance)
  const island = new THREE.Mesh(new THREE.BoxGeometry(20.4, 0.24, 2.35), concreteMat);
  island.position.set(0, 0.28, 2.6);
  island.castShadow = true;
  island.receiveShadow = true;
  group.add(island);

  // Yellow painted curb trim strip
  const curbTrim = new THREE.Mesh(new THREE.BoxGeometry(20.46, 0.08, 2.41), hazardYellowMat);
  curbTrim.position.set(0, 0.22, 2.6);
  group.add(curbTrim);

  // 3. Protective hazard bollards at island ends & center divider
  for (const bx of [-9.8, -0.6, 0.6, 9.8]) {
    for (const bz of [1.85, 3.35]) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.95, 10), hazardYellowMat);
      bollard.position.set(bx, 0.84, bz);
      bollard.castShadow = true;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 10), darkRubberMat);
      cap.position.y = 0.34;
      bollard.add(cap);
      group.add(bollard);
    }
  }

  // Air & Water free service tower at the center of the expanded pump island
  const airBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.48, 0.44), fasciaOchreMat);
  airBox.position.set(0, 1.14, 2.6);
  airBox.castShadow = true;
  const airGauge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), chromeMat);
  airGauge.rotation.x = Math.PI / 2;
  airGauge.position.set(0, 1.56, 2.83);
  group.add(airBox, airGauge);

  // 4. Six Structural Steel Canopy Columns with Bolted Concrete Plinths
  const colPositions: ReadonlyArray<[number, number]> = [
    [-9.2, 2.6],
    [0.0, 2.6],
    [9.2, 2.6],
    [-9.2, -2.4],
    [0.0, -2.4],
    [9.2, -2.4],
  ];
  for (const [cx, cz] of colPositions) {
    const colGroup = new THREE.Group();
    colGroup.position.set(cx, 0.16, cz);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.65, 0.76), concreteMat);
    plinth.position.y = 0.325;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    colGroup.add(plinth);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.38, 5.2, 0.38), rustedSteelMat);
    shaft.position.y = 3.1;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    colGroup.add(shaft);

    const flangeA = new THREE.Mesh(new THREE.BoxGeometry(0.48, 5.15, 0.08), rustedSteelMat);
    flangeA.position.set(0, 3.1, 0.19);
    colGroup.add(flangeA);
    const flangeB = flangeA.clone();
    flangeB.position.z = -0.19;
    colGroup.add(flangeB);

    const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.28, 0.88), fasciaRedMat);
    gusset.position.y = 5.56;
    colGroup.add(gusset);

    if (cz < 0) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 5.5, 8), rustedSteelMat);
      pipe.position.set(0.25, 2.75, -0.2);
      colGroup.add(pipe);
    }

    group.add(colGroup);
  }

  // 5. Expansive Canopy Roof Structure (26.0m wide x 13.6m deep)
  const canopyCenterZ = 2.0;
  const canopyY = 5.9;

  const soffit = new THREE.Mesh(new THREE.BoxGeometry(25.6, 0.18, 13.2), soffitMat);
  soffit.position.set(0, canopyY, canopyCenterZ);
  soffit.castShadow = true;
  soffit.receiveShadow = true;
  group.add(soffit);

  const fasciaMain = new THREE.Mesh(new THREE.BoxGeometry(26.2, 0.92, 13.8), fasciaRedMat);
  fasciaMain.position.set(0, canopyY + 0.48, canopyCenterZ);
  fasciaMain.castShadow = true;
  group.add(fasciaMain);

  const fasciaStripe = new THREE.Mesh(new THREE.BoxGeometry(26.3, 0.24, 13.9), fasciaOchreMat);
  fasciaStripe.position.set(0, canopyY + 0.4, canopyCenterZ);
  group.add(fasciaStripe);

  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(25.7, 0.14, 13.3), roofMetalMat);
  roofDeck.position.set(0, canopyY + 1.0, canopyCenterZ);
  roofDeck.receiveShadow = true;
  group.add(roofDeck);

  // 6. Recessed Crisp Daylight-White Fluorescent Bay Light Fixtures on canopy underside
  const lightPositions: ReadonlyArray<[number, number]> = [
    [-6.2, 5.2],
    [6.2, 5.2],
    [-6.2, -0.6],
    [6.2, -0.6],
  ];
  for (let i = 0; i < lightPositions.length; i++) {
    const [lx, lz] = lightPositions[i];
    const housing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.62), rustedSteelMat);
    housing.position.set(lx, canopyY - 0.11, lz);
    group.add(housing);

    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0xf7fbff,
      emissive: 0xeaf4ff,
      emissiveIntensity: 0.45,
      roughness: 0.22,
    });
    bayLightMats.push(tubeMat);
    const tube = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.06, 0.42), tubeMat);
    tube.position.set(lx, canopyY - 0.16, lz);
    group.add(tube);
  }

  // 7. Two Composite 10-Part Fuel Dispenser Pumps spaced 12.4m apart
  const pumpDisplayMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.pumpDisplayMap,
    emissive: 0x62805b,
    emissiveMap: textures.pumpDisplayMap,
    emissiveIntensity: 0.55,
    roughness: 0.32,
  });

  const pumpPositionsX = [-6.2, 6.2];
  pumpPositionsX.forEach((px, idx) => {
    const pump = new THREE.Group();
    pump.position.set(px, 0.4, 2.6);

    // 1. Stepped steel base plinth
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.22, 0.72), rustedSteelMat);
    base.position.y = 0.11;
    base.castShadow = true;
    pump.add(base);

    // 2. Main lower enameled cabinet
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 1.38, 0.58),
      idx === 0 ? fasciaRedMat : fasciaOchreMat,
    );
    body.position.y = 0.91;
    body.castShadow = true;
    body.receiveShadow = true;
    pump.add(body);

    // 3. Recessed chrome bezel frame
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.62), chromeMat);
    bezel.position.y = 1.48;
    pump.add(bezel);

    // 4. Front & back lit dispenser meter displays
    const screenF = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.56), pumpDisplayMat);
    screenF.position.set(0, 1.48, 0.32);
    pump.add(screenF);
    const screenB = screenF.clone();
    screenB.position.z = -0.32;
    screenB.rotation.y = Math.PI;
    pump.add(screenB);

    // 5. Rounded top cap dome
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.64), rustedSteelMat);
    topCap.position.y = 2.02;
    topCap.castShadow = true;
    pump.add(topCap);

    // 6. Side nozzle holster
    const holster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.18), darkRubberMat);
    holster.position.set(0.48, 1.15, 0.08);
    pump.add(holster);

    // 7. Chrome trigger nozzle seated in holster
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.34, 8), chromeMat);
    nozzle.position.set(0.51, 1.24, 0.08);
    nozzle.rotation.z = -0.32;
    pump.add(nozzle);

    // 8. Curved rubber fuel hose via TubeGeometry
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.42, 1.88, 0.04),
      new THREE.Vector3(0.74, 1.42, 0.14),
      new THREE.Vector3(0.68, 0.55, 0.16),
      new THREE.Vector3(0.51, 1.12, 0.08),
    ]);
    const hoseGeo = new THREE.TubeGeometry(hoseCurve, 14, 0.032, 7, false);
    const hose = new THREE.Mesh(hoseGeo, darkRubberMat);
    hose.castShadow = true;
    pump.add(hose);
    hoseMeshes.push(hose);

    // 9. Overhead steel hose spring mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6), chromeMat);
    mast.position.set(0.32, 2.38, 0);
    pump.add(mast);

    // 10. Clickable proxy hitbox for Bay refueling
    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 2.6, 1.6),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitbox.position.y = 1.3;
    hitbox.userData = { interactType: 'bay', bayIndex: idx };
    pump.add(hitbox);
    pumpHitboxes.push(hitbox);

    group.add(pump);
  });

  // Ground contact shadow under expanded canopy island
  const islandShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(23.5, 5.2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.3,
    }),
  );
  islandShadow.rotation.x = -Math.PI / 2;
  islandShadow.position.set(0, 0.175, 2.6);
  group.add(islandShadow);

  return { group, bayLightMats, pumpHitboxes, hoseMeshes };
}

/**
 * Builds the genuinely ENTERABLE Roadside Convenience Store ("Highway Mart & Spares"):
 * Positioned spaciously at (-11.0, 0, -15.6) on the 3x station grounds with wide open doorway,
 * transparent storefront glass, interior tiled floor, 3 physical shelves, checkout counter, and cutaway roof.
 */
export function buildConvenienceStore(textures: ProceduralTextureBundle): StoreBuildResult {
  const group = new THREE.Group();
  group.position.set(-11.0, 0, -15.6);

  const roofCutawayGroup = new THREE.Group();
  const shelfHitboxes: THREE.Mesh[] = [];

  const stuccoMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stuccoMap,
    bumpMap: textures.stuccoBump,
    bumpScale: 0.075,
    roughness: 0.9,
    metalness: 0.03,
  });

  const interiorWallMat = new THREE.MeshStandardMaterial({
    color: 0xdfd3be,
    bumpMap: textures.stuccoBump,
    bumpScale: 0.03,
    roughness: 0.92,
  });

  const metalRoofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.corrugatedMap,
    bumpMap: textures.corrugatedBump,
    bumpScale: 0.08,
    roughness: 0.68,
    metalness: 0.48,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x352b25,
    bumpMap: textures.rustMetalBump,
    bumpScale: 0.04,
    roughness: 0.76,
    metalness: 0.34,
  });

  const clearWindowMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe4bd,
    transparent: true,
    opacity: 0.24,
    roughness: 0.14,
    metalness: 0.15,
    depthWrite: false,
  });

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.concreteMap,
    roughness: 0.92,
    metalness: 0.03,
  });

  const interiorFloorMat = new THREE.MeshStandardMaterial({
    color: 0xd9cbb8,
    map: textures.concreteMap,
    roughness: 0.78,
    metalness: 0.06,
  });

  const woodCounterMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodPlankMap,
    bumpMap: textures.woodPlankBump,
    bumpScale: 0.05,
    roughness: 0.78,
  });

  // 1. Concrete foundation plinth + clean interior tiled floor (14.4m x 6.8m store)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.24, 8.8), concreteMat);
  plinth.position.set(0, 0.12, 0.4);
  plinth.receiveShadow = true;
  group.add(plinth);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 6.4), interiorFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.26, -0.1);
  floor.receiveShadow = true;
  group.add(floor);

  // 2. Hollow Enterable Exterior + Interior Room Walls
  const wallH = 3.9;
  const wallY = 0.24 + wallH * 0.5;
  // Back wall (z = -3.4 local => world -19.0)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14.4, wallH, 0.28), stuccoMat);
  backWall.position.set(0, wallY, -3.4);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  // Interior light back paneling
  const backInner = new THREE.Mesh(new THREE.PlaneGeometry(14.0, wallH - 0.1), interiorWallMat);
  backInner.position.set(0, wallY, -3.24);
  group.add(backInner);

  // Left & Right side walls (x = ±7.1 local => world -18.1 / -3.9)
  for (const sx of [-7.1, 7.1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, wallH, 6.8), stuccoMat);
    sideWall.position.set(sx, wallY, 0.0);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    group.add(sideWall);
  }

  // Front wall (z = +3.35 local => world -12.25) split cleanly around the 2.9m OPEN DOORWAY at x = 0!
  for (const side of [-1, 1]) {
    const segCenterX = side * 4.25;
    const segW = 5.6;
    const knee = new THREE.Mesh(new THREE.BoxGeometry(segW, 1.08, 0.26), stuccoMat);
    knee.position.set(segCenterX, 0.78, 3.35);
    knee.castShadow = true;
    knee.receiveShadow = true;
    group.add(knee);

    const header = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.96, 0.26), stuccoMat);
    header.position.set(segCenterX, 3.62, 3.35);
    roofCutawayGroup.add(header);

    const outerPillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, 0.28), darkTrimMat);
    outerPillar.position.set(side * 7.0, wallY, 3.35);
    group.add(outerPillar);

    const doorJamb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.9, 0.3), darkTrimMat);
    doorJamb.position.set(side * 1.48, 1.68, 3.35);
    group.add(doorJamb);

    const windowGlass = new THREE.Mesh(new THREE.PlaneGeometry(segW - 0.3, 1.85), clearWindowMat);
    windowGlass.position.set(segCenterX, 2.22, 3.35);
    group.add(windowGlass);
  }

  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.02, 0.28), stuccoMat);
  doorHeader.position.set(0, 3.6, 3.35);
  roofCutawayGroup.add(doorHeader);

  const openDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.45, 0.08), darkTrimMat);
  openDoorLeaf.position.set(1.56, 1.5, 2.75);
  openDoorLeaf.rotation.y = Math.PI * 0.42;
  group.add(openDoorLeaf);

  // 3. INTERIOR FURNISHINGS: 3 Distinct Physical 3D Product Shelves along back wall
  // Local coordinates map directly to world STORE_SHELVES:
  // snacks: x = -4.6 (world -15.6), oil: x = 0.0 (world -11.0), parts: x = +4.6 (world -6.4)
  const shelfSpecs: ReadonlyArray<{
    category: 'snacks' | 'oil' | 'parts';
    localX: number;
    frameColor: number;
    productColors: number[];
  }> = [
    {
      category: 'snacks',
      localX: -4.6,
      frameColor: 0x6b472b,
      productColors: [0xe69f38, 0xd45b2c, 0x5aa6c4, 0xe8c75a],
    },
    {
      category: 'oil',
      localX: 0.0,
      frameColor: 0x453b35,
      productColors: [0xc4361d, 0xd9962b, 0x3b7857, 0x2f5f85],
    },
    {
      category: 'parts',
      localX: 4.6,
      frameColor: 0x3c444d,
      productColors: [0x262524, 0x9e8c76, 0xc97b36, 0x6b8aa3],
    },
  ];

  for (const spec of shelfSpecs) {
    const rack = new THREE.Group();
    rack.position.set(spec.localX, 0.26, -2.65);

    const frameMat = new THREE.MeshStandardMaterial({
      color: spec.frameColor,
      roughness: 0.72,
      metalness: spec.category === 'snacks' ? 0.08 : 0.45,
    });

    // Rack side uprights
    for (const ux of [-1.25, 1.25]) {
      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.1, 0.62), frameMat);
      upright.position.set(ux, 1.05, 0);
      upright.castShadow = true;
      rack.add(upright);
    }

    // 3 horizontal shelf tiers populated with colorful 3D products (cans, oil jugs, parts boxes)
    for (let tier = 0; tier < 3; tier++) {
      const ty = 0.48 + tier * 0.62;
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.07, 0.62), frameMat);
      board.position.set(0, ty, 0);
      rack.add(board);

      for (let slot = 0; slot < 5; slot++) {
        const px = -0.96 + slot * 0.48;
        const prodMat = new THREE.MeshStandardMaterial({
          color: spec.productColors[(slot + tier) % spec.productColors.length],
          roughness: spec.category === 'oil' ? 0.35 : 0.65,
          metalness: spec.category === 'parts' ? 0.42 : 0.12,
        });
        const prod =
          spec.category === 'oil'
            ? new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.34, 8), prodMat)
            : spec.category === 'parts' && tier === 2
              ? new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 6, 12), prodMat)
              : new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.22), prodMat);
        prod.position.set(px, ty + 0.2, (slot % 2 === 0 ? 0.08 : -0.06));
        rack.add(prod);
      }
    }

    // Glowing category header strip above shelf so players spot Snacks / Oil / Parts instantly
    const badgeColor =
      spec.category === 'snacks' ? 0xe8a43c : spec.category === 'oil' ? 0xd94b29 : 0x568fb3;
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.14, 0.08),
      new THREE.MeshStandardMaterial({
        color: badgeColor,
        emissive: badgeColor,
        emissiveIntensity: 0.75,
        roughness: 0.3,
      }),
    );
    badge.position.set(0, 2.2, 0.28);
    rack.add(badge);

    // Clickable shelf hitbox
    const shelfHit = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 2.4, 1.2),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    shelfHit.position.set(0, 1.2, 0.2);
    shelfHit.userData = { interactType: 'shelf', category: spec.category };
    rack.add(shelfHit);
    shelfHitboxes.push(shelfHit);

    group.add(rack);
  }

  // 4. Interior Service Checkout Counter + Vintage Cash Register + Brass Chai Urn
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.96, 0.85), woodCounterMat);
  counter.position.set(0, 0.74, -0.45);
  counter.castShadow = true;
  counter.receiveShadow = true;
  group.add(counter);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.09, 0.96), darkTrimMat);
  counterTop.position.set(0, 1.25, -0.45);
  group.add(counterTop);

  const register = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.38, 0.44),
    new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.45, metalness: 0.55 }),
  );
  register.position.set(0.95, 1.48, -0.45);
  group.add(register);

  const chaiUrn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 0.48, 12),
    new THREE.MeshStandardMaterial({ color: 0xd49c42, roughness: 0.28, metalness: 0.82 }),
  );
  chaiUrn.position.set(-1.35, 1.53, -0.45);
  group.add(chaiUrn);

  // 5. Cutaway Roof, Parapet, Veranda Awning, Storefront Sign, Water Tank & AC Box
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.24, 7.0), stuccoMat);
  roofSlab.position.set(0, 4.22, -0.05);
  roofSlab.castShadow = true;
  roofCutawayGroup.add(roofSlab);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.34, 7.1), darkTrimMat);
  parapet.position.set(0, 4.44, -0.05);
  parapet.castShadow = true;
  roofCutawayGroup.add(parapet);

  const veranda = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.12, 2.95), metalRoofMat);
  veranda.position.set(0, 3.44, 4.65);
  veranda.rotation.x = 0.14;
  veranda.castShadow = true;
  veranda.receiveShadow = true;
  roofCutawayGroup.add(veranda);

  for (const px of [-6.9, -2.5, 2.5, 6.9]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 3.06, 8), darkTrimMat);
    post.position.set(px, 1.76, 5.9);
    post.castShadow = true;
    roofCutawayGroup.add(post);
  }

  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.storeSignMap,
    emissive: 0xffd7a8,
    emissiveMap: textures.storeSignMap,
    emissiveIntensity: 0.25,
    roughness: 0.42,
  });
  const storeSign = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.32, 0.2), signMat);
  storeSign.position.set(0, 4.15, 3.55);
  storeSign.castShadow = true;
  roofCutawayGroup.add(storeSign);

  const tankStand = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 1.5), darkTrimMat);
  tankStand.position.set(4.6, 4.92, -1.2);
  roofCutawayGroup.add(tankStand);
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x3b4952, roughness: 0.7, metalness: 0.38 });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 1.48, 14), tankMat);
  tank.position.set(4.6, 5.92, -1.2);
  tank.castShadow = true;
  roofCutawayGroup.add(tank);

  const acBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.78, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x9b9286, roughness: 0.72, metalness: 0.3 }),
  );
  acBox.position.set(-4.8, 4.98, 0.6);
  acBox.castShadow = true;
  roofCutawayGroup.add(acBox);

  group.add(roofCutawayGroup);

  // 6. Roadside oil drums & stacked worn tires outside left flank of store
  const drumColors = [0x8f3320, 0x37525e, 0x9c6e29];
  const drumCoords: ReadonlyArray<[number, number, number]> = [
    [-8.1, 0.52, 1.6],
    [-8.85, 0.52, 1.15],
    [-8.35, 0.52, 0.45],
  ];
  drumCoords.forEach(([dx, dy, dz], i) => {
    const drumMat = new THREE.MeshStandardMaterial({
      color: drumColors[i % drumColors.length],
      bumpMap: textures.rustMetalBump,
      bumpScale: 0.035,
      roughness: 0.64,
      metalness: 0.42,
    });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.02, 14), drumMat);
    drum.position.set(dx, dy, dz);
    drum.castShadow = true;
    drum.receiveShadow = true;
    group.add(drum);
  });

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1f1d1b, roughness: 0.92, metalness: 0.04 });
  const tireGeo = new THREE.TorusGeometry(0.34, 0.13, 10, 16);
  for (let t = 0; t < 3; t++) {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.x = Math.PI / 2;
    tire.position.set(-8.35 + (t % 2) * 0.06, 0.14 + t * 0.25, 2.75);
    tire.castShadow = true;
    group.add(tire);
  }

  // Interior overhead illumination (brightens at dusk/night & when inside store)
  const storeLight = new THREE.PointLight(0xfff1dc, 10.0, 22, 1.5);
  storeLight.position.set(0, 3.3, -0.3);
  group.add(storeLight);

  // Exterior doorway click hitbox
  const storeHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 3.4, 1.8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  storeHitbox.position.set(0, 1.7, 3.8);
  storeHitbox.userData = { interactType: 'door_in' };
  group.add(storeHitbox);

  return { group, roofCutawayGroup, storeHitbox, shelfHitboxes, storeLight };
}

/**
 * Builds the standalone Outdoor Restroom Building on the east wing of the enlarged station grounds,
 * complete with concrete walkway, twin Men/Women paneled doors, weathered RESTROOMS sign,
 * exterior handwash basin & chrome faucet, night wall sconce lamp, and rest-area benches.
 */
export function buildOutdoorRestroom(textures: ProceduralTextureBundle): RestroomBuildResult {
  const group = new THREE.Group();
  group.position.set(15.5, 0, -14.8);

  const stuccoMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    map: textures.stuccoMap,
    bumpMap: textures.stuccoBump,
    bumpScale: 0.065,
    roughness: 0.88,
    metalness: 0.03,
  });

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.concreteMap,
    roughness: 0.9,
    metalness: 0.03,
  });

  const metalRoofMat = new THREE.MeshStandardMaterial({
    color: 0xd9dde0,
    map: textures.corrugatedMap,
    bumpMap: textures.corrugatedBump,
    bumpScale: 0.08,
    roughness: 0.65,
    metalness: 0.45,
  });

  const doorWoodMat = new THREE.MeshStandardMaterial({
    color: 0x6b4b35,
    map: textures.woodPlankMap,
    bumpMap: textures.woodPlankBump,
    bumpScale: 0.045,
    roughness: 0.78,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x35393e,
    roughness: 0.72,
    metalness: 0.36,
  });

  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xf4f6f8,
    roughness: 0.22,
    metalness: 0.05,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd0d4d8,
    roughness: 0.2,
    metalness: 0.88,
  });

  // 1. Concrete Foundation Pad + Connecting Courtyard Walkway Strip toward Highway Mart
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.24, 6.8), concreteMat);
  plinth.position.set(0, 0.12, 0.4);
  plinth.receiveShadow = true;
  group.add(plinth);

  // Connecting sidewalk strip heading west toward Highway Mart
  const walkway = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.14, 2.4), concreteMat);
  walkway.position.set(-12.2, 0.09, 2.6);
  walkway.receiveShadow = true;
  group.add(walkway);

  // Two wooden traveler benches along the courtyard walkway
  for (const bx of [-10.5, -6.5]) {
    const bench = new THREE.Group();
    bench.position.set(bx, 0.16, 1.8);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.09, 0.56), doorWoodMat);
    seat.position.y = 0.48;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 0.08), doorWoodMat);
    back.position.set(0, 0.8, -0.24);
    back.rotation.x = -0.14;
    back.castShadow = true;
    for (const lx of [-0.85, 0.85]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.48), darkTrimMat);
      leg.position.set(lx, 0.24, 0);
      bench.add(leg);
    }
    bench.add(seat, back);
    group.add(bench);
  }

  // 2. Main Restroom Building Block (8.4m wide x 3.5m tall x 5.2m deep)
  const body = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.45, 5.2), stuccoMat);
  body.position.set(0, 1.96, -0.2);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Lower stone-grey splash wainscot band around exterior base
  const wainscot = new THREE.Mesh(
    new THREE.BoxGeometry(8.48, 0.92, 5.28),
    new THREE.MeshStandardMaterial({ color: 0x6b7075, roughness: 0.88 }),
  );
  wainscot.position.set(0, 0.7, -0.2);
  group.add(wainscot);

  // Sloped corrugated roof with generous front awning overhang + eaves
  const roof = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.16, 7.2), metalRoofMat);
  roof.position.set(0, 3.82, 0.3);
  roof.rotation.x = 0.08;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Roof support posts flanking front apron
  for (const px of [-4.2, 4.2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 3.38, 8), darkTrimMat);
    post.position.set(px, 1.92, 3.45);
    post.castShadow = true;
    group.add(post);
  }

  // Rooftop ventilation stacks
  for (const vx of [-2.0, 2.0]) {
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.72, 10), darkTrimMat);
    vent.position.set(vx, 4.18, -1.3);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 10), darkTrimMat);
    cap.position.y = 0.42;
    vent.add(cap);
    group.add(vent);
  }

  // 3. Painted "RESTROOMS" Fascia Sign above doors
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.restroomSignMap,
    emissive: 0xdce8f2,
    emissiveMap: textures.restroomSignMap,
    emissiveIntensity: 0.22,
    roughness: 0.45,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.96, 0.16), signMat);
  signBoard.position.set(0, 3.24, 2.48);
  signBoard.castShadow = true;
  group.add(signBoard);

  // 4. Twin Men & Women Recessed Doors with Frame, Brass Handles, and Colored Plaques
  const doorSpecs: ReadonlyArray<{ x: number; badgeHex: number }> = [
    { x: -2.25, badgeHex: 0x3a6fa3 }, // Men
    { x: 2.25, badgeHex: 0xb84c5e },  // Women
  ];
  for (const ds of doorSpecs) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.32, 0.14), darkTrimMat);
    frame.position.set(ds.x, 1.4, 2.4);
    group.add(frame);

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.14, 2.2, 0.08), doorWoodMat);
    door.position.set(ds.x, 1.36, 2.44);
    door.castShadow = true;
    group.add(door);

    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), chromeMat);
    handle.position.set(ds.x + 0.42, 1.24, 2.52);
    group.add(handle);

    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.36, 0.04),
      new THREE.MeshStandardMaterial({ color: ds.badgeHex, roughness: 0.4 }),
    );
    plaque.position.set(ds.x, 1.88, 2.5);
    group.add(plaque);

    // High frosted privacy louver window beside each door
    const louver = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.48, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xbfd0db, roughness: 0.3, metalness: 0.1 }),
    );
    louver.position.set(ds.x + (ds.x < 0 ? -1.35 : 1.35), 2.35, 2.42);
    group.add(louver);
  }

  // 5. Center Exterior Ceramic Handwash Basin, Mirror, Chrome Tap & Drain Pipe
  const basin = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 0.52), ceramicMat);
  basin.position.set(0, 1.08, 2.66);
  basin.castShadow = true;
  group.add(basin);

  const drainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 8), darkTrimMat);
  drainPipe.position.set(0, 0.62, 2.62);
  group.add(drainPipe);

  const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.24, 8), chromeMat);
  faucet.rotation.x = Math.PI / 2;
  faucet.position.set(0, 1.3, 2.52);
  group.add(faucet);

  const mirror = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.92, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xcfe0ec, roughness: 0.1, metalness: 0.85 }),
  );
  mirror.position.set(0, 1.92, 2.43);
  group.add(mirror);

  // Roadside trash bin beside the restroom
  const bin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.24, 0.78, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b4d3e, roughness: 0.75, metalness: 0.25 }),
  );
  bin.position.set(-4.65, 0.62, 2.8);
  bin.castShadow = true;
  group.add(bin);

  // 6. Exterior Wall Sconce Light (automatically lights up softly at dusk & brightly at night)
  const sconceHousing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.22), darkTrimMat);
  sconceHousing.position.set(0, 2.68, 2.52);
  group.add(sconceHousing);

  const sconceBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8eb,
    emissive: 0xffe4b8,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  const sconceBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), sconceBulbMat);
  sconceBulb.position.set(0, 2.58, 2.56);
  group.add(sconceBulb);

  const restroomLight = new THREE.PointLight(0xfff0d4, 2.5, 18, 1.5);
  restroomLight.position.set(0, 2.5, 3.2);
  group.add(restroomLight);

  // 7. Clickable hitbox for maintaining / cleaning the outdoor restroom
  const restroomHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 3.6, 5.6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  restroomHitbox.position.set(0, 1.8, 0.2);
  restroomHitbox.userData = { interactType: 'restroom' };
  group.add(restroomHitbox);

  return { group, restroomHitbox, restroomLight, sconceBulbMat };
}

/**
 * Builds the tall Roadside Pylon Signboard (iconic tall landmark silhouette)
 * placed prominently on the eastern exit of the 3x station grounds.
 */
export function buildPylonSign(textures: ProceduralTextureBundle): PylonBuildResult {
  const group = new THREE.Group();
  group.position.set(24.5, 0, 11.8);
  group.rotation.y = -0.3;

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x473a33,
    roughness: 0.66,
    metalness: 0.56,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x7a7267,
    roughness: 0.92,
    metalness: 0.03,
  });

  // 1. Concrete footing block
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.65, 1.4), concreteMat);
  base.position.y = 0.325;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // 2. Twin vertical steel I-beam legs
  for (const lx of [-0.72, 0.72]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 10.6, 0.28), steelMat);
    leg.position.set(lx, 5.5, 0);
    leg.castShadow = true;
    group.add(leg);
  }

  // 3. Cross braces & maintenance ladder rungs
  for (let y = 1.6; y <= 6.0; y += 0.9) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 0.1), steelMat);
    rung.position.set(0, y, 0);
    group.add(rung);
  }

  // 4. Signboard metal cabinet frame
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(3.5, 4.45, 0.52), steelMat);
  cabinet.position.set(0, 8.85, 0);
  cabinet.castShadow = true;
  group.add(cabinet);

  // 5. Backlit Front & Rear Sign Faces (animated via emissiveIntensity flicker)
  const signEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.pylonSignMap,
    emissive: 0xffa652,
    emissiveMap: textures.pylonSignMap,
    emissiveIntensity: 1.5,
    roughness: 0.35,
  });
  const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(3.26, 4.2), signEmissiveMat);
  frontFace.position.set(0, 8.85, 0.27);
  group.add(frontFace);

  const backFace = frontFace.clone();
  backFace.position.z = -0.27;
  backFace.rotation.y = Math.PI;
  group.add(backFace);

  // 6. Top neon accent tube rail (flickers dramatically in dusk fog)
  const neonAccentMat = new THREE.MeshStandardMaterial({
    color: 0xffc478,
    emissive: 0xff6e2b,
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });
  const neonTop = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.14, 0.58), neonAccentMat);
  neonTop.position.set(0, 11.12, 0);
  group.add(neonTop);

  // 7. Local flicker glow point light
  const signLight = new THREE.PointLight(0xff8e3c, 16, 22, 1.6);
  signLight.position.set(0, 8.8, 1.2);
  group.add(signLight);

  return { group, signEmissiveMat, neonAccentMat, signLight };
}

/**
 * Builds the zone-specific rural highway terrain, weathered asphalt highway,
 * distant mesas/hills, wooden power poles with sagging TubeGeometry cables,
 * tilted old road signs, and InstancedMesh scattered debris/litter & dry scrub bushes.
 * Fully disposable so switching zones cleanly reclaims GPU memory.
 */
export function buildRuralZoneEnvironment(
  zone: ZoneConfig,
  textures: ProceduralTextureBundle,
): RuralZoneBuildResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const rand = makeSeededRand(zone.id === 'mile44' ? 4409 : zone.id === 'mile78' ? 7817 : 11233);

  // 1. Expansive Rural Terrain Ground (sunlit natural gravel & dry meadow)
  const zoneSoilTint =
    zone.id === 'mile44' ? 0xffffff : zone.id === 'mile78' ? 0xf6f0e6 : 0xf4f4f0;
  const groundGeo = new THREE.PlaneGeometry(380, 380, 1, 1);
  const groundMat = new THREE.MeshStandardMaterial({
    color: zoneSoilTint,
    map: textures.dirtMap,
    bumpMap: textures.dirtBump,
    bumpScale: 0.14,
    roughness: 0.94,
    metalness: 0.02,
  });
  disposables.push(groundGeo, groundMat);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Weathered Two-Lane Rural Highway (offset +0.03 above ground, shifted to z = 21.4 for 3x apron)
  const roadGeo = new THREE.PlaneGeometry(340, 12.6, 1, 1);
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.075,
    roughnessMap: textures.asphaltRoughness,
    roughness: 0.9,
    metalness: 0.04,
  });
  disposables.push(roadGeo, roadMat);
  const highway = new THREE.Mesh(roadGeo, roadMat);
  highway.rotation.x = -Math.PI / 2;
  highway.position.set(0, 0.03, 21.4);
  highway.receiveShadow = true;
  group.add(highway);

  // 3. Distant Natural Ridge & Scrub Hill Perimeter Ring
  const mesaGeo = new THREE.CylinderGeometry(10.5, 22, 1, 12);
  const mesaMat = new THREE.MeshStandardMaterial({
    color: zoneSoilTint,
    map: textures.dirtMap,
    bumpMap: textures.dirtBump,
    bumpScale: 0.18,
    roughness: 0.95,
    metalness: 0.02,
  });
  disposables.push(mesaGeo, mesaMat);

  const mesaCount = 24;
  const mesaInst = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaCount);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < mesaCount; i++) {
    const angle = (i / mesaCount) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    const dist = 128 + rand() * 42;
    const mx = Math.cos(angle) * dist;
    const mz = Math.sin(angle) * dist;
    if (Math.abs(mz - 21.4) < 24) {
      dummy.scale.set(0.001, 0.001, 0.001);
      dummy.position.set(mx, -5, mz);
    } else {
      const h = (5.5 + rand() * 9.0) * zone.mesaHeightScale;
      const sx = 1.6 + rand() * 2.2;
      const sz = 1.4 + rand() * 2.0;
      dummy.position.set(mx, h * 0.44, mz);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(sx, h, sz);
    }
    dummy.updateMatrix();
    mesaInst.setMatrixAt(i, dummy.matrix);
    col.setHex(0xd4d0c5).offsetHSL((rand() - 0.5) * 0.02, -0.05, (rand() - 0.5) * 0.06);
    mesaInst.setColorAt(i, col);
  }
  mesaInst.instanceMatrix.needsUpdate = true;
  if (mesaInst.instanceColor) mesaInst.instanceColor.needsUpdate = true;
  mesaInst.computeBoundingSphere();
  group.add(mesaInst);

  // 3b. Highway Guard Reflector Posts along far shoulder (z = 28.4)
  const refPostGeo = new THREE.BoxGeometry(0.14, 0.92, 0.14);
  const refPostMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.concreteMap,
    roughness: 0.82,
    metalness: 0.08,
  });
  const refCapMat = new THREE.MeshStandardMaterial({
    color: 0xe66a2e,
    emissive: 0xd9561a,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const refCapGeo = new THREE.BoxGeometry(0.16, 0.14, 0.16);
  disposables.push(refPostGeo, refPostMat, refCapGeo, refCapMat);
  for (let rx = -96; rx <= 96; rx += 12) {
    const rPost = new THREE.Mesh(refPostGeo, refPostMat);
    rPost.position.set(rx, 0.44, 28.4);
    rPost.rotation.z = (rand() - 0.5) * 0.06;
    const rCap = new THREE.Mesh(refCapGeo, refCapMat);
    rCap.position.y = 0.32;
    rPost.add(rCap);
    group.add(rPost);
  }

  // 4. Rural Utility Power Poles + Sagging Overhead Cables cleanly behind expanded buildings (z = -28.5)
  const poleWoodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodPlankMap,
    bumpMap: textures.woodPlankBump,
    bumpScale: 0.06,
    roughness: 0.92,
    metalness: 0.04,
  });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x22201e });
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 8.8, 8);
  const crossArmGeo = new THREE.BoxGeometry(0.14, 0.14, 1.85);
  disposables.push(poleWoodMat, wireMat, poleGeo, crossArmGeo);

  const poleXs = [-112, -80, -48, -16, 16, 48, 80, 112];
  const poleZ = -28.5;
  for (let i = 0; i < poleXs.length; i++) {
    const px = poleXs[i];
    const pole = new THREE.Mesh(poleGeo, poleWoodMat);
    pole.position.set(px, 4.3, poleZ);
    pole.rotation.z = (rand() - 0.5) * 0.04;
    pole.castShadow = true;
    const arm = new THREE.Mesh(crossArmGeo, poleWoodMat);
    arm.position.set(0, 3.65, 0);
    pole.add(arm);
    group.add(pole);

    if (i < poleXs.length - 1) {
      const nextX = poleXs[i + 1];
      for (const zOff of [-0.72, 0.72]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(px, 7.95, poleZ + zOff),
          new THREE.Vector3((px + nextX) * 0.5, 6.95, poleZ + zOff),
          new THREE.Vector3(nextX, 7.95, poleZ + zOff),
        ]);
        const wireGeo = new THREE.TubeGeometry(curve, 10, 0.02, 4, false);
        disposables.push(wireGeo);
        group.add(new THREE.Mesh(wireGeo, wireMat));
      }
    }
  }

  // 5. Old Weathered Rural Road Signs & Concrete Kilometer Milestone flanking expanded apron
  const postMat = new THREE.MeshStandardMaterial({ color: 0x625850, roughness: 0.7, metalness: 0.55 });
  const signCurveMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.roadSignCurveMap,
    roughness: 0.65,
    metalness: 0.25,
  });
  const signKmMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.roadSignKmMap,
    roughness: 0.85,
    metalness: 0.05,
  });
  disposables.push(postMat, signCurveMat, signKmMat);

  const leftSign = new THREE.Group();
  leftSign.position.set(-28.5, 0, 14.2);
  leftSign.rotation.set(0.03, 0.22, -0.05);
  const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.7, 8), postMat);
  sPost.position.y = 1.35;
  sPost.castShadow = true;
  const sBoard = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.18, 0.06), signCurveMat);
  sBoard.position.y = 2.45;
  sBoard.castShadow = true;
  leftSign.add(sPost, sBoard);
  group.add(leftSign);

  const milestone = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.08, 0.34), signKmMat);
  milestone.position.set(29.2, 0.5, 14.0);
  milestone.rotation.y = -0.18;
  milestone.rotation.z = 0.03;
  milestone.castShadow = true;
  milestone.receiveShadow = true;
  group.add(milestone);

  // 6. InstancedMesh Scattered Debris, Rocks & Dry Scrub Bushes cleanly outside the 3x apron & highway
  const debrisCount = zone.debrisCount;

  const litterGeo = new THREE.BoxGeometry(0.32, 0.14, 0.24);
  const litterMat = new THREE.MeshStandardMaterial({ color: 0xb7a995, roughness: 0.88, metalness: 0.12 });
  disposables.push(litterGeo, litterMat);
  const litterInst = new THREE.InstancedMesh(litterGeo, litterMat, debrisCount);

  for (let i = 0; i < debrisCount; i++) {
    let lx = (rand() - 0.5) * 96;
    let lz = (rand() - 0.5) * 68;
    // Keep highway corridor and entire expanded 48x28 apron + buildings clear
    if (lz > 14.5 && lz < 29.0) lz += lz > 21.4 ? 9.0 : -8.5;
    if (Math.abs(lx) < 26 && lz > -22 && lz < 15.5) {
      lx += lx >= 0 ? 27.5 : -27.5;
    }
    const s = 0.55 + rand() * 1.15;
    dummy.position.set(lx, 0.07 * s, lz);
    dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    dummy.scale.set(s * (0.7 + rand() * 0.8), s * (0.5 + rand() * 0.9), s * (0.7 + rand() * 0.7));
    dummy.updateMatrix();
    litterInst.setMatrixAt(i, dummy.matrix);
    const palette = [0xb9aa96, 0x8a7968, 0xc9c2b4, 0x625d58, 0x9c8b74];
    col.setHex(palette[i % palette.length]);
    litterInst.setColorAt(i, col);
  }
  litterInst.instanceMatrix.needsUpdate = true;
  if (litterInst.instanceColor) litterInst.instanceColor.needsUpdate = true;
  litterInst.computeBoundingSphere();
  group.add(litterInst);

  const rockGeo = new THREE.DodecahedronGeometry(0.55, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.dirtMap,
    bumpMap: textures.dirtBump,
    bumpScale: 0.14,
    roughness: 0.94,
    metalness: 0.04,
  });
  const scrubGeo = new THREE.IcosahedronGeometry(0.62, 1);
  const scrubMat = new THREE.MeshStandardMaterial({
    color: 0x5d6e45,
    bumpMap: textures.canvasFabricBump,
    bumpScale: 0.12,
    roughness: 0.94,
    metalness: 0.02,
  });
  disposables.push(rockGeo, rockMat, scrubGeo, scrubMat);

  const rockCount = 54;
  const scrubCount = 54;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const scrubInst = new THREE.InstancedMesh(scrubGeo, scrubMat, scrubCount);

  for (let i = 0; i < rockCount; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 29 + rand() * 58;
    let rx = Math.cos(angle) * dist;
    let rz = Math.sin(angle) * dist;
    if (rz > 13.5 && rz < 29.5) rz += rz > 21.4 ? 10.5 : -9.5;
    if (Math.abs(rx) < 27 && rz > -23 && rz < 15.5) rx += rx >= 0 ? 28 : -28;
    const s = 0.55 + rand() * 1.45;
    dummy.position.set(rx, s * 0.25, rz);
    dummy.rotation.set(rand(), rand() * Math.PI, rand());
    dummy.scale.set(s * 1.3, s * 0.65, s);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    col.setHex(zone.terrainColor).offsetHSL(0, -0.04, (rand() - 0.5) * 0.12);
    rockInst.setColorAt(i, col);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  for (let i = 0; i < scrubCount; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 28 + rand() * 60;
    let sx = Math.cos(angle) * dist;
    let sz = Math.sin(angle) * dist;
    if (sz > 13.5 && sz < 29.5) sz += sz > 21.4 ? 10.5 : -9.5;
    if (Math.abs(sx) < 27 && sz > -23 && sz < 15.5) sx += sx >= 0 ? 28 : -28;
    const s = 0.6 + rand() * 1.25;
    dummy.position.set(sx, s * 0.36, sz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s * 1.25, s * 0.78, s * 1.15);
    dummy.updateMatrix();
    scrubInst.setMatrixAt(i, dummy.matrix);
    col.setHex(0x617347).offsetHSL((rand() - 0.5) * 0.04, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.1);
    scrubInst.setColorAt(i, col);
  }
  scrubInst.instanceMatrix.needsUpdate = true;
  if (scrubInst.instanceColor) scrubInst.instanceColor.needsUpdate = true;
  scrubInst.computeBoundingSphere();
  group.add(scrubInst);

  return {
    group,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
