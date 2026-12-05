import * as THREE from 'three';
import type { HeroId, WardenHeadgear } from '../../data/types';
import { RigAnimator, type HeroAnimState } from '../anim/animator';
import { applyPoseToRig, bakeRestPose, createHumanoidRig, type HumanoidRig, type RigProportions } from '../anim/skeleton';
import { ALL_BONE_IDS, type HeroAnimProfile, type AnimClip } from '../anim/types';
import type { FxSystem } from '../fx';
import { mergeStaticMeshes } from '../kit';

export type { HeroAnimState };

export interface HeroRig {
  heroId: HeroId;
  root: THREE.Group;
  setHeadgear?: (choice: WardenHeadgear) => void;
  update: (
    time: number,
    dt: number,
    animState: HeroAnimState,
    distTraveled: number,
    isShowcase: boolean,
    turnBank?: number
  ) => void;
  cast: () => void;
  triggerAttack: (clip?: AnimClip) => void;
  cancelAction: () => void;
  getAttackOrigin: () => THREE.Vector3;
  aimPoint?: THREE.Vector3;
  onActionEvent?: (event: string) => boolean;
  castDuration: number;
  getActiveClipName: () => string;
}

const _tmpVec = new THREE.Vector3();
const _fwdAxis = new THREE.Vector3(0, 0, 1);

export function heroWorldPos(root: THREE.Object3D, x: number, y: number, z: number): THREE.Vector3 {
  root.updateMatrixWorld(true);
  return root.localToWorld(_tmpVec.set(x, y, z).clone());
}

export function heroWorldForward(root: THREE.Object3D): THREE.Vector3 {
  root.updateMatrixWorld(true);
  return _fwdAxis.clone().transformDirection(root.matrixWorld);
}

export function heroSlashEuler(root: THREE.Object3D, roll = 0, pitch = 0): THREE.Euler {
  const fwd = heroWorldForward(root);
  return new THREE.Euler(pitch, Math.atan2(fwd.x, fwd.z), roll, 'YXZ');
}

export interface HeroFrameContext {
  time: number;
  dt: number;
  animState: HeroAnimState;
  isShowcase: boolean;
  isRun: boolean;
  isDash: boolean;
  castNorm: number;
  clipName: string;
  attackActive: boolean;
  capeSpring: number;
  plumeSpring: number;
  events: readonly string[];
}

export interface HeroAssemblySpec {
  heroId: HeroId;
  accentHex: number;
  proportions?: RigProportions;
  animProfile: HeroAnimProfile;
  /** Mounts reusable parts/weapons onto the standardized HumanoidRig sockets */
  mountParts: (rig: HumanoidRig) => {
    attackOrigin?: THREE.Object3D;
    aimWeapon?: (target: THREE.Vector3, phase: number, clipName: string) => void;
    setHeadgear?: HeroRig['setHeadgear'];
    /** Optional per-frame secondary motion & glow callback (halo spin, flame flicker, scarf wave) */
    onFrame?: (ctx: HeroFrameContext) => void;
    /** Optional clip event handler for synced signature cast FX ('cast_slash', 'cast_impact', etc.) */
    onEvent?: (eventId: string, root: THREE.Group, fx: FxSystem, isShowcase: boolean) => void;
  };
}

/**
 * Shared studio Hero Assembler:
 * 1. Builds standardized HumanoidRig skeleton
 * 2. Calls the hero's modular blueprint (`mountParts`)
 * 3. Snapshots hero rest pose & statically batches each individual bone
 *    (slashing hero draw calls from ~85 -> ~14 while keeping every joint 100% articulated!)
 * 4. Connects RigAnimator (crossfaded clips + upper-body masking + spring physics + footstep/dash FX)
 */
export function assembleHero(spec: HeroAssemblySpec, fx: FxSystem): HeroRig {
  const rig = createHumanoidRig(spec.proportions);
  const hooks = spec.mountParts(rig);

  // Snapshot rest pose BEFORE static merging so bone offsets stay exact
  bakeRestPose(rig);

  // Merge static geometry inside each articulated bone leaf without crossing bone boundaries!
  for (let i = 0; i < ALL_BONE_IDS.length; i++) {
    const id = ALL_BONE_IDS[i];
    if (id === 'root') continue;
    rig.bones[id].userData.dynamic = true;
  }
  for (let i = 0; i < ALL_BONE_IDS.length; i++) {
    const id = ALL_BONE_IDS[i];
    if (id === 'root') continue;
    mergeStaticMeshes(rig.bones[id]);
  }

  const animator = new RigAnimator(spec.animProfile);
  let dashTrailAcc = 0;

  const hero: HeroRig = {
    heroId: spec.heroId,
    root: rig.root,
    setHeadgear: hooks.setHeadgear,
    castDuration: spec.animProfile.castDuration,
    cast: () => animator.triggerCast(),
    triggerAttack: (clip) => animator.triggerAttack(clip),
    cancelAction: () => animator.cancelAction(),
    getAttackOrigin: () => (hooks.attackOrigin ?? rig.bones.weaponSocket).getWorldPosition(new THREE.Vector3()),
    getActiveClipName: () => animator.getActiveClipName(),
    update: (time, dt, animState, _distTraveled, isShowcase, turnBank = 0) => {
      const events = animator.update(dt, animState, turnBank);
      applyPoseToRig(rig, animator.finalPose, animator.bankSpring.value);
      if (hero.aimPoint && animator.isAttackActive()) {
        hooks.aimWeapon?.(hero.aimPoint, animator.getActiveActionNormalized(), animator.getActiveClipName());
      }

      // Apply physical cape spring lag on top of keyframed cape pose
      if (rig.bones.capePivot.children.length > 0) {
        rig.bones.capePivot.rotation.x += animator.capeSpring.value + Math.sin(time * 2.1) * 0.045;
      }

      // Emit synchronized footstep puffs & signature FX events
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (!isShowcase && (ev === 'step_l' || ev === 'step_r')) {
          const p = rig.root.parent ? rig.root.parent.position : rig.root.position;
          const sideOff = ev === 'step_l' ? -0.14 : 0.14;
          fx.emit(
            p.x + sideOff + (Math.random() - 0.5) * 0.14,
            0.08,
            p.z + (Math.random() - 0.5) * 0.14,
            (Math.random() - 0.5) * 0.55,
            0.42 + Math.random() * 0.28,
            (Math.random() - 0.5) * 0.55,
            0xe6b88a,
            0.16,
            0.38,
            0.6,
            1.5,
            1.0
          );
        } else if (!hero.onActionEvent?.(ev)) {
          hooks.onEvent?.(ev, rig.root, fx, isShowcase);
        }
      }

      // Dash streak sparks
      if (!isShowcase && animState === 'dash') {
        dashTrailAcc += dt * 48;
        while (dashTrailAcc >= 1) {
          dashTrailAcc -= 1;
          const p = rig.root.parent ? rig.root.parent.position : rig.root.position;
          fx.emit(
            p.x + (Math.random() - 0.5) * 0.42,
            0.55 + Math.random() * 0.62,
            p.z + (Math.random() - 0.5) * 0.42,
            (Math.random() - 0.5) * 0.75,
            0.28 + Math.random() * 0.35,
            (Math.random() - 0.5) * 0.75,
            spec.accentHex,
            0.2,
            0.3,
            0,
            1.4,
            2.0
          );
        }
      } else {
        dashTrailAcc = 0;
      }

      if (hooks.onFrame) {
        hooks.onFrame({
          time,
          dt,
          animState,
          isShowcase,
          isRun: animState === 'run' || animState === 'dash',
          isDash: animState === 'dash',
          castNorm: animator.getActiveActionNormalized(),
          clipName: animator.getActiveClipName(),
          attackActive: animator.isAttackActive(),
          capeSpring: animator.capeSpring.value,
          plumeSpring: animator.plumeSpring.value,
          events,
        });
      }
    },
  };
  return hero;
}
