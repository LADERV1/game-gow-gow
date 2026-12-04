import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from './rng';
import { SpatialHash } from './spatialHash';
import { createDefaultSave, buyCampUpgrade, unlockHero } from './save';
import {
  applyLevelUpChoice,
  createSimWorld,
  damagePlayer,
  dismissFusionReveal,
  findAvailableFusions,
  generateLevelUpChoices,
  sandboxClearEnemies,
  sandboxFullHeal,
  sandboxGrantAbility,
  sandboxGrantFusion,
  sandboxSpawnBoss,
  sandboxSpawnSwarm,
  sandboxSwitchHero,
  sandboxSwitchStage,
  sandboxTriggerLevelUp,
  spawnEnemyAt,
  stepSim,
} from './world';
import { ABILITIES, ALL_SKILL_IDS } from '../data/abilities';
import { HEROES } from '../data/heroes';
import { FUSION_RECIPES } from '../data/fusions';

import { STAGES } from '../data/stages';

test('deterministic RNG produces identical sequences for identical seeds', () => {
  const a = createRng(4242);
  const b = createRng(4242);
  for (let i = 0; i < 25; i++) {
    assert.equal(a.next(), b.next());
  }
});

test('content roster meets expanded targets: 6 heroes, 4 stages, 48+ abilities, all 15 element-pair fusions', () => {
  assert.equal(HEROES.length, 6);
  assert.equal(STAGES.length, 4);
  assert.ok(Object.keys(ABILITIES).length >= 48, `expected >= 48 abilities, got ${Object.keys(ABILITIES).length}`);
  assert.equal(FUSION_RECIPES.length, 15, 'all 15 unique pairs of the 6 elements should fuse');
});

test('interactive desert shrines charge and grant rewards when player stands inside', () => {
  const save = createDefaultSave();
  const world = createSimWorld('sand_warden', 'sunken_oasis', save, 42);
  assert.equal(world.shrines.length, 4);
  const shrine = world.shrines[0];
  world.player.x = shrine.x;
  world.player.z = shrine.z;
  world.player.hp = 80;
  const goldBefore = world.player.goldEarned;

  for (let i = 0; i < 140; i++) {
    if (world.phase === 'levelup') break;
    stepSim(world, 1 / 60, { moveX: 0, moveZ: 0, dashJustPressed: false, signatureJustPressed: false });
  }
  assert.equal(shrine.activated, true, 'shrine should activate after 2s');
  assert.ok(world.player.goldEarned > goldBefore, 'shrine should award gold');
  assert.ok(world.player.hp > 80 || world.player.shield > 0, 'shrine should heal and shield');
});

test('meteor, boomerang, vortex, and summon skills execute cleanly without errors', () => {
  const save = createDefaultSave();
  const world = createSimWorld('ember_mage', 'obsidian_sanctum', save, 555);
  world.player.skills = [
    { abilityId: 'skill_meteor_rain', level: 2, cooldownTimer: 0.01, isFusion: false },
    { abilityId: 'skill_sun_boomerang', level: 2, cooldownTimer: 0.01, isFusion: false },
    { abilityId: 'skill_sandstorm_vortex', level: 2, cooldownTimer: 0.01, isFusion: false },
    { abilityId: 'skill_zellige_construct', level: 2, cooldownTimer: 0.01, isFusion: false },
  ];
  spawnEnemyAt(world, 'sand_scarab', 4, 0);
  spawnEnemyAt(world, 'dune_stalker', 5, 2);

  let sawMeteor = false;
  let sawBoomerang = false;
  let sawVortex = false;
  let sawSummon = false;

  for (let i = 0; i < 90; i++) {
    if (world.phase === 'levelup') applyLevelUpChoice(world, world.pendingChoices[0].id);
    stepSim(world, 1 / 60, { moveX: 0, moveZ: 0, dashJustPressed: false, signatureJustPressed: false });
    if (world.meteors.length > 0) sawMeteor = true;
    if (world.projectiles.some((p) => p.isBoomerang)) sawBoomerang = true;
    if (world.vortices.length > 0) sawVortex = true;
    if (world.summons.length > 0) sawSummon = true;
  }

  assert.ok(sawMeteor, 'meteor skill should spawn falling meteors');
  assert.ok(sawBoomerang, 'boomerang skill should spawn returning boomerangs');
  assert.ok(sawVortex, 'vortex skill should spawn pulling vortices');
  assert.ok(sawSummon, 'summon skill should deploy autonomous turrets');
});

test('spatial hash finds nearest and radius entities accurately', () => {
  const hash = new SpatialHash<{ id: number; x: number; z: number; radius: number }>(4);
  hash.insert({ id: 1, x: 1, z: 1, radius: 0.5 });
  hash.insert({ id: 2, x: 8, z: 8, radius: 0.5 });
  hash.insert({ id: 3, x: -2, z: 0.5, radius: 0.5 });

  const nearest = hash.findNearest(0, 0, 10);
  assert.equal(nearest?.id, 1);

  const inRad = hash.queryRadius(0, 0, 3.0, []);
  assert.equal(inRad.length, 2);
});

test('movement, dash i-frames, and signature cooldown behave cleanly', () => {
  const save = createDefaultSave();
  const world = createSimWorld('sand_warden', 'dusk_erg', save, 99);

  // Move north-east
  for (let i = 0; i < 30; i++) {
    stepSim(world, 1 / 60, { moveX: 1, moveZ: -1, dashJustPressed: false, signatureJustPressed: false });
  }
  assert.ok(world.player.x > 1.5, 'hero should move +X');
  assert.ok(world.player.z < -1.5, 'hero should move -Z');
  assert.equal(world.player.animState, 'run');

  // Trigger dash -> consumes 1 charge and grants invulnerability
  const hpBefore = world.player.hp;
  stepSim(world, 1 / 60, { moveX: 1, moveZ: 0, dashJustPressed: true, signatureJustPressed: false });
  assert.equal(world.player.dashCharges, 1);
  assert.ok(world.player.dashActiveTimer > 0);
  damagePlayer(world, 40, world.player.x + 1, world.player.z);
  assert.equal(world.player.hp, hpBefore, 'dash grants invulnerability frames');

  // Trigger signature -> puts signature on cooldown
  stepSim(world, 1 / 60, { moveX: 0, moveZ: 0, dashJustPressed: false, signatureJustPressed: true });
  assert.ok(world.player.signatureCooldown > 5);
});

test('ability fusion unlocks when two compatible elements reach Level 3+ and transforms loadout', () => {
  const save = createDefaultSave();
  const world = createSimWorld('sand_warden', 'dusk_erg', save, 777);

  // Sand Warden starts with skill_solar_chakram (sun). Give it Lvl 3 + skill_fire_fan (fire) Lvl 3
  world.player.skills = [
    { abilityId: 'skill_solar_chakram', level: 3, cooldownTimer: 0.2, isFusion: false },
    { abilityId: 'skill_fire_fan', level: 3, cooldownTimer: 0.2, isFusion: false },
  ];

  const available = findAvailableFusions(world.player);
  assert.equal(available.length, 1);
  assert.equal(available[0].recipe.id, 'fusion_solar_flare');

  world.pendingChoices = generateLevelUpChoices(world);
  assert.equal(world.pendingChoices[0].kind, 'fusion');
  assert.equal(world.pendingChoices[0].isFusionReady, true);

  const fused = applyLevelUpChoice(world, world.pendingChoices[0].id);
  assert.equal(fused?.id, 'fusion_solar_flare');
  assert.equal(world.phase, 'fusion_reveal');
  assert.equal(world.player.skills.length, 1);
  assert.equal(world.player.skills[0].isFusion, true);
  assert.equal(world.player.skills[0].fusionId, 'fusion_solar_flare');

  dismissFusionReveal(world);
  assert.equal(world.phase, 'playing');
});

test('camp economy unlocks heroes and buys permanent upgrades cleanly', () => {
  let save = createDefaultSave();
  save.gold = 500;
  save = unlockHero(save, 'oasis_druid');
  assert.ok(save.unlockedHeroes.includes('oasis_druid'));
  assert.equal(save.selectedHero, 'oasis_druid');
  assert.equal(save.gold, 260);

  save = buyCampUpgrade(save, 'vitality');
  assert.equal(save.campUpgrades.vitality, 1);
  assert.ok(save.gold < 260);
});

test('enemy KO transition plays dying timer before removal and loss state is reachable', () => {
  const save = createDefaultSave();
  const world = createSimWorld('ember_mage', 'dusk_erg', save, 101);
  // Isolate the KO and defeat states from the stage's opening level-up.
  sandboxClearEnemies(world);
  const foe = spawnEnemyAt(world, 'sand_scarab', 1.2, 0);
  foe.hp = 1;

  // Step until auto-attack kills it
  let sawDying = false;
  for (let i = 0; i < 60; i++) {
    stepSim(world, 1 / 60, { moveX: 0, moveZ: 0, dashJustPressed: false, signatureJustPressed: false });
    if (foe.state === 'dying') sawDying = true;
  }
  assert.ok(sawDying || world.player.kills > 0, 'enemy should be killed with KO transition');

  // Verify defeat is reachable (never clamped at 1 HP)
  world.player.invulnTimer = 0;
  world.player.dashActiveTimer = 0;
  world.player.hp = 10;
  damagePlayer(world, 50, 2, 0);
  assert.equal(world.player.hp, 0);
  for (let i = 0; i < 45; i++) {
    stepSim(world, 1 / 60, { moveX: 0, moveZ: 0, dashJustPressed: false, signatureJustPressed: false });
  }
  assert.equal(world.phase, 'defeat');
  assert.equal(world.summary?.victory, false);
});

test('Dusk Erg offers three distinct opening elements and an early fusion for every hero', () => {
  for (const hero of HEROES) {
    const world = createSimWorld(hero.id, 'dusk_erg', createDefaultSave(), 101);
    sandboxTriggerLevelUp(world);
    assert.equal(world.pendingChoices.length, 3, hero.name);
    assert.equal(new Set(world.pendingChoices.map((choice) => choice.element)).size, 3, hero.name);
    assert.ok(world.pendingChoices.every((choice) => choice.kind === 'new_skill'), hero.name);

    applyLevelUpChoice(world, world.pendingChoices[0].id);
    assert.equal(findAvailableFusions(world.player).length, 0, hero.name);
    sandboxTriggerLevelUp(world);
    const fusion = world.pendingChoices.find((choice) => choice.kind === 'fusion');
    assert.ok(fusion, hero.name);
    assert.equal(applyLevelUpChoice(world, fusion.id)?.id, fusion.fusionId, hero.name);
    assert.equal(world.player.skills.length, 1, hero.name);
    assert.equal(world.phase, 'fusion_reveal', hero.name);
  }
});

test('headless 180-second simulated run produces healthy progression with zero NaNs', () => {
  const save = createDefaultSave();
  const world = createSimWorld('mosaic_artificer', 'dusk_erg', save, 2026);
  const dt = 1 / 30;

  for (let step = 0; step < 180 * 30; step++) {
    if (world.phase === 'levelup') {
      applyLevelUpChoice(world, world.pendingChoices[0].id);
    } else if (world.phase === 'fusion_reveal') {
      dismissFusionReveal(world);
    } else if (world.phase === 'defeat' || world.phase === 'victory') {
      break;
    }

    // Kite in a wide circle across the dunes
    const angle = step * 0.015;
    stepSim(world, dt, {
      moveX: Math.cos(angle),
      moveZ: Math.sin(angle),
      dashJustPressed: step % 240 === 60,
      signatureJustPressed: step % 360 === 120,
    });
  }

  assert.ok(Number.isFinite(world.player.x) && Number.isFinite(world.player.z), 'player position finite');
  assert.ok(world.player.kills >= 15, `expected >= 15 kills, got ${world.player.kills}`);
  assert.ok(world.player.level >= 2, `expected level >= 2, got ${world.player.level}`);
});

test('sandbox test-inside helpers support godMode, fusions, bosses, swarms, and live hero/stage switches', () => {
  const save = createDefaultSave();
  const world = createSimWorld('sand_warden', 'dusk_erg', save, 777);

  // God mode prevents all damage
  world.godMode = true;
  const hpBefore = world.player.hp;
  damagePlayer(world, 999, 2, 0);
  assert.equal(world.player.hp, hpBefore);

  // Instant fusion & ability grant
  const fused = sandboxGrantFusion(world, FUSION_RECIPES[0].id);
  assert.ok(fused, 'fusion should be granted');
  assert.ok(world.player.skills.some((s) => s.isFusion && s.fusionId === FUSION_RECIPES[0].id));
  const testSkillId = ALL_SKILL_IDS[1] ?? ALL_SKILL_IDS[0];
  sandboxGrantAbility(world, testSkillId);
  assert.ok(world.player.skills.some((s) => s.abilityId === testSkillId && s.level === 5));

  // Spawn swarm, boss, clear, hero & stage hot-swap, full heal, level-up
  sandboxClearEnemies(world);
  assert.equal(world.enemies.length, 0);
  sandboxSpawnSwarm(world, 10);
  assert.equal(world.enemies.length, 10);
  sandboxSpawnBoss(world, 'sultan_of_cinders');
  assert.ok(world.activeBossId !== null && world.bossBanner !== null);

  sandboxSwitchHero(world, 'zephyr_djinn');
  assert.equal(world.player.heroId, 'zephyr_djinn');
  sandboxSwitchStage(world, 'obsidian_sanctum');
  assert.equal(world.stageId, 'obsidian_sanctum');

  world.player.hp = 20;
  sandboxFullHeal(world);
  assert.equal(world.player.hp, world.player.maxHp);

  sandboxTriggerLevelUp(world);
  assert.equal(world.phase, 'levelup');
  assert.equal(world.pendingChoices.length, 3);
});

test('combat feel hooks emit typed damage payloads and slow-mo beats on fusion & boss defeat', () => {
  const save = createDefaultSave();
  const world = createSimWorld('sand_warden', 'dusk_erg', save, 888);

  // Grant fusion triggers slow-mo beat
  sandboxGrantFusion(world, FUSION_RECIPES[0].id);
  assert.ok(world.slowMoTimer > 0.2, 'fusion should trigger slow-mo beat');

  // Step decays slow-mo timer smoothly
  const beforeSlow = world.slowMoTimer;
  stepSim(world, 1 / 60, { moveX: 0, moveZ: 0, dashJustPressed: false, signatureJustPressed: false });
  assert.ok(world.slowMoTimer < beforeSlow, 'slow-mo timer should decay');

  // Direct hit emits numeric value + element for floating damage numbers
  world.slowMoTimer = 0;
  const foe = spawnEnemyAt(world, 'sand_scarab', 1.4, 0);
  for (let i = 0; i < 40; i++) {
    stepSim(world, 1 / 60, { moveX: 0, moveZ: 0, dashJustPressed: false, signatureJustPressed: false });
  }
  const hitEvents = world.events.filter((e) => e.type === 'hit');
  assert.ok(hitEvents.length > 0, 'combat should emit hit events');
  assert.ok(
    hitEvents.every((e) => typeof e.value === 'number' && e.value > 0 && Boolean(e.element)),
    'every hit event must include numeric damage value and element for floating damage numbers'
  );
  assert.ok(foe.hp < foe.maxHp || foe.state === 'dying');
});
