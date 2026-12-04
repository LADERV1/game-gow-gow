import assert from 'node:assert/strict';
import test from 'node:test';
import { RigAnimator, stepSpring } from './animator';
import { ANIM_CLIPS, createPoseBuffer, sampleClip } from './clips';

test('keyframe clip sampler produces finite poses across full loop and matches endpoints', () => {
  const bufStart = createPoseBuffer();
  const bufMid = createPoseBuffer();
  const bufEnd = createPoseBuffer();

  sampleClip(ANIM_CLIPS.run, 0, bufStart);
  sampleClip(ANIM_CLIPS.run, 0.25, bufMid);
  sampleClip(ANIM_CLIPS.run, 0.9999, bufEnd);

  // Mid-stride lift must be higher than ground contact
  assert.ok(bufMid.hips.pos[1] > bufStart.hips.pos[1] + 0.1, 'Run passing phase lifts hips higher than contact');
  // Legs swing in opposite directions at contact
  assert.ok(bufStart.leftLeg.rot[0] * bufStart.rightLeg.rot[0] < 0, 'Left and right legs oppose at contact');
  // Loop wraps smoothly back near start
  assert.ok(Math.abs(bufStart.leftLeg.rot[0] - bufEnd.leftLeg.rot[0]) < 0.02, 'Run clip loops cleanly');
});

test('RigAnimator crossfades smoothly from idle to run without single-frame discontinuities', () => {
  const anim = new RigAnimator({
    attackStyle: 'melee',
    castStyle: 'slam',
    castDuration: 1.15,
  });

  // Settle in idle
  for (let i = 0; i < 20; i++) anim.update(1 / 60, 'idle', 0);
  const idleLegX = anim.finalPose.leftLeg.rot[0];

  // Transition into run — first frame should blend smoothly (NOT teleport straight to -0.82 rad)
  anim.update(1 / 60, 'run', 0);
  const firstRunFrameLegX = anim.finalPose.leftLeg.rot[0];
  assert.ok(
    Math.abs(firstRunFrameLegX - idleLegX) < 0.2,
    `Expected smooth crossfade step (<0.2 rad), got jump of ${Math.abs(firstRunFrameLegX - idleLegX).toFixed(3)}`
  );

  // After crossfade completes (~0.15s), leg stride reaches full dynamic amplitude
  let maxLegAmp = 0;
  for (let i = 0; i < 36; i++) {
    anim.update(1 / 60, 'run', 0);
    maxLegAmp = Math.max(maxLegAmp, Math.abs(anim.finalPose.leftLeg.rot[0]));
  }
  assert.ok(maxLegAmp > 0.65, `Expected full run stride amplitude (>0.65 rad), got ${maxLegAmp.toFixed(3)}`);
});

test('upper-body attack combo layers cleanly over running lower-body and alternates combo hits', () => {
  const anim = new RigAnimator({
    attackStyle: 'melee',
    castStyle: 'slam',
    castDuration: 1.15,
  });

  // Warm up run
  for (let i = 0; i < 15; i++) anim.update(1 / 60, 'run', 0);

  // Trigger combo hit 1 while running
  anim.triggerAttack();
  assert.ok(anim.getActiveClipName().includes('attack_melee_1'));

  let sawAttackHitEvent = false;
  let sawLegMotionDuringAttack = false;
  const startLeg = anim.finalPose.leftLeg.rot[0];
  for (let i = 0; i < 25; i++) {
    const events = anim.update(1 / 60, 'run', 0);
    if (events.includes('attack_hit')) sawAttackHitEvent = true;
    if (Math.abs(anim.finalPose.leftLeg.rot[0] - startLeg) > 0.35) sawLegMotionDuringAttack = true;
  }

  assert.equal(sawAttackHitEvent, true, 'Attack clip should fire attack_hit event');
  assert.equal(sawLegMotionDuringAttack, true, 'Legs must keep running during upper-body attack');

  // Next attack triggers combo hit 2
  anim.triggerAttack();
  assert.ok(anim.getActiveClipName().includes('attack_melee_2'));
});

test('signature cast emits timed FX markers and does not get interrupted by basic attacks', () => {
  const anim = new RigAnimator({
    attackStyle: 'melee',
    castStyle: 'slam',
    castDuration: 1.15,
  });

  anim.triggerCast();
  assert.equal(anim.isCastActive(), true);
  // Attempting basic attack mid-cast must not clobber cast
  anim.triggerAttack();
  assert.equal(anim.isCastActive(), true);

  const fired: string[] = [];
  for (let i = 0; i < 80; i++) {
    fired.push(...anim.update(1 / 60, 'idle', 0));
  }
  assert.ok(fired.includes('cast_slash'), 'Cast clip emits cast_slash marker');
  assert.ok(fired.includes('cast_impact'), 'Cast clip emits cast_impact marker');
  assert.equal(anim.isCastActive(), false, 'Cast completes cleanly and returns to base locomotion');
});

test('second-order spring bone converges smoothly without NaN or blowup across variable dt', () => {
  const state = { value: 0, velocity: 0 };
  for (let i = 0; i < 120; i++) {
    const dt = i % 7 === 0 ? 0.048 : 1 / 60;
    stepSpring(state, 1.0, dt, { stiffness: 110, damping: 14, min: -1, max: 2 });
    assert.ok(Number.isFinite(state.value) && Number.isFinite(state.velocity));
  }
  assert.ok(Math.abs(state.value - 1.0) < 0.02, `Spring should converge near 1.0, got ${state.value}`);
});
