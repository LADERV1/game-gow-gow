import { ABILITIES, ALL_SKILL_IDS } from '../data/abilities';
import { ENEMIES } from '../data/enemies';
import { FUSION_MAP, FUSION_RECIPES, findFusionForElements } from '../data/fusions';
import { HERO_MAP } from '../data/heroes';
import { STAGE_MAP } from '../data/stages';
import {
  ELEMENT_META,
  type AbilityDef,
  type ElementType,
  type EnemyTypeId,
  type FusionRecipe,
  type HeroId,
  type LevelUpChoice,
  type ProjectileVisualStyle,
  type SaveData,
  type SimEvent,
  type StageId,
  type StatusType,
} from '../data/types';
import { DUSK_ERG_OPENING, getDuskErgOpeningChoices } from './duskErgOpening';
import { createRng, type Rng } from './rng';
import { SpatialHash } from './spatialHash';

export const WORLD_RADIUS = 72;
export const MAX_SKILL_SLOTS = 6;
export const MAX_SKILL_LEVEL = 5;
export const FUSION_MIN_LEVEL = 3;

export type HeroAnimState = 'idle' | 'run' | 'cast' | 'dash' | 'hit' | 'dead';

export interface ActiveSkill {
  abilityId: string;
  level: number;
  cooldownTimer: number;
  isFusion: boolean;
  fusionId?: string;
}

export interface PlayerSim {
  heroId: HeroId;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  hp: number;
  maxHp: number;
  shield: number;
  moveSpeed: number;
  armor: number;
  critChance: number;
  pickupRadius: number;
  might: number;
  cooldownHaste: number;
  goldMult: number;
  xp: number;
  xpToNext: number;
  level: number;
  kills: number;
  goldEarned: number;
  damageDealt: number;
  damageTaken: number;
  dashCharges: number;
  maxDashCharges: number;
  dashRechargeTimer: number;
  dashRechargeDuration: number;
  dashActiveTimer: number;
  dashDirX: number;
  dashDirZ: number;
  invulnTimer: number;
  signatureCooldown: number;
  signatureMaxCooldown: number;
  basicCooldown: number;
  castAnimTimer: number;
  hitAnimTimer: number;
  animState: HeroAnimState;
  distTraveled: number;
  skills: ActiveSkill[];
  fusionsCreated: string[];
  dashBufferTimer: number;
  sigBufferTimer: number;
}

export interface EnemySim {
  id: number;
  typeId: EnemyTypeId;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  state: 'chase' | 'windup' | 'attack' | 'recover' | 'dying';
  stateTimer: number;
  attackCooldown: number;
  chargeDirX: number;
  chargeDirZ: number;
  strafeSign: number;
  hitFlashTimer: number;
  deathTimer: number;
  walkPhase: number;
  hasAttackToken: boolean;
  statuses: Partial<Record<StatusType, { timer: number; stacks: number; tickTimer: number }>>;
}

export interface ProjectileSim {
  id: number;
  fromEnemy: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  life: number;
  pierce: number;
  knockback: number;
  element: ElementType;
  colorHex: number;
  secondaryHex?: number;
  statusChance: number;
  isFusion: boolean;
  visualStyle: ProjectileVisualStyle;
  isBoomerang?: boolean;
  returnTimer?: number;
  returning?: boolean;
  hitIds: Set<number>;
}

export interface ZoneSim {
  id: number;
  x: number;
  z: number;
  radius: number;
  damage: number;
  duration: number;
  maxDuration: number;
  tickTimer: number;
  element: ElementType;
  colorHex: number;
  secondaryHex?: number;
  healsPlayer: boolean;
  isFusion: boolean;
}

export interface MeteorSim {
  id: number;
  x: number;
  z: number;
  startX: number;
  startZ: number;
  fallTimer: number;
  maxFallTime: number;
  radius: number;
  damage: number;
  knockback: number;
  element: ElementType;
  colorHex: number;
  secondaryHex?: number;
  statusChance: number;
  leaveZoneDuration: number;
  healsPlayer: boolean;
  isFusion: boolean;
}

export interface VortexSim {
  id: number;
  x: number;
  z: number;
  radius: number;
  damage: number;
  duration: number;
  maxDuration: number;
  tickTimer: number;
  pullStrength: number;
  element: ElementType;
  colorHex: number;
  secondaryHex?: number;
  healsPlayer: boolean;
  isFusion: boolean;
}

export interface SummonSim {
  id: number;
  x: number;
  z: number;
  duration: number;
  maxDuration: number;
  fireTimer: number;
  fireInterval: number;
  damage: number;
  range: number;
  knockback: number;
  statusChance: number;
  element: ElementType;
  colorHex: number;
  secondaryHex?: number;
  visualStyle: ProjectileVisualStyle;
  isFusion: boolean;
}

export interface WorldShrine {
  id: number;
  name: string;
  x: number;
  z: number;
  radius: number;
  charge: number; // 0..1
  activated: boolean;
  colorHex: number;
}

export interface OrbitBladeVisual {
  x: number;
  z: number;
  angle: number;
  colorHex: number;
  secondaryHex?: number;
  radius: number;
  isFusion: boolean;
}

export interface PickupSim {
  id: number;
  kind: 'xp' | 'gold' | 'heal' | 'catalyst';
  x: number;
  z: number;
  value: number;
  magnetized: boolean;
  age: number;
}

export interface WorldObstacle {
  x: number;
  z: number;
  radius: number;
  kind: 'pillar' | 'arch' | 'palm' | 'rock' | 'lantern' | 'oasis';
  rotation: number;
  scale: number;
}

export interface InputState {
  moveX: number;
  moveZ: number;
  dashJustPressed: boolean;
  signatureJustPressed: boolean;
}

export interface BossBannerState {
  name: string;
  subtitle: string;
  timer: number;
}

export interface RunSummary {
  victory: boolean;
  heroId: HeroId;
  stageId: StageId;
  elapsedSec: number;
  level: number;
  kills: number;
  goldEarned: number;
  damageDealt: number;
  damageTaken: number;
  fusionsCreated: string[];
  bossHpPct: number | null;
}

export interface SimWorld {
  seed: number;
  rng: Rng;
  stageId: StageId;
  elapsedSec: number;
  wave: number;
  phase: 'playing' | 'levelup' | 'fusion_reveal' | 'victory' | 'defeat';
  timeScale: number;
  hitstopTimer: number;
  slowMoTimer: number;
  shakeTrauma: number;
  shakeDirX: number;
  shakeDirZ: number;
  player: PlayerSim;
  enemies: EnemySim[];
  projectiles: ProjectileSim[];
  zones: ZoneSim[];
  meteors: MeteorSim[];
  vortices: VortexSim[];
  summons: SummonSim[];
  orbits: OrbitBladeVisual[];
  pickups: PickupSim[];
  obstacles: WorldObstacle[];
  shrines: WorldShrine[];
  events: SimEvent[];
  pendingChoices: LevelUpChoice[];
  pendingFusionReveal: FusionRecipe | null;
  bossBanner: BossBannerState | null;
  activeBossId: number | null;
  miniBossSpawned: boolean;
  bossSpawned: boolean;
  arenaCenterX: number;
  arenaCenterZ: number;
  arenaRadius: number;
  spawnTimer: number;
  eliteTimer: number;
  nextEntityId: number;
  activeAttackTokens: number;
  maxAttackTokens: number;
  defeatDelayTimer: number;
  godMode: boolean;
  summary: RunSummary | null;
  spatial: SpatialHash<EnemySim>;
}

const SCRATCH_NEARBY: EnemySim[] = [];

export function generateStageShrines(stageId: StageId): WorldShrine[] {
  const accent = STAGE_MAP[stageId].accentHex;
  return [
    { id: 1, name: 'Sun Citadel Shrine', x: 0, z: -32, radius: 3.4, charge: 0, activated: false, colorHex: 0xffc247 },
    { id: 2, name: 'Oasis Spring Shrine', x: 32, z: 0, radius: 3.4, charge: 0, activated: false, colorHex: 0x7be08a },
    { id: 3, name: 'Caravan Bazaar Shrine', x: 0, z: 32, radius: 3.4, charge: 0, activated: false, colorHex: accent },
    { id: 4, name: 'Kasbah Ruin Shrine', x: -32, z: 0, radius: 3.4, charge: 0, activated: false, colorHex: 0xff5fa8 },
  ];
}

export function generateStageObstacles(stageId: StageId, seed: number): WorldObstacle[] {
  const rng = createRng(seed ^ 0x51a7e123);
  const stage = STAGE_MAP[stageId];
  const obstacles: WorldObstacle[] = [];

  const pushUnique = (obs: WorldObstacle, minDistSq = 12) => {
    // Keep shrine pads clear
    const shrines = [
      [0, -32],
      [32, 0],
      [0, 32],
      [-32, 0],
    ];
    for (const [sx, sz] of shrines) {
      const dx = obs.x - sx;
      const dz = obs.z - sz;
      if (dx * dx + dz * dz < 25) return;
    }
    for (let j = 0; j < obstacles.length; j++) {
      const dx = obstacles[j].x - obs.x;
      const dz = obstacles[j].z - obs.z;
      if (dx * dx + dz * dz < minDistSq) return;
    }
    obstacles.push(obs);
  };

  // 1. CENTRAL ZELLIGE COURTYARD: 4 grand cardinal Kasbah Arch Gates flanking the 4 caravan roads!
  // Plus warm brass lanterns lighting the courtyard approaches.
  const gateDist = 15.5;
  const gateSpecs: Array<[number, number, number]> = [
    [0, -gateDist, 0],
    [0, gateDist, Math.PI],
    [gateDist, 0, Math.PI / 2],
    [-gateDist, 0, -Math.PI / 2],
  ];
  for (const [gx, gz, rot] of gateSpecs) {
    // Arch pillars sit slightly off the road centerline so the central lane stays 100% passable!
    const perpX = Math.cos(rot);
    const perpZ = -Math.sin(rot);
    pushUnique({ x: gx + perpX * 4.4, z: gz + perpZ * 4.4, radius: 1.05, kind: 'pillar', rotation: rot, scale: 1.15 }, 4);
    pushUnique({ x: gx - perpX * 4.4, z: gz - perpZ * 4.4, radius: 1.05, kind: 'pillar', rotation: rot, scale: 1.15 }, 4);
    pushUnique({ x: gx + perpX * 6.5, z: gz + perpZ * 6.5, radius: 0.45, kind: 'lantern', rotation: rot, scale: 1.05 }, 4);
  }

  if (stageId === 'dusk_erg') {
    // Low remnants flank the entrance and leave the central combat lane open.
    pushUnique({ x: -3.7, z: -6.1, radius: 0.92, kind: 'pillar', rotation: 0.36, scale: 0.76 }, 4);
    pushUnique({ x: 3.5, z: -7.9, radius: 0.64, kind: 'rock', rotation: -0.5, scale: 0.88 }, 4);
    pushUnique({ x: 4.1, z: -4.2, radius: 0.43, kind: 'lantern', rotation: -0.2, scale: 0.78 }, 4);
  }

  // Iconic North-East & North-West courtyard framing arches visible immediately on run start
  pushUnique({ x: 9.8, z: -11.5, radius: 1.1, kind: 'arch', rotation: -0.52, scale: 1.2 }, 4);
  pushUnique({ x: -10.2, z: -11.2, radius: 1.1, kind: 'arch', rotation: 0.52, scale: 1.15 }, 4);
  pushUnique({ x: 7.4, z: -7.2, radius: 0.45, kind: 'lantern', rotation: 0, scale: 1.0 }, 4);
  pushUnique({ x: -7.4, z: -7.2, radius: 0.45, kind: 'lantern', rotation: Math.PI, scale: 1.0 }, 4);

  // 2. EAST LANDMARK — SHIMMERING OASIS BASIN + PALM GROVE (+32, 0)
  pushUnique({ x: 38.5, z: -5.5, radius: 0.0, kind: 'oasis', rotation: 0, scale: 1.25 }, 4);
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2 + 0.35;
    pushUnique(
      {
        x: 38.5 + Math.cos(a) * 6.4,
        z: -5.5 + Math.sin(a) * 6.4,
        radius: 0.65,
        kind: 'palm',
        rotation: a,
        scale: 1.05 + (p % 3) * 0.14,
      },
      6
    );
  }

  // 3. NORTH LANDMARK — SUN CITADEL COLONNADE (0, -32)
  for (const sx of [-6.5, 6.5]) {
    for (const sz of [-27, -37]) {
      pushUnique({ x: sx, z: sz, radius: 1.0, kind: 'pillar', rotation: 0, scale: 1.2 }, 6);
    }
  }
  pushUnique({ x: 0, z: -41.5, radius: 1.15, kind: 'arch', rotation: 0, scale: 1.35 }, 6);

  // 4. SOUTH LANDMARK — SUNKEN BAZAAR RUINS (0, +32)
  pushUnique({ x: -7.2, z: 32, radius: 1.15, kind: 'arch', rotation: 1.2, scale: 1.15 }, 6);
  pushUnique({ x: 7.2, z: 32, radius: 1.15, kind: 'arch', rotation: -1.2, scale: 1.15 }, 6);
  pushUnique({ x: -5.5, z: 26, radius: 0.48, kind: 'lantern', rotation: 0.4, scale: 1.05 }, 4);
  pushUnique({ x: 5.5, z: 26, radius: 0.48, kind: 'lantern', rotation: -0.4, scale: 1.05 }, 4);

  // 5. WEST LANDMARK — KASBAH AMPHITHEATER (-32, 0)
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 0.55 + (i / 5) * Math.PI * 0.9;
    pushUnique(
      {
        x: -32 + Math.cos(a) * 8.2,
        z: Math.sin(a) * 8.2,
        radius: 1.0,
        kind: i % 2 === 0 ? 'pillar' : 'rock',
        rotation: a,
        scale: 1.12,
      },
      6
    );
  }

  // 6. STAGE-SPECIFIC BIOME ENRICHMENT (mid-ring scenic clusters keeping roads wide & open)
  if (stage.propTheme === 'oasis') {
    pushUnique({ x: -21, z: -22, radius: 0.0, kind: 'oasis', rotation: 0.4, scale: 1.15 }, 16);
    pushUnique({ x: 22, z: 24, radius: 0.0, kind: 'oasis', rotation: 1.1, scale: 1.1 }, 16);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.25;
      pushUnique({ x: Math.cos(a) * 26, z: Math.sin(a) * 26, radius: 0.65, kind: 'palm', rotation: a, scale: 1.15 }, 20);
    }
  } else if (stage.propTheme === 'kasbah' || stage.propTheme === 'sanctum') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      pushUnique(
        {
          x: Math.cos(a) * 25,
          z: Math.sin(a) * 25,
          radius: 1.1,
          kind: i % 2 === 0 ? 'arch' : 'pillar',
          rotation: a + Math.PI / 2,
          scale: 1.18,
        },
        24
      );
    }
  }

  // 7. Outer desert scatter (sandstone outcrops, ruined columns, oasis palms, road lanterns)
  const scatterCount = 26;
  for (let i = 0; i < scatterCount; i++) {
    const angle = (i / scatterCount) * Math.PI * 2 + rng.range(-0.14, 0.14);
    const dist = rng.range(22, 58);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    // Keep cardinal caravan roads unobstructed
    if (Math.abs(x) < 4.5 || Math.abs(z) < 4.5) continue;

    let kind: WorldObstacle['kind'] = 'rock';
    const roll = rng.next();
    if (stage.propTheme === 'oasis') {
      if (roll < 0.44) kind = 'palm';
      else if (roll < 0.66) kind = 'arch';
      else if (roll < 0.84) kind = 'lantern';
      else kind = 'rock';
    } else if (stage.propTheme === 'kasbah' || stage.propTheme === 'sanctum') {
      if (roll < 0.34) kind = 'arch';
      else if (roll < 0.68) kind = 'pillar';
      else if (roll < 0.86) kind = 'lantern';
      else kind = 'rock';
    } else {
      if (roll < 0.25) kind = 'arch';
      else if (roll < 0.48) kind = 'pillar';
      else if (roll < 0.7) kind = 'palm';
      else if (roll < 0.85) kind = 'lantern';
      else kind = 'rock';
    }

    const radius =
      kind === 'arch' ? 1.1 : kind === 'pillar' ? 1.0 : kind === 'palm' ? 0.65 : kind === 'lantern' ? 0.48 : 1.05;

    pushUnique(
      {
        x,
        z,
        radius,
        kind,
        rotation: rng.range(0, Math.PI * 2),
        scale: rng.range(0.9, 1.24),
      },
      48
    );
  }

  return obstacles;
}

export function createSimWorld(
  heroId: HeroId,
  stageId: StageId,
  save: SaveData,
  seed = 1337
): SimWorld {
  const hero = HERO_MAP[heroId];
  const stage = STAGE_MAP[stageId];
  const rng = createRng(seed);

  const vitLvl = save.campUpgrades.vitality ?? 0;
  const mightLvl = save.campUpgrades.might ?? 0;
  const swiftLvl = save.campUpgrades.swiftness ?? 0;
  const magLvl = save.campUpgrades.magnet ?? 0;
  const hasteLvl = save.campUpgrades.haste ?? 0;
  const greedLvl = save.campUpgrades.greed ?? 0;

  const maxHp = hero.stats.maxHp + vitLvl * 18;
  const sigDef = ABILITIES[hero.signatureAbilityId];

  const player: PlayerSim = {
    heroId,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    facing: 0,
    hp: maxHp,
    maxHp,
    shield: 0,
    moveSpeed: hero.stats.moveSpeed * (1 + swiftLvl * 0.05),
    armor: hero.stats.armor,
    critChance: hero.stats.critChance,
    pickupRadius: hero.stats.pickupRadius * (1 + magLvl * 0.18),
    might: hero.stats.might * (1 + mightLvl * 0.08),
    cooldownHaste: hero.stats.cooldownHaste * (1 + hasteLvl * 0.06),
    goldMult: stage.goldMult * (1 + greedLvl * 0.15),
    xp: 0,
    xpToNext: stageId === DUSK_ERG_OPENING.stageId ? DUSK_ERG_OPENING.firstLevelXp : 32,
    level: 1,
    kills: 0,
    goldEarned: 0,
    damageDealt: 0,
    damageTaken: 0,
    dashCharges: 2,
    maxDashCharges: 2,
    dashRechargeTimer: 0,
    dashRechargeDuration: 4.5,
    dashActiveTimer: 0,
    dashDirX: 0,
    dashDirZ: 1,
    invulnTimer: 0.4,
    signatureCooldown: 0,
    signatureMaxCooldown: sigDef.cooldown,
    basicCooldown: 0.15,
    castAnimTimer: 0,
    hitAnimTimer: 0,
    animState: 'idle',
    distTraveled: 0,
    skills: [
      {
        abilityId: hero.startingSkillId,
        level: 1,
        cooldownTimer: 0.4,
        isFusion: false,
      },
    ],
    fusionsCreated: [],
    dashBufferTimer: 0,
    sigBufferTimer: 0,
  };

  const world: SimWorld = {
    seed,
    rng,
    stageId,
    elapsedSec: 0,
    wave: 1,
    phase: 'playing',
    timeScale: 1,
    hitstopTimer: 0,
    slowMoTimer: 0,
    shakeTrauma: 0,
    shakeDirX: 0,
    shakeDirZ: 0,
    player,
    enemies: [],
    projectiles: [],
    zones: [],
    meteors: [],
    vortices: [],
    summons: [],
    orbits: [],
    pickups: [],
    obstacles: generateStageObstacles(stageId, seed),
    shrines: generateStageShrines(stageId),
    events: [],
    pendingChoices: [],
    pendingFusionReveal: null,
    bossBanner: null,
    activeBossId: null,
    miniBossSpawned: false,
    bossSpawned: false,
    arenaCenterX: 0,
    arenaCenterZ: 0,
    arenaRadius: WORLD_RADIUS,
    spawnTimer: stageId === DUSK_ERG_OPENING.stageId ? DUSK_ERG_OPENING.reinforcementAt : 0.35,
    eliteTimer: 48,
    nextEntityId: 1,
    activeAttackTokens: 0,
    maxAttackTokens: 4,
    defeatDelayTimer: 0,
    godMode: false,
    summary: null,
    spatial: new SpatialHash<EnemySim>(3.5),
  };

  if (stageId === DUSK_ERG_OPENING.stageId) {
    for (const angle of DUSK_ERG_OPENING.openingAngles) {
      const radius = DUSK_ERG_OPENING.openingRadius;
      spawnEnemyAt(world, 'sand_scarab', Math.sin(angle) * radius, Math.cos(angle) * radius);
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 + 0.3;
      spawnEnemyAt(world, 'sand_scarab', Math.cos(angle) * 12.5, Math.sin(angle) * 12.5);
    }
  }

  return world;
}

export function getAbilityDefForSkill(skill: ActiveSkill): AbilityDef {
  if (skill.isFusion && skill.fusionId && FUSION_MAP[skill.fusionId]) {
    return FUSION_MAP[skill.fusionId].ability;
  }
  return ABILITIES[skill.abilityId];
}

export function getScaledAbilityStats(def: AbilityDef, level: number, player: PlayerSim) {
  const lvlBonus = Math.max(0, level - 1);
  const fusionMult =
    def.isFusion && player.heroId === 'mosaic_artificer' ? 1.18 : 1.0;
  const damage = (def.damage + def.damagePerLevel * lvlBonus) * player.might * fusionMult;
  const rawCd = Math.max(0.12, def.cooldown + def.cooldownPerLevel * lvlBonus);
  const cooldown = rawCd / Math.max(0.5, player.cooldownHaste);
  const extraCount =
    def.countEveryLevels && def.countEveryLevels > 0
      ? Math.floor(lvlBonus / def.countEveryLevels)
      : 0;
  const count = def.count + extraCount;
  const radius = def.radius * (1 + lvlBonus * 0.08);
  return { damage, cooldown, count, radius };
}

export function findAvailableFusions(player: PlayerSim, allowOpeningPair = false): Array<{
  recipe: FusionRecipe;
  skillA: ActiveSkill;
  skillB: ActiveSkill;
}> {
  const results: Array<{ recipe: FusionRecipe; skillA: ActiveSkill; skillB: ActiveSkill }> = [];
  const usedRecipes = new Set(player.fusionsCreated);

  for (let i = 0; i < player.skills.length; i++) {
    const a = player.skills[i];
    if (a.isFusion) continue;
    const defA = ABILITIES[a.abilityId];
    if (!defA) continue;
    for (let j = i + 1; j < player.skills.length; j++) {
      const b = player.skills[j];
      if (b.isFusion) continue;
      const defB = ABILITIES[b.abilityId];
      if (!defB) continue;

      // Eligible if both >= FUSION_MIN_LEVEL (3) OR one is maxed (5) and other >= 2
      const ready =
        (a.level >= FUSION_MIN_LEVEL && b.level >= FUSION_MIN_LEVEL) ||
        (a.level >= MAX_SKILL_LEVEL && b.level >= 2) ||
        (b.level >= MAX_SKILL_LEVEL && a.level >= 2);
      if (!ready && !allowOpeningPair) continue;

      const recipe = findFusionForElements(defA.element, defB.element);
      if (recipe && !usedRecipes.has(recipe.id)) {
        usedRecipes.add(recipe.id);
        results.push({ recipe, skillA: a, skillB: b });
      }
    }
  }
  return results;
}

function canFuseOpeningPair(world: SimWorld): boolean {
  const { player } = world;
  return world.stageId === DUSK_ERG_OPENING.stageId
    && player.level === 3
    && player.skills.length === 2
    && player.fusionsCreated.length === 0;
}

export function generateLevelUpChoices(world: SimWorld): LevelUpChoice[] {
  const { player, rng } = world;
  if (world.stageId === DUSK_ERG_OPENING.stageId && player.level === 2 && player.skills.length === 1) {
    const openingChoices = getDuskErgOpeningChoices(player.skills[0].abilityId);
    if (openingChoices.length === 3) return openingChoices;
  }

  const choices: LevelUpChoice[] = [];
  const usedIds = new Set<string>();

  // 1. If a Fusion is ready, ALWAYS present it as the flagship highlighted card!
  const readyFusions = findAvailableFusions(player, canFuseOpeningPair(world));
  if (readyFusions.length > 0) {
    const pick = readyFusions[0];
    const defA = ABILITIES[pick.skillA.abilityId];
    const defB = ABILITIES[pick.skillB.abilityId];
    choices.push({
      id: `fuse_${pick.recipe.id}`,
      kind: 'fusion',
      title: pick.recipe.name,
      subtitle: `FUSION · ${pick.recipe.tagline}`,
      description: `${pick.recipe.description} Merges ${defA.name} + ${defB.name}.`,
      element: pick.recipe.elements[0],
      secondaryElement: pick.recipe.elements[1],
      fusionId: pick.recipe.id,
      isFusionReady: true,
    });
    usedIds.add(pick.recipe.id);
  }

  // Helper to check if acquiring/upgrading an element pairs with an existing owned element for a fusion
  const ownedElements = new Set<ElementType>();
  for (const s of player.skills) {
    if (!s.isFusion) {
      const d = ABILITIES[s.abilityId];
      if (d) ownedElements.add(d.element);
    }
  }

  const getFusionHintForElement = (el: ElementType): string | undefined => {
    for (const ownedEl of ownedElements) {
      if (ownedEl === el) continue;
      const recipe = findFusionForElements(ownedEl, el);
      if (recipe && !player.fusionsCreated.includes(recipe.id)) {
        return `Fuses with ${ELEMENT_META[ownedEl].label} -> ${recipe.name}`;
      }
    }
    return undefined;
  };

  // 2. Build candidate upgrade cards (existing skills < MAX_SKILL_LEVEL)
  const upgradeCandidates = player.skills
    .filter((s) => !s.isFusion && s.level < MAX_SKILL_LEVEL)
    .map((s) => ({ skill: s, def: ABILITIES[s.abilityId] }))
    .filter((x) => Boolean(x.def));

  // Sort to prioritize skills closest to fusion threshold
  upgradeCandidates.sort((a, b) => b.skill.level - a.skill.level);

  // 3. Build candidate new skill cards (if player has open skill slots)
  const ownedAbilityIds = new Set(player.skills.map((s) => s.abilityId));
  const canTakeNew = player.skills.length < MAX_SKILL_SLOTS;
  const newSkillCandidates = canTakeNew
    ? ALL_SKILL_IDS.filter((id) => !ownedAbilityIds.has(id)).map((id) => ABILITIES[id])
    : [];

  // Nudge one slot toward a fusion-compatible new skill if player only has 1 element so far
  if (ownedElements.size === 1 && newSkillCandidates.length > 0 && choices.length < 3) {
    const ownedEl = Array.from(ownedElements)[0];
    const compatible = newSkillCandidates.filter(
      (def) => def.element !== ownedEl && Boolean(findFusionForElements(ownedEl, def.element))
    );
    if (compatible.length > 0) {
      const pick = rng.pick(compatible);
      usedIds.add(pick.id);
      choices.push({
        id: `new_${pick.id}`,
        kind: 'new_skill',
        title: pick.name,
        subtitle: `NEW · ${ELEMENT_META[pick.element].label.toUpperCase()}`,
        description: pick.description,
        element: pick.element,
        abilityId: pick.id,
        targetLevel: 1,
        fusionHint: getFusionHintForElement(pick.element),
      });
    }
  }

  // Fill remaining slots mixing upgrades and new skills
  let safety = 0;
  while (choices.length < 3 && safety < 24) {
    safety++;
    const preferUpgrade =
      upgradeCandidates.length > 0 && (choices.length % 2 === 1 || !canTakeNew || rng.chance(0.58));

    if (preferUpgrade) {
      const idx = Math.min(upgradeCandidates.length - 1, Math.floor(rng.next() * upgradeCandidates.length));
      const cand = upgradeCandidates[idx];
      if (!usedIds.has(cand.def.id)) {
        usedIds.add(cand.def.id);
        const nextLvl = cand.skill.level + 1;
        choices.push({
          id: `upg_${cand.def.id}`,
          kind: 'upgrade_skill',
          title: cand.def.name,
          subtitle: `LVL ${cand.skill.level} -> ${nextLvl} · ${ELEMENT_META[cand.def.element].label.toUpperCase()}`,
          description: cand.def.description,
          element: cand.def.element,
          abilityId: cand.def.id,
          targetLevel: nextLvl,
          fusionHint: getFusionHintForElement(cand.def.element),
        });
      }
    } else if (newSkillCandidates.length > 0) {
      const cand = rng.pick(newSkillCandidates);
      if (!usedIds.has(cand.id)) {
        usedIds.add(cand.id);
        choices.push({
          id: `new_${cand.id}`,
          kind: 'new_skill',
          title: cand.name,
          subtitle: `NEW · ${ELEMENT_META[cand.element].label.toUpperCase()}`,
          description: cand.description,
          element: cand.element,
          abilityId: cand.id,
          targetLevel: 1,
          fusionHint: getFusionHintForElement(cand.element),
        });
      }
    } else {
      break;
    }
  }

  // Fallback passive desert blessings if all slots maxed
  const blessings: LevelUpChoice[] = [
    {
      id: 'bless_might',
      kind: 'passive_boost',
      title: 'Solar Might',
      subtitle: 'BLESSING · +12% DAMAGE',
      description: 'Empowers every basic, skill, signature, and fusion attack.',
      element: 'sun',
      passiveStat: 'might',
    },
    {
      id: 'bless_haste',
      kind: 'passive_boost',
      title: 'Zephyr Tempo',
      subtitle: 'BLESSING · +10% HASTE',
      description: 'Accelerates all auto-ability and Signature cooldowns.',
      element: 'storm',
      passiveStat: 'haste',
    },
    {
      id: 'bless_heal',
      kind: 'passive_boost',
      title: 'Oasis Nectar',
      subtitle: 'BLESSING · +24 MAX HP & HEAL',
      description: 'Increases maximum HP and restores 40% health immediately.',
      element: 'nature',
      passiveStat: 'heal',
    },
  ];
  for (const b of blessings) {
    if (choices.length >= 3) break;
    if (!usedIds.has(b.id)) {
      choices.push(b);
      usedIds.add(b.id);
    }
  }

  return choices;
}

export function applyLevelUpChoice(world: SimWorld, choiceId: string): FusionRecipe | null {
  const choice = world.pendingChoices.find((c) => c.id === choiceId) ?? world.pendingChoices[0];
  if (!choice) {
    world.phase = 'playing';
    world.timeScale = 1;
    world.pendingChoices = [];
    return null;
  }

  const { player } = world;
  let fusedRecipe: FusionRecipe | null = null;

  if (choice.kind === 'fusion' && choice.fusionId) {
    const ready = findAvailableFusions(player, canFuseOpeningPair(world)).find((r) => r.recipe.id === choice.fusionId);
    if (ready) {
      // Remove the two component skills and add the fused superpower!
      player.skills = player.skills.filter(
        (s) => s !== ready.skillA && s !== ready.skillB
      );
      player.skills.push({
        abilityId: ready.recipe.ability.id,
        level: MAX_SKILL_LEVEL,
        cooldownTimer: 0.1,
        isFusion: true,
        fusionId: ready.recipe.id,
      });
      player.fusionsCreated.push(ready.recipe.id);
      fusedRecipe = ready.recipe;

      // Celebration shockwave, brief invulnerability & dramatic slow-mo beat
      player.invulnTimer = Math.max(player.invulnTimer, 1.4);
      world.shakeTrauma = Math.min(1, world.shakeTrauma + 0.75);
      world.slowMoTimer = Math.max(world.slowMoTimer, 0.28);
      world.events.push({
        type: 'fusion',
        x: player.x,
        z: player.z,
        radius: 10,
        colorHex: ready.recipe.primaryHex,
        secondaryHex: ready.recipe.secondaryHex,
        label: ready.recipe.name,
      });
    }
  } else if (choice.kind === 'new_skill' && choice.abilityId) {
    player.skills.push({
      abilityId: choice.abilityId,
      level: 1,
      cooldownTimer: 0.2,
      isFusion: false,
    });
  } else if (choice.kind === 'upgrade_skill' && choice.abilityId) {
    const existing = player.skills.find((s) => s.abilityId === choice.abilityId && !s.isFusion);
    if (existing) {
      existing.level = Math.min(MAX_SKILL_LEVEL, existing.level + 1);
    }
  } else if (choice.kind === 'passive_boost') {
    if (choice.passiveStat === 'might') player.might *= 1.12;
    else if (choice.passiveStat === 'haste') player.cooldownHaste *= 1.1;
    else if (choice.passiveStat === 'moveSpeed') player.moveSpeed *= 1.08;
    else if (choice.passiveStat === 'heal' || choice.passiveStat === 'maxHp') {
      player.maxHp += 24;
      player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.4));
    }
  }

  world.pendingChoices = [];
  if (fusedRecipe) {
    world.pendingFusionReveal = fusedRecipe;
    world.phase = 'fusion_reveal';
    world.timeScale = 0.08;
  } else {
    world.phase = 'playing';
    world.timeScale = 1;
  }
  return fusedRecipe;
}

export function dismissFusionReveal(world: SimWorld): void {
  world.pendingFusionReveal = null;
  if (world.phase === 'fusion_reveal') {
    world.phase = 'playing';
    world.timeScale = 1;
  }
}

export function spawnEnemyAt(world: SimWorld, typeId: EnemyTypeId, x: number, z: number): EnemySim {
  const def = ENEMIES[typeId];
  const stage = STAGE_MAP[world.stageId];
  const timeScaleHp = 1 + (world.elapsedSec / 60) * 0.34;
  const timeScaleDmg = 1 + (world.elapsedSec / 60) * 0.14;
  const maxHp = Math.round(def.hp * stage.difficultyMult * timeScaleHp);

  const enemy: EnemySim = {
    id: world.nextEntityId++,
    typeId,
    x,
    z,
    vx: 0,
    vz: 0,
    facing: Math.atan2(world.player.x - x, world.player.z - z),
    radius: def.radius,
    hp: maxHp,
    maxHp,
    speed: def.speed * (1 + Math.min(0.28, world.elapsedSec / 600)),
    damage: Math.round(def.damage * stage.difficultyMult * timeScaleDmg),
    state: 'chase',
    stateTimer: 0,
    attackCooldown: world.rng.range(0.2, 0.7),
    chargeDirX: 0,
    chargeDirZ: 1,
    strafeSign: world.rng.chance(0.5) ? 1 : -1,
    hitFlashTimer: 0,
    deathTimer: 0,
    walkPhase: world.rng.range(0, Math.PI * 2),
    hasAttackToken: false,
    statuses: {},
  };
  world.enemies.push(enemy);
  return enemy;
}

function releaseAttackToken(world: SimWorld, enemy: EnemySim): void {
  if (enemy.hasAttackToken) {
    enemy.hasAttackToken = false;
    world.activeAttackTokens = Math.max(0, world.activeAttackTokens - 1);
  }
}

function applyStatus(enemy: EnemySim, element: ElementType, chance: number, rng: Rng): void {
  if (chance <= 0 || !rng.chance(chance)) return;
  const status = ELEMENT_META[element].status;
  const cur = enemy.statuses[status];
  if (cur) {
    cur.timer = Math.max(cur.timer, status === 'root' ? 2.1 : 3.6);
    cur.stacks = Math.min(3, cur.stacks + 1);
  } else {
    enemy.statuses[status] = {
      timer: status === 'root' ? 2.1 : 3.6,
      stacks: 1,
      tickTimer: 0.45,
    };
  }
}

export function damageEnemy(
  world: SimWorld,
  enemy: EnemySim,
  rawDamage: number,
  element: ElementType,
  knockback: number,
  fromX: number,
  fromZ: number,
  statusChance = 0.4,
  isHeavy = false
): void {
  if (enemy.state === 'dying' || enemy.hp <= 0) return;
  const { player, rng } = world;

  let dmg = rawDamage;
  let critChance = player.critChance;
  if (enemy.statuses.mark) {
    critChance += player.heroId === 'dune_shade' ? 0.28 : 0.16;
    dmg *= 1.18;
  }
  if (enemy.statuses.root && player.heroId === 'oasis_druid') {
    dmg *= 1.18;
  }

  const isCrit = rng.chance(Math.min(0.85, critChance));
  if (isCrit) dmg *= 1.65;
  const finalDmg = Math.max(1, Math.round(dmg));

  enemy.hp -= finalDmg;
  enemy.hitFlashTimer = 0.11;
  player.damageDealt += finalDmg;

  const def = ENEMIES[enemy.typeId];
  const kbResist = def.isBoss || def.isMiniBoss ? 0.08 : def.isElite ? 0.35 : def.behavior === 'tank' ? 0.4 : 1.0;
  const kbMult = player.heroId === 'sand_warden' && element === 'sun' ? 1.25 : 1.0;
  const dx = enemy.x - fromX;
  const dz = enemy.z - fromZ;
  const dist = Math.hypot(dx, dz) || 1;
  enemy.vx += (dx / dist) * knockback * kbResist * kbMult;
  enemy.vz += (dz / dist) * knockback * kbResist * kbMult;

  applyStatus(enemy, element, statusChance, rng);

  // Resonate detonation at 2+ stacks
  if (element === 'arcane' && enemy.statuses.resonate && enemy.statuses.resonate.stacks >= 2) {
    enemy.statuses.resonate.stacks = 0;
    const burstRadius = player.heroId === 'mosaic_artificer' ? 3.8 : 2.8;
    const nearby = world.spatial.queryRadius(enemy.x, enemy.z, burstRadius, []);
    world.events.push({
      type: 'ring',
      x: enemy.x,
      z: enemy.z,
      radius: burstRadius,
      colorHex: ELEMENT_META.arcane.hex,
    });
    for (const other of nearby) {
      if (other.id !== enemy.id && other.state !== 'dying') {
        other.hp -= Math.round(finalDmg * 0.55);
        other.hitFlashTimer = 0.07;
      }
    }
  }

  // Shock arc to nearby foe
  if (element === 'storm' && enemy.statuses.shock && rng.chance(0.4)) {
    const chainTarget = world.spatial.findNearest(
      enemy.x,
      enemy.z,
      4.5,
      (e) => e.id !== enemy.id && e.state !== 'dying'
    );
    if (chainTarget) {
      chainTarget.hp -= Math.round(finalDmg * 0.35);
      chainTarget.hitFlashTimer = 0.07;
      world.events.push({
        type: 'lightning',
        x: enemy.x,
        z: enemy.z,
        tx: chainTarget.x,
        tz: chainTarget.z,
        colorHex: ELEMENT_META.storm.hex,
      });
    }
  }

  world.events.push({
    type: 'hit',
    x: enemy.x,
    z: enemy.z,
    colorHex: ELEMENT_META[element].hex,
    value: finalDmg,
    crit: isCrit,
    element,
  });

  if (enemy.hp <= 0) {
    killEnemy(world, enemy, element, isHeavy || Boolean(def.isElite || def.isBoss || def.isMiniBoss));
  } else if (isHeavy) {
    world.hitstopTimer = Math.max(world.hitstopTimer, 0.032);
    world.shakeTrauma = Math.min(1, world.shakeTrauma + 0.16);
    world.shakeDirX = (dx / dist) * 0.45;
    world.shakeDirZ = (dz / dist) * 0.45;
  }
}

function killEnemy(world: SimWorld, enemy: EnemySim, element: ElementType, heavy: boolean): void {
  if (enemy.state === 'dying') return;
  releaseAttackToken(world, enemy);
  enemy.state = 'dying';
  enemy.deathTimer = 0.32;
  enemy.hp = 0;

  const def = ENEMIES[enemy.typeId];
  world.player.kills += 1;

  world.events.push({
    type: 'kill',
    x: enemy.x,
    z: enemy.z,
    colorHex: ELEMENT_META[element].hex,
    element,
    radius: def.scale,
    value: def.xpValue,
  });

  if (heavy) {
    world.hitstopTimer = Math.max(world.hitstopTimer, def.isBoss ? 0.08 : 0.04);
    world.shakeTrauma = Math.min(1, world.shakeTrauma + (def.isBoss ? 0.85 : 0.25));
  }

  // Drop XP sand-glass shard
  world.pickups.push({
    id: world.nextEntityId++,
    kind: 'xp',
    x: enemy.x + world.rng.range(-0.3, 0.3),
    z: enemy.z + world.rng.range(-0.3, 0.3),
    value: def.xpValue,
    magnetized: false,
    age: 0,
  });

  // Drop gold coins
  if (def.isElite || def.isBoss || def.isMiniBoss || world.rng.chance(0.32)) {
    world.pickups.push({
      id: world.nextEntityId++,
      kind: 'gold',
      x: enemy.x + world.rng.range(-0.6, 0.6),
      z: enemy.z + world.rng.range(-0.6, 0.6),
      value: Math.max(1, Math.round(def.goldValue * world.player.goldMult)),
      magnetized: false,
      age: 0,
    });
  }

  // Drop occasional Oasis heal drop or Elite Catalyst Relic
  if (def.isElite || def.isMiniBoss) {
    world.pickups.push({
      id: world.nextEntityId++,
      kind: 'catalyst',
      x: enemy.x,
      z: enemy.z,
      value: 1,
      magnetized: false,
      age: 0,
    });
  } else if (world.rng.chance(0.045) && world.player.hp < world.player.maxHp * 0.85) {
    world.pickups.push({
      id: world.nextEntityId++,
      kind: 'heal',
      x: enemy.x,
      z: enemy.z,
      value: 20,
      magnetized: false,
      age: 0,
    });
  }

  // Check boss victory!
  if (def.isBoss) {
    world.activeBossId = null;
    world.slowMoTimer = Math.max(world.slowMoTimer, 0.42);
    world.events.push({
      type: 'boss_defeat',
      x: enemy.x,
      z: enemy.z,
      colorHex: 0xffc247,
      radius: 12,
    });
    finalizeRun(world, true);
  } else if (def.isMiniBoss && world.activeBossId === enemy.id) {
    world.activeBossId = null;
  }
}

export function damagePlayer(world: SimWorld, rawDamage: number, fromX: number, fromZ: number): void {
  const { player } = world;
  if (world.godMode || player.invulnTimer > 0 || player.dashActiveTimer > 0 || world.phase !== 'playing') return;

  const mitigated = Math.max(2, Math.round(rawDamage - player.armor));
  let remaining = mitigated;
  if (player.shield > 0) {
    const absorbed = Math.min(player.shield, remaining);
    player.shield -= absorbed;
    remaining -= absorbed;
  }
  if (remaining > 0) {
    player.hp = Math.max(0, player.hp - remaining);
    player.damageTaken += remaining;
  }
  player.invulnTimer = 0.55;
  player.hitAnimTimer = 0.22;
  world.hitstopTimer = Math.max(world.hitstopTimer, 0.04);
  world.shakeTrauma = Math.min(1, world.shakeTrauma + 0.42);

  const dx = player.x - fromX;
  const dz = player.z - fromZ;
  const d = Math.hypot(dx, dz) || 1;
  player.vx += (dx / d) * 6.5;
  player.vz += (dz / d) * 6.5;
  world.shakeDirX = dx / d;
  world.shakeDirZ = dz / d;

  world.events.push({
    type: 'player_hit',
    x: player.x,
    z: player.z,
    colorHex: 0xff4c5b,
    value: mitigated,
  });

  if (player.hp <= 0) {
    player.animState = 'dead';
    world.defeatDelayTimer = 0.55;
  }
}

function finalizeRun(world: SimWorld, victory: boolean): void {
  if (world.summary) return;
  let bossHpPct: number | null = null;
  if (world.activeBossId !== null) {
    const boss = world.enemies.find((e) => e.id === world.activeBossId);
    if (boss) {
      bossHpPct = Math.max(0, Math.round((boss.hp / boss.maxHp) * 100));
    }
  }
  world.summary = {
    victory,
    heroId: world.player.heroId,
    stageId: world.stageId,
    elapsedSec: world.elapsedSec,
    level: world.player.level,
    kills: world.player.kills,
    goldEarned: world.player.goldEarned + (victory ? 120 : 0),
    damageDealt: Math.round(world.player.damageDealt),
    damageTaken: Math.round(world.player.damageTaken),
    fusionsCreated: [...world.player.fusionsCreated],
    bossHpPct,
  };
  world.phase = victory ? 'victory' : 'defeat';
  world.timeScale = 0;
}

function fireAbility(world: SimWorld, def: AbilityDef, level: number, isSignature = false): void {
  const { player, rng } = world;
  const { damage, count, radius } = getScaledAbilityStats(def, level, player);
  const primaryHex =
    def.isFusion && def.fusionElements
      ? ELEMENT_META[def.fusionElements[0]].hex
      : ELEMENT_META[def.element].hex;
  const secondaryHex =
    def.isFusion && def.fusionElements
      ? ELEMENT_META[def.fusionElements[1]].hex
      : undefined;

  const nearest = world.spatial.findNearest(
    player.x,
    player.z,
    def.range + 4,
    (e) => e.state !== 'dying'
  );
  const baseAngle = nearest
    ? Math.atan2(nearest.x - player.x, nearest.z - player.z)
    : player.facing;

  if (isSignature) {
    player.castAnimTimer = 0.42;
    world.shakeTrauma = Math.min(1, world.shakeTrauma + 0.52);
    world.events.push({
      type: 'signature',
      x: player.x,
      z: player.z,
      colorHex: primaryHex,
      radius: radius,
      label: def.name,
      abilityId: def.id,
      element: def.element,
    });
    if (def.id === 'sig_sunbreak') {
      player.shield = Math.min(60, player.shield + 35);
    } else if (def.id === 'sig_oasis_bloom') {
      player.hp = Math.min(player.maxHp, player.hp + 28);
    }
  }

  if (def.slotType === 'basic') {
    player.castAnimTimer = Math.max(player.castAnimTimer, 0.24);
    world.events.push({
      type: 'attack_swing',
      x: player.x,
      z: player.z,
      angle: baseAngle,
      colorHex: primaryHex,
      element: def.element,
    });
  }

  if (def.kind === 'slash') {
    player.castAnimTimer = Math.max(player.castAnimTimer, 0.25);
    for (let i = 0; i < count; i++) {
      const angle =
        count === 1
          ? baseAngle
          : baseAngle + (i / count) * Math.PI * 2;
      world.events.push({
        type: 'slash',
        x: player.x,
        z: player.z,
        angle,
        radius,
        colorHex: primaryHex,
        secondaryHex,
        element: def.element,
      });

      const dirX = Math.sin(angle);
      const dirZ = Math.cos(angle);
      const hits = world.spatial.queryRadius(player.x, player.z, radius, SCRATCH_NEARBY);
      for (let h = 0; h < hits.length; h++) {
        const e = hits[h];
        if (e.state === 'dying') continue;
        const dx = e.x - player.x;
        const dz = e.z - player.z;
        const d = Math.hypot(dx, dz) || 1;
        const dot = (dx * dirX + dz * dirZ) / d;
        if (dot > -0.15 || d < 1.6) {
          damageEnemy(
            world,
            e,
            damage,
            def.element,
            def.knockback ?? 3.5,
            player.x,
            player.z,
            def.statusChance ?? 0.4,
            Boolean(def.isFusion)
          );
        }
      }
    }
    return;
  }

  if (def.kind === 'projectile' || def.kind === 'boomerang') {
    const isBoomerang = def.kind === 'boomerang';
    const speed = def.speed ?? 20;
    const spread = count >= 6 ? Math.PI * 2 : isBoomerang ? 0.42 : 0.24;
    const style: ProjectileVisualStyle =
      def.visualStyle ??
      (isBoomerang
        ? 'boomerang'
        : def.element === 'fire'
        ? 'comet'
        : def.element === 'shadow'
        ? 'dagger'
        : def.element === 'arcane'
        ? 'star'
        : def.element === 'storm'
        ? 'crescent'
        : def.element === 'nature'
        ? 'petal'
        : 'spear');
    for (let i = 0; i < count; i++) {
      const angle =
        count >= 6
          ? baseAngle + (i / count) * Math.PI * 2
          : baseAngle + (i - (count - 1) * 0.5) * spread;
      const outTime = (def.range / speed) * 0.65;
      world.projectiles.push({
        id: world.nextEntityId++,
        fromEnemy: false,
        x: player.x + Math.sin(angle) * 0.7,
        z: player.z + Math.cos(angle) * 0.7,
        vx: Math.sin(angle) * speed,
        vz: Math.cos(angle) * speed,
        radius: def.radius,
        damage,
        life: isBoomerang ? outTime * 2.5 : def.range / speed + 0.15,
        pierce: isBoomerang ? 99 : def.pierce ?? 1,
        knockback: def.knockback ?? 2.0,
        element: def.element,
        colorHex: primaryHex,
        secondaryHex,
        statusChance: def.statusChance ?? 0.45,
        isFusion: Boolean(def.isFusion),
        visualStyle: style,
        isBoomerang,
        returnTimer: isBoomerang ? outTime : undefined,
        returning: false,
        hitIds: new Set(),
      });
    }
    return;
  }

  if (def.kind === 'nova') {
    let cx = player.x;
    let cz = player.z;
    if (def.id === 'skill_pyre_pillar' && nearest) {
      cx = nearest.x;
      cz = nearest.z;
    }
    if (def.id === 'skill_verdant_wave') {
      player.hp = Math.min(player.maxHp, player.hp + 4);
    }
    world.events.push({
      type: 'nova',
      abilityId: def.id,
      x: cx,
      z: cz,
      radius,
      colorHex: primaryHex,
      secondaryHex,
      element: def.element,
    });
    const hits = world.spatial.queryRadius(cx, cz, radius, SCRATCH_NEARBY);
    for (let i = 0; i < hits.length; i++) {
      const e = hits[i];
      if (e.state === 'dying') continue;
      damageEnemy(
        world,
        e,
        damage,
        def.element,
        def.knockback ?? 6.0,
        cx,
        cz,
        def.statusChance ?? 0.65,
        isSignature || Boolean(def.isFusion)
      );
    }
    return;
  }

  if (def.kind === 'beam') {
    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (i / count) * Math.PI * 2;
      const dirX = Math.sin(angle);
      const dirZ = Math.cos(angle);
      const tx = player.x + dirX * def.range;
      const tz = player.z + dirZ * def.range;

      world.events.push({
        type: 'beam',
        x: player.x,
        z: player.z,
        tx,
        tz,
        angle,
        radius,
        colorHex: primaryHex,
        secondaryHex,
        element: def.element,
      });

      // Line-circle hit check along the beam
      for (let eIdx = 0; eIdx < world.enemies.length; eIdx++) {
        const e = world.enemies[eIdx];
        if (e.state === 'dying') continue;
        const rx = e.x - player.x;
        const rz = e.z - player.z;
        const proj = rx * dirX + rz * dirZ;
        if (proj < 0 || proj > def.range) continue;
        const perpX = rx - dirX * proj;
        const perpZ = rz - dirZ * proj;
        const lim = radius + e.radius;
        if (perpX * perpX + perpZ * perpZ <= lim * lim) {
          damageEnemy(
            world,
            e,
            damage,
            def.element,
            def.knockback ?? 3.5,
            player.x,
            player.z,
            def.statusChance ?? 0.65,
            isSignature || Boolean(def.isFusion)
          );
        }
      }
    }
    return;
  }

  if (def.kind === 'lightning') {
    const candidates = world.spatial
      .queryRadius(player.x, player.z, def.range, SCRATCH_NEARBY)
      .filter((e) => e.state !== 'dying');
    if (candidates.length === 0) return;

    let prevX = player.x;
    let prevZ = player.z;
    const hitSet = new Set<number>();
    const jumps = Math.min(count, candidates.length);
    for (let i = 0; i < jumps; i++) {
      let pick: EnemySim | null = null;
      let bestD2 = Infinity;
      for (let c = 0; c < candidates.length; c++) {
        const cand = candidates[c];
        if (hitSet.has(cand.id)) continue;
        const dx = cand.x - prevX;
        const dz = cand.z - prevZ;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          pick = cand;
        }
      }
      if (!pick) break;
      hitSet.add(pick.id);
      world.events.push({
        type: 'lightning',
        x: prevX,
        z: prevZ,
        tx: pick.x,
        tz: pick.z,
        colorHex: primaryHex,
        secondaryHex,
        element: def.element,
      });
      damageEnemy(
        world,
        pick,
        damage,
        def.element,
        def.knockback ?? 2.0,
        prevX,
        prevZ,
        def.statusChance ?? 0.55,
        isSignature || Boolean(def.isFusion)
      );
      prevX = pick.x;
      prevZ = pick.z;
    }
    return;
  }

  if (def.kind === 'zone') {
    for (let i = 0; i < count; i++) {
      let zx = player.x;
      let zz = player.z;
      if (def.id === 'sig_oasis_bloom') {
        zx = player.x;
        zz = player.z;
      } else if (nearest && i === 0) {
        zx = nearest.x;
        zz = nearest.z;
      } else {
        const a = rng.range(0, Math.PI * 2);
        const r = rng.range(2.5, Math.min(def.range, 8.5));
        zx = player.x + Math.cos(a) * r;
        zz = player.z + Math.sin(a) * r;
      }
      world.zones.push({
        id: world.nextEntityId++,
        x: zx,
        z: zz,
        radius,
        damage,
        duration: def.duration ?? 4.0,
        maxDuration: def.duration ?? 4.0,
        tickTimer: 0.05,
        element: def.element,
        colorHex: primaryHex,
        secondaryHex,
        healsPlayer: def.id === 'sig_oasis_bloom' || def.id === 'fusion_wildfire_bloom',
        isFusion: Boolean(def.isFusion),
      });
      world.events.push({
        type: 'ring',
        x: zx,
        z: zz,
        radius,
        colorHex: primaryHex,
        secondaryHex,
        element: def.element,
      });
    }
    return;
  }

  if (def.kind === 'meteor') {
    for (let i = 0; i < count; i++) {
      let tx = player.x;
      let tz = player.z;
      if (nearest && i === 0) {
        tx = nearest.x;
        tz = nearest.z;
      } else {
        const a = rng.range(0, Math.PI * 2);
        const r = rng.range(2.2, Math.min(def.range, 10.5));
        tx = player.x + Math.cos(a) * r;
        tz = player.z + Math.sin(a) * r;
      }
      const fallTime = 0.52 + i * 0.1;
      world.meteors.push({
        id: world.nextEntityId++,
        x: tx,
        z: tz,
        startX: tx + rng.range(-3.2, 3.2),
        startZ: tz - 5.5,
        fallTimer: fallTime,
        maxFallTime: fallTime,
        radius,
        damage,
        knockback: def.knockback ?? 5.5,
        element: def.element,
        colorHex: primaryHex,
        secondaryHex,
        statusChance: def.statusChance ?? 0.8,
        leaveZoneDuration: def.duration ?? 2.8,
        healsPlayer: def.id === 'fusion_dawn_canopy',
        isFusion: Boolean(def.isFusion),
      });
    }
    return;
  }

  if (def.kind === 'vortex') {
    for (let i = 0; i < count; i++) {
      let vx = player.x;
      let vz = player.z;
      if (nearest && i === 0) {
        vx = nearest.x;
        vz = nearest.z;
      } else {
        const a = rng.range(0, Math.PI * 2);
        const r = rng.range(3.2, Math.min(def.range, 9.0));
        vx = player.x + Math.cos(a) * r;
        vz = player.z + Math.sin(a) * r;
      }
      world.vortices.push({
        id: world.nextEntityId++,
        x: vx,
        z: vz,
        radius,
        damage,
        duration: def.duration ?? 4.5,
        maxDuration: def.duration ?? 4.5,
        tickTimer: 0.1,
        pullStrength: def.isFusion ? 8.5 : 5.8,
        element: def.element,
        colorHex: primaryHex,
        secondaryHex,
        healsPlayer: def.id === 'fusion_astral_oasis',
        isFusion: Boolean(def.isFusion),
      });
      world.events.push({
        type: 'ring',
        x: vx,
        z: vz,
        radius,
        colorHex: primaryHex,
        secondaryHex,
        element: def.element,
      });
    }
    return;
  }

  if (def.kind === 'summon') {
    const maxSummons = 6;
    for (let i = 0; i < count; i++) {
      if (world.summons.length >= maxSummons) {
        world.summons.shift();
      }
      const a = baseAngle + (i - (count - 1) * 0.5) * 1.1 + 0.6;
      const dist = 2.8;
      const sx = player.x + Math.sin(a) * dist;
      const sz = player.z + Math.cos(a) * dist;
      world.summons.push({
        id: world.nextEntityId++,
        x: sx,
        z: sz,
        duration: def.duration ?? 9.5,
        maxDuration: def.duration ?? 9.5,
        fireTimer: 0.15,
        fireInterval: def.isFusion ? 0.52 : 0.78,
        damage,
        range: def.range,
        knockback: def.knockback ?? 2.0,
        statusChance: def.statusChance ?? 0.55,
        element: def.element,
        colorHex: primaryHex,
        secondaryHex,
        visualStyle: def.visualStyle ?? 'star',
        isFusion: Boolean(def.isFusion),
      });
      world.events.push({
        type: 'ring',
        x: sx,
        z: sz,
        radius: 2.0,
        colorHex: primaryHex,
        secondaryHex,
        element: def.element,
      });
    }
  }
}

function updateOrbitSkills(world: SimWorld, dt: number): void {
  world.orbits.length = 0;
  const { player } = world;
  let orbitGroupIndex = 0;

  for (const skill of player.skills) {
    const def = getAbilityDefForSkill(skill);
    if (!def || def.kind !== 'orbit') continue;
    const { damage, cooldown, count, radius } = getScaledAbilityStats(def, skill.level, player);
    const orbitDist = def.range;
    const spinSpeed = def.isFusion ? 4.4 : 2.9;
    const primaryHex =
      def.isFusion && def.fusionElements
        ? ELEMENT_META[def.fusionElements[0]].hex
        : ELEMENT_META[def.element].hex;
    const secondaryHex =
      def.isFusion && def.fusionElements
        ? ELEMENT_META[def.fusionElements[1]].hex
        : undefined;

    skill.cooldownTimer -= dt;
    const shouldHit = skill.cooldownTimer <= 0;
    if (shouldHit) {
      skill.cooldownTimer = cooldown;
      if (def.id === 'skill_palm_totem') {
        player.hp = Math.min(player.maxHp, player.hp + 0.35);
      }
    }

    for (let i = 0; i < count; i++) {
      const a = world.elapsedSec * spinSpeed + (i / count) * Math.PI * 2 + orbitGroupIndex * 1.1;
      const bx = player.x + Math.cos(a) * orbitDist;
      const bz = player.z + Math.sin(a) * orbitDist;
      world.orbits.push({
        x: bx,
        z: bz,
        angle: a,
        colorHex: primaryHex,
        secondaryHex,
        radius,
        isFusion: Boolean(def.isFusion),
      });

      if (shouldHit) {
        const hits = world.spatial.queryRadius(bx, bz, radius, SCRATCH_NEARBY);
        for (let h = 0; h < hits.length; h++) {
          const e = hits[h];
          if (e.state === 'dying') continue;
          damageEnemy(
            world,
            e,
            damage,
            def.element,
            def.knockback ?? 2.2,
            player.x,
            player.z,
            def.statusChance ?? 0.4,
            false
          );
        }
      }
    }
    orbitGroupIndex++;
  }
}

function updateDirectorAndSpawns(world: SimWorld, dt: number): void {
  const stage = STAGE_MAP[world.stageId];
  const { player, rng } = world;

  world.wave = Math.floor(world.elapsedSec / 30) + 1;

  // Mini-Boss at stage.miniBossTimeSec
  if (!world.miniBossSpawned && world.elapsedSec >= stage.miniBossTimeSec) {
    world.miniBossSpawned = true;
    const a = rng.range(0, Math.PI * 2);
    const boss = spawnEnemyAt(world, 'dune_colossus', player.x + Math.cos(a) * 18, player.z + Math.sin(a) * 18);
    world.activeBossId = boss.id;
    world.bossBanner = {
      name: 'Dune Colossus',
      subtitle: 'SANDSTONE TITAN AWAKENS',
      timer: 3.4,
    };
    world.events.push({
      type: 'boss_spawn',
      x: boss.x,
      z: boss.z,
      colorHex: 0xffb347,
      label: 'Dune Colossus',
    });
  }

  // Stage Boss at stage.bossTimeSec
  if (!world.bossSpawned && world.elapsedSec >= stage.bossTimeSec) {
    world.bossSpawned = true;
    const a = rng.range(0, Math.PI * 2);
    const boss = spawnEnemyAt(
      world,
      'sultan_of_cinders',
      player.x + Math.cos(a) * 19,
      player.z + Math.sin(a) * 19
    );
    world.activeBossId = boss.id;
    world.arenaCenterX = player.x;
    world.arenaCenterZ = player.z;
    world.arenaRadius = 26;
    world.bossBanner = {
      name: 'Sultan of Cinders',
      subtitle: 'SOVEREIGN OF THE EMBER DUNES',
      timer: 4.0,
    };
    world.events.push({
      type: 'boss_spawn',
      x: boss.x,
      z: boss.z,
      colorHex: 0xff6230,
      label: 'Sultan of Cinders',
    });
  }

  // Elites every 42s
  world.eliteTimer -= dt;
  if (world.eliteTimer <= 0 && world.enemies.length < 95) {
    world.eliteTimer = Math.max(28, 44 - world.wave * 1.5);
    const eliteType: EnemyTypeId = rng.chance(0.5) ? 'gilded_sentinel' : 'ash_weaver';
    const a = rng.range(0, Math.PI * 2);
    spawnEnemyAt(world, eliteType, player.x + Math.cos(a) * 20, player.z + Math.sin(a) * 20);
  }

  // Author a second pack close to the player, then hand off to the regular director.
  if (world.stageId === DUSK_ERG_OPENING.stageId && world.elapsedSec < DUSK_ERG_OPENING.regularWavesAt) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      const direction = rng.range(0, Math.PI * 2);
      for (let i = 0; i < 5; i++) {
        const angle = direction + (i - 2) * 0.28;
        const distance = 7.5 + Math.abs(i - 2) * 0.5;
        const x = Math.max(-WORLD_RADIUS + 3, Math.min(WORLD_RADIUS - 3, player.x + Math.cos(angle) * distance));
        const z = Math.max(-WORLD_RADIUS + 3, Math.min(WORLD_RADIUS - 3, player.z + Math.sin(angle) * distance));
        spawnEnemyAt(world, i === 2 ? 'dune_stalker' : 'sand_scarab', x, z);
      }
      world.spawnTimer = DUSK_ERG_OPENING.regularWavesAt - world.elapsedSec;
    }
    return;
  }

  // Regular waves with multi-knob difficulty ramp (spawn rate, pack size, archetype mix)
  world.spawnTimer -= dt;
  const maxActive = Math.min(85, 22 + world.wave * 7);
  if (world.spawnTimer <= 0 && world.enemies.length < maxActive) {
    const interval = Math.max(0.55, 2.05 - world.wave * 0.13);
    world.spawnTimer = interval;

    const pool: EnemyTypeId[] = ['sand_scarab', 'sand_scarab'];
    if (world.elapsedSec >= 12) pool.push('dune_stalker');
    if (world.elapsedSec >= 24) pool.push('sun_cultist');
    if (world.elapsedSec >= 40) pool.push('mirage_wisp');
    if (world.elapsedSec >= 60) pool.push('cinder_beetle');
    if (world.elapsedSec >= 80) pool.push('glass_golem');

    const packSize = Math.min(6, 2 + Math.floor(world.wave / 2));
    const baseAngle = rng.range(0, Math.PI * 2);
    for (let i = 0; i < packSize; i++) {
      const a = baseAngle + rng.range(-0.55, 0.55);
      const dist = rng.range(16.5, 22.5);
      const ex = Math.max(-WORLD_RADIUS + 3, Math.min(WORLD_RADIUS - 3, player.x + Math.cos(a) * dist));
      const ez = Math.max(-WORLD_RADIUS + 3, Math.min(WORLD_RADIUS - 3, player.z + Math.sin(a) * dist));
      spawnEnemyAt(world, rng.pick(pool), ex, ez);
    }
  }
}

function updateEnemies(world: SimWorld, dt: number): void {
  const { player, enemies, rng } = world;

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);

    if (e.state === 'dying') {
      e.deathTimer -= dt;
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      e.vx *= Math.exp(-8 * dt);
      e.vz *= Math.exp(-8 * dt);
      if (e.deathTimer <= 0) {
        enemies.splice(i, 1);
      }
      continue;
    }

    // Tick statuses (Burn DoT, Root/Dazzle slow)
    let speedMult = 1.0;
    for (const key of Object.keys(e.statuses) as StatusType[]) {
      const st = e.statuses[key];
      if (!st) continue;
      st.timer -= dt;
      if (key === 'burn') {
        st.tickTimer -= dt;
        if (st.tickTimer <= 0) {
          st.tickTimer = 0.5;
          const burnMult = player.heroId === 'ember_mage' ? 1.25 : 1.0;
          const burnDmg = Math.round((8 + st.stacks * 4) * player.might * burnMult);
          e.hp -= burnDmg;
          player.damageDealt += burnDmg;
          e.hitFlashTimer = 0.05;
          if (e.hp <= 0) {
            killEnemy(world, e, 'fire', false);
            break;
          }
        }
      } else if (key === 'root') {
        speedMult *= 0.28;
      } else if (key === 'dazzle') {
        speedMult *= 0.65;
      }
      if (st.timer <= 0) {
        delete e.statuses[key];
      }
    }
    if ((e.state as string) === 'dying') continue;

    const def = ENEMIES[e.typeId];
    const dx = player.x - e.x;
    const dz = player.z - e.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const nx = dx / dist;
    const nz = dz / dist;

    if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);

    // State machine with visible windup telegraphs & attack token pool
    if (e.state === 'windup') {
      e.stateTimer -= dt;
      e.vx *= Math.exp(-10 * dt);
      e.vz *= Math.exp(-10 * dt);
      if (e.stateTimer <= 0) {
        e.state = 'attack';
        if (def.behavior === 'exploder') {
          world.events.push({
            type: 'nova',
            x: e.x,
            z: e.z,
            radius: 3.1,
            colorHex: 0xff5a2b,
          });
          if (dist <= 3.1 + 0.65) {
            damagePlayer(world, e.damage, e.x, e.z);
          }
          killEnemy(world, e, 'fire', true);
          continue;
        } else if (def.behavior === 'kiter') {
          const aimX = e.chargeDirX;
          const aimZ = e.chargeDirZ;
          const bolts = def.isElite ? 3 : 1;
          for (let b = 0; b < bolts; b++) {
            const spread = (b - (bolts - 1) * 0.5) * 0.26;
            const ca = Math.atan2(aimX, aimZ) + spread;
            world.projectiles.push({
              id: world.nextEntityId++,
              fromEnemy: true,
              x: e.x + Math.sin(ca) * 0.8,
              z: e.z + Math.cos(ca) * 0.8,
              vx: Math.sin(ca) * 11.5,
              vz: Math.cos(ca) * 11.5,
              radius: 0.48,
              damage: e.damage,
              life: 2.2,
              pierce: 1,
              knockback: 2,
              element: 'sun',
              colorHex: def.accentColor,
              statusChance: 0,
              isFusion: false,
              visualStyle: 'enemy_orb',
              hitIds: new Set(),
            });
          }
          e.state = 'recover';
          e.stateTimer = 0.45;
          e.attackCooldown = def.attackCooldown;
          releaseAttackToken(world, e);
        } else if (def.behavior === 'charger') {
          e.stateTimer = 0.42;
          e.vx = e.chargeDirX * e.speed * 3.1;
          e.vz = e.chargeDirZ * e.speed * 3.1;
        } else if (def.behavior === 'boss') {
          // Boss cycles radial fire ring + lunge
          const ringBolts = def.isBoss ? 10 : 7;
          const offset = world.elapsedSec;
          for (let b = 0; b < ringBolts; b++) {
            const a = offset + (b / ringBolts) * Math.PI * 2;
            world.projectiles.push({
              id: world.nextEntityId++,
              fromEnemy: true,
              x: e.x + Math.cos(a) * (e.radius + 0.4),
              z: e.z + Math.sin(a) * (e.radius + 0.4),
              vx: Math.cos(a) * 10.5,
              vz: Math.sin(a) * 10.5,
              radius: 0.58,
              damage: Math.round(e.damage * 0.78),
              life: 2.6,
              pierce: 1,
              knockback: 3,
              element: 'fire',
              colorHex: def.accentColor,
              statusChance: 0,
              isFusion: false,
              visualStyle: 'enemy_orb',
              hitIds: new Set(),
            });
          }
          world.events.push({
            type: 'ring',
            x: e.x,
            z: e.z,
            radius: 4.5,
            colorHex: def.accentColor,
          });
          if (dist < 4.3) {
            damagePlayer(world, e.damage, e.x, e.z);
          }
          e.state = 'recover';
          e.stateTimer = 0.6;
          e.attackCooldown = def.attackCooldown;
          releaseAttackToken(world, e);
        } else {
          // Tank slam or melee strike
          if (dist <= def.attackRange + 0.85) {
            damagePlayer(world, e.damage, e.x, e.z);
          }
          world.events.push({
            type: 'ring',
            x: e.x,
            z: e.z,
            radius: def.attackRange + 0.4,
            colorHex: def.accentColor,
          });
          e.state = 'recover';
          e.stateTimer = 0.35;
          e.attackCooldown = def.attackCooldown;
          releaseAttackToken(world, e);
        }
      }
    } else if (e.state === 'attack') {
      // Charger lunge active frames
      e.stateTimer -= dt;
      if (dist <= e.radius + 0.75) {
        damagePlayer(world, e.damage, e.x, e.z);
      }
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = 0.45;
        e.attackCooldown = def.attackCooldown;
        releaseAttackToken(world, e);
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      e.vx *= Math.exp(-8 * dt);
      e.vz *= Math.exp(-8 * dt);
      if (e.stateTimer <= 0) {
        e.state = 'chase';
      }
    } else {
      // Distinct movement policies per archetype
      let moveDirX = nx;
      let moveDirZ = nz;
      const spd = e.speed * speedMult;

      if (def.behavior === 'flanker') {
        const perpX = -nz * e.strafeSign;
        const perpZ = nx * e.strafeSign;
        const flankWeight = dist > 3.2 ? 0.52 : 0.12;
        moveDirX = nx + perpX * flankWeight;
        moveDirZ = nz + perpZ * flankWeight;
      } else if (def.behavior === 'kiter') {
        if (dist < 5.5) {
          moveDirX = -nx * 0.7 + -nz * e.strafeSign * 0.7;
          moveDirZ = -nz * 0.7 + nx * e.strafeSign * 0.7;
        } else if (dist < 8.6) {
          moveDirX = -nz * e.strafeSign;
          moveDirZ = nx * e.strafeSign;
        }
      } else if (def.behavior === 'swarmer') {
        const wave = Math.sin(world.elapsedSec * 3.5 + e.id) * 0.25;
        moveDirX = nx - nz * wave;
        moveDirZ = nz + nx * wave;
      }

      const ml = Math.hypot(moveDirX, moveDirZ) || 1;
      const targetVx = (moveDirX / ml) * spd;
      const targetVz = (moveDirZ / ml) * spd;
      const damp = 1 - Math.exp(-7 * dt);
      e.vx += (targetVx - e.vx) * damp;
      e.vz += (targetVz - e.vz) * damp;
      e.facing = Math.atan2(nx, nz);

      // Initiate telegraphed attack when in range and token available
      const canClaimToken =
        def.isBoss || def.isMiniBoss || world.activeAttackTokens < world.maxAttackTokens;
      if (dist <= def.attackRange && e.attackCooldown <= 0 && canClaimToken) {
        if (def.behavior === 'swarmer' || def.behavior === 'flanker') {
          // Fast melee bite on contact
          if (dist <= e.radius + 0.72) {
            damagePlayer(world, e.damage, e.x, e.z);
            e.attackCooldown = def.attackCooldown;
          }
        } else {
          e.state = 'windup';
          e.stateTimer = def.windupDuration;
          e.chargeDirX = nx;
          e.chargeDirZ = nz;
          if (!def.isBoss && !def.isMiniBoss) {
            e.hasAttackToken = true;
            world.activeAttackTokens++;
          }
          world.events.push({
            type: 'telegraph',
            x: e.x,
            z: e.z,
            tx: player.x,
            tz: player.z,
            radius: def.behavior === 'exploder' ? 3.1 : def.behavior === 'boss' ? 4.5 : e.radius + 1.0,
            colorHex: def.accentColor,
          });
        }
      } else if (dist <= e.radius + 0.62 && e.attackCooldown <= 0) {
        damagePlayer(world, Math.round(e.damage * 0.7), e.x, e.z);
        e.attackCooldown = 0.85;
      }
    }

    // Soft crowd separation using spatial hash
    const neighbors = world.spatial.queryRadius(e.x, e.z, e.radius * 2.2, SCRATCH_NEARBY);
    for (let n = 0; n < neighbors.length; n++) {
      const o = neighbors[n];
      if (o.id === e.id || o.state === 'dying') continue;
      const sx = e.x - o.x;
      const sz = e.z - o.z;
      const d2 = sx * sx + sz * sz;
      const minDist = e.radius + o.radius;
      if (d2 > 0.0001 && d2 < minDist * minDist) {
        const d = Math.sqrt(d2);
        const push = (minDist - d) * 6.5 * dt;
        e.x += (sx / d) * push;
        e.z += (sz / d) * push;
      }
    }

    e.x += e.vx * dt;
    e.z += e.vz * dt;
    e.walkPhase += Math.hypot(e.vx, e.vz) * dt * 2.1;

    // Obstacle pushout
    for (let o = 0; o < world.obstacles.length; o++) {
      const obs = world.obstacles[o];
      if (obs.radius <= 0) continue;
      const ox = e.x - obs.x;
      const oz = e.z - obs.z;
      const d2 = ox * ox + oz * oz;
      const lim = e.radius + obs.radius;
      if (d2 < lim * lim && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        e.x = obs.x + (ox / d) * lim;
        e.z = obs.z + (oz / d) * lim;
      }
    }

    // Keep far-off non-boss enemies recycled near player so swarms stay lively
    if (!def.isBoss && !def.isMiniBoss && dist > 36) {
      const a = rng.range(0, Math.PI * 2);
      e.x = player.x + Math.cos(a) * 20;
      e.z = player.z + Math.sin(a) * 20;
    }
  }
}

export function stepSim(world: SimWorld, rawDt: number, input: InputState): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (dt <= 0) return;

  // Decay visual trauma, directional kick, slow-mo beat and boss banner in real dt
  world.shakeTrauma = Math.max(0, world.shakeTrauma - dt * 1.9);
  const dirDecay = Math.exp(-10 * dt);
  world.shakeDirX *= dirDecay;
  world.shakeDirZ *= dirDecay;
  if (world.slowMoTimer > 0) {
    world.slowMoTimer = Math.max(0, world.slowMoTimer - dt);
  }
  if (world.bossBanner) {
    world.bossBanner.timer -= dt;
    if (world.bossBanner.timer <= 0) world.bossBanner = null;
  }

  if (world.phase !== 'playing') return;

  // Defeat beat delay (0.55s) before popping Game Over modal
  if (world.defeatDelayTimer > 0) {
    world.defeatDelayTimer -= dt;
    if (world.defeatDelayTimer <= 0) {
      finalizeRun(world, false);
    }
    return;
  }

  // Hitstop freezes simulation briefly on heavy hits
  if (world.hitstopTimer > 0) {
    world.hitstopTimer = Math.max(0, world.hitstopTimer - dt);
    return;
  }

  const slowFactor = world.slowMoTimer > 0 ? 0.28 : 1;
  const simDt = dt * world.timeScale * slowFactor;
  world.elapsedSec += simDt;
  const { player } = world;

  // Rebuild spatial hash
  world.spatial.clear();
  for (let i = 0; i < world.enemies.length; i++) {
    if (world.enemies[i].state !== 'dying') {
      world.spatial.insert(world.enemies[i]);
    }
  }

  // Oasis Druid passive HP regeneration
  if (player.heroId === 'oasis_druid' && player.hp < player.maxHp && player.hp > 0) {
    player.hp = Math.min(player.maxHp, player.hp + 1.4 * simDt);
  }

  // Timers & input buffering (0.12s window)
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - simDt);
  if (player.castAnimTimer > 0) player.castAnimTimer = Math.max(0, player.castAnimTimer - simDt);
  if (player.hitAnimTimer > 0) player.hitAnimTimer = Math.max(0, player.hitAnimTimer - simDt);
  if (player.signatureCooldown > 0) {
    player.signatureCooldown = Math.max(0, player.signatureCooldown - simDt * player.cooldownHaste);
  }

  if (input.dashJustPressed) player.dashBufferTimer = 0.13;
  else if (player.dashBufferTimer > 0) player.dashBufferTimer = Math.max(0, player.dashBufferTimer - simDt);

  if (input.signatureJustPressed) player.sigBufferTimer = 0.13;
  else if (player.sigBufferTimer > 0) player.sigBufferTimer = Math.max(0, player.sigBufferTimer - simDt);

  // Dash charge regeneration
  if (player.dashCharges < player.maxDashCharges) {
    player.dashRechargeTimer += simDt;
    if (player.dashRechargeTimer >= player.dashRechargeDuration) {
      player.dashRechargeTimer -= player.dashRechargeDuration;
      player.dashCharges++;
    }
  } else {
    player.dashRechargeTimer = 0;
  }

  // Normalize movement vector
  let mx = input.moveX;
  let mz = input.moveZ;
  const mLen = Math.hypot(mx, mz);
  if (mLen > 1) {
    mx /= mLen;
    mz /= mLen;
  }

  // Consume buffered Dash
  if (player.dashBufferTimer > 0 && player.dashCharges > 0 && player.dashActiveTimer <= 0) {
    player.dashBufferTimer = 0;
    player.dashCharges--;
    player.dashActiveTimer = 0.22;
    player.invulnTimer = Math.max(player.invulnTimer, 0.28);
    if (mLen > 0.1) {
      player.dashDirX = mx / mLen;
      player.dashDirZ = mz / mLen;
    } else {
      player.dashDirX = Math.sin(player.facing);
      player.dashDirZ = Math.cos(player.facing);
    }
    player.facing = Math.atan2(player.dashDirX, player.dashDirZ);
    world.events.push({
      type: 'dash',
      x: player.x,
      z: player.z,
      angle: player.facing,
      colorHex: HERO_MAP[player.heroId].accentHex,
    });
  }

  // Consume buffered Signature ultimate
  if (player.sigBufferTimer > 0 && player.signatureCooldown <= 0) {
    player.sigBufferTimer = 0;
    const heroDef = HERO_MAP[player.heroId];
    const sigDef = ABILITIES[heroDef.signatureAbilityId];
    player.signatureCooldown = sigDef.cooldown;
    player.signatureMaxCooldown = sigDef.cooldown;
    fireAbility(world, sigDef, Math.min(5, Math.floor(player.level / 2) + 1), true);
  }

  // Movement kinematics
  if (player.dashActiveTimer > 0) {
    player.dashActiveTimer = Math.max(0, player.dashActiveTimer - simDt);
    const dashSpeed = player.moveSpeed * 2.85;
    player.vx = player.dashDirX * dashSpeed;
    player.vz = player.dashDirZ * dashSpeed;
  } else {
    const targetVx = mx * player.moveSpeed;
    const targetVz = mz * player.moveSpeed;
    const damp = 1 - Math.exp(-15 * simDt);
    player.vx += (targetVx - player.vx) * damp;
    player.vz += (targetVz - player.vz) * damp;
    if (mLen > 0.08) {
      const desiredFacing = Math.atan2(mx, mz);
      let diff = desiredFacing - player.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.facing += diff * (1 - Math.exp(-16 * simDt));
    }
  }

  const prevX = player.x;
  const prevZ = player.z;
  player.x += player.vx * simDt;
  player.z += player.vz * simDt;

  // Resolve obstacle collisions
  const playerRadius = 0.65;
  for (let i = 0; i < world.obstacles.length; i++) {
    const obs = world.obstacles[i];
    if (obs.radius <= 0) continue;
    const dx = player.x - obs.x;
    const dz = player.z - obs.z;
    const d2 = dx * dx + dz * dz;
    const lim = playerRadius + obs.radius;
    if (d2 < lim * lim && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      player.x = obs.x + (dx / d) * lim;
      player.z = obs.z + (dz / d) * lim;
    }
  }

  // Clamp to world / boss sandstorm ring
  const adx = player.x - world.arenaCenterX;
  const adz = player.z - world.arenaCenterZ;
  const aDist = Math.hypot(adx, adz);
  const maxR = Math.min(WORLD_RADIUS - 2, world.arenaRadius - 1);
  if (aDist > maxR) {
    player.x = world.arenaCenterX + (adx / aDist) * maxR;
    player.z = world.arenaCenterZ + (adz / aDist) * maxR;
  }

  const moved = Math.hypot(player.x - prevX, player.z - prevZ);
  player.distTraveled += moved;

  // Update Hero animation state
  if (player.hp <= 0) player.animState = 'dead';
  else if (player.dashActiveTimer > 0) player.animState = 'dash';
  else if (player.hitAnimTimer > 0) player.animState = 'hit';
  else if (player.castAnimTimer > 0) player.animState = 'cast';
  else if (moved > 0.015) player.animState = 'run';
  else player.animState = 'idle';

  // Auto-fire basic attack
  const heroDef = HERO_MAP[player.heroId];
  const basicDef = ABILITIES[heroDef.basicAbilityId];
  player.basicCooldown -= simDt;
  if (player.basicCooldown <= 0) {
    const hasTarget = Boolean(
      world.spatial.findNearest(player.x, player.z, basicDef.range + 2.5, (e) => e.state !== 'dying')
    );
    if (hasTarget) {
      const basicLvl = Math.min(5, Math.floor((player.level + 1) / 2));
      const { cooldown } = getScaledAbilityStats(basicDef, basicLvl, player);
      player.basicCooldown = cooldown;
      fireAbility(world, basicDef, basicLvl, false);
    } else {
      player.basicCooldown = 0.12;
    }
  }

  // Auto-fire equipped skills (non-orbit)
  for (const skill of player.skills) {
    const def = getAbilityDefForSkill(skill);
    if (!def || def.kind === 'orbit') continue;
    skill.cooldownTimer -= simDt;
    if (skill.cooldownTimer <= 0) {
      const { cooldown } = getScaledAbilityStats(def, skill.level, player);
      skill.cooldownTimer = cooldown;
      fireAbility(world, def, skill.level, false);
    }
  }

  // Update orbiting weapons
  updateOrbitSkills(world, simDt);

  // Update projectiles (including returning boomerangs)
  for (let i = world.projectiles.length - 1; i >= 0; i--) {
    const p = world.projectiles[i];
    if (p.isBoomerang) {
      if (!p.returning) {
        p.returnTimer = (p.returnTimer ?? 0) - simDt;
        // Decelerate smoothly near apex
        if (p.returnTimer <= 0.14) {
          p.vx *= Math.exp(-4.5 * simDt);
          p.vz *= Math.exp(-4.5 * simDt);
        }
        if (p.returnTimer <= 0) {
          p.returning = true;
          p.hitIds.clear(); // Hits enemies again on return sweep!
        }
      } else {
        const dx = player.x - p.x;
        const dz = player.z - p.z;
        const d = Math.hypot(dx, dz) || 1;
        const retSpeed = 24;
        p.vx += ((dx / d) * retSpeed - p.vx) * Math.min(1, simDt * 9);
        p.vz += ((dz / d) * retSpeed - p.vz) * Math.min(1, simDt * 9);
        if (d < 1.15) {
          world.projectiles.splice(i, 1);
          continue;
        }
      }
    }

    p.x += p.vx * simDt;
    p.z += p.vz * simDt;
    p.life -= simDt;

    if (p.life <= 0) {
      world.projectiles.splice(i, 1);
      continue;
    }

    if (p.fromEnemy) {
      const dx = p.x - player.x;
      const dz = p.z - player.z;
      const lim = p.radius + 0.65;
      if (dx * dx + dz * dz <= lim * lim) {
        damagePlayer(world, p.damage, p.x, p.z);
        world.projectiles.splice(i, 1);
      }
    } else {
      const hits = world.spatial.queryRadius(p.x, p.z, p.radius + 0.35, SCRATCH_NEARBY);
      let consumed = false;
      for (let h = 0; h < hits.length; h++) {
        const e = hits[h];
        if (e.state === 'dying' || p.hitIds.has(e.id)) continue;
        p.hitIds.add(e.id);
        damageEnemy(
          world,
          e,
          p.damage,
          p.element,
          p.knockback,
          p.x,
          p.z,
          p.statusChance,
          p.isFusion
        );
        p.pierce--;
        if (p.pierce <= 0) {
          consumed = true;
          break;
        }
      }
      if (consumed) {
        world.projectiles.splice(i, 1);
      }
    }
  }

  // Update falling meteors
  for (let i = world.meteors.length - 1; i >= 0; i--) {
    const m = world.meteors[i];
    m.fallTimer -= simDt;
    if (m.fallTimer <= 0) {
      world.shakeTrauma = Math.min(1, world.shakeTrauma + (m.isFusion ? 0.32 : 0.18));
      world.events.push({
        type: 'meteor_impact',
        x: m.x,
        z: m.z,
        radius: m.radius,
        colorHex: m.colorHex,
        secondaryHex: m.secondaryHex,
        element: m.element,
      });
      const hits = world.spatial.queryRadius(m.x, m.z, m.radius, SCRATCH_NEARBY);
      for (let h = 0; h < hits.length; h++) {
        const e = hits[h];
        if (e.state === 'dying') continue;
        damageEnemy(world, e, m.damage, m.element, m.knockback, m.x, m.z, m.statusChance, true);
      }
      if (m.leaveZoneDuration > 0) {
        world.zones.push({
          id: world.nextEntityId++,
          x: m.x,
          z: m.z,
          radius: m.radius * 0.88,
          damage: m.damage * 0.42,
          duration: m.leaveZoneDuration,
          maxDuration: m.leaveZoneDuration,
          tickTimer: 0.25,
          element: m.element,
          colorHex: m.colorHex,
          secondaryHex: m.secondaryHex,
          healsPlayer: m.healsPlayer,
          isFusion: m.isFusion,
        });
      }
      world.meteors.splice(i, 1);
    }
  }

  // Update pulling elemental vortices
  for (let i = world.vortices.length - 1; i >= 0; i--) {
    const v = world.vortices[i];
    v.duration -= simDt;
    v.tickTimer -= simDt;

    // Continuous inward suction pull + swirl
    const pulled = world.spatial.queryRadius(v.x, v.z, v.radius * 1.15, SCRATCH_NEARBY);
    for (let h = 0; h < pulled.length; h++) {
      const e = pulled[h];
      if (e.state === 'dying') continue;
      const def = ENEMIES[e.typeId];
      if (def.isBoss) continue;
      const dx = v.x - e.x;
      const dz = v.z - e.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > 0.55) {
        const pull = v.pullStrength * (def.isMiniBoss || def.isElite ? 0.35 : 1.0) * simDt;
        e.x += (dx / d) * pull - (dz / d) * pull * 0.35;
        e.z += (dz / d) * pull + (dx / d) * pull * 0.35;
      }
    }

    if (v.tickTimer <= 0) {
      v.tickTimer = 0.38;
      if (v.healsPlayer && Math.hypot(player.x - v.x, player.z - v.z) <= v.radius) {
        player.hp = Math.min(player.maxHp, player.hp + 5);
      }
      const hits = world.spatial.queryRadius(v.x, v.z, v.radius, SCRATCH_NEARBY);
      for (let h = 0; h < hits.length; h++) {
        const e = hits[h];
        if (e.state === 'dying') continue;
        damageEnemy(world, e, v.damage * 0.48, v.element, 0.3, v.x, v.z, 0.75, false);
      }
    }

    if (v.duration <= 0) {
      world.vortices.splice(i, 1);
    }
  }

  // Update autonomous allied summons
  for (let i = world.summons.length - 1; i >= 0; i--) {
    const sm = world.summons[i];
    sm.duration -= simDt;
    sm.fireTimer -= simDt;
    if (sm.fireTimer <= 0) {
      sm.fireTimer = sm.fireInterval;
      const target = world.spatial.findNearest(sm.x, sm.z, sm.range, (e) => e.state !== 'dying');
      if (target) {
        const baseA = Math.atan2(target.x - sm.x, target.z - sm.z);
        const bolts = sm.isFusion ? 3 : 1;
        for (let b = 0; b < bolts; b++) {
          const a = baseA + (b - (bolts - 1) * 0.5) * 0.22;
          world.projectiles.push({
            id: world.nextEntityId++,
            fromEnemy: false,
            x: sm.x + Math.sin(a) * 0.5,
            z: sm.z + Math.cos(a) * 0.5,
            vx: Math.sin(a) * 23,
            vz: Math.cos(a) * 23,
            radius: sm.isFusion ? 0.8 : 0.6,
            damage: sm.damage,
            life: sm.range / 23 + 0.15,
            pierce: sm.isFusion ? 3 : 2,
            knockback: sm.knockback,
            element: sm.element,
            colorHex: sm.colorHex,
            secondaryHex: sm.secondaryHex,
            statusChance: sm.statusChance,
            isFusion: sm.isFusion,
            visualStyle: sm.visualStyle,
            hitIds: new Set(),
          });
        }
      }
    }
    if (sm.duration <= 0) {
      world.summons.splice(i, 1);
    }
  }

  // Update interactive desert shrines (stand inside 2.0s to activate!)
  for (let i = 0; i < world.shrines.length; i++) {
    const sh = world.shrines[i];
    if (sh.activated) continue;
    const d = Math.hypot(player.x - sh.x, player.z - sh.z);
    if (d <= sh.radius) {
      sh.charge = Math.min(1, sh.charge + simDt / 2.0);
      if (sh.charge >= 1) {
        sh.activated = true;
        player.hp = Math.min(player.maxHp, player.hp + 38);
        player.shield = Math.min(75, player.shield + 25);
        player.goldEarned += Math.round(45 * player.goldMult);
        player.xp += Math.round(player.xpToNext * 0.95);
        world.shakeTrauma = Math.min(1, world.shakeTrauma + 0.45);
        world.events.push({
          type: 'shrine_activate',
          x: sh.x,
          z: sh.z,
          radius: 9.5,
          colorHex: sh.colorHex,
          label: sh.name,
        });
        const blast = world.spatial.queryRadius(sh.x, sh.z, 9.5, SCRATCH_NEARBY);
        for (let b = 0; b < blast.length; b++) {
          const e = blast[b];
          if (e.state === 'dying') continue;
          damageEnemy(world, e, 75 * player.might, 'sun', 10.5, sh.x, sh.z, 1.0, true);
        }
      }
    } else if (sh.charge > 0) {
      sh.charge = Math.max(0, sh.charge - simDt * 0.25);
    }
  }

  // Update ground zones
  for (let i = world.zones.length - 1; i >= 0; i--) {
    const z = world.zones[i];
    z.duration -= simDt;
    z.tickTimer -= simDt;
    if (z.tickTimer <= 0) {
      z.tickTimer = 0.45;
      if (z.healsPlayer) {
        const pd = Math.hypot(player.x - z.x, player.z - z.z);
        if (pd <= z.radius) {
          player.hp = Math.min(player.maxHp, player.hp + 5);
        }
      }
      const hits = world.spatial.queryRadius(z.x, z.z, z.radius, SCRATCH_NEARBY);
      for (let h = 0; h < hits.length; h++) {
        const e = hits[h];
        if (e.state === 'dying') continue;
        damageEnemy(world, e, z.damage * 0.48, z.element, 0.6, z.x, z.z, 0.7, false);
      }
    }
    if (z.duration <= 0) {
      world.zones.splice(i, 1);
    }
  }

  // Update pickups (magnet pull + level-up trigger)
  for (let i = world.pickups.length - 1; i >= 0; i--) {
    const pk = world.pickups[i];
    pk.age += simDt;
    const dx = player.x - pk.x;
    const dz = player.z - pk.z;
    const dist = Math.hypot(dx, dz) || 0.001;

    if (dist <= player.pickupRadius || pk.kind === 'catalyst') {
      if (dist <= player.pickupRadius || dist < 6.5) {
        pk.magnetized = true;
      }
    }

    if (pk.magnetized) {
      const pullSpd = 15 + pk.age * 4;
      pk.x += (dx / dist) * pullSpd * simDt;
      pk.z += (dz / dist) * pullSpd * simDt;
    }

    if (dist < 1.05) {
      if (pk.kind === 'xp') {
        player.xp += pk.value;
        world.events.push({
          type: 'xp_pickup',
          x: pk.x,
          z: pk.z,
          colorHex: 0x3de6ff,
          value: pk.value,
        });
      } else if (pk.kind === 'gold') {
        player.goldEarned += pk.value;
        world.events.push({
          type: 'gold_pickup',
          x: pk.x,
          z: pk.z,
          colorHex: 0xffc247,
          value: pk.value,
        });
      } else if (pk.kind === 'heal') {
        player.hp = Math.min(player.maxHp, player.hp + pk.value);
        world.events.push({
          type: 'ring',
          x: player.x,
          z: player.z,
          radius: 2.2,
          colorHex: 0x7be08a,
        });
      } else if (pk.kind === 'catalyst') {
        player.goldEarned += Math.round(35 * player.goldMult);
        player.xp += Math.round(player.xpToNext * 0.65);
        world.events.push({
          type: 'ring',
          x: player.x,
          z: player.z,
          radius: 4.5,
          colorHex: 0xff5fa8,
        });
      }
      world.pickups.splice(i, 1);
    } else if (pk.age > 55 && pk.kind === 'xp') {
      world.pickups.splice(i, 1);
    }
  }

  // Check level-up threshold
  if (player.xp >= player.xpToNext && world.phase === 'playing') {
    player.xp -= player.xpToNext;
    player.level += 1;
    player.xpToNext = world.stageId === DUSK_ERG_OPENING.stageId && player.level === 2
      ? DUSK_ERG_OPENING.secondLevelXp
      : xpForNextLevel(player.level);
    world.pendingChoices = generateLevelUpChoices(world);
    world.phase = 'levelup';
    world.timeScale = 0.08;
    world.events.push({
      type: 'level_up',
      x: player.x,
      z: player.z,
      colorHex: 0xffc247,
      value: player.level,
    });
  }

  // Update enemy director & AI
  updateDirectorAndSpawns(world, simDt);
  updateEnemies(world, simDt);
}

export function drainSimEvents(world: SimWorld): SimEvent[] {
  if (world.events.length === 0) return [];
  const copy = world.events.slice();
  world.events.length = 0;
  return copy;
}

function xpForNextLevel(level: number): number {
  const base = 55 + level * 26 + level * level * 3.5;
  // Bring the first build choices forward and restore the original curve by level five.
  return Math.round(base * Math.min(1, 0.5 + level * 0.1));
}

export function sandboxTriggerLevelUp(world: SimWorld): void {
  const { player } = world;
  player.level += 1;
  player.xp = 0;
  player.xpToNext = xpForNextLevel(player.level);
  world.pendingChoices = generateLevelUpChoices(world);
  world.phase = 'levelup';
  world.timeScale = 0.08;
  world.events.push({
    type: 'level_up',
    x: player.x,
    z: player.z,
    colorHex: 0xffc247,
    value: player.level,
  });
}

export function sandboxGrantFusion(world: SimWorld, fusionId: string): FusionRecipe | null {
  const recipe = FUSION_MAP[fusionId];
  if (!recipe) return null;
  const { player } = world;

  const existing = player.skills.find((s) => s.isFusion && s.fusionId === fusionId);
  if (!existing) {
    if (player.skills.length >= MAX_SKILL_SLOTS) {
      const replaceIdx = player.skills.findIndex((s) => !s.isFusion);
      if (replaceIdx >= 0) player.skills.splice(replaceIdx, 1);
      else player.skills.shift();
    }
    player.skills.push({
      abilityId: recipe.ability.id,
      level: MAX_SKILL_LEVEL,
      cooldownTimer: 0.05,
      isFusion: true,
      fusionId: recipe.id,
    });
  } else {
    existing.cooldownTimer = 0.05;
  }

  if (!player.fusionsCreated.includes(recipe.id)) {
    player.fusionsCreated.push(recipe.id);
  }
  player.invulnTimer = Math.max(player.invulnTimer, 1.2);
  world.shakeTrauma = Math.min(1, world.shakeTrauma + 0.65);
  world.slowMoTimer = Math.max(world.slowMoTimer, 0.28);
  world.events.push({
    type: 'fusion',
    x: player.x,
    z: player.z,
    radius: 10,
    colorHex: recipe.primaryHex,
    secondaryHex: recipe.secondaryHex,
    label: recipe.name,
  });
  return recipe;
}

export function sandboxGrantAbility(world: SimWorld, abilityId: string): void {
  const def = ABILITIES[abilityId];
  if (!def) return;
  const { player } = world;
  const existing = player.skills.find((s) => s.abilityId === abilityId && !s.isFusion);
  if (existing) {
    existing.level = MAX_SKILL_LEVEL;
    existing.cooldownTimer = 0.05;
  } else {
    if (player.skills.length >= MAX_SKILL_SLOTS) {
      player.skills.shift();
    }
    player.skills.push({
      abilityId,
      level: MAX_SKILL_LEVEL,
      cooldownTimer: 0.05,
      isFusion: false,
    });
  }
  world.events.push({
    type: 'ring',
    x: player.x,
    z: player.z,
    radius: 4.5,
    colorHex: ELEMENT_META[def.element].hex,
  });
}

export function sandboxSpawnSwarm(world: SimWorld, count = 14): void {
  const pool: EnemyTypeId[] = [
    'sand_scarab',
    'dune_stalker',
    'sun_cultist',
    'glass_golem',
    'mirage_wisp',
    'cinder_beetle',
    'ash_weaver',
    'gilded_sentinel',
  ];
  const { player, rng } = world;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rng.range(-0.18, 0.18);
    const dist = rng.range(10.5, 16.5);
    const ex = Math.max(-WORLD_RADIUS + 4, Math.min(WORLD_RADIUS - 4, player.x + Math.cos(a) * dist));
    const ez = Math.max(-WORLD_RADIUS + 4, Math.min(WORLD_RADIUS - 4, player.z + Math.sin(a) * dist));
    spawnEnemyAt(world, pool[i % pool.length], ex, ez);
  }
}

export function sandboxSpawnBoss(
  world: SimWorld,
  bossType: 'dune_colossus' | 'sultan_of_cinders' = 'sultan_of_cinders'
): void {
  const { player, rng } = world;
  const a = rng.range(0, Math.PI * 2);
  const bx = Math.max(-WORLD_RADIUS + 8, Math.min(WORLD_RADIUS - 8, player.x + Math.cos(a) * 16));
  const bz = Math.max(-WORLD_RADIUS + 8, Math.min(WORLD_RADIUS - 8, player.z + Math.sin(a) * 16));
  const boss = spawnEnemyAt(world, bossType, bx, bz);
  world.activeBossId = boss.id;
  if (bossType === 'sultan_of_cinders') {
    world.bossSpawned = true;
    world.arenaCenterX = player.x;
    world.arenaCenterZ = player.z;
    world.arenaRadius = 26;
    world.bossBanner = {
      name: 'Sultan of Cinders',
      subtitle: 'SOVEREIGN OF THE EMBER DUNES',
      timer: 4.0,
    };
  } else {
    world.miniBossSpawned = true;
    world.bossBanner = {
      name: 'Dune Colossus',
      subtitle: 'SANDSTONE TITAN AWAKENS',
      timer: 3.4,
    };
  }
  world.events.push({
    type: 'boss_spawn',
    x: boss.x,
    z: boss.z,
    colorHex: bossType === 'sultan_of_cinders' ? 0xff6230 : 0xffb347,
    label: bossType === 'sultan_of_cinders' ? 'Sultan of Cinders' : 'Dune Colossus',
  });
}

export function sandboxSwitchHero(world: SimWorld, heroId: HeroId): void {
  const hero = HERO_MAP[heroId];
  if (!hero) return;
  const { player } = world;
  player.heroId = heroId;
  player.maxHp = Math.max(player.maxHp, hero.stats.maxHp);
  player.hp = player.maxHp;
  player.moveSpeed = hero.stats.moveSpeed;
  player.armor = hero.stats.armor;
  player.signatureMaxCooldown = ABILITIES[hero.signatureAbilityId]?.cooldown ?? 11;
  player.signatureCooldown = 0;
  // Ensure hero's signature starter skill is equipped
  if (!player.skills.some((s) => s.abilityId === hero.startingSkillId)) {
    sandboxGrantAbility(world, hero.startingSkillId);
  }
  world.events.push({
    type: 'ring',
    x: player.x,
    z: player.z,
    radius: 5.5,
    colorHex: hero.accentHex,
  });
}

export function sandboxSwitchStage(world: SimWorld, stageId: StageId): void {
  if (!STAGE_MAP[stageId]) return;
  world.stageId = stageId;
  world.obstacles = generateStageObstacles(stageId, world.seed + stageId.length * 97);
  world.shrines = generateStageShrines(stageId);
  world.events.push({
    type: 'ring',
    x: world.player.x,
    z: world.player.z,
    radius: 7.5,
    colorHex: STAGE_MAP[stageId].accentHex,
  });
}

export function sandboxFullHeal(world: SimWorld): void {
  const { player } = world;
  player.hp = player.maxHp;
  player.shield = Math.max(player.shield, 60);
  player.dashCharges = player.maxDashCharges;
  player.signatureCooldown = 0;
  world.events.push({
    type: 'ring',
    x: player.x,
    z: player.z,
    radius: 4.0,
    colorHex: 0x7be08a,
  });
}

export function sandboxClearEnemies(world: SimWorld): void {
  world.enemies = [];
  world.activeBossId = null;
  world.bossBanner = null;
  world.activeAttackTokens = 0;
}

export { FUSION_RECIPES };
