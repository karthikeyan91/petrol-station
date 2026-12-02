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

  // 1. Concrete forecourt slab (offset +0.05 above dirt ground to prevent Z-fighting)
  const apron = new THREE.Mesh(new THREE.BoxGeometry(22.5, 0.16, 14.5), concreteMat);
  apron.position.set(0, 0.08, 1.5);
  apron.receiveShadow = true;
  group.add(apron);

  // Subtle entrance concrete ramp skirts connecting forecourt to highway shoulder
  const rampMat = concreteMat;
  const rampFront = new THREE.Mesh(new THREE.BoxGeometry(22.5, 0.1, 2.4), rampMat);
  rampFront.position.set(0, 0.04, 9.6);
  rampFront.rotation.x = 0.035;
  rampFront.receiveShadow = true;
  group.add(rampFront);

  // 2. Raised concrete pump island curb
  const island = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.24, 2.15), concreteMat);
  island.position.set(0, 0.28, 2.2);
  island.castShadow = true;
  island.receiveShadow = true;
  group.add(island);

  // Yellow painted curb trim strip
  const curbTrim = new THREE.Mesh(new THREE.BoxGeometry(11.66, 0.08, 2.21), hazardYellowMat);
  curbTrim.position.set(0, 0.22, 2.2);
  group.add(curbTrim);

  // 3. Protective hazard bollards at island ends
  for (const bx of [-5.5, 5.5]) {
    for (const bz of [1.5, 2.9]) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.95, 10), hazardYellowMat);
      bollard.position.set(bx, 0.84, bz);
      bollard.castShadow = true;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 10), darkRubberMat);
      cap.position.y = 0.34;
      bollard.add(cap);
      group.add(bollard);
    }
  }

  // 4. Four structural steel canopy columns with bolted concrete plinths
  const colPositions: ReadonlyArray<[number, number]> = [
    [-4.9, 2.2],
    [4.9, 2.2],
    [-4.9, -1.6],
    [4.9, -1.6],
  ];
  for (const [cx, cz] of colPositions) {
    const colGroup = new THREE.Group();
    colGroup.position.set(cx, 0.16, cz);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.65, 0.72), concreteMat);
    plinth.position.y = 0.325;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    colGroup.add(plinth);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.36, 4.9, 0.36), rustedSteelMat);
    shaft.position.y = 2.95;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    colGroup.add(shaft);

    // Fluted I-beam side flanges for architectural silhouette
    const flangeA = new THREE.Mesh(new THREE.BoxGeometry(0.46, 4.85, 0.08), rustedSteelMat);
    flangeA.position.set(0, 2.95, 0.18);
    colGroup.add(flangeA);
    const flangeB = flangeA.clone();
    flangeB.position.z = -0.18;
    colGroup.add(flangeB);

    // Top gusset bracket
    const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.28, 0.82), fasciaRedMat);
    gusset.position.y = 5.26;
    colGroup.add(gusset);

    // Rain drainage pipe down rear columns
    if (cz < 0) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 5.2, 8), rustedSteelMat);
      pipe.position.set(0.24, 2.6, -0.2);
      colGroup.add(pipe);
    }

    group.add(colGroup);
  }

  // 5. Canopy Roof Structure (soffit + vermilion fascia + ochre livery band + corrugated deck)
  const canopyCenterZ = 1.6;
  const canopyY = 5.6;

  const soffit = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.18, 9.2), soffitMat);
  soffit.position.set(0, canopyY, canopyCenterZ);
  soffit.castShadow = true;
  soffit.receiveShadow = true;
  group.add(soffit);

  const fasciaMain = new THREE.Mesh(new THREE.BoxGeometry(15.8, 0.86, 9.6), fasciaRedMat);
  fasciaMain.position.set(0, canopyY + 0.45, canopyCenterZ);
  fasciaMain.castShadow = true;
  group.add(fasciaMain);

  const fasciaStripe = new THREE.Mesh(new THREE.BoxGeometry(15.9, 0.22, 9.7), fasciaOchreMat);
  fasciaStripe.position.set(0, canopyY + 0.38, canopyCenterZ);
  group.add(fasciaStripe);

  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.14, 9.3), roofMetalMat);
  roofDeck.position.set(0, canopyY + 0.94, canopyCenterZ);
  roofDeck.receiveShadow = true;
  group.add(roofDeck);

  // 6. Recessed Fluorescent Bay Light Fixtures on canopy underside
  const lightPositions: ReadonlyArray<[number, number]> = [
    [-3.4, 3.6],
    [3.4, 3.6],
    [-3.4, -0.2],
    [3.4, -0.2],
  ];
  for (let i = 0; i < lightPositions.length; i++) {
    const [lx, lz] = lightPositions[i];
    const housing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.52), rustedSteelMat);
    housing.position.set(lx, canopyY - 0.11, lz);
    group.add(housing);

    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0xfff1d6,
      emissive: 0xffd599,
      emissiveIntensity: i === 1 ? 1.6 : 2.1,
      roughness: 0.25,
    });
    bayLightMats.push(tubeMat);
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.34), tubeMat);
    tube.position.set(lx, canopyY - 0.16, lz);
    group.add(tube);
  }

  // 7. Two Composite 10-Part Fuel Dispenser Pumps
  const pumpDisplayMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.pumpDisplayMap,
    emissive: 0x62805b,
    emissiveMap: textures.pumpDisplayMap,
    emissiveIntensity: 0.55,
    roughness: 0.32,
  });

  const pumpPositionsX = [-2.8, 2.8];
  pumpPositionsX.forEach((px, idx) => {
    const pump = new THREE.Group();
    pump.position.set(px, 0.4, 2.2);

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

  // Ground contact shadow under canopy island
  const islandShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 4.4),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.36,
    }),
  );
  islandShadow.rotation.x = -Math.PI / 2;
  islandShadow.position.set(0, 0.175, 2.2);
  group.add(islandShadow);

  return { group, bayLightMats, pumpHitboxes, hoseMeshes };
}

/**
 * Builds the genuinely ENTERABLE Roadside Convenience Store ("Highway Mart & Spares"):
 * - Open 2.5m doorway with solid framed jambs so the player and customers walk right inside!
 * - Transparent glazed windows, interior tiled floor, service counter & cash register.
 * - 3 distinct physical 3D shelf displays (Snacks & Chai, Engine Oil, Spare Parts) with clickable hitboxes.
 * - Cutaway roof/awning group that smoothly hides when the player enters the store interior.
 */
export function buildConvenienceStore(textures: ProceduralTextureBundle): StoreBuildResult {
  const group = new THREE.Group();
  group.position.set(-4.2, 0, -9.0);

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

  // 1. Concrete foundation plinth + clean interior tiled floor
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.24, 7.6), concreteMat);
  plinth.position.set(0, 0.12, 0.4);
  plinth.receiveShadow = true;
  group.add(plinth);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(11.8, 5.5), interiorFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.26, -0.35);
  floor.receiveShadow = true;
  group.add(floor);

  // 2. Hollow Enterable Exterior + Interior Room Walls
  const wallH = 3.7;
  const wallY = 0.24 + wallH * 0.5;
  // Back wall (z = -3.1 local => world -12.1)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(12.2, wallH, 0.28), stuccoMat);
  backWall.position.set(0, wallY, -3.15);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  // Interior light back paneling
  const backInner = new THREE.Mesh(new THREE.PlaneGeometry(11.8, wallH - 0.1), interiorWallMat);
  backInner.position.set(0, wallY, -2.99);
  group.add(backInner);

  // Left & Right side walls (x = ±6.0 local => world -10.2 / +1.8)
  for (const sx of [-6.0, 6.0]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, wallH, 5.9), stuccoMat);
    sideWall.position.set(sx, wallY, -0.3);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    group.add(sideWall);
  }

  // Front wall (z = +2.55 local => world -6.45) split cleanly around the 2.5m OPEN DOORWAY at x = 0!
  // Left & right low knee walls + window pillars + glass panes
  for (const side of [-1, 1]) {
    const segCenterX = side * 3.62;
    const segW = 4.75;
    // Lower knee wall beneath storefront window
    const knee = new THREE.Mesh(new THREE.BoxGeometry(segW, 1.08, 0.26), stuccoMat);
    knee.position.set(segCenterX, 0.78, 2.55);
    knee.castShadow = true;
    knee.receiveShadow = true;
    group.add(knee);

    // Upper lintel above storefront window (hides with roof cutaway so interior view stays wide open)
    const header = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.9, 0.26), stuccoMat);
    header.position.set(segCenterX, 3.48, 2.55);
    roofCutawayGroup.add(header);

    // Corner/doorway jambs
    const outerPillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, 0.28), darkTrimMat);
    outerPillar.position.set(side * 5.92, wallY, 2.55);
    group.add(outerPillar);

    const doorJamb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.75, 0.3), darkTrimMat);
    doorJamb.position.set(side * 1.28, 1.62, 2.55);
    group.add(doorJamb);

    // Transparent glass storefront window so interior shelves & customers are visible from outside!
    const windowGlass = new THREE.Mesh(new THREE.PlaneGeometry(segW - 0.3, 1.75), clearWindowMat);
    windowGlass.position.set(segCenterX, 2.18, 2.55);
    group.add(windowGlass);
  }

  // Doorway overhead lintel + propped-open glass door leaf
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.96, 0.28), stuccoMat);
  doorHeader.position.set(0, 3.46, 2.55);
  roofCutawayGroup.add(doorHeader);

  const openDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.35, 0.08), darkTrimMat);
  openDoorLeaf.position.set(1.36, 1.44, 1.98);
  openDoorLeaf.rotation.y = Math.PI * 0.42;
  group.add(openDoorLeaf);

  // 3. INTERIOR FURNISHINGS: 3 Distinct Physical 3D Product Shelves along back wall
  // Local coordinates map directly to world STORE_SHELVES:
  // snacks: x = -4.1 (world -8.3), oil: x = 0.0 (world -4.2), parts: x = +4.1 (world -0.1)
  const shelfSpecs: ReadonlyArray<{
    category: 'snacks' | 'oil' | 'parts';
    localX: number;
    frameColor: number;
    productColors: number[];
  }> = [
    {
      category: 'snacks',
      localX: -4.1,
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
      localX: 4.1,
      frameColor: 0x3c444d,
      productColors: [0x262524, 0x9e8c76, 0xc97b36, 0x6b8aa3],
    },
  ];

  for (const spec of shelfSpecs) {
    const rack = new THREE.Group();
    rack.position.set(spec.localX, 0.26, -2.42);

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
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(12.3, 0.24, 6.0), stuccoMat);
  roofSlab.position.set(0, 4.02, -0.35);
  roofSlab.castShadow = true;
  roofCutawayGroup.add(roofSlab);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.34, 6.1), darkTrimMat);
  parapet.position.set(0, 4.24, -0.35);
  parapet.castShadow = true;
  roofCutawayGroup.add(parapet);

  const veranda = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.12, 2.65), metalRoofMat);
  veranda.position.set(0, 3.24, 3.65);
  veranda.rotation.x = 0.14;
  veranda.castShadow = true;
  veranda.receiveShadow = true;
  roofCutawayGroup.add(veranda);

  for (const px of [-5.8, -2.2, 2.2, 5.8]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 2.86, 8), darkTrimMat);
    post.position.set(px, 1.66, 4.75);
    post.castShadow = true;
    roofCutawayGroup.add(post);
  }

  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.storeSignMap,
    emissive: 0xffa04d,
    emissiveMap: textures.storeSignMap,
    emissiveIntensity: 0.45,
    roughness: 0.42,
  });
  const storeSign = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.25, 0.2), signMat);
  storeSign.position.set(0, 3.92, 2.75);
  storeSign.castShadow = true;
  roofCutawayGroup.add(storeSign);

  const tankStand = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 1.5), darkTrimMat);
  tankStand.position.set(3.8, 4.72, -1.2);
  roofCutawayGroup.add(tankStand);
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x3b4952, roughness: 0.7, metalness: 0.38 });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 1.48, 14), tankMat);
  tank.position.set(3.8, 5.72, -1.2);
  tank.castShadow = true;
  roofCutawayGroup.add(tank);

  const acBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.78, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x9b9286, roughness: 0.72, metalness: 0.3 }),
  );
  acBox.position.set(-4.1, 4.78, 0.6);
  acBox.castShadow = true;
  roofCutawayGroup.add(acBox);

  group.add(roofCutawayGroup);

  // 6. Roadside oil drums & stacked worn tires outside right flank of store
  const drumColors = [0x8f3320, 0x37525e, 0x9c6e29];
  const drumCoords: ReadonlyArray<[number, number, number]> = [
    [6.7, 0.52, 1.6],
    [7.45, 0.52, 1.15],
    [6.95, 0.52, 0.45],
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
    tire.position.set(6.95 + (t % 2) * 0.06, 0.14 + t * 0.25, 2.75);
    tire.castShadow = true;
    group.add(tire);
  }

  // Warm interior fluorescent overhead illumination (lights both the inside room & spills out doorway)
  const storeLight = new THREE.PointLight(0xffcb85, 13.5, 19, 1.5);
  storeLight.position.set(0, 3.1, -0.5);
  group.add(storeLight);

  // Exterior doorway click hitbox (walks player straight inside when outside)
  const storeHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 3.2, 1.6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  storeHitbox.position.set(0, 1.6, 3.1);
  storeHitbox.userData = { interactType: 'door_in' };
  group.add(storeHitbox);

  return { group, roofCutawayGroup, storeHitbox, shelfHitboxes, storeLight };
}

/**
 * Builds the tall Roadside Pylon Signboard (iconic tall landmark silhouette)
 * with animated flickering fluorescent/neon panels.
 */
export function buildPylonSign(textures: ProceduralTextureBundle): PylonBuildResult {
  const group = new THREE.Group();
  group.position.set(12.8, 0, 8.2);
  group.rotation.y = -0.32;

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

  // 1. Expansive Rural Terrain Ground (photorealistic seamless red-earth soil, bright zone tint so albedo is never darkened)
  const zoneSoilTint =
    zone.id === 'mile44' ? 0xffffff : zone.id === 'mile78' ? 0xffead6 : 0xe8ded4;
  const groundGeo = new THREE.PlaneGeometry(280, 280, 1, 1);
  const groundMat = new THREE.MeshStandardMaterial({
    color: zoneSoilTint,
    map: textures.dirtMap,
    bumpMap: textures.dirtBump,
    bumpScale: 0.16,
    roughness: 0.95,
    metalness: 0.02,
  });
  disposables.push(groundGeo, groundMat);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Weathered Two-Lane Rural Highway (offset +0.03 above dirt)
  const roadGeo = new THREE.PlaneGeometry(240, 11.2, 1, 1);
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.075,
    roughnessMap: textures.asphaltRoughness,
    roughness: 0.92,
    metalness: 0.05,
  });
  disposables.push(roadGeo, roadMat);
  const highway = new THREE.Mesh(roadGeo, roadMat);
  highway.rotation.x = -Math.PI / 2;
  highway.position.set(0, 0.03, 16.2);
  highway.receiveShadow = true;
  group.add(highway);

  // 3. Distant Natural Mesa & Scrub Hill Perimeter Ring (textured with earth/rock relief)
  const mesaGeo = new THREE.CylinderGeometry(8.5, 19, 1, 12);
  const mesaMat = new THREE.MeshStandardMaterial({
    color: zoneSoilTint,
    map: textures.dirtMap,
    bumpMap: textures.dirtBump,
    bumpScale: 0.2,
    roughness: 0.96,
    metalness: 0.02,
  });
  disposables.push(mesaGeo, mesaMat);

  const mesaCount = 24;
  const mesaInst = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaCount);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < mesaCount; i++) {
    const angle = (i / mesaCount) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    // Keep highway corridor along ±X open
    const dist = 102 + rand() * 36;
    const mx = Math.cos(angle) * dist;
    const mz = Math.sin(angle) * dist;
    if (Math.abs(mz - 16.2) < 20) {
      dummy.scale.set(0.001, 0.001, 0.001);
      dummy.position.set(mx, -5, mz);
    } else {
      const h = (5.0 + rand() * 8.5) * zone.mesaHeightScale;
      const sx = 1.4 + rand() * 2.1;
      const sz = 1.2 + rand() * 1.9;
      dummy.position.set(mx, h * 0.44, mz);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(sx, h, sz);
    }
    dummy.updateMatrix();
    mesaInst.setMatrixAt(i, dummy.matrix);
    col.setHex(0xdcc6b4).offsetHSL((rand() - 0.5) * 0.02, -0.04, (rand() - 0.5) * 0.08);
    mesaInst.setColorAt(i, col);
  }
  mesaInst.instanceMatrix.needsUpdate = true;
  if (mesaInst.instanceColor) mesaInst.instanceColor.needsUpdate = true;
  mesaInst.computeBoundingSphere();
  group.add(mesaInst);

  // 3b. Rusty Highway Guard Reflector Posts along far shoulder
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
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  const refCapGeo = new THREE.BoxGeometry(0.16, 0.14, 0.16);
  disposables.push(refPostGeo, refPostMat, refCapGeo, refCapMat);
  for (let rx = -66; rx <= 66; rx += 11) {
    const rPost = new THREE.Mesh(refPostGeo, refPostMat);
    rPost.position.set(rx, 0.44, 22.1);
    rPost.rotation.z = (rand() - 0.5) * 0.08;
    const rCap = new THREE.Mesh(refCapGeo, refCapMat);
    rCap.position.y = 0.32;
    rPost.add(rCap);
    group.add(rPost);
  }

  // 4. Rural Utility Power Poles (weathered wood grain) + Sagging Overhead Cables along highway edge
  const poleWoodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodPlankMap,
    bumpMap: textures.woodPlankBump,
    bumpScale: 0.06,
    roughness: 0.92,
    metalness: 0.04,
  });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x1a1512 });
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 8.6, 8);
  const crossArmGeo = new THREE.BoxGeometry(0.14, 0.14, 1.85);
  disposables.push(poleWoodMat, wireMat, poleGeo, crossArmGeo);

  const poleXs = [-78, -52, -26, 0, 26, 52, 78];
  const poleZ = -19.5;
  for (let i = 0; i < poleXs.length; i++) {
    const px = poleXs[i];
    const pole = new THREE.Mesh(poleGeo, poleWoodMat);
    pole.position.set(px, 4.2, poleZ);
    pole.rotation.z = (rand() - 0.5) * 0.05;
    pole.castShadow = true;
    const arm = new THREE.Mesh(crossArmGeo, poleWoodMat);
    arm.position.set(0, 3.6, 0);
    pole.add(arm);
    group.add(pole);

    if (i < poleXs.length - 1) {
      const nextX = poleXs[i + 1];
      for (const zOff of [-0.72, 0.72]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(px, 7.8, poleZ + zOff),
          new THREE.Vector3((px + nextX) * 0.5, 6.85, poleZ + zOff),
          new THREE.Vector3(nextX, 7.8, poleZ + zOff),
        ]);
        const wireGeo = new THREE.TubeGeometry(curve, 10, 0.02, 4, false);
        disposables.push(wireGeo);
        group.add(new THREE.Mesh(wireGeo, wireMat));
      }
    }
  }

  // 5. Old Weathered Rural Road Signs & Concrete Kilometer Milestone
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

  // Tilted rusty "FUEL / SLOW DOWN" sign left of apron
  const leftSign = new THREE.Group();
  leftSign.position.set(-16.2, 0, 10.4);
  leftSign.rotation.set(0.04, 0.22, -0.07);
  const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.7, 8), postMat);
  sPost.position.y = 1.35;
  sPost.castShadow = true;
  const sBoard = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.18, 0.06), signCurveMat);
  sBoard.position.y = 2.45;
  sBoard.castShadow = true;
  leftSign.add(sPost, sBoard);
  group.add(leftSign);

  // Concrete NH-44 KM milestone stone on roadside shoulder
  const milestone = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.08, 0.34), signKmMat);
  milestone.position.set(16.8, 0.5, 10.2);
  milestone.rotation.y = -0.18;
  milestone.rotation.z = 0.04;
  milestone.castShadow = true;
  milestone.receiveShadow = true;
  group.add(milestone);

  // 6. InstancedMesh Scattered Debris, Litter, Pebbles & Dry Scrub Bushes
  // (Grounded cleanly outside the paved highway surface)
  const debrisCount = zone.debrisCount;

  // 6a. Scattered roadside litter (weathered boxes, cardboard scraps, crushed oil tins)
  const litterGeo = new THREE.BoxGeometry(0.32, 0.14, 0.24);
  const litterMat = new THREE.MeshStandardMaterial({ color: 0xb79b7a, roughness: 0.88, metalness: 0.12 });
  disposables.push(litterGeo, litterMat);
  const litterInst = new THREE.InstancedMesh(litterGeo, litterMat, debrisCount);

  for (let i = 0; i < debrisCount; i++) {
    let lx = (rand() - 0.5) * 62;
    let lz = (rand() - 0.5) * 44;
    // Keep road asphalt lanes and pump bay driving zone mostly clean
    if (lz > 11.2 && lz < 21.0) lz += lz > 16 ? 6.5 : -4.2;
    if (Math.abs(lx) < 10 && lz > -3 && lz < 8) {
      lx += lx >= 0 ? 12.5 : -12.5;
    }
    const s = 0.55 + rand() * 1.15;
    dummy.position.set(lx, 0.07 * s, lz);
    dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    dummy.scale.set(s * (0.7 + rand() * 0.8), s * (0.5 + rand() * 0.9), s * (0.7 + rand() * 0.7));
    dummy.updateMatrix();
    litterInst.setMatrixAt(i, dummy.matrix);
    // Varied weathered cardboard, faded tin, bleached paper, rusty metal hues
    const palette = [0xb99d7c, 0x87543c, 0xc9b99f, 0x5c534b, 0x9c6d45];
    col.setHex(palette[i % palette.length]);
    litterInst.setColorAt(i, col);
  }
  litterInst.instanceMatrix.needsUpdate = true;
  if (litterInst.instanceColor) litterInst.instanceColor.needsUpdate = true;
  litterInst.computeBoundingSphere();
  group.add(litterInst);

  // 6b. Dry rural scrub bushes & weathered roadside rocks (InstancedMesh with organic mineral & foliage bump)
  const rockGeo = new THREE.DodecahedronGeometry(0.55, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.dirtMap,
    bumpMap: textures.dirtBump,
    bumpScale: 0.14,
    roughness: 0.94,
    metalness: 0.04,
  });
  const scrubGeo = new THREE.IcosahedronGeometry(0.56, 1);
  const scrubMat = new THREE.MeshStandardMaterial({
    color: 0x6b643e,
    bumpMap: textures.canvasFabricBump,
    bumpScale: 0.12,
    roughness: 0.96,
    metalness: 0.02,
  });
  disposables.push(rockGeo, rockMat, scrubGeo, scrubMat);

  const rockCount = 46;
  const scrubCount = 42;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const scrubInst = new THREE.InstancedMesh(scrubGeo, scrubMat, scrubCount);

  for (let i = 0; i < rockCount; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 16 + rand() * 44;
    let rx = Math.cos(angle) * dist;
    let rz = Math.sin(angle) * dist;
    if (rz > 10.2 && rz < 22.0) rz += rz > 16 ? 7.5 : -6.5;
    if (Math.abs(rx) < 13 && rz > -13 && rz < 10) rx += rx >= 0 ? 15 : -15;
    const s = 0.5 + rand() * 1.45;
    dummy.position.set(rx, s * 0.25, rz);
    dummy.rotation.set(rand(), rand() * Math.PI, rand());
    dummy.scale.set(s * 1.3, s * 0.65, s);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    col.setHex(zone.terrainColor).offsetHSL(0, -0.05, (rand() - 0.5) * 0.14);
    rockInst.setColorAt(i, col);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  for (let i = 0; i < scrubCount; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 15 + rand() * 46;
    let sx = Math.cos(angle) * dist;
    let sz = Math.sin(angle) * dist;
    if (sz > 10.2 && sz < 22.2) sz += sz > 16 ? 7.5 : -6.5;
    if (Math.abs(sx) < 13 && sz > -13 && sz < 10) sx += sx >= 0 ? 15 : -15;
    const s = 0.55 + rand() * 1.15;
    dummy.position.set(sx, s * 0.36, sz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s * 1.25, s * 0.78, s * 1.15);
    dummy.updateMatrix();
    scrubInst.setMatrixAt(i, dummy.matrix);
    col.setHex(0x635b38).offsetHSL((rand() - 0.5) * 0.04, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.1);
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
