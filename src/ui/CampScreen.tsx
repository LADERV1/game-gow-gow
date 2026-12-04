import { BookOpen, Flame, FlaskConical, Lock, Play, Settings, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { HEROES, HERO_MAP } from '../data/heroes';
import { STAGES } from '../data/stages';
import { ELEMENT_META, type HeroId, type SaveData, type StageId } from '../data/types';
import type { ShowcaseAnimMode } from '../render/GameViewport';
import { CoinIcon, ElementIcon, EmberDunesLogo } from './Icons';

interface CampScreenProps {
  save: SaveData;
  previewHeroId: HeroId;
  showcaseAnim: ShowcaseAnimMode;
  onSelectShowcaseAnim: (mode: ShowcaseAnimMode) => void;
  onSelectPreviewHero: (id: HeroId) => void;
  onUnlockHero: (id: HeroId) => void;
  onSelectStage: (id: StageId) => void;
  onStartRun: () => void;
  onTestInside: () => void;
  onPreviewCast: () => void;
  onOpenForge: () => void;
  onOpenCodex: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
}

export function CampScreen({
  save,
  previewHeroId,
  showcaseAnim,
  onSelectShowcaseAnim,
  onSelectPreviewHero,
  onUnlockHero,
  onSelectStage,
  onStartRun,
  onTestInside,
  onPreviewCast,
  onOpenForge,
  onOpenCodex,
  onOpenSettings,
  onToggleMute,
}: CampScreenProps) {
  const hero = HERO_MAP[previewHeroId];
  const isUnlocked = save.unlockedHeroes.includes(previewHeroId);
  const canAfford = save.gold >= hero.unlockCost;
  const elMeta = ELEMENT_META[hero.element];

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between gap-2 px-3 sm:px-5 pt-[max(0.65rem,env(safe-area-inset-top))] pb-[max(0.65rem,env(safe-area-inset-bottom))]"
    >
      {/* Top Bar: Custom SVG Lockup (Left) + Camp Utilities & Gold (Right) */}
      <div className="flex items-start justify-between gap-2 sm:gap-3 shrink-0">
        <div className="flex flex-col gap-0.5 sm:gap-1">
          <div className="hidden sm:block [@media(max-height:480px)]:hidden">
            <EmberDunesLogo />
          </div>
          <div className="block sm:hidden [@media(max-height:480px)]:block">
            <EmberDunesLogo compact />
          </div>
          <div className="flex items-center gap-2.5 sm:gap-4 pl-1 sm:pl-2 text-[10px] sm:text-xs font-semibold tracking-wider uppercase text-[#bfb0cb] whitespace-nowrap">
            <span className="inline-flex items-center gap-1 text-[#ffc247] tabular-nums">
              <CoinIcon size={13} />
              {save.gold} Gold
            </span>
            <span className="tabular-nums">Fusions {save.discoveredFusions.length}/15</span>
            {save.bestKills > 0 && (
              <span className="hidden md:inline tabular-nums">Best {save.bestKills} Kills</span>
            )}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onTestInside}
            aria-label="Test Inside"
            className="zellige-panel p-2 sm:px-3 sm:py-2 rounded-lg text-xs sm:text-sm font-bold text-[#aef5ff] border-[#3de6ff]/50 hover:border-[#3de6ff] transition flex items-center gap-1.5 cursor-pointer"
          >
            <FlaskConical size={16} className="text-[#3de6ff]" />
            <span className="hidden sm:inline">Test Inside</span>
          </button>
          <button
            type="button"
            onClick={onOpenForge}
            aria-label="Camp Forge"
            className="zellige-panel p-2 sm:px-3 sm:py-2 rounded-lg text-xs sm:text-sm font-bold text-[#f7efe4] hover:border-[#ffc247]/60 transition flex items-center gap-1.5 cursor-pointer"
          >
            <Flame size={16} className="text-[#ff7a3d]" />
            <span className="hidden sm:inline">Camp Forge</span>
          </button>
          <button
            type="button"
            onClick={onOpenCodex}
            aria-label="Fusions"
            className="zellige-panel p-2 sm:px-3 sm:py-2 rounded-lg text-xs sm:text-sm font-bold text-[#f7efe4] hover:border-[#ff5fa8]/60 transition flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen size={16} className="text-[#ff5fa8]" />
            <span className="hidden sm:inline">Fusions</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={save.settings.muted ? 'Unmute audio' : 'Mute audio'}
            className="zellige-panel p-2 rounded-lg text-[#f7efe4] hover:border-[#ffc247]/60 transition cursor-pointer"
          >
            {save.settings.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className="zellige-panel p-2 rounded-lg text-[#f7efe4] hover:border-[#ffc247]/60 transition cursor-pointer"
          >
            <Settings size={16} />
          </button>
        </div>
      </div>

      {/* Middle Region: Upper/Left stays wide open for 3D Hero Showcase turntable */}
      <div className="flex-1 min-h-0 flex items-end sm:items-center justify-end">
        <aside
          className="pointer-events-auto zellige-panel rounded-xl w-full sm:w-[318px] p-2.5 sm:p-4 [@media(max-height:480px)]:p-2.5 flex flex-col gap-2 sm:gap-2.5 [@media(max-height:480px)]:gap-1.5"
          style={{ borderColor: `${hero.accent}55` }}
        >
          {/* Hero Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <ElementIcon element={hero.element} size={19} />
                <h2 className="font-display text-xl sm:text-[26px] [@media(max-height:480px)]:text-xl leading-none text-[#f7efe4] truncate">
                  {hero.name}
                </h2>
              </div>
              <p className="text-[11px] sm:text-xs font-semibold tracking-wide text-[#bfb0cb] mt-0.5 truncate">
                {hero.role}
              </p>
            </div>
            <span
              className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-widest shrink-0"
              style={{ color: elMeta.color }}
            >
              {elMeta.label}
            </span>
          </div>

          <p className="hidden sm:block [@media(max-height:540px)]:hidden text-xs leading-relaxed text-[#dfd3e8]">
            {hero.blurb}
          </p>

          {/* Compact 3-Stat Bars (Desktop & tall tablets only to keep mobile hero showcase spacious) */}
          <div className="hidden sm:grid [@media(max-height:500px)]:hidden grid-cols-3 gap-2">
            {(
              [
                ['Power', hero.displayBars.power],
                ['Speed', hero.displayBars.speed],
                ['Guard', hero.displayBars.guard],
              ] as const
            ).map(([label, val]) => (
              <div key={label} className="flex flex-col gap-1">
                <div className="flex justify-between text-[10px] uppercase tracking-wider font-bold text-[#bfb0cb]">
                  <span>{label}</span>
                  <span className="tabular-nums text-[#f7efe4]">{val}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#2a1c3f] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${val}%`, backgroundColor: hero.accent }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Signature & Passive Summary (Desktop tall viewports only) */}
          <div className="hidden sm:flex [@media(max-height:600px)]:hidden flex-col gap-1.5 border-t border-white/10 pt-2 text-xs">
            <div>
              <span className="font-bold uppercase tracking-wider text-[10px] text-[#ffc247]">
                Signature · {hero.signatureName}
              </span>
              <p className="text-[#cfc2db] leading-snug">{hero.signatureDesc}</p>
            </div>
            <div>
              <span className="font-bold uppercase tracking-wider text-[10px] text-[#bfb0cb]">
                Passive · {hero.passiveName}
              </span>
              <p className="text-[#bfb0cb] leading-snug">{hero.passiveDesc}</p>
            </div>
          </div>

          {/* 4-Stage Desert Map Selector */}
          <div className="border-t border-white/10 pt-1.5 sm:pt-2">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#bfb0cb] mb-1">
              <span>Desert Stage</span>
              <span className="text-[#ffc247]">
                {STAGES.find((s) => s.id === save.selectedStage)?.tierLabel ?? ''}
              </span>
            </div>
            <p className="hidden sm:block [@media(max-height:540px)]:hidden text-[10px] text-[#d6c8e4] truncate mb-1.5">
              {STAGES.find((s) => s.id === save.selectedStage)?.subtitle ?? ''}
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {STAGES.map((st, idx) => {
                const locked = idx > save.highestStageIndex;
                const active = save.selectedStage === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={locked}
                    onClick={() => onSelectStage(st.id)}
                    className={`px-2 py-1 sm:py-1.5 rounded-lg text-left border transition ${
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

          {/* Compact Keyframe Animation Preview Bar */}
          <div className="grid grid-cols-4 gap-1 border-t border-white/10 pt-1.5">
            {(
              [
                ['idle', 'Idle'],
                ['run', 'Run'],
                ['attack', 'Attack'],
                ['dash', 'Dash'],
              ] as const
            ).map(([id, label]) => {
              const active = showcaseAnim === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectShowcaseAnim(id)}
                  className={`py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border transition cursor-pointer ${
                    active
                      ? 'bg-[#2a1b40] text-[#fff6df]'
                      : 'bg-[#170e26] border-white/10 text-[#b7a7c6] hover:border-white/30'
                  }`}
                  style={active ? { borderColor: hero.accent, color: hero.accent } : undefined}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Action Row: Side-by-side on mobile & short landscape, stacked on desktop */}
          <div className="flex flex-row sm:flex-col [@media(max-height:480px)]:flex-row gap-1.5">
            <button
              type="button"
              onClick={onPreviewCast}
              className="shrink-0 sm:w-full [@media(max-height:480px)]:w-auto px-3 py-2 min-h-[46px] sm:min-h-0 rounded-lg text-xs font-bold tracking-wider uppercase border border-white/15 bg-[#1b112d] text-[#f7efe4] hover:border-white/40 hover:bg-[#26183f] transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles size={14} style={{ color: hero.accent }} />
              <span className="sm:hidden [@media(max-height:480px)]:inline">Cast</span>
              <span className="hidden sm:inline [@media(max-height:480px)]:hidden">
                Cast {hero.signatureName}
              </span>
            </button>

            {isUnlocked ? (
              <button
                type="button"
                data-start="true"
                onClick={onStartRun}
                className="flex-1 sm:w-full py-2.5 sm:py-3 min-h-[46px] rounded-lg font-display text-lg sm:text-xl tracking-wide text-[#13091f] flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer shadow-lg"
                style={{ backgroundColor: hero.accent }}
              >
                <Play size={18} fill="#13091f" />
                <span>ENTER THE DUNES</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onUnlockHero(hero.id)}
                className={`flex-1 sm:w-full py-2.5 sm:py-3 min-h-[46px] rounded-lg font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-1.5 transition ${
                  canAfford
                    ? 'bg-[#ffc247] text-[#13091f] hover:brightness-105 cursor-pointer'
                    : 'bg-[#2a1c3f] text-[#9b8ba8] cursor-not-allowed'
                }`}
              >
                <Lock size={14} />
                <span className="truncate">Unlock · {hero.unlockCost}g</span>
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom Dock: 6-Hero Switcher (Touch horizontal swipe enabled) + Desktop Shortcut Hint */}
      <div className="flex flex-col items-center gap-1 shrink-0">
        <div
          className="pointer-events-auto zellige-panel rounded-xl p-1 sm:p-1.5 flex items-center gap-1 sm:gap-1.5 overflow-x-auto max-w-full touch-pan-x"
          role="tablist"
          aria-label="Choose Hero"
        >
          {HEROES.map((h) => {
            const active = h.id === previewHeroId;
            const unlocked = save.unlockedHeroes.includes(h.id);
            return (
              <button
                key={h.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectPreviewHero(h.id)}
                className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg flex items-center gap-1.5 sm:gap-2 border transition shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#281940] text-[#f7efe4]'
                    : 'bg-[#160e24] border-transparent text-[#bfb0cb] hover:bg-[#211535]'
                }`}
                style={active ? { borderColor: h.accent } : undefined}
              >
                <ElementIcon element={h.element} size={17} />
                <div className="text-left leading-tight">
                  <div className="text-xs sm:text-[13px] font-bold whitespace-nowrap">{h.name}</div>
                  <div className="text-[10px] font-semibold flex items-center gap-1 text-[#a898b7]">
                    {unlocked ? (
                      <span style={{ color: h.accent }}>{ELEMENT_META[h.element].label}</span>
                    ) : (
                      <>
                        <Lock size={9} />
                        <span className="tabular-nums">{h.unlockCost}g</span>
                      </>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <p className="hidden sm:block [@media(max-height:500px)]:hidden text-[11px] font-semibold tracking-wider text-[#e2d4ec]/90 hud-text-stroke text-center">
          1-6 Heroes · Space Cast · Drag Orbit · Enter Play · WASD Move · Shift Dash
        </p>
      </div>
    </div>
  );
}
