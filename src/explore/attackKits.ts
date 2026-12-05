import type { AnimClip, Keyframe, Vec3Tuple } from '../render/anim/types';

import type { HeroId } from '../data/types';
import { getAttackClip, getCastClip } from '../render/anim/clips';
export type ValleyHero = HeroId;
export const classNames: Record<HeroId, string> = {
  ember_mage: 'Ember Mage',
  dune_shade: 'Dune Shade',
  sand_warden: 'Sand Warden',
  zephyr_djinn: 'Zephyr Djinn',
  oasis_druid: 'Oasis Druid',
  mosaic_artificer: 'Mosaic Artificer',
};
export type AttackSlot = 0 | 1 | 2;

// Body coordinates are in the hero's local space. The feet counter the pelvis
// shift while stationary. The animator preserves locomotion on the move.
interface Stance {
  shift: Vec3Tuple;
  twist: number;
  lean: number;
  right: Vec3Tuple;
  left: Vec3Tuple;
  wrist?: Vec3Tuple;
}
function pose(
  t: number,
  s: Stance,
  ease: Keyframe['ease'] = 'smooth',
): Keyframe {
  const [x, y, z] = s.shift;
  return {
    t,
    ease,
    bones: {
      hips: { pos: s.shift, rot: [s.lean * 0.26, s.twist * 0.24, -x * 0.58] },
      spine: { rot: [s.lean * 0.48, s.twist * 0.32, -x * 0.48] },
      chest: { rot: [s.lean * 0.26, s.twist * 0.44, x * 0.36] },
      head: { rot: [-s.lean * 0.68, -s.twist * 0.78, x * 0.57] },
      rightLeg: {
        pos: [-x, -y, -z],
        rot: [-s.lean * 0.28, -s.twist * 0.22, x * 0.6],
      },
      leftLeg: {
        pos: [-x, -y, -z],
        rot: [-s.lean * 0.28, -s.twist * 0.22, x * 0.6],
      },
      rightShoulder: { rot: s.right },
      leftShoulder: { rot: s.left },
      weaponSocket: { rot: s.wrist ?? [0, 0, 0] },
      capePivot: {
        rot: [Math.max(0, z * 1.3 + s.lean * 0.32), 0, -s.twist * 0.18],
      },
    },
  };
}
const gather: Stance = {
  shift: [0.11, -0.12, -0.14],
  twist: -0.62,
  lean: -0.18,
  right: [-0.28, -0.35, 0.8],
  left: [-1.22, 0.4, -0.32],
};
const point: Stance = {
  shift: [-0.08, -0.035, 0.2],
  twist: 0.46,
  lean: 0.31,
  right: [-1.04, 0.16, 0.18],
  left: [-0.18, -0.58, -0.8],
};
const recoil: Stance = {
  shift: [0.045, -0.09, -0.055],
  twist: 0.21,
  lean: -0.12,
  right: [-0.68, 0.18, 0.51],
  left: [-0.48, -0.28, -0.46],
};
const sweepStart: Stance = {
  shift: [0.16, -0.14, -0.08],
  twist: -1.05,
  lean: 0.05,
  right: [-0.6, -0.65, 1.05],
  left: [-1, 0.5, -0.24],
};
const sweepEnd: Stance = {
  shift: [-0.15, -0.06, 0.12],
  twist: 1.15,
  lean: 0.23,
  right: [-1.12, 0.76, 0.25],
  left: [-0.35, -0.6, -0.96],
};
const crown: Stance = {
  shift: [0.01, 0.045, -0.035],
  twist: -0.28,
  lean: -0.22,
  right: [-2.31, -0.18, 0.5],
  left: [-1.84, 0.27, -0.58],
  wrist: [0.7, 0, 0.15],
};
const drop: Stance = {
  shift: [-0.12, -0.2, 0.16],
  twist: 0.69,
  lean: 0.58,
  right: [-1.05, 0.48, 0.32],
  left: [-0.3, -0.28, -0.81],
};
const coil: Stance = {
  shift: [-0.15, -0.17, -0.09],
  twist: -0.97,
  lean: 0.22,
  right: [-0.19, 0.52, 0.9],
  left: [-0.46, -0.68, -0.84],
};
const cross: Stance = {
  shift: [0.13, -0.12, 0.17],
  twist: 0.94,
  lean: 0.42,
  right: [-0.28, 0.72, 0.89],
  left: [-1.15, 0.82, -0.34],
  wrist: [0.2, 0.2, 0.22],
};
const backhand: Stance = {
  shift: [-0.12, -0.09, 0.2],
  twist: -1.09,
  lean: 0.37,
  right: [-1.26, -0.94, 0.48],
  left: [-0.38, -0.49, -0.75],
  wrist: [0.4, -0.28, -0.38],
};
const cock: Stance = {
  shift: [0.11, -0.12, -0.07],
  twist: -0.48,
  lean: 0.18,
  right: [-0.45, 0.35, 0.75],
  left: [-0.82, -0.62, 0.68],
};
const throwEnd: Stance = {
  shift: [-0.13, -0.09, 0.17],
  twist: 0.72,
  lean: 0.4,
  right: [0.15, 0.22, 0.84],
  left: [-1.4, 0.37, -0.21],
};
const stride: Stance = {
  shift: [0, -0.21, 0.12],
  twist: -0.42,
  lean: 0.77,
  right: [0.35, 0.24, 0.49],
  left: [0.27, -0.48, -0.55],
};
function clip(
  id: string,
  duration: number,
  frames: Keyframe[],
  events: [number, string][],
): AnimClip {
  return {
    id,
    duration,
    loop: false,
    mask: 'full',
    keyframes: [
      { t: 0, bones: {} },
      ...frames,
      { t: 1, ease: 'smooth', bones: {} },
    ],
    events: events.map(([t, id]) => ({ t, id })),
  };
}
const bolt = clip(
  'attack_ember_bolt',
  0.48,
  [
    pose(0.22, gather),
    pose(0.32, point, 'easeOut'),
    pose(0.43, point),
    pose(0.68, recoil),
  ],
  [[0.34, 'attack_hit']],
);
const fan = clip(
  'attack_flame_fan',
  0.76,
  [
    pose(0.24, sweepStart),
    pose(0.34, sweepStart),
    pose(0.49, point, 'linear'),
    pose(0.65, sweepEnd, 'easeOut'),
    pose(0.75, sweepEnd),
  ],
  [
    [0.36, 'fan_left'],
    [0.49, 'fan_center'],
    [0.62, 'fan_right'],
  ],
);
const meteor = clip(
  'cast_sky_burst',
  1.1,
  [
    pose(0.14, gather),
    pose(0.39, crown),
    pose(0.5, crown),
    pose(0.61, drop, 'easeOut'),
    pose(0.74, drop),
    pose(0.87, recoil),
  ],
  [[0.6, 'cast_impact']],
);
export const shadeTwin = clip(
  'attack_twin_cut',
  0.59,
  [
    pose(0.16, {
      ...coil,
      shift: [-0.22, -0.2, -0.13],
      left: [-0.42, -1.04, -1.18],
    }),
    pose(
      0.27,
      {
        ...cross,
        right: [-1.18, -0.74, 0.31],
        left: [-0.36, 0.71, -0.9],
        twist: 1.15,
      },
      'easeOut',
    ),
    pose(0.39, cross),
    pose(0.52, { ...cross, twist: 1.2, right: [-0.42, 0.9, 1.1] }),
    pose(
      0.64,
      { ...backhand, left: [-1.62, 0.92, -0.31], right: [-0.3, -0.6, 0.85] },
      'easeOut',
    ),
    pose(0.76, backhand),
  ],
  [
    [0.27, 'cut_left'],
    [0.64, 'cut_right'],
  ],
);
export const shadeThrow = clip(
  'attack_knife_throw',
  0.54,
  [
    pose(0.28, cock),
    pose(0.38, cock),
    pose(0.48, throwEnd, 'easeOut'),
    pose(0.6, throwEnd),
    pose(0.79, {
      ...throwEnd,
      lean: 0.18,
      twist: 0.35,
      shift: [-0.035, -0.04, 0.06],
    }),
  ],
  [[0.48, 'throw']],
);
function vault(t: number, height: number, twist: number): Keyframe {
  const frame = pose(t, {
    ...stride,
    shift: [0, height, 0.18],
    twist,
    lean: 0.68,
  });
  frame.bones.leftLeg = { rot: [-1.12, -0.16, -0.27] };
  frame.bones.rightLeg = { rot: [0.74, 0.18, 0.25] };
  frame.bones.rightShoulder = { rot: [-0.8, 0.45, 1.2] };
  frame.bones.leftShoulder = { rot: [-1.85, -0.5, -0.64] };
  frame.bones.offhandSocket = { rot: [0.7, 0.3, -0.45] };
  return frame;
}
export const shadeVeil: AnimClip = {
  ...clip(
    'cast_whirlwind',
    1,
    [
      pose(0.14, coil),
      vault(0.24, 0.22, -1.15),
      vault(0.35, 0.42, 0.65),
      pose(
        0.45,
        { ...cross, shift: [0.2, -0.19, 0.19], lean: 0.69 },
        'easeOut',
      ),
      pose(0.53, cross),
      pose(
        0.64,
        { ...backhand, left: [-1.62, 0.92, -0.31], right: [-0.3, -0.6, 0.85] },
        'easeOut',
      ),
      pose(0.76, backhand),
      pose(0.88, { ...coil, twist: -0.32, shift: [-0.03, -0.08, 0.01] }),
    ],
    [
      [0.18, 'cast_dash'],
      [0.45, 'cast_slash_1'],
      [0.64, 'cast_slash_2'],
    ],
  ),
  fullBodyDuringDash: true,
};
interface Move {
  name: string;
  range: number;
  clip: AnimClip;
}
export const kits: Record<ValleyHero, readonly [Move, Move, Move]> = {
  sand_warden: [
    { name: 'Scimitar Cut', range: 3, clip: getAttackClip('melee', 0) },
    { name: 'Shield Bash', range: 3.5, clip: getAttackClip('melee', 1) },
    { name: 'Sunbreak', range: 3.5, clip: getCastClip('slam') },
  ],
  zephyr_djinn: [
    { name: 'Gale Dart', range: 22, clip: getAttackClip('djinn', 0) },
    { name: 'Crosswinds', range: 18, clip: getAttackClip('djinn', 1) },
    { name: 'Storm Eye', range: 3.4, clip: getCastClip('channel') },
  ],
  oasis_druid: [
    { name: 'Thorn Seed', range: 20, clip: getAttackClip('cast', 0) },
    { name: 'Briar Bloom', range: 15, clip: getAttackClip('cast', 1) },
    { name: 'Oasis Surge', range: 3.4, clip: getCastClip('bloom') },
  ],
  mosaic_artificer: [
    { name: 'Prism Shard', range: 24, clip: getAttackClip('cast', 0) },
    { name: 'Split Prism', range: 18, clip: getAttackClip('cast', 1) },
    { name: 'Mosaic Nova', range: 3.4, clip: getCastClip('prism') },
  ],
  ember_mage: [
    { name: 'Ember Bolt', range: 26, clip: bolt },
    { name: 'Flame Fan', range: 16, clip: fan },
    { name: 'Cinderfall', range: 25, clip: meteor },
  ],
  dune_shade: [
    { name: 'Twin Cut', range: 2.9, clip: shadeTwin },
    { name: 'Knife Throw', range: 18, clip: shadeThrow },
    { name: 'Veilstep', range: 7, clip: shadeVeil },
  ],
};
