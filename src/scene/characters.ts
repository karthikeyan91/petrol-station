import * as THREE from 'three';
import type { StoreCategory } from '../sim/types';

export interface CharacterRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  headGroup: THREE.Group;
  carriedGroup: THREE.Group;
  carriedBox: THREE.Mesh;
  carriedMat: THREE.MeshStandardMaterial;
  hitbox: THREE.Mesh;
}

const SHARED_GEO = {
  // Ground shadow
  shadow: new THREE.CircleGeometry(0.46, 18),

  // Pelvis, belt & tapered natural torso
  pelvis: new THREE.CylinderGeometry(0.185, 0.17, 0.17, 12),
  belt: new THREE.CylinderGeometry(0.192, 0.192, 0.05, 12),
  buckle: new THREE.BoxGeometry(0.065, 0.055, 0.03),
  torsoUpper: new THREE.CylinderGeometry(0.215, 0.175, 0.48, 14),
  chestPad: new THREE.SphereGeometry(0.195, 12, 10),
  collar: new THREE.CylinderGeometry(0.095, 0.125, 0.065, 12),
  neck: new THREE.CylinderGeometry(0.056, 0.066, 0.11, 10),

  // Natural articulated legs (thigh, knee joint, shin, ankle, sculpted boot)
  thigh: new THREE.CylinderGeometry(0.088, 0.072, 0.36, 12),
  kneeJoint: new THREE.SphereGeometry(0.072, 10, 8),
  shin: new THREE.CylinderGeometry(0.068, 0.054, 0.35, 12),
  bootAnkle: new THREE.CylinderGeometry(0.058, 0.064, 0.1, 10),
  bootFoot: new THREE.BoxGeometry(0.115, 0.075, 0.22),
  bootToe: new THREE.SphereGeometry(0.056, 10, 8),

  // Natural articulated arms & hands (shoulder cap, upper arm, elbow, forearm, wrist, palm, thumb, fingers)
  shoulderCap: new THREE.SphereGeometry(0.082, 10, 8),
  upperArm: new THREE.CylinderGeometry(0.066, 0.056, 0.27, 10),
  elbowJoint: new THREE.SphereGeometry(0.055, 8, 8),
  forearm: new THREE.CylinderGeometry(0.054, 0.044, 0.25, 10),
  wrist: new THREE.SphereGeometry(0.042, 8, 8),
  handPalm: new THREE.BoxGeometry(0.078, 0.086, 0.042),
  handFingers: new THREE.BoxGeometry(0.072, 0.065, 0.032),
  handThumb: new THREE.CapsuleGeometry(0.015, 0.036, 4, 6),

  // Head & facial details
  head: new THREE.SphereGeometry(0.155, 16, 14),
  ear: new THREE.SphereGeometry(0.032, 8, 6),
  nose: new THREE.ConeGeometry(0.024, 0.055, 8),
  eye: new THREE.SphereGeometry(0.016, 8, 6),
  capCrown: new THREE.SphereGeometry(0.162, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
  capBrim: new THREE.CylinderGeometry(0.155, 0.165, 0.022, 12, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
  hairDome: new THREE.SphereGeometry(0.164, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),

  // Carried prop
  carried: new THREE.BoxGeometry(0.26, 0.26, 0.22),
};

const SHARED_MAT = {
  trousers: new THREE.MeshStandardMaterial({ color: 0x2c303a, roughness: 0.88 }),
  belt: new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.72 }),
  buckle: new THREE.MeshStandardMaterial({ color: 0xc2a366, roughness: 0.35, metalness: 0.78 }),
  boots: new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 0.78 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xd19f7c, roughness: 0.68 }),
  eyes: new THREE.MeshStandardMaterial({ color: 0x1a1614, roughness: 0.3 }),
  capAttendant: new THREE.MeshStandardMaterial({ color: 0xc45621, roughness: 0.62 }),
  hair: new THREE.MeshStandardMaterial({ color: 0x2a201a, roughness: 0.86 }),
  vestStripe: new THREE.MeshStandardMaterial({
    color: 0xf2c254,
    emissive: 0xd48d28,
    emissiveIntensity: 0.35,
    roughness: 0.42,
  }),
};

function buildArticulatedLeg(): { hip: THREE.Group; knee: THREE.Group } {
  const hip = new THREE.Group();

  // Upper thigh hanging cleanly below hip pivot
  const thigh = new THREE.Mesh(SHARED_GEO.thigh, SHARED_MAT.trousers);
  thigh.position.y = -0.18;
  thigh.castShadow = true;
  hip.add(thigh);

  // Knee pivot group
  const knee = new THREE.Group();
  knee.position.set(0, -0.36, 0);

  const kneeCap = new THREE.Mesh(SHARED_GEO.kneeJoint, SHARED_MAT.trousers);
  knee.add(kneeCap);

  // Lower shin
  const shin = new THREE.Mesh(SHARED_GEO.shin, SHARED_MAT.trousers);
  shin.position.y = -0.175;
  shin.castShadow = true;
  knee.add(shin);

  // Sculpted work boot / shoe at ankle
  const ankle = new THREE.Mesh(SHARED_GEO.bootAnkle, SHARED_MAT.boots);
  ankle.position.set(0, -0.36, 0);
  ankle.castShadow = true;
  knee.add(ankle);

  const foot = new THREE.Mesh(SHARED_GEO.bootFoot, SHARED_MAT.boots);
  foot.position.set(0, -0.415, 0.045);
  foot.castShadow = true;
  knee.add(foot);

  const toe = new THREE.Mesh(SHARED_GEO.bootToe, SHARED_MAT.boots);
  toe.scale.set(1.0, 0.65, 1.15);
  toe.position.set(0, -0.418, 0.145);
  knee.add(toe);

  hip.add(knee);
  return { hip, knee };
}

function buildArticulatedArm(
  side: -1 | 1,
  shirtMat: THREE.MeshStandardMaterial,
): { shoulder: THREE.Group; elbow: THREE.Group } {
  const shoulder = new THREE.Group();

  // Rounded shoulder cap
  const cap = new THREE.Mesh(SHARED_GEO.shoulderCap, shirtMat);
  cap.castShadow = true;
  shoulder.add(cap);

  // Upper arm sleeve
  const upperArm = new THREE.Mesh(SHARED_GEO.upperArm, shirtMat);
  upperArm.position.y = -0.145;
  upperArm.castShadow = true;
  shoulder.add(upperArm);

  // Elbow pivot group
  const elbow = new THREE.Group();
  elbow.position.set(0, -0.28, 0);

  const elbowBall = new THREE.Mesh(SHARED_GEO.elbowJoint, SHARED_MAT.skin);
  elbow.add(elbowBall);

  // Forearm (natural skin tone, rolled sleeve look)
  const forearm = new THREE.Mesh(SHARED_GEO.forearm, SHARED_MAT.skin);
  forearm.position.y = -0.13;
  forearm.castShadow = true;
  elbow.add(forearm);

  // Wrist + sculpted hand (palm, fingers, and opposable thumb)
  const wrist = new THREE.Mesh(SHARED_GEO.wrist, SHARED_MAT.skin);
  wrist.position.y = -0.26;
  elbow.add(wrist);

  const handGroup = new THREE.Group();
  handGroup.position.set(0, -0.305, 0.01);

  const palm = new THREE.Mesh(SHARED_GEO.handPalm, SHARED_MAT.skin);
  palm.castShadow = true;
  handGroup.add(palm);

  const fingers = new THREE.Mesh(SHARED_GEO.handFingers, SHARED_MAT.skin);
  fingers.position.set(0, -0.068, 0.008);
  fingers.rotation.x = 0.14;
  handGroup.add(fingers);

  const thumb = new THREE.Mesh(SHARED_GEO.handThumb, SHARED_MAT.skin);
  thumb.position.set(-side * 0.044, -0.012, 0.025);
  thumb.rotation.z = side * 0.55;
  thumb.rotation.x = 0.28;
  handGroup.add(thumb);

  elbow.add(handGroup);
  shoulder.add(elbow);
  return { shoulder, elbow };
}

/**
 * Builds a naturally proportioned articulated 3D human character (attendant or customer)
 * with proper thighs, knees, shins, boots, shoulders, elbows, forearms, and hands.
 * Total height ~1.76m, grounded cleanly at y = 0.
 */
export function buildCharacterRig(
  shirtHex: number,
  isPlayer: boolean,
  contactShadowMap: THREE.Texture,
  interactId?: string,
): CharacterRig {
  const group = new THREE.Group();

  const shirtMat = new THREE.MeshStandardMaterial({
    color: shirtHex,
    roughness: 0.76,
    metalness: 0.04,
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    SHARED_GEO.shadow,
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.46,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.022;
  group.add(shadow);

  // Articulated body root (allows subtle natural walking bob)
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // 1. Articulated Legs (hip pivot at y = 0.815 => boot soles touch y = 0.0)
  const leftLegRig = buildArticulatedLeg();
  leftLegRig.hip.position.set(-0.105, 0.815, 0);
  bodyRoot.add(leftLegRig.hip);

  const rightLegRig = buildArticulatedLeg();
  rightLegRig.hip.position.set(0.105, 0.815, 0);
  bodyRoot.add(rightLegRig.hip);

  // 2. Pelvis, Belt & Tapered Natural Torso
  const pelvis = new THREE.Mesh(SHARED_GEO.pelvis, SHARED_MAT.trousers);
  pelvis.scale.set(1.12, 1.0, 0.82);
  pelvis.position.set(0, 0.86, 0);
  pelvis.castShadow = true;
  bodyRoot.add(pelvis);

  const belt = new THREE.Mesh(SHARED_GEO.belt, SHARED_MAT.belt);
  belt.scale.set(1.13, 1.0, 0.84);
  belt.position.set(0, 0.94, 0);
  bodyRoot.add(belt);

  const buckle = new THREE.Mesh(SHARED_GEO.buckle, SHARED_MAT.buckle);
  buckle.position.set(0, 0.94, 0.16);
  bodyRoot.add(buckle);

  const torso = new THREE.Mesh(SHARED_GEO.torsoUpper, shirtMat);
  torso.scale.set(1.18, 1.0, 0.78);
  torso.position.set(0, 1.19, 0);
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Subtle rounded chest/shoulder fullness so silhouette isn't a raw cylinder
  const chest = new THREE.Mesh(SHARED_GEO.chestPad, shirtMat);
  chest.scale.set(1.22, 0.62, 0.82);
  chest.position.set(0, 1.36, 0.01);
  bodyRoot.add(chest);

  const collar = new THREE.Mesh(SHARED_GEO.collar, shirtMat);
  collar.position.set(0, 1.445, 0);
  bodyRoot.add(collar);

  // Reflective station attendant safety vest bands for the player
  if (isPlayer) {
    const vestBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.19, 0.075, 14),
      SHARED_MAT.vestStripe,
    );
    vestBand.scale.set(1.2, 1.0, 0.82);
    vestBand.position.set(0, 1.14, 0);
    bodyRoot.add(vestBand);

    const vestBandUpper = vestBand.clone();
    vestBandUpper.scale.set(1.24, 0.85, 0.84);
    vestBandUpper.position.set(0, 1.3, 0);
    bodyRoot.add(vestBandUpper);
  }

  // 3. Articulated Arms + Sculpted Hands
  const leftArmRig = buildArticulatedArm(-1, shirtMat);
  leftArmRig.shoulder.position.set(-0.275, 1.36, 0);
  leftArmRig.shoulder.rotation.z = 0.09;
  bodyRoot.add(leftArmRig.shoulder);

  const rightArmRig = buildArticulatedArm(1, shirtMat);
  rightArmRig.shoulder.position.set(0.275, 1.36, 0);
  rightArmRig.shoulder.rotation.z = -0.09;
  bodyRoot.add(rightArmRig.shoulder);

  // 4. Neck, Natural Head, Facial Features & Cap / Hair
  const neck = new THREE.Mesh(SHARED_GEO.neck, SHARED_MAT.skin);
  neck.position.set(0, 1.5, 0);
  bodyRoot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.635, 0.01);

  const head = new THREE.Mesh(SHARED_GEO.head, SHARED_MAT.skin);
  head.scale.set(0.94, 1.08, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  // Subtle ears, nose, and eyes facing +Z
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(SHARED_GEO.ear, SHARED_MAT.skin);
    ear.scale.set(0.55, 1.25, 0.85);
    ear.position.set(sx * 0.142, -0.01, -0.005);
    headGroup.add(ear);

    const eye = new THREE.Mesh(SHARED_GEO.eye, SHARED_MAT.eyes);
    eye.position.set(sx * 0.052, 0.022, 0.138);
    headGroup.add(eye);
  }

  const nose = new THREE.Mesh(SHARED_GEO.nose, SHARED_MAT.skin);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.012, 0.155);
  headGroup.add(nose);

  if (isPlayer) {
    const capCrown = new THREE.Mesh(SHARED_GEO.capCrown, SHARED_MAT.capAttendant);
    capCrown.position.set(0, 0.02, -0.005);
    capCrown.castShadow = true;
    const capBrim = new THREE.Mesh(SHARED_GEO.capBrim, SHARED_MAT.capAttendant);
    capBrim.position.set(0, 0.055, 0.07);
    capBrim.rotation.x = 0.08;
    headGroup.add(capCrown, capBrim);
  } else {
    const hair = new THREE.Mesh(SHARED_GEO.hairDome, SHARED_MAT.hair);
    hair.scale.set(0.97, 1.05, 1.02);
    hair.position.set(0, 0.018, -0.012);
    hair.castShadow = true;
    headGroup.add(hair);
  }

  bodyRoot.add(headGroup);

  // 5. Held Item Prop positioned naturally between raised hands
  const carriedGroup = new THREE.Group();
  carriedGroup.position.set(0, 1.08, 0.34);
  carriedGroup.visible = false;
  const carriedMat = new THREE.MeshStandardMaterial({
    color: 0xe6983e,
    roughness: 0.45,
    metalness: 0.15,
  });
  const carriedBox = new THREE.Mesh(SHARED_GEO.carried, carriedMat);
  carriedBox.castShadow = true;
  carriedGroup.add(carriedBox);
  bodyRoot.add(carriedGroup);

  // Clickable proxy hitbox
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.9, 1.1),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.y = 0.95;
  if (interactId) {
    hitbox.userData = { interactType: 'customer', customerId: interactId };
  }
  group.add(hitbox);

  return {
    group,
    bodyRoot,
    leftHip: leftLegRig.hip,
    rightHip: rightLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    leftShoulder: leftArmRig.shoulder,
    rightShoulder: rightArmRig.shoulder,
    leftElbow: leftArmRig.elbow,
    rightElbow: rightArmRig.elbow,
    headGroup,
    carriedGroup,
    carriedBox,
    carriedMat,
    hitbox,
  };
}

export function animateCharacterRig(
  rig: CharacterRig,
  walkCycle: number,
  isMoving: boolean,
  carriedCategory: StoreCategory | null,
): void {
  if (isMoving) {
    const stride = Math.sin(walkCycle);
    const hipSwing = stride * 0.52;

    rig.leftHip.rotation.x = hipSwing;
    rig.rightHip.rotation.x = -hipSwing;

    // Realistic knee flexion (bends backwards on lift/push-off, straightens at heel strike)
    rig.leftKnee.rotation.x = Math.max(0, -Math.cos(walkCycle) * 0.58 + 0.14);
    rig.rightKnee.rotation.x = Math.max(0, Math.cos(walkCycle) * 0.58 + 0.14);

    // Subtle natural vertical bounce and gentle torso sway
    rig.bodyRoot.position.y = Math.abs(Math.sin(walkCycle)) * 0.042;
    rig.bodyRoot.rotation.z = stride * 0.028;

    if (!carriedCategory) {
      // Natural opposite arm swing with slight elbow bend
      rig.leftShoulder.rotation.x = -hipSwing * 0.72;
      rig.rightShoulder.rotation.x = hipSwing * 0.72;
      rig.leftShoulder.rotation.z = 0.08;
      rig.rightShoulder.rotation.z = -0.08;
      rig.leftElbow.rotation.x = -0.22 - Math.max(0, hipSwing) * 0.42;
      rig.rightElbow.rotation.x = -0.22 - Math.max(0, -hipSwing) * 0.42;
    }
  } else {
    // Relaxed natural standing posture
    rig.leftHip.rotation.x = 0;
    rig.rightHip.rotation.x = 0;
    rig.leftKnee.rotation.x = 0.04;
    rig.rightKnee.rotation.x = 0.04;
    rig.bodyRoot.position.y = 0;
    rig.bodyRoot.rotation.z = 0;

    if (!carriedCategory) {
      rig.leftShoulder.rotation.x = 0.03;
      rig.rightShoulder.rotation.x = 0.03;
      rig.leftShoulder.rotation.z = 0.09;
      rig.rightShoulder.rotation.z = -0.09;
      rig.leftElbow.rotation.x = -0.14;
      rig.rightElbow.rotation.x = -0.14;
    }
  }

  if (carriedCategory) {
    rig.carriedGroup.visible = true;
    // Natural two-handed carrying pose: upper arms slightly forward, elbows bent ~85 deg holding crate
    rig.leftShoulder.rotation.x = -0.36;
    rig.rightShoulder.rotation.x = -0.36;
    rig.leftShoulder.rotation.z = -0.14;
    rig.rightShoulder.rotation.z = 0.14;
    rig.leftElbow.rotation.x = -1.05;
    rig.rightElbow.rotation.x = -1.05;
    if (carriedCategory === 'snacks') {
      rig.carriedMat.color.setHex(0xde9a3c);
    } else if (carriedCategory === 'oil') {
      rig.carriedMat.color.setHex(0xc93f24);
    } else {
      rig.carriedMat.color.setHex(0x4b7796);
    }
  } else {
    rig.carriedGroup.visible = false;
  }
}
