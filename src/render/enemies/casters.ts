import { bentConeGeo, createZelligeStarGeometry, geo, glow, halo, latheProfile, part, place } from '../kit';
import type { EnemyBlueprint } from './types';

const GOLD = 0xf2bc57;

/** Hourglass Maghrebi Mystic Robe Cultist (Sun Cultist & Ash Weaver) */
export const buildCultist: EnemyBlueprint = (body, def, animParts) => {
  const rim = def.accentColor;
  const robeGeo = latheProfile(
    'cultist_robe',
    [
      [0.01, 0.04],
      [0.46, 0.05],
      [0.36, 0.45],
      [0.24, 0.78],
      [0.3, 1.04],
      [0.2, 1.15],
      [0.01, 1.16],
    ],
    16
  );
  place(body, part(robeGeo, def.color, { rim, rimAmt: 0.65, ink: 0.021 }));
  place(body, part(geo.tor(0.45, 0.036), GOLD, { specAmt: 0.95, ink: 0 }), 0, 0.08, 0, Math.PI / 2, 0, 0);

  const mantleGeo = latheProfile(
    'cultist_mantle',
    [
      [0.42, 0.86],
      [0.33, 1.06],
      [0.22, 1.16],
    ],
    14
  );
  place(body, part(mantleGeo, def.id === 'ash_weaver' ? 0x3b1f3b : 0x5c2b24, { rim, specAmt: 0.5, ink: 0.021 }));
  place(body, part(geo.tor(0.25, 0.038), GOLD, { specAmt: 0.95, ink: 0 }), 0, 1.13, 0, Math.PI / 2, 0, 0);

  place(body, part(geo.sph(0.29, 14, 10), def.color, { rim, ink: 0.021 }), 0, 1.32, 0);
  place(body, part(bentConeGeo(0.26, 0.56, 0, -0.32, 14, 8), def.color, { rim, ink: 0.021 }), 0, 1.44, -0.06, -0.42, 0, 0);
  place(body, part(geo.sph(0.22, 10, 8), 0x0b0714, { ink: 0, rimAmt: 0 }), 0, 1.3, 0.16, 0, 0, 0, 1, 1, 0.65);
  [-1, 1].forEach((side) =>
    place(body, glow(geo.box(0.08, 0.032, 0.03, 0.01), def.accentColor, 2.5), side * 0.09, 1.33, 0.31, 0, 0, side * -0.25)
  );

  const starHalo = place(body, glow(createZelligeStarGeometry(0.3, 0.15, 8, 0.04), def.accentColor, 2.0), 0, 1.68, -0.22);
  starHalo.userData.dynamic = true;
  animParts.spinHalo = starHalo;

  if (def.id === 'ash_weaver') {
    const ring = place(body, part(geo.tor(0.62, 0.032), GOLD, { specAmt: 0.96, rim: def.accentColor, ink: 0.015 }), 0, 1.18, 0, 1.15, 0, 0);
    ring.userData.dynamic = true;
    animParts.spinRings = [ring];
  }
};

/** Luminous Astrolabe Gimbal Mirage Wisp */
export const buildMirageWisp: EnemyBlueprint = (body, def, animParts) => {
  const rim = def.accentColor;
  const core = place(body, glow(geo.oct(0.32), def.accentColor, 2.2), 0, 0.96, 0);
  core.userData.dynamic = true;
  const r1 = place(body, part(geo.tor(0.46, 0.036), GOLD, { specAmt: 0.98, rim, ink: 0.015 }), 0, 0.96, 0);
  r1.userData.dynamic = true;
  const r2 = place(body, part(geo.tor(0.56, 0.028), def.color, { specAmt: 0.85, rim, ink: 0.015 }), 0, 0.96, 0, Math.PI / 2, 0, 0);
  r2.userData.dynamic = true;
  place(body, glow(geo.cone(0.16, 0.56, 10), def.accentColor, 1.4), 0, 0.38, 0, Math.PI, 0, 0);
  const sp = halo(def.accentColor, 1.2, 0.6);
  sp.position.y = 0.96;
  body.add(sp);
  animParts.core = core;
  animParts.spinRings = [r1, r2];
};
