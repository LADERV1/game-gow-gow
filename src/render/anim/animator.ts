import { WARDEN_SHIELD_DASH } from './wardenDash';
import {
  ANIM_CLIPS,
  blendPoseBuffers,
  createPoseBuffer,
  getAttackClip,
  getCastClip,
  sampleClip,
  type MutablePoseBuffer,
} from './clips';
import {
  UPPER_BODY_BONES,
  type AnimClip,
  type HeroAnimProfile,
  type SpringBoneState,
  type SpringConfig,
} from './types';

export type HeroAnimState = 'idle' | 'run' | 'dash' | 'attack' | 'cast' | 'hit' | 'dead';

/**
 * Second-order damped spring solver for secondary motion (capes, plumes, hat tips, tails).
 * Frame-rate independent via clamped substep integration so it never explodes on lag spikes.
 */
export function stepSpring(
  state: SpringBoneState,
  target: number,
  dt: number,
  cfg: SpringConfig
): number {
  const clampedDt = Math.min(0.05, Math.max(0, dt));
  const substeps = clampedDt > 0.02 ? 2 : 1;
  const h = clampedDt / substeps;
  for (let i = 0; i < substeps; i++) {
    const force = -cfg.stiffness * (state.value - target) - cfg.damping * state.velocity;
    state.velocity += force * h;
    state.value += state.velocity * h;
  }
  if (cfg.min !== undefined && state.value < cfg.min) {
    state.value = cfg.min;
    if (state.velocity < 0) state.velocity = 0;
  }
  if (cfg.max !== undefined && state.value > cfg.max) {
    state.value = cfg.max;
    if (state.velocity > 0) state.velocity = 0;
  }
  return state.value;
}

interface ActionLayer {
  clip: AnimClip | null;
  time: number;
  fadeIn: number;
  fadeOut: number;
  firedEvents: Set<string>;
}

/**
 * Real game-dev Animation State Machine + Crossfade Pose Blender + Layered Combat Action Slot.
 * - Crossfades locomotion clips smoothly (zero Euler snapping between idle, run, dash, hit, dead!)
 * - Layers upper-body attack combos & signature casts smoothly over running legs
 * - Emits normalized clip events at exact keyframes for synced weapon trails & impact FX
 * - Drives secondary spring physics (cape lag, plume bounce, banking lean)
 */
export class RigAnimator {
  readonly profile: HeroAnimProfile;

  // Base locomotion state with smooth crossfade from previous clip
  private currentBaseClip: AnimClip;
  private currentBaseTime = 0;
  private prevBaseClip: AnimClip | null = null;
  private prevBaseTime = 0;
  private crossfadeElapsed = 1;
  private crossfadeDuration = 0.14;
  private lastLocoState: HeroAnimState = 'idle';

  // Layered action slot (attacks & signature casts)
  private action: ActionLayer = {
    clip: null,
    time: 0,
    fadeIn: 0.05,
    fadeOut: 0.14,
    firedEvents: new Set<string>(),
  };
  private comboToggle: 0 | 1 = 0;
  private lastBaseNormTime = 0;

  // Pre-allocated zero-GC pose buffers
  readonly finalPose: MutablePoseBuffer = createPoseBuffer();
  private readonly baseCurrBuf: MutablePoseBuffer = createPoseBuffer();
  private readonly basePrevBuf: MutablePoseBuffer = createPoseBuffer();
  private readonly actionBuf: MutablePoseBuffer = createPoseBuffer();

  // Secondary spring channels (available for hero rigs to bind capes, plumes, hat tips, tails!)
  readonly bankSpring: SpringBoneState = { value: 0, velocity: 0 };
  readonly capeSpring: SpringBoneState = { value: 0.1, velocity: 0 };
  readonly plumeSpring: SpringBoneState = { value: 0, velocity: 0 };

  private readonly eventQueue: string[] = [];

  constructor(profile: HeroAnimProfile) {
    this.profile = profile;
    this.currentBaseClip = profile.hovers ? ANIM_CLIPS.hover_idle : ANIM_CLIPS.idle;
  }

  private getBaseClipForState(state: HeroAnimState): AnimClip {
    if (state === 'dead') return ANIM_CLIPS.dead;
    if (state === 'hit') return ANIM_CLIPS.hit;
    if (state === 'dash') return this.profile.dashStyle === 'shield' ? WARDEN_SHIELD_DASH : ANIM_CLIPS.dash;
    if (state === 'run') return this.profile.hovers ? ANIM_CLIPS.hover_run : ANIM_CLIPS.run;
    return this.profile.hovers ? ANIM_CLIPS.hover_idle : ANIM_CLIPS.idle;
  }

  private getCrossfadeDuration(from: HeroAnimState, to: HeroAnimState): number {
    if (to === 'dash') return 0.055;
    if (to === 'hit') return 0.06;
    if (to === 'dead') return 0.1;
    if (from === 'dash') return 0.14;
    if (to === 'run') return 0.11;
    return 0.17;
  }

  triggerAttack(authoredClip?: AnimClip): void {
    // Don't interrupt an active signature cast with a light auto-attack
    if (this.isCastActive()) return;
    const clip = authoredClip ?? getAttackClip(this.profile.attackStyle, this.comboToggle);
    this.comboToggle = this.comboToggle === 0 ? 1 : 0;
    this.action.clip = clip;
    this.action.time = 0;
    this.action.fadeIn = 0.04;
    this.action.fadeOut = 0.1;
    this.action.firedEvents.clear();
  }

  triggerCast(): void {
    const clip = getCastClip(this.profile.castStyle);
    this.action.clip = clip;
    this.action.time = 0;
    this.action.fadeIn = 0.06;
    this.action.fadeOut = 0.16;
    this.action.firedEvents.clear();
  }

  isCastActive(): boolean {
    return this.action.clip !== null && this.action.clip.id.startsWith('cast_');
  }

  cancelAction(): void {
    this.action.clip = null;
    this.action.time = 0;
    this.action.firedEvents.clear();
  }

  isAttackActive(): boolean {
    return this.action.clip !== null && this.action.clip.id.startsWith('attack_');
  }

  getActiveActionNormalized(): number {
    if (!this.action.clip) return -1;
    return Math.max(0, Math.min(1, this.action.time / Math.max(0.001, this.action.clip.duration)));
  }

  getActiveClipName(): string {
    return this.action.clip ? `${this.currentBaseClip.id}+${this.action.clip.id}` : this.currentBaseClip.id;
  }

  /**
   * Advances state machine, evaluates crossfaded pose into `this.finalPose`,
   * updates secondary springs, and returns any clip events triggered this frame.
   */
  update(dt: number, state: HeroAnimState, turnBank = 0): readonly string[] {
    this.eventQueue.length = 0;
    const clampedDt = Math.min(0.05, Math.max(0, dt));

    // Normalize combat states that play on the action layer so base layer picks idle/run
    const baseState: HeroAnimState = state === 'attack' || state === 'cast' ? 'idle' : state;
    const targetClip = this.getBaseClipForState(baseState);

    if (targetClip !== this.currentBaseClip) {
      this.prevBaseClip = this.currentBaseClip;
      this.prevBaseTime = this.currentBaseTime;
      this.currentBaseClip = targetClip;
      this.currentBaseTime = 0;
      this.lastBaseNormTime = 0;
      this.crossfadeDuration = this.getCrossfadeDuration(this.lastLocoState, baseState);
      this.crossfadeElapsed = 0;
      this.lastLocoState = baseState;
    }

    // Advance base locomotion clock
    const rate =
      this.currentBaseClip.id === 'run' || this.currentBaseClip.id === 'hover_run'
        ? this.profile.runRate ?? 1.0
        : 1.0;
    this.currentBaseTime += clampedDt * rate;
    if (this.prevBaseClip) {
      this.prevBaseTime += clampedDt;
      this.crossfadeElapsed += clampedDt;
      if (this.crossfadeElapsed >= this.crossfadeDuration) {
        this.prevBaseClip = null;
      }
    }

    // Emit base clip events (e.g. footstep dust markers 'step_l' / 'step_r')
    const baseDur = Math.max(0.001, this.currentBaseClip.duration);
    const baseNorm = this.currentBaseClip.loop
      ? (this.currentBaseTime / baseDur) % 1
      : Math.min(1, this.currentBaseTime / baseDur);
    if (this.currentBaseClip.events && this.currentBaseClip.events.length > 0) {
      for (let i = 0; i < this.currentBaseClip.events.length; i++) {
        const ev = this.currentBaseClip.events[i];
        const crossed =
          baseNorm >= this.lastBaseNormTime
            ? ev.t > this.lastBaseNormTime && ev.t <= baseNorm
            : ev.t > this.lastBaseNormTime || ev.t <= baseNorm;
        if (crossed) this.eventQueue.push(ev.id);
      }
    }
    this.lastBaseNormTime = baseNorm;

    // Sample current base clip into finalPose
    sampleClip(this.currentBaseClip, baseNorm, this.baseCurrBuf);
    // Copy baseCurr into finalPose
    blendPoseBuffers(this.finalPose, this.baseCurrBuf, 1);

    // Smooth crossfade from previous base clip if transitioning
    if (this.prevBaseClip) {
      const fadeAlpha = Math.max(0, Math.min(1, this.crossfadeElapsed / Math.max(0.001, this.crossfadeDuration)));
      const smoothAlpha = fadeAlpha * fadeAlpha * (3 - 2 * fadeAlpha);
      const prevDur = Math.max(0.001, this.prevBaseClip.duration);
      const prevNorm = this.prevBaseClip.loop
        ? (this.prevBaseTime / prevDur) % 1
        : Math.min(1, this.prevBaseTime / prevDur);
      sampleClip(this.prevBaseClip, prevNorm, this.basePrevBuf);
      // Blend prev over curr by (1 - smoothAlpha)
      blendPoseBuffers(this.finalPose, this.basePrevBuf, 1 - smoothAlpha);
    }

    // Evaluate layered action clip (2-hit attack combos & signature casts)
    if (this.action.clip) {
      const clip = this.action.clip;
      this.action.time += clampedDt;
      const dur = Math.max(0.001, clip.duration);
      const norm = Math.min(1, this.action.time / dur);

      if (clip.events) {
        for (let i = 0; i < clip.events.length; i++) {
          const ev = clip.events[i];
          if (norm >= ev.t && !this.action.firedEvents.has(ev.id)) {
            this.action.firedEvents.add(ev.id);
            this.eventQueue.push(ev.id);
          }
        }
      }

      // Compute smooth fade-in / fade-out envelope weight
      let weight = 1;
      if (this.action.time < this.action.fadeIn) {
        weight = this.action.time / Math.max(0.001, this.action.fadeIn);
      } else if (dur - this.action.time < this.action.fadeOut) {
        weight = Math.max(0, (dur - this.action.time) / Math.max(0.001, this.action.fadeOut));
      }
      weight = weight * weight * (3 - 2 * weight);

      sampleClip(clip, norm, this.actionBuf);
      // Full-body cast while stationary OR upper-body masked while running so legs never freeze!
      const isMoving = baseState === 'run' || baseState === 'dash';
      const useUpperMask = clip.mask === 'upperBody' || (isMoving && !(baseState === 'dash' && clip.fullBodyDuringDash));
      blendPoseBuffers(this.finalPose, this.actionBuf, weight, useUpperMask ? UPPER_BODY_BONES : undefined);

      if (this.action.time >= dur) {
        this.action.clip = null;
        this.action.time = 0;
        this.action.firedEvents.clear();
      }
    }

    // Update second-order secondary springs (smooth banking + trailing cape/plume inertia)
    const bankTarget = Math.max(-0.34, Math.min(0.34, turnBank));
    stepSpring(this.bankSpring, bankTarget, clampedDt, { stiffness: 170, damping: 18, min: -0.36, max: 0.36 });

    const capeTarget =
      baseState === 'dash'
        ? 1.05
        : baseState === 'run'
        ? 0.56
        : this.isCastActive()
        ? 0.62
        : 0.1;
    stepSpring(this.capeSpring, capeTarget, clampedDt, { stiffness: 95, damping: 10.5, min: -0.3, max: 1.4 });

    const plumeTarget =
      baseState === 'dash'
        ? -0.45
        : baseState === 'run'
        ? -0.26
        : this.isAttackActive()
        ? 0.18
        : 0.0;
    stepSpring(this.plumeSpring, plumeTarget, clampedDt, { stiffness: 120, damping: 9.5, min: -0.65, max: 0.45 });

    return this.eventQueue;
  }
}
