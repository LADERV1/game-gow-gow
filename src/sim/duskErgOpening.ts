import { ABILITIES } from '../data/abilities';
import { findFusionForElements } from '../data/fusions';
import { ELEMENT_META, type LevelUpChoice } from '../data/types';

export const DUSK_ERG_OPENING = {
  stageId: 'dusk_erg',
  firstLevelXp: 24,
  secondLevelXp: 48,
  reinforcementAt: 4,
  regularWavesAt: 12,
  openingRadius: 4.9,
  openingAngles: [-1.0, -0.52, 0, 0.52, 1.0],
} as const;

// Each option fills a different role. Every starter element can pair with at least three of these.
const OPENING_SKILLS = [
  'skill_cinder_ring',
  'skill_chain_bolt',
  'skill_dune_aegis',
  'skill_bramble_patch',
  'skill_void_well',
  'skill_prism_ray',
] as const;

export function getDuskErgOpeningChoices(starterId: string): LevelUpChoice[] {
  const starter = ABILITIES[starterId];
  if (!starter) return [];

  const choices: LevelUpChoice[] = [];
  for (const id of OPENING_SKILLS) {
    const ability = ABILITIES[id];
    if (ability.element === starter.element) continue;
    const fusion = findFusionForElements(starter.element, ability.element);
    if (!fusion) continue;

    choices.push({
      id: `new_${id}`,
      kind: 'new_skill',
      title: ability.name,
      subtitle: ELEMENT_META[ability.element].label,
      description: ability.description,
      element: ability.element,
      abilityId: id,
      targetLevel: 1,
      fusionId: fusion.id,
      fusionHint: `Next level: ${fusion.name}`,
    });
    if (choices.length === 3) break;
  }
  return choices;
}
