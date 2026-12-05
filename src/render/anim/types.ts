export type BoneId =
  | 'root'
  | 'hips'
  | 'spine'
  | 'chest'
  | 'head'
  | 'leftShoulder'
  | 'leftHand'
  | 'rightShoulder'
  | 'rightHand'
  | 'weaponSocket'
  | 'offhandSocket'
  | 'leftLeg'
  | 'leftFoot'
  | 'rightLeg'
  | 'rightFoot'
  | 'capePivot'
  | 'tailPivot'
  | 'backHaloPivot';

export type Vec3Tuple = [number, number, number];

export interface BonePose {
  /** Additive local position offset from the bone's rest position */
  pos?: Vec3Tuple;
  /** Additive local Euler XYZ rotation (radians) from the bone's rest rotation */
  rot?: Vec3Tuple;
  /** Multiplicative local scale factor (defaults to [1, 1, 1]) */
  scale?: Vec3Tuple;
}

export type PoseMap = Partial<Record<BoneId, BonePose>>;

export type EasingType = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'backOut' | 'smooth';

export interface Keyframe {
  /** Normalized time in [0, 1] */
  t: number;
  /** Interpolation curve from the previous keyframe into this one */
  ease?: EasingType;
  /** Bone transforms at this keyframe */
  bones: PoseMap;
}

export interface ClipEventMarker {
  /** Normalized time in [0, 1] when this event fires */
  t: number;
  /** Logical event id (e.g. 'slash', 'impact', 'step_l', 'step_r', 'burst') */
  id: string;
}

export type BoneMask = 'full' | 'upperBody';

export interface AnimClip {
  id: string;
  duration: number;
  loop: boolean;
  mask: BoneMask;
  /** Use the action's full pose during a gameplay-driven lunge. */
  fullBodyDuringDash?: boolean;
  keyframes: Keyframe[];
  events?: ClipEventMarker[];
}

export type LocomotionClipId = 'idle' | 'hover_idle' | 'run' | 'hover_run' | 'dash' | 'hit' | 'dead';

export type AttackStyle = 'melee' | 'cast' | 'twin' | 'djinn';

export type CastStyle = 'slam' | 'sky_burst' | 'whirlwind' | 'channel' | 'bloom' | 'prism';

export interface HeroAnimProfile {
  /** Whether the hero hovers instead of walking on feet (e.g. Zephyr Djinn) */
  hovers?: boolean;
  /** Stride cycle speed multiplier for run animation */
  runRate?: number;
  dashStyle?: 'shield';
  /** Primary attack animation style */
  attackStyle: AttackStyle;
  /** Signature cast animation style */
  castStyle: CastStyle;
  /** Signature cast total duration override in seconds */
  castDuration: number;
}

export interface SpringBoneState {
  value: number;
  velocity: number;
}

export interface SpringConfig {
  stiffness: number;
  damping: number;
  min?: number;
  max?: number;
}

export const UPPER_BODY_BONES: ReadonlySet<BoneId> = new Set<BoneId>([
  'spine',
  'chest',
  'head',
  'leftShoulder',
  'leftHand',
  'rightShoulder',
  'rightHand',
  'weaponSocket',
  'offhandSocket',
  'capePivot',
  'backHaloPivot',
]);

export const ALL_BONE_IDS: readonly BoneId[] = [
  'root',
  'hips',
  'spine',
  'chest',
  'head',
  'leftShoulder',
  'leftHand',
  'rightShoulder',
  'rightHand',
  'weaponSocket',
  'offhandSocket',
  'leftLeg',
  'leftFoot',
  'rightLeg',
  'rightFoot',
  'capePivot',
  'tailPivot',
  'backHaloPivot',
];
