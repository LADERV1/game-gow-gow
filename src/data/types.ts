export type ElementType = 'sun' | 'fire' | 'shadow' | 'storm' | 'nature' | 'arcane';

export type StatusType = 'dazzle' | 'burn' | 'mark' | 'shock' | 'root' | 'resonate';

export type HeroId =
  | 'sand_warden'
  | 'ember_mage'
  | 'dune_shade'
  | 'zephyr_djinn'
  | 'oasis_druid'
  | 'mosaic_artificer';

export type AbilityKind =
  | 'slash'
  | 'projectile'
  | 'orbit'
  | 'zone'
  | 'beam'
  | 'lightning'
  | 'nova'
  | 'summon'
  | 'meteor'
  | 'boomerang'
  | 'vortex';

export type ProjectileVisualStyle =
  | 'orb'
  | 'comet'
  | 'dagger'
  | 'star'
  | 'crescent'
  | 'boomerang'
  | 'spear'
  | 'petal'
  | 'enemy_orb';

export interface ElementMeta {
  id: ElementType;
  label: string;
  color: string;
  hex: number;
  status: StatusType;
  statusName: string;
}

export const ELEMENT_META: Record<ElementType, ElementMeta> = {
  sun: {
    id: 'sun',
    label: 'Sun',
    color: '#ffc247',
    hex: 0xffc247,
    status: 'dazzle',
    statusName: 'Dazzle',
  },
  fire: {
    id: 'fire',
    label: 'Fire',
    color: '#ff7a3d',
    hex: 0xff7a3d,
    status: 'burn',
    statusName: 'Burn',
  },
  shadow: {
    id: 'shadow',
    label: 'Shadow',
    color: '#b98aff',
    hex: 0xb98aff,
    status: 'mark',
    statusName: 'Mark',
  },
  storm: {
    id: 'storm',
    label: 'Storm',
    color: '#3de6ff',
    hex: 0x3de6ff,
    status: 'shock',
    statusName: 'Shock',
  },
  nature: {
    id: 'nature',
    label: 'Nature',
    color: '#7be08a',
    hex: 0x7be08a,
    status: 'root',
    statusName: 'Root',
  },
  arcane: {
    id: 'arcane',
    label: 'Arcane',
    color: '#ff5fa8',
    hex: 0xff5fa8,
    status: 'resonate',
    statusName: 'Resonate',
  },
};

export interface AbilityDef {
  id: string;
  name: string;
  element: ElementType;
  kind: AbilityKind;
  slotType: 'basic' | 'signature' | 'skill';
  ownerHero?: HeroId;
  description: string;
  cooldown: number;
  cooldownPerLevel: number;
  damage: number;
  damagePerLevel: number;
  range: number;
  radius: number;
  count: number;
  countEveryLevels?: number;
  speed?: number;
  duration?: number;
  pierce?: number;
  knockback?: number;
  statusChance?: number;
  isFusion?: boolean;
  fusionElements?: [ElementType, ElementType];
  visualStyle?: ProjectileVisualStyle;
}

export interface FusionRecipe {
  id: string;
  name: string;
  tagline: string;
  description: string;
  elements: [ElementType, ElementType];
  primaryColor: string;
  secondaryColor: string;
  primaryHex: number;
  secondaryHex: number;
  ability: AbilityDef;
}

export interface HeroStats {
  maxHp: number;
  moveSpeed: number;
  armor: number;
  critChance: number;
  pickupRadius: number;
  might: number;
  cooldownHaste: number;
}

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  role: string;
  element: ElementType;
  accent: string;
  accentHex: number;
  unlockCost: number;
  blurb: string;
  passiveName: string;
  passiveDesc: string;
  basicAbilityId: string;
  signatureAbilityId: string;
  startingSkillId: string;
  signatureName: string;
  signatureDesc: string;
  stats: HeroStats;
  displayBars: { power: number; speed: number; guard: number };
}

export type EnemyBehavior =
  | 'swarmer'
  | 'flanker'
  | 'kiter'
  | 'tank'
  | 'charger'
  | 'exploder'
  | 'boss';

export type EnemyTypeId =
  | 'sand_scarab'
  | 'dune_stalker'
  | 'sun_cultist'
  | 'glass_golem'
  | 'mirage_wisp'
  | 'cinder_beetle'
  | 'gilded_sentinel'
  | 'ash_weaver'
  | 'dune_colossus'
  | 'sultan_of_cinders';

export interface EnemyDef {
  id: EnemyTypeId;
  name: string;
  behavior: EnemyBehavior;
  isElite?: boolean;
  isMiniBoss?: boolean;
  isBoss?: boolean;
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  xpValue: number;
  goldValue: number;
  color: number;
  accentColor: number;
  attackRange: number;
  windupDuration: number;
  attackCooldown: number;
  scale: number;
}

export type StageId = 'dusk_erg' | 'sunken_oasis' | 'shattered_kasbah' | 'obsidian_sanctum';

export interface StageDef {
  id: StageId;
  name: string;
  tierLabel: string;
  subtitle: string;
  durationSec: number;
  miniBossTimeSec: number;
  bossTimeSec: number;
  difficultyMult: number;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  sandPrimary: number;
  sandShadow: number;
  fogColor: number;
  accentHex: number;
  propTheme: 'dunes' | 'oasis' | 'kasbah' | 'sanctum';
  goldMult: number;
}

export interface CampUpgradeDef {
  id: string;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  statPerLevelLabel: string;
}

export type WardenHeadgear = 'sun-helm' | 'oasis-helm' | 'desert-hood' | 'bare';
export type WardenOutfit = 'sun-forged' | 'salt-road';

export interface SaveData {
  wardenHeadgear?: WardenHeadgear;
  wardenOutfit?: WardenOutfit;
  version: number;
  gold: number;
  unlockedHeroes: HeroId[];
  selectedHero: HeroId;
  selectedStage: StageId;
  highestStageIndex: number;
  campUpgrades: Record<string, number>;
  discoveredFusions: string[];
  bestKills: number;
  bestTimeSec: number;
  runsCompleted: number;
  settings: {
    musicVolume: number;
    sfxVolume: number;
    muted: boolean;
    quality: 'auto' | 'high' | 'low';
    reduceMotion: boolean;
  };
}

export type LevelUpCardKind = 'new_skill' | 'upgrade_skill' | 'fusion' | 'passive_boost';

export interface LevelUpChoice {
  id: string;
  kind: LevelUpCardKind;
  title: string;
  subtitle: string;
  description: string;
  element: ElementType;
  secondaryElement?: ElementType;
  abilityId?: string;
  fusionId?: string;
  targetLevel?: number;
  fusionHint?: string;
  passiveStat?: 'maxHp' | 'might' | 'moveSpeed' | 'haste' | 'heal';
  isFusionReady?: boolean;
}

export interface SimEvent {
  type:
    | 'slash'
    | 'ring'
    | 'beam'
    | 'lightning'
    | 'nova'
    | 'hit'
    | 'kill'
    | 'player_hit'
    | 'dash'
    | 'signature'
    | 'xp_pickup'
    | 'gold_pickup'
    | 'level_up'
    | 'fusion'
    | 'boss_spawn'
    | 'boss_defeat'
    | 'telegraph'
    | 'meteor_impact'
    | 'shrine_activate'
    | 'attack_swing';
  x: number;
  z: number;
  tx?: number;
  tz?: number;
  angle?: number;
  radius?: number;
  colorHex: number;
  secondaryHex?: number;
  value?: number;
  crit?: boolean;
  label?: string;
  abilityId?: string;
  element?: ElementType;
}
