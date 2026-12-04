import * as THREE from 'three';
import type { FxSystem } from '../fx';
import { bentConeGeo, geo, glow, latheProfile, part, place } from '../kit';
import {
  attachPauldrons,
  buildArmAssembly,
  buildBoot,
  buildCape,
  buildJambiyaDagger,
  buildLegAssembly,
} from '../parts';
import { assembleHero, heroSlashEuler, heroWorldPos, type HeroRig } from './types';

/**
 * 3. DUNE SHADE — Violet Mirage Assassin
 * Assembled cleanly from reusable parts: twin JambiyaDaggers, assassin cowl, pauldrons, cloak & flowing ribbon scarf.
 */
export function buildDuneShade(fx: FxSystem): HeroRig {
  const pal = {
    cloth: 0x322950,
    clothD: 0x1b1630,
    violet: 0xb16bff,
    scarf: 0x7c3ff2,
    leather: 0x422b44,
    steel: 0xdbe2f2,
    gold: 0xd9ad5e,
    void: 0x090512,
  };

  return assembleHero(
    {
      heroId: 'dune_shade',
      accentHex: pal.violet,
      proportions: {
        hipsY: 0.5,
        spineY: 0.22,
        chestY: 0.24,
        headY: 0.78,
        shoulderX: 0.31,
        shoulderY: 0.18,
        handY: -0.42,
        legX: 0.16,
        legY: -0.02,
        footY: -0.34,
        capeY: 0.3,
        capeZ: -0.18,
      },
      animProfile: {
        attackStyle: 'twin',
        castStyle: 'whirlwind',
        castDuration: 1.0,
        runRate: 1.15,
      },
      mountParts: (rig) => {
        const { bones } = rig;

        // Agile assassin legs with violet leg wraps & boots
        bones.leftLeg.add(buildLegAssembly({ upper: pal.clothD, cuff: pal.gold, rim: pal.violet }));
        bones.rightLeg.add(buildLegAssembly({ upper: pal.clothD, cuff: pal.gold, rim: pal.violet }));
        bones.leftFoot.add(buildBoot(pal.leather, 0.35));
        bones.rightFoot.add(buildBoot(pal.leather, 0.35));

        // Lean assassin torso vest & cross-bandolier
        bones.spine.rotation.x = 0.16;
        const vestGeo = latheProfile(
          'shade_vest',
          [
            [0.01, -0.3],
            [0.29, -0.26],
            [0.22, -0.05],
            [0.27, 0.24],
            [0.22, 0.35],
            [0.01, 0.36],
          ],
          18
        );
        place(bones.chest, part(vestGeo, pal.cloth, { rim: pal.violet, rimAmt: 0.65 }));
        place(bones.chest, part(geo.tor(0.25, 0.048), pal.leather, { specAmt: 0.35 }), 0, -0.16, 0, Math.PI / 2, 0, 0);
        place(bones.chest, part(geo.box(0.085, 0.58, 0.045, 0.018), pal.leather, { specAmt: 0.35, ink: 0.015 }), 0.02, 0.04, 0.24, 0, 0, 0.52);
        place(bones.chest, glow(geo.oct(0.05), pal.violet, 2.2), 0.04, 0.07, 0.27);
        attachPauldrons(bones.chest, { main: pal.clothD, rim: pal.violet, specAmt: 0.35 }, { x: 0.29, y: 0.26, radius: 0.17 });

        // Cloak + high assassin cowl collar
        bones.capePivot.add(buildCape({ main: pal.clothD, rim: pal.violet }, 0.86));
        place(bones.chest, part(geo.tor(0.32, 0.1), pal.scarf, { rim: pal.violet, rimAmt: 0.65 }), 0, 0.34, 0, Math.PI / 2, 0, 0, 1.04, 1, 0.92);

        // Twin arms + reusable standalone Jambiya daggers
        bones.rightShoulder.rotation.set(-0.92, 0, 0.26);
        bones.rightShoulder.add(buildArmAssembly({ sleeve: pal.cloth, cuff: pal.leather, hand: pal.leather, rim: pal.violet, cuffSpec: 0.4 }));
        const rightDagger = buildJambiyaDagger({ blade: pal.steel, emissive: pal.violet, guard: pal.gold, grip: pal.leather }, 1);
        rightDagger.rotation.set(1.42, 0, -0.12);
        bones.weaponSocket.add(rightDagger);

        bones.leftShoulder.rotation.set(-0.92, 0, -0.26);
        bones.leftShoulder.add(buildArmAssembly({ sleeve: pal.cloth, cuff: pal.leather, hand: pal.leather, rim: pal.violet, cuffSpec: 0.4 }));
        const leftDagger = buildJambiyaDagger({ blade: pal.steel, emissive: pal.violet, guard: pal.gold, grip: pal.leather }, -1);
        leftDagger.rotation.set(1.42, 0, 0.12);
        bones.offhandSocket.add(leftDagger);

        // Seamless pointed assassin hood + void shadow + fierce inward slit eyes (\ /)
        bones.head.rotation.x = -0.12;
        place(bones.head, part(geo.sph(0.51, 26, 18), pal.cloth, { rim: pal.violet, rimAmt: 0.7 }), 0, 0.02, -0.02, 0, 0, 0, 0.96, 1, 1.04);
        place(bones.head, part(bentConeGeo(0.38, 0.84, 0, -0.45, 20, 10), pal.cloth, { rim: pal.violet, rimAmt: 0.65, ink: 0.021 }), 0, 0.24, -0.08, -0.58, 0, 0);
        place(bones.head, part(geo.sph(0.39, 20, 14), pal.void, { ink: 0, rimAmt: 0 }), 0, 0, 0.31, 0, 0, 0, 1, 0.98, 0.58);
        place(bones.head, part(geo.tor(0.395, 0.026), pal.violet, { emissive: pal.violet, ei: 0.55, ink: 0 }), 0, 0, 0.33);
        place(bones.head, part(geo.box(0.46, 0.18, 0.22, 0.06), pal.scarf, { rim: pal.violet, ink: 0.015 }), 0, -0.2, 0.34, 0.18, 0, 0);

        const eyes = [-1, 1].map((side) => {
          const eye = place(
            bones.head,
            glow(geo.box(0.155, 0.044, 0.03, 0.014), 0xdcb4ff, 2.7),
            side * 0.155,
            0.05,
            0.555,
            0,
            side * -0.18,
            side * 0.34
          );
          eye.userData.dynamic = true;
          return eye;
        });

        // Dynamic flowing 6-segment violet ribbon scarf
        const scarfSegs: THREE.Mesh[] = [];
        for (let i = 0; i < 6; i++) {
          const seg = part(geo.box(0.22 - i * 0.02, 0.045, 0.23, 0.018), i % 2 ? pal.scarf : pal.violet, {
            emissive: pal.scarf,
            ei: 0.22,
            ink: 0.015,
          });
          seg.userData.dynamic = true;
          bones.chest.add(seg);
          scarfSegs.push(seg);
        }

        return {
          onFrame: (ctx) => {
            const blink = Math.sin(ctx.time * 0.9) > 0.985 ? 0.9 : 0;
            eyes.forEach((e) => e.scale.set(1, 1 - blink, 1));

            const spd = ctx.isRun ? 7.8 : 4.0;
            const drag = ctx.isDash ? 0.06 : ctx.isRun ? 0.03 : 0;
            scarfSegs.forEach((seg, i) => {
              const k = i + 1;
              const phase = ctx.time * spd - k * 0.72;
              seg.position.set(
                Math.sin(phase * 0.7) * 0.04 * k,
                0.32 - k * 0.025 + Math.sin(phase) * 0.045 * k - drag * k,
                -0.22 - k * 0.19
              );
              seg.rotation.x = Math.cos(phase) * 0.18;
            });
          },
          onEvent: (ev, root, fxSys) => {
            if (ev === 'cast_dash') {
              fxSys.burstVec(heroWorldPos(root, 0, 0.9, 0), pal.violet, 28, 2.4, { up: 0.3, grav: 1, life: 0.6 });
              fxSys.ring(heroWorldPos(root, 0, 0.12, 0), pal.violet, 0.2, 1.4, 0.4);
            } else if (ev === 'cast_slash_1') {
              fxSys.slash({
                pos: heroWorldPos(root, 0, 1.15, 0.9),
                rot: heroSlashEuler(root, 0.75, 0),
                radius: 1.05,
                width: 0.3,
                color: 0xc99bff,
                dur: 0.24,
                a0: 0.2,
                a1: 2.7,
              });
            } else if (ev === 'cast_slash_2') {
              fxSys.slash({
                pos: heroWorldPos(root, 0, 1.15, 0.9),
                rot: heroSlashEuler(root, -0.75, 0),
                radius: 1.05,
                width: 0.3,
                color: 0xe6d0ff,
                dur: 0.24,
                a0: 0.4,
                a1: 2.9,
              });
              fxSys.flash(heroWorldPos(root, 0, 1.1, 1.0), pal.violet, 2.4, 0.35);
              fxSys.burstVec(heroWorldPos(root, 0, 1.0, 1.1), 0xd9b3ff, 38, 4.0, { up: 0.1, grav: 2, life: 0.55 });
            }
          },
        };
      },
    },
    fx
  );
}
