import * as THREE from 'three';
import type { StoreCategory } from '../sim/types';

export interface CharacterRig {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  carriedGroup: THREE.Group;
  carriedBox: THREE.Mesh;
  carriedMat: THREE.MeshStandardMaterial;
  hitbox: THREE.Mesh;
}

const SHARED_GEO = {
  leg: new THREE.BoxGeometry(0.18, 0.56, 0.2),
  torso: new THREE.BoxGeometry(0.46, 0.58, 0.28),
  arm: new THREE.BoxGeometry(0.14, 0.48, 0.16),
  head: new THREE.SphereGeometry(0.19, 12, 10),
  cap: new THREE.CylinderGeometry(0.2, 0.21, 0.1, 10),
  brim: new THREE.BoxGeometry(0.24, 0.04, 0.16),
  carried: new THREE.BoxGeometry(0.26, 0.28, 0.22),
  shadow: new THREE.CircleGeometry(0.48, 16),
};

const SHARED_MAT = {
  trousers: new THREE.MeshStandardMaterial({ color: 0x2b2d34, roughness: 0.9 }),
  boots: new THREE.MeshStandardMaterial({ color: 0x1a1614, roughness: 0.85 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xc99672, roughness: 0.72 }),
  capAttendant: new THREE.MeshStandardMaterial({ color: 0xc45621, roughness: 0.65 }),
  hair: new THREE.MeshStandardMaterial({ color: 0x221b17, roughness: 0.88 }),
  vestStripe: new THREE.MeshStandardMaterial({
    color: 0xf0be54,
    emissive: 0xd48d28,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  }),
};

/**
 * Builds a composite 9-part articulated 3D character (station attendant or highway customer)
 * pivoted at bottom-center with walking limbs, contact shadow, and optional held item prop.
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
    roughness: 0.78,
    metalness: 0.05,
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    SHARED_GEO.shadow,
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  // Legs (pivoted around hips)
  const leftLeg = new THREE.Mesh(SHARED_GEO.leg, SHARED_MAT.trousers);
  leftLeg.position.set(-0.12, 0.3, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(SHARED_GEO.leg, SHARED_MAT.trousers);
  rightLeg.position.set(0.12, 0.3, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  // Torso
  const torso = new THREE.Mesh(SHARED_GEO.torso, shirtMat);
  torso.position.set(0, 0.86, 0);
  torso.castShadow = true;
  group.add(torso);

  // Reflective station attendant safety vest band for the player
  if (isPlayer) {
    const vestBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.49, 0.12, 0.31),
      SHARED_MAT.vestStripe,
    );
    vestBand.position.set(0, 0.86, 0);
    group.add(vestBand);
  }

  // Arms
  const leftArm = new THREE.Mesh(SHARED_GEO.arm, shirtMat);
  leftArm.position.set(-0.32, 0.84, 0);
  leftArm.castShadow = true;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(SHARED_GEO.arm, shirtMat);
  rightArm.position.set(0.32, 0.84, 0);
  rightArm.castShadow = true;
  group.add(rightArm);

  // Head + Cap (attendant) or Hair (customer)
  const head = new THREE.Mesh(SHARED_GEO.head, SHARED_MAT.skin);
  head.position.set(0, 1.34, 0);
  head.castShadow = true;
  group.add(head);

  if (isPlayer) {
    const cap = new THREE.Mesh(SHARED_GEO.cap, SHARED_MAT.capAttendant);
    cap.position.set(0, 1.49, 0);
    const brim = new THREE.Mesh(SHARED_GEO.brim, SHARED_MAT.capAttendant);
    brim.position.set(0, 1.46, 0.16);
    group.add(cap, brim);
  } else {
    const hair = new THREE.Mesh(SHARED_GEO.cap, SHARED_MAT.hair);
    hair.position.set(0, 1.47, -0.02);
    group.add(hair);
  }

  // Held item prop in front of hands (visible when carrying snacks/oil/parts)
  const carriedGroup = new THREE.Group();
  carriedGroup.position.set(0, 0.88, 0.34);
  carriedGroup.visible = false;
  const carriedMat = new THREE.MeshStandardMaterial({
    color: 0xe6983e,
    roughness: 0.45,
    metalness: 0.15,
  });
  const carriedBox = new THREE.Mesh(SHARED_GEO.carried, carriedMat);
  carriedBox.castShadow = true;
  carriedGroup.add(carriedBox);
  group.add(carriedGroup);

  // Clickable proxy hitbox for customers
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.85, 1.1),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.y = 0.95;
  if (interactId) {
    hitbox.userData = { interactType: 'customer', customerId: interactId };
  }
  group.add(hitbox);

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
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
  const swing = isMoving ? Math.sin(walkCycle) * 0.45 : 0;
  rig.leftLeg.rotation.x = swing;
  rig.rightLeg.rotation.x = -swing;

  if (carriedCategory) {
    rig.carriedGroup.visible = true;
    rig.leftArm.rotation.x = -0.85;
    rig.rightArm.rotation.x = -0.85;
    if (carriedCategory === 'snacks') {
      rig.carriedMat.color.setHex(0xde9a3c);
    } else if (carriedCategory === 'oil') {
      rig.carriedMat.color.setHex(0xc93f24);
    } else {
      rig.carriedMat.color.setHex(0x4b7796);
    }
  } else {
    rig.carriedGroup.visible = false;
    rig.leftArm.rotation.x = -swing * 0.7;
    rig.rightArm.rotation.x = swing * 0.7;
  }
}
