import { useState } from 'react';
import type { HeroDef, WardenHeadgear } from '../data/types';

interface HeroInspectorProps {
  hero: HeroDef;
  headgear: WardenHeadgear;
  onSelectHeadgear: (choice: WardenHeadgear) => void;
}

export function HeroInspector({ hero, headgear, onSelectHeadgear }: HeroInspectorProps) {
  const [inspectHero, setInspectHero] = useState(false);

  return (
    <>
      <button
        type="button"
        className="min-h-10 rounded-md border border-[#c28342]/55 px-3 text-left text-sm font-bold text-[#ffe1a1]"
        aria-expanded={inspectHero}
        aria-controls="hero-inspector"
        onClick={() => setInspectHero(!inspectHero)}
      >
        {inspectHero ? 'Close hero details' : 'Inspect hero'}
      </button>

      {inspectHero && (
        <section id="hero-inspector" className="space-y-2 text-xs leading-snug text-[#f7efe4]">
          <p><strong>{hero.signatureName}</strong> · {hero.signatureDesc}</p>
          <p><strong>{hero.passiveName}</strong> · {hero.passiveDesc}</p>
          {hero.id === 'sand_warden' && (
            <label className="flex items-center justify-between gap-2">
              Headgear
              <select
                value={headgear}
                onChange={(event) => onSelectHeadgear(event.target.value as WardenHeadgear)}
                className="min-h-10 rounded-md border border-[#c28342]/55 bg-[#150d22] px-2 text-[#ffe1a1]"
              >
                <option value="sun-helm">Sun Helm</option>
                <option value="oasis-helm">Oasis Helm</option>
                <option value="bare">No helmet</option>
              </select>
            </label>
          )}
        </section>
      )}

    </>
  );
}
