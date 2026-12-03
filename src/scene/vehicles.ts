import * as THREE from 'three';
import type { VehicleKind } from '../sim/types';
import type { ProceduralTextureBundle } from './textures';

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  headlightBeamMat: THREE.MeshBasicMaterial;
  beaconMat: THREE.MeshStandardMaterial;
  hitbox: THREE.Mesh;
}

interface SharedVehicleResources {
  // Sculpted wheel & wheel-well geometries
  tireGeo: THREE.LatheGeometry;
  rimDishGeo: THREE.CylinderGeometry;
  hubCapGeo: THREE.CylinderGeometry;
  spokeGeo: THREE.BoxGeometry;
  archFlareGeo: THREE.TorusGeometry;
  wheelWellGeo: THREE.CylinderGeometry;

  // Sculpted beveled ExtrudeGeometries for each vehicle silhouette (cached once)
  truckCabGeo: THREE.ExtrudeGeometry;
  truckCabGlassSideGeo: THREE.ExtrudeGeometry;
  truckTarpGeo: THREE.ExtrudeGeometry;
  truckBumperGeo: THREE.ExtrudeGeometry;
  truckVisorGeo: THREE.ExtrudeGeometry;
  truckExhaustGeo: THREE.TubeGeometry;

  pickupLowerGeo: THREE.ExtrudeGeometry;
  pickupCabGeo: THREE.ExtrudeGeometry;
  pickupBedWallGeo: THREE.ExtrudeGeometry;
  pickupRollbarGeo: THREE.TubeGeometry;
  pickupBumperGeo: THREE.ExtrudeGeometry;

  sedanLowerGeo: THREE.ExtrudeGeometry;
  sedanCabinGeo: THREE.ExtrudeGeometry;
  sedanGlassGeo: THREE.ExtrudeGeometry;
  sedanBumperGeo: THREE.ExtrudeGeometry;

  // Shared materials
  tireMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  hubMat: THREE.MeshStandardMaterial;
  wheelWellMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  darkChassisMat: THREE.MeshStandardMaterial;
  rubberTrimMat: THREE.MeshStandardMaterial;
  amberLampMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  tarpMat: THREE.MeshStandardMaterial;
  tarpRibMat: THREE.MeshStandardMaterial;
  shadowGeo: THREE.CircleGeometry;
}

let sharedRes: SharedVehicleResources | null = null;

/**
 * Helper to extrude a 2D XY side-profile centered symmetrically on Z = 0.
 */
function extrudeCenteredZ(
  shape: THREE.Shape,
  depth: number,
  bevelThickness: number,
  bevelSize: number,
  bevelSegments = 3,
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 10,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Rounded pneumatic tire cross-section via LatheGeometry (axis aligned to Z for rolling).
 */
function createRoundedTireGeometry(): THREE.LatheGeometry {
  const rOuter = 0.42;
  const rInner = 0.24;
  const halfW = 0.155;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rInner, -halfW * 0.85),
    new THREE.Vector2(rOuter - 0.045, -halfW),
    new THREE.Vector2(rOuter - 0.01, -halfW * 0.78),
    new THREE.Vector2(rOuter, -halfW * 0.42),
    new THREE.Vector2(rOuter, halfW * 0.42),
    new THREE.Vector2(rOuter - 0.01, halfW * 0.78),
    new THREE.Vector2(rOuter - 0.045, halfW),
    new THREE.Vector2(rInner, halfW * 0.85),
    new THREE.Vector2(rInner, -halfW * 0.85),
  ];
  const geo = new THREE.LatheGeometry(pts, 22);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Rounded wraparound bumper bar (oriented along Z width, centered at origin).
 */
function createWrapBumper(widthZ: number, heightY: number, depthX: number): THREE.ExtrudeGeometry {
  const hw = widthZ * 0.5;
  const r = Math.min(depthX * 0.65, 0.14);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, 0);
  shape.lineTo(hw - r, 0);
  shape.quadraticCurveTo(hw, 0, hw, r);
  shape.lineTo(hw, depthX);
  shape.lineTo(hw - 0.08, depthX);
  shape.lineTo(hw - 0.08, r + 0.02);
  shape.quadraticCurveTo(hw - 0.08, 0.06, hw - r, 0.06);
  shape.lineTo(-hw + r, 0.06);
  shape.quadraticCurveTo(-hw + 0.08, 0.06, -hw + 0.08, r + 0.02);
  shape.lineTo(-hw + 0.08, depthX);
  shape.lineTo(-hw, depthX);
  shape.lineTo(-hw, r);
  shape.quadraticCurveTo(-hw, 0, -hw + r, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: heightY,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 8,
  });
  // Shape is in XY (X = widthZ, Y = depthX), extruded along Z (heightY).
  // Rotate so X = depthX, Y = heightY, Z = widthZ.
  geo.translate(0, -depthX * 0.5, -heightY * 0.5);
  geo.rotateX(Math.PI / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Classic Indian/Rural Highway Semi-Forward Freight Truck Cab silhouette.
 */
function createTruckCabGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Bottom rocker behind cab -> front bumper mount
  s.moveTo(1.26, 0.84);
  s.lineTo(1.66, 0.84);
  // Front wheel arch cutout
  s.absarc(2.25, 0.62, 0.58, Math.PI * 0.88, Math.PI * 0.12, true);
  s.lineTo(3.38, 0.84);
  // Slightly curved lower nose & sloped bonnet
  s.quadraticCurveTo(3.48, 1.15, 3.42, 1.62);
  s.quadraticCurveTo(3.36, 1.82, 3.16, 1.92);
  // Raked windshield slope
  s.lineTo(2.92, 2.74);
  // Gently arched cab roof
  s.quadraticCurveTo(2.78, 2.94, 2.15, 2.96);
  s.quadraticCurveTo(1.42, 2.95, 1.28, 2.76);
  s.lineTo(1.26, 0.84);
  return extrudeCenteredZ(s, 2.02, 0.09, 0.08, 3);
}

/**
 * Recessed side window profile for truck cab.
 */
function createTruckSideWindowGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(1.56, 2.0);
  s.lineTo(2.96, 2.0);
  s.lineTo(2.79, 2.66);
  s.quadraticCurveTo(2.72, 2.74, 2.55, 2.74);
  s.lineTo(1.66, 2.74);
  s.quadraticCurveTo(1.56, 2.74, 1.56, 2.62);
  s.lineTo(1.56, 2.0);
  return extrudeCenteredZ(s, 2.22, 0.015, 0.015, 2);
}

/**
 * Curved-dome tarpaulin canopy over the freight truck bed (extruded along X).
 */
function createTruckTarpGeo(): THREE.ExtrudeGeometry {
  // Cross section in ZY plane -> extruded along X (length 4.46m)
  const hw = 1.12;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(-hw, 1.02);
  // Natural bowed canvas hoop arch across the top
  s.bezierCurveTo(-hw, 1.56, hw, 1.56, hw, 1.02);
  s.lineTo(hw, 0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 4.42,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 14,
  });
  // Rotate so extrusion depth runs along X, width along Z
  geo.translate(0, 0, -2.21);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createTruckVisorGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.46, -0.14);
  s.lineTo(0.44, -0.06);
  s.quadraticCurveTo(0.2, 0.06, 0, 0.07);
  s.closePath();
  return extrudeCenteredZ(s, 2.12, 0.02, 0.02, 2);
}

function createTruckExhaustGeo(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.14, 0.72, -1.04),
    new THREE.Vector3(1.16, 1.08, -1.16),
    new THREE.Vector3(1.16, 2.88, -1.16),
    new THREE.Vector3(1.06, 3.16, -1.18),
    new THREE.Vector3(0.92, 3.24, -1.2),
  ]);
  return new THREE.TubeGeometry(curve, 14, 0.055, 8, false);
}

/**
 * Sculpted Rural 4x4 Pickup lower body with sloped hood & curved wheel wells.
 */
function createPickupLowerGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-2.32, 0.56);
  s.lineTo(-1.92, 0.56);
  // Rear wheel arch
  s.absarc(-1.34, 0.44, 0.52, Math.PI * 0.92, Math.PI * 0.08, true);
  s.lineTo(0.86, 0.54);
  // Front wheel arch
  s.absarc(1.42, 0.44, 0.52, Math.PI * 0.92, Math.PI * 0.08, true);
  s.lineTo(2.26, 0.58);
  // Sculpted front fascia + gently sloping hood
  s.quadraticCurveTo(2.38, 0.85, 2.32, 1.14);
  s.quadraticCurveTo(2.24, 1.24, 1.98, 1.26);
  s.lineTo(1.12, 1.32);
  // Waistline straight back to tailgate
  s.lineTo(-2.28, 1.28);
  s.quadraticCurveTo(-2.36, 1.24, -2.35, 1.06);
  s.lineTo(-2.32, 0.56);
  return extrudeCenteredZ(s, 1.78, 0.08, 0.07, 3);
}

function createPickupCabGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.46, 1.24);
  s.lineTo(1.18, 1.24);
  // Raked front windshield (32 deg)
  s.lineTo(0.76, 1.96);
  // Gently crowned cab roof
  s.quadraticCurveTo(0.58, 2.04, 0.1, 2.04);
  s.quadraticCurveTo(-0.34, 2.04, -0.44, 1.92);
  s.lineTo(-0.46, 1.24);
  return extrudeCenteredZ(s, 1.56, 0.07, 0.06, 3);
}

function createPickupBedWallGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-2.26, 1.24);
  s.lineTo(-0.56, 1.24);
  s.lineTo(-0.56, 1.36);
  s.lineTo(-2.26, 1.36);
  s.closePath();
  return extrudeCenteredZ(s, 0.14, 0.02, 0.02, 2);
}

function createPickupRollbarGeo(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 1.24, -0.78),
    new THREE.Vector3(-0.62, 1.88, -0.74),
    new THREE.Vector3(-0.62, 2.02, -0.58),
    new THREE.Vector3(-0.62, 2.02, 0.58),
    new THREE.Vector3(-0.62, 1.88, 0.74),
    new THREE.Vector3(-0.62, 1.24, 0.78),
  ]);
  return new THREE.TubeGeometry(curve, 18, 0.048, 8, false);
}

/**
 * Sleek Aerodynamic Touring Sedan lower body with sloped hood, trunk lip & wheel arches.
 */
function createSedanLowerGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-2.14, 0.44);
  s.lineTo(-1.74, 0.42);
  // Rear wheel arch cutout
  s.absarc(-1.24, 0.36, 0.44, Math.PI * 0.94, Math.PI * 0.06, true);
  s.lineTo(0.78, 0.4);
  // Front wheel arch cutout
  s.absarc(1.28, 0.36, 0.44, Math.PI * 0.94, Math.PI * 0.06, true);
  s.lineTo(2.04, 0.44);
  // Sleek tapered aerodynamic nose & sloping hood
  s.quadraticCurveTo(2.22, 0.64, 2.14, 0.88);
  s.quadraticCurveTo(2.02, 1.0, 1.64, 1.04);
  s.lineTo(0.98, 1.1);
  // Beltline sweeping subtly up toward the sculpted rear deck
  s.lineTo(-1.55, 1.12);
  s.quadraticCurveTo(-2.06, 1.1, -2.16, 0.96);
  s.quadraticCurveTo(-2.22, 0.72, -2.14, 0.44);
  return extrudeCenteredZ(s, 1.66, 0.08, 0.07, 3);
}

/**
 * Tapered fastback sedan greenhouse cabin (sloped windshield + curved roof + sloped rear glass).
 */
function createSedanCabinGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-1.46, 1.04);
  s.lineTo(0.98, 1.04);
  // Aerodynamic 38-deg windshield rake
  s.lineTo(0.42, 1.58);
  // Curved aerodynamic roofline
  s.quadraticCurveTo(-0.1, 1.68, -0.68, 1.58);
  // Fastback C-pillar sweep into trunk deck
  s.lineTo(-1.46, 1.04);
  return extrudeCenteredZ(s, 1.4, 0.07, 0.06, 3);
}

/**
 * Flush dark-tinted side window strip matching the fastback sedan cabin curve.
 */
function createSedanGlassGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-1.12, 1.12);
  s.lineTo(0.76, 1.12);
  s.lineTo(0.36, 1.52);
  s.quadraticCurveTo(-0.1, 1.58, -0.58, 1.51);
  s.lineTo(-1.12, 1.12);
  return extrudeCenteredZ(s, 1.55, 0.015, 0.015, 2);
}

function getSharedResources(textures: ProceduralTextureBundle): SharedVehicleResources {
  if (sharedRes) return sharedRes;

  const tireGeo = createRoundedTireGeometry();
  const rimDishGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.25, 18);
  rimDishGeo.rotateX(Math.PI / 2);
  const hubCapGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.29, 12);
  hubCapGeo.rotateX(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.42, 0.055, 0.27);

  // Semicircular fender wheel arch flare (oriented in XY plane around Z axle)
  const archFlareGeo = new THREE.TorusGeometry(0.47, 0.048, 8, 16, Math.PI);
  const wheelWellGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.34, 14, 1, false, 0, Math.PI);
  wheelWellGeo.rotateX(Math.PI / 2);
  wheelWellGeo.rotateZ(Math.PI / 2);

  sharedRes = {
    tireGeo,
    rimDishGeo,
    hubCapGeo,
    spokeGeo,
    archFlareGeo,
    wheelWellGeo,

    truckCabGeo: createTruckCabGeo(),
    truckCabGlassSideGeo: createTruckSideWindowGeo(),
    truckTarpGeo: createTruckTarpGeo(),
    truckBumperGeo: createWrapBumper(2.26, 0.28, 0.26),
    truckVisorGeo: createTruckVisorGeo(),
    truckExhaustGeo: createTruckExhaustGeo(),

    pickupLowerGeo: createPickupLowerGeo(),
    pickupCabGeo: createPickupCabGeo(),
    pickupBedWallGeo: createPickupBedWallGeo(),
    pickupRollbarGeo: createPickupRollbarGeo(),
    pickupBumperGeo: createWrapBumper(1.92, 0.2, 0.22),

    sedanLowerGeo: createSedanLowerGeo(),
    sedanCabinGeo: createSedanCabinGeo(),
    sedanGlassGeo: createSedanGlassGeo(),
    sedanBumperGeo: createWrapBumper(1.78, 0.17, 0.22),

    tireMat: new THREE.MeshStandardMaterial({
      color: 0x1c1b1a,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.032,
      roughness: 0.91,
      metalness: 0.06,
    }),
    rimMat: new THREE.MeshStandardMaterial({
      color: 0xb0a99e,
      roughness: 0.28,
      metalness: 0.78,
    }),
    hubMat: new THREE.MeshStandardMaterial({
      color: 0x3b3835,
      roughness: 0.45,
      metalness: 0.65,
    }),
    wheelWellMat: new THREE.MeshStandardMaterial({
      color: 0x121110,
      roughness: 0.96,
      metalness: 0.05,
    }),
    glassMat: new THREE.MeshPhysicalMaterial({
      color: 0x162028,
      roughness: 0.08,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      reflectivity: 0.95,
    }),
    chromeMat: new THREE.MeshStandardMaterial({
      color: 0xd4cec4,
      roughness: 0.18,
      metalness: 0.9,
    }),
    darkChassisMat: new THREE.MeshStandardMaterial({
      color: 0x24201e,
      bumpMap: textures.rustMetalBump,
      bumpScale: 0.03,
      roughness: 0.84,
      metalness: 0.32,
    }),
    rubberTrimMat: new THREE.MeshStandardMaterial({
      color: 0x22201f,
      roughness: 0.86,
      metalness: 0.08,
    }),
    amberLampMat: new THREE.MeshStandardMaterial({
      color: 0xe68b24,
      emissive: 0xd46f12,
      emissiveIntensity: 0.9,
      roughness: 0.22,
    }),
    woodMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodPlankMap,
      bumpMap: textures.woodPlankBump,
      bumpScale: 0.055,
      roughness: 0.85,
      metalness: 0.04,
    }),
    tarpMat: new THREE.MeshStandardMaterial({
      color: 0x6c7056,
      bumpMap: textures.canvasFabricBump,
      bumpScale: 0.08,
      roughness: 0.93,
      metalness: 0.02,
    }),
    tarpRibMat: new THREE.MeshStandardMaterial({
      color: 0x565a44,
      roughness: 0.95,
      metalness: 0.02,
    }),
    shadowGeo: new THREE.CircleGeometry(1, 22),
  };

  return sharedRes;
}

/**
 * Adds a realistic left/right pair of rounded tires with 5-spoke/cross rims, center hubcaps,
 * dark inner wheel wells, and optional rubber arch flares.
 */
function addWheelPair(
  parent: THREE.Group,
  x: number,
  halfTrack: number,
  scale: number,
  res: SharedVehicleResources,
  wheelsOut: THREE.Mesh[],
  withFlare = false,
  flareZOffset = 0,
): void {
  const y = 0.42 * scale;
  for (const side of [-1, 1]) {
    const tire = new THREE.Mesh(res.tireGeo, res.tireMat);
    tire.scale.setScalar(scale);
    tire.position.set(x, y, side * halfTrack);
    tire.castShadow = true;

    const rim = new THREE.Mesh(res.rimDishGeo, res.rimMat);
    tire.add(rim);

    // Sculpted 3-bar (6-spoke) alloy wheel detail that visibly rotates as wheels turn
    for (let k = 0; k < 3; k++) {
      const spoke = new THREE.Mesh(res.spokeGeo, res.chromeMat);
      spoke.rotation.z = (k * Math.PI) / 3;
      tire.add(spoke);
    }

    const hub = new THREE.Mesh(res.hubCapGeo, res.hubMat);
    tire.add(hub);

    parent.add(tire);
    wheelsOut.push(tire);

    // Subtle dark wheel well liner + optional flared rubber fender arch
    const well = new THREE.Mesh(res.wheelWellGeo, res.wheelWellMat);
    well.scale.setScalar(scale * 1.06);
    well.position.set(x, y + 0.02, side * (halfTrack - 0.04));
    parent.add(well);

    if (withFlare) {
      const flare = new THREE.Mesh(res.archFlareGeo, res.rubberTrimMat);
      flare.scale.setScalar(scale * 1.04);
      flare.position.set(x, y + 0.02, side * (halfTrack + flareZOffset));
      parent.add(flare);
    }
  }
}

/**
 * Adds a pair of sleek side wing mirrors.
 */
function addSideMirrors(
  parent: THREE.Group,
  x: number,
  y: number,
  halfW: number,
  isTruck: boolean,
  bodyMat: THREE.Material,
  res: SharedVehicleResources,
): void {
  for (const side of [-1, 1]) {
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(x, y, side * halfW);
    if (isTruck) {
      // Heavy tubular steel mirror bracket + tall rectangular highway mirror
      const armTop = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 6), res.darkChassisMat);
      armTop.rotation.x = Math.PI / 2;
      armTop.position.set(0, 0.16, side * 0.14);
      const armBot = armTop.clone();
      armBot.position.set(0, -0.16, side * 0.14);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.16), res.darkChassisMat);
      housing.position.set(0.02, 0, side * 0.28);
      mirrorGroup.add(armTop, armBot, housing);
    } else {
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.14), res.rubberTrimMat);
      stalk.position.set(0, 0, side * 0.06);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), bodyMat);
      cap.scale.set(0.95, 0.72, 1.35);
      cap.position.set(-0.02, 0.02, side * 0.15);
      mirrorGroup.add(stalk, cap);
    }
    parent.add(mirrorGroup);
  }
}

/**
 * Builds a realistic, sculpted procedural 3D vehicle (oriented facing +X, pivoted at bottom-center)
 * using beveled ExtrudeGeometry silhouettes, sloped windshields, curved wheel arches, clearcoat car paint,
 * rounded tires with rotating 6-spoke rims, side mirrors, grilles, and highway trim.
 */
export function buildVehicleMesh(
  kind: VehicleKind,
  colorHex: number,
  accentHex: number,
  textures: ProceduralTextureBundle,
  vehicleId: string,
): VehicleRig {
  const res = getSharedResources(textures);
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  // Automotive metallic clearcoat paint with subtle dusty/weathered micro-relief
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    bumpMap: textures.rustMetalBump,
    bumpScale: 0.012,
    roughnessMap: textures.rustMetalRoughness,
    roughness: 0.44,
    metalness: 0.38,
    clearcoat: 0.48,
    clearcoatRoughness: 0.28,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.45,
    metalness: 0.26,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d4,
    emissive: 0xffd27d,
    emissiveIntensity: 1.9,
    roughness: 0.14,
    metalness: 0.2,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xa61c14,
    emissive: 0xe62e1e,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xe89935,
    emissive: 0xff9f2e,
    emissiveIntensity: 0.0,
    roughness: 0.28,
  });

  // Soft additive nighttime headlight road-glow beams ahead of the vehicle
  const headlightBeamMat = new THREE.MeshBasicMaterial({
    color: 0xffe6b3,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Ground contact shadow disc
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.58,
  });
  const shadow = new THREE.Mesh(res.shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;

  let hitW = 4.6;
  let hitH = 2.0;
  let hitD = 2.1;

  if (kind === 'truck') {
    hitW = 7.4;
    hitH = 3.35;
    hitD = 2.55;
    shadow.scale.set(4.25, 1.88, 1);

    // 1. Twin steel I-beam chassis rails + crossmembers
    for (const sz of [-0.62, 0.62]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.24, 0.16), res.darkChassisMat);
      rail.position.set(0.05, 0.72, sz);
      rail.castShadow = true;
      group.add(rail);
    }

    // 2. Sculpted beveled semi-forward truck cab (sloped nose, raked windshield, curved roof)
    const cab = new THREE.Mesh(res.truckCabGeo, bodyMat);
    cab.castShadow = true;
    cab.receiveShadow = true;
    group.add(cab);

    // 3. Flush raked front windshield + recessed side cab windows + center divider mullion
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.84, 1.88), res.glassMat);
    windshield.position.set(3.04, 2.34, 0);
    windshield.rotation.z = 0.285;
    group.add(windshield);

    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.85, 0.06), res.darkChassisMat);
    mullion.position.set(3.05, 2.34, 0);
    mullion.rotation.z = 0.285;
    group.add(mullion);

    const sideGlass = new THREE.Mesh(res.truckCabGlassSideGeo, res.glassMat);
    group.add(sideGlass);

    // 4. Sculpted curved sun visor & twin side mirrors
    const visor = new THREE.Mesh(res.truckVisorGeo, accentMat);
    visor.position.set(2.84, 2.86, 0);
    group.add(visor);
    addSideMirrors(group, 2.82, 2.28, 1.06, true, bodyMat, res);

    // 5. Wraparound heavy chrome front bumper + slatted radiator grille
    const bumper = new THREE.Mesh(res.truckBumperGeo, res.chromeMat);
    bumper.position.set(3.52, 0.74, 0);
    bumper.castShadow = true;
    group.add(bumper);

    const grilleBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 1.24), res.darkChassisMat);
    grilleBack.position.set(3.46, 1.46, 0);
    group.add(grilleBack);
    for (let bar = 0; bar < 4; bar++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 1.18), res.chromeMat);
      slat.position.set(3.48, 1.28 + bar * 0.12, 0);
      group.add(slat);
    }

    // 6. Round headlamp pods with chrome bezels + amber corner blinkers
    const lampPodGeo = new THREE.CylinderGeometry(0.13, 0.14, 0.12, 14);
    lampPodGeo.rotateZ(Math.PI / 2);
    const lampLensGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.14, 14);
    lampLensGeo.rotateZ(Math.PI / 2);
    for (const side of [-0.78, 0.78]) {
      const bezel = new THREE.Mesh(lampPodGeo, res.chromeMat);
      bezel.position.set(3.43, 1.16, side);
      const lens = new THREE.Mesh(lampLensGeo, headlightMat);
      lens.position.set(3.45, 1.16, side);
      const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.16), res.amberLampMat);
      blinker.position.set(3.43, 1.42, side * 1.12);
      group.add(bezel, lens, blinker);

      // Rear taillight cluster + rubber mudflaps
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.34), taillightMat);
      tl.position.set(-3.44, 0.96, side * 1.08);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.44, 0.46), res.rubberTrimMat);
      flap.position.set(-3.16, 0.44, side * 1.32);
      group.add(tl, flap);
    }

    // 7. Cylindrical side diesel tank & battery box tucked under cargo rails
    const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.22, 14), res.darkChassisMat);
    fuelTank.rotation.z = Math.PI / 2;
    fuelTank.position.set(0.32, 0.72, 0.98);
    group.add(fuelTank);

    // 8. Slatted wooden highway cargo bed + arched domed tarpaulin canopy with structural ribs!
    const bedBody = new THREE.Mesh(new THREE.BoxGeometry(4.52, 0.82, 2.28), res.woodMat);
    bedBody.position.set(-1.14, 1.28, 0);
    bedBody.castShadow = true;
    bedBody.receiveShadow = true;
    group.add(bedBody);

    // Painted decorative side livery trim + vertical wooden bed stakes
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.58, 0.16, 2.34), accentMat);
    stripe.position.set(-1.14, 1.54, 0);
    group.add(stripe);

    for (let sx = -3.2; sx <= 0.9; sx += 0.82) {
      for (const side of [-1.16, 1.16]) {
        const stake = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.88, 0.07), res.darkChassisMat);
        stake.position.set(sx, 1.28, side);
        group.add(stake);
      }
    }

    // Arched domed canvas tarpaulin (replaces the old boxy grey cube!)
    const tarp = new THREE.Mesh(res.truckTarpGeo, res.tarpMat);
    tarp.position.set(-1.14, 1.66, 0);
    tarp.castShadow = true;
    tarp.receiveShadow = true;
    group.add(tarp);

    // Canvas tension rib bands pressed across the arched tarp roof
    const ribArchGeo = new THREE.TorusGeometry(1.14, 0.024, 6, 16, Math.PI);
    for (let rx = -2.9; rx <= 0.65; rx += 0.88) {
      const rib = new THREE.Mesh(ribArchGeo, res.tarpRibMat);
      rib.rotation.y = Math.PI / 2;
      rib.scale.set(1.0, 0.44, 1.0);
      rib.position.set(rx, 2.66, 0);
      group.add(rib);
    }

    // 9. Curved chrome vertical exhaust stack
    const exhaust = new THREE.Mesh(res.truckExhaustGeo, res.chromeMat);
    exhaust.castShadow = true;
    group.add(exhaust);

    // 10. Roof status beacon
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 12), beaconMat);
    beacon.position.set(2.22, 3.08, 0);
    group.add(beacon);

    // 6 sculpted heavy truck wheels with rubber arch flares on front axle
    addWheelPair(group, 2.25, 1.04, 1.16, res, wheels, true, 0.04);
    addWheelPair(group, -1.35, 1.05, 1.16, res, wheels, false);
    addWheelPair(group, -2.55, 1.05, 1.16, res, wheels, false);
  } else if (kind === 'pickup') {
    hitW = 5.0;
    hitH = 2.15;
    hitD = 2.08;
    shadow.scale.set(2.95, 1.48, 1);

    // 1. Sculpted beveled pickup lower body + wheel arch cutouts
    const lower = new THREE.Mesh(res.pickupLowerGeo, bodyMat);
    lower.castShadow = true;
    lower.receiveShadow = true;
    group.add(lower);

    // 2. Sculpted tapered pickup cab with raked windshield
    const cab = new THREE.Mesh(res.pickupCabGeo, bodyMat);
    cab.castShadow = true;
    group.add(cab);

    // 3. Flush raked front windshield, side windows & rear cab glass
    const fWind = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 1.48), res.glassMat);
    fWind.position.set(0.99, 1.61, 0);
    fWind.rotation.z = 0.54;
    group.add(fWind);

    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.52, 1.72), res.glassMat);
    sideWin.position.set(0.18, 1.62, 0);
    group.add(sideWin);

    const rWind = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 1.38), res.glassMat);
    rWind.position.set(-0.5, 1.62, 0);
    group.add(rWind);

    // 4. Side mirrors + body accent molding
    addSideMirrors(group, 0.82, 1.38, 0.88, false, bodyMat, res);
    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.07, 1.97), accentMat);
    sideTrim.position.set(-0.02, 0.92, 0);
    group.add(sideTrim);

    // 5. Recessed open cargo bed liner, top bed rails, tubular chrome rollbar & wooden crate
    const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 1.54), res.darkChassisMat);
    bedFloor.position.set(-1.38, 1.24, 0);
    group.add(bedFloor);

    for (const side of [-0.82, 0.82]) {
      const wall = new THREE.Mesh(res.pickupBedWallGeo, res.rubberTrimMat);
      wall.position.set(0, 0, side);
      group.add(wall);
    }

    const rollbar = new THREE.Mesh(res.pickupRollbarGeo, res.chromeMat);
    rollbar.castShadow = true;
    group.add(rollbar);

    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 1.18), res.woodMat);
    crate.position.set(-1.18, 1.54, -0.06);
    crate.rotation.y = 0.08;
    crate.castShadow = true;
    group.add(crate);

    // 6. Wraparound chrome front/rear bumpers & slatted radiator grille
    const fBump = new THREE.Mesh(res.pickupBumperGeo, res.chromeMat);
    fBump.position.set(2.34, 0.58, 0);
    group.add(fBump);

    const rBump = new THREE.Mesh(res.pickupBumperGeo, res.chromeMat);
    rBump.rotation.y = Math.PI;
    rBump.position.set(-2.34, 0.58, 0);
    group.add(rBump);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 1.04), res.darkChassisMat);
    grille.position.set(2.34, 0.94, 0);
    group.add(grille);
    for (let bar = 0; bar < 3; bar++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.032, 0.98), res.chromeMat);
      slat.position.set(2.36, 0.84 + bar * 0.1, 0);
      group.add(slat);
    }

    // 7. Rounded headlamp housings, amber corners & vertical pickup taillights
    for (const side of [-0.68, 0.68]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.28), headlightMat);
      hl.position.set(2.34, 0.96, side);
      const amber = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.12), res.amberLampMat);
      amber.position.set(2.31, 0.96, side * 1.24);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.18), taillightMat);
      tl.position.set(-2.36, 1.0, side * 1.18);
      group.add(hl, amber, tl);
    }

    // 8. Roof status beacon
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 10), beaconMat);
    beacon.position.set(0.2, 2.12, 0);
    group.add(beacon);

    addWheelPair(group, 1.42, 0.89, 0.98, res, wheels, true, 0.05);
    addWheelPair(group, -1.34, 0.89, 0.98, res, wheels, true, 0.05);
  } else {
    // Sleek Aerodynamic Touring Sedan
    hitW = 4.45;
    hitH = 1.75;
    hitD = 1.88;
    shadow.scale.set(2.68, 1.36, 1);

    // 1. Sculpted beveled sedan lower hull (low nose, sloped hood, wheel arches, trunk deck)
    const lower = new THREE.Mesh(res.sedanLowerGeo, bodyMat);
    lower.castShadow = true;
    lower.receiveShadow = true;
    group.add(lower);

    // 2. Aerodynamic tapered fastback greenhouse cabin
    const cabin = new THREE.Mesh(res.sedanCabinGeo, bodyMat);
    cabin.castShadow = true;
    group.add(cabin);

    // 3. Flush dark-tinted side glass + raked front windshield + sloped fastback rear window
    const sideGlass = new THREE.Mesh(res.sedanGlassGeo, res.glassMat);
    group.add(sideGlass);

    const fWind = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 1.32), res.glassMat);
    fWind.position.set(0.7, 1.33, 0);
    fWind.rotation.z = 0.78;
    group.add(fWind);

    const rWind = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 1.3), res.glassMat);
    rWind.position.set(-1.05, 1.33, 0);
    rWind.rotation.z = -0.94;
    group.add(rWind);

    // Dark B-pillar trim splitting front & rear side doors
    for (const side of [-0.79, 0.79]) {
      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.04), res.rubberTrimMat);
      bPillar.position.set(-0.08, 1.35, side);
      group.add(bPillar);

      // Chrome door handles & subtle rocker molding
      const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.04), res.chromeMat);
      h1.position.set(0.18, 0.96, side * 1.15);
      const h2 = h1.clone();
      h2.position.x = -0.52;
      group.add(h1, h2);
    }

    // 4. Sculpted aerodynamic side wing mirrors
    addSideMirrors(group, 0.56, 1.14, 0.82, false, bodyMat, res);

    // 5. Low-profile touring roof rails + strapped travel duffle
    for (const sz of [-0.52, 0.52]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.06, 8), res.darkChassisMat);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(-0.16, 1.71, sz);
      group.add(rail);
    }
    const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.48, 6, 10), accentMat);
    bag.rotation.x = Math.PI / 2;
    bag.scale.set(1.25, 1, 0.75);
    bag.position.set(-0.22, 1.76, 0);
    bag.castShadow = true;
    group.add(bag);

    // 6. Wraparound sculpted front & rear bumpers + slatted chrome-trimmed grille
    const fBump = new THREE.Mesh(res.sedanBumperGeo, res.rubberTrimMat);
    fBump.position.set(2.14, 0.48, 0);
    group.add(fBump);

    const rBump = new THREE.Mesh(res.sedanBumperGeo, res.rubberTrimMat);
    rBump.rotation.y = Math.PI;
    rBump.position.set(-2.14, 0.48, 0);
    group.add(rBump);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.84), res.darkChassisMat);
    grille.position.set(2.16, 0.74, 0);
    group.add(grille);
    const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.88), res.chromeMat);
    grilleBar.position.set(2.17, 0.74, 0);
    group.add(grilleBar);

    // 7. Sleek wraparound headlamps & rear taillight clusters
    for (const side of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.28), headlightMat);
      hl.position.set(2.12, 0.8, side);
      hl.rotation.y = side > 0 ? -0.18 : 0.18;
      const amber = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.12), res.amberLampMat);
      amber.position.set(2.04, 0.8, side * 1.28);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.15, 0.34), taillightMat);
      tl.position.set(-2.14, 0.84, side * 1.02);
      group.add(hl, amber, tl);
    }

    // 8. Low-profile roof status beacon
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.09, 10), beaconMat);
    beacon.position.set(0.32, 1.7, 0);
    group.add(beacon);

    addWheelPair(group, 1.28, 0.81, 0.84, res, wheels, true, 0.04);
    addWheelPair(group, -1.24, 0.81, 0.84, res, wheels, true, 0.04);
  }

  group.add(shadow);

  // Twin low-lying additive headlight beam cones extending forward along +X (bright at night!)
  const noseX = kind === 'truck' ? 3.55 : kind === 'pickup' ? 2.4 : 2.2;
  const beamHalfZ = kind === 'truck' ? 0.78 : 0.62;
  const beamLen = kind === 'truck' ? 7.2 : 5.6;
  const beamGeo = new THREE.ConeGeometry(kind === 'truck' ? 1.45 : 1.15, beamLen, 8, 1, true);
  beamGeo.rotateZ(Math.PI / 2);
  for (const bz of [-beamHalfZ, beamHalfZ]) {
    const beam = new THREE.Mesh(beamGeo, headlightBeamMat);
    beam.scale.set(1, 0.08, 1);
    beam.position.set(noseX + beamLen * 0.5, 0.24, bz);
    group.add(beam);
  }

  // Invisible simplified raycast hitbox for click-to-refuel interaction
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(hitW, hitH, hitD),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.y = hitH * 0.5;
  hitbox.userData = { interactType: 'vehicle', vehicleId };
  group.add(hitbox);

  return { group, wheels, headlightMat, taillightMat, headlightBeamMat, beaconMat, hitbox };
}
