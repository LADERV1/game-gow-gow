import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { FxSystem } from '../fx';
import { bladeTrail } from '../parts/bladeTrail';
import { ALL_BONE_IDS } from '../anim/types';
import { authorShade, shadeProportions } from './shadeModel';
import {
  assembleHero,
  heroSlashEuler,
  heroWorldPos,
  type HeroRig,
} from './types';

const violet = 0xa953dc;
let model: THREE.Object3D | undefined;
export async function preloadDuneShade() {
  try {
    const gltf = await new GLTFLoader().loadAsync(
      new URL('./models/dune-shade-v3.glb', import.meta.url).href,
    );
    gltf.scene.traverse((node) => {
      if (typeof node.userData.shadePart === 'string')
        node.name = node.userData.shadePart;
    });
    const source = gltf.scene.getObjectByName('root');
    if (!source || !ALL_BONE_IDS.every((id) => source.getObjectByName(id))) {
      throw new Error('Dune Shade model is missing rig mounts');
    }
    model = source;
  } catch (error) {
    console.warn(
      'Using the editable Shade model while the GLB is unavailable.',
      error,
    );
  }
}

export function buildDuneShade(fx: FxSystem): HeroRig {
  return assembleHero(
    {
      heroId: 'dune_shade',
      accentHex: violet,
      proportions: shadeProportions,
      animProfile: {
        attackStyle: 'twin',
        castStyle: 'whirlwind',
        castDuration: 1,
        runRate: 1.15,
      },
      mountParts: (rig) => {
        const asset = (model ?? authorShade().root).clone(true);
        const mountIds = new Set<string>(ALL_BONE_IDS);
        for (const id of ALL_BONE_IDS) {
          const mount = asset.getObjectByName(id)!;
          rig.bones[id].rotation.copy(mount.rotation);
          for (const part of [...mount.children])
            if (!mountIds.has(part.name)) rig.bones[id].add(part);
        }
        rig.bones.weaponSocket.userData.fixedGrip = true;
        rig.bones.offhandSocket.userData.fixedGrip = true;
        const part = (name: string) => rig.root.getObjectByName(name)!;
        const right = part('Right dagger'),
          left = part('Left dagger');
        const spike = part('Belt throwing spike'),
          fingerGroup = part('Throw fingers');
        const sourcePosition = part('Throw origin');
        const inSheath = left.clone(true);
        inSheath.getObjectByName('Crescent blade')!.visible = false;
        inSheath.position.set(-0.268, 0.192, -0.015);
        inSheath.rotation.set(0.24, 0, -0.27);
        inSheath.name = 'Sheathed dagger';
        rig.bones.hips.add(inSheath);
        inSheath.visible = false;
        const scarf: THREE.Object3D[] = [];
        for (const prefix of ['Upper scarf ', 'Lower scarf '])
          for (let i = 0; i < 5; i++) scarf.push(part(prefix + i));
        for (const item of [...scarf, left, inSheath, spike, fingerGroup])
          item.userData.dynamic = true;
        const wrists = [left, right].map((dagger) =>
          bladeTrail(rig.root, dagger),
        );
        return {
          attackOrigin: sourcePosition,
          onFrame: (ctx) => {
            const throwing = ctx.clipName === 'attack_knife_throw',
              phase = ctx.castNorm;
            const sheathed = throwing && phase > 0.15 && phase < 0.84;
            left.visible = !sheathed;
            inSheath.visible = sheathed;
            spike.visible = !throwing || phase < 0.3;
            const opened = throwing
              ? THREE.MathUtils.smoothstep(phase, 0.37, 0.48) *
                (1 - THREE.MathUtils.smoothstep(phase, 0.68, 0.87))
              : 0;
            for (const finger of fingerGroup.children)
              if (finger.name.startsWith('Finger'))
                finger.rotation.x = -opened * 1.25;

            const twin = ctx.clipName === 'attack_twin_cut';
            const veil = ctx.clipName.startsWith('cast_whirlwind');
            wrists[0](
              (twin && phase > 0.46 && phase < 0.73) ||
                (veil && phase > 0.52 && phase < 0.72),
              ctx.dt,
            );
            wrists[1](
              (twin && phase > 0.14 && phase < 0.39) ||
                (veil && phase > 0.27 && phase < 0.55),
              ctx.dt,
            );
            scarf.forEach((joint, i) => {
              const segment = i % 5;
              const wave =
                ctx.time * (ctx.isRun ? 7 : 3.4) -
                segment * 0.9 +
                (i >= 5 ? 0.65 : 0);
              joint.rotation.y =
                segment === 0
                  ? -0.38 - ctx.capeSpring * 0.58 + (i >= 5 ? 0.13 : 0)
                  : Math.sin(wave) * 0.18;
              joint.rotation.z =
                segment === 0
                  ? 0.32 + (i >= 5 ? 0.17 : 0) - ctx.capeSpring * 0.19
                  : Math.cos(wave) * 0.15;
              joint.rotation.x = Math.sin(wave) * 0.14;
            });
          },
          onEvent: (ev, root, fxSys) => {
            if (ev === 'cast_dash') {
              fxSys.burstVec(heroWorldPos(root, 0, 0.9, 0), violet, 28, 2.4, {
                up: 0.3,
                grav: 1,
                life: 0.6,
              });
              fxSys.ring(heroWorldPos(root, 0, 0.12, 0), violet, 0.2, 1.4, 0.4);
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
              fxSys.flash(heroWorldPos(root, 0, 1.1, 1.0), violet, 2.4, 0.35);
              fxSys.burstVec(
                heroWorldPos(root, 0, 1.0, 1.1),
                0xd9b3ff,
                38,
                4.0,
                { up: 0.1, grav: 2, life: 0.55 },
              );
            }
          },
        };
      },
    },
    fx,
  );
}
