import * as THREE from 'three';
import type { StoreCategory, ZoneConfig } from '../sim/types';
import type { ProceduralTextureBundle } from './textures';

export interface CanopyBuildResult {
  group: THREE.Group;
  bayLightMats: THREE.MeshStandardMaterial[];
  pumpHitboxes: THREE.Mesh[];
  hoseMeshes: THREE.Mesh[];
  concreteMat: THREE.MeshStandardMaterial;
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
  shelfProductSlots: Record<StoreCategory, THREE.Object3D[]>;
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
  highwayMat: THREE.MeshStandardMaterial;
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

  // 1. Massive Concrete Travel Plaza Apron Slab (116m x 54.5m, spanning 4-bay canopy, Car Wash, EV Plaza, Mart, Diner, Restrooms, Tank Yard, 2-Bay Garage & Weighbridge)
  const apron = new THREE.Mesh(new THREE.BoxGeometry(116.0, 0.16, 54.5), concreteMat);
  apron.position.set(0, 0.08, -4.75);
  apron.receiveShadow = true;
  group.add(apron);

  // Wide concrete entrance & exit ramp skirts connecting plaza smoothly to highway shoulder
  const rampFront = new THREE.Mesh(new THREE.BoxGeometry(112.0, 0.1, 4.6), concreteMat);
  rampFront.position.set(0, 0.04, 24.4);
  rampFront.rotation.x = 0.026;
  rampFront.receiveShadow = true;
  group.add(rampFront);

  // Painted parking bays (north courtyard car stalls + east heavy-rig rest parking + crosswalk)
  const lanePaintMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d4, roughness: 0.85 });
  // North visitor car parking stalls along courtyard promenade
  for (const px of [-6.0, -2.4, 1.2, 4.8, 8.4, 12.0, 15.6]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 4.8), lanePaintMat);
    stripe.position.set(px, 0.165, -16.6);
    group.add(stripe);
  }
  // East heavy truck rest-stop parking lanes (cleanly between 2-Bay Garage and Truck Weighbridge)
  for (const tz of [-5.2, -0.4, 4.4]) {
    const truckLine = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.02, 0.18), lanePaintMat);
    truckLine.position.set(39.0, 0.165, tz);
    group.add(truckLine);
  }
  // Pedestrian zebra crosswalk linking Highway Mart entrance to the main fuel canopy
  for (let i = 0; i < 6; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.02, 0.45), lanePaintMat);
    bar.position.set(-18.0, 0.165, -14.8 + i * 1.15);
    group.add(bar);
  }

  // 2. Monumental Raised Concrete Pump Island Curb (42.0m wide for 4 spacious heavy-rig bays)
  const island = new THREE.Mesh(new THREE.BoxGeometry(42.0, 0.24, 2.6), concreteMat);
  island.position.set(0, 0.28, 3.6);
  island.castShadow = true;
  island.receiveShadow = true;
  group.add(island);

  // Yellow painted curb trim strip
  const curbTrim = new THREE.Mesh(new THREE.BoxGeometry(42.08, 0.08, 2.68), hazardYellowMat);
  curbTrim.position.set(0, 0.22, 3.6);
  group.add(curbTrim);

  // 3. Protective hazard bollards flanking each bay along the 42m island
  for (const bx of [-20.4, -11.0, 0.0, 11.0, 20.4]) {
    for (const bz of [2.75, 4.45]) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.98, 10), hazardYellowMat);
      bollard.position.set(bx, 0.85, bz);
      bollard.castShadow = true;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 10), darkRubberMat);
      cap.position.y = 0.36;
      bollard.add(cap);
      group.add(bollard);
    }
  }

  // Twin Air & Water free service towers on the expanded 42m pump island
  for (const ax of [-11.0, 11.0]) {
    const airBox = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.52, 0.46), fasciaOchreMat);
    airBox.position.set(ax, 1.16, 3.6);
    airBox.castShadow = true;
    const airGauge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), chromeMat);
    airGauge.rotation.x = Math.PI / 2;
    airGauge.position.set(ax, 1.58, 3.84);
    group.add(airBox, airGauge);
  }

  // 4. Eight Heavy Structural Steel Canopy Columns with Bolted Concrete Plinths
  const colPositions: ReadonlyArray<[number, number]> = [
    [-18.0, 3.6],
    [-6.0, 3.6],
    [6.0, 3.6],
    [18.0, 3.6],
    [-18.0, -2.8],
    [-6.0, -2.8],
    [6.0, -2.8],
    [18.0, -2.8],
  ];
  for (const [cx, cz] of colPositions) {
    const colGroup = new THREE.Group();
    colGroup.position.set(cx, 0.16, cz);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.86), concreteMat);
    plinth.position.y = 0.36;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    colGroup.add(plinth);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.44, 5.9, 0.44), rustedSteelMat);
    shaft.position.y = 3.45;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    colGroup.add(shaft);

    const flangeA = new THREE.Mesh(new THREE.BoxGeometry(0.56, 5.85, 0.09), rustedSteelMat);
    flangeA.position.set(0, 3.45, 0.22);
    colGroup.add(flangeA);
    const flangeB = flangeA.clone();
    flangeB.position.z = -0.22;
    colGroup.add(flangeB);

    const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.32, 0.98), fasciaRedMat);
    gusset.position.y = 6.26;
    colGroup.add(gusset);

    if (cz < 0) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6.2, 8), rustedSteelMat);
      pipe.position.set(0.28, 3.1, -0.24);
      colGroup.add(pipe);
    }

    group.add(colGroup);
  }

  // 5. Grand 4-Bay Mega Canopy Roof Structure (48.0m wide x 20.0m deep, 6.6m clearance)
  const canopyCenterZ = 2.6;
  const canopyY = 6.6;

  const soffit = new THREE.Mesh(new THREE.BoxGeometry(47.4, 0.2, 19.4), soffitMat);
  soffit.position.set(0, canopyY, canopyCenterZ);
  soffit.castShadow = true;
  soffit.receiveShadow = true;
  group.add(soffit);

  const fasciaMain = new THREE.Mesh(new THREE.BoxGeometry(48.2, 1.08, 20.2), fasciaRedMat);
  fasciaMain.position.set(0, canopyY + 0.54, canopyCenterZ);
  fasciaMain.castShadow = true;
  group.add(fasciaMain);

  const fasciaStripe = new THREE.Mesh(new THREE.BoxGeometry(48.35, 0.28, 20.35), fasciaOchreMat);
  fasciaStripe.position.set(0, canopyY + 0.45, canopyCenterZ);
  group.add(fasciaStripe);

  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(47.5, 0.16, 19.5), roofMetalMat);
  roofDeck.position.set(0, canopyY + 1.16, canopyCenterZ);
  roofDeck.receiveShadow = true;
  group.add(roofDeck);

  // 6. Eight Recessed Crisp Daylight-White Fluorescent Bay Light Fixtures on canopy underside
  const lightPositions: ReadonlyArray<[number, number]> = [
    [-16.5, 7.6],
    [-5.5, 7.6],
    [5.5, 7.6],
    [16.5, 7.6],
    [-16.5, -1.2],
    [-5.5, -1.2],
    [5.5, -1.2],
    [16.5, -1.2],
  ];
  for (let i = 0; i < lightPositions.length; i++) {
    const [lx, lz] = lightPositions[i];
    const housing = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 0.68), rustedSteelMat);
    housing.position.set(lx, canopyY - 0.12, lz);
    group.add(housing);

    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0xf7fbff,
      emissive: 0xeaf4ff,
      emissiveIntensity: 0.45,
      roughness: 0.22,
    });
    bayLightMats.push(tubeMat);
    const tube = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.06, 0.46), tubeMat);
    tube.position.set(lx, canopyY - 0.18, lz);
    group.add(tube);
  }

  // 7. Four Composite 10-Part Fuel Dispenser Pumps spaced 11.0m apart along the 42m island
  const pumpDisplayMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.pumpDisplayMap,
    emissive: 0x62805b,
    emissiveMap: textures.pumpDisplayMap,
    emissiveIntensity: 0.55,
    roughness: 0.32,
  });

  const pumpPositionsX = [-16.5, -5.5, 5.5, 16.5];
  pumpPositionsX.forEach((px, idx) => {
    const pump = new THREE.Group();
    pump.position.set(px, 0.4, 3.6);

    // 1. Stepped steel base plinth
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.22, 0.72), rustedSteelMat);
    base.position.y = 0.11;
    base.castShadow = true;
    pump.add(base);

    // 2. Main lower enameled cabinet (alternating crimson petrol & ochre diesel finishes)
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 1.38, 0.58),
      idx % 2 === 0 ? fasciaRedMat : fasciaOchreMat,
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

  // Ground contact shadow under expanded 42m canopy island
  const islandShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(45.0, 6.4),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.3,
    }),
  );
  islandShadow.rotation.x = -Math.PI / 2;
  islandShadow.position.set(0, 0.175, 3.6);
  group.add(islandShadow);

  // 8. West Fuel Storage Tank Yard (bulk Petrol & Diesel cylindrical tanks on concrete saddles + safety bund)
  const tankYard = new THREE.Group();
  tankYard.position.set(-37.0, 0.16, -11.0);
  const tankBodyMat = new THREE.MeshStandardMaterial({
    color: 0xeae6dc,
    roughness: 0.42,
    metalness: 0.38,
  });
  // Concrete containment bund floor & perimeter low curbs
  const bundFloor = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.18, 8.6), concreteMat);
  bundFloor.position.y = 0.09;
  bundFloor.receiveShadow = true;
  tankYard.add(bundFloor);
  for (const bz of [-4.2, 4.2]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.65, 0.24), concreteMat);
    wall.position.set(0, 0.38, bz);
    wall.castShadow = true;
    tankYard.add(wall);
  }
  for (const bx of [-4.7, 4.7]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, 8.6), concreteMat);
    wall.position.set(bx, 0.38, 0);
    wall.castShadow = true;
    tankYard.add(wall);
  }
  // Twin elevated horizontal industrial storage tanks with accent stripe & vent stacks
  for (let t = 0; t < 2; t++) {
    const tz = t === 0 ? -2.0 : 2.0;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 7.0, 16), tankBodyMat);
    cyl.rotation.z = Math.PI / 2;
    cyl.position.set(0, 2.35, tz);
    cyl.castShadow = true;
    cyl.receiveShadow = true;
    tankYard.add(cyl);

    // End dome caps
    for (const ex of [-3.5, 3.5]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1.38, 14, 10), tankBodyMat);
      cap.scale.set(0.38, 1, 1);
      cap.position.set(ex, 2.35, tz);
      tankYard.add(cap);
    }

    // Color-coded fuel band (red petrol / ochre diesel)
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(1.41, 1.41, 0.9, 16),
      t === 0 ? fasciaRedMat : fasciaOchreMat,
    );
    band.rotation.z = Math.PI / 2;
    band.position.set(0, 2.35, tz);
    tankYard.add(band);

    // Twin concrete cradle saddles
    for (const sx of [-2.2, 2.2]) {
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 2.1), concreteMat);
      saddle.position.set(sx, 0.78, tz);
      saddle.castShadow = true;
      tankYard.add(saddle);
    }

    // Tall pressure vent pipe
    const ventPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), rustedSteelMat);
    ventPipe.position.set(-2.6, 4.4, tz);
    tankYard.add(ventPipe);
  }
  // Protective corner hazard bollards around tank yard
  for (const bx of [-5.2, 5.2]) {
    for (const bz of [-4.7, 4.7]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.05, 8), hazardYellowMat);
      b.position.set(bx, 0.52, bz);
      b.castShadow = true;
      tankYard.add(b);
    }
  }
  group.add(tankYard);

  return { group, bayLightMats, pumpHitboxes, hoseMeshes, concreteMat };
}

/**
 * Builds the genuinely ENTERABLE Roadside Convenience Store ("Highway Mart & Spares"):
 * Positioned spaciously at (-18.0, 0, -23.0) on the mega travel plaza with wide open doorway,
 * transparent storefront glass, interior tiled floor, 3 physical shelves, checkout counter, and cutaway roof.
 */
export function buildConvenienceStore(textures: ProceduralTextureBundle): StoreBuildResult {
  const group = new THREE.Group();
  group.position.set(-18.0, 0, -23.0);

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

  // 1. Concrete foundation plinth + clean interior tiled floor (16.4m x 7.6m store)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.24, 9.8), concreteMat);
  plinth.position.set(0, 0.12, 0.45);
  plinth.receiveShadow = true;
  group.add(plinth);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16.0, 7.2), interiorFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.26, -0.05);
  floor.receiveShadow = true;
  group.add(floor);

  // 2. Hollow Enterable Exterior + Interior Room Walls
  const wallH = 4.1;
  const wallY = 0.24 + wallH * 0.5;
  // Back wall (z = -3.8 local => world -26.8)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(16.4, wallH, 0.28), stuccoMat);
  backWall.position.set(0, wallY, -3.8);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  // Interior light back paneling
  const backInner = new THREE.Mesh(new THREE.PlaneGeometry(16.0, wallH - 0.1), interiorWallMat);
  backInner.position.set(0, wallY, -3.64);
  group.add(backInner);

  // Left & Right side walls (x = ±8.1 local => world -26.1 / -9.9)
  for (const sx of [-8.1, 8.1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, wallH, 7.6), stuccoMat);
    sideWall.position.set(sx, wallY, 0.0);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    group.add(sideWall);
  }

  // Front wall (z = +3.75 local => world -19.25) split cleanly around the 3.3m OPEN DOORWAY at x = 0!
  for (const side of [-1, 1]) {
    const segCenterX = side * 4.85;
    const segW = 6.35;
    const knee = new THREE.Mesh(new THREE.BoxGeometry(segW, 1.08, 0.26), stuccoMat);
    knee.position.set(segCenterX, 0.78, 3.75);
    knee.castShadow = true;
    knee.receiveShadow = true;
    group.add(knee);

    const header = new THREE.Mesh(new THREE.BoxGeometry(segW, 1.02, 0.26), stuccoMat);
    header.position.set(segCenterX, 3.8, 3.75);
    roofCutawayGroup.add(header);

    const outerPillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, 0.28), darkTrimMat);
    outerPillar.position.set(side * 8.0, wallY, 3.75);
    group.add(outerPillar);

    const doorJamb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.05, 0.3), darkTrimMat);
    doorJamb.position.set(side * 1.68, 1.76, 3.75);
    group.add(doorJamb);

    const windowGlass = new THREE.Mesh(new THREE.PlaneGeometry(segW - 0.3, 1.98), clearWindowMat);
    windowGlass.position.set(segCenterX, 2.3, 3.75);
    group.add(windowGlass);
  }

  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.08, 0.28), stuccoMat);
  doorHeader.position.set(0, 3.78, 3.75);
  roofCutawayGroup.add(doorHeader);

  const openDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.6, 0.08), darkTrimMat);
  openDoorLeaf.position.set(1.76, 1.56, 3.12);
  openDoorLeaf.rotation.y = Math.PI * 0.42;
  group.add(openDoorLeaf);

  // 3. INTERIOR FURNISHINGS: 3 Stocked Retail Gondola Shelves with Real Recognizable 3D Products
  // Local coordinates map directly to world STORE_SHELVES:
  // snacks: x = -5.2 (world -23.2), oil: x = 0.0 (world -18.0), parts: x = +5.2 (world -12.8)
  const shelfProductSlots: Record<StoreCategory, THREE.Object3D[]> = {
    snacks: [],
    oil: [],
    parts: [],
  };

  // Shared product materials for crisp PBR contrast (glossy plastics, brushed aluminum, matte rubber & paper)
  const waterBottleGlassMat = new THREE.MeshStandardMaterial({
    color: 0xcbeeff,
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.86,
  });
  const waterCapMat = new THREE.MeshStandardMaterial({ color: 0x166bc4, roughness: 0.35 });
  const waterLabelMat = new THREE.MeshStandardMaterial({
    map: textures.labelWaterMap,
    roughness: 0.45,
  });
  const snackLabelMat = new THREE.MeshStandardMaterial({
    map: textures.labelSnackMap,
    roughness: 0.36,
    metalness: 0.15,
  });
  const snackBagPalette = [0xc93b29, 0xe3a229, 0x9c6b3b, 0x3f8f4e, 0xd45b2c];
  const cupPaperMat = new THREE.MeshStandardMaterial({ color: 0xf4ece0, roughness: 0.78 });
  const cupSleeveMat = new THREE.MeshStandardMaterial({ color: 0x9e6a3a, roughness: 0.85 });
  const cupLidMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.32 });
  const sodaCanRedMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.24, metalness: 0.78 });
  const sodaCanBlueMat = new THREE.MeshStandardMaterial({ color: 0x2268a8, roughness: 0.24, metalness: 0.8 });
  const aluminumRimMat = new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.18, metalness: 0.9 });

  const dieselJugMat = new THREE.MeshStandardMaterial({ color: 0x262523, roughness: 0.42, metalness: 0.08 });
  const dieselCapMat = new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.35 });
  const dieselLabelMat = new THREE.MeshStandardMaterial({ map: textures.labelOil15w40Map, roughness: 0.42 });

  const synthJugMat = new THREE.MeshStandardMaterial({ color: 0xc8cfd6, roughness: 0.3, metalness: 0.42 });
  const synthCapMat = new THREE.MeshStandardMaterial({ color: 0xe6a825, roughness: 0.32 });
  const synthLabelMat = new THREE.MeshStandardMaterial({ map: textures.labelOil5w30Map, roughness: 0.4 });

  const coolantJugMat = new THREE.MeshStandardMaterial({ color: 0x2fa866, roughness: 0.34, metalness: 0.06 });
  const coolantCapMat = new THREE.MeshStandardMaterial({ color: 0xf0c929, roughness: 0.34 });
  const coolantLabelMat = new THREE.MeshStandardMaterial({ map: textures.labelCoolantMap, roughness: 0.42 });

  const sparkBoxMat = new THREE.MeshStandardMaterial({ map: textures.labelSparkPlugMap, roughness: 0.6 });
  const bulbBoxMat = new THREE.MeshStandardMaterial({ map: textures.labelBulbBoxMap, roughness: 0.58 });
  const ceramicWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.22 });
  const steelPartMat = new THREE.MeshStandardMaterial({ color: 0x9fa6ad, roughness: 0.3, metalness: 0.82 });
  const rubberBeltMat = new THREE.MeshStandardMaterial({ color: 0x1e1e1e, roughness: 0.92, metalness: 0.04 });
  const filterBlueMat = new THREE.MeshStandardMaterial({ color: 0x1e5c94, roughness: 0.32, metalness: 0.55 });
  const priceRailMat = new THREE.MeshStandardMaterial({ color: 0xf2e7d0, roughness: 0.55 });
  const pegboardBackMat = new THREE.MeshStandardMaterial({ color: 0x2c2824, roughness: 0.86 });

  // Composite 3D product builders (every item pivots cleanly at bottom-center y = 0)
  const buildWaterBottle = (): THREE.Group => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.064, 0.24, 10), waterBottleGlassMat);
    body.position.y = 0.12;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.09, 10), waterLabelMat);
    label.position.y = 0.125;
    const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.062, 0.055, 10), waterBottleGlassMat);
    shoulder.position.y = 0.265;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.028, 10), waterCapMat);
    cap.position.y = 0.305;
    g.add(body, label, shoulder, cap);
    return g;
  };

  const buildSnackBag = (variantIdx: number): THREE.Group => {
    const g = new THREE.Group();
    const foilMat = new THREE.MeshStandardMaterial({
      color: snackBagPalette[variantIdx % snackBagPalette.length],
      roughness: 0.34,
      metalness: 0.22,
    });
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.11), foilMat);
    pouch.position.y = 0.16;
    const frontArt = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.2), snackLabelMat);
    frontArt.position.set(0, 0.16, 0.057);
    const topCrimp = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.032, 0.024), foilMat);
    topCrimp.position.y = 0.31;
    const botCrimp = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.028, 0.026), foilMat);
    botCrimp.position.y = 0.015;
    g.add(pouch, frontArt, topCrimp, botCrimp);
    return g;
  };

  const buildCoffeeCup = (): THREE.Group => {
    const g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.054, 0.2, 10), cupPaperMat);
    cup.position.y = 0.1;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.067, 0.059, 0.085, 10), cupSleeveMat);
    sleeve.position.y = 0.105;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.077, 0.03, 10), cupLidMat);
    lid.position.y = 0.212;
    g.add(cup, sleeve, lid);
    return g;
  };

  const buildSodaCan = (blue: boolean): THREE.Group => {
    const g = new THREE.Group();
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.054, 0.19, 10),
      blue ? sodaCanBlueMat : sodaCanRedMat,
    );
    can.position.y = 0.095;
    const topRim = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.018, 10), aluminumRimMat);
    topRim.position.y = 0.195;
    const botRim = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.014, 10), aluminumRimMat);
    botRim.position.y = 0.007;
    g.add(can, topRim, botRim);
    return g;
  };

  const buildOilJug = (
    bodyMat: THREE.Material,
    capMat: THREE.Material,
    labelMat: THREE.Material,
    scale = 1.0,
  ): THREE.Group => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.29, 0.15), bodyMat);
    body.position.y = 0.145;
    // Molded angled top shoulder
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.14), bodyMat);
    shoulder.position.set(-0.04, 0.315, 0);
    // Molded side grip handle
    const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.15, 0.06), bodyMat);
    handleBar.position.set(0.115, 0.21, 0);
    // Offset threaded pour spout + cap
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.05, 8), bodyMat);
    neck.position.set(-0.075, 0.355, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.034, 8), capMat);
    cap.position.set(-0.075, 0.39, 0);
    // Printed front product label
    const frontLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.19), labelMat);
    frontLabel.position.set(-0.01, 0.145, 0.077);
    g.add(body, shoulder, handleBar, neck, cap, frontLabel);
    g.scale.setScalar(scale);
    return g;
  };

  const buildSparkPlugPack = (): THREE.Group => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.11), sparkBoxMat);
    box.position.y = 0.12;
    // Two miniature upright spark plugs displayed right in front of the pack
    for (const sx of [-0.05, 0.05]) {
      const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 6), steelPartMat);
      hex.position.set(sx, 0.025, 0.08);
      const insulator = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.075, 8), ceramicWhiteMat);
      insulator.position.set(sx, 0.085, 0.08);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 6), steelPartMat);
      tip.position.set(sx, 0.13, 0.08);
      g.add(hex, insulator, tip);
    }
    g.add(box);
    return g;
  };

  const buildOilFilterAndBulb = (isFilter: boolean): THREE.Group => {
    const g = new THREE.Group();
    if (isFilter) {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.22, 12), filterBlueMat);
      can.position.y = 0.11;
      const topPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.018, 12), steelPartMat);
      topPlate.position.y = 0.225;
      const gasket = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 6, 12), rubberBeltMat);
      gasket.rotation.x = Math.PI / 2;
      gasket.position.y = 0.236;
      g.add(can, topPlate, gasket);
    } else {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.26, 0.15), bulbBoxMat);
      box.position.y = 0.13;
      g.add(box);
    }
    return g;
  };

  const buildFanBeltLoop = (): THREE.Group => {
    const g = new THREE.Group();
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 8, 18), rubberBeltMat);
    belt.position.y = 0.17;
    const sleeve = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.09, 0.07),
      new THREE.MeshStandardMaterial({ color: 0xe6a12c, roughness: 0.6 }),
    );
    sleeve.position.y = 0.055;
    g.add(belt, sleeve);
    return g;
  };

  const shelfSpecs: ReadonlyArray<{
    category: StoreCategory;
    localX: number;
    frameColor: number;
    bannerMap: THREE.CanvasTexture;
  }> = [
    { category: 'snacks', localX: -5.2, frameColor: 0x5c3e26, bannerMap: textures.shelfSnacksSignMap },
    { category: 'oil', localX: 0.0, frameColor: 0x3b3532, bannerMap: textures.shelfOilSignMap },
    { category: 'parts', localX: 5.2, frameColor: 0x2f3942, bannerMap: textures.shelfPartsSignMap },
  ];

  for (const spec of shelfSpecs) {
    const rack = new THREE.Group();
    rack.position.set(spec.localX, 0.26, -2.95);

    const frameMat = new THREE.MeshStandardMaterial({
      color: spec.frameColor,
      roughness: 0.65,
      metalness: spec.category === 'snacks' ? 0.12 : 0.48,
    });

    // Back pegboard panel & sturdy side uprights
    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.35, 0.06), pegboardBackMat);
    backPanel.position.set(0, 1.18, -0.32);
    rack.add(backPanel);

    for (const ux of [-1.58, 1.58]) {
      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4, 0.68), frameMat);
      upright.position.set(ux, 1.2, 0);
      upright.castShadow = true;
      rack.add(upright);
    }

    // 3 generous horizontal retail tiers populated with double-row real products + front price strip
    for (let tier = 0; tier < 3; tier++) {
      const ty = 0.42 + tier * 0.64;
      const board = new THREE.Mesh(new THREE.BoxGeometry(3.24, 0.065, 0.68), frameMat);
      board.position.set(0, ty, 0);
      board.receiveShadow = true;
      rack.add(board);

      // Clean ivory price-tag rail along the front lip of each shelf board
      const priceRail = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.05, 0.02), priceRailMat);
      priceRail.position.set(0, ty, 0.345);
      rack.add(priceRail);

      const shelfTopY = ty + 0.034;
      const cols = spec.category === 'snacks' ? 7 : 6;
      for (let col = 0; col < cols; col++) {
        const px = -1.25 + (col / (cols - 1)) * 2.5;
        // Front & back row for authentic full retail shelf depth
        for (const rowZ of [0.14, -0.11]) {
          let product: THREE.Group;
          if (spec.category === 'snacks') {
            if (tier === 0) {
              product = buildWaterBottle();
            } else if (tier === 1) {
              product = buildSnackBag(col + (rowZ > 0 ? 0 : 2));
            } else {
              product = col % 2 === 0 ? buildCoffeeCup() : buildSodaCan(col % 4 === 1);
            }
          } else if (spec.category === 'oil') {
            if (tier === 0) {
              product = buildOilJug(dieselJugMat, dieselCapMat, dieselLabelMat, 1.0);
            } else if (tier === 1) {
              product = buildOilJug(synthJugMat, synthCapMat, synthLabelMat, 0.92);
            } else {
              product = buildOilJug(coolantJugMat, coolantCapMat, coolantLabelMat, 0.88);
            }
          } else {
            if (tier === 0) {
              product = buildOilFilterAndBulb(col % 2 === 0);
            } else if (tier === 1) {
              product = buildSparkPlugPack();
            } else {
              product = buildFanBeltLoop();
            }
          }

          product.position.set(px + (rowZ < 0 ? 0.04 : 0), shelfTopY, rowZ);
          product.rotation.y = ((col + tier) % 3 - 1) * 0.07;
          rack.add(product);
          shelfProductSlots[spec.category].push(product);
        }
      }
    }

    // Printed retail category header signboard mounted atop the gondola rack
    const headerBoard = new THREE.Mesh(
      new THREE.BoxGeometry(3.26, 0.36, 0.08),
      new THREE.MeshStandardMaterial({
        map: spec.bannerMap,
        emissive: 0xffffff,
        emissiveMap: spec.bannerMap,
        emissiveIntensity: 0.25,
        roughness: 0.38,
      }),
    );
    headerBoard.position.set(0, 2.54, 0.22);
    rack.add(headerBoard);

    // Clickable shelf hitbox
    const shelfHit = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.7, 1.3),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    shelfHit.position.set(0, 1.35, 0.2);
    shelfHit.userData = { interactType: 'shelf', category: spec.category };
    rack.add(shelfHit);
    shelfHitboxes.push(shelfHit);

    group.add(rack);
  }

  // 3b. Hollow Glass-Front Illuminated Beverage Chiller Fridge along the left interior wall
  const cooler = new THREE.Group();
  cooler.position.set(-7.35, 0.26, 0.35);
  cooler.rotation.y = Math.PI / 2;
  const coolerShellMat = new THREE.MeshStandardMaterial({
    color: 0xe6eaee,
    roughness: 0.35,
    metalness: 0.22,
  });
  // Hollow fridge cabinet (back, sides, top, bottom) so bottles & chilled light show cleanly behind glass!
  const cBack = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.2, 0.14), coolerShellMat);
  cBack.position.set(0, 1.1, -0.32);
  cBack.castShadow = true;
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.18, 0.78), coolerShellMat);
  cTop.position.set(0, 2.11, 0);
  const cBot = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.26, 0.78), coolerShellMat);
  cBot.position.set(0, 0.13, 0);
  const cLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.78), coolerShellMat);
  cLeft.position.set(-0.765, 1.1, 0);
  const cRight = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.78), coolerShellMat);
  cRight.position.set(0.765, 1.1, 0);
  cooler.add(cBack, cTop, cBot, cLeft, cRight);

  const coolerInterior = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 1.78),
    new THREE.MeshStandardMaterial({
      color: 0xd9f2ff,
      emissive: 0x8fd6ff,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    }),
  );
  coolerInterior.position.set(0, 1.13, -0.24);
  cooler.add(coolerInterior);
  // Rows of chilled bottles & cans visible behind glass
  for (let r = 0; r < 3; r++) {
    const ry = 0.44 + r * 0.5;
    const wireShelf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.03, 0.48), steelPartMat);
    wireShelf.position.set(0, ry, 0.06);
    cooler.add(wireShelf);
    for (let c = 0; c < 5; c++) {
      const bottle = r === 0 ? buildWaterBottle() : buildSodaCan((c + r) % 2 === 0);
      bottle.position.set(-0.5 + c * 0.25, ry + 0.02, 0.14);
      cooler.add(bottle);
    }
  }
  const coolerGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 1.78),
    new THREE.MeshStandardMaterial({
      color: 0xcbe8ff,
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.2,
      depthWrite: false,
    }),
  );
  coolerGlass.position.set(0, 1.13, 0.38);
  cooler.add(coolerGlass);
  group.add(cooler);

  // 4. Interior Service Checkout Counter + POS Cash Register + Fresh Coffee Brewer + Countertop Snack Display
  const counter = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.96, 0.92), woodCounterMat);
  counter.position.set(0, 0.74, -0.5);
  counter.castShadow = true;
  counter.receiveShadow = true;
  group.add(counter);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.09, 1.02), darkTrimMat);
  counterTop.position.set(0, 1.25, -0.5);
  group.add(counterTop);

  // Modern POS Cash Register + glowing screen
  const register = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.36, 0.44),
    new THREE.MeshStandardMaterial({ color: 0x303438, roughness: 0.42, metalness: 0.52 }),
  );
  register.position.set(1.05, 1.47, -0.45);
  group.add(register);
  const posScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.24, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0x8be0b0,
      emissive: 0x52b87d,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    }),
  );
  posScreen.position.set(1.05, 1.74, -0.45);
  posScreen.rotation.x = -0.22;
  group.add(posScreen);

  // Fresh Brewed Coffee Urn & Stacked Takeaway Cups on left side of counter
  const coffeeBrewer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 0.48, 12),
    new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: 0.22, metalness: 0.86 }),
  );
  coffeeBrewer.position.set(-1.55, 1.53, -0.45);
  group.add(coffeeBrewer);
  const brewerLid = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 12), darkTrimMat);
  brewerLid.position.set(-1.55, 1.79, -0.45);
  group.add(brewerLid);
  for (let s = 0; s < 3; s++) {
    const stackCup = buildCoffeeCup();
    stackCup.position.set(-1.08 + s * 0.17, 1.3, -0.35);
    group.add(stackCup);
  }

  // Countertop Roasted Peanut / Snack impulse rack near center-right
  const impulsePack1 = buildSnackBag(0);
  impulsePack1.position.set(-0.22, 1.3, -0.32);
  const impulsePack2 = buildSnackBag(1);
  impulsePack2.position.set(0.06, 1.3, -0.32);
  const impulseBottle = buildWaterBottle();
  impulseBottle.position.set(0.34, 1.3, -0.32);
  group.add(impulsePack1, impulsePack2, impulseBottle);

  // 5. Cutaway Roof, Parapet, Veranda Awning, Storefront Sign, Water Tank & AC Box
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.24, 7.8), stuccoMat);
  roofSlab.position.set(0, 4.42, -0.05);
  roofSlab.castShadow = true;
  roofCutawayGroup.add(roofSlab);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.36, 7.9), darkTrimMat);
  parapet.position.set(0, 4.66, -0.05);
  parapet.castShadow = true;
  roofCutawayGroup.add(parapet);

  const veranda = new THREE.Mesh(new THREE.BoxGeometry(17.4, 0.12, 3.25), metalRoofMat);
  veranda.position.set(0, 3.62, 5.2);
  veranda.rotation.x = 0.14;
  veranda.castShadow = true;
  veranda.receiveShadow = true;
  roofCutawayGroup.add(veranda);

  for (const px of [-7.9, -2.8, 2.8, 7.9]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3.24, 8), darkTrimMat);
    post.position.set(px, 1.84, 6.6);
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
  const storeSign = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.44, 0.22), signMat);
  storeSign.position.set(0, 4.4, 3.96);
  storeSign.castShadow = true;
  roofCutawayGroup.add(storeSign);

  const tankStand = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.72, 1.6), darkTrimMat);
  tankStand.position.set(5.4, 5.14, -1.3);
  roofCutawayGroup.add(tankStand);
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x3b4952, roughness: 0.7, metalness: 0.38 });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.86, 1.56, 14), tankMat);
  tank.position.set(5.4, 6.18, -1.3);
  tank.castShadow = true;
  roofCutawayGroup.add(tank);

  const acBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.82, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x9b9286, roughness: 0.72, metalness: 0.3 }),
  );
  acBox.position.set(-5.6, 5.2, 0.7);
  acBox.castShadow = true;
  roofCutawayGroup.add(acBox);

  group.add(roofCutawayGroup);

  // 6. Roadside oil drums & stacked worn tires outside left flank of store
  const drumColors = [0x8f3320, 0x37525e, 0x9c6e29];
  const drumCoords: ReadonlyArray<[number, number, number]> = [
    [-9.1, 0.52, 1.8],
    [-9.85, 0.52, 1.35],
    [-9.35, 0.52, 0.65],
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
    tire.position.set(-9.35 + (t % 2) * 0.06, 0.14 + t * 0.25, 2.95);
    tire.castShadow = true;
    group.add(tire);
  }

  // Interior overhead illumination (brightens at dusk/night & when inside store)
  const storeLight = new THREE.PointLight(0xfff1dc, 10.0, 26, 1.45);
  storeLight.position.set(0, 3.45, -0.35);
  group.add(storeLight);

  // Exterior doorway click hitbox
  const storeHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 3.6, 1.8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  storeHitbox.position.set(0, 1.8, 4.2);
  storeHitbox.userData = { interactType: 'door_in' };
  group.add(storeHitbox);

  return { group, roofCutawayGroup, storeHitbox, shelfHitboxes, shelfProductSlots, storeLight };
}

/**
 * Builds the standalone Outdoor Restroom Building on the east wing of the enlarged station grounds,
 * complete with concrete walkway, twin Men/Women paneled doors, weathered RESTROOMS sign,
 * exterior handwash basin & chrome faucet, night wall sconce lamp, and rest-area benches.
 */
export function buildOutdoorRestroom(textures: ProceduralTextureBundle): RestroomBuildResult {
  const group = new THREE.Group();
  group.position.set(24.5, 0, -22.2);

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

  // 1. Concrete Foundation Pad + Long Courtyard Promenade Walkway connecting to Highway Mart
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.24, 7.6), concreteMat);
  plinth.position.set(0, 0.12, 0.45);
  plinth.receiveShadow = true;
  group.add(plinth);

  // Connecting sidewalk promenade heading west toward Highway Mart (29.5m span)
  const walkway = new THREE.Mesh(new THREE.BoxGeometry(29.5, 0.14, 2.8), concreteMat);
  walkway.position.set(-20.2, 0.09, 2.6);
  walkway.receiveShadow = true;
  group.add(walkway);

  // Two wooden traveler rest benches cleanly flanking the Highway Diner along the north promenade
  for (const bx of [-30.6, -10.0]) {
    const bench = new THREE.Group();
    bench.position.set(bx, 0.16, 1.8);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.09, 0.58), doorWoodMat);
    seat.position.y = 0.48;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.44, 0.08), doorWoodMat);
    back.position.set(0, 0.8, -0.25);
    back.rotation.x = -0.14;
    back.castShadow = true;
    for (const lx of [-0.88, 0.88]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.48), darkTrimMat);
      leg.position.set(lx, 0.24, 0);
      bench.add(leg);
    }
    bench.add(seat, back);
    group.add(bench);
  }

  // 2. Main Restroom Building Block (10.0m wide x 3.55m tall x 5.6m deep)
  const body = new THREE.Mesh(new THREE.BoxGeometry(10.0, 3.55, 5.6), stuccoMat);
  body.position.set(0, 2.0, -0.2);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Lower stone-grey splash wainscot band around exterior base
  const wainscot = new THREE.Mesh(
    new THREE.BoxGeometry(10.08, 0.94, 5.68),
    new THREE.MeshStandardMaterial({ color: 0x6b7075, roughness: 0.88 }),
  );
  wainscot.position.set(0, 0.72, -0.2);
  group.add(wainscot);

  // Sloped corrugated roof with generous front awning overhang + eaves
  const roof = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.16, 7.6), metalRoofMat);
  roof.position.set(0, 3.9, 0.35);
  roof.rotation.x = 0.08;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Roof support posts flanking front apron
  for (const px of [-5.0, 5.0]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3.44, 8), darkTrimMat);
    post.position.set(px, 1.96, 3.68);
    post.castShadow = true;
    group.add(post);
  }

  // Rooftop ventilation stacks
  for (const vx of [-2.4, 2.4]) {
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.74, 10), darkTrimMat);
    vent.position.set(vx, 4.26, -1.4);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 10), darkTrimMat);
    cap.position.y = 0.42;
    vent.add(cap);
    group.add(vent);
  }

  // 3. Painted "RESTROOMS" Fascia Sign mounted prominently on front awning fascia (never clipped by roof)
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.restroomSignMap,
    emissive: 0xdce8f2,
    emissiveMap: textures.restroomSignMap,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.12, 0.16), signMat);
  signBoard.position.set(0, 4.38, 3.86);
  signBoard.castShadow = true;
  group.add(signBoard);
  for (const bx of [-2.8, 2.8]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.74, 0.14), darkTrimMat);
    bracket.position.set(bx, 3.82, 3.78);
    group.add(bracket);
  }

  // 4. Twin Men & Women Recessed Doors with Frame, Brass Handles, and Colored Plaques
  const doorSpecs: ReadonlyArray<{ x: number; badgeHex: number }> = [
    { x: -2.65, badgeHex: 0x3a6fa3 }, // Men
    { x: 2.65, badgeHex: 0xb84c5e },  // Women
  ];
  for (const ds of doorSpecs) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.36, 0.14), darkTrimMat);
    frame.position.set(ds.x, 1.42, 2.6);
    group.add(frame);

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.24, 0.08), doorWoodMat);
    door.position.set(ds.x, 1.38, 2.64);
    door.castShadow = true;
    group.add(door);

    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), chromeMat);
    handle.position.set(ds.x + 0.44, 1.26, 2.72);
    group.add(handle);

    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.38, 0.04),
      new THREE.MeshStandardMaterial({ color: ds.badgeHex, roughness: 0.4 }),
    );
    plaque.position.set(ds.x, 1.9, 2.7);
    group.add(plaque);

    // High frosted privacy louver window beside each door
    const louver = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.5, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xbfd0db, roughness: 0.3, metalness: 0.1 }),
    );
    louver.position.set(ds.x + (ds.x < 0 ? -1.55 : 1.55), 2.38, 2.62);
    group.add(louver);
  }

  // 5. Center Exterior Ceramic Handwash Basin, Mirror, Chrome Tap & Drain Pipe
  const basin = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.54), ceramicMat);
  basin.position.set(0, 1.08, 2.86);
  basin.castShadow = true;
  group.add(basin);

  const drainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 8), darkTrimMat);
  drainPipe.position.set(0, 0.62, 2.82);
  group.add(drainPipe);

  const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.24, 8), chromeMat);
  faucet.rotation.x = Math.PI / 2;
  faucet.position.set(0, 1.3, 2.72);
  group.add(faucet);

  const mirror = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.96, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xcfe0ec, roughness: 0.1, metalness: 0.85 }),
  );
  mirror.position.set(0, 1.94, 2.63);
  group.add(mirror);

  // Roadside trash bin beside the restroom
  const bin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.24, 0.78, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b4d3e, roughness: 0.75, metalness: 0.25 }),
  );
  bin.position.set(-5.45, 0.62, 3.0);
  bin.castShadow = true;
  group.add(bin);

  // 6. Exterior Wall Sconce Light (automatically lights up softly at dusk & brightly at night)
  const sconceHousing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.22), darkTrimMat);
  sconceHousing.position.set(0, 2.72, 2.72);
  group.add(sconceHousing);

  const sconceBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8eb,
    emissive: 0xffe4b8,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  const sconceBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), sconceBulbMat);
  sconceBulb.position.set(0, 2.62, 2.76);
  group.add(sconceBulb);

  const restroomLight = new THREE.PointLight(0xfff0d4, 2.5, 22, 1.45);
  restroomLight.position.set(0, 2.6, 3.5);
  group.add(restroomLight);

  // 7. Clickable hitbox for maintaining / cleaning the outdoor restroom
  const restroomHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(10.4, 3.8, 6.2),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  restroomHitbox.position.set(0, 1.8, 0.2);
  restroomHitbox.userData = { interactType: 'restroom' };
  group.add(restroomHitbox);

  return { group, restroomHitbox, restroomLight, sconceBulbMat };
}

/**
 * Builds the monumental Roadside Pylon Signboard (iconic tall highway landmark silhouette)
 * placed prominently on the eastern exit of the expanded mega travel plaza.
 */
export function buildPylonSign(textures: ProceduralTextureBundle): PylonBuildResult {
  const group = new THREE.Group();
  group.position.set(53.5, 0, 18.5);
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
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.78, 1.65), concreteMat);
  base.position.y = 0.39;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // 2. Twin vertical steel I-beam legs (tall 12.6m highway pylon)
  for (const lx of [-0.9, 0.9]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 12.6, 0.34), steelMat);
    leg.position.set(lx, 6.5, 0);
    leg.castShadow = true;
    group.add(leg);
  }

  // 3. Cross braces & maintenance ladder rungs
  for (let y = 1.8; y <= 7.4; y += 0.95) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.09, 0.12), steelMat);
    rung.position.set(0, y, 0);
    group.add(rung);
  }

  // 4. Signboard metal cabinet frame
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(4.3, 5.3, 0.62), steelMat);
  cabinet.position.set(0, 10.6, 0);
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
  const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(4.02, 5.02), signEmissiveMat);
  frontFace.position.set(0, 10.6, 0.32);
  group.add(frontFace);

  const backFace = frontFace.clone();
  backFace.position.z = -0.32;
  backFace.rotation.y = Math.PI;
  group.add(backFace);

  // 6. Top neon accent tube rail (flickers dramatically in dusk/night fog)
  const neonAccentMat = new THREE.MeshStandardMaterial({
    color: 0xffc478,
    emissive: 0xff6e2b,
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });
  const neonTop = new THREE.Mesh(new THREE.BoxGeometry(4.38, 0.18, 0.68), neonAccentMat);
  neonTop.position.set(0, 13.34, 0);
  group.add(neonTop);

  // 7. Local flicker glow point light
  const signLight = new THREE.PointLight(0xff8e3c, 18, 28, 1.5);
  signLight.position.set(0, 10.6, 1.5);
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
  const groundGeo = new THREE.PlaneGeometry(560, 560, 1, 1);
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

  // 2. Weathered Two-Lane Rural Highway (offset +0.03 above ground, shifted to z = 32.0 for 92x52m plaza)
  const roadGeo = new THREE.PlaneGeometry(520, 13.4, 1, 1);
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
  highway.position.set(0, 0.03, 32.0);
  highway.receiveShadow = true;
  group.add(highway);

  // 3. Distant Natural Ridge & Scrub Hill Perimeter Ring
  const mesaGeo = new THREE.CylinderGeometry(12.5, 26, 1, 12);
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
    const dist = 175 + rand() * 58;
    const mx = Math.cos(angle) * dist;
    const mz = Math.sin(angle) * dist;
    if (Math.abs(mz - 32.0) < 28) {
      dummy.scale.set(0.001, 0.001, 0.001);
      dummy.position.set(mx, -5, mz);
    } else {
      const h = (6.5 + rand() * 11.0) * zone.mesaHeightScale;
      const sx = 1.8 + rand() * 2.4;
      const sz = 1.6 + rand() * 2.2;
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

  // 3b. Highway Guard Reflector Posts along far shoulder (z = 39.4)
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
  for (let rx = -144; rx <= 144; rx += 14) {
    const rPost = new THREE.Mesh(refPostGeo, refPostMat);
    rPost.position.set(rx, 0.44, 39.4);
    rPost.rotation.z = (rand() - 0.5) * 0.06;
    const rCap = new THREE.Mesh(refCapGeo, refCapMat);
    rCap.position.y = 0.32;
    rPost.add(rCap);
    group.add(rPost);
  }

  // 4. Rural Utility Power Poles + Sagging Overhead Cables cleanly behind expanded buildings (z = -38.5)
  const poleWoodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodPlankMap,
    bumpMap: textures.woodPlankBump,
    bumpScale: 0.06,
    roughness: 0.92,
    metalness: 0.04,
  });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x22201e });
  const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 9.6, 8);
  const crossArmGeo = new THREE.BoxGeometry(0.14, 0.14, 2.0);
  disposables.push(poleWoodMat, wireMat, poleGeo, crossArmGeo);

  const poleXs = [-160, -120, -80, -40, 0, 40, 80, 120, 160];
  const poleZ = -41.5;
  for (let i = 0; i < poleXs.length; i++) {
    const px = poleXs[i];
    const pole = new THREE.Mesh(poleGeo, poleWoodMat);
    pole.position.set(px, 4.7, poleZ);
    pole.rotation.z = (rand() - 0.5) * 0.04;
    pole.castShadow = true;
    const arm = new THREE.Mesh(crossArmGeo, poleWoodMat);
    arm.position.set(0, 4.05, 0);
    pole.add(arm);
    group.add(pole);

    if (i < poleXs.length - 1) {
      const nextX = poleXs[i + 1];
      for (const zOff of [-0.76, 0.76]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(px, 8.75, poleZ + zOff),
          new THREE.Vector3((px + nextX) * 0.5, 7.65, poleZ + zOff),
          new THREE.Vector3(nextX, 8.75, poleZ + zOff),
        ]);
        const wireGeo = new THREE.TubeGeometry(curve, 10, 0.02, 4, false);
        disposables.push(wireGeo);
        group.add(new THREE.Mesh(wireGeo, wireMat));
      }
    }
  }

  // 5. Old Weathered Rural Road Signs & Concrete Kilometer Milestone flanking expanded 116m plaza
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
  leftSign.position.set(-61.5, 0, 23.0);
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
  milestone.position.set(61.8, 0.5, 22.8);
  milestone.rotation.y = -0.18;
  milestone.rotation.z = 0.03;
  milestone.castShadow = true;
  milestone.receiveShadow = true;
  group.add(milestone);

  // 6. InstancedMesh Scattered Debris, Rocks & Dry Scrub Bushes cleanly outside the 116x54.5m plaza & highway
  const debrisCount = zone.debrisCount;

  const litterGeo = new THREE.BoxGeometry(0.32, 0.14, 0.24);
  const litterMat = new THREE.MeshStandardMaterial({ color: 0xb7a995, roughness: 0.88, metalness: 0.12 });
  disposables.push(litterGeo, litterMat);
  const litterInst = new THREE.InstancedMesh(litterGeo, litterMat, debrisCount);

  for (let i = 0; i < debrisCount; i++) {
    let lx = (rand() - 0.5) * 190;
    let lz = (rand() - 0.5) * 124;
    // Keep highway corridor and entire expanded 116x54.5m apron + buildings clear
    if (lz > 24.0 && lz < 41.0) lz += lz > 32.0 ? 11.0 : -11.0;
    if (Math.abs(lx) < 62.0 && lz > -36.0 && lz < 26.0) {
      lx += lx >= 0 ? 64.0 : -64.0;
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

  const rockCount = 60;
  const scrubCount = 60;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const scrubInst = new THREE.InstancedMesh(scrubGeo, scrubMat, scrubCount);

  for (let i = 0; i < rockCount; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 66 + rand() * 82;
    let rx = Math.cos(angle) * dist;
    let rz = Math.sin(angle) * dist;
    if (rz > 23.5 && rz < 41.5) rz += rz > 32.0 ? 12.0 : -11.5;
    if (Math.abs(rx) < 62.0 && rz > -36.0 && rz < 26.0) rx += rx >= 0 ? 64 : -64;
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
    const dist = 66 + rand() * 84;
    let sx = Math.cos(angle) * dist;
    let sz = Math.sin(angle) * dist;
    if (sz > 23.5 && sz < 41.5) sz += sz > 32.0 ? 12.0 : -11.5;
    if (Math.abs(sx) < 62.0 && sz > -36.0 && sz < 26.0) sx += sx >= 0 ? 64 : -64;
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
    highwayMat: roadMat,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
