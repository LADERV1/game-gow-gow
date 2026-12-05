import * as THREE from 'three';
import { createZelligeStarGeometry, geo, glow, mergeStaticMeshes, part, place, placeOnHead } from '../kit';
import { buildKnightHelmet } from '../parts';

export function buildWardenFace(skin: number, hair: number) {
  const head = new THREE.Group();
  const radius = 0.44;
  place(head, part(geo.sph(radius, 18, 14), skin, { rim: 0xffc69e, rimAmt: 0.45 }), 0, 0, 0, 0, 0, 0, 0.93, 1.06, 1);
  place(head, part(geo.box(0.53, 0.25, 0.48, 0.075), skin, { ink: 0.013 }), 0, -0.20, 0.087);
  place(head, part(geo.sph(0.39, 14, 10), hair, { rimAmt: 0.34 }), 0, 0.075, -0.19, 0, 0, 0, 0.99, 1.02, 0.8);

  for (const side of [-1, 1]) {
    place(head, part(geo.sph(0.095, 10, 8), skin, { ink: 0.013 }), side * 0.39, -0.02, 0.05, 0, 0, 0, 0.64, 1.14, 0.70);
    for (let i = 0; i < 3; i++) {
      place(head, part(geo.sph(0.108 - i * 0.012, 8, 6), hair, { ink: 0.010 }), side * (0.33 + i * 0.018), 0.24 - i * 0.13, 0.15 - i * 0.026);
    }
    const eye = placeOnHead(head, radius, side * 0.14, 0.025, new THREE.Group(), 0.004);
    eye.rotation.z += side * 0.08;
    place(eye, part(geo.sph(0.075, 12, 8), 0x503025, { ink: 0 }), 0, 0, 0, 0, 0, 0, 1, 0.52, 0.28);
    place(eye, part(geo.sph(0.061, 10, 8), 0xffdfbf, { ink: 0 }), 0, 0.002, 0.008, 0, 0, 0, 1, 0.44, 0.23);
    place(eye, part(geo.sph(0.027, 10, 8), 0x432821, { ink: 0 }), -side * 0.009, 0.002, 0.02, 0, 0, 0, 0.82, 1, 0.48);
    place(eye, part(geo.box(0.154, 0.037, 0.022, 0.01), hair, { ink: 0 }), 0, 0.059, 0, 0, 0, side * 0.16);
  }
  place(head, part(geo.box(0.073, 0.15, 0.095, 0.024), skin, { ink: 0.008 }), 0, -0.066, 0.426, -0.26);
  place(head, part(geo.sph(0.16, 12, 8), hair, { ink: 0.012 }), 0, -0.25, 0.267, 0, 0, 0, 1.22, 0.58, 0.56);
  place(head, part(geo.box(0.16, 0.023, 0.021, 0.008), 0x4d2c22, { ink: 0 }), 0, -0.197, 0.392);
  return head;
}

export function buildWardenShield(palette: { rim: number; leather: number; field: number; glyph: number }) {
  const group = new THREE.Group();
  const plate = geo.cyl(0.56, 0.56, 0.095, 8);
  const face = geo.cyl(0.488, 0.488, 0.033, 8);
  place(group, part(plate, palette.rim, { specAmt: 0.62 }), 0, 0, 0, Math.PI / 2, Math.PI / 8);
  place(group, part(face, palette.field, { specAmt: 0.24, ink: 0 }), 0, 0, 0.057, Math.PI / 2, Math.PI / 8);
  place(group, part(geo.box(0.20, 0.32, 0.075), palette.leather, { ink: 0 }), 0, 0, -0.074);

  // Keep the insignia on its own material so the Sunbreak charge can brighten it.
  const glyph = glow(createZelligeStarGeometry(0.37, 0.133, 8, 0.045), palette.glyph, 0.95, true);
  glyph.userData.dynamic = true;
  place(group, glyph, 0, 0, 0.086);
  group.scale.set(1.12, 1.30, 1);
  return { group, glyph };
}

export function buildWardenHelmet(palette: { steel: number; bronze: number; gold: number; crimson: number; cream: number }) {
  const helmet = buildKnightHelmet(palette);
  helmet.group.scale.set(0.85, 0.78, 0.88);
  helmet.plume.scale.set(0.9, 0.8, 0.85);
  place(helmet.group, part(geo.box(0.1, 0.24, 0.07, 0.022), palette.gold, { specAmt: 0.6 }), 0, 0.02, 0.54);
  // Batch the plates while leaving the plume articulated.
  mergeStaticMeshes(helmet.group);
  helmet.group.userData.dynamic = true;
  return helmet;
}

const hoodSides = new THREE.SphereGeometry(0.52, 15, 8, 2.52, 4.39, 1.02, 0.99);

export function buildWardenHood(cloth: number, trim: number) {
  const group = new THREE.Group();
  // An open front keeps the brows and jaw clear, while a broad rear panel reads from above.
  place(group, part(geo.dome(0.542, 0.34), cloth, { rimAmt: 0.52 }), 0, -0.02, 0.008);
  place(group, part(hoodSides, cloth, { rimAmt: 0.52 }), 0, -0.014, -0.02);
  place(group, part(geo.tor(0.38, 0.057), trim, { ink: 0.014 }), 0, -0.35, -0.02, Math.PI / 2, 0, 0, 1.11, 0.95);
  mergeStaticMeshes(group);
  group.userData.dynamic = true;
  return group;
}
