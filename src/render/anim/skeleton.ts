import * as THREE from 'three';
import type { MutablePoseBuffer } from './clips';
import { ALL_BONE_IDS, type BoneId } from './types';

export interface RestTransform {
  pos: THREE.Vector3;
  rot: THREE.Euler;
  scale: THREE.Vector3;
}

/**
 * Standardized HumanoidRig bone hierarchy shared by every hero design.
 * Every hero mounts its sculpted body parts onto these clean named sockets
 * so shared keyframe clips (idle, 4-phase run, dash, 2-hit attacks, casts)
 * animate every hero consistently and smoothly with zero boilerplate!
 */
export interface HumanoidRig {
  root: THREE.Group;
  bones: Record<BoneId, THREE.Group>;
  rest: Record<BoneId, RestTransform>;
}

function makeBone(parent: THREE.Object3D, name: BoneId, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export interface RigProportions {
  hipsY?: number;
  spineY?: number;
  chestY?: number;
  headY?: number;
  shoulderX?: number;
  shoulderY?: number;
  handY?: number;
  legX?: number;
  legY?: number;
  footY?: number;
  capeY?: number;
  capeZ?: number;
  haloY?: number;
  haloZ?: number;
}

export function createHumanoidRig(p: RigProportions = {}): HumanoidRig {
  const hipsY = p.hipsY ?? 0.56;
  const spineY = p.spineY ?? 0.24;
  const chestY = p.chestY ?? 0.24;
  const headY = p.headY ?? 0.68;
  const shoulderX = p.shoulderX ?? 0.4;
  const shoulderY = p.shoulderY ?? 0.16;
  const handY = p.handY ?? -0.42;
  const legX = p.legX ?? 0.16;
  const legY = p.legY ?? -0.06;
  const footY = p.footY ?? -0.32;
  const capeY = p.capeY ?? 0.24;
  const capeZ = p.capeZ ?? -0.25;
  const haloY = p.haloY ?? 0.44;
  const haloZ = p.haloZ ?? -0.44;

  const root = new THREE.Group();
  root.name = 'root';

  const hips = makeBone(root, 'hips', 0, hipsY, 0);
  const spine = makeBone(hips, 'spine', 0, spineY, 0);
  const chest = makeBone(spine, 'chest', 0, chestY, 0);
  const head = makeBone(chest, 'head', 0, headY, 0);

  const leftShoulder = makeBone(chest, 'leftShoulder', -shoulderX, shoulderY, 0.02);
  const leftHand = makeBone(leftShoulder, 'leftHand', 0, handY, 0.02);
  const offhandSocket = makeBone(leftHand, 'offhandSocket', 0, 0, 0);

  const rightShoulder = makeBone(chest, 'rightShoulder', shoulderX, shoulderY, 0.02);
  const rightHand = makeBone(rightShoulder, 'rightHand', 0, handY, 0.02);
  const weaponSocket = makeBone(rightHand, 'weaponSocket', 0, 0, 0);

  const leftLeg = makeBone(hips, 'leftLeg', -legX, legY, 0);
  const leftFoot = makeBone(leftLeg, 'leftFoot', 0, footY, 0.04);

  const rightLeg = makeBone(hips, 'rightLeg', legX, legY, 0);
  const rightFoot = makeBone(rightLeg, 'rightFoot', 0, footY, 0.04);

  const capePivot = makeBone(chest, 'capePivot', 0, capeY, capeZ);
  const backHaloPivot = makeBone(chest, 'backHaloPivot', 0, haloY, haloZ);
  const tailPivot = makeBone(hips, 'tailPivot', 0, -0.04, 0);

  const bones: Record<BoneId, THREE.Group> = {
    root,
    hips,
    spine,
    chest,
    head,
    leftShoulder,
    leftHand,
    rightShoulder,
    rightHand,
    weaponSocket,
    offhandSocket,
    leftLeg,
    leftFoot,
    rightLeg,
    rightFoot,
    capePivot,
    tailPivot,
    backHaloPivot,
  };

  const rest = {} as Record<BoneId, RestTransform>;
  for (let i = 0; i < ALL_BONE_IDS.length; i++) {
    const id = ALL_BONE_IDS[i];
    const b = bones[id];
    rest[id] = {
      pos: b.position.clone(),
      rot: b.rotation.clone(),
      scale: b.scale.clone(),
    };
  }

  return { root, bones, rest };
}

/**
 * Snapshots any hero-specific initial socket rotations/positions set during
 * hero assembly into `rig.rest` so animations apply cleanly relative to rest pose.
 */
export function bakeRestPose(rig: HumanoidRig): void {
  for (let i = 0; i < ALL_BONE_IDS.length; i++) {
    const id = ALL_BONE_IDS[i];
    const b = rig.bones[id];
    rig.rest[id].pos.copy(b.position);
    rig.rest[id].rot.copy(b.rotation);
    rig.rest[id].scale.copy(b.scale);
  }
}

/**
 * Applies a sampled `MutablePoseBuffer` onto a `HumanoidRig` relative to its rest pose
 * with zero per-frame allocations.
 */
export function applyPoseToRig(rig: HumanoidRig, pose: MutablePoseBuffer, bankRoll = 0): void {
  for (let i = 0; i < ALL_BONE_IDS.length; i++) {
    const id = ALL_BONE_IDS[i];
    if (id === 'root') continue;
    const bone = rig.bones[id];
    const rest = rig.rest[id];
    const p = pose[id];

    if (bone.userData.fixedGrip) bone.position.copy(rest.pos);
    else bone.position.set(rest.pos.x + p.pos[0], rest.pos.y + p.pos[1], rest.pos.z + p.pos[2]);
    bone.rotation.set(
      rest.rot.x + p.rot[0],
      rest.rot.y + p.rot[1],
      rest.rot.z + p.rot[2] + (id === 'hips' ? bankRoll : 0)
    );
    bone.scale.set(rest.scale.x * p.scale[0], rest.scale.y * p.scale[1], rest.scale.z * p.scale[2]);
  }
}
