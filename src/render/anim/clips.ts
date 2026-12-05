import {
  ALL_BONE_IDS,
  type AnimClip,
  type AttackStyle,
  type BoneId,
  type BonePose,
  type CastStyle,
  type EasingType,
  type PoseMap,
  type Vec3Tuple,
} from './types';

export function evalEasing(t: number, ease: EasingType = 'easeInOut'): number {
  const x = Math.max(0, Math.min(1, t));
  switch (ease) {
    case 'linear':
      return x;
    case 'easeIn':
      return x * x * x;
    case 'easeOut': {
      const inv = 1 - x;
      return 1 - inv * inv * inv;
    }
    case 'easeInOut':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'smooth':
      return x * x * (3 - 2 * x);
    case 'backOut': {
      const c1 = 1.65;
      const c3 = c1 + 1;
      const inv = x - 1;
      return 1 + c3 * inv * inv * inv + c1 * inv * inv;
    }
  }
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

const ZERO_VEC: Vec3Tuple = [0, 0, 0];
const ONE_VEC: Vec3Tuple = [1, 1, 1];

export interface MutableBonePose {
  pos: Vec3Tuple;
  rot: Vec3Tuple;
  scale: Vec3Tuple;
}

export type MutablePoseBuffer = Record<BoneId, MutableBonePose>;

export function createPoseBuffer(): MutablePoseBuffer {
  const out = {} as MutablePoseBuffer;
  for (let i = 0; i < ALL_BONE_IDS.length; i++) {
    const id = ALL_BONE_IDS[i];
    out[id] = {
      pos: [0, 0, 0],
      rot: [0, 0, 0],
      scale: [1, 1, 1],
    };
  }
  return out;
}

export function resetPoseBuffer(buf: MutablePoseBuffer): void {
  for (let i = 0; i < ALL_BONE_IDS.length; i++) {
    const p = buf[ALL_BONE_IDS[i]];
    p.pos[0] = 0;
    p.pos[1] = 0;
    p.pos[2] = 0;
    p.rot[0] = 0;
    p.rot[1] = 0;
    p.rot[2] = 0;
    p.scale[0] = 1;
    p.scale[1] = 1;
    p.scale[2] = 1;
  }
}

/**
 * Samples a keyframe animation clip at normalized time `u` in [0, 1]
 * into `out` with zero allocations.
 */
export function sampleClip(clip: AnimClip, normalizedTime: number, out: MutablePoseBuffer): void {
  resetPoseBuffer(out);
  const kfs = clip.keyframes;
  if (kfs.length === 0) return;

  const u = clip.loop
    ? ((normalizedTime % 1) + 1) % 1
    : Math.max(0, Math.min(1, normalizedTime));

  let prev = kfs[0];
  let next = kfs[kfs.length - 1];
  for (let i = 0; i < kfs.length - 1; i++) {
    if (u >= kfs[i].t && u <= kfs[i + 1].t) {
      prev = kfs[i];
      next = kfs[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, next.t - prev.t);
  const localT = Math.max(0, Math.min(1, (u - prev.t) / span));
  const w = evalEasing(localT, next.ease ?? 'easeInOut');

  // Union of bones authored in prev or next
  for (let i = 0; i < ALL_BONE_IDS.length; i++) {
    const bone = ALL_BONE_IDS[i];
    const a: BonePose | undefined = prev.bones[bone];
    const b: BonePose | undefined = next.bones[bone];
    if (!a && !b) continue;

    const dst = out[bone];
    const aPos = a?.pos ?? ZERO_VEC;
    const bPos = b?.pos ?? ZERO_VEC;
    dst.pos[0] = lerpNum(aPos[0], bPos[0], w);
    dst.pos[1] = lerpNum(aPos[1], bPos[1], w);
    dst.pos[2] = lerpNum(aPos[2], bPos[2], w);

    const aRot = a?.rot ?? ZERO_VEC;
    const bRot = b?.rot ?? ZERO_VEC;
    dst.rot[0] = lerpNum(aRot[0], bRot[0], w);
    dst.rot[1] = lerpNum(aRot[1], bRot[1], w);
    dst.rot[2] = lerpNum(aRot[2], bRot[2], w);

    const aScale = a?.scale ?? ONE_VEC;
    const bScale = b?.scale ?? ONE_VEC;
    dst.scale[0] = lerpNum(aScale[0], bScale[0], w);
    dst.scale[1] = lerpNum(aScale[1], bScale[1], w);
    dst.scale[2] = lerpNum(aScale[2], bScale[2], w);
  }
}

/**
 * Blends `src` into `dst` by `weight` in [0, 1], optionally restricted to `maskSet`.
 */
export function blendPoseBuffers(
  dst: MutablePoseBuffer,
  src: MutablePoseBuffer,
  weight: number,
  maskSet?: ReadonlySet<BoneId>
): void {
  const w = Math.max(0, Math.min(1, weight));
  if (w <= 0.0001) return;

  for (let i = 0; i < ALL_BONE_IDS.length; i++) {
    const id = ALL_BONE_IDS[i];
    if (maskSet && !maskSet.has(id)) continue;
    const d = dst[id];
    const s = src[id];
    d.pos[0] = lerpNum(d.pos[0], s.pos[0], w);
    d.pos[1] = lerpNum(d.pos[1], s.pos[1], w);
    d.pos[2] = lerpNum(d.pos[2], s.pos[2], w);

    d.rot[0] = lerpNum(d.rot[0], s.rot[0], w);
    d.rot[1] = lerpNum(d.rot[1], s.rot[1], w);
    d.rot[2] = lerpNum(d.rot[2], s.rot[2], w);

    d.scale[0] = lerpNum(d.scale[0], s.scale[0], w);
    d.scale[1] = lerpNum(d.scale[1], s.scale[1], w);
    d.scale[2] = lerpNum(d.scale[2], s.scale[2], w);
  }
}

/* ============================================================================
 * AUTHORED GAME-DEV KEYFRAME CLIPS
 * ============================================================================ */

const CLIP_IDLE: AnimClip = {
  id: 'idle',
  duration: 2.2,
  loop: true,
  mask: 'full',
  keyframes: [
    {
      t: 0.0,
      bones: {
        hips: { pos: [0, 0.0, 0], rot: [0, -0.04, 0] },
        spine: { rot: [0.02, 0.03, 0], scale: [1, 1, 1] },
        chest: { rot: [0.01, 0.02, 0], scale: [1, 1, 1] },
        head: { rot: [0.02, 0.03, -0.025] },
        rightShoulder: { rot: [0.02, 0, 0.04] },
        leftShoulder: { rot: [0.02, 0, -0.04] },
        capePivot: { rot: [0.08, 0, 0] },
      },
    },
    {
      t: 0.5,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, 0.038, 0], rot: [0, 0.04, 0] },
        spine: { rot: [-0.03, -0.03, 0], scale: [1.018, 0.985, 1.018] },
        chest: { rot: [-0.02, -0.02, 0], scale: [1.022, 0.988, 1.02] },
        head: { rot: [-0.02, -0.04, 0.03] },
        rightShoulder: { rot: [-0.08, 0.04, 0.08] },
        leftShoulder: { rot: [-0.06, -0.04, -0.08] },
        capePivot: { rot: [0.16, 0, 0] },
      },
    },
    {
      t: 1.0,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, 0.0, 0], rot: [0, -0.04, 0] },
        spine: { rot: [0.02, 0.03, 0], scale: [1, 1, 1] },
        chest: { rot: [0.01, 0.02, 0], scale: [1, 1, 1] },
        head: { rot: [0.02, 0.03, -0.025] },
        rightShoulder: { rot: [0.02, 0, 0.04] },
        leftShoulder: { rot: [0.02, 0, -0.04] },
        capePivot: { rot: [0.08, 0, 0] },
      },
    },
  ],
};

const CLIP_HOVER_IDLE: AnimClip = {
  id: 'hover_idle',
  duration: 2.6,
  loop: true,
  mask: 'full',
  keyframes: [
    {
      t: 0.0,
      bones: {
        hips: { pos: [0, -0.05, 0], rot: [0.03, -0.05, -0.02] },
        chest: { rot: [-0.02, 0.05, 0.02] },
        head: { rot: [0.02, -0.04, -0.035] },
        rightShoulder: { rot: [-0.1, 0, 0.12] },
        leftShoulder: { rot: [-0.14, 0, -0.1] },
        tailPivot: { rot: [0.06, 0, -0.09] },
      },
    },
    {
      t: 0.5,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, 0.09, 0], rot: [-0.04, 0.06, 0.025] },
        chest: { rot: [0.03, -0.06, -0.02] },
        head: { rot: [-0.03, 0.05, 0.04] },
        rightShoulder: { rot: [-0.24, 0.06, 0.18] },
        leftShoulder: { rot: [-0.26, -0.06, -0.16] },
        tailPivot: { rot: [-0.08, 0, 0.11] },
      },
    },
    {
      t: 1.0,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, -0.05, 0], rot: [0.03, -0.05, -0.02] },
        chest: { rot: [-0.02, 0.05, 0.02] },
        head: { rot: [0.02, -0.04, -0.035] },
        rightShoulder: { rot: [-0.1, 0, 0.12] },
        leftShoulder: { rot: [-0.14, 0, -0.1] },
        tailPivot: { rot: [0.06, 0, -0.09] },
      },
    },
  ],
};

/**
 * Studio 4-phase run cycle:
 * 0.00 = Left Contact (down impact), 0.25 = Passing / Up,
 * 0.50 = Right Contact (down impact), 0.75 = Passing / Up, 1.00 = Loop
 */
const CLIP_RUN: AnimClip = {
  id: 'run',
  duration: 0.54,
  loop: true,
  mask: 'full',
  events: [
    { t: 0.06, id: 'step_l' },
    { t: 0.56, id: 'step_r' },
  ],
  keyframes: [
    {
      t: 0.0,
      bones: {
        hips: { pos: [0, -0.03, 0.02], rot: [0.16, 0.22, -0.06], scale: [1.04, 0.94, 1.02] },
        spine: { rot: [0.1, -0.18, 0.04] },
        chest: { rot: [0.06, -0.16, 0.03] },
        head: { rot: [-0.14, 0.08, -0.04] },
        leftLeg: { pos: [0, 0.02, 0.04], rot: [-0.82, 0, 0] },
        leftFoot: { rot: [0.22, 0, 0] },
        rightLeg: { pos: [0, 0.0, -0.02], rot: [0.76, 0, 0] },
        rightFoot: { rot: [0.45, 0, 0] },
        rightShoulder: { rot: [-0.62, 0.12, 0.12] },
        leftShoulder: { rot: [0.58, -0.08, -0.12] },
        capePivot: { rot: [0.56, 0, 0.08] },
      },
    },
    {
      t: 0.25,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, 0.135, 0.04], rot: [0.19, 0.0, 0.0], scale: [0.96, 1.06, 0.98] },
        spine: { rot: [0.12, 0.0, 0.0] },
        chest: { rot: [0.07, 0.0, 0.0] },
        head: { rot: [-0.18, 0.0, 0.0] },
        leftLeg: { pos: [0, 0.0, 0], rot: [0.12, 0, 0] },
        leftFoot: { rot: [0.1, 0, 0] },
        rightLeg: { pos: [0, 0.09, 0.05], rot: [-0.28, 0, 0] },
        rightFoot: { rot: [0.65, 0, 0] },
        rightShoulder: { rot: [0.05, 0, 0.16] },
        leftShoulder: { rot: [-0.05, 0, -0.16] },
        capePivot: { rot: [0.42, 0, 0.0] },
      },
    },
    {
      t: 0.5,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, -0.03, 0.02], rot: [0.16, -0.22, 0.06], scale: [1.04, 0.94, 1.02] },
        spine: { rot: [0.1, 0.18, -0.04] },
        chest: { rot: [0.06, 0.16, -0.03] },
        head: { rot: [-0.14, -0.08, 0.04] },
        leftLeg: { pos: [0, 0.0, -0.02], rot: [0.76, 0, 0] },
        leftFoot: { rot: [0.45, 0, 0] },
        rightLeg: { pos: [0, 0.02, 0.04], rot: [-0.82, 0, 0] },
        rightFoot: { rot: [0.22, 0, 0] },
        rightShoulder: { rot: [0.58, -0.08, 0.12] },
        leftShoulder: { rot: [-0.62, 0.12, -0.12] },
        capePivot: { rot: [0.56, 0, -0.08] },
      },
    },
    {
      t: 0.75,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, 0.135, 0.04], rot: [0.19, 0.0, 0.0], scale: [0.96, 1.06, 0.98] },
        spine: { rot: [0.12, 0.0, 0.0] },
        chest: { rot: [0.07, 0.0, 0.0] },
        head: { rot: [-0.18, 0.0, 0.0] },
        leftLeg: { pos: [0, 0.09, 0.05], rot: [-0.28, 0, 0] },
        leftFoot: { rot: [0.65, 0, 0] },
        rightLeg: { pos: [0, 0.0, 0], rot: [0.12, 0, 0] },
        rightFoot: { rot: [0.1, 0, 0] },
        rightShoulder: { rot: [-0.05, 0, 0.16] },
        leftShoulder: { rot: [0.05, 0, -0.16] },
        capePivot: { rot: [0.42, 0, 0.0] },
      },
    },
    {
      t: 1.0,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, -0.03, 0.02], rot: [0.16, 0.22, -0.06], scale: [1.04, 0.94, 1.02] },
        spine: { rot: [0.1, -0.18, 0.04] },
        chest: { rot: [0.06, -0.16, 0.03] },
        head: { rot: [-0.14, 0.08, -0.04] },
        leftLeg: { pos: [0, 0.02, 0.04], rot: [-0.82, 0, 0] },
        leftFoot: { rot: [0.22, 0, 0] },
        rightLeg: { pos: [0, 0.0, -0.02], rot: [0.76, 0, 0] },
        rightFoot: { rot: [0.45, 0, 0] },
        rightShoulder: { rot: [-0.62, 0.12, 0.12] },
        leftShoulder: { rot: [0.58, -0.08, -0.12] },
        capePivot: { rot: [0.56, 0, 0.08] },
      },
    },
  ],
};

const CLIP_HOVER_RUN: AnimClip = {
  id: 'hover_run',
  duration: 0.72,
  loop: true,
  mask: 'full',
  keyframes: [
    {
      t: 0.0,
      bones: {
        hips: { pos: [0, 0.1, 0.06], rot: [0.3, 0.06, -0.04] },
        chest: { rot: [0.08, -0.05, 0.03] },
        head: { rot: [-0.26, 0, 0.02] },
        rightShoulder: { rot: [0.42, 0, 0.28] },
        leftShoulder: { rot: [0.32, 0, -0.24] },
        tailPivot: { rot: [0.44, 0, -0.12] },
      },
    },
    {
      t: 0.5,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, 0.18, 0.08], rot: [0.34, -0.06, 0.04] },
        chest: { rot: [0.06, 0.05, -0.03] },
        head: { rot: [-0.3, 0, -0.02] },
        rightShoulder: { rot: [0.52, 0, 0.34] },
        leftShoulder: { rot: [0.44, 0, -0.3] },
        tailPivot: { rot: [0.56, 0, 0.12] },
      },
    },
    {
      t: 1.0,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, 0.1, 0.06], rot: [0.3, 0.06, -0.04] },
        chest: { rot: [0.08, -0.05, 0.03] },
        head: { rot: [-0.26, 0, 0.02] },
        rightShoulder: { rot: [0.42, 0, 0.28] },
        leftShoulder: { rot: [0.32, 0, -0.24] },
        tailPivot: { rot: [0.44, 0, -0.12] },
      },
    },
  ],
};

const CLIP_DASH: AnimClip = {
  id: 'dash',
  duration: 0.28,
  loop: false,
  mask: 'full',
  keyframes: [
    {
      t: 0.0,
      bones: {
        hips: { pos: [0, -0.12, -0.08], rot: [0.22, 0, 0], scale: [1.14, 0.84, 0.94] },
        spine: { rot: [0.18, 0, 0] },
        head: { rot: [-0.22, 0, 0] },
        leftLeg: { rot: [-0.65, 0, 0] },
        rightLeg: { rot: [0.55, 0, 0] },
        rightShoulder: { rot: [0.65, 0, 0.25] },
        leftShoulder: { rot: [0.65, 0, -0.25] },
        capePivot: { rot: [0.75, 0, 0] },
        tailPivot: { rot: [0.6, 0, 0] },
      },
    },
    {
      t: 0.26,
      ease: 'easeOut',
      bones: {
        hips: { pos: [0, 0.16, 0.14], rot: [0.46, 0, 0], scale: [0.86, 0.92, 1.24] },
        spine: { rot: [0.16, 0, 0] },
        head: { rot: [-0.42, 0, 0] },
        leftLeg: { rot: [0.85, 0, 0] },
        rightLeg: { rot: [-0.35, 0, 0] },
        rightShoulder: { rot: [1.1, 0, 0.4] },
        leftShoulder: { rot: [1.05, 0, -0.4] },
        capePivot: { rot: [1.25, 0, 0] },
        tailPivot: { rot: [0.95, 0, 0] },
      },
    },
    {
      t: 0.72,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, 0.12, 0.08], rot: [0.38, 0, 0], scale: [0.9, 0.96, 1.15] },
        spine: { rot: [0.12, 0, 0] },
        head: { rot: [-0.35, 0, 0] },
        leftLeg: { rot: [0.55, 0, 0] },
        rightLeg: { rot: [-0.2, 0, 0] },
        rightShoulder: { rot: [0.85, 0, 0.3] },
        leftShoulder: { rot: [0.8, 0, -0.3] },
        capePivot: { rot: [1.05, 0, 0] },
        tailPivot: { rot: [0.78, 0, 0] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        hips: { pos: [0, 0, 0], rot: [0.06, 0, 0], scale: [1, 1, 1] },
        spine: { rot: [0, 0, 0] },
        head: { rot: [0, 0, 0] },
        leftLeg: { rot: [0, 0, 0] },
        rightLeg: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        capePivot: { rot: [0.18, 0, 0] },
        tailPivot: { rot: [0.1, 0, 0] },
      },
    },
  ],
};

const CLIP_HIT: AnimClip = {
  id: 'hit',
  duration: 0.28,
  loop: false,
  mask: 'full',
  keyframes: [
    {
      t: 0.0,
      bones: {
        hips: { pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1] },
      },
    },
    {
      t: 0.22,
      ease: 'easeOut',
      bones: {
        hips: { pos: [0, -0.06, -0.18], rot: [-0.34, 0.14, -0.1], scale: [1.15, 0.84, 0.92] },
        spine: { rot: [-0.22, -0.1, 0.06] },
        head: { rot: [-0.28, 0.1, -0.12] },
        rightShoulder: { rot: [-0.65, 0, 0.55] },
        leftShoulder: { rot: [-0.6, 0, -0.55] },
        capePivot: { rot: [-0.25, 0, 0] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        hips: { pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1] },
        spine: { rot: [0, 0, 0] },
        head: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        capePivot: { rot: [0.1, 0, 0] },
      },
    },
  ],
};

const CLIP_DEAD: AnimClip = {
  id: 'dead',
  duration: 0.72,
  loop: false,
  mask: 'full',
  keyframes: [
    {
      t: 0.0,
      bones: {
        hips: { pos: [0, 0, 0], rot: [0, 0, 0] },
      },
    },
    {
      t: 0.28,
      ease: 'easeOut',
      bones: {
        hips: { pos: [0, -0.12, -0.16], rot: [-0.48, 0.18, 0.08] },
        chest: { rot: [-0.25, 0, 0] },
        head: { rot: [-0.35, 0, 0.14] },
        rightShoulder: { rot: [-0.8, 0, 0.6] },
        leftShoulder: { rot: [-0.7, 0, -0.55] },
      },
    },
    {
      t: 0.78,
      ease: 'easeIn',
      bones: {
        hips: { pos: [0, -0.46, -0.32], rot: [-1.42, 0.1, 0.12] },
        chest: { rot: [-0.12, 0, 0] },
        head: { rot: [0.18, 0.15, 0.2] },
        rightShoulder: { rot: [-0.25, 0, 0.95] },
        leftShoulder: { rot: [-0.2, 0, -0.95] },
        leftLeg: { rot: [0.22, 0, -0.14] },
        rightLeg: { rot: [0.16, 0, 0.18] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        hips: { pos: [0, -0.48, -0.34], rot: [-1.48, 0.1, 0.12] },
        chest: { rot: [-0.08, 0, 0] },
        head: { rot: [0.22, 0.18, 0.22] },
        rightShoulder: { rot: [-0.15, 0, 1.05] },
        leftShoulder: { rot: [-0.15, 0, -1.05] },
        leftLeg: { rot: [0.24, 0, -0.14] },
        rightLeg: { rot: [0.18, 0, 0.18] },
      },
    },
  ],
};

/* ---------- UPPER-BODY COMBAT ATTACK COMBO CLIPS (MASKED OVER LOCOMOTION!) ---------- */

const CLIP_ATTACK_MELEE_1: AnimClip = {
  id: 'attack_melee_1',
  duration: 0.34,
  loop: false,
  mask: 'upperBody',
  events: [{ t: 0.3, id: 'attack_hit' }],
  keyframes: [
    // Anticipation coil back
    {
      t: 0.0,
      bones: {
        spine: { rot: [-0.06, -0.25, 0] },
        chest: { rot: [-0.08, -0.35, -0.05] },
        rightShoulder: { rot: [-0.95, -0.45, 0.45] },
        leftShoulder: { rot: [-0.2, 0.25, -0.2] },
        offhandSocket: { pos: [0, 0, 0.08] },
      },
    },
    {
      t: 0.22,
      ease: 'easeIn',
      bones: {
        spine: { rot: [-0.1, -0.48, -0.05] },
        chest: { rot: [-0.12, -0.52, -0.08] },
        head: { rot: [0.06, 0.38, 0] },
        rightShoulder: { rot: [-1.22, -0.55, 0.52] },
        weaponSocket: { rot: [-0.25, 0, 0] },
        leftShoulder: { rot: [-0.35, 0.35, -0.25] },
        offhandSocket: { pos: [0, 0.06, 0.18], rot: [0, 0.35, 0] },
        capePivot: { rot: [0.3, 0, -0.18] },
      },
    },
    // Explosive forehand cleave whip
    {
      t: 0.48,
      ease: 'easeOut',
      bones: {
        spine: { rot: [0.22, 0.52, 0.08] },
        chest: { rot: [0.18, 0.58, 0.08] },
        head: { rot: [-0.14, -0.42, 0.05] },
        rightShoulder: { rot: [0.35, 0.95, 0.25] },
        weaponSocket: { rot: [0.55, 0.25, -0.25] },
        leftShoulder: { rot: [0.35, -0.3, -0.42] },
        offhandSocket: { pos: [-0.06, -0.04, -0.08], rot: [0, -0.3, 0] },
        capePivot: { rot: [0.65, 0, 0.28] },
      },
    },
    // Overshoot settle
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        spine: { rot: [0, 0, 0] },
        chest: { rot: [0, 0, 0] },
        head: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        weaponSocket: { rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        offhandSocket: { pos: [0, 0, 0], rot: [0, 0, 0] },
        capePivot: { rot: [0.1, 0, 0] },
      },
    },
  ],
};

const CLIP_ATTACK_MELEE_2: AnimClip = {
  id: 'attack_melee_2',
  duration: 0.34,
  loop: false,
  mask: 'upperBody',
  events: [{ t: 0.3, id: 'attack_hit' }],
  keyframes: [
    {
      t: 0.0,
      bones: {
        spine: { rot: [0.1, 0.35, 0] },
        chest: { rot: [0.08, 0.4, 0] },
        rightShoulder: { rot: [-0.3, 0.8, 0.2] },
      },
    },
    {
      t: 0.22,
      ease: 'easeIn',
      bones: {
        spine: { rot: [0.06, 0.56, 0.06] },
        chest: { rot: [0.08, 0.62, 0.06] },
        head: { rot: [0, -0.45, 0] },
        rightShoulder: { rot: [-0.45, 1.15, 0.1] },
        weaponSocket: { rot: [0.25, 0.35, 0.3] },
        leftShoulder: { rot: [-0.3, -0.25, -0.3] },
        offhandSocket: { pos: [0, 0.04, 0.14] },
      },
    },
    // Snappy backhand riposte slash
    {
      t: 0.5,
      ease: 'easeOut',
      bones: {
        spine: { rot: [0.18, -0.58, -0.08] },
        chest: { rot: [0.14, -0.62, -0.08] },
        head: { rot: [-0.1, 0.45, -0.05] },
        rightShoulder: { rot: [-1.1, -0.85, 0.85] },
        weaponSocket: { rot: [0.35, -0.4, -0.3] },
        leftShoulder: { rot: [-0.45, 0.45, -0.15] },
        offhandSocket: { pos: [0.08, 0.08, 0.22], rot: [0, 0.42, 0] },
        capePivot: { rot: [0.62, 0, -0.28] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        spine: { rot: [0, 0, 0] },
        chest: { rot: [0, 0, 0] },
        head: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        weaponSocket: { rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        offhandSocket: { pos: [0, 0, 0], rot: [0, 0, 0] },
        capePivot: { rot: [0.1, 0, 0] },
      },
    },
  ],
};

const CLIP_ATTACK_CAST_1: AnimClip = {
  id: 'attack_cast_1',
  duration: 0.32,
  loop: false,
  mask: 'upperBody',
  events: [{ t: 0.34, id: 'attack_hit' }],
  keyframes: [
    {
      t: 0.0,
      bones: {
        spine: { rot: [-0.08, -0.22, 0] },
        rightShoulder: { rot: [-0.55, -0.15, 0.25] },
        weaponSocket: { pos: [0, 0.14, -0.08], rot: [-0.22, 0, 0] },
        leftShoulder: { rot: [-0.25, 0.1, -0.1] },
      },
    },
    {
      t: 0.32,
      ease: 'easeOut',
      bones: {
        spine: { rot: [0.18, 0.32, 0.04] },
        chest: { rot: [0.12, 0.26, 0.04] },
        head: { rot: [-0.1, -0.18, 0] },
        rightShoulder: { rot: [-1.15, 0.35, 0.1] },
        weaponSocket: { pos: [0, 0.24, 0.34], rot: [0.46, 0, 0] },
        leftShoulder: { rot: [-0.65, -0.2, -0.22] },
        offhandSocket: { pos: [0, 0.16, 0.2] },
        backHaloPivot: { scale: [1.14, 1.14, 1.14] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        spine: { rot: [0, 0, 0] },
        chest: { rot: [0, 0, 0] },
        head: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        weaponSocket: { pos: [0, 0, 0], rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        offhandSocket: { pos: [0, 0, 0] },
        backHaloPivot: { scale: [1, 1, 1] },
      },
    },
  ],
};

const CLIP_ATTACK_CAST_2: AnimClip = {
  id: 'attack_cast_2',
  duration: 0.32,
  loop: false,
  mask: 'upperBody',
  events: [{ t: 0.34, id: 'attack_hit' }],
  keyframes: [
    {
      t: 0.0,
      bones: {
        spine: { rot: [-0.06, 0.24, 0] },
        leftShoulder: { rot: [-0.45, 0.2, -0.25] },
        offhandSocket: { pos: [0, 0.1, -0.06] },
      },
    },
    {
      t: 0.34,
      ease: 'easeOut',
      bones: {
        spine: { rot: [0.16, -0.34, -0.04] },
        chest: { rot: [0.12, -0.28, -0.04] },
        head: { rot: [-0.08, 0.2, 0] },
        leftShoulder: { rot: [-1.2, -0.28, -0.12] },
        offhandSocket: { pos: [0, 0.26, 0.36] },
        rightShoulder: { rot: [-0.45, 0.1, 0.22] },
        weaponSocket: { pos: [0, 0.12, 0.14], rot: [0.22, 0, 0] },
        backHaloPivot: { scale: [1.14, 1.14, 1.14] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        spine: { rot: [0, 0, 0] },
        chest: { rot: [0, 0, 0] },
        head: { rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        offhandSocket: { pos: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        weaponSocket: { pos: [0, 0, 0], rot: [0, 0, 0] },
        backHaloPivot: { scale: [1, 1, 1] },
      },
    },
  ],
};

const CLIP_ATTACK_TWIN_1: AnimClip = {
  id: 'attack_twin_1',
  duration: 0.26,
  loop: false,
  mask: 'upperBody',
  events: [{ t: 0.32, id: 'attack_hit' }],
  keyframes: [
    {
      t: 0.0,
      bones: {
        spine: { rot: [0.12, -0.45, -0.06] },
        rightShoulder: { rot: [-1.1, -0.6, 0.65] },
        leftShoulder: { rot: [0.3, 0, -0.3] },
      },
    },
    {
      t: 0.36,
      ease: 'easeOut',
      bones: {
        spine: { rot: [0.24, 0.62, 0.08] },
        chest: { rot: [0.14, 0.45, 0.05] },
        head: { rot: [-0.14, -0.4, 0] },
        rightShoulder: { rot: [-0.25, 1.05, -0.25] },
        leftShoulder: { rot: [0.55, -0.2, -0.45] },
        capePivot: { rot: [0.72, 0, 0.25] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        spine: { rot: [0, 0, 0] },
        chest: { rot: [0, 0, 0] },
        head: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        capePivot: { rot: [0.14, 0, 0] },
      },
    },
  ],
};

const CLIP_ATTACK_TWIN_2: AnimClip = {
  id: 'attack_twin_2',
  duration: 0.26,
  loop: false,
  mask: 'upperBody',
  events: [{ t: 0.32, id: 'attack_hit' }],
  keyframes: [
    {
      t: 0.0,
      bones: {
        spine: { rot: [0.12, 0.45, 0.06] },
        leftShoulder: { rot: [-1.1, 0.6, -0.65] },
        rightShoulder: { rot: [0.3, 0, 0.3] },
      },
    },
    {
      t: 0.36,
      ease: 'easeOut',
      bones: {
        spine: { rot: [0.24, -0.62, -0.08] },
        chest: { rot: [0.14, -0.45, -0.05] },
        head: { rot: [-0.14, 0.4, 0] },
        leftShoulder: { rot: [-0.25, -1.05, 0.25] },
        rightShoulder: { rot: [0.55, 0.2, 0.45] },
        capePivot: { rot: [0.72, 0, -0.25] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        spine: { rot: [0, 0, 0] },
        chest: { rot: [0, 0, 0] },
        head: { rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        capePivot: { rot: [0.14, 0, 0] },
      },
    },
  ],
};

const CLIP_ATTACK_DJINN_1: AnimClip = {
  id: 'attack_djinn_1',
  duration: 0.28,
  loop: false,
  mask: 'upperBody',
  events: [{ t: 0.32, id: 'attack_hit' }],
  keyframes: [
    {
      t: 0.0,
      bones: {
        chest: { rot: [-0.08, -0.35, 0] },
        rightShoulder: { rot: [-0.6, -0.25, 0.4] },
      },
    },
    {
      t: 0.34,
      ease: 'easeOut',
      bones: {
        chest: { rot: [0.16, 0.48, 0.06] },
        head: { rot: [-0.08, -0.25, 0] },
        rightShoulder: { rot: [-1.45, 0.35, 0.1] },
        leftShoulder: { rot: [0.25, -0.1, -0.35] },
        offhandSocket: { pos: [0, 0.12, 0.24] },
        backHaloPivot: { scale: [1.16, 1.16, 1.16] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        chest: { rot: [0, 0, 0] },
        head: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        offhandSocket: { pos: [0, 0, 0] },
        backHaloPivot: { scale: [1, 1, 1] },
      },
    },
  ],
};

const CLIP_ATTACK_DJINN_2: AnimClip = {
  id: 'attack_djinn_2',
  duration: 0.28,
  loop: false,
  mask: 'upperBody',
  events: [{ t: 0.32, id: 'attack_hit' }],
  keyframes: [
    {
      t: 0.0,
      bones: {
        chest: { rot: [-0.08, 0.35, 0] },
        leftShoulder: { rot: [-0.6, 0.25, -0.4] },
      },
    },
    {
      t: 0.34,
      ease: 'easeOut',
      bones: {
        chest: { rot: [0.16, -0.48, -0.06] },
        head: { rot: [-0.08, 0.25, 0] },
        leftShoulder: { rot: [-1.45, -0.35, -0.1] },
        rightShoulder: { rot: [0.25, 0.1, 0.35] },
        offhandSocket: { pos: [0, 0.18, 0.32] },
        backHaloPivot: { scale: [1.16, 1.16, 1.16] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        chest: { rot: [0, 0, 0] },
        head: { rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        offhandSocket: { pos: [0, 0, 0] },
        backHaloPivot: { scale: [1, 1, 1] },
      },
    },
  ],
};

/* ---------- SIGNATURE CAST CLIPS (DRAMATIC MULTI-BEAT CHOREOGRAPHY) ---------- */

const CLIP_CAST_SLAM: AnimClip = {
  id: 'cast_slam',
  duration: 0.93,
  loop: false,
  mask: 'full',
  events: [
    { t: 0.065, id: 'cast_slash' },
    { t: 0.11, id: 'cast_impact' },
  ],
  keyframes: [
    // Crouch anticipation
    {
      t: 0.0,
      bones: {
        hips: { pos: [0, -0.04, 0], rot: [0.06, 0, 0], scale: [1.04, 0.96, 1] },
      },
    },
    // Brief lift of the shield reads as anticipation before the snap.
    {
      t: 0.06,
      ease: 'easeOut',
      bones: {
        hips: { pos: [0, 0.11, -0.04], rot: [-0.15, -0.26, 0], scale: [0.97, 1.05, 0.97] },
        spine: { rot: [-0.18, -0.25, 0] },
        head: { rot: [0.12, 0.25, 0] },
        leftLeg: { rot: [-0.45, 0, 0] },
        rightLeg: { rot: [0.35, 0, 0] },
        rightShoulder: { rot: [-1.38, -0.2, 0.28] },
        weaponSocket: { rot: [-0.28, 0, 0] },
        leftShoulder: { rot: [-0.82, 0.25, -0.2] },
        offhandSocket: { pos: [0, 0.22, 0.14], rot: [-0.25, 0.2, 0] },
        capePivot: { rot: [0.65, 0, 0] },
      },
    },
    // Land in a braced position with the shield pushed forward.
    {
      t: 0.12,
      ease: 'easeIn',
      bones: {
        hips: { pos: [0, -0.14, 0.26], rot: [0.34, 0.32, 0], scale: [1.18, 0.82, 1.12] },
        spine: { rot: [0.22, 0.28, 0] },
        head: { rot: [-0.28, -0.2, 0] },
        leftLeg: { rot: [-0.42, 0, 0] },
        rightLeg: { rot: [0.58, 0, 0] },
        rightShoulder: { rot: [0.32, 0.48, 0.25] },
        weaponSocket: { rot: [0.45, 0, 0] },
        leftShoulder: { rot: [0.28, -0.17, -0.23] },
        offhandSocket: { pos: [0, -0.16, 0.45], rot: [0.32, -0.15, 0] },
        capePivot: { rot: [1.05, 0, 0] },
      },
    },
    // Impact hold
    {
      t: 0.49,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, -0.09, 0.2], rot: [0.26, 0.24, 0], scale: [1.06, 0.94, 1.04] },
        spine: { rot: [0.16, 0.2, 0] },
        head: { rot: [-0.2, -0.15, 0] },
        leftLeg: { rot: [-0.28, 0, 0] },
        rightLeg: { rot: [0.38, 0, 0] },
        rightShoulder: { rot: [0.18, 0.35, 0.2] },
        offhandSocket: { pos: [0, -0.06, 0.22] },
        capePivot: { rot: [0.55, 0, 0] },
      },
    },
    // Clean recovery
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        hips: { pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1] },
        spine: { rot: [0, 0, 0] },
        head: { rot: [0, 0, 0] },
        leftLeg: { rot: [0, 0, 0] },
        rightLeg: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        weaponSocket: { rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        offhandSocket: { pos: [0, 0, 0], rot: [0, 0, 0] },
        capePivot: { rot: [0.1, 0, 0] },
      },
    },
  ],
};

const CLIP_CAST_SKY_BURST: AnimClip = {
  id: 'cast_sky_burst',
  duration: 1.1,
  loop: false,
  mask: 'upperBody',
  events: [{ t: 0.34, id: 'cast_impact' }],
  keyframes: [
    {
      t: 0.0,
      bones: {
        spine: { rot: [0.12, -0.18, 0], scale: [1.04, 0.94, 1.04] },
        rightShoulder: { rot: [-0.2, 0, 0.15] },
        leftShoulder: { rot: [-0.2, 0, -0.15] },
      },
    },
    // Skyward gather
    {
      t: 0.24,
      ease: 'easeOut',
      bones: {
        spine: { rot: [-0.2, -0.25, 0], scale: [0.95, 1.08, 0.95] },
        chest: { rot: [-0.14, -0.16, 0] },
        head: { rot: [-0.26, 0, 0] },
        rightShoulder: { rot: [-1.75, 0, 0.35] },
        weaponSocket: { pos: [0, 0.42, 0.12], rot: [-0.28, 0, 0] },
        leftShoulder: { rot: [-1.45, 0, -0.35] },
        offhandSocket: { pos: [0, 0.34, 0.18] },
        capePivot: { rot: [0.45, 0, 0] },
      },
    },
    // Explosive forward blast snap!
    {
      t: 0.42,
      ease: 'easeIn',
      bones: {
        spine: { rot: [0.24, 0.32, 0], scale: [1.08, 0.94, 1.08] },
        chest: { rot: [0.16, 0.25, 0] },
        head: { rot: [-0.16, -0.18, 0] },
        rightShoulder: { rot: [-0.85, 0.35, 0.18] },
        weaponSocket: { pos: [0, 0.2, 0.44], rot: [0.56, 0, 0] },
        leftShoulder: { rot: [-0.95, -0.25, -0.2] },
        offhandSocket: { pos: [0, 0.22, 0.38] },
        capePivot: { rot: [0.85, 0, 0] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        spine: { rot: [0, 0, 0], scale: [1, 1, 1] },
        chest: { rot: [0, 0, 0] },
        head: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        weaponSocket: { pos: [0, 0, 0], rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        offhandSocket: { pos: [0, 0, 0] },
        capePivot: { rot: [0.1, 0, 0] },
      },
    },
  ],
};

const CLIP_CAST_WHIRLWIND: AnimClip = {
  id: 'cast_whirlwind',
  duration: 1.0,
  loop: false,
  mask: 'full',
  events: [
    { t: 0.18, id: 'cast_dash' },
    { t: 0.3, id: 'cast_slash_1' },
    { t: 0.42, id: 'cast_slash_2' },
  ],
  keyframes: [
    // Low assassin crouch anticipation
    {
      t: 0.0,
      bones: {
        hips: { pos: [0, -0.1, -0.06], rot: [0.22, -0.35, 0], scale: [1.1, 0.88, 1.02] },
        rightShoulder: { rot: [-0.65, -0.4, 0.55] },
        leftShoulder: { rot: [-0.55, 0.4, -0.55] },
      },
    },
    // Explosive spinning phantom dash lunge (full 360 Y spin!)
    {
      t: 0.26,
      ease: 'easeOut',
      bones: {
        hips: { pos: [0, 0.16, 0.42], rot: [0.34, Math.PI, 0.12], scale: [0.9, 1.04, 1.15] },
        spine: { rot: [0.14, 0.3, 0] },
        rightShoulder: { rot: [-0.35, 0.9, 1.15] },
        leftShoulder: { rot: [-0.35, -0.9, -1.15] },
        leftLeg: { rot: [-0.55, 0, 0] },
        rightLeg: { rot: [0.65, 0, 0] },
        capePivot: { rot: [1.15, 0, 0.3] },
      },
    },
    {
      t: 0.48,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, 0.08, 0.58], rot: [0.26, Math.PI * 2, -0.08], scale: [0.96, 1.02, 1.08] },
        spine: { rot: [0.18, -0.35, 0] },
        rightShoulder: { rot: [-0.4, 1.1, -0.25] },
        leftShoulder: { rot: [-0.4, -1.1, 0.25] },
        leftLeg: { rot: [0.35, 0, 0] },
        rightLeg: { rot: [-0.45, 0, 0] },
        capePivot: { rot: [0.95, 0, -0.25] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        hips: { pos: [0, 0, 0], rot: [0, Math.PI * 2, 0], scale: [1, 1, 1] },
        spine: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        leftLeg: { rot: [0, 0, 0] },
        rightLeg: { rot: [0, 0, 0] },
        capePivot: { rot: [0.12, 0, 0] },
      },
    },
  ],
};

const CLIP_CAST_CHANNEL: AnimClip = {
  id: 'cast_channel',
  duration: 1.25,
  loop: false,
  mask: 'full',
  events: [
    { t: 0.28, id: 'cast_impact' },
    { t: 0.34, id: 'cast_vortex' },
  ],
  keyframes: [
    {
      t: 0.0,
      bones: {
        hips: { pos: [0, -0.04, 0], rot: [0.1, 0, 0] },
        rightShoulder: { rot: [-0.3, 0, 0.2] },
        leftShoulder: { rot: [-0.3, 0, -0.2] },
      },
    },
    // Ascend & open arms channeling storm!
    {
      t: 0.28,
      ease: 'easeOut',
      bones: {
        hips: { pos: [0, 0.34, 0], rot: [-0.22, 0, 0], scale: [0.94, 1.1, 0.94] },
        chest: { rot: [-0.14, 0, 0] },
        head: { rot: [-0.24, 0, 0] },
        rightShoulder: { rot: [-1.85, 0.2, 0.85] },
        leftShoulder: { rot: [-1.85, -0.2, -0.85] },
        offhandSocket: { pos: [0, 0.24, 0.32] },
        backHaloPivot: { scale: [1.34, 1.34, 1.34] },
        tailPivot: { rot: [-0.28, 0, 0] },
      },
    },
    // Thunder discharge snap!
    {
      t: 0.48,
      ease: 'easeIn',
      bones: {
        hips: { pos: [0, 0.24, 0.14], rot: [0.16, 0, 0], scale: [1.08, 0.94, 1.08] },
        chest: { rot: [0.14, 0, 0] },
        head: { rot: [-0.1, 0, 0] },
        rightShoulder: { rot: [-1.2, 0.45, 0.18] },
        leftShoulder: { rot: [-1.2, -0.45, -0.18] },
        offhandSocket: { pos: [0, 0.18, 0.44] },
        backHaloPivot: { scale: [1.28, 1.28, 1.28] },
        tailPivot: { rot: [0.32, 0, 0] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        hips: { pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1] },
        chest: { rot: [0, 0, 0] },
        head: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        offhandSocket: { pos: [0, 0, 0] },
        backHaloPivot: { scale: [1, 1, 1] },
        tailPivot: { rot: [0, 0, 0] },
      },
    },
  ],
};

const CLIP_CAST_BLOOM: AnimClip = {
  id: 'cast_bloom',
  duration: 1.15,
  loop: false,
  mask: 'upperBody',
  events: [{ t: 0.34, id: 'cast_impact' }],
  keyframes: [
    {
      t: 0.0,
      bones: {
        spine: { rot: [0.06, 0, 0] },
      },
    },
    // Lift shepherd's crook & lotus high
    {
      t: 0.24,
      ease: 'easeOut',
      bones: {
        spine: { rot: [-0.16, -0.18, 0], scale: [0.96, 1.06, 0.96] },
        head: { rot: [-0.2, 0, 0.04] },
        rightShoulder: { rot: [-1.65, 0.1, 0.2] },
        weaponSocket: { pos: [0, 0.46, 0.12], rot: [-0.18, 0, 0] },
        leftShoulder: { rot: [-1.2, -0.1, -0.25] },
        offhandSocket: { pos: [0, 0.32, 0.24] },
      },
    },
    // Resonant crook plant onto desert floor!
    {
      t: 0.38,
      ease: 'easeIn',
      bones: {
        spine: { rot: [0.22, 0.2, 0], scale: [1.08, 0.92, 1.08] },
        head: { rot: [-0.14, 0, 0] },
        rightShoulder: { rot: [-0.55, 0.2, 0.1] },
        weaponSocket: { pos: [0, -0.06, 0.3], rot: [0.32, 0, 0] },
        leftShoulder: { rot: [-0.75, -0.2, -0.35] },
        offhandSocket: { pos: [0, 0.24, 0.34] },
        capePivot: { rot: [0.68, 0, 0] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        spine: { rot: [0, 0, 0], scale: [1, 1, 1] },
        head: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        weaponSocket: { pos: [0, 0, 0], rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        offhandSocket: { pos: [0, 0, 0] },
        capePivot: { rot: [0.1, 0, 0] },
      },
    },
  ],
};

const CLIP_CAST_PRISM: AnimClip = {
  id: 'cast_prism',
  duration: 1.15,
  loop: false,
  mask: 'upperBody',
  events: [
    { t: 0.28, id: 'cast_slash' },
    { t: 0.38, id: 'cast_impact' },
  ],
  keyframes: [
    {
      t: 0.0,
      bones: {
        spine: { rot: [0, 0, 0] },
      },
    },
    // Geometric gather & halo expand
    {
      t: 0.24,
      ease: 'easeOut',
      bones: {
        spine: { rot: [-0.14, -0.22, 0], scale: [0.95, 1.07, 0.95] },
        head: { rot: [-0.16, 0.14, 0] },
        rightShoulder: { rot: [-1.25, 0.55, 0.1] },
        weaponSocket: { pos: [-0.1, 0.26, 0.16], rot: [-0.25, 0, 0] },
        leftShoulder: { rot: [-1.25, -0.55, -0.1] },
        backHaloPivot: { scale: [1.34, 1.34, 1.34] },
      },
    },
    // Crisp prism unfold nova!
    {
      t: 0.42,
      ease: 'easeOut',
      bones: {
        spine: { rot: [0.16, 0.26, 0], scale: [1.06, 0.95, 1.06] },
        head: { rot: [-0.1, -0.12, 0] },
        rightShoulder: { rot: [-1.1, -0.45, 0.85] },
        weaponSocket: { pos: [0.18, 0.22, 0.42], rot: [0.42, 0, 0] },
        leftShoulder: { rot: [-1.1, 0.45, -0.85] },
        backHaloPivot: { scale: [1.4, 1.4, 1.4] },
        capePivot: { rot: [0.72, 0, 0] },
      },
    },
    {
      t: 1.0,
      ease: 'backOut',
      bones: {
        spine: { rot: [0, 0, 0], scale: [1, 1, 1] },
        head: { rot: [0, 0, 0] },
        rightShoulder: { rot: [0, 0, 0] },
        weaponSocket: { pos: [0, 0, 0], rot: [0, 0, 0] },
        leftShoulder: { rot: [0, 0, 0] },
        backHaloPivot: { scale: [1, 1, 1] },
        capePivot: { rot: [0.1, 0, 0] },
      },
    },
  ],
};

export const ANIM_CLIPS = {
  idle: CLIP_IDLE,
  hover_idle: CLIP_HOVER_IDLE,
  run: CLIP_RUN,
  hover_run: CLIP_HOVER_RUN,
  dash: CLIP_DASH,
  hit: CLIP_HIT,
  dead: CLIP_DEAD,
  attack_melee_1: CLIP_ATTACK_MELEE_1,
  attack_melee_2: CLIP_ATTACK_MELEE_2,
  attack_cast_1: CLIP_ATTACK_CAST_1,
  attack_cast_2: CLIP_ATTACK_CAST_2,
  attack_twin_1: CLIP_ATTACK_TWIN_1,
  attack_twin_2: CLIP_ATTACK_TWIN_2,
  attack_djinn_1: CLIP_ATTACK_DJINN_1,
  attack_djinn_2: CLIP_ATTACK_DJINN_2,
  cast_slam: CLIP_CAST_SLAM,
  cast_sky_burst: CLIP_CAST_SKY_BURST,
  cast_whirlwind: CLIP_CAST_WHIRLWIND,
  cast_channel: CLIP_CAST_CHANNEL,
  cast_bloom: CLIP_CAST_BLOOM,
  cast_prism: CLIP_CAST_PRISM,
} as const;

export function getAttackClip(style: AttackStyle, comboIndex: 0 | 1): AnimClip {
  if (style === 'melee') return comboIndex === 0 ? ANIM_CLIPS.attack_melee_1 : ANIM_CLIPS.attack_melee_2;
  if (style === 'twin') return comboIndex === 0 ? ANIM_CLIPS.attack_twin_1 : ANIM_CLIPS.attack_twin_2;
  if (style === 'djinn') return comboIndex === 0 ? ANIM_CLIPS.attack_djinn_1 : ANIM_CLIPS.attack_djinn_2;
  return comboIndex === 0 ? ANIM_CLIPS.attack_cast_1 : ANIM_CLIPS.attack_cast_2;
}

export function getCastClip(style: CastStyle): AnimClip {
  switch (style) {
    case 'slam':
      return ANIM_CLIPS.cast_slam;
    case 'sky_burst':
      return ANIM_CLIPS.cast_sky_burst;
    case 'whirlwind':
      return ANIM_CLIPS.cast_whirlwind;
    case 'channel':
      return ANIM_CLIPS.cast_channel;
    case 'bloom':
      return ANIM_CLIPS.cast_bloom;
    case 'prism':
      return ANIM_CLIPS.cast_prism;
  }
}
