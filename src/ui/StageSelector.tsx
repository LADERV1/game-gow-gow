import { Lock } from 'lucide-react';
import { STAGES } from '../data/stages';
import type { StageDef, StageId } from '../data/types';

interface StageSelectorProps {
  stage: StageDef;
  highestStageIndex: number;
  onSelectStage: (id: StageId) => void;
}

export function StageSelector({ stage, highestStageIndex, onSelectStage }: StageSelectorProps) {
  return (
    <div className="border-t border-white/10 pt-1.5 sm:pt-2">
      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#bfb0cb] mb-1">
        <span>Desert Stage</span>
        <span className="text-[#ffc247]">
          {stage.tierLabel}
        </span>
      </div>
      <p className="hidden lg:block [@media(max-height:640px)]:hidden text-[10px] text-[#d6c8e4] truncate mb-1.5">
        {stage.subtitle}
      </p>
      <div className="grid grid-cols-2 gap-1.5">
        {STAGES.map((st, idx) => {
          const locked = idx > highestStageIndex;
          const active = stage.id === st.id;
          return (
            <button
              key={st.id}
              type="button"
              disabled={locked}
              aria-pressed={active}
              onClick={() => onSelectStage(st.id)}
              className={`min-h-10 px-2 py-1 sm:py-1.5 rounded-lg text-left border transition ${
                locked
                  ? 'opacity-45 border-white/10 bg-[#120a1f] text-[#8d7d9c] cursor-not-allowed'
                  : active
                  ? 'border-[#ffc247] bg-[#2a1b40] text-[#fff6df] cursor-pointer'
                  : 'border-white/15 bg-[#191029] text-[#d0c3dc] hover:border-white/35 cursor-pointer'
              }`}
            >
              <div className="text-[11px] font-bold leading-tight truncate flex items-center justify-between gap-1">
                <span className="truncate">{st.name}</span>
                {locked && <Lock size={10} className="shrink-0 opacity-75" />}
              </div>
              <div className="text-[9px] font-semibold text-[#bfb0cb] flex items-center justify-between mt-0.5 tabular-nums">
                <span>{st.tierLabel}</span>
                <span className="text-[#ffc247]">{st.goldMult}x Gold</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
