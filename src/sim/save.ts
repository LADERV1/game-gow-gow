import { HERO_MAP } from '../data/heroes';
import { CAMP_UPGRADES, STAGES } from '../data/stages';
import type { HeroId, SaveData, StageId } from '../data/types';

const SAVE_KEY = 'ember_dunes_save_v1';
const CURRENT_VERSION = 1;

export function createDefaultSave(): SaveData {
  return {
    version: CURRENT_VERSION,
    gold: 160,
    unlockedHeroes: ['sand_warden', 'ember_mage'],
    selectedHero: 'sand_warden',
    selectedStage: 'dusk_erg',
    highestStageIndex: 2,
    campUpgrades: {
      vitality: 0,
      might: 0,
      swiftness: 0,
      magnet: 0,
      haste: 0,
      greed: 0,
    },
    discoveredFusions: [],
    bestKills: 0,
    bestTimeSec: 0,
    runsCompleted: 0,
    settings: {
      musicVolume: 0.45,
      sfxVolume: 0.72,
      muted: false,
      quality: 'auto',
      reduceMotion: false,
    },
  };
}

export function loadSaveData(): SaveData {
  const fallback = createDefaultSave();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const unlocked = Array.isArray(parsed.unlockedHeroes)
      ? parsed.unlockedHeroes.filter((id): id is HeroId => Boolean(HERO_MAP[id as HeroId]))
      : fallback.unlockedHeroes;
    if (!unlocked.includes('sand_warden')) unlocked.unshift('sand_warden');
    if (!unlocked.includes('ember_mage')) unlocked.push('ember_mage');

    const selectedHero =
      parsed.selectedHero && unlocked.includes(parsed.selectedHero)
        ? parsed.selectedHero
        : 'sand_warden';

    const validStage = STAGES.some((s) => s.id === parsed.selectedStage)
      ? (parsed.selectedStage as StageId)
      : 'dusk_erg';

    return {
      version: CURRENT_VERSION,
      wardenOutfit: parsed.wardenOutfit === 'salt-road' ? 'salt-road' : 'sun-forged',
      wardenHeadgear: parsed.wardenHeadgear === 'oasis-helm' || parsed.wardenHeadgear === 'desert-hood' || parsed.wardenHeadgear === 'bare'
        ? parsed.wardenHeadgear
        : 'sun-helm',
      gold: typeof parsed.gold === 'number' && Number.isFinite(parsed.gold) ? Math.max(0, Math.floor(parsed.gold)) : fallback.gold,
      unlockedHeroes: unlocked,
      selectedHero,
      selectedStage: validStage,
      highestStageIndex:
        typeof parsed.highestStageIndex === 'number'
          ? Math.max(2, Math.min(STAGES.length - 1, Math.floor(parsed.highestStageIndex)))
          : 2,
      campUpgrades: {
        ...fallback.campUpgrades,
        ...(parsed.campUpgrades ?? {}),
      },
      discoveredFusions: Array.isArray(parsed.discoveredFusions)
        ? Array.from(new Set(parsed.discoveredFusions))
        : [],
      bestKills: typeof parsed.bestKills === 'number' ? Math.max(0, Math.floor(parsed.bestKills)) : 0,
      bestTimeSec: typeof parsed.bestTimeSec === 'number' ? Math.max(0, parsed.bestTimeSec) : 0,
      runsCompleted: typeof parsed.runsCompleted === 'number' ? Math.max(0, Math.floor(parsed.runsCompleted)) : 0,
      settings: {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return fallback;
  }
}

export function persistSaveData(save: SaveData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore quota/private-browsing errors cleanly
  }
}

export function getUpgradeCost(upgradeId: string, currentLevel: number): number {
  const def = CAMP_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return 9999;
  return def.baseCost + currentLevel * def.costStep;
}

export function buyCampUpgrade(save: SaveData, upgradeId: string): SaveData {
  const def = CAMP_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return save;
  const lvl = save.campUpgrades[upgradeId] ?? 0;
  if (lvl >= def.maxLevel) return save;
  const cost = getUpgradeCost(upgradeId, lvl);
  if (save.gold < cost) return save;
  const next: SaveData = {
    ...save,
    gold: save.gold - cost,
    campUpgrades: {
      ...save.campUpgrades,
      [upgradeId]: lvl + 1,
    },
  };
  persistSaveData(next);
  return next;
}

export function unlockHero(save: SaveData, heroId: HeroId): SaveData {
  const hero = HERO_MAP[heroId];
  if (!hero) return save;
  if (save.unlockedHeroes.includes(heroId)) {
    const next = { ...save, selectedHero: heroId };
    persistSaveData(next);
    return next;
  }
  if (save.gold < hero.unlockCost) return save;
  const next: SaveData = {
    ...save,
    gold: save.gold - hero.unlockCost,
    unlockedHeroes: [...save.unlockedHeroes, heroId],
    selectedHero: heroId,
  };
  persistSaveData(next);
  return next;
}
