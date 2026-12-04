import { curvedBlade, geo, glow, latheProfile, part, pauldronGeo, place } from '../kit';
import type { EnemyBlueprint } from './types';

const GOLD = 0xf2bc57;
const OBSIDIAN = 0x1e1430;

/** Armored Indigo-Bronze Desert Scarab with curved pincer mandibles & golden dorsal ridge */
export const buildSandScarab: EnemyBlueprint = (body) => {
  const shellGeo = latheProfile(
    'scarab_shell',
    [
      [0.01, 0.06],
      [0.44, 0.14],
      [0.48, 0.32],
      [0.36, 0.54],
      [0.14, 0.62],
      [0.01, 0.64],
    ],
    10
  );
  place(body, part(shellGeo, 0x3b2863, { rim: 0xc29cff, specAmt: 0.55, specPow: 24, ink: 0.021 }), 0, 0.08, -0.04, 0, 0, 0, 0.96, 0.92, 1.24);
  place(body, part(geo.box(0.11, 0.16, 0.72, 0.04), GOLD, { specAmt: 0.95, ink: 0.021 }), 0, 0.62, -0.06);
  place(body, part(geo.tor(0.32, 0.028), GOLD, { specAmt: 0.95, ink: 0 }), 0, 0.44, -0.04, Math.PI / 2 - 0.18, 0, 0, 1, 1.18, 1);
  place(body, part(geo.box(0.42, 0.24, 0.32, 0.09), 0x251842, { rim: 0xc29cff, specAmt: 0.55, ink: 0.021 }), 0, 0.34, 0.48);

  [-1, 1].forEach((side) => {
    place(body, glow(geo.sph(0.055, 8, 6), 0xff8240, 2.3), side * 0.12, 0.39, 0.65);
    place(body, part(curvedBlade(0.34, 0.14, 0.085, 0.03), OBSIDIAN, { specAmt: 0.75, ink: 0.021 }), side * 0.17, 0.28, 0.6, 1.25, 0, side * 0.42, side, 1, 1);
    for (let i = 0; i < 3; i++) {
      place(body, part(geo.cap(0.034, 0.24, 6), OBSIDIAN, { ink: 0.021 }), side * 0.42, 0.14, -0.24 + i * 0.24, 0, 0, side * 1.15);
    }
  });
};

/** Cracked Obsidian-Iron Shell Beetle enclosing a pulsing molten magma core */
export const buildCinderBeetle: EnemyBlueprint = (body, _def, animParts) => {
  const core = place(body, glow(geo.sph(0.36, 10, 8), 0xff7029, 2.2), 0, 0.44, -0.06, 0, 0, 0, 0.98, 0.86, 1.15);
  core.userData.dynamic = true;
  animParts.core = core;

  [-1, 1].forEach((side) => {
    place(
      body,
      part(pauldronGeo(0.42), 0x271929, { rim: 0xff6e2b, specAmt: 0.65, specPow: 24, ink: 0.021 }),
      side * 0.16,
      0.44,
      -0.08,
      -0.12,
      side * 0.25,
      side * -0.52,
      0.85,
      1.05,
      1.2
    );
    for (let i = 0; i < 2; i++) {
      place(body, part(geo.cap(0.045, 0.22, 6), OBSIDIAN, { ink: 0.021 }), side * 0.44, 0.14, -0.15 + i * 0.34, 0, 0, side * 1.0);
    }
  });
  place(body, part(geo.box(0.42, 0.26, 0.34, 0.08), 0x351e2c, { rim: 0xff7838, specAmt: 0.6, ink: 0.021 }), 0, 0.32, 0.44);
  place(body, part(geo.cone(0.08, 0.32, 8), GOLD, { specAmt: 0.95, ink: 0.021 }), 0, 0.46, 0.6, 0.95, 0, 0);
  [-1, 1].forEach((side) => place(body, glow(geo.sph(0.055, 8, 6), 0xffe48a, 2.3), side * 0.12, 0.37, 0.61));
};
