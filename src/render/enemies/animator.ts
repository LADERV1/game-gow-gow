import { ENEMIES } from '../../data/enemies';
import type { EnemySim } from '../../sim/world';
import type { EnemyVisual } from './types';

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Smooth frame-rate-independent Enemy State Animator:
 * Replaces jarring single-frame snaps with exponentially damped transitions
 * across chase gaits, windup anticipation coils, attack lunges, hit recoil, and death falls.
 */
export function stepEnemyAnimation(vis: EnemyVisual, e: EnemySim, time: number, dt: number): void {
  const def = ENEMIES[e.typeId];
  const baseScale = def.isBoss || def.isMiniBoss ? 1.0 : def.scale * 0.94;
  const st = vis.animState;
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));

  const isFloat =
    e.typeId === 'mirage_wisp' || e.typeId === 'sun_cultist' || e.typeId === 'ash_weaver';
  const isHeavy =
    e.typeId === 'glass_golem' ||
    e.typeId === 'gilded_sentinel' ||
    e.typeId === 'dune_colossus' ||
    e.typeId === 'sultan_of_cinders';

  if (e.state === 'dying') {
    const p = 1 - Math.max(0, e.deathTimer / 0.32);
    if (isFloat) {
      vis.body.rotation.x = 0;
      vis.body.rotation.y = p * 9.5;
      vis.body.rotation.z = p * 0.32;
      vis.body.position.y = 0.2 + Math.sin(p * Math.PI * 0.85) * 0.72;
      const horiz = Math.max(0.04, (1 - p * 0.86) * baseScale);
      const vert = Math.max(0.06, (1 + Math.sin(p * Math.PI) * 0.38 - p * 0.65) * baseScale);
      vis.body.scale.set(horiz, vert, horiz);
    } else if (isHeavy) {
      const slam = Math.min(1, p * 1.45);
      vis.body.rotation.x = slam * slam * 1.48;
      vis.body.rotation.y = 0;
      vis.body.rotation.z = Math.sin(p * 34) * 0.08 * (1 - p);
      vis.body.position.y = -p * 0.55;
      vis.body.scale.setScalar(Math.max(0.08, (1 - p * 0.58) * baseScale));
    } else {
      vis.body.rotation.x = -p * 2.15;
      vis.body.rotation.y = 0;
      vis.body.rotation.z = p * 0.48;
      vis.body.position.y = Math.sin(p * Math.PI) * 0.62 - p * 0.25;
      const s = Math.max(0.04, (1 - p * 0.8) * baseScale);
      vis.body.scale.set(s * 1.15, s * 0.78, s * 1.15);
    }
    vis.telegraphRing.visible = false;
    return;
  }

  const wp = e.walkPhase;
  const targetHop = isFloat
    ? 0.16 + Math.sin(time * 3.4 + e.id) * 0.1
    : isHeavy
    ? Math.abs(Math.sin(wp * 0.85)) * 0.08
    : Math.abs(Math.sin(wp)) * (e.typeId === 'dune_stalker' ? 0.2 : 0.11);

  const targetRoll = isFloat
    ? Math.sin(time * 2.4 + e.id) * 0.07
    : Math.sin(wp) * (isHeavy ? 0.075 : 0.11);

  const targetPitch =
    e.state === 'windup'
      ? -0.32
      : e.state === 'attack'
      ? 0.42
      : e.typeId === 'dune_stalker'
      ? 0.18 + Math.sin(wp * 2) * 0.08
      : isFloat
      ? 0.08
      : 0.05;

  let targetSx = baseScale;
  let targetSy = baseScale;
  let targetSz = baseScale;

  if (e.typeId === 'cinder_beetle') {
    const pulse = 1 + Math.sin(time * 10 + e.id) * 0.065;
    targetSx *= pulse;
    targetSy /= Math.sqrt(pulse);
    targetSz *= pulse;
  }
  if (e.state === 'windup') {
    const coil = 1 + Math.sin(time * 20) * 0.045;
    targetSx *= 1.11 * coil;
    targetSy *= 0.88 / coil;
    targetSz *= 1.11 * coil;
  } else if (e.state === 'attack') {
    targetSx *= 0.9;
    targetSy *= 1.14;
    targetSz *= 1.12;
  }
  if (e.hitFlashTimer > 0) {
    const hitFrac = Math.min(1, e.hitFlashTimer / 0.11);
    targetSx *= 1 + 0.22 * hitFrac;
    targetSy *= 1 - 0.2 * hitFrac;
    targetSz *= 1 + 0.22 * hitFrac;
  }

  // Smooth exponential crossfade into target pose (zero Euler snapping!)
  const poseLambda = e.state === 'attack' ? 22 : e.state === 'windup' ? 14 : 12;
  st.hopY = damp(st.hopY, targetHop, 16, clampedDt);
  st.pitch = damp(st.pitch, targetPitch, poseLambda, clampedDt);
  st.roll = damp(st.roll, targetRoll, 14, clampedDt);
  st.scaleX = damp(st.scaleX, targetSx, 18, clampedDt);
  st.scaleY = damp(st.scaleY, targetSy, 18, clampedDt);
  st.scaleZ = damp(st.scaleZ, targetSz, 18, clampedDt);

  vis.body.position.y = st.hopY;
  vis.body.rotation.set(st.pitch, 0, st.roll);
  vis.body.scale.set(st.scaleX, st.scaleY, st.scaleZ);

  // Articulated sub-parts (arms, floating crowns, astrolabe gimbal rings, glowing cores)
  const parts = vis.animParts;
  if (parts.arms && parts.arms.length >= 2) {
    const targetLift = e.state === 'windup' ? -1.45 : e.state === 'attack' ? 0.85 : 0;
    st.armLift = damp(st.armLift, targetLift, e.state === 'attack' ? 24 : 11, clampedDt);
    const swing = Math.sin(wp * (isHeavy ? 0.85 : 1.0)) * 0.38;
    parts.arms[0].rotation.x = st.armLift + swing;
    parts.arms[1].rotation.x = st.armLift - swing;
  }
  if (parts.spinHalo) {
    parts.spinHalo.rotation.z = time * (e.state === 'windup' ? 6.8 : 2.1) + e.id;
  }
  if (parts.spinRings) {
    const spd = e.state === 'windup' ? 2.4 : 1.0;
    parts.spinRings[0].rotation.x = time * 2.4 * spd + e.id;
    parts.spinRings[0].rotation.y = time * 1.8 * spd;
    if (parts.spinRings[1]) {
      parts.spinRings[1].rotation.z = -time * 2.9 * spd + e.id;
      parts.spinRings[1].rotation.x = Math.PI / 2 + Math.sin(time * 2) * 0.4;
    }
  }
  if (parts.crown) {
    parts.crown.position.y = 3.02 + Math.sin(time * 3.2) * 0.09;
    parts.crown.rotation.y = time * 1.4;
  }
  if (parts.core) {
    parts.core.rotation.y = time * (e.state === 'windup' ? 6.5 : 2.8) + e.id;
  }

  if (e.state === 'windup') {
    vis.telegraphRing.visible = true;
    vis.telegraphRing.scale.setScalar(def.radius * (1.06 + Math.sin(time * 24) * 0.14));
  } else {
    vis.telegraphRing.visible = false;
  }
}
