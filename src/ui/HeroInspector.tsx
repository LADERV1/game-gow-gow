import type { HeroDef, WardenHeadgear, WardenOutfit } from '../data/types';

interface HeroInspectorProps {
  hero: HeroDef;
  open: boolean;
  onToggle: () => void;
  headgear: WardenHeadgear;
  onSelectHeadgear: (choice: WardenHeadgear) => void;
  outfit: WardenOutfit;
  onSelectOutfit: (choice: WardenOutfit) => void;
}

const WARDEN_OUTFITS = [
  { id: 'sun-forged', name: 'Sun-Forged', color: '#286a64', trim: '#dca654' },
  { id: 'salt-road', name: 'Salt Road', color: '#673146', trim: '#bac6c6' },
] as const;

export function HeroInspector({ hero, open, onToggle, headgear, onSelectHeadgear, outfit, onSelectOutfit }: HeroInspectorProps) {

  return (
    <>
      <button
        type="button"
        className="min-h-10 rounded-md border border-[#c28342]/55 px-3 text-left text-sm font-bold text-[#ffe1a1]"
        aria-expanded={open}
        aria-controls="hero-inspector"
        onClick={onToggle}
      >
        {open ? 'Close hero details' : 'Inspect hero'}
      </button>

      {open && (
        <section id="hero-inspector" className="space-y-2 text-xs leading-snug text-[#f7efe4]">
          {hero.id === 'sand_warden' && (
            <div className="space-y-2 border-t border-[#c28342]/40 pt-2">
              <fieldset>
                <legend className="mb-1 font-bold text-[#ffe1a1]">Outfit</legend>
                <div className="grid grid-cols-2 gap-1.5">
                  {WARDEN_OUTFITS.map((look) => (
                    <label key={look.id} className="relative flex min-h-11 items-center gap-2 rounded-md border border-white/15 px-2 font-bold has-checked:border-[#ffe1a1] has-checked:bg-[#3b2536]">
                      <input
                        className="sr-only peer"
                        type="radio"
                        name="warden-outfit"
                        value={look.id}
                        checked={outfit === look.id}
                        onChange={() => onSelectOutfit(look.id)}
                      />
                      <span
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 rotate-45 rounded-xs border-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2"
                        style={{ background: look.color, borderColor: look.trim }}
                      />
                      {look.name}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="flex items-center justify-between gap-2">
                Headgear
                <select
                  value={headgear}
                  onChange={(event) => onSelectHeadgear(event.target.value as WardenHeadgear)}
                  className="min-h-10 rounded-md border border-[#c28342]/55 bg-[#150d22] px-2 text-[#ffe1a1]"
                >
                  <option value="sun-helm">Sun Helm</option>
                  <option value="oasis-helm">Oasis Helm</option>
                  <option value="desert-hood">Desert Hood</option>
                  <option value="bare">No helmet</option>
                </select>
              </label>
            </div>
          )}
          <p><strong>{hero.signatureName}</strong> · {hero.signatureDesc}</p>
          <p><strong>{hero.passiveName}</strong> · {hero.passiveDesc}</p>
        </section>
      )}
    </>
  );
}
