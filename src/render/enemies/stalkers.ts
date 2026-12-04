import { bentConeGeo, geo, glow, part, place } from '../kit';
import type { EnemyBlueprint } from './types';

const GOLD = 0xf2bc57;
const OBSIDIAN = 0x1e1430;

/** Predatory Anubis Desert Jackal Stalker with tall ringed ears & glowing dorsal spine */
export const buildDuneStalker: EnemyBlueprint = (body, def) => {
  const rim = def.accentColor;
  place(body, part(geo.cap(0.22, 0.44, 10), def.color, { rim, specAmt: 0.35, ink: 0.021 }), 0, 0.56, -0.02, 0.62);
  place(body, part(geo.box(0.32, 0.26, 0.44, 0.09), 0x241236, { rim, specAmt: 0.4, ink: 0.021 }), 0, 0.88, 0.32, 0.15, 0, 0);
  place(body, part(geo.cone(0.13, 0.36, 8), 0x241236, { rim, ink: 0.021 }), 0, 0.82, 0.62, Math.PI * 0.54, 0, 0);
  place(body, glow(geo.box(0.06, 0.08, 0.42, 0.02), def.accentColor, 2.2), 0, 0.74, -0.04, 0.58, 0, 0);
  place(body, part(bentConeGeo(0.09, 0.56, 0, -0.25, 10, 6), 0x2a1440, { rim, ink: 0.021 }), 0, 0.44, -0.34, -0.9, 0, 0);

  [-1, 1].forEach((side) => {
    place(body, part(geo.cone(0.08, 0.38, 8), 0x3b1b59, { rim, ink: 0.021 }), side * 0.14, 1.18, 0.22, -0.18, 0, side * -0.18);
    place(body, part(geo.tor(0.055, 0.015), GOLD, { specAmt: 0.95, ink: 0 }), side * 0.16, 1.12, 0.23, Math.PI / 2, 0, side * -0.18);
    place(body, glow(geo.box(0.11, 0.036, 0.04, 0.012), def.accentColor, 2.5), side * 0.11, 0.92, 0.52, 0, side * -0.2, side * -0.32);
    place(body, part(geo.cap(0.062, 0.28, 8), OBSIDIAN, { ink: 0.021 }), side * 0.22, 0.26, 0.22, -0.18, 0, 0);
    place(body, part(geo.cap(0.068, 0.26, 8), OBSIDIAN, { ink: 0.021 }), side * 0.22, 0.24, -0.24, 0.22, 0, 0);
  });
};
