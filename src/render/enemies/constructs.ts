import * as THREE from 'three';
import { crescentGeo, geo, glow, groupAt, latheProfile, mergeStaticMeshes, part, pauldronGeo, place } from '../kit';
import type { EnemyBlueprint } from './types';

const GOLD = 0xf2bc57;

/** Tapered Carved Sandstone / Gilded Monolith Construct (Glass Golem & Gilded Sentinel) */
export const buildConstruct: EnemyBlueprint = (body, def, animParts) => {
  const rim = def.accentColor;
  const isGilded = def.id === 'gilded_sentinel';

  const torsoGeo = latheProfile(
    'golem_torso',
    [
      [0.01, 0.2],
      [0.36, 0.24],
      [0.44, 0.62],
      [0.54, 1.18],
      [0.42, 1.38],
      [0.01, 1.4],
    ],
    8
  );
  place(body, part(torsoGeo, def.color, { rim, specAmt: isGilded ? 0.92 : 0.65, specPow: 32, ink: 0.021 }));
  place(body, part(geo.tor(0.45, 0.048), GOLD, { specAmt: 0.96, ink: 0 }), 0, 0.56, 0, Math.PI / 2, 0, 0);
  place(body, part(geo.tor(0.32, 0.044), GOLD, { specAmt: 0.98, ink: 0.021 }), 0, 0.96, 0.44);
  const core = place(body, glow(geo.oct(0.22), def.accentColor, 2.2), 0, 0.96, 0.48);
  core.userData.dynamic = true;
  animParts.core = core;

  const arms: THREE.Object3D[] = [];
  [-1, 1].forEach((side) => {
    const armPivot = groupAt(body, side * 0.62, 1.24, 0);
    armPivot.userData.dynamic = true;
    place(armPivot, part(pauldronGeo(0.28), GOLD, { specAmt: 0.96, rim, ink: 0.021 }), 0, 0.04, 0, 0, 0, side * -0.25);
    place(armPivot, part(geo.box(0.28, 0.72, 0.3, 0.07), def.color, { rim, specAmt: isGilded ? 0.88 : 0.55, ink: 0.021 }), side * 0.04, -0.42, 0.1);
    place(armPivot, part(geo.tor(0.18, 0.03), GOLD, { specAmt: 0.96, ink: 0 }), side * 0.04, -0.62, 0.1, Math.PI / 2, 0, 0);
    // Batch each articulated arm's static sub-meshes to minimize per-enemy draw calls!
    mergeStaticMeshes(armPivot);
    arms.push(armPivot);
  });
  animParts.arms = arms;

  place(body, part(geo.cyl(0.22, 0.3, 0.36, 8), def.color, { rim, specAmt: 0.75, ink: 0.021 }), 0, 1.56, 0);
  place(body, part(crescentGeo(0.2, 0.05), GOLD, { specAmt: 0.98, ink: 0.021 }), 0, 1.82, 0.08, 0, 0, -Math.PI / 2);
  place(body, glow(geo.box(0.26, 0.065, 0.05, 0.02), def.accentColor, 2.4), 0, 1.56, 0.25);
};
