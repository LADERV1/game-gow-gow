import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/sound';
import { HEROES } from './data/heroes';
import { STAGE_MAP, STAGES } from './data/stages';
import type { HeroId, SaveData, StageId, WardenHeadgear, WardenOutfit } from './data/types';
import {
  GameViewport,
  type HudSnapshot,
  type JoystickState,
  type ShowcaseAnimMode,
} from './render/GameViewport';
import { buyCampUpgrade, loadSaveData, persistSaveData, unlockHero } from './sim/save';
import {
  applyLevelUpChoice,
  createSimWorld,
  dismissFusionReveal,
  sandboxClearEnemies,
  sandboxFullHeal,
  sandboxGrantAbility,
  sandboxGrantFusion,
  sandboxSpawnBoss,
  sandboxSpawnSwarm,
  sandboxSwitchHero,
  sandboxSwitchStage,
  sandboxTriggerLevelUp,
  type SimWorld,
} from './sim/world';
import { CampScreen } from './ui/CampScreen';
import {
  CampForgeModal,
  FusionCodexModal,
  FusionRevealModal,
  LevelUpModal,
  PauseModal,
  ResultsModal,
  SettingsModal,
  TestInsideModal,
} from './ui/Overlays';
import { RunHud } from './ui/RunHud';

const showSandbox = !Capacitor.isNativePlatform();

type GameMode = 'title' | 'playing' | 'paused' | 'gameover';
type CampModal = 'none' | 'forge' | 'codex' | 'settings';

const INITIAL_HUD: HudSnapshot = {
  hp: 145,
  maxHp: 145,
  shield: 0,
  xp: 0,
  xpToNext: 55,
  level: 1,
  kills: 0,
  goldEarned: 0,
  elapsedSec: 0,
  wave: 1,
  dashCharges: 2,
  maxDashCharges: 2,
  dashRechargePct: 0,
  signatureCooldown: 0,
  signatureMaxCooldown: 11,
  skills: [],
  playerX: 0,
  playerZ: 0,
  bossName: null,
  bossHpPct: 0,
  bossBanner: null,
  minimapEnemies: [],
  minimapPickups: [],
  minimapShrines: [],
  chargingShrine: null,
  stageName: 'Dusk Erg',
};

const INITIAL_JOYSTICK: JoystickState = {
  active: false,
  originX: 0,
  originY: 0,
  currentX: 0,
  currentY: 0,
  dx: 0,
  dz: 0,
};

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [previewHero, setPreviewHero] = useState<HeroId>(() => loadSaveData().selectedHero);
  const [mode, setMode] = useState<GameMode>('title');
  const [campModal, setCampModal] = useState<CampModal>('none');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [joystick, setJoystick] = useState<JoystickState>(INITIAL_JOYSTICK);
  const [simPhase, setSimPhase] = useState<SimWorld['phase']>('playing');
  const [testDrawerOpen, setTestDrawerOpen] = useState(false);
  const [godMode, setGodMode] = useState(false);
  const [showcaseAnim, setShowcaseAnim] = useState<ShowcaseAnimMode>('idle');

  const worldRef = useRef<SimWorld | null>(null);
  const actionQueueRef = useRef<{ dash: boolean; signature: boolean; previewCast: boolean }>({
    dash: false,
    signature: false,
    previewCast: false,
  });

  // Sync audio & motion accessibility settings
  useEffect(() => {
    soundEngine.setSettings(
      save.settings.muted,
      save.settings.sfxVolume,
      save.settings.musicVolume,
      save.settings.reduceMotion
    );
    document.documentElement.dataset.reduceMotion = String(save.settings.reduceMotion);
  }, [save.settings]);

  useEffect(() => {
    const pauseWhenHidden = () => {
      if (document.hidden && mode === 'playing') {
        actionQueueRef.current.dash = false;
        actionQueueRef.current.signature = false;
        setMode('paused');
      }
    };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    return () => document.removeEventListener('visibilitychange', pauseWhenHidden);
  }, [mode]);

  // Mirror game state machine to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = mode;
  }, [mode]);

  const startRun = useCallback(
    (heroOverride?: HeroId, stageOverride?: StageId, openTestInside = false) => {
      soundEngine.unlock();
      soundEngine.playUiClick();
      soundEngine.startMusic();

      const heroId =
        heroOverride ??
        (openTestInside || save.unlockedHeroes.includes(previewHero) ? previewHero : save.selectedHero);
      const stageId = stageOverride ?? save.selectedStage;
      const seed = Math.floor(Date.now() % 1000000) || 1337;
      const world = createSimWorld(heroId, stageId, save, seed);
      worldRef.current = world;
      actionQueueRef.current.dash = false;
      actionQueueRef.current.signature = false;

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      document.body.dataset.state = 'playing';
      setCampModal('none');
      setSimPhase('playing');
      setGodMode(false);
      setTestDrawerOpen(openTestInside);
      setHud({
        ...INITIAL_HUD,
        hp: Math.round(world.player.hp),
        maxHp: Math.round(world.player.maxHp),
        stageName: STAGE_MAP[stageId].name,
        xpToNext: world.player.xpToNext,
        minimapShrines: world.shrines.map((sh) => ({
          x: sh.x,
          z: sh.z,
          activated: sh.activated,
          colorHex: sh.colorHex,
        })),
        skills: world.player.skills.map((s) => ({
          abilityId: s.abilityId,
          level: s.level,
          isFusion: s.isFusion,
          fusionId: s.fusionId,
        })),
      });
      setMode('playing');
    },
    [previewHero, save]
  );

  // Support ?autostart=1 URL parameter for instant play / automated testing
  const autostartDoneRef = useRef(false);
  useEffect(() => {
    if (autostartDoneRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      autostartDoneRef.current = true;
      startRun(save.selectedHero, save.selectedStage);
    }
  }, [save.selectedHero, save.selectedStage, startRun]);

  const handlePhaseChange = useCallback(
    (phase: SimWorld['phase']) => {
      setSimPhase(phase);
      const world = worldRef.current;
      if (!world) return;

      if (phase === 'victory' || phase === 'defeat') {
        setMode('gameover');
        const summary = world.summary;
        if (summary) {
          setSave((prev) => {
            const stageIdx = STAGES.findIndex((s) => s.id === summary.stageId);
            const nextStageIdx =
              summary.victory && stageIdx >= prev.highestStageIndex
                ? Math.min(STAGES.length - 1, stageIdx + 1)
                : prev.highestStageIndex;
            const mergedFusions = Array.from(
              new Set([...prev.discoveredFusions, ...summary.fusionsCreated])
            );
            const next: SaveData = {
              ...prev,
              gold: prev.gold + summary.goldEarned,
              highestStageIndex: nextStageIdx,
              discoveredFusions: mergedFusions,
              bestKills: Math.max(prev.bestKills, summary.kills),
              bestTimeSec: Math.max(prev.bestTimeSec, summary.elapsedSec),
              runsCompleted: prev.runsCompleted + (summary.victory ? 1 : 0),
            };
            persistSaveData(next);
            return next;
          });
        }
      }
    },
    []
  );

  const handleSelectLevelUp = useCallback((choiceId: string) => {
    const world = worldRef.current;
    if (!world) return;
    soundEngine.playUiClick();
    const fused = applyLevelUpChoice(world, choiceId);
    if (fused) {
      setSave((prev) => {
        if (prev.discoveredFusions.includes(fused.id)) return prev;
        const next = {
          ...prev,
          discoveredFusions: [...prev.discoveredFusions, fused.id],
        };
        persistSaveData(next);
        return next;
      });
    }
    setSimPhase(world.phase);
  }, []);

  const handleDismissFusion = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    soundEngine.playUiClick();
    dismissFusionReveal(world);
    setSimPhase(world.phase);
  }, []);

  const handleToggleMute = useCallback(() => {
    setSave((prev) => {
      const next: SaveData = {
        ...prev,
        settings: { ...prev.settings, muted: !prev.settings.muted },
      };
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleDashClick = useCallback(() => {
    actionQueueRef.current.dash = true;
  }, []);

  const handleSignatureClick = useCallback(() => {
    actionQueueRef.current.signature = true;
  }, []);

  const handlePauseClick = useCallback(() => {
    setTestDrawerOpen(false);
    setMode('paused');
  }, []);

  const handleOpenTest = useCallback(() => {
    soundEngine.playUiClick();
    setTestDrawerOpen((prev) => !prev);
  }, []);

  const handleUnlockAllTest = useCallback(() => {
    soundEngine.playUiClick();
    setSave((prev) => {
      const next: SaveData = {
        ...prev,
        gold: prev.gold + 2500,
        unlockedHeroes: HEROES.map((h) => h.id),
        highestStageIndex: STAGES.length - 1,
      };
      persistSaveData(next);
      return next;
    });
  }, []);

  // Global keyboard shortcuts (Title Enter/Space start, Pause Esc/P, Mute M, Level-Up 1/2/3)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }

      if (mode === 'title' && campModal === 'none') {
        if (e.code === 'Enter') {
          e.preventDefault();
          startRun();
        } else if (e.code === 'Space') {
          e.preventDefault();
          soundEngine.unlock();
          actionQueueRef.current.previewCast = true;
        } else {
          const digit = parseInt(e.key, 10);
          if (digit >= 1 && digit <= HEROES.length) {
            const target = HEROES[digit - 1];
            if (target) {
              soundEngine.playUiClick();
              setPreviewHero(target.id);
              setSave((prev) => {
                if (!prev.unlockedHeroes.includes(target.id)) return prev;
                const next = { ...prev, selectedHero: target.id };
                persistSaveData(next);
                return next;
              });
            }
          }
        }
        return;
      }

      if (mode === 'playing') {
        const world = worldRef.current;
        if (simPhase === 'levelup' && world) {
          if (e.code === 'Digit1' && world.pendingChoices[0]) handleSelectLevelUp(world.pendingChoices[0].id);
          else if (e.code === 'Digit2' && world.pendingChoices[1]) handleSelectLevelUp(world.pendingChoices[1].id);
          else if (e.code === 'Digit3' && world.pendingChoices[2]) handleSelectLevelUp(world.pendingChoices[2].id);
          return;
        }
        if (simPhase === 'fusion_reveal') {
          if (e.code === 'Enter' || e.code === 'Space') {
            e.preventDefault();
            handleDismissFusion();
          }
          return;
        }
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          if (testDrawerOpen) {
            setTestDrawerOpen(false);
          } else {
            setMode('paused');
          }
        }
      } else if (mode === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setMode('playing');
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [campModal, handleDismissFusion, handleSelectLevelUp, handleToggleMute, mode, simPhase, startRun, testDrawerOpen]);

  const handleSelectPreviewHero = (id: HeroId) => {
    soundEngine.playUiClick();
    setPreviewHero(id);
    if (save.unlockedHeroes.includes(id)) {
      setSave((prev) => {
        const next = { ...prev, selectedHero: id };
        persistSaveData(next);
        return next;
      });
    }
  };

  const handleUnlockHero = (id: HeroId) => {
    soundEngine.playUiClick();
    setSave((prev) => unlockHero(prev, id));
  };

  const handleBuyUpgrade = (id: string) => {
    soundEngine.playUiClick();
    setSave((prev) => buyCampUpgrade(prev, id));
  };

  const handleSelectStage = (stageId: StageId) => {
    soundEngine.playUiClick();
    setSave((prev) => {
      const next = { ...prev, selectedStage: stageId };
      persistSaveData(next);
      return next;
    });
  };

  const handleUpdateSettings = (patch: Partial<SaveData['settings']>) => {
    setSave((prev) => {
      const next = { ...prev, settings: { ...prev.settings, ...patch } };
      persistSaveData(next);
      return next;
    });
  };

  const world = worldRef.current;

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0d0818]">
      {/* Stable single-mount Three.js Viewport */}
      <GameViewport
        mode={testDrawerOpen && mode === 'playing' ? 'paused' : mode}
        selectedHero={previewHero}
        selectedStage={save.selectedStage}
        showcaseAnim={showcaseAnim}
        worldRef={worldRef}
        wardenHeadgear={save.wardenHeadgear ?? 'sun-helm'}
        wardenOutfit={save.wardenOutfit ?? 'sun-forged'}
        quality={save.settings.quality}
        reduceMotion={save.settings.reduceMotion}
        onHudUpdate={setHud}
        onPhaseChange={handlePhaseChange}
        onJoystickVisual={setJoystick}
        actionQueueRef={actionQueueRef}
      />

      {/* Title / Camp Hub */}
      {mode === 'title' && (
        <CampScreen
          save={save}
          previewHeroId={previewHero}
          showcaseAnim={showcaseAnim}
          onSelectShowcaseAnim={(next) => {
            soundEngine.playUiClick();
            setShowcaseAnim(next);
          }}
          onSelectPreviewHero={handleSelectPreviewHero}
          onSelectOutfit={(wardenOutfit: WardenOutfit) => {
            soundEngine.playUiClick();
            setSave((previous) => {
              const next = { ...previous, wardenOutfit };
              persistSaveData(next);
              return next;
            });
          }}
          onSelectHeadgear={(wardenHeadgear: WardenHeadgear) => {
            soundEngine.playUiClick();
            setSave((previous) => {
              const next = { ...previous, wardenHeadgear };
              persistSaveData(next);
              return next;
            });
          }}
          onUnlockHero={handleUnlockHero}
          onSelectStage={handleSelectStage}
          onStartRun={() => startRun()}
          onTestInside={showSandbox ? () => startRun(previewHero, save.selectedStage, true) : undefined}
          onPreviewCast={() => {
            soundEngine.unlock();
            actionQueueRef.current.previewCast = true;
          }}
          onOpenForge={() => {
            soundEngine.playUiClick();
            setCampModal('forge');
          }}
          onOpenCodex={() => {
            soundEngine.playUiClick();
            setCampModal('codex');
          }}
          onOpenSettings={() => {
            soundEngine.playUiClick();
            setCampModal('settings');
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Gameplay HUD */}
      {(mode === 'playing' || mode === 'paused') && world && (
        <RunHud
          heroId={world.player.heroId}
          stageId={world.stageId}
          hud={hud}
          joystick={joystick}
          muted={save.settings.muted}
          godMode={godMode}
          onDashClick={handleDashClick}
          onSignatureClick={handleSignatureClick}
          onPauseClick={handlePauseClick}
          onOpenTest={showSandbox ? handleOpenTest : undefined}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* In-Run Test Inside Sandbox Modal */}
      {mode === 'playing' && testDrawerOpen && world && (
        <TestInsideModal
          currentHeroId={world.player.heroId}
          currentStageId={world.stageId}
          godMode={godMode}
          enemyCount={world.enemies.length}
          onTriggerLevelUp={() => {
            soundEngine.playUiClick();
            sandboxTriggerLevelUp(world);
            setSimPhase('levelup');
            setTestDrawerOpen(false);
          }}
          onSpawnSwarm={() => {
            soundEngine.playUiClick();
            sandboxSpawnSwarm(world, 14);
            setTestDrawerOpen(false);
          }}
          onSpawnBoss={(bossType) => {
            soundEngine.playUiClick();
            sandboxSpawnBoss(world, bossType);
            setTestDrawerOpen(false);
          }}
          onFullHeal={() => {
            soundEngine.playUiClick();
            sandboxFullHeal(world);
            setTestDrawerOpen(false);
          }}
          onToggleGodMode={() => {
            soundEngine.playUiClick();
            world.godMode = !world.godMode;
            setGodMode(world.godMode);
          }}
          onClearEnemies={() => {
            soundEngine.playUiClick();
            sandboxClearEnemies(world);
            setTestDrawerOpen(false);
          }}
          onGrantFusion={(fusionId) => {
            soundEngine.playUiClick();
            const fused = sandboxGrantFusion(world, fusionId);
            if (fused) {
              setSave((prev) => {
                if (prev.discoveredFusions.includes(fused.id)) return prev;
                const next = { ...prev, discoveredFusions: [...prev.discoveredFusions, fused.id] };
                persistSaveData(next);
                return next;
              });
            }
            setTestDrawerOpen(false);
          }}
          onGrantAbility={(abilityId) => {
            soundEngine.playUiClick();
            sandboxGrantAbility(world, abilityId);
            setTestDrawerOpen(false);
          }}
          onSwitchHero={(heroId) => {
            soundEngine.playUiClick();
            sandboxSwitchHero(world, heroId);
            setPreviewHero(heroId);
            setTestDrawerOpen(false);
          }}
          onSwitchStage={(stageId) => {
            soundEngine.playUiClick();
            sandboxSwitchStage(world, stageId);
            setTestDrawerOpen(false);
          }}
          onUnlockAll={handleUnlockAllTest}
          onClose={() => setTestDrawerOpen(false)}
        />
      )}

      {/* Mid-Run Level-Up Overlay */}
      {mode === 'playing' && simPhase === 'levelup' && world && world.pendingChoices.length > 0 && (
        <LevelUpModal
          level={world.player.level}
          opening={world.stageId === 'dusk_erg' && world.player.level === 2 && world.player.skills.length === 1}
          choices={world.pendingChoices}
          onSelect={handleSelectLevelUp}
        />
      )}

      {/* Mid-Run Fusion Reveal Sequence */}
      {mode === 'playing' && simPhase === 'fusion_reveal' && world?.pendingFusionReveal && (
        <FusionRevealModal
          recipe={world.pendingFusionReveal}
          onDismiss={handleDismissFusion}
        />
      )}

      {/* Pause Modal */}
      {mode === 'paused' && (
        <PauseModal
          muted={save.settings.muted}
          onResume={() => setMode('playing')}
          onRestart={() => startRun()}
          onReturnCamp={() => {
            worldRef.current = null;
            soundEngine.stopMusic();
            setMode('title');
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* End-of-Run Victory / Game Over Modal */}
      {mode === 'gameover' && world?.summary && (
        <ResultsModal
          summary={world.summary}
          discoveredFusions={save.discoveredFusions}
          onPlayAgain={() => startRun(world.player.heroId, world.stageId)}
          onReturnCamp={() => {
            worldRef.current = null;
            soundEngine.stopMusic();
            setMode('title');
          }}
        />
      )}

      {/* Camp Secondary Modals */}
      {mode === 'title' && campModal === 'forge' && (
        <CampForgeModal
          save={save}
          onBuy={handleBuyUpgrade}
          onClose={() => setCampModal('none')}
        />
      )}
      {mode === 'title' && campModal === 'codex' && (
        <FusionCodexModal
          discovered={save.discoveredFusions}
          onClose={() => setCampModal('none')}
        />
      )}
      {mode === 'title' && campModal === 'settings' && (
        <SettingsModal
          save={save}
          onUpdateSettings={handleUpdateSettings}
          onClose={() => setCampModal('none')}
        />
      )}
    </main>
  );
}
