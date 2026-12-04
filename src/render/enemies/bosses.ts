import * as THREE from 'three';
import {
  bentConeGeo,
  createZelligeStarGeometry,
  crescentGeo,
  geo,
  glow,
  groupAt,
  halo,
  latheProfile,
  mergeStaticMeshes,
  part,
  pauldronGeo,
  place,
} from '../kit';
import { buildShamshirSword } from '../parts';
import type { EnemyBlueprint } from './types';

const GOLD = 0xf2bc57;

/** Towering Maghrebi Warlord Bosses (Dune Colossus & Sultan of Cinders) — reuses ShamshirSword! */
export const buildWarlordBoss: EnemyBlueprint = (body, def, animParts) => {
  const rim = def.accentColor;
  const isSultan = def.id === 'sultan_of_cinders';

  const warSkirtGeo = latheProfile(
    'boss_warskirt',
    [
      [0.01, 0.05],
      [0.98, 0.08],
      [0.86, 0.52],
      [0.64, 1.15],
      [0.72, 1.38],
      [0.01, 1.4],
    ],
    14
  );
  place(body, part(warSkirtGeo, def.color, { rim, specAmt: 0.45, ink: 0.028 }));
  place(body, part(geo.tor(0.96, 0.058), GOLD, { specAmt: 0.98, ink: 0.028 }), 0, 0.14, 0, Math.PI / 2, 0, 0);
  place(body, part(geo.tor(0.7, 0.062), GOLD, { specAmt: 0.98, ink: 0.028 }), 0, 1.14, 0, Math.PI / 2, 0, 0);

  place(body, part(geo.box(1.22, 0.94, 0.84, 0.16), isSultan ? 0x3b1024 : 0x56323d, { rim, specAmt: 0.72, ink: 0.028 }), 0, 1.62, 0);
  place(body, part(geo.tor(0.5, 0.052), GOLD, { specAmt: 0.98, ink: 0.028 }), 0, 1.62, 0.44);
  const chestStar = place(body, glow(createZelligeStarGeometry(0.42, 0.2, 8, 0.07), def.accentColor, 2.3), 0, 1.62, 0.49);
  chestStar.userData.dynamic = true;

  place(body, part(geo.sph(0.45, 16, 12), 0x1d0b1a, { rim, specAmt: 0.7, ink: 0.028 }), 0, 2.42, 0);
  place(body, part(geo.dome(0.49, 0.48), GOLD, { specAmt: 0.98, rim, ink: 0.028 }), 0, 2.46, 0);
  [-1, 1].forEach((side) => {
    place(body, glow(geo.box(0.15, 0.052, 0.04, 0.015), def.accentColor, 2.5), side * 0.16, 2.44, 0.43, 0, 0, side * -0.26);
    place(body, part(bentConeGeo(0.11, 0.54, side * 0.2, -0.14, 10, 6), GOLD, { specAmt: 0.98, ink: 0.028 }), side * 0.34, 2.66, 0.02, 0, 0, side * -0.45);
  });

  const crown = groupAt(body, 0, 3.02, 0);
  crown.userData.dynamic = true;
  place(crown, part(geo.tor(0.62, 0.048), GOLD, { specAmt: 0.98, rim: def.accentColor, ink: 0.021 }), 0, 0, 0, Math.PI / 2, 0, 0);
  place(crown, glow(crescentGeo(0.28, 0.06), def.accentColor, 2.1), 0, 0.18, 0.56, 0, 0, -Math.PI / 2);
  mergeStaticMeshes(crown);

  const arms: THREE.Object3D[] = [];
  [-1, 1].forEach((side) => {
    const armPivot = groupAt(body, side * 0.96, 1.76, 0);
    armPivot.userData.dynamic = true;
    place(armPivot, part(pauldronGeo(0.44), GOLD, { specAmt: 0.98, rim, ink: 0.028 }), 0, 0.05, 0, 0, 0, side * -0.28);
    place(armPivot, part(geo.box(0.32, 0.72, 0.34, 0.08), def.color, { rim, specAmt: 0.6, ink: 0.028 }), side * 0.06, -0.44, 0.12);
    place(armPivot, glow(geo.oct(0.26), def.accentColor, 2.0), side * 0.1, -0.86, 0.24);
    if (isSultan && side === 1) {
      // Reuse our standalone Shamshir weapon part scaled to boss warblade!
      const warblade = buildShamshirSword(
        {
          blade: def.accentColor,
          emissive: def.accentColor,
          emissiveIntensity: 0.85,
          guard: GOLD,
          grip: 0x26101c,
        },
        { len: 1.9, curve: 0.55, width: 0.34, thick: 0.07 }
      );
      warblade.group.position.set(0.14, -0.84, 0.34);
      warblade.group.rotation.set(1.35, 0, -0.25);
      armPivot.add(warblade.group);
    }
    mergeStaticMeshes(armPivot);
    arms.push(armPivot);
  });

  const bossGlow = halo(def.accentColor, 3.4, 0.65);
  bossGlow.position.y = 1.65;
  body.add(bossGlow);

  animParts.spinHalo = chestStar;
  animParts.crown = crown;
  animParts.arms = arms;
};
