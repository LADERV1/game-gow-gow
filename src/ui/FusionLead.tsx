import { Sparkles } from 'lucide-react';
import { FUSION_MAP } from '../data/fusions';
import { getDuskErgOpeningChoices } from '../sim/duskErgOpening';
import { ElementIcon } from './Icons';

interface FusionLeadProps {
  starterAbilityId: string;
  discoveredFusions: readonly string[];
}

export function FusionLead({ starterAbilityId, discoveredFusions }: FusionLeadProps) {
  const choice = getDuskErgOpeningChoices(starterAbilityId).find(
    (option) => option.fusionId && !discoveredFusions.includes(option.fusionId),
  );
  if (!choice?.fusionId) return null;

  const recipe = FUSION_MAP[choice.fusionId];
  return (
    <div className="grid grid-cols-[auto_1fr] items-center gap-3 rounded-lg border border-[#c28342]/55 bg-[#21142b] p-3 text-left">
      <div className="flex items-center gap-1" aria-hidden="true">
        <ElementIcon element={recipe.elements[0]} size={19} />
        <Sparkles size={12} className="text-[#ffc247]" />
        <ElementIcon element={recipe.elements[1]} size={19} />
      </div>
      <div>
        <p className="text-sm font-extrabold text-[#ffe1a1]">Next fusion to discover · {recipe.name}</p>
        <p className="mt-0.5 text-xs text-[#f7efe4]">Pick {choice.title} at your first level up.</p>
      </div>
    </div>
  );
}
