import { memo, useEffect, useRef } from 'react';
import { FlaskConical, Pause, Volume2, VolumeX } from 'lucide-react';
import { ABILITIES } from '../data/abilities';
import { FUSION_MAP } from '../data/fusions';
import { HERO_MAP } from '../data/heroes';
import { ELEMENT_META, type HeroId, type StageId } from '../data/types';
import type { HudSnapshot, JoystickState } from '../render/GameViewport';
import { CoinIcon, DashIcon, ElementIcon } from './Icons';

interface RunHudProps {
  heroId: HeroId;
  stageId: StageId;
  hud: HudSnapshot;
  joystick: JoystickState;
  muted: boolean;
  godMode: boolean;
  onDashClick: () => void;
  onSignatureClick: () => void;
  onPauseClick: () => void;
  onOpenTest?: () => void;
  onToggleMute: () => void;
}

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const RunHud = memo(function RunHud({
  heroId,
  stageId,
  hud,
  joystick,
  muted,
  godMode,
  onDashClick,
  onSignatureClick,
  onPauseClick,
  onOpenTest,
  onToggleMute,
}: RunHudProps) {
  const hero = HERO_MAP[heroId];
  const trailHpRef = useRef<number>(hud.hp);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));

  useEffect(() => {
    if (hud.hp >= trailHpRef.current) {
      trailHpRef.current = hud.hp;
    } else {
      const id = window.setTimeout(() => {
        trailHpRef.current = hud.hp;
      }, 260);
      return () => clearTimeout(id);
    }
  }, [hud.hp]);

  const trailPct = Math.max(hpPct, Math.min(100, (trailHpRef.current / Math.max(1, hud.maxHp)) * 100));
  const sigReady = hud.signatureCooldown <= 0.05;
  const sigProgress = sigReady
    ? 1
    : 1 - Math.min(1, hud.signatureCooldown / Math.max(1, hud.signatureMaxCooldown));

  const lowHp = hpPct <= 26;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Subtle critical low-HP peripheral vignette */}
      {lowHp && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 80px rgba(235, 42, 68, 0.42)',
          }}
        />
      )}

      {/* TOP CLUSTER: Minimap + HP/XP (Left) | Timer/Wave/Kills (Center) | Mute & Pause (Right) */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-3 pt-[max(0.5rem,env(safe-area-inset-top))] pl-[max(0.6rem,env(safe-area-inset-left))] pr-[max(0.6rem,env(safe-area-inset-right))] sm:p-4">
        {/* Top-Left: Compact Desert Radar + Vitality & XP */}
        <div className="flex items-start gap-2 min-w-0">
          {/* Desert Radar Minimap */}
          <div className="relative w-12 h-12 sm:w-20 sm:h-20 [@media(max-height:460px)]:w-12 [@media(max-height:460px)]:h-12 rounded-full zellige-panel overflow-hidden shrink-0">
            <svg viewBox="-40 -40 80 80" className="w-full h-full">
              <circle cx="0" cy="0" r="38" fill="#130a22" stroke="#ffc247" strokeOpacity="0.28" strokeWidth="1.2" />
              <circle cx="0" cy="0" r="20" fill="none" stroke="#ffc247" strokeOpacity="0.14" strokeWidth="0.8" />
              {/* Djinn Shrines (golden diamonds clamped to radar edge) */}
              {hud.minimapShrines.map((sh, idx) => {
                let rx = (sh.x - hud.playerX) * 0.95;
                let rz = (sh.z - hud.playerZ) * 0.95;
                const dist = Math.hypot(rx, rz);
                if (dist > 34) {
                  rx = (rx / dist) * 34;
                  rz = (rz / dist) * 34;
                }
                const fill = sh.activated ? '#4c3a66' : '#ffc247';
                return (
                  <polygon
                    key={`sh_${idx}`}
                    points={`${rx},${rz - 3.6} ${rx + 3.2},${rz} ${rx},${rz + 3.6} ${rx - 3.2},${rz}`}
                    fill={fill}
                    stroke="#0d0818"
                    strokeWidth="0.9"
                    opacity={sh.activated ? 0.55 : 1}
                  />
                );
              })}
              {/* Pickups */}
              {hud.minimapPickups.map((pk, idx) => {
                const rx = (pk.x - hud.playerX) * 1.15;
                const rz = (pk.z - hud.playerZ) * 1.15;
                if (rx * rx + rz * rz > 36 * 36) return null;
                return (
                  <circle
                    key={`pk_${idx}`}
                    cx={rx}
                    cy={rz}
                    r={pk.kind === 'catalyst' ? 2.6 : 1.9}
                    fill={pk.kind === 'catalyst' ? '#ff5fa8' : '#7be08a'}
                  />
                );
              })}
              {/* Enemies */}
              {hud.minimapEnemies.map((e, idx) => {
                const rx = (e.x - hud.playerX) * 1.15;
                const rz = (e.z - hud.playerZ) * 1.15;
                if (rx * rx + rz * rz > 36 * 36) return null;
                return (
                  <circle
                    key={`en_${idx}`}
                    cx={rx}
                    cy={rz}
                    r={e.isBoss ? 4.2 : e.isElite ? 2.7 : 1.7}
                    fill={e.isBoss ? '#ff6230' : e.isElite ? '#ffc247' : '#d65b75'}
                  />
                );
              })}
              {/* Player center marker */}
              <circle cx="0" cy="0" r="3" fill={hero.accent} stroke="#0d0818" strokeWidth="1.2" />
            </svg>
          </div>

          {/* HP & XP Bars */}
          <div className="flex flex-col gap-1 w-[90px] sm:w-[200px] pt-0.5 shrink-0">
            <div className="flex items-baseline justify-between text-xs font-extrabold gap-1">
              <span className="font-display text-sm sm:text-lg leading-none text-[#f7efe4] hud-text-stroke flex items-center gap-1 whitespace-nowrap">
                LVL {hud.level}
                {godMode && (
                  <span className="font-sans text-[8px] sm:text-[9px] font-black tracking-wider px-1 py-0.5 rounded bg-[#ffc247] text-[#13091f] [webkit-text-stroke:0px]">
                    GOD
                  </span>
                )}
              </span>
              <span className="tabular-nums text-[10px] sm:text-xs text-[#f7efe4] hud-text-stroke whitespace-nowrap">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>

            {/* HP Bar with delayed damage trail */}
            <div className="relative h-2.5 sm:h-3 w-full rounded-sm bg-[#160c26] border border-[#ffc247]/35 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-[#ff9b52] transition-all duration-300"
                style={{ width: `${trailPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-[#e63e54] transition-all duration-100"
                style={{ width: `${hpPct}%` }}
              />
              {hud.shield > 0 && (
                <div
                  className="absolute inset-y-0 left-0 bg-[#ffc247]/80"
                  style={{ width: `${Math.min(100, (hud.shield / Math.max(1, hud.maxHp)) * 100)}%` }}
                />
              )}
            </div>

            {/* XP Sand-Glass Bar */}
            <div className="relative h-1.5 sm:h-2 w-full rounded-sm bg-[#130a22] border border-[#3de6ff]/30 overflow-hidden">
              <div
                className="h-full bg-[#3de6ff] transition-all duration-150"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Top-Center: Timer, Wave, Kills, Gold */}
        <div className="flex flex-col items-center shrink-0">
          <div className="font-display text-lg sm:text-3xl [@media(max-height:460px)]:text-2xl leading-none text-[#f7efe4] tabular-nums hud-text-stroke">
            {formatTimer(hud.elapsedSec)}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-3 mt-0.5 text-[10px] sm:text-xs font-bold tracking-wider uppercase text-[#dfd2ea] hud-text-stroke tabular-nums whitespace-nowrap">
            <span className="hidden md:inline text-[#ffc247]">{hud.stageName}</span>
            <span>W{hud.wave}</span>
            <span>{hud.kills}K</span>
            <span className="inline-flex items-center gap-0.5 text-[#ffc247]">
              <CoinIcon size={11} />
              {hud.goldEarned}
            </span>
          </div>
        </div>

        {/* Top-Right Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
          {onOpenTest && <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onOpenTest();
            }}
            aria-label="Open Test Inside menu"
            className="zellige-panel w-8 h-8 sm:w-auto sm:h-10 sm:px-2.5 rounded-lg flex items-center justify-center gap-1 text-[#aef5ff] border-[#3de6ff]/50 hover:border-[#3de6ff] active:scale-95 cursor-pointer"
          >
            <FlaskConical size={15} className="text-[#3de6ff]" />
            <span className="hidden sm:inline text-xs font-extrabold uppercase tracking-wider">Test</span>
          </button>}
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute audio [M]' : 'Mute audio [M]'}
            className="zellige-panel w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-[#f7efe4] hover:border-[#ffc247]/60 active:scale-95 cursor-pointer"
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onPauseClick();
            }}
            aria-label="Pause run [P]"
            className="zellige-panel w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-[#f7efe4] hover:border-[#ffc247]/60 active:scale-95 cursor-pointer"
          >
            <Pause size={15} />
          </button>
        </div>
      </div>

      {stageId === 'dusk_erg' && !hud.bossName && hud.level < 3 && (
        <div className="pointer-events-none mx-auto mt-2 w-fit max-w-[88vw] border-b border-[#d59a4c]/65 bg-[#1a1025]/90 px-3 py-1.5 text-center text-xs font-bold text-[#fff1db]">
          {hud.level === 1
            ? (hud.kills === 0 ? 'Move into range to auto-attack' : 'Collect shards to choose a power')
            : 'Collect shards to forge your fusion'}
        </div>
      )}

      {/* Centered Sub-Header Bars: Shrine Charging & Boss Health (never collide with top bar) */}
      {(hud.chargingShrine || hud.bossName) && (
        <div className="flex flex-col items-center gap-1.5 px-3 mt-1 pointer-events-none">
          {hud.chargingShrine && (
            <div className="w-[220px] sm:w-[280px] zellige-panel rounded-lg px-2.5 py-1 border-[#ffc247]/75">
              <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-[#ffc247]">
                <span className="truncate">{hud.chargingShrine.name}</span>
                <span className="tabular-nums">{Math.round(hud.chargingShrine.charge * 100)}%</span>
              </div>
              <div className="h-1.5 w-full rounded-sm bg-[#1f1233] mt-1 overflow-hidden">
                <div
                  className="h-full bg-[#ffc247] transition-all duration-100"
                  style={{ width: `${Math.round(hud.chargingShrine.charge * 100)}%` }}
                />
              </div>
            </div>
          )}

          {hud.bossName && (
            <div className="w-[230px] sm:w-[320px] zellige-panel rounded-lg px-2.5 py-1 border-[#ff6230]/60">
              <div className="flex justify-between text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#ffc247]">
                <span className="truncate">{hud.bossName}</span>
                <span className="tabular-nums">{hud.bossHpPct}%</span>
              </div>
              <div className="h-1.5 sm:h-2 w-full rounded-sm bg-[#210d1b] mt-1 overflow-hidden">
                <div
                  className="h-full bg-[#ff5a36] transition-all duration-150"
                  style={{ width: `${hud.bossHpPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Boss Intro Banner (positioned cleanly below Boss HP bar) */}
      {hud.bossBanner && (
        <div className="fixed top-[122px] sm:top-[144px] left-1/2 -translate-x-1/2 boss-banner-anim text-center pointer-events-none w-[82vw] max-w-[340px]">
          <div className="zellige-panel px-4 py-2 rounded-lg border-[#ff6230]/75">
            <div className="text-[10px] font-extrabold tracking-[0.22em] uppercase text-[#ff8652]">
              {hud.bossBanner.subtitle}
            </div>
            <div className="font-display text-2xl sm:text-3xl text-[#f7efe4] leading-tight">
              {hud.bossBanner.name}
            </div>
          </div>
        </div>
      )}

      {/* Floating Thumb Joystick Visual (Left 65% Touch/Drag) */}
      {joystick.active && (
        <div
          className="fixed pointer-events-none"
          style={{
            left: joystick.originX - 48,
            top: joystick.originY - 48,
            width: 96,
            height: 96,
          }}
        >
          <div className="w-full h-full rounded-full border-2 border-[#ffc247]/50 bg-[#150d22]/45" />
          <div
            className="absolute w-11 h-11 rounded-full border-2 border-[#ffc247] bg-[#ffc247]/40"
            style={{
              left: 48 + (joystick.currentX - joystick.originX) - 22,
              top: 48 + (joystick.currentY - joystick.originY) - 22,
            }}
          />
        </div>
      )}

      {/* BOTTOM CLUSTER: Active Abilities & Fusions (Left) | Instant Multi-Touch Dash + Signature (Right) */}
      <div className="fixed bottom-0 inset-x-0 flex items-end justify-between gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.65rem,env(safe-area-inset-left))] pr-[max(0.65rem,env(safe-area-inset-right))] sm:p-5">
        {/* Equipped Skills & Fusions Strip */}
        <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap max-w-[52vw]">
          {hud.skills.map((s) => {
            const fusion = s.isFusion && s.fusionId ? FUSION_MAP[s.fusionId] : null;
            const def = fusion ? fusion.ability : ABILITIES[s.abilityId];
            if (!def) return null;
            const borderCol = fusion ? fusion.primaryColor : ELEMENT_META[def.element].color;
            return (
              <div
                key={`${s.abilityId}_${s.isFusion ? 'f' : 's'}`}
                className="zellige-panel px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-lg flex items-center gap-1 sm:gap-1.5"
                style={{ borderColor: `${borderCol}88` }}
                title={def.name}
              >
                <ElementIcon element={def.element} size={15} />
                {fusion && <ElementIcon element={fusion.elements[1]} size={13} />}
                <div className="hidden md:block leading-none">
                  <div className="text-[11px] font-bold text-[#f7efe4] max-w-[92px] truncate">
                    {def.name}
                  </div>
                  <div className="text-[9px] font-extrabold uppercase tracking-wider text-[#bfb0cb] mt-0.5 tabular-nums">
                    {fusion ? 'FUSED' : `LVL ${s.level}/5`}
                  </div>
                </div>
                <span className="md:hidden text-[10px] font-extrabold tabular-nums text-[#f7efe4]">
                  {fusion ? '★' : s.level}
                </span>
              </div>
            );
          })}
        </div>

        {/* Action Cluster: Instant 0ms onPointerDown Multi-Touch Dash + Signature */}
        <div className="pointer-events-auto flex items-end gap-2.5 sm:gap-3 shrink-0">
          {/* Dash Button + Discrete Charge Sockets */}
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1">
              {Array.from({ length: hud.maxDashCharges }).map((_, idx) => {
                const full = idx < hud.dashCharges;
                const charging = idx === hud.dashCharges;
                return (
                  <div
                    key={idx}
                    className="w-5 h-1.5 rounded-xs overflow-hidden border border-[#ffc247]/45 bg-[#150d22]"
                  >
                    <div
                      className="h-full bg-[#ffc247]"
                      style={{
                        width: full ? '100%' : charging ? `${Math.round(hud.dashRechargePct * 100)}%` : '0%',
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onDashClick();
              }}
              aria-label="Dash [Shift]"
              className={`w-[60px] h-[60px] sm:w-16 sm:h-16 rounded-full zellige-panel flex flex-col items-center justify-center transition active:scale-90 cursor-pointer ${
                hud.dashCharges > 0 ? 'border-[#ffc247]/75' : 'opacity-60 border-white/15'
              }`}
            >
              <DashIcon size={21} />
              <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#bfb0cb]">
                <span className="sm:hidden [@media(max-height:480px)]:inline [@media(pointer:coarse)]:inline">Dash</span>
                <span className="hidden sm:inline [@media(max-height:480px)]:hidden [@media(pointer:coarse)]:hidden">Shift</span>
              </span>
            </button>
          </div>

          {/* Signature Ultimate Button with Radial Cooldown Sweep */}
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onSignatureClick();
            }}
            aria-label={`Cast ${hero.signatureName} [Space]`}
            className={`relative w-[78px] h-[78px] sm:w-[86px] sm:h-[86px] rounded-full flex flex-col items-center justify-center transition active:scale-90 cursor-pointer ${
              sigReady ? 'shadow-[0_0_24px_rgba(255,194,71,0.45)]' : 'opacity-80'
            }`}
            style={{
              backgroundColor: sigReady ? '#26173d' : '#150d22',
              border: `2px solid ${sigReady ? hero.accent : 'rgba(255,255,255,0.2)'}`,
            }}
          >
            <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r="36"
                fill="none"
                stroke={hero.accent}
                strokeWidth="3.5"
                strokeOpacity={sigReady ? 1 : 0.45}
                strokeDasharray={226.2}
                strokeDashoffset={226.2 * (1 - sigProgress)}
              />
            </svg>
            <ElementIcon element={hero.element} size={25} />
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#f7efe4] mt-0.5 tabular-nums">
              {sigReady ? (
                <>
                  <span className="sm:hidden [@media(max-height:480px)]:inline [@media(pointer:coarse)]:inline">CAST</span>
                  <span className="hidden sm:inline [@media(max-height:480px)]:hidden [@media(pointer:coarse)]:hidden">SPACE</span>
                </>
              ) : (
                `${hud.signatureCooldown.toFixed(1)}s`
              )}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
});
