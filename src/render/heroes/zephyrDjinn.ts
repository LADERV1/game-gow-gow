import type { FxSystem } from '../fx';
import { createZelligeStarGeometry, geo, glow, latheProfile, part, place } from '../kit';
import {
  attachPauldrons,
  buildArmAssembly,
  buildBackAstrolabeHalo,
  buildChibiHead,
  buildGenieLamp,
  buildMagicOrb,
  buildRoyalTurban,
} from '../parts';
import { assembleHero, heroWorldPos, type HeroRig } from './types';

/**
 * 4. ZEPHYR DJINN — Sovereign of the Brass Lamp
 * Assembled cleanly from reusable parts: RoyalTurban, GenieLamp, BackAstrolabeHalo, MagicOrb & tapered vapor tail.
 */
export function buildZephyrDjinn(fx: FxSystem): HeroRig {
  const pal = {
    skin: 0x3ac0e2,
    gold: 0xf7c34c,
    hair: 0xf0f8ff,
    turban: 0x5c2b9e,
    turbanL: 0x7e48cf,
    sash: 0xd93c64,
    cyan: 0x45ebff,
    lamp: 0xeeae40,
  };

  return assembleHero(
    {
      heroId: 'zephyr_djinn',
      accentHex: pal.cyan,
      proportions: {
        hipsY: 0.92,
        spineY: 0.08,
        chestY: 0.14,
        headY: 0.86,
        shoulderX: 0.42,
        shoulderY: 0.34,
        handY: -0.45,
        haloY: 0.52,
        haloZ: -0.44,
      },
      animProfile: {
        hovers: true,
        attackStyle: 'djinn',
        castStyle: 'channel',
        castDuration: 1.25,
        runRate: 1.0,
      },
      mountParts: (rig) => {
        const { bones } = rig;

        // Tapered Djinn vapor tail + spinning cyan wind rings
        const tailGeo = latheProfile(
          'djinn_vapor_tail',
          [
            [0.01, -0.96],
            [0.08, -0.82],
            [0.18, -0.58],
            [0.31, -0.3],
            [0.37, -0.06],
            [0.34, 0.12],
            [0.26, 0.26],
          ],
          22
        );
        place(bones.tailPivot, part(tailGeo, pal.turbanL, { rim: pal.cyan, rimAmt: 0.78, ink: 0.021 }));
        const windBands = [0, 1].map((idx) => {
          const r = 0.28 - idx * 0.09;
          const b = glow(geo.tor(r, 0.022), pal.cyan, 1.85);
          b.userData.dynamic = true;
          b.position.y = -0.32 - idx * 0.28;
          b.rotation.set(Math.PI / 2 + (idx === 0 ? 0.22 : -0.22), 0, 0);
          bones.tailPivot.add(b);
          return b;
        });

        // Standalone Hovering Brass Genie Lamp beside tail
        const lampAsset = buildGenieLamp(pal);
        lampAsset.group.userData.dynamic = true;
        lampAsset.group.position.set(0.48, -0.62, 0.22);
        bones.hips.add(lampAsset.group);

        // Heroic cerulean torso + royal sash + engraved gold collar + chest star
        const chestGeo = latheProfile(
          'djinn_chest',
          [
            [0.01, -0.08],
            [0.26, -0.05],
            [0.24, 0.08],
            [0.34, 0.32],
            [0.26, 0.44],
            [0.01, 0.45],
          ],
          20
        );
        place(bones.chest, part(chestGeo, pal.skin, { rim: 0xc2f6ff, rimAmt: 0.62 }));
        place(bones.chest, part(geo.tor(0.32, 0.068), pal.sash, { rim: pal.gold }), 0, -0.02, 0, Math.PI / 2, 0, 0);
        place(bones.chest, part(geo.tor(0.33, 0.026), pal.gold, { specAmt: 0.96, ink: 0.015 }), 0, 0.03, 0, Math.PI / 2, 0, 0);
        place(bones.chest, part(geo.tor(0.285, 0.044), pal.gold, { specAmt: 0.96, specPow: 36 }), 0, 0.4, 0, Math.PI / 2, 0, 0, 1.05, 1, 0.92);
        place(bones.chest, glow(createZelligeStarGeometry(0.078, 0.042, 8, 0.02), pal.cyan, 2.1), 0, 0.28, 0.315);
        attachPauldrons(bones.chest, { main: pal.gold, specAmt: 0.96 }, { x: 0.38, y: 0.36, radius: 0.18 });

        // Arms + gold bracers + floating storm orb
        bones.rightShoulder.rotation.set(-0.2, 0, 0.48);
        bones.rightShoulder.add(
          buildArmAssembly({ sleeve: pal.skin, cuff: pal.gold, hand: pal.skin, rim: 0xc2f6ff, cuffSpec: 0.98 })
        );
        bones.leftShoulder.rotation.set(-0.56, 0, -0.45);
        bones.leftShoulder.add(
          buildArmAssembly({ sleeve: pal.skin, cuff: pal.gold, hand: pal.skin, rim: 0xc2f6ff, cuffSpec: 0.98 })
        );
        const stormOrb = buildMagicOrb(pal.cyan, { radius: 0.105, haloSize: 0.95 });
        stormOrb.group.position.set(-0.08, -0.02, 0.18);
        bones.offhandSocket.add(stormOrb.group);

        // Head + cyan irises + gold earrings + Royal Maghrebi Turban
        bones.head.add(
          buildChibiHead({
            radius: 0.485,
            skin: pal.skin,
            skinRim: 0xc8f8ff,
            eyeDark: 0x0b1829,
            iris: 0x3ae0ff,
            irisBoost: 1.65,
            hair: pal.hair,
            hairRim: pal.cyan,
            browTilt: 0.28,
            mouthColor: 0x0f3b52,
            hairStyle: 'sideburns_goatee',
          })
        );
        [-1, 1].forEach((side) => {
          place(bones.head, part(geo.tor(0.068, 0.02), pal.gold, { specAmt: 0.96, ink: 0.015 }), side * 0.49, -0.08, 0.02, 0, Math.PI / 2, 0);
        });
        const turban = buildRoyalTurban({
          dome: pal.turban,
          wrap: pal.turbanL,
          trim: pal.gold,
          accent: pal.cyan,
          plumeColor: pal.hair,
          style: 'djinn',
        });
        bones.head.add(turban.group);

        // Standalone Celestial Back Astrolabe Halo (framed cleanly behind shoulders!)
        const backHalo = buildBackAstrolabeHalo({
          ringColor: pal.gold,
          primaryAccent: pal.cyan,
          radius: 0.84,
          style: 'celestial',
        });
        bones.backHaloPivot.add(backHalo.group);

        return {
          onFrame: (ctx) => {
            const lift = (ctx.attackActive ? 0.6 : 0) + (ctx.castNorm >= 0 ? Math.sin(ctx.castNorm * Math.PI) : 0);
            windBands[0].rotation.z = ctx.time * 2.4;
            windBands[1].rotation.z = -ctx.time * 3.1;

            lampAsset.group.position.set(
              0.48 + Math.sin(ctx.time * 1.8) * 0.06,
              -0.62 + Math.sin(ctx.time * 2.3 + 1.0) * 0.07,
              0.22 - (ctx.isRun ? 0.2 : 0)
            );
            lampAsset.group.rotation.y = -0.35 + Math.sin(ctx.time * 1.4) * 0.15;
            lampAsset.group.rotation.z = Math.sin(ctx.time * 2.0) * 0.08;
            lampAsset.lampGlow.material.opacity = 0.55 + Math.sin(ctx.time * 3.2) * 0.18 + lift * 0.28;

            if (turban.plume) {
              turban.plume.rotation.z = Math.sin(ctx.time * 2.8) * 0.1;
              turban.plume.rotation.x = ctx.plumeSpring * 0.6;
            }
            stormOrb.core.scale.setScalar(1 + Math.sin(ctx.time * 6) * 0.1 + lift * 0.65);

            const spinBoost = lift * 3.5 + (ctx.isRun ? 1.4 : 0);
            backHalo.outer.rotation.z = ctx.time * (0.7 + spinBoost);
            if (backHalo.inner) backHalo.inner.rotation.z = -ctx.time * (1.2 + spinBoost);
          },
          onEvent: (ev, root, fxSys) => {
            if (ev === 'cast_impact') {
              const hitPos = heroWorldPos(root, 0, 0.12, 0.6);
              fxSys.ring(hitPos, pal.cyan, 0.3, 3.2, 0.7);
              fxSys.ring(hitPos, 0xffffff, 0.15, 1.8, 0.5);
              fxSys.beam(hitPos, pal.cyan, 5.2, 0.6, 0.6);
              fxSys.flash(heroWorldPos(root, 0, 1.4, 0.6), pal.cyan, 3.4, 0.45);
              fxSys.burstVec(hitPos, 0x9ff4ff, 56, 4.6, { up: 1.2, grav: -1, life: 0.9 });
            } else if (ev === 'cast_vortex') {
              const hitPos = heroWorldPos(root, 0, 0.12, 0.6);
              fxSys.emitter(0.85, (u) => {
                for (let k = 0; k < 3; k++) {
                  const a = u * 22 + k * 2.1;
                  const r = 0.4 + u * 2.0 + Math.random() * 0.15;
                  fxSys.emit(
                    hitPos.x + Math.cos(a) * r,
                    hitPos.y + 0.1 + u * 3 * Math.random(),
                    hitPos.z + Math.sin(a) * r,
                    -Math.sin(a) * 2.8,
                    1.2,
                    Math.cos(a) * 2.8,
                    pal.cyan,
                    0.15,
                    0.7,
                    -0.3,
                    0.4
                  );
                }
              });
            }
          },
        };
      },
    },
    fx
  );
}
