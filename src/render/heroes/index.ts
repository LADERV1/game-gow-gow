import type { HeroId, WardenOutfit } from '../../data/types';
import type { FxSystem } from '../fx';
import { buildDuneShade } from './duneShade';
import { buildEmberMage } from './emberMage';
import { buildMosaicArtificer } from './mosaicArtificer';
import { buildOasisDruid } from './oasisDruid';
import { buildSandWarden } from './sandWarden';
import type { HeroAnimState, HeroRig } from './types';
import { buildZephyrDjinn } from './zephyrDjinn';

export type { HeroAnimState, HeroRig };

const HERO_REGISTRY: Record<Exclude<HeroId, 'sand_warden'>, (fx: FxSystem) => HeroRig> = {
  ember_mage: buildEmberMage,
  dune_shade: buildDuneShade,
  zephyr_djinn: buildZephyrDjinn,
  oasis_druid: buildOasisDruid,
  mosaic_artificer: buildMosaicArtificer,
};

export function buildHeroRig(heroId: HeroId, fx: FxSystem, wardenOutfit: WardenOutfit = 'sun-forged'): HeroRig {
  return heroId === 'sand_warden' ? buildSandWarden(fx, wardenOutfit) : HERO_REGISTRY[heroId](fx);
}
