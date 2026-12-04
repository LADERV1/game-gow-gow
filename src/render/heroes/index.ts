import type { HeroId } from '../../data/types';
import type { FxSystem } from '../fx';
import { buildDuneShade } from './duneShade';
import { buildEmberMage } from './emberMage';
import { buildMosaicArtificer } from './mosaicArtificer';
import { buildOasisDruid } from './oasisDruid';
import { buildSandWarden } from './sandWarden';
import type { HeroAnimState, HeroRig } from './types';
import { buildZephyrDjinn } from './zephyrDjinn';

export type { HeroAnimState, HeroRig };

const HERO_REGISTRY: Record<HeroId, (fx: FxSystem) => HeroRig> = {
  sand_warden: buildSandWarden,
  ember_mage: buildEmberMage,
  dune_shade: buildDuneShade,
  zephyr_djinn: buildZephyrDjinn,
  oasis_druid: buildOasisDruid,
  mosaic_artificer: buildMosaicArtificer,
};

export function buildHeroRig(heroId: HeroId, fx: FxSystem): HeroRig {
  return HERO_REGISTRY[heroId](fx);
}
