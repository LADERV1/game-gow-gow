import { soundEngine } from '../audio/sound';
import { cinderfall, shadeEcho } from './signatureEffects';
import * as T from 'three';
import { FxSystem } from '../render/fx';
import type { HeroRig } from '../render/heroes/types';
import { kits, type AttackSlot, type ValleyHero } from './attackKits';
import { elevation } from './valley';

const up = new T.Vector3(0, 1, 0);
const amber = 0xff923b,
  violet = 0xbb95ff;
function makeLantern(scene: T.Scene, x: number, z: number) {
  const center = new T.Vector3(x, elevation(x, z) + 1.55, z);
  const brass = new T.MeshStandardMaterial({
    color: 0xaa7040,
    metalness: 0.55,
    roughness: 0.35,
  });
  const light = new T.MeshStandardMaterial({
    color: 0x89ffeb,
    emissive: 0x098578,
    flatShading: true,
  });
  const crown = new T.Group();
  crown.position.copy(center);
  const crystal = new T.Mesh(new T.OctahedronGeometry(0.62), light);
  crystal.scale.y = 1.38;
  crown.add(crystal);
  for (const angle of [0, Math.PI / 2]) {
    const hoop = new T.Mesh(new T.TorusGeometry(0.75, 0.046, 6, 24), brass);
    hoop.rotation.set(0, angle, 0.23);
    crown.add(hoop);
  }
  const stand = new T.Mesh(new T.CylinderGeometry(0.18, 0.53, 0.65, 8), brass);
  stand.position.copy(center).y -= 1.2;
  scene.add(crown, stand);
  return { center, crown, crystal, light, hp: 4, respawn: 0, flash: 0 };
}
type Lantern = ReturnType<typeof makeLantern>;

export function createCombat(
  scene: T.Scene,
  fx: FxSystem,
  canWalk: (x: number, z: number) => boolean,
  feedback: (text: string) => void,
  reduced = false,
) {
  const targets = [
    [0, 12],
    [-3, 16],
    [1.45, 23.8],
  ].map(([x, z]) => makeLantern(scene, x, z));
  const raycaster = new T.Raycaster();
  function damage(t: Lantern, amount: number, name: string) {
    if (!t.hp) return;
    t.hp = Math.max(0, t.hp - amount);
    t.flash = 0.32;
    feedback(
      name + (t.hp ? ' · Lantern ' + t.hp + '/4' : ' · Lantern shattered'),
    );
    if (!t.hp) {
      t.respawn = 2.4;
      t.crown.visible = false;
      fx.burstVec(t.center, 0x78ffdd, 22, 3.7, {
        life: 0.45,
        up: 0.7,
        grav: 5,
      });
    }
  }
  function tapAim(camera: T.Camera, ndc: T.Vector2, maxRange: number) {
    raycaster.setFromCamera(ndc, camera);
    const ray = raycaster.ray;
    let best = Infinity,
      picked: T.Vector3 | null = null;
    for (const t of targets) {
      if (!t.hp) continue;
      const p = ray.intersectSphere(
        new T.Sphere(t.center, 0.96),
        new T.Vector3(),
      );
      if (p && p.distanceTo(ray.origin) < best) {
        best = p.distanceTo(ray.origin);
        picked = t.center.clone();
      }
    }
    if (picked) return picked;
    for (let s = 1; s < maxRange + 24; s += 0.4) {
      const p = ray.at(s, new T.Vector3());
      if (p.y <= elevation(p.x, p.z) + 0.35) return p;
    }
    return ray.at(maxRange + 10, new T.Vector3());
  }
  function aim(pos: T.Vector3, yaw: number, range: number) {
    const forward = new T.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    let best = Infinity,
      pick: T.Vector3 | undefined;
    for (const t of targets) {
      const v = t.center.clone().sub(pos);
      v.y = 0;
      const dist = v.length(),
        alignment = v.normalize().dot(forward);
      const score = 1 - alignment + (0.045 * dist) / range;
      if (t.hp && dist <= range + 0.4 && alignment > 0.7 && score < best) {
        best = score;
        pick = t.center;
      }
    }
    if (pick) return pick.clone();
    const end = pos.clone().addScaledVector(forward, range);
    end.y = elevation(end.x, end.z) + 1.2;
    return end;
  }
  function shot(
    from: T.Vector3,
    toward: T.Vector3,
    range: number,
    angle: number,
    isKnife: boolean,
    name: string,
    tint?: number,
    bloom?: (end: T.Vector3) => void,
  ) {
    const dir = toward.clone().sub(from).normalize().applyAxisAngle(up, angle);
    const ray = new T.Ray(from, dir);
    let dist = range,
      hit: Lantern | undefined;
    for (let n = 0.25; n <= range; n += 0.25) {
      const p = ray.at(n, new T.Vector3());
      if (!canWalk(p.x, p.z) || p.y < elevation(p.x, p.z) + 0.1) {
        dist = n;
        break;
      }
    }
    for (const t of targets) {
      if (!t.hp) continue;
      const p = ray.intersectSphere(
        new T.Sphere(t.center, 0.82),
        new T.Vector3(),
      );
      if (p && p.distanceTo(from) < dist) {
        dist = p.distanceTo(from);
        hit = t;
      }
    }
    const end = ray.at(dist, new T.Vector3()),
      color = tint ?? (isKnife ? violet : amber);
    const impact = () => {
      fx.flash(end, color, isKnife ? 1 : 1.5, 0.16);
      fx.burstVec(end, color, 8, 2.4, { up: 0.35, grav: 4, life: 0.34 });
      if (bloom) bloom(end);
      else if (hit) damage(hit, 1, name);
    };
    if (!isKnife) {
      fx.flash(from, color, 0.85, 0.14);
      fx.orb({
        from,
        dir,
        dist,
        speed: 22,
        color,
        radius: angle ? 0.13 : 0.2,
        onHit: impact,
      });
    } else {
      const blade = new T.Mesh(
        new T.OctahedronGeometry(1),
        new T.MeshStandardMaterial({
          color: 0xece1ff,
          emissive: 0x6336a0,
          metalness: 0.6,
          roughness: 0.22,
        }),
      );
      blade.scale.set(0.066, 0.27, 0.047);
      blade.quaternion.setFromUnitVectors(up, dir);
      fx.addTimed(
        blade,
        dist / 26,
        (u) => {
          blade.position.copy(ray.at(dist * u, new T.Vector3()));
          blade.quaternion.setFromUnitVectors(up, dir);
          blade.rotateY(u * 5 * Math.PI);
        },
        impact,
      );
    }
  }
  function release(
    id: ValleyHero,
    slot: AttackSlot,
    ev: string,
    hero: HeroRig,
    pos: T.Vector3,
    heading: number,
    point: T.Vector3,
    lunge: (seconds: number) => void,
  ) {
    const move = kits[id][slot],
      name = move.name;
    if (id !== 'ember_mage' && id !== 'dune_shade') {
      const color = {
        sand_warden: 0xffc25c,
        zephyr_djinn: 0xa8f8ff,
        oasis_druid: 0x69ec9c,
        mosaic_artificer: 0xe783ff,
      }[id];
      const area = (center: T.Vector3, radius: number, amount: number) => {
        for (const t of targets)
          if (
            t.hp &&
            Math.hypot(t.center.x - center.x, t.center.z - center.z) <= radius
          )
            damage(t, amount, name);
      };
      if (ev === 'cast_impact') {
        area(pos, move.range, 3);
        return false; // Keep the hero's own signature animation effects.
      }
      if (ev !== 'attack_hit') return false;
      if (id === 'sand_warden') {
        const front = new T.Vector3(Math.sin(heading), 0, Math.cos(heading));
        const center = pos.clone().addScaledVector(front, 1.25);
        center.y += 1.1;
        if (slot === 0)
          fx.slash({
            pos: center,
            rot: new T.Euler(0, heading, 0.65, 'YXZ'),
            radius: 1.6,
            width: 0.25,
            color,
            dur: 0.26,
            a0: 0.1,
            a1: 3.4,
          });
        else fx.flash(center, color, 2.25, 0.23);
        for (const t of targets) {
          const v = t.center.clone().sub(pos);
          v.y = 0;
          if (v.length() <= move.range && v.normalize().dot(front) > 0.15)
            damage(t, slot === 0 ? 1 : 2, name);
        }
      } else {
        const from = hero.getAttackOrigin();
        const spread =
          slot === 1 && id === 'mosaic_artificer'
            ? [-0.22, 0, 0.22]
            : slot === 1 && id === 'zephyr_djinn'
              ? [-0.11, 0]
              : [0];
        const bloom =
          slot === 1 && id === 'oasis_druid'
            ? (end: T.Vector3) => {
                fx.ring(end, color, 0.12, 2.1, 0.44);
                area(end, 2.1, 2);
              }
            : undefined;
        for (const angle of spread)
          shot(from, point, move.range, angle, false, name, color, bloom);
      }
      return true;
    }
    if (
      ['attack_hit', 'fan_left', 'fan_center', 'fan_right', 'throw'].includes(
        ev,
      )
    ) {
      if (ev === 'throw') soundEngine.playElementCue('shadow');
      const spread = ev === 'fan_left' ? -0.21 : ev === 'fan_right' ? 0.21 : 0;
      shot(
        hero.getAttackOrigin(),
        point,
        move.range,
        spread,
        ev === 'throw',
        name,
      );
    } else if (ev === 'cast_impact' && id === 'ember_mage') {
      const delta = point.clone().sub(pos);
      delta.y = 0;
      delta.clampLength(0, move.range);
      const ground = pos.clone().add(delta);
      ground.y = elevation(ground.x, ground.z) + 0.12;
      cinderfall(fx, ground, () => {
        for (const t of targets)
          if (Math.hypot(t.center.x - ground.x, t.center.z - ground.z) < 2.6)
            damage(t, 3, name);
      });
    } else if (ev === 'cast_dash' && id === 'dune_shade') {
      if (!reduced) shadeEcho(fx, hero.root);
      soundEngine.playElementCue('shadow');
      const dist = Math.hypot(point.x - pos.x, point.z - pos.z);
      lunge(Math.min(0.25, Math.max(0, dist - 1.1) / 24));
      fx.ring(pos.clone().addScaledVector(up, 0.1), violet, 0.25, 1.3, 0.27);
    } else if (ev.startsWith('cut_') || ev.startsWith('cast_slash_')) {
      const forward = new T.Vector3(Math.sin(heading), 0, Math.cos(heading));
      if (!reduced && ev === 'cast_slash_1') shadeEcho(fx, hero.root);
      soundEngine.playElementCue('shadow');
      for (const t of targets) {
        const v = t.center.clone().sub(pos);
        v.y = 0;
        if (v.length() <= 2.9 && v.normalize().dot(forward) > 0.3)
          damage(t, 1, name);
      }
    } else return false;
    return true;
  }
  function update(dt: number, time: number) {
    targets.forEach((t, i) => {
      if (!t.hp) {
        t.respawn -= dt;
        if (t.respawn > 0) return;
        t.hp = 4;
        t.crown.visible = true;
      }
      t.flash = Math.max(0, t.flash - dt);
      t.crown.rotation.set(
        t.flash * 0.9,
        0.5 * time + i,
        Math.sin(t.flash * 24) * t.flash,
      );
      t.crown.position.y = t.center.y + 0.065 * Math.sin(2 * time + i);
      t.light.emissive.setHex(t.flash > 0.14 ? 0xffda96 : 0x098578);
      t.crystal.scale.y = 1.38 * (0.55 + (0.45 * t.hp) / 4);
    });
  }
  return { aim, tapAim, release, update };
}
