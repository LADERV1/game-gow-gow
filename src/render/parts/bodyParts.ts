import * as THREE from 'three';
import {
  addHairFraming,
  bentConeGeo,
  chibiBlush,
  chibiBrow,
  chibiEye,
  chibiMouth,
  createZelligeStarGeometry,
  crescentGeo,
  geo,
  glow,
  groupAt,
  helmetPlumeGeo,
  palmFrondGeo,
  part,
  pauldronGeo,
  place,
  starDiscGeometry,
} from '../kit';

/* ============================================================================
 * REUSABLE COMPOSABLE CHARACTER BODY PARTS & HEADGEAR
 * Assemble any hero cleanly from shared stylized chibi parts!
 * ============================================================================ */

export interface ChibiHeadConfig {
  radius?: number;
  skin: number;
  skinRim: number;
  iris: number;
  irisBoost?: number;
  eyeDark?: number;
  hair: number;
  hairRim?: number;
  browColor?: number;
  browTilt?: number;
  browAsymmetric?: boolean;
  blush?: number;
  mouthColor?: number;
  hairStyle?: 'none' | 'under_helmet' | 'full' | 'sideburns_goatee';
}

/** Shared expressive chibi head builder with eyes, brows, blush, mouth, and hair framing */
export function buildChibiHead(cfg: ChibiHeadConfig): THREE.Group {
  const head = new THREE.Group();
  const r = cfg.radius ?? 0.49;

  place(head, part(geo.sph(r, 28, 20), cfg.skin, { rim: cfg.skinRim, rimAmt: 0.48 }));
  [-1, 1].forEach((side) => {
    chibiEye(head, r, side, {
      y: -0.035,
      spread: 0.192,
      w: 0.098,
      h: 0.13,
      dark: cfg.eyeDark,
      iris: cfg.iris,
      irisBoost: cfg.irisBoost ?? 1.6,
    });
    const tilt = cfg.browAsymmetric
      ? side > 0
        ? cfg.browTilt ?? 0.2
        : -0.08
      : cfg.browTilt ?? 0.22;
    chibiBrow(head, r, side, cfg.browColor ?? cfg.hair, {
      y: 0.145,
      spread: 0.192,
      tilt,
      len: 0.18,
      th: 0.046,
    });
  });

  if (cfg.blush !== undefined) {
    chibiBlush(head, r, cfg.blush);
  }
  chibiMouth(head, r, -0.225, 0.074, 1, cfg.mouthColor);

  if (cfg.hairStyle === 'under_helmet') {
    addHairFraming(head, r, cfg.hair, { rim: cfg.hairRim, bangs: 4, sideLength: 0.2, backHair: false });
  } else if (cfg.hairStyle === 'full') {
    addHairFraming(head, r, cfg.hair, { rim: cfg.hairRim, bangs: 5, sideLength: 0.38, backHair: true });
  } else if (cfg.hairStyle === 'sideburns_goatee') {
    place(head, part(geo.cone(0.05, 0.14, 10), cfg.hair, { ink: 0.015 }), 0, -0.35, 0.36, Math.PI * 0.86);
    [-1, 1].forEach((side) => {
      place(head, part(geo.cap(0.08, 0.16, 10), cfg.hair, { rim: cfg.hairRim, ink: 0.015 }), side * 0.44, 0.02, 0.08, 0, 0, side * 0.12);
    });
  }

  return head;
}

/** Shared armored or cloth limb (upper arm + cuff/bracer + hand) mounted cleanly at shoulder origin */
export function buildArmAssembly(pal: {
  sleeve: number;
  cuff: number;
  hand?: number;
  rim?: number;
  sleeveSpec?: number;
  cuffSpec?: number;
  bellSleeve?: boolean;
}): THREE.Group {
  const arm = new THREE.Group();
  if (pal.bellSleeve) {
    place(arm, part(geo.cyl(0.095, 0.2, 0.46, 16), pal.sleeve, { rim: pal.rim }), 0, -0.22, 0);
    place(arm, part(geo.tor(0.19, 0.032), pal.cuff, { specAmt: pal.cuffSpec ?? 0.95 }), 0, -0.44, 0, Math.PI / 2, 0, 0);
    if (pal.hand !== undefined) place(arm, part(geo.sph(0.092, 14, 10), pal.hand), 0, -0.5, 0);
  } else {
    place(arm, part(geo.cap(0.092, 0.17, 12), pal.sleeve, { rim: pal.rim, specAmt: pal.sleeveSpec ?? 0 }), 0, -0.18, 0);
    place(
      arm,
      part(geo.cyl(0.114, 0.104, 0.14, 16), pal.cuff, { specAmt: pal.cuffSpec ?? 0.88, rimAmt: 0.8, ink: 0.015 }),
      0,
      -0.32,
      0
    );
    if (pal.hand !== undefined) place(arm, part(geo.sph(0.102, 14, 10), pal.hand, { specAmt: 0.25 }), 0, -0.43, 0.01);
  }
  return arm;
}

/** The grip height is measured along the weapon's local shaft, before wrist rotation. */
export function holdWeapon(socket: THREE.Group, weapon: THREE.Group, gripHeight: number, color: number, side: number) {
  const wrist = new THREE.Group();
  wrist.name = 'weapon-grip';
  socket.userData.fixedGrip = true;
  socket.add(wrist);
  weapon.position.set(0, -gripHeight, 0);
  wrist.add(weapon);
  place(wrist, part(geo.sph(.084,12,8),color,{ink:.008}), -side*.039,0,-.014,0,0,0,.88,1.19,.78);
  for(let i=0;i<3;i++){
    place(wrist,part(geo.cap(.029,.045,8),color,{ink:.004}),side*.012,(i-1)*.043,.041,0,0,Math.PI/2);
  }
  place(wrist,part(geo.cap(.036,.049,8),color,{ink:.005}),side*.042,.035,-.015,.7,0,side*.45);
  return wrist;
}

/** Shared stylized chibi leg (thigh/greave + optional cuff band) mounted at hip socket */
export function buildLegAssembly(pal: {
  upper: number;
  cuff?: number;
  rim?: number;
  specAmt?: number;
}): THREE.Group {
  const g = new THREE.Group();
  place(g, part(geo.cap(0.108, 0.16, 12), pal.upper, { rim: pal.rim, specAmt: pal.specAmt ?? 0 }), 0, -0.11, 0);
  if (pal.cuff !== undefined) {
    place(g, part(geo.tor(0.11, 0.024), pal.cuff, { specAmt: 0.95, ink: 0 }), 0, -0.23, 0, Math.PI / 2, 0, 0);
  }
  return g;
}

/** Shared stylized chibi boot mounted on foot bone */
export function buildBoot(color: number, specAmt = 0.35): THREE.Group {
  const g = new THREE.Group();
  place(g, part(geo.sph(0.145, 14, 10), color, { specAmt }), 0, -0.04, 0.04, 0, 0, 0, 1, 0.64, 1.42);
  return g;
}

/** Shared shoulder pauldrons mounted symmetrically on chest */
export function attachPauldrons(
  chest: THREE.Object3D,
  pal: { main: number; trim?: number; rim?: number; specAmt?: number },
  opts: { x?: number; y?: number; radius?: number } = {}
): void {
  const x = opts.x ?? 0.37;
  const y = opts.y ?? 0.2;
  const r = opts.radius ?? 0.22;
  [-1, 1].forEach((side) => {
    const pld = groupAt(chest, side * x, y, 0);
    pld.rotation.z = side * -0.22;
    place(pld, part(pauldronGeo(r), pal.main, { rim: pal.rim, specAmt: pal.specAmt ?? 0.78, specPow: 30, ink: 0.015 }), 0, -0.02, 0);
    if (pal.trim !== undefined) {
      place(pld, part(geo.tor(r + 0.01, 0.024), pal.trim, { specAmt: 0.96, ink: 0.015 }), 0, -0.02, 0, Math.PI / 2, 0, 0, 1.1, 1, 1);
    }
  });
}

/** Shared tapered cape / coattail mounted cleanly on capePivot */
export function buildCape(pal: { main: number; trim?: number; rim?: number }, len = 0.9): THREE.Group {
  const g = new THREE.Group();
  place(g, part(geo.cyl(0.24, 0.41, len, 12), pal.main, { rim: pal.rim, ink: 0.021 }), 0, -len * 0.5, -0.03, 0.08, 0, 0, 1.12, 1.0, 0.21);
  if (pal.trim !== undefined) {
    place(g, part(geo.box(0.72, 0.07, 0.075, 0.024), pal.trim, { specAmt: 0.95, ink: 0.015 }), 0, -len + 0.02, -0.07);
  }
  return g;
}

/** Standalone Maghrebi Steel Helmet + Sun Emblem + Sweeping Plume (Sand Warden) */
export function buildKnightHelmet(pal: {
  steel: number;
  bronze: number;
  gold: number;
  crimson: number;
  cream: number;
}): { group: THREE.Group; plume: THREE.Group } {
  const helmet = new THREE.Group();
  helmet.position.set(0, 0.02, 0);
  helmet.rotation.x = -0.04;

  place(helmet, part(geo.dome(0.56, 0.44), pal.steel, { specAmt: 0.92, specPow: 36, rimAmt: 0.85 }));
  place(helmet, part(geo.tor(0.538, 0.044), pal.gold, { specAmt: 0.96, specPow: 38 }), 0, 0.135, 0, Math.PI / 2, 0, 0);
  place(helmet, part(geo.cyl(0.082, 0.092, 0.042, 14), pal.gold, { specAmt: 0.98, ink: 0.015 }), 0, 0.165, 0.562, Math.PI / 2, 0, 0);
  place(helmet, glow(starDiscGeometry(0.056, 0.03), 0xffe9a8, 1.75), 0, 0.165, 0.586);
  place(helmet, part(geo.box(0.11, 0.12, 0.44, 0.04), pal.bronze, { specAmt: 0.82 }), 0, 0.56, -0.02);

  [-1, 1].forEach((side) => {
    place(
      helmet,
      part(geo.box(0.09, 0.28, 0.23, 0.036), pal.bronze, { specAmt: 0.8, ink: 0.015 }),
      side * 0.47,
      -0.1,
      0.04,
      0.06,
      side * 0.18,
      side * -0.12
    );
  });

  const plume = groupAt(helmet, 0, 0.58, 0.02);
  plume.userData.dynamic = true;
  place(plume, part(helmetPlumeGeo(), pal.crimson, { rim: pal.cream, rimAmt: 0.55, ink: 0.021 }));
  place(plume, part(geo.sph(0.08, 12, 10), pal.gold, { specAmt: 0.95, ink: 0.015 }), 0, 0.02, 0.04);

  return { group: helmet, plume };
}

/** Standalone Royal Maghrebi Turban with optional Crescent+Plume OR Brass Artisan Goggles */
export function buildRoyalTurban(pal: {
  dome: number;
  wrap: number;
  trim: number;
  accent: number;
  plumeColor?: number;
  goggleLens?: number;
  style: 'djinn' | 'artificer';
}): { group: THREE.Group; plume?: THREE.Group } {
  const turban = new THREE.Group();
  turban.position.set(0, 0.23, -0.03);
  turban.rotation.x = -0.14;

  place(turban, part(geo.dome(0.55, 0.52), pal.dome, { rim: pal.accent, rimAmt: 0.65 }), 0, -0.03, 0, 0, 0, 0, 1.05, 0.92, 1.04);
  place(turban, part(geo.tor(0.505, 0.09), pal.wrap, { rim: pal.accent, rimAmt: 0.58 }), 0, 0.055, 0.02, Math.PI / 2, 0, 0);
  place(turban, part(geo.tor(0.515, 0.03), pal.trim, { specAmt: 0.98, ink: 0.015 }), 0, 0.125, 0.02, Math.PI / 2, 0, 0);

  if (pal.style === 'djinn') {
    place(turban, part(crescentGeo(0.14, 0.04), pal.trim, { specAmt: 0.98, ink: 0.015 }), 0, 0.22, 0.52, -0.15, 0, -Math.PI / 2);
    place(turban, glow(geo.oct(0.065), pal.accent, 2.2), 0, 0.22, 0.54);
    const plume = groupAt(turban, 0, 0.4, 0.36);
    plume.userData.dynamic = true;
    place(plume, part(bentConeGeo(0.085, 0.46, 0.08, -0.22, 12, 8), pal.plumeColor ?? 0xf0f8ff, { rim: pal.accent, ink: 0.015 }), 0, 0, 0);
    return { group: turban, plume };
  }

  // Artificer style: Zellige star crest + brass jeweler's goggles proudly mounted on brim!
  place(turban, glow(createZelligeStarGeometry(0.11, 0.055, 8, 0.025), pal.accent, 2.0), 0, 0.34, 0.44, -0.35, 0, 0);
  const goggles = groupAt(turban, 0, 0.14, 0.56);
  goggles.rotation.x = -0.24;
  place(goggles, part(geo.box(0.18, 0.036, 0.04, 0.012), pal.trim, { specAmt: 0.98, ink: 0.015 }), 0, 0, 0.025);
  [-1, 1].forEach((side) => {
    const lens = groupAt(goggles, side * 0.175, 0, -0.025);
    lens.rotation.y = side * 0.32;
    place(lens, part(geo.cyl(0.096, 0.096, 0.078, 14), pal.trim, { specAmt: 0.98, ink: 0.015 }), 0, 0, 0, Math.PI / 2, 0, 0);
    place(lens, glow(geo.cyl(0.068, 0.068, 0.09, 14), pal.goggleLens ?? 0x5beaff, 1.95), 0, 0, 0.01, Math.PI / 2, 0, 0);
  });
  return { group: turban };
}

/** Standalone Botanical Crown with Espresso Hair Cap + Golden Crescent + Tilted Palm Fronds (Oasis Druid) */
export function buildDruidCrown(pal: {
  hair: number;
  gold: number;
  leaf: number;
  emerald: number;
  lotus: number;
}): THREE.Group {
  const crown = new THREE.Group();
  crown.position.set(0, 0.04, 0);
  place(crown, part(geo.dome(0.535, 0.48), pal.hair, { rim: 0x6b4b3e, rimAmt: 0.32 }), 0, 0.02, -0.02, -0.12, 0, 0);
  place(crown, part(geo.tor(0.515, 0.04), pal.gold, { specAmt: 0.95, rimAmt: 0.8 }), 0, 0.17, 0, Math.PI / 2 - 0.12, 0, 0);
  place(crown, part(crescentGeo(0.15, 0.04), pal.gold, { specAmt: 0.98, ink: 0.015 }), 0, 0.25, 0.51, -0.15, 0, -Math.PI / 2);
  place(crown, glow(geo.sph(0.055, 12, 8), pal.emerald, 2.2), 0, 0.24, 0.53);

  const crownFrond = palmFrondGeo(0.62, 0.32, 0.2, 6);
  [-1, 1].forEach((side) => {
    place(crown, part(crownFrond, pal.leaf, { rim: pal.emerald, rimAmt: 0.65, ink: 0.015 }), side * 0.36, 0.26, 0.16, -0.28, side * 1.12, side * -0.18);
    place(crown, part(crownFrond, pal.emerald, { rim: pal.lotus, rimAmt: 0.6, ink: 0.015 }), side * 0.42, 0.18, 0.04, 0.08, side * 1.42, side * -0.25, 0.82);
  });
  return crown;
}

/** Standalone Celestial Astrolabe / Zellige Back Halo (reusable for Djinn & Artificer!) */
export function buildBackAstrolabeHalo(opts: {
  ringColor: number;
  primaryAccent: number;
  secondaryAccent?: number;
  radius?: number;
  style: 'celestial' | 'zellige';
}): { group: THREE.Group; outer: THREE.Group; inner?: THREE.Group; tiles: THREE.Mesh[] } {
  const root = new THREE.Group();
  const r = opts.radius ?? 0.8;
  const outer = groupAt(root, 0, 0, 0);
  outer.userData.dynamic = true;
  place(outer, part(geo.tor(r, 0.026), opts.ringColor, { specAmt: 0.98, rimAmt: 0.9, ink: 0.015 }));

  const tiles: THREE.Mesh[] = [];
  if (opts.style === 'celestial') {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      place(outer, glow(geo.oct(0.06), opts.primaryAccent, 2.3), Math.cos(a) * r, Math.sin(a) * r, 0);
    }
    const inner = groupAt(root, 0, 0, 0.04);
    inner.userData.dynamic = true;
    place(inner, part(geo.tor(r * 0.74, 0.02), opts.ringColor, { specAmt: 0.96, ink: 0.015 }));
    place(inner, glow(geo.sph(0.045, 10, 8), opts.primaryAccent, 2.4), r * 0.74, 0, 0);
    place(inner, glow(geo.sph(0.045, 10, 8), opts.primaryAccent, 2.4), -r * 0.74, 0, 0);
    return { group: root, outer, inner, tiles };
  }

  place(outer, part(geo.tor(r * 0.74, 0.016), opts.ringColor, { specAmt: 0.95, ink: 0 }), 0, 0, 0.02);
  const starGeo = createZelligeStarGeometry(0.14, 0.072, 8, 0.035);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = i % 2 === 0 ? opts.primaryAccent : opts.secondaryAccent ?? opts.primaryAccent;
    const tile = glow(starGeo, col, 1.95);
    tile.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    outer.add(tile);
    tiles.push(tile);
  }
  return { group: root, outer, tiles };
}
