import { useState, type CSSProperties } from 'react';
import { FlaskConical, Heart, RotateCcw, Shield, Skull, Sparkles, Swords, Trash2, Unlock, X, Zap } from 'lucide-react';
import { ABILITIES, ALL_SKILL_IDS } from '../data/abilities';
import { FUSION_RECIPES } from '../data/fusions';
import { HEROES, HERO_MAP } from '../data/heroes';
import { CAMP_UPGRADES, STAGES, STAGE_MAP } from '../data/stages';
import {
  ELEMENT_META,
  type FusionRecipe,
  type HeroId,
  type LevelUpChoice,
  type SaveData,
  type StageId,
} from '../data/types';
import { getUpgradeCost } from '../sim/save';
import type { RunSummary } from '../sim/world';
import { CoinIcon, ElementIcon } from './Icons';
import { FusionLead } from './FusionLead';

export function LevelUpModal({
  level,
  opening = false,
  choices,
  onSelect,
}: {
  level: number;
  opening?: boolean;
  choices: LevelUpChoice[];
  onSelect: (choiceId: string) => void;
}) {
  return (
    <div className="fixed inset-0 z-30 bg-[#080412]/80 flex items-center justify-center p-3 sm:p-4 overflow-y-auto touch-pan-y">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto touch-pan-y flex flex-col items-center gap-3 sm:gap-4 py-1">
        <div className="text-center shrink-0">
          <div className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.28em] text-[#ffc247]">
            LEVEL {level} REACHED
          </div>
          <h2 className="font-display text-2xl sm:text-4xl text-[#f7efe4] mt-0.5">
            {opening ? 'Choose your second element' : 'Choose your upgrade'}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3.5 w-full">
          {choices.map((card, idx) => {
            const primary = ELEMENT_META[card.element].color;
            const secondary = card.secondaryElement
              ? ELEMENT_META[card.secondaryElement].color
              : undefined;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelect(card.id)}
                className={`zellige-card card-spring-in rounded-xl p-3 sm:p-4 text-left flex flex-col justify-between gap-2 sm:gap-3 transition hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer ${
                  card.isFusionReady ? 'fusion-ready-card' : 'hover:border-[#ffc247]/70'
                }`}
                style={{
                  borderColor: card.isFusionReady ? undefined : `${primary}66`,
                  animationDelay: `${idx * 65}ms`,
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5 sm:mb-2.5">
                    <div className="flex items-center gap-1.5">
                      <ElementIcon element={card.element} size={22} />
                      {card.secondaryElement && (
                        <>
                          <span className="text-xs font-extrabold text-[#ffc247]">+</span>
                          <ElementIcon element={card.secondaryElement} size={22} />
                        </>
                      )}
                    </div>
                    <span className="text-[11px] font-extrabold text-[#bfb0cb] tabular-nums">
                      [{idx + 1}]
                    </span>
                  </div>

                  <div
                    className="text-[10px] font-extrabold uppercase tracking-widest"
                    style={{ color: secondary ?? primary }}
                  >
                    {card.subtitle}
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl text-[#f7efe4] leading-tight mt-0.5">
                    {card.title}
                  </h3>
                  <p className="text-xs leading-snug sm:leading-relaxed text-[#d7cbe2] mt-1.5">
                    {card.description}
                  </p>
                </div>

                {card.fusionHint && (
                  <div className="pt-1.5 sm:pt-2 border-t border-white/10 text-[11px] font-bold text-[#ffc247] flex items-center gap-1.5">
                    <Sparkles size={13} className="shrink-0" />
                    <span>{card.fusionHint}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function FusionRevealModal({
  recipe,
  onDismiss,
}: {
  recipe: FusionRecipe;
  onDismiss: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 bg-[#080412]/82 flex items-center justify-center p-4">
      <div
        className="fusion-reveal zellige-card modal-pop-in rounded-2xl max-w-md max-h-[92dvh] overflow-y-auto touch-pan-y w-full p-5 text-center flex flex-col items-center gap-3 sm:p-6"
        style={{
          '--fusion-primary': `color-mix(in srgb, ${recipe.primaryColor} 35%, #150d22)`,
          '--fusion-secondary': recipe.secondaryColor,
        } as CSSProperties}
      >
        <div className="text-xs font-extrabold uppercase tracking-[0.3em] text-[#ffc247]">
          Fusion forged
        </div>

        <div className="flex items-center justify-center gap-3">
          <ElementIcon element={recipe.elements[0]} size={36} />
          <Sparkles size={22} className="text-[#ffc247]" />
          <ElementIcon element={recipe.elements[1]} size={36} />
        </div>

        <div>
          <h2 className="font-display text-4xl text-[#f7efe4] leading-none">{recipe.name}</h2>
          <p className="text-xs font-bold uppercase tracking-widest text-[#ff93c4] mt-1">
            {recipe.tagline}
          </p>
        </div>

        <p className="text-sm text-[#e3d7ec] leading-relaxed">{recipe.description}</p>

        <button
          type="button"
          onClick={onDismiss}
          className="w-full py-3 rounded-lg font-display text-xl text-[#13091f] bg-[#ffc247] hover:brightness-105 cursor-pointer"
        >
          Unleash fusion
        </button>
      </div>
    </div>
  );
}

export function PauseModal({
  muted,
  onResume,
  onRestart,
  onReturnCamp,
  onToggleMute,
}: {
  muted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onReturnCamp: () => void;
  onToggleMute: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 bg-[#080412]/78 flex items-center justify-center p-4">
      <div className="zellige-card modal-pop-in rounded-2xl max-w-sm w-full p-6 flex flex-col gap-3.5 text-center">
        <div className="text-[11px] font-extrabold uppercase tracking-[0.28em] text-[#bfb0cb]">
          RUN PAUSED
        </div>
        <h2 className="font-display text-3xl text-[#f7efe4]">Rest by the Oasis</h2>
        <div className="flex flex-col gap-2.5 mt-1">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 rounded-lg font-display text-xl bg-[#ffc247] text-[#13091f] cursor-pointer"
          >
            Resume Run
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 rounded-lg font-bold text-sm bg-[#24163b] border border-white/15 text-[#f7efe4] hover:border-[#ffc247]/50 cursor-pointer"
          >
            Restart Stage
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="w-full py-2.5 rounded-lg font-bold text-sm bg-[#1c112f] border border-white/10 text-[#d8cae3] cursor-pointer"
          >
            Audio: {muted ? 'Muted' : 'On'}
          </button>
          <button
            type="button"
            onClick={onReturnCamp}
            className="w-full py-2.5 rounded-lg font-bold text-sm bg-transparent border border-white/15 text-[#bfb0cb] hover:text-[#f7efe4] cursor-pointer"
          >
            Return to Camp
          </button>
        </div>
      </div>
    </div>
  );
}

export function ResultsModal({
  summary,
  discoveredFusions,
  onPlayAgain,
  onReturnCamp,
}: {
  summary: RunSummary;
  discoveredFusions: readonly string[];
  onPlayAgain: () => void;
  onReturnCamp: () => void;
}) {
  const hero = HERO_MAP[summary.heroId];
  const stage = STAGE_MAP[summary.stageId];
  const mins = Math.floor(summary.elapsedSec / 60);
  const secs = Math.floor(summary.elapsedSec % 60);

  return (
    <div className="fixed inset-0 z-30 bg-[#080412]/82 flex items-center justify-center p-4">
      <div
        className="zellige-card modal-pop-in rounded-2xl max-w-md max-h-[92dvh] overflow-y-auto touch-pan-y w-full p-5 flex flex-col gap-3 text-center sm:p-6"
        style={{ borderColor: summary.victory ? '#ffc247aa' : '#e63e5488' }}
      >
        <div>
          <div
            className="text-xs font-extrabold uppercase tracking-[0.28em]"
            style={{ color: summary.victory ? '#ffc247' : '#ff6b7d' }}
          >
            {summary.victory ? 'DUNES CONQUERED' : 'CLAIMED BY THE SANDS'}
          </div>
          <h2 className="font-display text-4xl text-[#f7efe4] mt-1">
            {summary.victory ? 'Victory' : 'Run Ended'}
          </h2>
          <p className="text-xs font-semibold text-[#bfb0cb] mt-0.5">
            {hero.name} · {stage.name}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-[#120a1f] border border-white/10 rounded-lg p-2.5">
            <div className="text-[10px] uppercase tracking-wider font-bold text-[#bfb0cb]">Time</div>
            <div className="font-display text-2xl text-[#f7efe4] tabular-nums">
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </div>
          </div>
          <div className="bg-[#120a1f] border border-white/10 rounded-lg p-2.5">
            <div className="text-[10px] uppercase tracking-wider font-bold text-[#bfb0cb]">Kills</div>
            <div className="font-display text-2xl text-[#f7efe4] tabular-nums">{summary.kills}</div>
          </div>
          <div className="bg-[#120a1f] border border-white/10 rounded-lg p-2.5">
            <div className="text-[10px] uppercase tracking-wider font-bold text-[#bfb0cb]">Gold</div>
            <div className="font-display text-2xl text-[#ffc247] tabular-nums">
              +{summary.goldEarned}
            </div>
          </div>
        </div>

        <div className="flex justify-between text-xs text-[#cfc2db] border-t border-white/10 pt-3 tabular-nums">
          <span>Level Reached: {summary.level}</span>
          <span>Fusions Forged: {summary.fusionsCreated.length}</span>
          {summary.bossHpPct !== null && !summary.victory && (
            <span>Boss Left: {summary.bossHpPct}%</span>
          )}
        </div>

        {summary.stageId === 'dusk_erg' && (
          <FusionLead
            starterAbilityId={hero.startingSkillId}
            discoveredFusions={[...discoveredFusions, ...summary.fusionsCreated]}
          />
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 mt-1">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 py-3 rounded-lg font-display text-xl bg-[#ffc247] text-[#13091f] flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw size={18} />
            <span>{summary.victory ? 'Play Again' : 'Try Again'}</span>
          </button>
          <button
            type="button"
            onClick={onReturnCamp}
            className="flex-1 py-3 rounded-lg font-bold text-sm bg-[#24163b] border border-white/15 text-[#f7efe4] cursor-pointer"
          >
            Camp & Upgrades
          </button>
        </div>
      </div>
    </div>
  );
}

export function CampForgeModal({
  save,
  onBuy,
  onClose,
}: {
  save: SaveData;
  onBuy: (upgradeId: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 bg-[#080412]/80 flex items-center justify-center p-4">
      <div className="zellige-card modal-pop-in rounded-2xl max-w-2xl w-full p-5 max-h-[86vh] flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-3xl text-[#f7efe4]">Camp Forge</h2>
            <p className="text-xs text-[#bfb0cb]">Permanent desert blessings shared by all 6 heroes.</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#ffc247] tabular-nums">
              <CoinIcon size={16} />
              {save.gold}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Camp Forge"
              className="p-2 rounded-lg bg-[#24163b] text-[#f7efe4] cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto touch-pan-y pr-1">
          {CAMP_UPGRADES.map((u) => {
            const lvl = save.campUpgrades[u.id] ?? 0;
            const maxed = lvl >= u.maxLevel;
            const cost = getUpgradeCost(u.id, lvl);
            const canAfford = save.gold >= cost && !maxed;

            return (
              <div
                key={u.id}
                className="bg-[#120a1f] border border-white/12 rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-[#f7efe4]">{u.name}</h3>
                    <span className="text-[11px] font-extrabold text-[#ffc247] tabular-nums">
                      LVL {lvl}/{u.maxLevel}
                    </span>
                  </div>
                  <p className="text-xs text-[#bfb0cb] mt-1">{u.description}</p>
                  <div className="text-[11px] font-bold text-[#7be08a] mt-1">
                    {u.statPerLevelLabel} per rank
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuy(u.id)}
                  className={`w-full py-2 rounded-lg text-xs font-extrabold uppercase tracking-wider transition ${
                    maxed
                      ? 'bg-[#1c132d] text-[#7be08a] cursor-default'
                      : canAfford
                      ? 'bg-[#ffc247] text-[#13091f] hover:brightness-105 cursor-pointer'
                      : 'bg-[#211535] text-[#8d7d9c] cursor-not-allowed'
                  }`}
                >
                  {maxed ? 'Maxed' : `Forge · ${cost} Gold`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function FusionCodexModal({
  discovered,
  onClose,
}: {
  discovered: string[];
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 bg-[#080412]/80 flex items-center justify-center p-4">
      <div className="zellige-card modal-pop-in rounded-2xl max-w-3xl w-full p-5 max-h-[86vh] flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-3xl text-[#f7efe4]">Zellige Fusion Matrix</h2>
            <p className="text-xs text-[#bfb0cb]">
              Raise any two compatible elemental skills to Level 3+ mid-run to forge a Fusion.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Fusion Codex"
            className="p-2 rounded-lg bg-[#24163b] text-[#f7efe4] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto touch-pan-y pr-1">
          {FUSION_RECIPES.map((r) => {
            const seen = discovered.includes(r.id);
            return (
              <div
                key={r.id}
                className="bg-[#120a1f] rounded-xl p-3.5 border flex flex-col gap-1.5"
                style={{ borderColor: seen ? `${r.primaryColor}88` : 'rgba(255,255,255,0.12)' }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <ElementIcon element={r.elements[0]} size={18} />
                    <span className="text-xs font-bold text-[#ffc247]">+</span>
                    <ElementIcon element={r.elements[1]} size={18} />
                    <span className="font-display text-xl text-[#f7efe4] ml-1">{r.name}</span>
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#bfb0cb]">
                    {seen ? 'Forged' : r.tagline}
                  </span>
                </div>
                <p className="text-xs text-[#cfc2db] leading-relaxed">{r.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function SettingsModal({
  save,
  onUpdateSettings,
  onClose,
}: {
  save: SaveData;
  onUpdateSettings: (patch: Partial<SaveData['settings']>) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 bg-[#080412]/80 flex items-center justify-center p-4">
      <div className="zellige-card modal-pop-in rounded-2xl max-w-sm w-full p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl text-[#f7efe4]">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="p-2 rounded-lg bg-[#24163b] text-[#f7efe4] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <label className="flex flex-col gap-1 text-xs font-bold text-[#dfd2ea]">
          <span className="flex justify-between">
            <span>Music Volume</span>
            <span className="tabular-nums">{Math.round(save.settings.musicVolume * 100)}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={save.settings.musicVolume}
            onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
            className="accent-[#ffc247]"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs font-bold text-[#dfd2ea]">
          <span className="flex justify-between">
            <span>SFX Volume</span>
            <span className="tabular-nums">{Math.round(save.settings.sfxVolume * 100)}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={save.settings.sfxVolume}
            onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
            className="accent-[#ffc247]"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-[#dfd2ea]">Performance Mode</span>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['low', 'Fast', '60 FPS'],
                ['auto', 'Balanced', 'Mobile'],
                ['high', 'Ultra', 'Bloom'],
              ] as const
            ).map(([q, label, sub]) => (
              <button
                key={q}
                type="button"
                onClick={() => onUpdateSettings({ quality: q })}
                className={`py-2 px-1 rounded-lg border cursor-pointer flex flex-col items-center leading-tight ${
                  save.settings.quality === q
                    ? 'border-[#ffc247] bg-[#281940] text-[#f7efe4]'
                    : 'border-white/15 bg-[#120a1f] text-[#bfb0cb]'
                }`}
              >
                <span className="text-xs font-bold uppercase">{label}</span>
                <span className="text-[9px] font-semibold opacity-75 mt-0.5">{sub}</span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onUpdateSettings({ reduceMotion: !save.settings.reduceMotion })}
          className={`w-full py-2.5 px-3 rounded-lg border flex items-center justify-between text-xs font-bold cursor-pointer transition ${
            save.settings.reduceMotion
              ? 'border-[#ffc247] bg-[#281940] text-[#f7efe4]'
              : 'border-white/15 bg-[#120a1f] text-[#dfd2ea]'
          }`}
        >
          <span className="text-left">
            <span className="block">Reduce Motion</span>
            <span className="block text-[10px] font-medium text-[#bfb0cb]">
              Disables screen shake, FOV punch &amp; haptics
            </span>
          </span>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
              save.settings.reduceMotion
                ? 'bg-[#ffc247] text-[#13091f]'
                : 'bg-[#24163b] text-[#bfb0cb]'
            }`}
          >
            {save.settings.reduceMotion ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>
    </div>
  );
}

type TestTab = 'actions' | 'fusions' | 'world' | 'abilities';

export function TestInsideModal({
  currentHeroId,
  currentStageId,
  godMode,
  enemyCount,
  onTriggerLevelUp,
  onSpawnSwarm,
  onSpawnBoss,
  onFullHeal,
  onToggleGodMode,
  onClearEnemies,
  onGrantFusion,
  onGrantAbility,
  onSwitchHero,
  onSwitchStage,
  onUnlockAll,
  onClose,
}: {
  currentHeroId: HeroId;
  currentStageId: StageId;
  godMode: boolean;
  enemyCount: number;
  onTriggerLevelUp: () => void;
  onSpawnSwarm: () => void;
  onSpawnBoss: (bossType: 'dune_colossus' | 'sultan_of_cinders') => void;
  onFullHeal: () => void;
  onToggleGodMode: () => void;
  onClearEnemies: () => void;
  onGrantFusion: (fusionId: string) => void;
  onGrantAbility: (abilityId: string) => void;
  onSwitchHero: (heroId: HeroId) => void;
  onSwitchStage: (stageId: StageId) => void;
  onUnlockAll: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<TestTab>('actions');
  const perf = (
    window as unknown as {
      __EMBER_PERF__?: {
        calls?: number;
        triangles?: number;
        dpr?: number;
        frameMs?: number;
        isMobile?: boolean;
      };
    }
  ).__EMBER_PERF__;

  const estFps = perf?.frameMs && perf.frameMs > 0 ? Math.min(120, Math.round(1000 / perf.frameMs)) : null;

  return (
    <div className="fixed inset-0 z-40 bg-[#080412]/80 flex items-center justify-center p-3 sm:p-4">
      <div className="zellige-card modal-pop-in rounded-2xl max-w-xl w-full max-h-[88vh] p-4 sm:p-5 flex flex-col gap-3 border-[#3de6ff]/45">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <FlaskConical size={20} className="text-[#3de6ff]" />
            <div>
              <h2 className="font-display text-2xl sm:text-3xl leading-none text-[#f7efe4]">
                Test Inside
              </h2>
              <p className="text-[11px] text-[#bfb0cb]">
                Live arena sandbox · test fusions, bosses, stages &amp; heroes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Test Inside"
            className="p-2 rounded-lg bg-[#24163b] text-[#f7efe4] hover:bg-[#311f4f] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Live Perf Telemetry Strip */}
        <div className="grid grid-cols-4 gap-1.5 text-center bg-[#120a1f] border border-white/10 rounded-lg p-2 shrink-0 tabular-nums">
          <div>
            <div className="text-[9px] uppercase tracking-wider text-[#9c8cb0] font-bold">FPS</div>
            <div className="text-xs sm:text-sm font-extrabold text-[#7be08a]">{estFps ?? '--'}</div>
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-wider text-[#9c8cb0] font-bold">Calls</div>
            <div className="text-xs sm:text-sm font-extrabold text-[#3de6ff]">{perf?.calls ?? '--'}</div>
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-wider text-[#9c8cb0] font-bold">Tris</div>
            <div className="text-xs sm:text-sm font-extrabold text-[#ffc247]">
              {perf?.triangles ? `${Math.round(perf.triangles / 1000)}k` : '--'}
            </div>
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-wider text-[#9c8cb0] font-bold">Enemies</div>
            <div className="text-xs sm:text-sm font-extrabold text-[#ff7a3d]">{enemyCount}</div>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="grid grid-cols-4 gap-1.5 shrink-0">
          {(
            [
              ['actions', 'Actions'],
              ['fusions', 'Fusions (15)'],
              ['world', 'Hero & Map'],
              ['abilities', 'Abilities'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`py-2 px-1 rounded-lg text-[11px] sm:text-xs font-extrabold uppercase tracking-wider border transition cursor-pointer ${
                tab === id
                  ? 'border-[#3de6ff] bg-[#1e2a45] text-[#f7efe4]'
                  : 'border-white/10 bg-[#140c22] text-[#bfb0cb] hover:border-white/25'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y pr-0.5">
          {tab === 'actions' && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onTriggerLevelUp}
                className="p-3 rounded-xl bg-[#1a112b] border border-[#ffc247]/45 hover:border-[#ffc247] text-left flex items-center gap-2.5 cursor-pointer active:scale-[0.98]"
              >
                <Sparkles size={18} className="text-[#ffc247] shrink-0" />
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#f7efe4]">+1 Level Up</div>
                  <div className="text-[10px] text-[#bfb0cb]">Open blessing cards</div>
                </div>
              </button>

              <button
                type="button"
                onClick={onSpawnSwarm}
                className="p-3 rounded-xl bg-[#1a112b] border border-[#ff7a3d]/45 hover:border-[#ff7a3d] text-left flex items-center gap-2.5 cursor-pointer active:scale-[0.98]"
              >
                <Swords size={18} className="text-[#ff7a3d] shrink-0" />
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#f7efe4]">Spawn Swarm</div>
                  <div className="text-[10px] text-[#bfb0cb]">+14 mixed enemies</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSpawnBoss('sultan_of_cinders')}
                className="p-3 rounded-xl bg-[#1a112b] border border-[#ff5fa8]/45 hover:border-[#ff5fa8] text-left flex items-center gap-2.5 cursor-pointer active:scale-[0.98]"
              >
                <Skull size={18} className="text-[#ff5fa8] shrink-0" />
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#f7efe4]">Stage Boss</div>
                  <div className="text-[10px] text-[#bfb0cb]">Sultan of Cinders</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSpawnBoss('dune_colossus')}
                className="p-3 rounded-xl bg-[#1a112b] border border-[#ffc247]/35 hover:border-[#ffc247] text-left flex items-center gap-2.5 cursor-pointer active:scale-[0.98]"
              >
                <Zap size={18} className="text-[#ffc247] shrink-0" />
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#f7efe4]">Mini-Boss</div>
                  <div className="text-[10px] text-[#bfb0cb]">Dune Colossus</div>
                </div>
              </button>

              <button
                type="button"
                onClick={onToggleGodMode}
                className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer active:scale-[0.98] ${
                  godMode
                    ? 'bg-[#2a2210] border-[#ffc247] text-[#fff6df]'
                    : 'bg-[#1a112b] border-white/15 hover:border-white/35'
                }`}
              >
                <Shield size={18} className={godMode ? 'text-[#ffc247] shrink-0' : 'text-[#bfb0cb] shrink-0'} />
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#f7efe4]">
                    God Mode: {godMode ? 'ON' : 'OFF'}
                  </div>
                  <div className="text-[10px] text-[#bfb0cb]">No damage taken</div>
                </div>
              </button>

              <button
                type="button"
                onClick={onFullHeal}
                className="p-3 rounded-xl bg-[#1a112b] border border-[#7be08a]/40 hover:border-[#7be08a] text-left flex items-center gap-2.5 cursor-pointer active:scale-[0.98]"
              >
                <Heart size={18} className="text-[#7be08a] shrink-0" />
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#f7efe4]">Full Heal + CD</div>
                  <div className="text-[10px] text-[#bfb0cb]">HP, Shield &amp; Ult ready</div>
                </div>
              </button>

              <button
                type="button"
                onClick={onUnlockAll}
                className="p-3 rounded-xl bg-[#1a112b] border border-[#3de6ff]/40 hover:border-[#3de6ff] text-left flex items-center gap-2.5 cursor-pointer active:scale-[0.98]"
              >
                <Unlock size={18} className="text-[#3de6ff] shrink-0" />
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#f7efe4]">Unlock All</div>
                  <div className="text-[10px] text-[#bfb0cb]">6 Heroes, 4 Maps +2500g</div>
                </div>
              </button>

              <button
                type="button"
                onClick={onClearEnemies}
                className="p-3 rounded-xl bg-[#1a112b] border border-white/15 hover:border-[#ff6b7d]/70 text-left flex items-center gap-2.5 cursor-pointer active:scale-[0.98]"
              >
                <Trash2 size={18} className="text-[#ff6b7d] shrink-0" />
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#f7efe4]">Clear Arena</div>
                  <div className="text-[10px] text-[#bfb0cb]">Remove all enemies</div>
                </div>
              </button>
            </div>
          )}

          {tab === 'fusions' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {FUSION_RECIPES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onGrantFusion(r.id)}
                  className="p-2.5 rounded-xl bg-[#150d24] border hover:brightness-110 text-left flex items-center justify-between gap-2 cursor-pointer active:scale-[0.98]"
                  style={{ borderColor: `${r.primaryColor}70` }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <ElementIcon element={r.elements[0]} size={16} />
                      <span className="text-[10px] font-bold text-[#ffc247]">+</span>
                      <ElementIcon element={r.elements[1]} size={16} />
                      <span className="font-display text-lg text-[#f7efe4] leading-none ml-1 truncate">
                        {r.name}
                      </span>
                    </div>
                    <div className="text-[10px] text-[#bfb0cb] truncate mt-0.5">{r.tagline}</div>
                  </div>
                  <span className="text-[10px] font-extrabold uppercase text-[#ffc247] shrink-0">
                    Equip
                  </span>
                </button>
              ))}
            </div>
          )}

          {tab === 'world' && (
            <div className="flex flex-col gap-3">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#bfb0cb] mb-1.5">
                  Switch Hero Live
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {HEROES.map((h) => {
                    const active = h.id === currentHeroId;
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => onSwitchHero(h.id)}
                        className={`p-2 rounded-xl border text-left flex items-center gap-2 cursor-pointer active:scale-[0.98] ${
                          active ? 'bg-[#281940] text-[#f7efe4]' : 'bg-[#140c22] border-white/12 text-[#cfc2db]'
                        }`}
                        style={active ? { borderColor: h.accent } : undefined}
                      >
                        <ElementIcon element={h.element} size={18} />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{h.name}</div>
                          <div className="text-[10px] opacity-75 truncate">{ELEMENT_META[h.element].label}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#bfb0cb] mb-1.5">
                  Switch Desert Stage Live
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {STAGES.map((st) => {
                    const active = st.id === currentStageId;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onSwitchStage(st.id)}
                        className={`p-2.5 rounded-xl border text-left cursor-pointer active:scale-[0.98] ${
                          active
                            ? 'border-[#ffc247] bg-[#2a1b40] text-[#fff6df]'
                            : 'border-white/15 bg-[#140c22] text-[#d0c3dc]'
                        }`}
                      >
                        <div className="text-xs font-bold">{st.name}</div>
                        <div className="text-[10px] text-[#bfb0cb] mt-0.5 truncate">{st.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'abilities' && (
            <div className="grid grid-cols-2 gap-1.5">
              {ALL_SKILL_IDS.map((id) => {
                const ab = ABILITIES[id];
                if (!ab) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onGrantAbility(id)}
                    className="p-2 rounded-xl bg-[#150d24] border border-white/12 hover:border-[#ffc247]/60 text-left flex items-center gap-2 cursor-pointer active:scale-[0.98]"
                  >
                    <ElementIcon element={ab.element} size={16} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#f7efe4] truncate">{ab.name}</div>
                      <div className="text-[9px] uppercase tracking-wider text-[#bfb0cb]">
                        {ab.kind} · Lv5
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
