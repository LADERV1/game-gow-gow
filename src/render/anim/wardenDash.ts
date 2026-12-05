import type { AnimClip } from './types';

export const WARDEN_SHIELD_DASH: AnimClip = {
  id: 'warden_shield_dash',
  duration: 0.28,
  loop: false,
  mask: 'full',
  keyframes: [
    {
      t: 0,
      bones: {
        hips: { pos: [0, -0.09, -0.06], rot: [0.20, 0, 0] },
        spine: { rot: [0.12, -0.12, 0] },
        head: { rot: [-0.24, 0, 0] },
        leftLeg: { rot: [-0.42, 0, 0] },
        rightLeg: { rot: [0.42, 0, 0] },
        leftShoulder: { rot: [-0.18, -0.30, 0.07] },
        offhandSocket: { pos: [0.12, 0.06, 0.18], rot: [-0.23, 0.32, 0] },
        rightShoulder: { rot: [0.4, 0.12, 0.16] },
        capePivot: { rot: [0.33, 0, 0] },
      },
    },
    {
      t: 0.3,
      ease: 'easeOut',
      bones: {
        hips: { pos: [0, -0.10, 0.11], rot: [0.31, 0.12, 0] },
        spine: { rot: [0.10, -0.17, 0] },
        head: { rot: [-0.34, 0, 0] },
        leftLeg: { rot: [-0.54, 0, -0.09] },
        rightLeg: { rot: [0.60, 0, 0.12] },
        leftShoulder: { rot: [-0.34, -0.40, 0.08] },
        offhandSocket: { pos: [0.16, 0.10, 0.27], rot: [-0.3, 0.48, -0.06] },
        rightShoulder: { rot: [0.59, 0.14, 0.31] },
        weaponSocket: { rot: [0.22, 0.08, 0] },
        capePivot: { rot: [0.78, 0, 0] },
      },
    },
    {
      t: 0.68,
      ease: 'smooth',
      bones: {
        hips: { pos: [0, -0.075, 0.06], rot: [0.24, 0.08, 0] },
        spine: { rot: [0.08, -0.10, 0] },
        head: { rot: [-0.28, 0, 0] },
        leftLeg: { rot: [-0.25, 0, 0] },
        rightLeg: { rot: [0.32, 0, 0] },
        leftShoulder: { rot: [-0.19, -0.24, 0] },
        offhandSocket: { pos: [0.08, 0.045, 0.14], rot: [-0.11, 0.24, 0] },
        rightShoulder: { rot: [0.4, 0.09, 0.19] },
        capePivot: { rot: [0.68, 0, 0] },
      },
    },
    { t: 1, ease: 'smooth', bones: {} },
  ],
};
