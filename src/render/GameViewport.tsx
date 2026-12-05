import { Capacitor } from '@capacitor/core';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { HERO_MAP } from '../data/heroes';
import { STAGE_MAP } from '../data/stages';
import type { HeroId, StageId, WardenHeadgear, WardenOutfit } from '../data/types';
import { soundEngine } from '../audio/sound';
import {
  drainSimEvents,
  generateStageObstacles,
  generateStageShrines,
  sandboxClearEnemies,
  sandboxGrantFusion,
  sandboxSpawnBoss,
  sandboxSpawnSwarm,
  sandboxTriggerLevelUp,
  stepSim,
  type InputState,
  type SimWorld,
} from '../sim/world';
import { getBrowserCameraPreview, getCombatFraming } from './combatCamera';
import { EnemyVisualManager } from './enemies';
import { FxSystem } from './fx';
import { buildHeroRig, type HeroRig } from './heroes';
import { contactShadow, easeOutCubic } from './kit';
import { DesertStage } from './stage';

export interface JoystickState {
  active: boolean;
  originX: number;
  originY: number;
  currentX: number;
  currentY: number;
  dx: number;
  dz: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  xp: number;
  xpToNext: number;
  level: number;
  kills: number;
  goldEarned: number;
  elapsedSec: number;
  wave: number;
  dashCharges: number;
  maxDashCharges: number;
  dashRechargePct: number;
  signatureCooldown: number;
  signatureMaxCooldown: number;
  skills: Array<{ abilityId: string; level: number; isFusion: boolean; fusionId?: string }>;
  playerX: number;
  playerZ: number;
  bossName: string | null;
  bossHpPct: number;
  bossBanner: { name: string; subtitle: string } | null;
  minimapEnemies: Array<{ x: number; z: number; isBoss: boolean; isElite: boolean }>;
  minimapPickups: Array<{ x: number; z: number; kind: string }>;
  minimapShrines: Array<{ x: number; z: number; activated: boolean; colorHex: number }>;
  chargingShrine: { name: string; charge: number } | null;
  stageName: string;
}

export type ShowcaseAnimMode = 'idle' | 'run' | 'attack' | 'dash';

export interface GameViewportProps {
  mode: 'title' | 'playing' | 'paused' | 'gameover';
  selectedHero: HeroId;
  selectedStage: StageId;
  showcaseAnim: ShowcaseAnimMode;
  worldRef: React.MutableRefObject<SimWorld | null>;
  wardenHeadgear: WardenHeadgear;
  wardenOutfit: WardenOutfit;
  quality: 'auto' | 'high' | 'low';
  reduceMotion: boolean;
  onHudUpdate: (snap: HudSnapshot) => void;
  onPhaseChange: (phase: SimWorld['phase']) => void;
  onJoystickVisual: (joy: JoystickState) => void;
  actionQueueRef: React.MutableRefObject<{ dash: boolean; signature: boolean; previewCast: boolean }>;
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  return /SwiftShader|llvmpipe|Software|Mesa|Microsoft Basic Render/i.test(rendererStr);
}

function detectMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const shortSide = Math.min(window.innerWidth || 1280, window.innerHeight || 720);
  return /Android|iPhone|iPad|iPod|Mobile|webOS/i.test(ua) || coarse || shortSide < 520;
}

const DAIS_TOP_Y = 0.176;
const DAIS_ORIGIN = new THREE.Vector3(0, DAIS_TOP_Y, 0);

export function GameViewport(props: GameViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initW = Math.max(container.clientWidth || window.innerWidth || 1280, 2);
    const initH = Math.max(container.clientHeight || window.innerHeight || 720, 2);
    const isMobile = detectMobileDevice();
    const cameraPreset = getBrowserCameraPreview();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      stencil: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareGl(gl);

    const getTargetDpr = (quality: 'auto' | 'high' | 'low'): number => {
      if (isSoftwareGl) return 1;
      const nativeDpr = window.devicePixelRatio || 1;
      if (quality === 'low') return isMobile ? 0.8 : 0.9;
      if (isMobile) return Math.min(nativeDpr, 1.0);
      if (quality === 'high') return Math.min(nativeDpr, 1.5);
      return Math.min(nativeDpr, 1.25);
    };

    let currentDpr = getTargetDpr(propsRef.current.quality);
    renderer.setPixelRatio(currentDpr);
    renderer.setSize(initW, initH);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0717);

    // Prototype's cinematic 36-degree FOV
    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 220);

    // Direct WebGL rendering is used by default on mobile & Balanced ('auto') for locked 60 FPS
    // (skipping 6 offscreen MSAA/Bloom passes). EffectComposer is only enabled on Desktop Ultra ('high').
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let renderTarget: THREE.WebGLRenderTarget | null = null;
    if (!isSoftwareGl && !isMobile) {
      renderTarget = new THREE.WebGLRenderTarget(initW, initH, {
        type: THREE.HalfFloatType,
        samples: 2,
      });
      composer = new EffectComposer(renderer, renderTarget);
      composer.setPixelRatio(currentDpr);
      composer.setSize(initW, initH);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(2, Math.floor(initW / 2)), Math.max(2, Math.floor(initH / 2))),
        0.4,
        0.58,
        1.45
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    const stage = new DesertStage(scene);
    const fx = new FxSystem();
    fx.setMobileMode(isMobile || propsRef.current.quality === 'low');
    const enemyVisuals = new EnemyVisualManager();
    scene.add(fx.group, enemyVisuals.group);

    let currentHeroId: HeroId = propsRef.current.selectedHero;
    let currentStageId: StageId = propsRef.current.selectedStage;
    let lastQuality: 'auto' | 'high' | 'low' = propsRef.current.quality;
    const wardenRigs = new Map<WardenOutfit, HeroRig>();
    const getRig = (heroId: HeroId, outfit: WardenOutfit): HeroRig => {
      if (heroId !== 'sand_warden') return buildHeroRig(heroId, fx);
      const existing = wardenRigs.get(outfit);
      if (existing) return existing;
      const created = buildHeroRig(heroId, fx, outfit);
      wardenRigs.set(outfit, created);
      return created;
    };
    let currentOutfit = propsRef.current.wardenOutfit;
    let heroRig = getRig(currentHeroId, currentOutfit);
    const heroAnchor = new THREE.Group();
    heroAnchor.position.y = DAIS_TOP_Y;
    heroAnchor.add(heroRig.root);
    scene.add(heroAnchor);
    const heroGroundShadow = contactShadow(1.48, 0.68);
    heroGroundShadow.visible = false;
    scene.add(heroGroundShadow);

    stage.applyStagePalette(currentStageId, HERO_MAP[currentHeroId].accentHex);
    stage.populateObstacles(generateStageObstacles(currentStageId, 1337), currentStageId);
    stage.populateShrines(generateStageShrines(currentStageId));

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Input & Showcase Orbit State
    const keys = new Set<string>();
    const joystick: JoystickState = {
      active: false,
      originX: 0,
      originY: 0,
      currentX: 0,
      currentY: 0,
      dx: 0,
      dz: 0,
    };
    let activePointerId: number | null = null;

    const orbitCur = { az: 0.38, el: 0.2, dist: 6.8, ty: 1.35 };
    const orbitTarget = { az: 0.38, el: 0.2, dist: 6.8, ty: 1.35 };
    let showcaseDragging = false;
    let lastDragX = 0;
    let lastDragY = 0;
    let viewW = initW;
    let viewH = initH;
    let heroPopProgress = 1;
    let lastCastEnd = 0;

    const applyShowcaseFraming = (isShowcase: boolean) => {
      if (isShowcase) {
        const aspect = viewW / viewH;
        const halfTan = Math.tan((camera.fov * Math.PI) / 360);
        if (aspect < 0.85) {
          // Portrait phone: hero stands unobstructed in upper half above compact Camp drawer
          orbitTarget.dist = Math.max(8.2, 2.25 / (halfTan * aspect));
          orbitTarget.ty = 1.28;
          camera.setViewOffset(viewW, viewH, 0, viewH * 0.21, viewW, viewH);
        } else if (viewH < 500) {
          // Landscape phone: hero framed cleanly left of compact right-side card
          orbitTarget.dist = 6.9;
          orbitTarget.ty = 1.24;
          camera.setViewOffset(viewW, viewH, viewW * 0.15, viewH * 0.03, viewW, viewH);
        } else {
          orbitTarget.dist = Math.max(7.1, 2.05 / (halfTan * aspect));
          orbitTarget.ty = 1.32;
          if (viewW >= 820) {
            camera.setViewOffset(viewW, viewH, viewW * 0.1, viewH * 0.04, viewW, viewH);
          } else {
            camera.setViewOffset(viewW, viewH, 0, viewH * 0.14, viewW, viewH);
          }
        }
      } else {
        camera.clearViewOffset();
      }
    };

    const applyDpr = (nextDpr: number) => {
      currentDpr = nextDpr;
      renderer.setPixelRatio(currentDpr);
      renderer.setSize(viewW, viewH, false);
      if (composer) {
        composer.setPixelRatio(currentDpr);
        composer.setSize(viewW, viewH);
      }
      fx.setView(viewH * currentDpr, camera.fov);
    };

    const onResize = () => {
      viewW = Math.max(container.clientWidth || window.innerWidth || 1280, 2);
      viewH = Math.max(container.clientHeight || window.innerHeight || 720, 2);
      const pr = currentDpr;
      renderer.setPixelRatio(pr);
      renderer.setSize(viewW, viewH);
      if (composer) {
        composer.setPixelRatio(pr);
        composer.setSize(viewW, viewH);
      }
      if (bloomPass) {
        bloomPass.resolution.set(Math.max(2, Math.floor(viewW / 2)), Math.max(2, Math.floor(viewH / 2)));
      }
      camera.aspect = viewW / viewH;
      camera.updateProjectionMatrix();
      fx.setView(viewH * pr, camera.fov);
      applyShowcaseFraming(propsRef.current.mode === 'title' || !propsRef.current.worldRef.current);
    };
    onResize();
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    const clearInputs = () => {
      keys.clear();
      joystick.active = false;
      joystick.dx = 0;
      joystick.dz = 0;
      activePointerId = null;
      showcaseDragging = false;
      propsRef.current.onJoystickVisual({ ...joystick });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      keys.add(e.code);
      if (propsRef.current.mode === 'playing') {
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK') {
          propsRef.current.actionQueueRef.current.dash = true;
        }
        if (e.code === 'Space' || e.code === 'KeyJ') {
          e.preventDefault();
          propsRef.current.actionQueueRef.current.signature = true;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    const onPointerDown = (e: PointerEvent) => {
      soundEngine.unlock();
      if (propsRef.current.mode === 'title') {
        showcaseDragging = true;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        return;
      }
      if (propsRef.current.mode !== 'playing') return;
      // Left 65% of screen activates instant floating thumb joystick
      if (activePointerId === null && e.clientX < window.innerWidth * 0.65) {
        activePointerId = e.pointerId;
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture error on synthetic events
        }
        joystick.active = true;
        joystick.originX = e.clientX;
        joystick.originY = e.clientY;
        joystick.currentX = e.clientX;
        joystick.currentY = e.clientY;
        joystick.dx = 0;
        joystick.dz = 0;
        propsRef.current.onJoystickVisual({ ...joystick });
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (showcaseDragging && propsRef.current.mode === 'title') {
        const dx = e.clientX - lastDragX;
        const dy = e.clientY - lastDragY;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        orbitTarget.az -= dx * 0.008;
        orbitTarget.el = Math.min(0.6, Math.max(0.02, orbitTarget.el + dy * 0.004));
        return;
      }
      if (activePointerId !== null && e.pointerId === activePointerId && joystick.active) {
        const maxR = isMobile ? 46 : 54;
        const deadzone = isMobile ? 4 : 5;
        const rx = e.clientX - joystick.originX;
        const ry = e.clientY - joystick.originY;
        const dist = Math.hypot(rx, ry);
        const clamped = Math.min(dist, maxR);
        const angle = Math.atan2(ry, rx);
        joystick.currentX = joystick.originX + Math.cos(angle) * clamped;
        joystick.currentY = joystick.originY + Math.sin(angle) * clamped;
        const mag = dist > deadzone ? clamped / maxR : 0;
        joystick.dx = Math.cos(angle) * mag;
        joystick.dz = Math.sin(angle) * mag;
        propsRef.current.onJoystickVisual({ ...joystick });
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      showcaseDragging = false;
      if (activePointerId !== null && e.pointerId === activePointerId) {
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore if already released
        }
        activePointerId = null;
        joystick.active = false;
        joystick.dx = 0;
        joystick.dz = 0;
        propsRef.current.onJoystickVisual({ ...joystick });
      }
    };

    const onVisibility = () => {
      if (document.hidden) clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', onVisibility);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const onContextLost = (ev: Event) => ev.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Software WebGL loop pacer (`afterDraw`)
    const gl2 = gl as WebGL2RenderingContext;
    let rafId = 0;
    let timerId = 0;
    let stopped = false;

    const afterDraw = (fn: () => void) => {
      if (stopped) return;
      if (gl2.fenceSync) {
        const fence = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (fence) {
          gl2.flush();
          const poll = () => {
            if (stopped) {
              gl2.deleteSync(fence);
              return;
            }
            const status = gl2.clientWaitSync(fence, 0, 0);
            if (status === gl2.ALREADY_SIGNALED || status === gl2.CONDITION_SATISFIED) {
              gl2.deleteSync(fence);
              timerId = window.setTimeout(fn, 70);
            } else {
              timerId = window.setTimeout(poll, 16);
            }
          };
          poll();
          return;
        }
      }
      timerId = window.setTimeout(fn, 80);
    };

    let lastNow = performance.now();
    let elapsed = 0;
    let lastHudEmit = 0;
    let lastPerfPublish = 0;
    let frameMsEma = 16.6;
    let drsCounter = 0;
    let lastWorldRef: SimWorld | null = null;
    let lastWorldPhase: SimWorld['phase'] | null = null;
    let wasShowcase = true;
    let lastFacing = 0;
    let fovOffset = 0;
    let camRoll = 0;
    let swarmZoom = 0;
    let showcaseDist = 0;
    let showcaseAttackTimer = 0;
    let showcaseAnimOverride: ShowcaseAnimMode | null = null;
    let lastShowcaseAnimProp: ShowcaseAnimMode = propsRef.current.showcaseAnim;

    const camPos = new THREE.Vector3(0, 2.5, 6.8);
    const camLook = new THREE.Vector3(0, 1.35, 0);
    const desiredCamPos = new THREE.Vector3();
    const desiredCamLook = new THREE.Vector3();
    const swapPos = new THREE.Vector3();

    const hudIntervalMs = isMobile ? 105 : 85;

    const processSimEvents = (world: SimWorld, reduceMotion: boolean) => {
      const events = drainSimEvents(world);
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (ev.type === 'signature') {
          heroRig.cast();
          if (!reduceMotion) fovOffset = Math.max(fovOffset, 4.8);
        } else if (ev.type === 'fusion') {
          if (!reduceMotion) fovOffset = Math.max(fovOffset, 6.2);
        } else if (ev.type === 'meteor_impact' || ev.type === 'boss_spawn') {
          if (!reduceMotion) fovOffset = Math.max(fovOffset, 2.4);
        } else if (ev.type === 'attack_swing') {
          heroRig.triggerAttack();
        }
        fx.handleSimEvent(ev);
        soundEngine.handleSimEvent(ev);
      }
    };

    // Deterministic automation / QA verification hook (`window.__sim`)
    const simApi = {
      step(dtSec = 1 / 60, steps = 1) {
        const w = propsRef.current.worldRef.current;
        if (!w) return false;
        const rm = propsRef.current.reduceMotion;
        for (let s = 0; s < steps; s++) {
          stepSim(w, dtSec, { moveX: 0, moveZ: 0, dashJustPressed: false, signatureJustPressed: false });
          processSimEvents(w, rm);
          fx.syncHeroPos(w.player.x, w.player.z);
          fx.update(dtSec);
          elapsed += dtSec;
        }
        return true;
      },
      setScenario(name: 'swarm_fusion' | 'boss_clash' | 'levelup_cards') {
        const w = propsRef.current.worldRef.current;
        if (!w) return false;
        w.godMode = true;
        if (name === 'swarm_fusion') {
          sandboxClearEnemies(w);
          sandboxSpawnSwarm(w, 20);
          sandboxGrantFusion(w, 'fusion_solar_flare');
          w.player.signatureCooldown = 0;
          processSimEvents(w, propsRef.current.reduceMotion);
          // Step a brief burst so damage numbers, sparks, and ground lights are mid-flight
          for (let i = 0; i < 18; i++) {
            stepSim(w, 1 / 60, {
              moveX: 0.4,
              moveZ: -0.2,
              dashJustPressed: false,
              signatureJustPressed: i === 2,
            });
            processSimEvents(w, propsRef.current.reduceMotion);
            fx.syncHeroPos(w.player.x, w.player.z);
            fx.update(1 / 60);
            elapsed += 1 / 60;
          }
          return true;
        }
        if (name === 'boss_clash') {
          sandboxClearEnemies(w);
          sandboxSpawnBoss(w, 'sultan_of_cinders');
          sandboxSpawnSwarm(w, 10);
          processSimEvents(w, propsRef.current.reduceMotion);
          for (let i = 0; i < 10; i++) {
            stepSim(w, 1 / 60, { moveX: 0, moveZ: 0, dashJustPressed: false, signatureJustPressed: false });
            processSimEvents(w, propsRef.current.reduceMotion);
            fx.syncHeroPos(w.player.x, w.player.z);
            fx.update(1 / 60);
            elapsed += 1 / 60;
          }
          return true;
        }
        if (name === 'levelup_cards') {
          sandboxTriggerLevelUp(w);
          processSimEvents(w, propsRef.current.reduceMotion);
          propsRef.current.onPhaseChange('levelup');
          return true;
        }
        return false;
      },
      getMetrics() {
        const w = propsRef.current.worldRef.current;
        return {
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          dpr: currentDpr,
          frameMs: Math.round(frameMsEma * 10) / 10,
          fov: Math.round(camera.fov * 10) / 10,
          enemies: w?.enemies.length ?? 0,
          activeBoss: w?.activeBossId ?? null,
          level: w?.player.level ?? 0,
          kills: w?.player.kills ?? 0,
          hp: w ? Math.round(w.player.hp) : 0,
          maxHp: w ? Math.round(w.player.maxHp) : 0,
          phase: w?.phase ?? 'none',
        };
      },
      setShowcaseAnim(mode: ShowcaseAnimMode | null) {
        showcaseAnimOverride = mode;
        showcaseAttackTimer = 0;
        if (mode === 'attack') {
          heroRig.triggerAttack();
        }
        return true;
      },
      triggerShowcaseCast() {
        heroRig.cast();
        lastCastEnd = elapsed + heroRig.castDuration;
        return true;
      },
    };
    if (!Capacitor.isNativePlatform()) {
      (window as unknown as { __sim?: typeof simApi }).__sim = simApi;
    }

    const tick = () => {
      if (stopped) return;
      const now = performance.now();
      const rawMs = Math.max(1, now - lastNow);
      const dt = Math.min(rawMs / 1000, 0.05);
      lastNow = now;
      elapsed += dt;
      frameMsEma = frameMsEma * 0.92 + Math.min(rawMs, 60) * 0.08;

      const {
        mode,
        selectedHero,
        selectedStage,
        worldRef,
        quality,
        reduceMotion,
        onHudUpdate,
        onPhaseChange,
        actionQueueRef,
      } = propsRef.current;

      // Sync quality setting changes immediately
      if (quality !== lastQuality) {
        lastQuality = quality;
        fx.setMobileMode(isMobile || quality === 'low');
        applyDpr(getTargetDpr(quality));
      }

      const world = worldRef.current;
      const isShowcase = mode === 'title' || !world;

      // Dynamic Resolution Scaling (DRS) during active hardware gameplay to sustain 60 FPS on phones
      if (!isSoftwareGl && !isShowcase && mode === 'playing' && quality !== 'high') {
        drsCounter++;
        if (drsCounter >= 45) {
          drsCounter = 0;
          const capDpr = getTargetDpr(quality);
          if (frameMsEma > 23.5 && currentDpr > 0.72) {
            applyDpr(Math.max(0.7, Number((currentDpr - 0.12).toFixed(2))));
          } else if (frameMsEma < 14.5 && currentDpr < capDpr - 0.01) {
            applyDpr(Math.min(capDpr, Number((currentDpr + 0.08).toFixed(2))));
          }
        }
      }

      if (isShowcase !== wasShowcase) {
        wasShowcase = isShowcase;
        applyShowcaseFraming(isShowcase);
      }

      // Hot-swap hero rig on switch
      const targetHeroId = !isShowcase && world ? world.player.heroId : selectedHero;
      const targetOutfit = propsRef.current.wardenOutfit;
      if (targetHeroId !== currentHeroId || (targetHeroId === 'sand_warden' && targetOutfit !== currentOutfit)) {
        heroAnchor.remove(heroRig.root);
        currentHeroId = targetHeroId;
        currentOutfit = targetOutfit;
        heroRig = getRig(currentHeroId, currentOutfit);
        heroAnchor.add(heroRig.root);
        heroPopProgress = 0;
        lastCastEnd = 0;
        const accent = HERO_MAP[currentHeroId].accentHex;
        stage.setAccent(accent);
        swapPos.set(0, 0.2, 0);
        fx.ring(swapPos, accent, 0.4, 2.6, 0.6);
        fx.burstXYZ(0, 0.4, 0, accent, 28, 3.4, {
          up: 0.9,
          grav: 3,
          life: 0.85,
        });
      }

      heroRig.setHeadgear?.(propsRef.current.wardenHeadgear);

      // Hot-swap stage palette, obstacles & shrines
      const targetStageId = !isShowcase && world ? world.stageId : selectedStage;
      if (targetStageId !== currentStageId || (world && world !== lastWorldRef)) {
        const stageChanged = targetStageId !== currentStageId;
        currentStageId = targetStageId;
        const accent = isShowcase ? STAGE_MAP[currentStageId].accentHex : HERO_MAP[currentHeroId].accentHex;
        stage.applyStagePalette(currentStageId, accent);
        stage.populateObstacles(
          world ? world.obstacles : generateStageObstacles(currentStageId, 1337),
          currentStageId
        );
        stage.populateShrines(world ? world.shrines : generateStageShrines(currentStageId));
        if (stageChanged && isShowcase) {
          swapPos.set(0, 0.22, 0);
          fx.ring(swapPos, STAGE_MAP[currentStageId].accentHex, 0.5, 3.8, 0.65);
        }
        if (world !== lastWorldRef) {
          enemyVisuals.clear();
          fx.clearDynamic();
          lastWorldRef = world;
          lastWorldPhase = world?.phase ?? null;
        }
      }

      if (isShowcase) {
        heroGroundShadow.visible = false;
        stage.daisGroup.visible = true;
        enemyVisuals.clear();
        fx.clearDynamic();

        // Trigger Camp preview cast on request
        if (actionQueueRef.current.previewCast) {
          actionQueueRef.current.previewCast = false;
          if (elapsed >= lastCastEnd) {
            heroRig.cast();
            lastCastEnd = elapsed + heroRig.castDuration;
          }
        }

        // Smooth pop-in bounce
        heroPopProgress = Math.min(heroPopProgress + dt / 0.4, 1);
        heroAnchor.position.set(0, DAIS_TOP_Y, 0);
        heroAnchor.rotation.y = 0;
        heroAnchor.scale.setScalar(0.8 + 0.2 * easeOutCubic(heroPopProgress));

        if (propsRef.current.showcaseAnim !== lastShowcaseAnimProp) {
          lastShowcaseAnimProp = propsRef.current.showcaseAnim;
          showcaseAnimOverride = null;
          showcaseAttackTimer = 0;
          if (lastShowcaseAnimProp === 'attack') {
            heroRig.triggerAttack();
          }
        }
        const activeShowcaseAnim = showcaseAnimOverride ?? propsRef.current.showcaseAnim;
        if (activeShowcaseAnim === 'run') {
          showcaseDist += dt * 7.8;
          heroRig.update(elapsed, dt, 'run', showcaseDist, true, 0);
        } else if (activeShowcaseAnim === 'dash') {
          showcaseDist += dt * 11.5;
          heroRig.update(elapsed, dt, 'dash', showcaseDist, true, 0);
        } else if (activeShowcaseAnim === 'attack') {
          showcaseAttackTimer += dt;
          if (showcaseAttackTimer >= 0.62) {
            showcaseAttackTimer = 0;
            heroRig.triggerAttack();
          }
          heroRig.update(elapsed, dt, 'idle', showcaseDist, true, 0);
        } else {
          heroRig.update(elapsed, dt, 'idle', 0, true, 0);
        }

        // Smooth showcase camera orbit + gentle idle breathing sway
        const damp = 1 - Math.exp(-dt * 4);
        orbitCur.az += (orbitTarget.az - orbitCur.az) * damp;
        orbitCur.el += (orbitTarget.el - orbitCur.el) * damp;
        orbitCur.dist += (orbitTarget.dist - orbitCur.dist) * damp;
        orbitCur.ty += (orbitTarget.ty - orbitCur.ty) * damp;

        const sway = showcaseDragging ? 0 : Math.sin(elapsed * 0.35) * 0.07;
        const az = orbitCur.az + sway;
        camera.position.set(
          Math.sin(az) * Math.cos(orbitCur.el) * orbitCur.dist,
          orbitCur.ty + Math.sin(orbitCur.el) * orbitCur.dist,
          Math.cos(az) * Math.cos(orbitCur.el) * orbitCur.dist
        );
        camera.lookAt(0, orbitCur.ty, 0);
        camPos.copy(camera.position);
        camLook.set(0, orbitCur.ty, 0);

        // Rising ambient hero-colored embers around dais
        fx.ambient(dt, HERO_MAP[currentHeroId].accentHex, DAIS_ORIGIN, 2.1, isMobile ? 7 : 11);
        stage.update(dt, elapsed, 0, 0, 0, 0, 72, false, true);
        fx.update(dt);
      } else if (world) {
        stage.daisGroup.visible = world.stageId !== 'dusk_erg';
        heroGroundShadow.visible = true;

        if (mode === 'playing' && world.phase === 'playing') {
          let mx = joystick.active ? joystick.dx : 0;
          let mz = joystick.active ? joystick.dz : 0;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
          if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;

          const input: InputState = {
            moveX: mx,
            moveZ: mz,
            dashJustPressed: actionQueueRef.current.dash,
            signatureJustPressed: actionQueueRef.current.signature,
          };
          actionQueueRef.current.dash = false;
          actionQueueRef.current.signature = false;

          stepSim(world, dt, input);
          fx.syncHeroPos(world.player.x, world.player.z);
          processSimEvents(world, reduceMotion);
        }

        if (world.phase !== lastWorldPhase) {
          lastWorldPhase = world.phase;
          onPhaseChange(world.phase);
        }

        const p = world.player;
        const onDais = stage.daisGroup.visible && Math.hypot(p.x, p.z) < 2.25;
        heroGroundShadow.position.set(p.x, onDais ? DAIS_TOP_Y + 0.012 : 0.012, p.z);
        heroAnchor.scale.setScalar(currentHeroId === 'sand_warden' ? 0.87 : 0.82);
        heroAnchor.position.set(p.x, onDais ? DAIS_TOP_Y : 0, p.z);
        heroAnchor.rotation.y = p.facing;

        // Compute angular turn velocity for smooth lateral run banking
        let angleDiff = p.facing - lastFacing;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        lastFacing = p.facing;
        const turnBank = dt > 0.001 ? Math.max(-0.34, Math.min(0.34, (angleDiff / dt) * 0.055)) : 0;

        heroRig.update(elapsed, dt, p.animState, p.distTraveled, false, turnBank);

        enemyVisuals.sync(world.enemies, elapsed, dt);
        stage.syncShrines(world.shrines, elapsed);
        fx.syncWorldEntities(
          world.projectiles,
          world.zones,
          world.orbits,
          world.pickups,
          world.meteors,
          world.vortices,
          world.summons,
          elapsed
        );
        fx.ambient(dt, HERO_MAP[currentHeroId].accentHex, heroAnchor.position, 5.5, isMobile ? 3 : 5);
        fx.update(dt);

        // Smooth top-down action camera tuned for portrait & landscape phones + desktop
        const framing = getCombatFraming(cameraPreset, camera.aspect, viewH < 480);

        // Dynamic swarm zoom-out when >14 enemies crowd the screen for mobile clarity
        const targetSwarmZoom = Math.max(0, Math.min(1, (world.enemies.length - 14) / 22));
        swarmZoom += (targetSwarmZoom - swarmZoom) * (1 - Math.exp(-2.4 * dt));

        const openingFocus = world.stageId === 'dusk_erg' && !reduceMotion
          ? Math.max(0, 1 - world.elapsedSec / 18)
          : 0;
        const camH = framing.height + swarmZoom * 2.6 - openingFocus * 2.5;
        const camBack = framing.setback + swarmZoom * 1.6 - openingFocus * 1.4;
        const lookAheadX = p.vx * framing.lookAhead;
        const lookAheadZ = p.vz * framing.lookAhead;

        desiredCamPos.set(p.x + lookAheadX, camH, p.z + camBack + lookAheadZ);
        desiredCamLook.set(p.x + lookAheadX * 0.65, 0.55, p.z + lookAheadZ * 0.65);

        const damp = 1 - Math.exp(-8 * dt);
        camPos.lerp(desiredCamPos, damp);
        camLook.lerp(desiredCamLook, damp);

        // Spring FOV punch back to baseline 36 deg
        fovOffset = reduceMotion ? 0 : fovOffset * Math.exp(-5.5 * dt);
        const targetFov = 36 + (fovOffset > 0.03 ? fovOffset : 0);
        if (Math.abs(camera.fov - targetFov) > 0.02) {
          camera.fov = targetFov;
          camera.updateProjectionMatrix();
          fx.setView(viewH * currentDpr, camera.fov);
        }

        // Subtle Dash bank roll (<= 2 deg), disabled in reduceMotion
        const targetRoll =
          !reduceMotion && p.dashActiveTimer > 0 ? Math.max(-0.036, Math.min(0.036, -p.dashDirX * 0.036)) : 0;
        camRoll += (targetRoll - camRoll) * (1 - Math.exp(-14 * dt));

        // Directional trauma shake strictly capped for mobile readability
        const maxShake = reduceMotion ? 0 : isMobile ? 0.34 : 0.52;
        const shake = Math.min(maxShake, world.shakeTrauma * world.shakeTrauma * maxShake);
        const dirKickX = reduceMotion ? 0 : world.shakeDirX * shake * 0.7;
        const dirKickZ = reduceMotion ? 0 : world.shakeDirZ * shake * 0.7;
        camera.position.set(
          camPos.x + dirKickX + (Math.random() - 0.5) * shake,
          camPos.y + (Math.random() - 0.5) * shake * 0.45,
          camPos.z + dirKickZ + (Math.random() - 0.5) * shake
        );
        camera.lookAt(camLook);
        if (Math.abs(camRoll) > 0.0004) {
          camera.rotation.z += camRoll;
        }

        stage.update(
          dt,
          elapsed,
          p.x,
          p.z,
          world.arenaCenterX,
          world.arenaCenterZ,
          world.arenaRadius,
          world.bossSpawned && world.activeBossId !== null,
          false
        );

        // Throttled HUD snapshot (~9.5Hz mobile / ~12Hz desktop) + adaptive combat music intensity
        if (now - lastHudEmit >= hudIntervalMs) {
          lastHudEmit = now;
          soundEngine.setCombatIntensity(world.enemies.length, world.activeBossId !== null);
          let bossName: string | null = null;
          let bossHpPct = 0;
          if (world.activeBossId !== null) {
            const boss = world.enemies.find((e) => e.id === world.activeBossId);
            if (boss) {
              bossName =
                boss.typeId === 'sultan_of_cinders' ? 'Sultan of Cinders' : 'Dune Colossus';
              bossHpPct = Math.max(0, Math.round((boss.hp / boss.maxHp) * 100));
            }
          }

          onHudUpdate({
            hp: Math.round(p.hp),
            maxHp: Math.round(p.maxHp),
            shield: Math.round(p.shield),
            xp: Math.round(p.xp),
            xpToNext: Math.round(p.xpToNext),
            level: p.level,
            kills: p.kills,
            goldEarned: p.goldEarned,
            elapsedSec: world.elapsedSec,
            wave: world.wave,
            dashCharges: p.dashCharges,
            maxDashCharges: p.maxDashCharges,
            dashRechargePct: p.dashRechargeTimer / p.dashRechargeDuration,
            signatureCooldown: p.signatureCooldown,
            signatureMaxCooldown: p.signatureMaxCooldown,
            skills: p.skills.map((s) => ({
              abilityId: s.abilityId,
              level: s.level,
              isFusion: s.isFusion,
              fusionId: s.fusionId,
            })),
            playerX: p.x,
            playerZ: p.z,
            bossName,
            bossHpPct,
            bossBanner: world.bossBanner
              ? { name: world.bossBanner.name, subtitle: world.bossBanner.subtitle }
              : null,
            minimapEnemies: world.enemies
              .filter((e) => e.state !== 'dying')
              .slice(0, 50)
              .map((e) => ({
                x: e.x,
                z: e.z,
                isBoss: e.id === world.activeBossId,
                isElite: e.typeId === 'gilded_sentinel' || e.typeId === 'ash_weaver',
              })),
            minimapPickups: world.pickups
              .filter((pk) => pk.kind === 'catalyst' || pk.kind === 'heal')
              .slice(0, 10)
              .map((pk) => ({ x: pk.x, z: pk.z, kind: pk.kind })),
            minimapShrines: world.shrines.map((sh) => ({
              x: sh.x,
              z: sh.z,
              activated: sh.activated,
              colorHex: sh.colorHex,
            })),
            chargingShrine: (() => {
              const active = world.shrines.find((sh) => !sh.activated && sh.charge > 0.02);
              return active ? { name: active.name, charge: active.charge } : null;
            })(),
            stageName: STAGE_MAP[world.stageId].name,
          });
        }
      }

      // Direct render on mobile, Software GL, 'auto', and 'low' (zero offscreen bloom passes).
      // Only desktop 'high' uses EffectComposer + UnrealBloomPass.
      const usingComposer = Boolean(!isSoftwareGl && !isMobile && composer && quality === 'high');
      if (usingComposer && composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (now - lastPerfPublish >= 450) {
        lastPerfPublish = now;
        (window as unknown as { __EMBER_PERF__?: Record<string, unknown> }).__EMBER_PERF__ = {
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          dpr: currentDpr,
          isMobile,
          usingComposer,
          frameMs: Math.round(frameMsEma * 10) / 10,
        };
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      resizeObs.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      delete (window as unknown as { __sim?: unknown }).__sim;
      if (renderTarget) renderTarget.dispose();
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />;
}
