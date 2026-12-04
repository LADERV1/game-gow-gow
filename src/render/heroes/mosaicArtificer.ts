import type { FxSystem } from '../fx';
import { geo, latheProfile, part, place } from '../kit';
import {
  attachPauldrons,
  buildArmAssembly,
  buildBackAstrolabeHalo,
  buildBoot,
  buildCape,
  buildChestMedallion,
  buildChibiHead,
  buildLegAssembly,
  buildPrismScepter,
  buildRoyalTurban,
} from '../parts';
import { assembleHero, heroSlashEuler, heroWorldPos, type HeroRig } from './types';

/**
 * 6. MOSAIC ARTIFICER — Architect of Living Zellige
 * Assembled cleanly from reusable parts: RoyalTurban (Goggles), PrismScepter, BackAstrolabeHalo (Zellige), Cape & Coat.
 */
export function buildMosaicArtificer(fx: FxSystem): HeroRig {
  const pal = {
    coat: 0x263f82,
    coatD: 0x172552,
    plum: 0x56246d,
    brass: 0xf4bc54,
    magenta: 0xff5fa8,
    cyan: 0x5beaff,
    skin: 0xde9f7a,
    leather: 0x452635,
    hair: 0x231530,
  };

  return assembleHero(
    {
      heroId: 'mosaic_artificer',
      accentHex: pal.magenta,
      proportions: {
        hipsY: 0.48,
        spineY: 0.2,
        chestY: 0.22,
        headY: 0.86,
        shoulderX: 0.39,
        shoulderY: 0.24,
        handY: -0.44,
        legX: 0.16,
        legY: -0.02,
        footY: -0.32,
        capeY: 0.24,
        capeZ: -0.24,
        haloY: 0.56,
        haloZ: -0.44,
      },
      animProfile: {
        attackStyle: 'cast',
        castStyle: 'prism',
        castDuration: 1.15,
        runRate: 1.05,
      },
      mountParts: (rig) => {
        const { bones } = rig;

        // Legs & brass-cuffed artisan boots
        bones.leftLeg.add(buildLegAssembly({ upper: pal.coatD, cuff: pal.brass }));
        bones.rightLeg.add(buildLegAssembly({ upper: pal.coatD, cuff: pal.brass }));
        bones.leftFoot.add(buildBoot(pal.leather, 0.35));
        bones.rightFoot.add(buildBoot(pal.leather, 0.35));

        // Tailored Maghrebi craftsman coat + brass trim + Zellige chest medallion
        const coatGeo = latheProfile(
          'artificer_coat',
          [
            [0.01, -0.52],
            [0.45, -0.5],
            [0.37, -0.22],
            [0.26, -0.02],
            [0.31, 0.24],
            [0.24, 0.36],
            [0.01, 0.38],
          ],
          22
        );
        place(bones.chest, part(coatGeo, pal.coat, { rim: pal.magenta, rimAmt: 0.55 }));
        place(bones.chest, part(geo.tor(0.445, 0.036), pal.brass, { specAmt: 0.96 }), 0, -0.49, 0, Math.PI / 2, 0, 0);
        place(bones.chest, part(geo.tor(0.285, 0.048), pal.brass, { specAmt: 0.96 }), 0, -0.05, 0, Math.PI / 2, 0, 0);
        place(bones.chest, part(geo.box(0.08, 0.56, 0.048, 0.018), pal.leather, { specAmt: 0.35, ink: 0.015 }), 0.02, 0.05, 0.25, 0, 0, -0.5);

        const medallion = buildChestMedallion(pal.brass, pal.magenta, { star3d: true });
        medallion.group.position.set(0, 0.14, 0.275);
        bones.chest.add(medallion.group);

        attachPauldrons(bones.chest, { main: pal.plum, trim: pal.brass, rim: pal.magenta, specAmt: 0.45 }, { x: 0.35, y: 0.26, radius: 0.2 });
        bones.capePivot.add(buildCape({ main: pal.plum, rim: pal.magenta }, 0.84));

        // Arms + standalone Brass Prism Scepter
        bones.rightShoulder.rotation.set(-0.82, 0, 0.34);
        bones.rightShoulder.add(buildArmAssembly({ sleeve: pal.coat, cuff: pal.brass, hand: pal.skin, cuffSpec: 0.96 }));
        const scepter = buildPrismScepter(pal);
        scepter.group.position.set(0.04, 0.08, 0.18);
        scepter.group.rotation.set(0.75, 0, -0.22);
        bones.weaponSocket.add(scepter.group);

        bones.leftShoulder.rotation.set(-0.82, 0, -0.34);
        bones.leftShoulder.add(buildArmAssembly({ sleeve: pal.coat, cuff: pal.brass, hand: pal.skin, cuffSpec: 0.96 }));

        // Head + lush dark-indigo hair + Royal Turban with proud brass jeweler's goggles!
        bones.head.add(
          buildChibiHead({
            skin: pal.skin,
            skinRim: 0xffd0ea,
            iris: pal.magenta,
            irisBoost: 1.8,
            hair: pal.hair,
            hairRim: pal.magenta,
            browTilt: 0.2,
            browAsymmetric: true,
            blush: 0xd96e8c,
            hairStyle: 'full',
          })
        );
        const turban = buildRoyalTurban({
          dome: pal.coat,
          wrap: pal.plum,
          trim: pal.brass,
          accent: pal.magenta,
          goggleLens: pal.cyan,
          style: 'artificer',
        });
        bones.head.add(turban.group);

        // Standalone Rotating 3D Zellige Astrolabe Back Halo
        const backHalo = buildBackAstrolabeHalo({
          ringColor: pal.brass,
          primaryAccent: pal.magenta,
          secondaryAccent: pal.cyan,
          radius: 0.76,
          style: 'zellige',
        });
        bones.backHaloPivot.add(backHalo.group);

        return {
          onFrame: (ctx) => {
            const lift = (ctx.attackActive ? 0.55 : 0) + (ctx.castNorm >= 0 ? Math.sin(ctx.castNorm * Math.PI) : 0);
            backHalo.outer.rotation.z = ctx.time * (0.65 + lift * 4.2);
            backHalo.tiles.forEach((tile, i) => {
              tile.rotation.z = -backHalo.outer.rotation.z * 2 + i;
            });
            scepter.prismCore.rotation.set(ctx.time * 2.2, ctx.time * 3.1, 0);
            scepter.prismCore.scale.setScalar(1 + Math.sin(ctx.time * 5) * 0.1 + lift * 0.55);
            scepter.prismRing.rotation.set(ctx.time * 2.4, ctx.time * 1.8, 0.6);
          },
          onEvent: (ev, root, fxSys) => {
            if (ev === 'cast_slash') {
              fxSys.slash({
                pos: heroWorldPos(root, 0, 1.2, 0.75),
                rot: heroSlashEuler(root, 0.35, 0),
                radius: 1.25,
                width: 0.32,
                color: pal.magenta,
                dur: 0.28,
                a0: -1.4,
                a1: 1.4,
              });
              fxSys.slash({
                pos: heroWorldPos(root, 0, 1.2, 0.75),
                rot: heroSlashEuler(root, -0.35, 0),
                radius: 1.15,
                width: 0.28,
                color: pal.cyan,
                dur: 0.28,
                a0: -1.4,
                a1: 1.4,
              });
            } else if (ev === 'cast_impact') {
              const hitPos = heroWorldPos(root, 0, 0.14, 0.9);
              fxSys.ring(hitPos, pal.magenta, 0.3, 3.2, 0.68);
              fxSys.ring(hitPos, pal.cyan, 0.2, 2.1, 0.52);
              fxSys.beam(hitPos, pal.magenta, 4.8, 0.5, 0.58);
              fxSys.flash(heroWorldPos(root, 0, 1.15, 0.9), pal.magenta, 3.0, 0.45);
              fxSys.burstVec(hitPos, pal.magenta, 40, 4.4, { up: 0.8, grav: 2.5, life: 0.82, size: 0.18 });
              fxSys.burstVec(hitPos, pal.cyan, 22, 3.5, { up: 0.7, grav: 2.0, life: 0.7, size: 0.15 });
            }
          },
        };
      },
    },
    fx
  );
}
