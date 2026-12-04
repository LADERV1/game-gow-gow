import * as THREE from 'three';
import { ENEMIES } from '../../data/enemies';
import type { EnemyTypeId } from '../../data/types';
import type { EnemySim } from '../../sim/world';
import { contactShadow, groupAt, mergeStaticMeshes } from '../kit';
import { stepEnemyAnimation } from './animator';
import { buildWarlordBoss } from './bosses';
import { buildCultist, buildMirageWisp } from './casters';
import { buildConstruct } from './constructs';
import { buildCinderBeetle, buildSandScarab } from './insects';
import { buildDuneStalker } from './stalkers';
import type { EnemyAnimParts, EnemyBlueprint, EnemyVisual, PrimaryMeshSlot } from './types';

// Shared status/flash override materials (zero per-enemy material cloning!)
const FLASH_MAT = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0xffffff).multiplyScalar(1.85),
  toneMapped: false,
});
const BURN_MAT = new THREE.MeshToonMaterial({
  color: 0xff6a2e,
  emissive: 0xd93400,
  emissiveIntensity: 0.45,
});
const ROOT_MAT = new THREE.MeshToonMaterial({
  color: 0x3fc974,
  emissive: 0x166e3a,
  emissiveIntensity: 0.4,
});

const TELE_RING_GEO = new THREE.RingGeometry(0.86, 1.38, 24);
const teleMatCache = new Map<number, THREE.MeshBasicMaterial>();

function getTelegraphMat(colorHex: number): THREE.MeshBasicMaterial {
  let mat = teleMatCache.get(colorHex);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(1.8),
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    teleMatCache.set(colorHex, mat);
  }
  return mat;
}

const ENEMY_REGISTRY: Record<EnemyTypeId, EnemyBlueprint> = {
  sand_scarab: buildSandScarab,
  cinder_beetle: buildCinderBeetle,
  dune_stalker: buildDuneStalker,
  sun_cultist: buildCultist,
  ash_weaver: buildCultist,
  mirage_wisp: buildMirageWisp,
  glass_golem: buildConstruct,
  gilded_sentinel: buildConstruct,
  dune_colossus: buildWarlordBoss,
  sultan_of_cinders: buildWarlordBoss,
};

function buildEnemyVisual(typeId: EnemyTypeId): EnemyVisual {
  const def = ENEMIES[typeId];
  const root = new THREE.Group();
  const body = groupAt(root, 0, 0, 0);

  const telegraphRing = new THREE.Mesh(TELE_RING_GEO, getTelegraphMat(def.accentColor));
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.065;
  telegraphRing.scale.setScalar(def.radius);
  telegraphRing.visible = false;
  root.add(telegraphRing);

  const animParts: EnemyAnimParts = {};
  ENEMY_REGISTRY[typeId](body, def, animParts);

  // Collapse static enemy sub-parts into minimal draw calls per enemy
  mergeStaticMeshes(body);

  const baseScale = def.isBoss || def.isMiniBoss ? 1.0 : def.scale * 0.94;
  body.scale.setScalar(baseScale);

  const primaryMeshes: PrimaryMeshSlot[] = [];
  body.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (m.userData.ink || m.userData.glow) return;
      if (m.material instanceof THREE.MeshToonMaterial) {
        primaryMeshes.push({ mesh: m, baseMat: m.material });
      }
    }
  });

  return {
    id: -1,
    typeId,
    root,
    body,
    telegraphRing,
    primaryMeshes,
    animParts,
    animState: {
      pitch: 0.05,
      roll: 0,
      hopY: 0,
      armLift: 0,
      scaleX: baseScale,
      scaleY: baseScale,
      scaleZ: baseScale,
    },
    currentTint: 'base',
  };
}

function setVisualTint(vis: EnemyVisual, nextTint: EnemyVisual['currentTint']): void {
  if (vis.currentTint === nextTint) return;
  vis.currentTint = nextTint;
  const slots = vis.primaryMeshes;
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (nextTint === 'flash') slot.mesh.material = FLASH_MAT;
    else if (nextTint === 'burn') slot.mesh.material = BURN_MAT;
    else if (nextTint === 'root') slot.mesh.material = ROOT_MAT;
    else slot.mesh.material = slot.baseMat;
  }
}

const MAX_ENEMY_SHADOWS = 96;
const _shadowMat4 = new THREE.Matrix4();
const _shadowPos = new THREE.Vector3();
const _shadowQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
const _shadowScale = new THREE.Vector3();

/**
 * Pooled modular Enemy Visual Manager:
 * - Calls separate per-family enemy blueprints
 * - Drives smooth damped EnemyAnimator transitions
 * - Renders ALL active enemy ground contact shadows in 1 single InstancedMesh draw call!
 */
export class EnemyVisualManager {
  readonly group = new THREE.Group();
  private readonly active = new Map<number, EnemyVisual>();
  private readonly pool = new Map<EnemyTypeId, EnemyVisual[]>();
  private readonly seen = new Set<number>();
  private readonly shadowInstanced: THREE.InstancedMesh;

  constructor() {
    const sample = contactShadow(1, 0.56);
    this.shadowInstanced = new THREE.InstancedMesh(
      sample.geometry,
      sample.material,
      MAX_ENEMY_SHADOWS
    );
    this.shadowInstanced.count = 0;
    this.shadowInstanced.frustumCulled = false;
    this.group.add(this.shadowInstanced);
  }

  private acquire(typeId: EnemyTypeId, id: number): EnemyVisual {
    const bucket = this.pool.get(typeId);
    let vis: EnemyVisual;
    if (bucket && bucket.length > 0) {
      vis = bucket.pop()!;
      vis.root.visible = true;
    } else {
      vis = buildEnemyVisual(typeId);
      this.group.add(vis.root);
    }
    vis.id = id;
    const def = ENEMIES[typeId];
    const baseScale = def.isBoss || def.isMiniBoss ? 1.0 : def.scale * 0.94;
    vis.animState.pitch = 0.05;
    vis.animState.roll = 0;
    vis.animState.hopY = 0;
    vis.animState.armLift = 0;
    vis.animState.scaleX = baseScale;
    vis.animState.scaleY = baseScale;
    vis.animState.scaleZ = baseScale;
    setVisualTint(vis, 'base');
    vis.telegraphRing.visible = false;
    return vis;
  }

  private release(vis: EnemyVisual): void {
    vis.root.visible = false;
    vis.telegraphRing.visible = false;
    setVisualTint(vis, 'base');
    let bucket = this.pool.get(vis.typeId);
    if (!bucket) {
      bucket = [];
      this.pool.set(vis.typeId, bucket);
    }
    bucket.push(vis);
  }

  sync(enemies: EnemySim[], time: number, dt = 1 / 60): void {
    this.seen.clear();
    let shadowCount = 0;

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      this.seen.add(e.id);
      let vis = this.active.get(e.id);
      if (!vis) {
        vis = this.acquire(e.typeId, e.id);
        this.active.set(e.id, vis);
      }

      vis.root.position.set(e.x, 0, e.z);
      vis.root.rotation.y = e.facing;

      stepEnemyAnimation(vis, e, time, dt);

      // Update batched InstancedMesh contact shadow (1 draw call for all enemies!)
      if (shadowCount < MAX_ENEMY_SHADOWS && e.state !== 'dying') {
        const def = ENEMIES[e.typeId];
        const r = def.radius * 1.12;
        _shadowPos.set(e.x, 0.026, e.z);
        _shadowScale.set(r, r, 1);
        _shadowMat4.compose(_shadowPos, _shadowQuat, _shadowScale);
        this.shadowInstanced.setMatrixAt(shadowCount++, _shadowMat4);
      }

      const nextTint: EnemyVisual['currentTint'] =
        e.hitFlashTimer > 0
          ? 'flash'
          : e.statuses.burn
          ? 'burn'
          : e.statuses.root
          ? 'root'
          : 'base';
      setVisualTint(vis, nextTint);
    }

    this.shadowInstanced.count = shadowCount;
    this.shadowInstanced.instanceMatrix.needsUpdate = true;

    for (const [id, vis] of this.active) {
      if (!this.seen.has(id)) {
        this.release(vis);
        this.active.delete(id);
      }
    }
  }

  clear(): void {
    for (const vis of this.active.values()) {
      this.release(vis);
    }
    this.active.clear();
    this.shadowInstanced.count = 0;
  }
}
