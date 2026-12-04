import * as THREE from 'three';
import type { FxSystem } from '../fx';
import { geo, groupAt, latheProfile, part, place } from '../kit';
import {
  attachPauldrons,
  buildArmAssembly,
  buildBoot,
  buildCape,
  buildChestMedallion,
  buildChibiHead,
  buildKnightHelmet,
  buildLegAssembly,
  buildShamshirSword,
  buildZelligeShield,
} from '../parts';
import { assembleHero, heroSlashEuler, heroWorldPos, type HeroRig } from './types';

/**
 * 1. SAND WARDEN — Sun-Forged Maghrebi Knight
 * Assembled cleanly from reusable parts: KnightHelmet, ShamshirSword, ZelligeShield, Cape & Pauldrons.
 */
export function buildSandWarden(fx: FxSystem): HeroRig {
  const pal = {
    steel: 0xc2c8dc,
    steelL: 0xecf1fa,
    bronze: 0xc28342,
    gold: 0xf7c35c,
    teal: 0x1c948b,
    tealD: 0x116663,
    skin: 0xde9f7c,
    hair: 0x2a1812,
    leather: 0x4e2f23,
    crimson: 0xc93832,
    cream: 0xf7ecd9,
  };

  return assembleHero(
    {
      heroId: 'sand_warden',
      accentHex: 0xffc247,
      proportions: {
        hipsY: 0.48,
        spineY: 0.18,
        chestY: 0.24,
        headY: 0.86,
        shoulderX: 0.43,
        shoulderY: 0.2,
        handY: -0.43,
        legX: 0.17,
        legY: -0.02,
        footY: -0.32,
        capeY: 0.3,
        capeZ: -0.27,
      },
      animProfile: {
        attackStyle: 'melee',
        castStyle: 'slam',
        castDuration: 1.15,
        runRate: 1.0,
      },
      mountParts: (rig) => {
        const { bones } = rig;

        // Legs & boots
        bones.leftLeg.add(buildLegAssembly({ upper: pal.bronze, cuff: pal.gold, specAmt: 0.72 }));
        bones.rightLeg.add(buildLegAssembly({ upper: pal.bronze, cuff: pal.gold, specAmt: 0.72 }));
        bones.leftFoot.add(buildBoot(pal.leather, 0.35));
        bones.rightFoot.add(buildBoot(pal.leather, 0.35));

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
          20
        );
        place(bones.chest, part(cuirassGeo, pal.bronze, { specAmt: 0.78, specPow: 28, rimAmt: 0.7 }));
        place(bones.chest, part(geo.tor(0.285, 0.052), pal.gold, { specAmt: 0.95, specPow: 34 }), 0, -0.14, 0, Math.PI / 2, 0, 0);
        place(bones.chest, part(geo.box(0.16, 0.14, 0.08, 0.025), pal.gold, { specAmt: 0.95, ink: 0.015 }), 0, -0.14, 0.28);

        const tabard = groupAt(bones.spine, 0, 0.08, 0.27);
        place(tabard, part(geo.box(0.32, 0.44, 0.065, 0.028), pal.teal, { rim: pal.gold, ink: 0.021 }), 0, -0.2, 0.01, 0.12, 0, 0);
        place(tabard, part(geo.box(0.33, 0.065, 0.072, 0.02), pal.gold, { specAmt: 0.95, ink: 0.015 }), 0, -0.4, 0.035, 0.12, 0, 0);

        const { group: medallion, star: chestStar } = buildChestMedallion(pal.gold, 0xffe9a8, { uniqueStarMat: true });
        medallion.position.set(0, 0.15, 0.295);
        bones.chest.add(medallion);

        place(bones.chest, part(geo.tor(0.29, 0.078), pal.crimson, { rim: pal.gold, rimAmt: 0.55 }), 0, 0.36, 0, Math.PI / 2, 0, 0, 1.05, 1, 0.88);
        place(bones.chest, part(geo.tor(0.31, 0.024), pal.gold, { specAmt: 0.95, ink: 0 }), 0, 0.33, 0.01, Math.PI / 2, 0, 0);

        attachPauldrons(bones.chest, { main: pal.bronze, trim: pal.gold, specAmt: 0.82 }, { x: 0.38, y: 0.26, radius: 0.24 });
        bones.capePivot.add(buildCape({ main: pal.tealD, trim: pal.gold }, 0.94));

        // Right arm + standalone Shamshir Sword
        bones.rightShoulder.rotation.set(-0.98, 0, 0.28);
        bones.rightShoulder.add(
          buildArmAssembly({ sleeve: pal.steel, cuff: pal.bronze, hand: pal.leather, sleeveSpec: 0.85, cuffSpec: 0.8 })
        );
        bones.weaponSocket.rotation.x = 1.25;
        const sword = buildShamshirSword(
          { blade: pal.steelL, guard: pal.gold, grip: pal.leather },
          { uniqueBladeMat: true }
        );
        bones.weaponSocket.add(sword.group);

        // Left arm + standalone Zellige Sun Shield
        bones.leftShoulder.rotation.set(-0.72, 0, -0.34);
        bones.leftShoulder.add(
          buildArmAssembly({ sleeve: pal.steel, cuff: pal.bronze, hand: pal.leather, sleeveSpec: 0.85, cuffSpec: 0.8 })
        );
        const shield = buildZelligeShield({ rim: pal.gold, body: pal.bronze, field: pal.tealD, star: 0xffc855 });
        shield.position.set(-0.18, 0.18, 0.26);
        shield.rotation.set(0.68, -0.34, 0.16);
        bones.offhandSocket.add(shield);

        // Head + standalone Maghrebi Knight Helmet & dynamic plume
        bones.head.add(
          buildChibiHead({
            skin: pal.skin,
            skinRim: 0xffd6a8,
            iris: 0xd98a36,
            irisBoost: 1.35,
            hair: pal.hair,
            browTilt: 0.24,
            hairStyle: 'under_helmet',
          })
        );
        const helmet = buildKnightHelmet(pal);
        const oasisHelmet = buildKnightHelmet({ ...pal, steel: 0x449a92, crimson: 0xf4d48a });
        for (const gear of [helmet, oasisHelmet]) {
          // Keep each accessory separate from the batched face geometry.
          gear.group.userData.dynamic = true;
          bones.head.add(gear.group);
        }
        oasisHelmet.group.visible = false;

        const starTint = new THREE.Color(0xffe2a0);
        return {
          setHeadgear: (choice) => {
            helmet.group.visible = choice === 'sun-helm';
            oasisHelmet.group.visible = choice === 'oasis-helm';
          },
          onFrame: (ctx) => {
            const sway = ctx.plumeSpring + Math.sin(ctx.time * 2.6) * 0.06;
            helmet.plume.rotation.x = sway;
            oasisHelmet.plume.rotation.x = sway;
            const energyBoost = (ctx.attackActive ? 0.8 : 0) + (ctx.castNorm >= 0.26 && ctx.castNorm <= 0.56 ? 0.95 : 0);
            (chestStar.material as THREE.MeshBasicMaterial).color
              .copy(starTint)
              .multiplyScalar(1.6 + Math.sin(ctx.time * 3) * 0.35 + energyBoost);
            (sword.bladeMesh.material as THREE.MeshToonMaterial).emissiveIntensity = 0.15 + energyBoost;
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
              fxSys.ring(hitPos, 0xffc247, 0.4, 3.0, 0.7);
              fxSys.ring(hitPos, 0xffe9a8, 0.2, 1.7, 0.5);
              fxSys.flash(heroWorldPos(root, 0, 0.9, 1.0), 0xffc247, 2.4, 0.4);
              fxSys.burstVec(hitPos, 0xffd27a, 44, 3.6, { up: 0.5, grav: 5, life: 0.8 });
            }
          },
        };
      },
    },
    fx
  );
}
