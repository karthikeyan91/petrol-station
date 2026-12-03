import * as THREE from 'three';
import {
  CAR_WASH_BOUNDS,
  DINER_BOUNDS,
  EV_PLAZA_BOUNDS,
  EV_STALL_POSITIONS,
  GARAGE_BOUNDS,
  TANKER_PARK_POS,
  WEIGHBRIDGE_BOUNDS,
} from '../sim/stationSim';
import type { ProceduralTextureBundle } from './textures';
import { buildVehicleMesh, type VehicleRig } from './vehicles';

function makeBannerTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  textHex = '#f7f3eb',
  width = 512,
  height = 128,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, width - 12, height - 12);

  ctx.fillStyle = accentHex;
  ctx.fillRect(10, height - 22, width - 20, 12);

  ctx.fillStyle = textHex;
  ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, width / 2, height * 0.4, width - 48);

  if (subtitle) {
    ctx.fillStyle = accentHex;
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtitle, width / 2, height * 0.72, width - 48);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface CarWashBuildResult {
  group: THREE.Group;
  brushes: THREE.Object3D[];
  sprayCurtains: THREE.Mesh[];
  washCarRig: VehicleRig;
  signMat: THREE.MeshStandardMaterial;
  hitbox: THREE.Mesh;
}

/**
 * 1. Drive-Through Automatic Car Wash Tunnel at West Wing (-50.5, 0, 5.5)
 * Features glass side walls, glowing gantry sign, 3 spinning bristle brushes,
 * animated water spray mist curtains, and a live wash vehicle rolling through.
 */
export function buildCarWashFacility(textures: ProceduralTextureBundle): CarWashBuildResult {
  const group = new THREE.Group();
  group.position.set(CAR_WASH_BOUNDS.centerX, 0.16, CAR_WASH_BOUNDS.centerZ);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4958, roughness: 0.55, metalness: 0.52 });
  const trimBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d75a8, roughness: 0.36, metalness: 0.32 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xaadcf5,
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
    metalness: 0.1,
  });
  const wetFloorMat = new THREE.MeshStandardMaterial({
    color: 0x455159,
    roughness: 0.18,
    metalness: 0.24,
  });

  // Concrete wash bay deck with recessed center drainage grate
  const floor = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.12, 13.6), wetFloorMat);
  floor.position.y = 0.06;
  floor.receiveShadow = true;
  group.add(floor);

  const grate = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.14, 12.8),
    new THREE.MeshStandardMaterial({ color: 0x24292e, roughness: 0.65, metalness: 0.65 }),
  );
  grate.position.y = 0.065;
  group.add(grate);

  // Steel portal frames & clear glass side walls
  for (const pz of [-6.2, -2.0, 2.0, 6.2]) {
    for (const px of [-3.2, 3.2]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.1, 0.26), steelMat);
      col.position.set(px, 2.1, pz);
      col.castShadow = true;
      group.add(col);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.26, 0.26), steelMat);
    crossBeam.position.set(0, 4.1, pz);
    group.add(crossBeam);
  }

  for (const sx of [-3.25, 3.25]) {
    const lowWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 12.8), trimBlueMat);
    lowWall.position.set(sx, 0.56, 0);
    group.add(lowWall);

    const glassWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.95, 12.6), glassMat);
    glassWall.position.set(sx, 2.52, 0);
    group.add(glassWall);
  }

  // Roof deck & glowing blue fascia
  const roof = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.22, 13.4), steelMat);
  roof.position.set(0, 4.3, 0);
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.52, 13.6), trimBlueMat);
  fascia.position.set(0, 4.18, 0);
  group.add(fascia);

  // Backlit "AUTO CAR WASH" entrance gantry sign (facing +Z south entrance)
  const signTex = makeBannerTexture('AUTO CAR WASH', 'FOAM · RINSE · WAX', '#0d263b', '#44c8f5');
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: signTex,
    emissive: 0x62d4ff,
    emissiveMap: signTex,
    emissiveIntensity: 0.75,
    roughness: 0.28,
  });
  const signFront = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.15, 0.18), signMat);
  signFront.position.set(0, 4.78, 6.75);
  group.add(signFront);

  // 3 Spinning Bristle Foam Brush Rollers (2 tall side vertical + 1 top horizontal)
  const brushes: THREE.Object3D[] = [];
  const brushMat = new THREE.MeshStandardMaterial({
    color: 0x26a6e0,
    roughness: 0.72,
    metalness: 0.05,
  });
  const bristleStripeMat = new THREE.MeshStandardMaterial({
    color: 0xeaf8ff,
    roughness: 0.65,
  });

  for (const bx of [-1.72, 1.72]) {
    const rollerGroup = new THREE.Group();
    rollerGroup.position.set(bx, 1.55, 0.8);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 10), steelMat);
    const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 2.15, 14), brushMat);
    rollerGroup.add(core, foam);
    // Visual fins so rotation is clearly visible!
    for (let f = 0; f < 4; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.05, 0.08), bristleStripeMat);
      fin.rotation.y = (f * Math.PI) / 4;
      rollerGroup.add(fin);
    }
    group.add(rollerGroup);
    brushes.push(rollerGroup);
  }

  // Horizontal overhead roof brush
  const topBrush = new THREE.Group();
  topBrush.position.set(0, 2.75, -1.6);
  const topDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 3.1, 14), brushMat);
  topDrum.rotation.z = Math.PI / 2;
  topBrush.add(topDrum);
  for (let f = 0; f < 4; f++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.96, 0.08), bristleStripeMat);
    fin.rotation.x = (f * Math.PI) / 4;
    topBrush.add(fin);
  }
  group.add(topBrush);
  brushes.push(topBrush);

  // Animated water spray mist curtains
  const sprayCurtains: THREE.Mesh[] = [];
  const sprayMat = new THREE.MeshBasicMaterial({
    color: 0xc2ecff,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const sz of [3.2, -3.4]) {
    const spray = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.9), sprayMat.clone());
    spray.position.set(0, 1.85, sz);
    group.add(spray);
    sprayCurtains.push(spray);
  }

  // Wash vehicle rig (moves smoothly through tunnel in world space, added as sibling to scene)
  const washCarRig = buildVehicleMesh('sedan', 0x2e6b9e, 0xdbe6f0, textures, 'carwash-veh');
  washCarRig.group.rotation.y = Math.PI / 2; // faces -Z heading north through tunnel

  // Clickable hitbox
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 4.6, 13.8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.set(0, 2.3, 0);
  hitbox.userData = { interactType: 'carwash' };
  group.add(hitbox);

  return { group, brushes, sprayCurtains, washCarRig, signMat, hitbox };
}

export interface EvPlazaBuildResult {
  group: THREE.Group;
  ringMats: THREE.MeshStandardMaterial[];
  evCarRigs: VehicleRig[];
  signMat: THREE.MeshStandardMaterial;
}

/**
 * 2. EV Fast-Charging Solar Plaza at North-West Wing (-43.0, 0, -24.5)
 * Sleek tilted solar photovoltaic roof canopy, 3 glowing emerald/cyan DC Fast Chargers
 * with coiled charging cables, painted EV green stalls, and 3 sleek EV vehicle rigs.
 */
export function buildEvChargingPlaza(textures: ProceduralTextureBundle): EvPlazaBuildResult {
  const group = new THREE.Group();
  group.position.set(EV_PLAZA_BOUNDS.centerX, 0.16, EV_PLAZA_BOUNDS.centerZ);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2e3942, roughness: 0.45, metalness: 0.65 });
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x162b4a,
    roughness: 0.22,
    metalness: 0.68,
  });
  const solarGridMat = new THREE.MeshStandardMaterial({
    color: 0x8ea7c4,
    roughness: 0.35,
    metalness: 0.8,
  });
  const evGreenPaintMat = new THREE.MeshStandardMaterial({ color: 0x248c62, roughness: 0.78 });
  const kioskBodyMat = new THREE.MeshStandardMaterial({ color: 0xe6edf2, roughness: 0.34, metalness: 0.2 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.85 });

  // 4 sleek canted steel columns + tilted Solar Canopy roof
  for (const cx of [-6.4, 0, 6.4]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.3, 0.38), frameMat);
    post.position.set(cx, 2.15, -2.4);
    post.castShadow = true;
    group.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 5.2), frameMat);
    arm.position.set(cx, 4.15, -0.2);
    arm.rotation.x = -0.14;
    group.add(arm);
  }

  // Solar photovoltaic roof array (3x2 gleaming blue panels)
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, 4.42, -0.2);
  canopyGroup.rotation.x = -0.14;
  const roofFrame = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.14, 5.6), frameMat);
  roofFrame.castShadow = true;
  canopyGroup.add(roofFrame);
  for (let i = 0; i < 6; i++) {
    const px = -6.0 + i * 2.4;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.08, 5.2), solarMat);
    panel.position.set(px, 0.09, 0);
    canopyGroup.add(panel);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 5.26), solarGridMat);
    bar.position.set(px + 1.15, 0.1, 0);
    canopyGroup.add(bar);
  }
  group.add(canopyGroup);

  // Glowing "EV SUPERCHARGER" fascia sign
  const evSignTex = makeBannerTexture('EV FAST CHARGE', '350 kW SOLAR DC', '#0d2e24', '#3ef2a8');
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: evSignTex,
    emissive: 0x45f5b0,
    emissiveMap: evSignTex,
    emissiveIntensity: 0.8,
    roughness: 0.26,
  });
  const signMesh = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.82, 0.16), signMat);
  signMesh.position.set(0, 4.3, 2.65);
  group.add(signMesh);

  // 3 EV Fast-Charger Pedestals with glowing status rings & painted green stalls
  const ringMats: THREE.MeshStandardMaterial[] = [];
  const evCarRigs: VehicleRig[] = [];

  EV_STALL_POSITIONS.forEach((worldPos, idx) => {
    const lx = worldPos.x - EV_PLAZA_BOUNDS.centerX;

    // Green painted EV parking pad
    const pad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.02, 5.4), evGreenPaintMat);
    pad.position.set(lx, 0.015, 0.65);
    group.add(pad);

    // Tall modern white EV dispenser pedestal behind stall
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(0.74, 2.15, 0.44), kioskBodyMat);
    kiosk.position.set(lx, 1.08, -2.55);
    kiosk.castShadow = true;
    group.add(kiosk);

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x3ef2a8,
      emissive: 0x2de89d,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    ringMats.push(ringMat);

    // Glowing vertical LED accent strips + screen on pedestal
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.65, 0.12), ringMat);
    ledStrip.position.set(lx, 1.15, -2.35);
    group.add(ledStrip);

    // Coiled charging cable hanging on side
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(lx + 0.38, 1.55, -2.42),
      new THREE.Vector3(lx + 0.62, 0.9, -2.25),
      new THREE.Vector3(lx + 0.46, 0.55, -1.95),
      new THREE.Vector3(lx + 0.34, 1.15, -2.28),
    ]);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 12, 0.032, 6, false), cableMat);
    group.add(cable);

    // Sleek EV Sedan rig positioned in stall (facing south +Z, backed in)
    const evColors = [0xdbe4ec, 0x3b5878, 0x26756b];
    const car = buildVehicleMesh('sedan', evColors[idx % evColors.length], 0x3ef2a8, textures, `ev-car-${idx}`);
    car.group.position.set(worldPos.x, 0.16, worldPos.z + 0.6);
    car.group.rotation.y = -Math.PI / 2; // nose facing +Z south out of stall
    evCarRigs.push(car);
  });

  return { group, ringMats, evCarRigs, signMat };
}

export interface DinerBuildResult {
  group: THREE.Group;
  stringBulbMat: THREE.MeshStandardMaterial;
  signMat: THREE.MeshStandardMaterial;
  steamPuffs: THREE.Mesh[];
}

/**
 * 3. Roadside Highway Diner / Tea & Grill Deck at North Center (3.5, 0, -25.2)
 * Timber-framed open counter, shaded pergola deck, warm glowing overhead bistro string lights,
 * 4 wooden picnic tables with seated highway travelers, and rising grill/tea steam!
 */
export function buildHighwayDiner(textures: ProceduralTextureBundle): DinerBuildResult {
  const group = new THREE.Group();
  group.position.set(DINER_BOUNDS.centerX, 0.16, DINER_BOUNDS.centerZ);

  const timberMat = new THREE.MeshStandardMaterial({
    color: 0x704a2e,
    map: textures.woodPlankMap,
    bumpMap: textures.woodPlankBump,
    bumpScale: 0.05,
    roughness: 0.84,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x8f6644,
    map: textures.woodPlankMap,
    roughness: 0.88,
  });
  const stuccoMat = new THREE.MeshStandardMaterial({
    color: 0xf0e4d0,
    map: textures.stuccoMap,
    roughness: 0.88,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2c2725, roughness: 0.65, metalness: 0.5 });
  const counterTopMat = new THREE.MeshStandardMaterial({ color: 0xc9cfd4, roughness: 0.25, metalness: 0.72 });

  // Raised timber seating deck platform (13.4m x 6.2m)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.22, 6.2), deckMat);
  deck.position.y = 0.11;
  deck.receiveShadow = true;
  group.add(deck);

  // Kitchen / Tea & Grill stall back building (left-rear 6.4m x 2.6m)
  const kiosk = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.1, 2.5), stuccoMat);
  kiosk.position.set(-3.1, 1.75, -1.7);
  kiosk.castShadow = true;
  kiosk.receiveShadow = true;
  group.add(kiosk);

  // Open serving counter window & stainless steel serving shelf
  const counter = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 0.75), counterTopMat);
  counter.position.set(-3.1, 1.38, -0.35);
  group.add(counter);

  const windowRecess = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 1.15, 0.14),
    new THREE.MeshStandardMaterial({
      color: 0x3b2a1d,
      emissive: 0xffb866,
      emissiveIntensity: 0.55,
      roughness: 0.5,
    }),
  );
  windowRecess.position.set(-3.1, 2.02, -0.48);
  group.add(windowRecess);

  // Stainless Tea Samovar & Grill Hood on counter
  const samovar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.56, 12), counterTopMat);
  samovar.position.set(-4.6, 1.7, -0.32);
  group.add(samovar);

  // Shaded Timber Pergola Posts & Overhead Slats covering the entire deck
  for (const px of [-6.3, -2.1, 2.1, 6.3]) {
    for (const pz of [-2.8, 2.8]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.4, 0.2), timberMat);
      post.position.set(px, 1.85, pz);
      post.castShadow = true;
      group.add(post);
    }
  }
  // Pergola crossbeams
  for (const pz of [-2.8, 2.8]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.22, 0.22), timberMat);
    beam.position.set(0, 3.55, pz);
    group.add(beam);
  }
  for (let rx = -6.0; rx <= 6.0; rx += 0.92) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 6.2), timberMat);
    rafter.position.set(rx, 3.7, 0);
    rafter.castShadow = true;
    group.add(rafter);
  }

  // Glowing "HIGHWAY DINER · TEA & GRILL" marquee sign
  const dinerSignTex = makeBannerTexture('HIGHWAY DINER', 'HOT TEA · COFFEE · GRILL', '#361a12', '#f5a742');
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: dinerSignTex,
    emissive: 0xffb34d,
    emissiveMap: dinerSignTex,
    emissiveIntensity: 0.72,
    roughness: 0.32,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.05, 0.18), signMat);
  signBoard.position.set(0, 4.18, 2.9);
  group.add(signBoard);

  // Warm Glowing Bistro String Lights draped across the pergola ceiling!
  const stringBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d4,
    emissive: 0xffbe55,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const bulbGeo = new THREE.SphereGeometry(0.085, 8, 6);
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x1c1917 });

  for (const sz of [-1.4, 0.6, 2.55]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const bx = -6.2 + t * 12.4;
      const sag = Math.sin(t * Math.PI) * 0.32;
      const by = 3.46 - sag;
      pts.push(new THREE.Vector3(bx, by, sz));
      if (i > 0 && i < 10) {
        const bulb = new THREE.Mesh(bulbGeo, stringBulbMat);
        bulb.position.set(bx, by - 0.08, sz);
        group.add(bulb);
      }
    }
    const wireGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.014, 4, false);
    group.add(new THREE.Mesh(wireGeo, wireMat));
  }

  // 4 Wooden Picnic Tables on the shaded seating deck
  const tableCoords: ReadonlyArray<[number, number]> = [
    [2.1, -1.2],
    [4.9, -1.2],
    [2.1, 1.45],
    [4.9, 1.45],
  ];
  for (const [tx, tz] of tableCoords) {
    const table = new THREE.Group();
    table.position.set(tx, 0.22, tz);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.09, 0.84), timberMat);
    top.position.y = 0.78;
    top.castShadow = true;
    table.add(top);
    for (const bz of [-0.66, 0.66]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.07, 0.34), timberMat);
      bench.position.set(0, 0.46, bz);
      bench.castShadow = true;
      table.add(bench);
    }
    for (const lx of [-0.66, 0.66]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 1.4), steelMat);
      leg.position.set(lx, 0.39, 0);
      table.add(leg);
    }
    // Coffee mugs on tables
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.045, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: 0xf2ece4, roughness: 0.3 }),
    );
    mug.position.set(0.24, 0.89, 0.12);
    table.add(mug);
    group.add(table);
  }

  // Rising warm grill/tea steam puffs
  const steamPuffs: THREE.Mesh[] = [];
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xfff5e8,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), steamMat.clone());
    puff.position.set(-4.6 + (i % 2) * 1.4, 2.2 + i * 0.4, -0.35);
    group.add(puff);
    steamPuffs.push(puff);
  }

  return { group, stringBulbMat, signMat, steamPuffs };
}

export interface GarageBuildResult {
  group: THREE.Group;
  liftCarriage: THREE.Group;
  liftedCarRig: VehicleRig;
  shopTubeMat: THREE.MeshStandardMaterial;
  signMat: THREE.MeshStandardMaterial;
  hitbox: THREE.Mesh;
}

/**
 * 4. 2-Bay Tire & Mechanic Garage at East Wing North (43.5, 0, -14.5)
 * Full corrugated steel workshop with 2 open service bays, animated 2-post hydraulic car lift
 * raising a real vehicle under repair, stacked tire racks, red rolling tool chests, and air compressor.
 */
export function buildMechanicGarage(textures: ProceduralTextureBundle): GarageBuildResult {
  const group = new THREE.Group();
  group.position.set(GARAGE_BOUNDS.centerX, 0.16, GARAGE_BOUNDS.centerZ);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xd6d0c4,
    map: textures.corrugatedMap,
    bumpMap: textures.corrugatedBump,
    bumpScale: 0.06,
    roughness: 0.72,
    metalness: 0.32,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x8f4029,
    map: textures.corrugatedMap,
    roughness: 0.68,
    metalness: 0.42,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b3836, roughness: 0.62, metalness: 0.56 });
  const redToolMat = new THREE.MeshStandardMaterial({ color: 0xb82e24, roughness: 0.38, metalness: 0.42 });
  const liftBlueMat = new THREE.MeshStandardMaterial({ color: 0x206599, roughness: 0.42, metalness: 0.55 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x1e1d1c, roughness: 0.92 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x615d57, roughness: 0.78 });

  // Garage concrete workshop floor slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.16, 9.2), floorMat);
  slab.position.y = 0.08;
  slab.receiveShadow = true;
  group.add(slab);

  // Back wall (-Z), East side wall (+X), West side wall (-X) — South (+Z) is 2 wide open repair bays!
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(15.6, 4.9, 0.28), wallMat);
  backWall.position.set(0, 2.55, -4.5);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  for (const sx of [-7.7, 7.7]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.9, 9.2), wallMat);
    sideWall.position.set(sx, 2.55, 0);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    group.add(sideWall);
  }
  // Center bay divider pillar at front
  const midPillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.9, 0.45), steelMat);
  midPillar.position.set(0, 2.55, 4.4);
  midPillar.castShadow = true;
  group.add(midPillar);

  // Sloped garage roof + front fascia + backlit "TIRE & MECHANIC GARAGE" sign
  const roof = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.22, 10.2), roofMat);
  roof.position.set(0, 5.12, 0.1);
  roof.rotation.x = 0.06;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  const signTex = makeBannerTexture('TIRE & MECHANIC GARAGE', '2-BAY LIFT · ALIGNMENT · REPAIRS', '#261e1a', '#f29c38');
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: signTex,
    emissive: 0xffad4a,
    emissiveMap: signTex,
    emissiveIntensity: 0.65,
    roughness: 0.34,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(12.0, 1.15, 0.2), signMat);
  signBoard.position.set(0, 5.45, 4.65);
  group.add(signBoard);

  // Overhead warm workshop fluorescent light tubes inside both bays
  const shopTubeMat = new THREE.MeshStandardMaterial({
    color: 0xfff8eb,
    emissive: 0xffe4b5,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  for (const lx of [-3.6, 3.6]) {
    const tube = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 0.35), shopTubeMat);
    tube.position.set(lx, 4.65, 0.2);
    group.add(tube);
  }

  // BAY 1 (West bay, localX = -3.6): Animated 2-Post Hydraulic Car Lift + Vehicle
  for (const lx of [-5.25, -1.95]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 0.32), liftBlueMat);
    post.position.set(lx, 1.98, 0.2);
    post.castShadow = true;
    group.add(post);
  }
  const crossTop = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.2, 0.24), liftBlueMat);
  crossTop.position.set(-3.6, 3.85, 0.2);
  group.add(crossTop);

  const liftCarriage = new THREE.Group();
  liftCarriage.position.set(-3.6, 0.2, 0.2);
  // Twin steel lift tracks & arms
  for (const tx of [-0.92, 0.92]) {
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 4.1), steelMat);
    track.position.set(tx, 0.06, 0);
    liftCarriage.add(track);
  }
  const crossArm = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.12, 0.35), liftBlueMat);
  crossArm.position.set(0, 0.04, 0);
  liftCarriage.add(crossArm);

  const liftedCarRig = buildVehicleMesh('pickup', 0xb8402e, 0x2b2826, textures, 'garage-lift-car');
  liftedCarRig.group.rotation.y = Math.PI / 2; // nose facing north into bay
  liftedCarRig.group.position.set(0, 0.1, 0);
  liftCarriage.add(liftedCarRig.group);
  group.add(liftCarriage);

  // BAY 2 (East bay, localX = +3.6): Stacked Tire Racks, Red Rolling Tool Chest, Air Compressor & Workbench
  const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.35, 0.72), steelMat);
  rackFrame.position.set(3.8, 1.32, -3.75);
  group.add(rackFrame);

  const tireGeo = new THREE.TorusGeometry(0.32, 0.12, 8, 14);
  for (let row = 0; row < 2; row++) {
    for (let t = 0; t < 5; t++) {
      const tire = new THREE.Mesh(tireGeo, rubberMat);
      tire.rotation.y = Math.PI / 2;
      tire.position.set(2.1 + t * 0.82, 0.72 + row * 0.96, -3.55);
      tire.castShadow = true;
      group.add(tire);
    }
  }

  // Rolling Red Mechanic Tool Chest & Workbench along back wall
  const toolChest = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.25, 0.78), redToolMat);
  toolChest.position.set(-0.2, 0.78, -3.65);
  toolChest.castShadow = true;
  group.add(toolChest);

  const airCompressor = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.45, 12), redToolMat);
  airCompressor.rotation.z = Math.PI / 2;
  airCompressor.position.set(6.2, 0.56, -2.2);
  airCompressor.castShadow = true;
  group.add(airCompressor);

  // Stack of spare truck tires outside Bay 2
  for (let i = 0; i < 3; i++) {
    const spare = new THREE.Mesh(tireGeo, rubberMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(6.5, 0.28 + i * 0.26, 2.6);
    spare.castShadow = true;
    group.add(spare);
  }

  // Clickable hitbox
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(15.6, 5.2, 9.4),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.set(0, 2.6, 0);
  hitbox.userData = { interactType: 'garage' };
  group.add(hitbox);

  return { group, liftCarriage, liftedCarRig, shopTubeMat, signMat, hitbox };
}

export interface WeighbridgeBuildResult {
  group: THREE.Group;
  scaleTruckRig: VehicleRig;
  updateTonnage: (tons: number, active: boolean) => void;
}

/**
 * 5. Highway Weighbridge (Truck Scale) at East Wing South (40.5, 0, 10.5)
 * Heavy steel diamond-plate weigh platform, yellow safety curbs, entrance/exit ramps,
 * weighmaster glass booth, dynamic LED Tonnage Readout Sign, and a live scale truck rig!
 */
export function buildTruckWeighbridge(textures: ProceduralTextureBundle): WeighbridgeBuildResult {
  const group = new THREE.Group();
  group.position.set(WEIGHBRIDGE_BOUNDS.centerX, 0.16, WEIGHBRIDGE_BOUNDS.centerZ);

  const plateMat = new THREE.MeshStandardMaterial({
    color: 0x3b4046,
    bumpMap: textures.rustMetalBump,
    bumpScale: 0.05,
    roughness: 0.62,
    metalness: 0.68,
  });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xe0a224, roughness: 0.5, metalness: 0.22 });
  const boothMat = new THREE.MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.75 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8cc3de,
    transparent: true,
    opacity: 0.48,
    roughness: 0.14,
  });

  // Heavy steel weigh platform (14.4m x 3.8m)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.22, 3.8), plateMat);
  deck.position.y = 0.11;
  deck.receiveShadow = true;
  group.add(deck);

  // Entry & exit sloped steel ramps
  for (const side of [-1, 1]) {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 3.8), plateMat);
    ramp.position.set(side * 8.0, 0.06, 0);
    ramp.rotation.z = side * -0.07;
    group.add(ramp);
  }

  // Yellow safety curb rails along north & south edges of scale
  for (const sz of [-2.02, 2.02]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.34, 0.24), hazardMat);
    curb.position.set(0, 0.18, sz);
    curb.castShadow = true;
    group.add(curb);
  }

  // Weighmaster control kiosk booth on north side of scale
  const booth = new THREE.Group();
  booth.position.set(0.5, 0, -3.55);
  const bBase = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.1, 2.2), boothMat);
  bBase.position.y = 0.55;
  bBase.castShadow = true;
  const bGlass = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.15, 2.0), glassMat);
  bGlass.position.y = 1.65;
  const bRoof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 2.5), plateMat);
  bRoof.position.y = 2.32;
  bRoof.castShadow = true;
  booth.add(bBase, bGlass, bRoof);
  group.add(booth);

  // Dynamic LED Tonnage Readout Sign mounted above weighmaster booth
  const ledCanvas = document.createElement('canvas');
  ledCanvas.width = 512;
  ledCanvas.height = 160;
  const ledCtx = ledCanvas.getContext('2d')!;
  const ledTex = new THREE.CanvasTexture(ledCanvas);
  ledTex.colorSpace = THREE.SRGBColorSpace;

  let lastKey = '';
  const updateTonnage = (tons: number, active: boolean) => {
    const key = `${active ? '1' : '0'}-${tons.toFixed(1)}`;
    if (key === lastKey) return;
    lastKey = key;

    ledCtx.fillStyle = '#0c1210';
    ledCtx.fillRect(0, 0, 512, 160);
    ledCtx.strokeStyle = '#e0a224';
    ledCtx.lineWidth = 8;
    ledCtx.strokeRect(6, 6, 500, 148);

    ledCtx.fillStyle = '#e8c468';
    ledCtx.font = 'bold 26px system-ui, sans-serif';
    ledCtx.textAlign = 'center';
    ledCtx.fillText('TRUCK WEIGHBRIDGE · SCALE', 256, 42);

    ledCtx.fillStyle = active ? '#4aff7b' : '#ffad33';
    ledCtx.font = 'bold 62px monospace';
    ledCtx.fillText(active ? `${tons.toFixed(1)} T` : 'OPEN · 0.0 T', 256, 114);
    ledTex.needsUpdate = true;
  };
  updateTonnage(28.4, true);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ledTex,
    emissive: 0x99ffb5,
    emissiveMap: ledTex,
    emissiveIntensity: 1.0,
    roughness: 0.25,
  });
  const ledPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 3.6, 8), plateMat);
  ledPost.position.set(-2.6, 1.8, -3.5);
  const ledBoard = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.2, 0.2), ledMat);
  ledBoard.position.set(-2.6, 3.6, -3.5);
  group.add(ledPost, ledBoard);

  // Dedicated heavy freight truck rig that rolls onto the weighbridge
  const scaleTruckRig = buildVehicleMesh('truck', 0x456078, 0xe8a838, textures, 'weighbridge-truck');
  scaleTruckRig.group.position.set(WEIGHBRIDGE_BOUNDS.centerX, 0.36, WEIGHBRIDGE_BOUNDS.centerZ);

  return { group, scaleTruckRig, updateTonnage };
}

export interface SecurityAndAtmBuildResult {
  group: THREE.Group;
  floodLampMats: THREE.MeshStandardMaterial[];
  floodPools: THREE.Mesh[];
  cctvLedMats: THREE.MeshStandardMaterial[];
  atmScreenMat: THREE.MeshStandardMaterial;
}

/**
 * 6. Security & Night Atmosphere Props + 24H ATM Booth:
 * - 24H ATM Kiosk right beside Highway Mart east wall (-8.4, 0, -21.2)
 * - 4 Tall 12m Perimeter Floodlight Masts framing the 116m x 54.5m plaza corners
 * - 3 CCTV Security Camera Poles with blinking red recording LEDs
 */
export function buildSecurityAndAtmProps(textures: ProceduralTextureBundle): SecurityAndAtmBuildResult {
  const group = new THREE.Group();
  const floodLampMats: THREE.MeshStandardMaterial[] = [];
  const floodPools: THREE.Mesh[] = [];
  const cctvLedMats: THREE.MeshStandardMaterial[] = [];

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x5c6268, roughness: 0.48, metalness: 0.72 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x25282c, roughness: 0.62, metalness: 0.6 });

  // A. 24H ATM Booth beside Highway Mart east wall (-8.4, 0.16, -21.2)
  const atm = new THREE.Group();
  atm.position.set(-8.4, 0.16, -21.2);
  const atmShell = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 2.45, 1.35),
    new THREE.MeshStandardMaterial({ color: 0x1e4a73, roughness: 0.35, metalness: 0.3 }),
  );
  atmShell.position.y = 1.22;
  atmShell.castShadow = true;
  atm.add(atmShell);

  const atmSignTex = makeBannerTexture('24H ATM', 'CASH', '#0d2945', '#4ce39e', '#ffffff', 256, 96);
  const atmScreenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: atmSignTex,
    emissive: 0x5cf2c2,
    emissiveMap: atmSignTex,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });
  const atmHeader = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.48, 0.12), atmScreenMat);
  atmHeader.position.set(0, 2.15, 0.68);
  atm.add(atmHeader);

  const atmScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.52),
    new THREE.MeshStandardMaterial({
      color: 0x8be9ff,
      emissive: 0x45c8ff,
      emissiveIntensity: 1.35,
      roughness: 0.15,
    }),
  );
  atmScreen.position.set(0, 1.48, 0.69);
  const atmKeypad = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.1, 0.32), poleMat);
  atmKeypad.position.set(0, 1.05, 0.76);
  atm.add(atmScreen, atmKeypad);
  group.add(atm);

  // B. Four Tall 12m Perimeter Floodlight Masts at the 4 corners of the 116m x 54.5m plaza
  const mastCoords: ReadonlyArray<[number, number, number]> = [
    [-55.8, -30.2, Math.PI * 0.25],
    [55.8, -30.2, -Math.PI * 0.25],
    [-55.8, 20.4, Math.PI * 0.75],
    [55.8, 20.4, -Math.PI * 0.75],
  ];

  const poolGeo = new THREE.CircleGeometry(14.5, 22);
  for (const [mx, mz, yaw] of mastCoords) {
    const mast = new THREE.Group();
    mast.position.set(mx, 0.16, mz);
    mast.rotation.y = yaw;

    const basePlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.55, 0.9, 8),
      new THREE.MeshStandardMaterial({ color: 0x7a766e, roughness: 0.9 }),
    );
    basePlinth.position.y = 0.45;
    mast.add(basePlinth);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 12.2, 10), poleMat);
    pole.position.y = 6.2;
    pole.castShadow = true;
    mast.add(pole);

    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.18), darkMetalMat);
    crossbar.position.set(0, 12.15, 0.2);
    mast.add(crossbar);

    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xf4f9ff,
      emissive: 0xdbeeff,
      emissiveIntensity: 0.4,
      roughness: 0.15,
    });
    floodLampMats.push(lampMat);

    // 3 floodlight projector heads per mast
    for (const lx of [-0.95, 0, 0.95]) {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.26), darkMetalMat);
      head.position.set(lx, 12.25, 0.36);
      head.rotation.x = 0.48;
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.26), lampMat);
      lens.position.set(0, 0, 0.14);
      head.add(lens);
      mast.add(head);
    }

    // Soft additive ground illumination pool (zero extra shadow/pointLight GPU cost!)
    const poolMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      color: 0xdbeeff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.04, 7.5);
    mast.add(pool);
    floodPools.push(pool);

    group.add(mast);
  }

  // C. Three CCTV Security Camera Poles with blinking red recording LEDs
  const cctvCoords: ReadonlyArray<[number, number, number]> = [
    [-27.4, -18.4, 0.45],
    [30.5, -18.5, -0.5],
    [31.0, 14.2, -2.2],
  ];
  for (const [cx, cz, yaw] of cctvCoords) {
    const camGroup = new THREE.Group();
    camGroup.position.set(cx, 0.16, cz);
    camGroup.rotation.y = yaw;

    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 8), poleMat);
    stalk.position.y = 2.3;
    stalk.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.55), darkMetalMat);
    arm.position.set(0, 4.5, 0.24);
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.16, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.4 }),
    );
    housing.position.set(0, 4.46, 0.52);
    housing.rotation.x = 0.35;

    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xff2b2b,
      emissive: 0xff1e1e,
      emissiveIntensity: 2.2,
    });
    cctvLedMats.push(ledMat);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), ledMat);
    led.position.set(0, 4.42, 0.72);

    camGroup.add(stalk, arm, housing, led);
    group.add(camGroup);
  }

  return { group, floodLampMats, floodPools, cctvLedMats, atmScreenMat };
}

export interface FuelTankerBuildResult {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  hoseMesh: THREE.Mesh;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
}

/**
 * 7. Visible 3D Fuel Tanker Delivery Truck + Transfer Hose
 * Heavy crimson tractor cab pulling a gleaming stainless-steel cylindrical tanker trailer
 * with hazard diamond placards; deploys a visible rubber transfer hose into the West Tank Yard!
 */
export function buildFuelTankerRig(textures: ProceduralTextureBundle): FuelTankerBuildResult {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  const cabMat = new THREE.MeshPhysicalMaterial({
    color: 0xb52b22,
    roughness: 0.36,
    metalness: 0.38,
    clearcoat: 0.55,
  });
  const tankSteelMat = new THREE.MeshStandardMaterial({
    color: 0xe2e6ea,
    roughness: 0.22,
    metalness: 0.84,
  });
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x22201f, roughness: 0.82, metalness: 0.35 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1a19, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc2bcb4, roughness: 0.28, metalness: 0.82 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x16222c, roughness: 0.1, metalness: 0.25, clearcoat: 1.0 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xe69524, roughness: 0.42 });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d6,
    emissive: 0xffd584,
    emissiveIntensity: 2.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xa61c14,
    emissive: 0xf02b1d,
    emissiveIntensity: 1.8,
  });

  // Heavy chassis rail (length 9.6m)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.3, 1.5), chassisMat);
  chassis.position.set(0, 0.78, 0);
  chassis.castShadow = true;
  group.add(chassis);

  // Tractor cab (front +X)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.25, 2.24), cabMat);
  cab.position.set(3.55, 1.98, 0);
  cab.castShadow = true;
  group.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.86, 1.98), glassMat);
  windshield.position.set(4.71, 2.38, 0);
  group.add(windshield);

  for (const side of [-0.78, 0.78]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.34), headlightMat);
    hl.position.set(4.74, 1.24, side);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.36), taillightMat);
    tl.position.set(-4.72, 1.02, side * 1.05);
    group.add(hl, tl);
  }

  // Gleaming Cylindrical Stainless-Steel Fuel Tanker Body (length 6.4m)
  const tankCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 6.2, 18), tankSteelMat);
  tankCyl.rotation.z = Math.PI / 2;
  tankCyl.position.set(-1.15, 2.15, 0);
  tankCyl.castShadow = true;
  tankCyl.receiveShadow = true;
  group.add(tankCyl);

  for (const ex of [-4.25, 1.95]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.18, 14, 10), tankSteelMat);
    cap.scale.set(0.35, 1, 1);
    cap.position.set(ex, 2.15, 0);
    group.add(cap);
  }

  // Red & Ochre Fuel Delivery Band + Hazard Placard
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.85, 18), hazardMat);
  band.rotation.z = Math.PI / 2;
  band.position.set(-1.15, 2.15, 0);
  group.add(band);

  // Top inspection hatches & catwalk rail
  for (const hx of [-2.8, -1.15, 0.5]) {
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.16, 10), chassisMat);
    hatch.position.set(hx, 3.38, 0);
    group.add(hatch);
  }

  // 8 Heavy Tanker Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.32, 14);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.34, 10);
  rimGeo.rotateX(Math.PI / 2);
  for (const wx of [3.5, 1.1, -2.5, -3.7]) {
    for (const wz of [-1.06, 1.06]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(wx, 0.5, wz);
      wheel.castShadow = true;
      wheel.add(new THREE.Mesh(rimGeo, rimMat));
      group.add(wheel);
      wheels.push(wheel);
    }
  }

  // Transfer hose mesh in world space (visible only when hoseConnected === true at TANKER_PARK_POS!)
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(TANKER_PARK_POS.x - 1.1, 1.15, TANKER_PARK_POS.z - 1.15),
    new THREE.Vector3(TANKER_PARK_POS.x - 1.2, 0.32, TANKER_PARK_POS.z - 2.6),
    new THREE.Vector3(TANKER_PARK_POS.x - 1.0, 0.28, -5.8),
    new THREE.Vector3(TANKER_PARK_POS.x - 0.8, 1.25, -7.2),
  ]);
  const hoseMesh = new THREE.Mesh(
    new THREE.TubeGeometry(hoseCurve, 16, 0.085, 8, false),
    new THREE.MeshStandardMaterial({ color: 0x1d1b1a, roughness: 0.85, metalness: 0.1 }),
  );
  hoseMesh.castShadow = true;
  hoseMesh.visible = false;

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 20),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(5.6, 2.1, 1);
  shadow.position.y = 0.03;
  group.add(shadow);

  return { group, wheels, hoseMesh, headlightMat, taillightMat };
}
