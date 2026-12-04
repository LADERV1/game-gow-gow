import type { FxSystem } from '../fx';
import { geo, glow, latheProfile, part, place } from '../kit';
import {
  buildArmAssembly,
  buildBoot,
  buildCape,
  buildChibiHead,
  buildDruidCrown,
  buildLegAssembly,
  buildMagicOrb,
  buildShepherdCrook,
} from '../parts';
import { assembleHero, heroWorldPos, type HeroRig } from './types';

/**
 * 5. OASIS DRUID — Shepherd of Hidden Springs
 * Assembled cleanly from reusable parts: DruidCrown, ShepherdCrook, MagicOrb (Lotus), Cape & Tunic.
 */
export function buildOasisDruid(fx: FxSystem): HeroRig {
  const pal = {
    tunic: 0x1d684f,
    tunicL: 0x2f946f,
    shawl: 0x5c3d2a,
    cream: 0xe6d4b3,
    gold: 0xf0be59,
    emerald: 0x6be888,
    lotus: 0x8ef5dc,
    skin: 0xd99972,
    hair: 0x2a1b16,
    wood: 0x69422b,
    leaf: 0x39a864,
  };

  return assembleHero(
    {
      heroId: 'oasis_druid',
      accentHex: pal.emerald,
      proportions: {
        hipsY: 0.46,
        spineY: 0.2,
        chestY: 0.22,
        headY: 0.86,
        shoulderX: 0.38,
        shoulderY: 0.24,
        handY: -0.44,
        legX: 0.16,
        legY: -0.02,
        footY: -0.32,
        capeY: 0.34,
        capeZ: -0.24,
      },
      animProfile: {
        attackStyle: 'cast',
        castStyle: 'bloom',
        castDuration: 1.15,
        runRate: 1.02,
      },
      mountParts: (rig) => {
        const { bones } = rig;

        // Legs & boots
        bones.leftLeg.add(buildLegAssembly({ upper: pal.shawl }));
        bones.rightLeg.add(buildLegAssembly({ upper: pal.shawl }));
        bones.leftFoot.add(buildBoot(pal.wood, 0.3));
        bones.rightFoot.add(buildBoot(pal.wood, 0.3));

        // Layered desert tunic + woven leather shoulder shawl
        const tunicGeo = latheProfile(
          'druid_tunic',
          [
            [0.01, -0.52],
            [0.48, -0.5],
            [0.42, -0.22],
            [0.29, 0.02],
            [0.31, 0.28],
            [0.24, 0.4],
            [0.01, 0.41],
          ],
          22
        );
        place(bones.chest, part(tunicGeo, pal.tunic, { rim: pal.emerald, rimAmt: 0.55 }));
        place(bones.chest, part(geo.tor(0.475, 0.038), pal.gold, { specAmt: 0.92 }), 0, -0.48, 0, Math.PI / 2, 0, 0);

        const shawlGeo = latheProfile(
          'druid_shawl',
          [
            [0.41, 0.1],
            [0.36, 0.28],
            [0.25, 0.42],
          ],
          18
        );
        place(bones.chest, part(shawlGeo, pal.shawl, { rim: pal.cream, rimAmt: 0.45, ink: 0.021 }), 0, -0.02, 0);
        place(bones.chest, part(geo.tor(0.28, 0.046), pal.cream, { ink: 0.015 }), 0, 0.38, 0, Math.PI / 2, 0, 0);
        place(bones.chest, part(geo.tor(0.305, 0.048), pal.gold, { specAmt: 0.95 }), 0, -0.02, 0, Math.PI / 2, 0, 0);
        const tabard = place(bones.chest, part(geo.box(0.24, 0.48, 0.055, 0.024), pal.tunicL, { rim: pal.emerald, ink: 0.015 }), 0, -0.24, 0.34, 0.16, 0, 0);
        place(tabard, part(geo.box(0.245, 0.055, 0.06, 0.018), pal.gold, { specAmt: 0.92, ink: 0.015 }), 0, -0.22, 0);
        place(bones.chest, glow(geo.oct(0.062), pal.emerald, 2.0), 0, 0.25, 0.34);

        bones.capePivot.add(buildCape({ main: pal.tunic, rim: pal.emerald }, 0.88));

        // Right arm + standalone Shepherd's Lotus Crook Staff
        bones.rightShoulder.rotation.set(-0.62, 0, 0.46);
        bones.rightShoulder.add(
          buildArmAssembly({ sleeve: pal.tunicL, cuff: pal.gold, hand: pal.skin, rim: pal.emerald, cuffSpec: 0.95 })
        );
        const crook = buildShepherdCrook(pal);
        crook.group.position.set(0.0, -0.82, 0.04);
        crook.group.rotation.set(0.54, 0, -0.4);
        bones.weaponSocket.add(crook.group);

        // Left arm + standalone floating Lotus Blossom Orb
        bones.leftShoulder.rotation.set(-0.88, 0, -0.26);
        bones.leftShoulder.add(
          buildArmAssembly({ sleeve: pal.tunicL, cuff: pal.gold, hand: pal.skin, rim: pal.emerald, cuffSpec: 0.95 })
        );
        const palmLotus = buildMagicOrb(pal.lotus, {
          radius: 0.072,
          haloSize: 0.82,
          petals: { count: 5, color: pal.emerald },
        });
        palmLotus.group.userData.dynamic = true;
        palmLotus.group.position.set(0, -0.02, 0.16);
        bones.offhandSocket.add(palmLotus.group);

        // Head + braided locks + standalone Botanical Druid Crown
        bones.head.add(
          buildChibiHead({
            skin: pal.skin,
            skinRim: 0xdfffe4,
            iris: pal.emerald,
            irisBoost: 1.7,
            hair: pal.hair,
            hairRim: pal.emerald,
            browTilt: -0.14,
            blush: 0xd4766b,
            hairStyle: 'full',
          })
        );
        [-1, 1].forEach((side) => {
          place(bones.head, part(geo.tor(0.095, 0.022), pal.gold, { specAmt: 0.95, ink: 0 }), side * 0.45, -0.18, 0.08, Math.PI / 2, 0, 0);
        });
        bones.head.add(buildDruidCrown(pal));

        return {
          onFrame: (ctx) => {
            const lift = (ctx.attackActive ? 0.55 : 0) + (ctx.castNorm >= 0 ? Math.sin(ctx.castNorm * Math.PI) : 0);
            crook.crystal.rotation.y = ctx.time * (2.2 + lift * 4.0);
            const pulse = 1 + Math.sin(ctx.time * 4.2) * 0.09 + lift * 0.42;
            crook.crystal.scale.set(0.85 * pulse, 1.32 * pulse, 0.85 * pulse);
            crook.crystalHalo.scale.setScalar(1.4 * pulse + lift * 0.65);

            crook.petals.forEach((p, i) => {
              const a = ctx.time * (1.8 + lift * 2.8) + (i / 3) * Math.PI * 2;
              p.position.set(Math.cos(a) * 0.3, Math.sin(a * 1.5) * 0.1, Math.sin(a) * 0.3);
              p.rotation.y = -a;
            });
            palmLotus.group.rotation.y = ctx.time * 1.6;
          },
          onEvent: (ev, root, fxSys) => {
            if (ev === 'cast_impact') {
              const hitPos = heroWorldPos(root, 0, 0.12, 0.5);
              fxSys.ring(hitPos, pal.emerald, 0.3, 3.2, 0.72);
              fxSys.ring(hitPos, pal.lotus, 0.15, 2.0, 0.55);
              fxSys.beam(hitPos, pal.emerald, 4.6, 0.55, 0.65);
              fxSys.flash(heroWorldPos(root, 0, 1.2, 0.5), pal.emerald, 2.8, 0.45);
              fxSys.burstVec(hitPos, pal.emerald, 44, 3.8, { up: 1.0, grav: 1.8, life: 0.9, size: 0.18 });
              fxSys.burstVec(hitPos, 0xffd87a, 18, 2.8, { up: 0.8, grav: 1.2, life: 0.75, size: 0.14 });
            }
          },
        };
      },
    },
    fx
  );
}
