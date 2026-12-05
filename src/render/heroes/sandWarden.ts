import * as THREE from 'three';
import type { WardenOutfit } from '../../data/types';
import type { FxSystem } from '../fx';
import { geo, groupAt, latheProfile, part, place } from '../kit';
import {
  attachPauldrons,
  buildArmAssembly,
  buildBoot,
  buildCape,
  buildChestMedallion,
  buildLegAssembly,
  buildShamshirSword,
} from '../parts';
import { buildWardenFace, buildWardenHelmet, buildWardenHood, buildWardenShield } from './wardenParts';
import { assembleHero, heroSlashEuler, heroWorldPos, type HeroRig } from './types';

/**
 * 1. SAND WARDEN — Sun-Forged Maghrebi Knight
 * Assembled cleanly from reusable parts: KnightHelmet, ShamshirSword, ZelligeShield, Cape & Pauldrons.
 */
export function buildSandWarden(fx: FxSystem, outfit: WardenOutfit = 'sun-forged'): HeroRig {
  const saltRoad = outfit === 'salt-road';
  const pal = {
    steel: saltRoad ? 0x959eab : 0xaa7741,
    steelL: saltRoad ? 0xceebed : 0xd4d6d6,
    bronze: saltRoad ? 0x625666 : 0x754827,
    gold: saltRoad ? 0xbac6c6 : 0xdca654,
    field: saltRoad ? 0x673146 : 0x286a64,
    cape: saltRoad ? 0x74324d : 0x342f56,
    sleeve: saltRoad ? 0xaaa5b5 : 0x38304c,
    skin: 0xbe8156,
    hair: 0x261816,
    leather: 0x4c3025,
    crimson: saltRoad ? 0x347078 : 0x963c29,
    cream: saltRoad ? 0xb2c5cc : 0xe4cba5,
    glyph: saltRoad ? 0xdbfbff : 0xffd182,
  };

  return assembleHero(
    {
      heroId: 'sand_warden',
      accentHex: 0xffc247,
      proportions: {
        hipsY: 0.86,
        spineY: 0.18,
        chestY: 0.27,
        headY: 0.61,
        shoulderX: 0.49,
        shoulderY: 0.24,
        handY: -0.57,
        legX: 0.21,
        legY: -0.04,
        footY: -0.67,
        capeY: 0.3,
        capeZ: -0.27,
      },
      animProfile: {
        attackStyle: 'melee',
        dashStyle: 'shield',
        castStyle: 'slam',
        castDuration: 0.93,
        runRate: 1.0,
      },
      mountParts: (rig) => {
        const { bones } = rig;

        // Legs & boots
        for (const side of [-1, 1]) {
          const leg = side < 0 ? bones.leftLeg : bones.rightLeg;
          const foot = side < 0 ? bones.leftFoot : bones.rightFoot;
          const trousers = buildLegAssembly({ upper: pal.sleeve, specAmt: 0.12 });
          trousers.scale.set(1.34, 1.9, 1.23);
          leg.add(trousers);
          place(leg, part(geo.cyl(0.128, 0.095, 0.32, 9), pal.leather, { specAmt: 0.2, ink: 0.012 }), 0, -0.5, 0.01);
          for (let wrap = 0; wrap < 3; wrap++) {
            place(leg, part(geo.tor(0.112 - wrap * 0.005, 0.023), pal.cream, { ink: 0 }), 0, -0.44 - wrap * 0.065, 0.015, Math.PI / 2, 0, side * 0.22);
          }
          foot.add(buildBoot(pal.leather, 0.2));
        }

        // Sculpted breastplate, belt, crimson keffiyeh scarf & war-tabard
        const cuirassGeo = latheProfile(
          'warden_cuirass',
          [
            [0.01, -0.34],
            [0.27, -0.31],
            [0.24, -0.1],
            [0.32, 0.2],
            [0.25, 0.36],
            [0.01, 0.38],
          ],
          14
        );
        place(bones.chest, part(cuirassGeo, pal.bronze, { specAmt: 0.22, specPow: 24, rimAmt: 0.48, ink: 0.014 }), 0, -0.025, 0, 0, 0, 0, 1.20, 1.13, 0.91);
        place(bones.chest, part(geo.tor(0.285, 0.052), pal.gold, { specAmt: 0.95, specPow: 34 }), 0, -0.14, 0, Math.PI / 2, 0, 0);
        place(bones.chest, part(geo.box(0.16, 0.14, 0.08, 0.025), pal.gold, { specAmt: 0.95, ink: 0.015 }), 0, -0.14, 0.28);

        const tabard = groupAt(bones.spine, 0, 0.08, 0.27);
        place(tabard, part(geo.box(0.32, 0.44, 0.065, 0.028), pal.crimson, { rim: pal.gold, ink: 0.018 }), 0, -0.2, 0.01, 0.12, 0, 0);
        place(tabard, part(geo.box(0.33, 0.065, 0.072, 0.02), pal.gold, { specAmt: 0.95, ink: 0.015 }), 0, -0.4, 0.035, 0.12, 0, 0);

        const { group: medallion, star: chestStar } = buildChestMedallion(pal.gold, pal.glyph, { uniqueStarMat: true });
        medallion.position.set(0, 0.15, 0.295);
        bones.chest.add(medallion);

        place(bones.chest, part(geo.tor(0.30, 0.084), pal.cream, { rim: pal.cream, rimAmt: 0.5 }), 0, 0.36, 0.02, Math.PI / 2, -0.08, 0.12, 1.13, 1, 0.86);
        place(bones.chest, part(geo.box(0.15, 0.54, 0.045, 0.018), pal.leather, { specAmt: 0.22 }), -0.13, 0.06, 0.297, 0, 0, -0.58);
        place(bones.chest, part(geo.tor(0.31, 0.024), pal.gold, { specAmt: 0.95, ink: 0 }), 0, 0.33, 0.01, Math.PI / 2, 0, 0);

        attachPauldrons(bones.chest, { main: pal.bronze, trim: pal.gold, specAmt: 0.82 }, { x: 0.38, y: 0.26, radius: 0.24 });
        bones.capePivot.add(buildCape({ main: pal.cape, trim: pal.cream }, 0.98));

        // Right arm + standalone Shamshir Sword
        bones.rightShoulder.rotation.set(-0.30, 0, 0.27);
        const rightArm = buildArmAssembly({ sleeve: pal.sleeve, cuff: pal.bronze, hand: pal.leather, sleeveSpec: 0.25, cuffSpec: 0.56 });
        rightArm.scale.set(1.14, 1.30, 1.13);
        bones.rightShoulder.add(rightArm);
        bones.weaponSocket.rotation.set(1.93, -0.14, -0.34);
        const sword = buildShamshirSword(
          { blade: pal.steelL, guard: pal.gold, grip: pal.leather },
          { uniqueBladeMat: true, len: 1.3, width: 0.26, curve: 0.38 }
        );
        bones.weaponSocket.add(sword.group);

        // Left arm + standalone Zellige Sun Shield
        bones.leftShoulder.rotation.set(-0.64, 0, -0.25);
        const leftArm = buildArmAssembly({ sleeve: pal.sleeve, cuff: pal.bronze, hand: pal.leather, sleeveSpec: 0.25, cuffSpec: 0.56 });
        leftArm.scale.set(1.14, 1.30, 1.13);
        bones.leftShoulder.add(leftArm);
        const shield = buildWardenShield({ rim: pal.gold, leather: pal.leather, field: pal.field, glyph: pal.glyph });
        shield.group.position.set(-0.22, 0.17, 0.30);
        shield.group.rotation.set(0.68, -0.30, 0.10);
        shield.group.scale.multiplyScalar(0.88);
        bones.offhandSocket.add(shield.group);

        // Head + standalone Maghrebi Knight Helmet & dynamic plume
        const head = new THREE.Group();
        head.scale.setScalar(0.69);
        bones.head.add(head);
        head.add(buildWardenFace(pal.skin, pal.hair));
        const helmet = buildWardenHelmet(pal);
        const oasisHelmet = buildWardenHelmet({ ...pal, steel: 0x448880, crimson: 0xcaaf70 });
        const hood = buildWardenHood(pal.cream, pal.cape);
        head.add(helmet.group, oasisHelmet.group, hood);
        oasisHelmet.group.visible = false;
        hood.visible = false;

        const starTint = new THREE.Color(pal.glyph);
        const shieldMaterial = shield.glyph.material as THREE.MeshBasicMaterial;
        return {
          setHeadgear: (choice) => {
            helmet.group.visible = choice === 'sun-helm';
            oasisHelmet.group.visible = choice === 'oasis-helm';
            hood.visible = choice === 'desert-hood';
          },
          onFrame: (ctx) => {
            const sway = ctx.plumeSpring + Math.sin(ctx.time * 2.6) * 0.06;
            helmet.plume.rotation.x = sway;
            oasisHelmet.plume.rotation.x = sway;
            const energyBoost = (ctx.attackActive ? 0.8 : 0) + (ctx.castNorm >= 0.26 && ctx.castNorm <= 0.56 ? 0.95 : 0);
            (chestStar.material as THREE.MeshBasicMaterial).color
              .copy(starTint)
              .multiplyScalar(1.6 + Math.sin(ctx.time * 3) * 0.35 + energyBoost);
            (sword.bladeMesh.material as THREE.MeshToonMaterial).emissiveIntensity = 0.12 + energyBoost * 0.6;
            const shieldPower = ctx.castNorm > 0 ? 0.88 + 1.1 * Math.sin(Math.PI * ctx.castNorm) : ctx.isDash ? 1.12 : 0.77;
            shieldMaterial.color.copy(starTint).multiplyScalar(shieldPower);
          },
          onEvent: (ev, root, fxSys) => {
            if (ev === 'cast_slash') {
              fxSys.slash({
                pos: heroWorldPos(root, 0, 1.45, 0.75),
                rot: heroSlashEuler(root, -0.55, 0),
                radius: 1.25,
                width: 0.36,
                color: 0xffd06a,
                dur: 0.3,
                a0: 0.1,
                a1: 2.9,
              });
            } else if (ev === 'cast_impact') {
              const hitPos = heroWorldPos(root, 0, 0.12, 1.0);
              fxSys.ring(hitPos, pal.glyph, 0.45, 3.2, 0.44);
              fxSys.ring(hitPos, pal.cream, 0.17, 1.7, 0.30);
              fxSys.burstVec(hitPos, pal.glyph, 26, 4.4, { up: 0.64, grav: 5.6, life: 0.48 });
            }
          },
        };
      },
    },
    fx
  );
}
