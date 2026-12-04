import * as THREE from 'three';
import type { FxSystem } from '../fx';
import { bentConeGeo, createZelligeStarGeometry, geo, glow, groupAt, latheProfile, part, place } from '../kit';
import { buildArmAssembly, buildBoot, buildChibiHead, buildEmberStaff, buildMagicOrb } from '../parts';
import { assembleHero, heroWorldForward, heroWorldPos, type HeroRig } from './types';

/**
 * 2. EMBER MAGE — Crimson Desert Pyromancer
 * Assembled cleanly from reusable parts: ChibiHead, Curved Wizard Hat, Bell Sleeves, EmberStaff & MagicOrb.
 */
export function buildEmberMage(fx: FxSystem): HeroRig {
  const pal = {
    robe: 0xa6263e,
    robeD: 0x6e1830,
    gold: 0xf5be62,
    skin: 0xd99a72,
    hat: 0x7c1d38,
    ember: 0xff6e2b,
    wood: 0x4e2d1e,
    hair: 0x331618,
  };

  return assembleHero(
    {
      heroId: 'ember_mage',
      accentHex: pal.ember,
      proportions: {
        hipsY: 0.42,
        spineY: 0.22,
        chestY: 0.34,
        headY: 0.74,
        shoulderX: 0.35,
        shoulderY: 0.24,
        handY: -0.48,
        legX: 0.17,
        legY: -0.12,
        footY: -0.22,
        capeY: 0.26,
        capeZ: -0.24,
      },
      animProfile: {
        attackStyle: 'cast',
        castStyle: 'sky_burst',
        castDuration: 1.1,
        runRate: 1.05,
      },
      mountParts: (rig) => {
        const { bones } = rig;

        // Shoes peeking beneath kaftan
        bones.leftFoot.add(buildBoot(pal.wood, 0.3));
        bones.rightFoot.add(buildBoot(pal.wood, 0.3));
        bones.leftFoot.position.z = 0.26;
        bones.rightFoot.position.z = 0.26;

        // Hourglass Maghrebi kaftan + flared shoulder mantle
        const kaftanGeo = latheProfile(
          'mage_kaftan',
          [
            [0.01, -0.39],
            [0.58, -0.38],
            [0.52, -0.17],
            [0.37, 0.2],
            [0.26, 0.46],
            [0.3, 0.7],
            [0.24, 0.86],
            [0.01, 0.87],
          ],
          24
        );
        place(bones.spine, part(kaftanGeo, pal.robe, { rim: pal.ember, rimAmt: 0.6 }), 0, -0.22, 0);
        place(bones.spine, part(geo.tor(0.57, 0.042), pal.gold, { specAmt: 0.95, specPow: 34 }), 0, -0.58, 0, Math.PI / 2, 0, 0);

        const mantleGeo = latheProfile(
          'mage_mantle',
          [
            [0.44, 0.02],
            [0.36, 0.2],
            [0.25, 0.34],
          ],
          20
        );
        place(bones.chest, part(mantleGeo, pal.robeD, { rim: pal.gold, rimAmt: 0.55, ink: 0.021 }), 0, -0.02, 0);
        place(bones.chest, part(geo.tor(0.28, 0.055), pal.gold, { specAmt: 0.95, specPow: 36 }), 0, 0.3, 0, Math.PI / 2, 0, 0);
        place(bones.spine, part(geo.tor(0.29, 0.046), pal.gold, { specAmt: 0.95, specPow: 34 }), 0, 0.24, 0, Math.PI / 2, 0, 0);

        const stole = place(bones.spine, part(geo.box(0.16, 0.5, 0.045, 0.018), pal.robeD, { ink: 0.015 }), 0.04, -0.02, 0.38, 0.16, 0, 0);
        place(stole, part(geo.box(0.165, 0.065, 0.052, 0.016), pal.gold, { specAmt: 0.95, ink: 0.015 }), 0, -0.23, 0);
        place(bones.chest, glow(createZelligeStarGeometry(0.085, 0.045, 8, 0.025), pal.ember, 2.0), 0, 0.14, 0.34);

        // Bell-sleeved arms
        bones.rightShoulder.rotation.set(-0.62, 0, 0.52);
        bones.rightShoulder.add(
          buildArmAssembly({ sleeve: pal.robeD, cuff: pal.gold, hand: pal.skin, rim: pal.ember, bellSleeve: true })
        );
        bones.leftShoulder.rotation.set(-0.88, 0, -0.26);
        bones.leftShoulder.add(
          buildArmAssembly({ sleeve: pal.robeD, cuff: pal.gold, hand: pal.skin, rim: pal.ember, bellSleeve: true })
        );

        // Standalone Ember Brazier Staff mounted in right weaponSocket
        const staff = buildEmberStaff(pal);
        staff.group.position.set(0.0, -0.82, 0.04);
        staff.group.rotation.set(0.55, 0, -0.45);
        bones.weaponSocket.add(staff.group);

        // Standalone Floating Flame Orb in left offhandSocket
        const palmFlame = buildMagicOrb(pal.ember, { radius: 0.075, haloSize: 0.68, scaleY: 1.45 });
        palmFlame.group.position.set(0, -0.04, 0.16);
        bones.offhandSocket.add(palmFlame.group);

        // Expressive head + hair framing + curved seamless wizard hat
        bones.head.add(
          buildChibiHead({
            skin: pal.skin,
            skinRim: 0xffcf80,
            iris: pal.ember,
            irisBoost: 1.75,
            hair: pal.hair,
            hairRim: pal.ember,
            browTilt: -0.14,
            blush: 0xd46d66,
            hairStyle: 'full',
          })
        );

        const hat = groupAt(bones.head, 0, 0.27, -0.02);
        hat.rotation.set(-0.08, 0, -0.05);
        const brimGeo = latheProfile(
          'mage_brim',
          [
            [0.42, 0.03],
            [0.64, -0.02],
            [0.84, 0.04],
            [0.86, 0.08],
            [0.66, 0.04],
            [0.42, 0.09],
          ],
          28
        );
        place(hat, part(brimGeo, pal.hat, { rim: pal.ember, rimAmt: 0.55 }));
        place(hat, part(geo.tor(0.84, 0.024), pal.gold, { specAmt: 0.95, ink: 0.015 }), 0, 0.065, 0, Math.PI / 2, 0, 0);
        const hatSpire = groupAt(hat, 0, 0.06, 0);
        hatSpire.userData.dynamic = true;
        place(hatSpire, part(bentConeGeo(0.44, 1.18, 0.34, -0.26, 22, 12), pal.hat, { rim: pal.ember, rimAmt: 0.55 }));
        place(hat, part(geo.tor(0.435, 0.046), pal.gold, { specAmt: 0.95, specPow: 34 }), 0, 0.1, 0, Math.PI / 2, 0, 0);
        place(hat, part(geo.cyl(0.085, 0.085, 0.04, 14), pal.gold, { specAmt: 0.95, ink: 0.015 }), 0, 0.14, 0.44, Math.PI / 2, 0, 0);
        place(hat, glow(geo.sph(0.06, 12, 8), pal.ember, 2.0), 0, 0.14, 0.47);
        bones.head.add(hat);

        return {
          onFrame: (ctx) => {
            const lift = (ctx.attackActive ? 0.55 : 0) + (ctx.castNorm >= 0 ? Math.sin(ctx.castNorm * Math.PI) : 0);
            hatSpire.rotation.x = ctx.plumeSpring * 0.65;
            hatSpire.rotation.z = Math.sin(ctx.time * 2.4) * 0.05;

            const flicker = 1 + Math.sin(ctx.time * 17) * 0.12 + Math.sin(ctx.time * 29) * 0.06 + lift * 0.35;
            palmFlame.core.scale.set(flicker, 1.45 * flicker, flicker);

            const orbPulse = 1 + Math.sin(ctx.time * 4) * 0.08 + lift * 0.45;
            staff.orbCore.scale.setScalar(orbPulse);
            staff.orbHalo.scale.setScalar(1.45 * orbPulse + lift * 0.6);
            staff.sparks.forEach((sp, i) => {
              const a = ctx.time * (1.8 + i * 0.3 + lift * 3.5) + (i * Math.PI) / 2;
              const r = 0.28 + i * 0.03;
              sp.position.set(Math.cos(a) * r, Math.sin(a * 1.3) * 0.12, Math.sin(a) * r);
            });
          },
          onEvent: (ev, root, fxSys) => {
            if (ev === 'cast_impact') {
              const from = heroWorldPos(root, 0.72, 2.05, 0.38);
              const dir = heroWorldForward(root).add(new THREE.Vector3(0, -0.42, 0));
              fxSys.flash(from, pal.ember, 1.8, 0.3);
              fxSys.orb({
                from,
                dir,
                speed: 9.5,
                dist: 4.3,
                color: pal.ember,
                radius: 0.2,
                onHit: (pos) => {
                  pos.y = Math.max(pos.y, 0.12);
                  fxSys.ring(pos, pal.ember, 0.3, 2.6, 0.65);
                  fxSys.ring(pos, 0xffd08a, 0.15, 1.5, 0.45);
                  fxSys.flash(pos.clone().setY(0.7), pal.ember, 3.2, 0.5);
                  fxSys.burstVec(pos, 0xff8a3a, 50, 4.4, { up: 0.7, grav: 6, life: 0.9, size: 0.2 });
                  fxSys.beam(pos, pal.ember, 2.4, 0.5, 0.7);
                },
              });
            }
          },
        };
      },
    },
    fx
  );
}
