import * as THREE from 'three';
import {
  createZelligeStarGeometry,
  crescentGeo,
  curvedBlade,
  geo,
  glow,
  groupAt,
  halo,
  latheProfile,
  part,
  place,
  shepherdCrookGeo,
  starDiscGeometry,
} from '../kit';

/* ============================================================================
 * STANDALONE REUSABLE WEAPONS, SHIELDS & OFFHAND ITEMS
 * Build each item ONCE here; attach to ANY hero or boss socket cleanly!
 * ============================================================================ */

export interface ShamshirPalette {
  blade: number;
  emissive?: number;
  emissiveIntensity?: number;
  guard: number;
  grip: number;
}

export interface ShamshirAsset {
  group: THREE.Group;
  bladeMesh: THREE.Mesh;
}

/** Standalone Maghrebi curved Shamshir scimitar (used by Sand Warden & Sultan Boss) */
export function buildShamshirSword(
  pal: ShamshirPalette,
  opts: { len?: number; curve?: number; width?: number; thick?: number; uniqueBladeMat?: boolean } = {}
): ShamshirAsset {
  const g = new THREE.Group();
  const len = opts.len ?? 1.24;
  const curve = opts.curve ?? 0.36;
  const width = opts.width ?? 0.23;
  const thick = opts.thick ?? 0.048;

  place(g, part(geo.cyl(0.036, 0.036, 0.28, 12), pal.grip, { ink: 0.015 }));
  place(g, part(geo.sph(0.062, 12, 10), pal.guard, { specAmt: 0.95, ink: 0.015 }), 0, -0.16, 0);
  place(g, part(crescentGeo(0.2, 0.06), pal.guard, { specAmt: 0.95, ink: 0.015 }), 0, 0.16, 0, 0, 0, -Math.PI / 2);

  const bladeMesh = place(
    g,
    part(curvedBlade(len, curve, width, thick), pal.blade, {
      emissive: pal.emissive ?? 0xffe2a0,
      ei: pal.emissiveIntensity ?? 0.15,
      rimAmt: 0.9,
      specAmt: 1.0,
      specPow: 38,
      uniqueMat: opts.uniqueBladeMat ?? false,
    }),
    0,
    0.18,
    0
  );
  bladeMesh.userData.dynamic = opts.uniqueBladeMat ?? false;
  return { group: g, bladeMesh };
}

export interface ZelligeShieldPalette {
  rim: number;
  body: number;
  field: number;
  star: number;
}

/** Standalone domed Maghrebi Zellige Sun Shield */
export function buildZelligeShield(pal: ZelligeShieldPalette): THREE.Group {
  const shield = new THREE.Group();
  place(shield, part(geo.cyl(0.52, 0.54, 0.085, 28), pal.body, { specAmt: 0.82, specPow: 28 }), 0, 0, 0, Math.PI / 2, 0, 0);
  place(shield, part(geo.tor(0.53, 0.052), pal.rim, { specAmt: 0.98, specPow: 36, rimAmt: 0.85 }));
  place(shield, part(geo.cyl(0.43, 0.43, 0.024, 24), pal.field, { ink: 0, specAmt: 0.4 }), 0, 0, 0.052, Math.PI / 2, 0, 0);
  place(shield, glow(createZelligeStarGeometry(0.32, 0.17, 8, 0.03), pal.star, 1.75), 0, 0, 0.068);
  place(shield, part(geo.sph(0.105, 16, 12), pal.rim, { specAmt: 0.98, rimAmt: 0.9 }), 0, 0, 0.09, 0, 0, 0, 1, 1, 0.58);
  return shield;
}

export interface JambiyaPalette {
  blade: number;
  emissive: number;
  guard: number;
  grip: number;
}

/** Standalone curved assassin Jambiya dagger (mirrorable via side = -1 | 1) */
export function buildJambiyaDagger(pal: JambiyaPalette, side: -1 | 1 = 1): THREE.Group {
  const dagger = new THREE.Group();
  place(dagger, part(geo.cyl(0.028, 0.028, 0.2, 10), pal.grip, { ink: 0.015 }), 0, -0.02, 0);
  place(dagger, part(crescentGeo(0.13, 0.045), pal.guard, { specAmt: 0.95, ink: 0.015 }), 0, 0.1, 0, 0, 0, -Math.PI / 2);
  place(
    dagger,
    part(curvedBlade(0.72, 0.24, 0.15, 0.04), pal.blade, {
      emissive: pal.emissive,
      ei: 0.32,
      rimAmt: 0.95,
      specAmt: 1.0,
      specPow: 38,
    }),
    0,
    0.11,
    0,
    0,
    side < 0 ? Math.PI : 0,
    0,
    1,
    1,
    1
  );
  return dagger;
}

export interface EmberStaffAsset {
  group: THREE.Group;
  orbCore: THREE.Mesh;
  orbHalo: THREE.Sprite;
  sparks: THREE.Mesh[];
}

/** Standalone Crescent Brass Brazier Staff */
export function buildEmberStaff(pal: { wood: number; gold: number; ember: number }): EmberStaffAsset {
  const staff = new THREE.Group();
  place(staff, part(geo.cyl(0.038, 0.052, 1.96, 12), pal.wood, { specAmt: 0.25 }), 0, 0.98, 0);
  place(staff, part(geo.sph(0.07, 12, 10), pal.gold, { specAmt: 0.95 }), 0, 0.03, 0);
  place(staff, part(geo.cyl(.055,.061,.37,12),0x44314a),0,.83,0);
  for(const y of [.62,.69,.97,1.04,1.58,1.67]){
    place(staff,part(geo.tor(.052,.012),pal.gold,{ink:0}),0,y,0,Math.PI/2);
  }
  place(staff, part(geo.tor(0.1, 0.03), pal.gold, { specAmt: 0.95 }), 0, 1.76, 0, Math.PI / 2, 0, 0);
  place(staff, part(crescentGeo(0.28, 0.055), pal.gold, { specAmt: 0.98, ink: 0.015 }), 0, 2.04, 0, 0, 0, -Math.PI / 2);

  const staffHead = groupAt(staff, 0, 2.1, 0);
  staffHead.userData.dynamic = true;
  const orbCore = glow(geo.sph(0.145, 16, 12), pal.ember, 2.1);
  const orbHalo = halo(pal.ember, 1.45, 0.85);
  staffHead.add(orbCore, orbHalo);

  const sparks = [0, 1, 2, 3].map(() => {
    const s = glow(geo.oct(0.036), 0xffc880, 2.3);
    staffHead.add(s);
    return s;
  });

  return { group: staff, orbCore, orbHalo, sparks };
}

export interface ShepherdCrookAsset {
  group: THREE.Group;
  crystal: THREE.Mesh;
  crystalHalo: THREE.Sprite;
  petals: THREE.Mesh[];
}

/** Standalone Curved Wooden Shepherd's Lotus Crook Staff */
export function buildShepherdCrook(pal: {
  wood: number;
  gold: number;
  emerald: number;
  lotus: number;
}): ShepherdCrookAsset {
  const staff = new THREE.Group();
  place(staff, part(shepherdCrookGeo(), pal.wood, { rim: pal.emerald, specAmt: 0.25, ink: 0.021 }));
  place(staff, part(geo.tor(0.075, 0.024), pal.gold, { specAmt: 0.95, ink: 0.015 }), 0.02, 1.78, 0.01, Math.PI / 2, 0, 0);

  const staffCrown = groupAt(staff, -0.2, 2.04, 0.04);
  staffCrown.userData.dynamic = true;
  const crystal = glow(geo.oct(0.145), pal.emerald, 2.1);
  crystal.scale.set(0.85, 1.32, 0.85);
  const crystalHalo = halo(pal.emerald, 1.4, 0.88);
  staffCrown.add(crystal, crystalHalo);

  const petals = [0, 1, 2].map(() => {
    const p = glow(geo.sph(0.04, 10, 8), pal.lotus, 2.1);
    p.scale.set(1.45, 0.52, 0.9);
    staffCrown.add(p);
    return p;
  });

  return { group: staff, crystal, crystalHalo, petals };
}

export interface PrismScepterAsset {
  group: THREE.Group;
  prismCore: THREE.Mesh;
  prismRing: THREE.Mesh;
}

/** Standalone Brass Prism Scepter */
export function buildPrismScepter(pal: { brass: number; magenta: number }): PrismScepterAsset {
  const scepter = new THREE.Group();
  place(scepter, part(geo.cyl(0.032, 0.038, 0.72, 12), pal.brass, { specAmt: 0.96, ink: 0.015 }), 0, -0.34, 0);
  place(scepter, part(crescentGeo(0.22, 0.045), pal.brass, { specAmt: 0.98, ink: 0.015 }), 0, 0.02, 0, 0, 0, -Math.PI / 2);

  const head = groupAt(scepter, 0, 0.04, 0);
  head.userData.dynamic = true;
  const prismCore = glow(geo.oct(0.135), pal.magenta, 2.15);
  const prismRing = part(geo.tor(0.22, 0.02), pal.brass, { specAmt: 0.96, ink: 0.015, rimAmt: 0.9 });
  head.add(prismCore, prismRing, halo(pal.magenta, 1.0, 0.82));

  return { group: scepter, prismCore, prismRing };
}

export interface GenieLampAsset {
  group: THREE.Group;
  lampGlow: THREE.Sprite;
}

/** Standalone Lathed Brass Genie Lamp */
export function buildGenieLamp(pal: { lamp: number; gold: number; cyan: number }): GenieLampAsset {
  const lamp = new THREE.Group();
  const lampBodyGeo = latheProfile(
    'djinn_lamp_body',
    [
      [0.01, -0.14],
      [0.14, -0.13],
      [0.1, -0.07],
      [0.23, 0.01],
      [0.17, 0.09],
      [0.08, 0.14],
      [0.01, 0.18],
    ],
    18
  );
  place(lamp, part(lampBodyGeo, pal.lamp, { specAmt: 0.98, specPow: 38, rimAmt: 0.85, ink: 0.015 }), 0, 0, 0, 0, 0, 0, 1.18, 1.0, 0.92);
  place(lamp, part(geo.cone(0.055, 0.34, 12), pal.lamp, { specAmt: 0.98, ink: 0.015 }), 0.28, 0.07, 0, 0, 0, -1.15);
  place(lamp, part(geo.tor(0.095, 0.024), pal.gold, { specAmt: 0.98, ink: 0.015 }), -0.22, 0.06, 0, 0, 0, 0, 1, 1.35, 1);
  place(lamp, glow(geo.sph(0.048, 10, 8), pal.cyan, 2.2), 0.42, 0.14, 0);
  const lampGlow = halo(pal.cyan, 0.88, 0.65);
  lampGlow.position.set(0.42, 0.14, 0);
  lamp.add(lampGlow);
  return { group: lamp, lampGlow };
}

export interface MagicOrbAsset {
  group: THREE.Group;
  core: THREE.Mesh;
}

/** Standalone floating elemental palm orb (flame / cyclone / lotus blossom) */
export function buildMagicOrb(
  color: number,
  opts: {
    radius?: number;
    haloSize?: number;
    scaleY?: number;
    petals?: { count: number; color: number };
  } = {}
): MagicOrbAsset {
  const g = new THREE.Group();
  const r = opts.radius ?? 0.085;
  const core = glow(geo.sph(r, 12, 10), color, 2.1);
  if (opts.scaleY) core.scale.set(1, opts.scaleY, 1);
  g.add(core, halo(color, opts.haloSize ?? 0.85, 0.82));

  if (opts.petals) {
    const { count, color: petalColor } = opts.petals;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      place(
        g,
        glow(geo.cone(0.036, 0.13, 8), petalColor, 1.85),
        Math.cos(a) * 0.078,
        -0.01,
        Math.sin(a) * 0.078,
        Math.sin(a) * 1.1,
        0,
        -Math.cos(a) * 1.1
      );
    }
  }
  return { group: g, core };
}

/** Reusable raised Maghrebi chest medallion with 8-point star */
export function buildChestMedallion(
  frameColor: number,
  starColor: number,
  opts: { star3d?: boolean; uniqueStarMat?: boolean } = {}
): { group: THREE.Group; star: THREE.Mesh } {
  const g = new THREE.Group();
  place(
    g,
    part(geo.cyl(0.112, 0.12, 0.048, 18), frameColor, { emissive: frameColor, ei: 0.2, specAmt: 0.96, ink: 0.015 }),
    0,
    0,
    0,
    Math.PI / 2,
    0,
    0
  );
  const starGeo = opts.star3d ? createZelligeStarGeometry(0.08, 0.042, 8, 0.025) : starDiscGeometry(0.078, 0.042);
  const star = glow(starGeo, starColor, opts.star3d ? 2.0 : 1.75, opts.uniqueStarMat ?? false);
  star.position.set(0, 0, 0.032);
  if (opts.uniqueStarMat) star.userData.dynamic = true;
  g.add(star);
  return { group: g, star };
}
