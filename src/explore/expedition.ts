import { soundEngine } from '../audio/sound';
import { loadSaveData } from '../sim/save';
import * as T from 'three';
import { FxSystem } from '../render/fx';
import { buildHeroRig, type HeroRig } from '../render/heroes';
import { elevation, makeValley, sites, type Site } from './valley';
import { type ValleyHero, kits, type AttackSlot } from './attackKits';
import { createCombat } from './combat';

export function startExpedition(
  host: HTMLElement,
  onRegion: (site: Site) => void,
  onFeedback: (message: string) => void,
) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  const canvas = renderer.domElement;
  host.appendChild(canvas);
  canvas.setAttribute(
    'aria-label',
    'Explorable three-dimensional desert valley',
  );
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color('#edb39e');
  scene.fog = new T.FogExp2('#e7aca1', 0.0063);
  const hemi = new T.HemisphereLight(0xffecd4, 0xe5aaa2, 1.67);
  scene.add(hemi);
  const sun = new T.DirectionalLight(0xffe5b0, 2.0);
  sun.position.set(-60, 83, 23);
  scene.add(sun, sun.target);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -67,
    right: 67,
    top: 67,
    bottom: -67,
    near: 0.5,
    far: 230,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.07;
  const world = makeValley(scene);
  scene.traverse((obj) => {
    if (obj instanceof T.InstancedMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    } else if (obj instanceof T.Mesh && obj.geometry instanceof T.PlaneGeometry)
      obj.receiveShadow = true;
  });
  const sky = new T.Mesh(
    new T.SphereGeometry(330, 32, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {},
      vertexShader:
        'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: `varying vec3 vDir;
      void main(){vec3 v=normalize(vDir);
        vec3 c=mix(vec3(.99,.74,.62),vec3(.37,.64,.80),smoothstep(-.035,.59,v.y));
        float d=distance(v,normalize(vec3(-.5,.19,-1.)));
        c+=vec3(.24,.105,.02)*exp(-d*6.);
        c=mix(c,vec3(1.,.94,.72),1.-smoothstep(.050,.054,d));
        gl_FragColor=vec4(c,1.);}`,
    }),
  );
  scene.add(sky);
  const fx = new FxSystem();
  fx.setMobileMode(true);
  scene.add(fx.group);
  const settings = loadSaveData().settings;
  const reduced =
    settings.reduceMotion ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  soundEngine.setSettings(
    settings.muted,
    settings.sfxVolume,
    settings.musicVolume,
    reduced,
  );
  const combat = createCombat(scene, fx, world.canWalk, onFeedback, reduced);
  type Hero = ValleyHero;
  const heroes = new Map<Hero, HeroRig>();
  const anchor = new T.Group();
  scene.add(anchor);
  let active: Hero = 'ember_mage';
  let activeRig = rigFor(active);
  anchor.scale.setScalar(1.09);
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({
      color: '#574751',
      opacity: 0.27,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.08, 0.7, 1);
  scene.add(shadow);

  const camera = new T.PerspectiveCamera(49, 1, 0.12, 500);
  const atlasCamera = new T.OrthographicCamera(-130, 130, 100, -100, 0.1, 550);
  atlasCamera.position.set(0, 235, 108);
  atlasCamera.lookAt(0, 0, 0);
  const dot = new T.Mesh(
    new T.ConeGeometry(2.3, 5.5, 3),
    new T.MeshBasicMaterial({ color: 0xfff2a5, depthTest: false }),
  );
  dot.rotation.x = -Math.PI / 2;
  dot.renderOrder = 10;
  dot.visible = false;
  scene.add(dot);
  const pressed = new Set<string>();
  const thumb = new T.Vector2();
  const pos = new T.Vector3(sites[0].x, 0, sites[0].z);
  pos.y = elevation(pos.x, pos.z);
  const follow = pos.clone();
  const look = new T.Vector3(),
    desired = new T.Vector3();
  let yaw = 0.04,
    pitch = 0.29,
    heading = 0.1,
    dx = 0,
    dz = 0,
    travel = 0,
    elapsed = 0,
    dashLeft = 0,
    recovery = 0,
    castLeft = 0,
    atlas = false;
  let region: Site = sites[0],
    width = 1,
    height = 1;
  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const halfHeight = Math.max(90, 118 / camera.aspect);
    atlasCamera.top = halfHeight;
    atlasCamera.bottom = -halfHeight;
    atlasCamera.left = -halfHeight * camera.aspect;
    atlasCamera.right = halfHeight * camera.aspect;
    atlasCamera.updateProjectionMatrix();
    atlasCamera.updateMatrixWorld(true);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  let zoom = 1;
  function setCamera(immediate = false) {
    const dist = (width < height ? 10 : 13) * zoom;
    // Shorten the camera arm near walls, keeping the full-size hero visible in narrow alleys.
    let reach = dist;
    for (let s = 1.8; s < dist; s += 0.45) {
      if (
        !world.canWalk(
          follow.x + Math.sin(yaw) * s,
          follow.z + Math.cos(yaw) * s,
        )
      ) {
        reach = Math.max(2.8, s - 0.5);
        break;
      }
    }
    const cy = follow.y + 2.0 + Math.sin(pitch) * dist;
    desired.set(
      follow.x + Math.sin(yaw) * reach,
      cy,
      follow.z + Math.cos(yaw) * reach,
    );
    if (immediate) camera.position.copy(desired);
    else camera.position.lerp(desired, 0.32);
    look.set(
      follow.x - Math.sin(yaw) * 1.3 * zoom,
      follow.y + 1.8,
      follow.z - Math.cos(yaw) * 1.3 * zoom,
    );
    camera.lookAt(look);
  }
  function stop() {
    pressed.clear();
    thumb.set(0, 0);
    dx = 0;
    dz = 0;
  }
  function dash() {
    if (atlas || recovery > 0 || castLeft > 0) return;
    dashLeft = 0.25;
    recovery = 0.72;
    if (Math.hypot(dx, dz) > 0.1) heading = Math.atan2(dx, dz);
  }
  let slot: AttackSlot = 0;
  let turnDuration = 0.15;
  let turnTime = 0,
    turnFrom = 0,
    turnArc = 0;
  const aimPoint = new T.Vector3();
  let queue: { slot: AttackSlot; point?: T.Vector3 } | undefined;
  function attack(next: AttackSlot, point?: T.Vector3) {
    if (atlas || dashLeft > 0) return;
    if (castLeft > 0) {
      if (castLeft < 0.2) queue = { slot: next, point };
      return;
    }
    soundEngine.unlock();
    slot = next;
    const hero = activeRig,
      move = kits[active][slot];
    aimPoint.copy(point ?? combat.aim(pos, yaw, move.range));
    hero.aimPoint = next < 2 ? aimPoint : undefined;
    turnFrom = heading;
    const angle = Math.atan2(aimPoint.x - pos.x, aimPoint.z - pos.z) - heading;
    turnArc = Math.atan2(Math.sin(angle), Math.cos(angle));
    turnDuration = Math.min(
      0.15,
      move.clip.duration * (move.clip.events?.[0]?.t ?? 0.5),
    );
    turnTime = turnDuration;
    hero.triggerAttack(move.clip);
    castLeft = move.clip.duration;
    onFeedback(move.name);
  }
  function rigFor(id: Hero): HeroRig {
    const cached = heroes.get(id);
    if (cached) return cached;
    const hero = buildHeroRig(id, fx);
    anchor.add(hero.root);
    hero.onActionEvent = (event) =>
      combat.release(
        active,
        slot,
        event,
        hero,
        pos,
        heading,
        aimPoint,
        (seconds) => {
          dashLeft = seconds;
        },
      );
    heroes.set(id, hero);
    return hero;
  }
  function clearAttack() {
    turnTime = 0;
    activeRig.cancelAction();
    activeRig.aimPoint = undefined;
    queue = undefined;
    castLeft = 0;
    dashLeft = 0;
  }
  const valleyFog = scene.fog;
  function setAtlas(open: boolean) {
    atlas = open;
    clearAttack();
    dot.visible = open;
    stop();
    scene.fog = open ? null : valleyFog;
    sky.visible = !open;
    host.dataset.view = open ? 'atlas' : 'walk';
  }
  function arrive(site: Site) {
    pos.set(site.x, elevation(site.x, site.z), site.z);
    follow.copy(pos);
    dx = 0;
    dz = 0;
    dashLeft = 0;
    castLeft = 0;
    heading = 0.1;
    yaw = 0.04;
    pitch = 0.29;
    region = site;
    onRegion(site);
    setAtlas(false);
    setCamera(true);
  }
  function setHero(id: Hero) {
    clearAttack();
    activeRig.root.visible = false;
    active = id;
    activeRig = rigFor(id);
    activeRig.root.visible = true;
    castLeft = 0;
  }
  function moveKeys(event: KeyboardEvent, down: boolean) {
    if (event.target instanceof HTMLSelectElement) return;
    if (
      ![
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'ShiftLeft',
        'ShiftRight',
        'Space',
        'KeyJ',
        'KeyK',
      ].includes(event.code)
    )
      return;
    if (atlas) return;
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement)
      return;
    event.preventDefault();
    if (down) {
      pressed.add(event.code);
      if (!event.repeat && event.code.startsWith('Shift')) dash();
      if (!event.repeat && event.code === 'Space') attack(2);
      if (!event.repeat && event.code === 'KeyJ') attack(0);
      if (!event.repeat && event.code === 'KeyK') attack(1);
    } else pressed.delete(event.code);
  }
  window.addEventListener('keydown', (e) => moveKeys(e, true));
  window.addEventListener('keyup', (e) => moveKeys(e, false));
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', stop);
  let drag: {
    id: number;
    x: number;
    y: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null = null;
  const touchPoints = new Map<number, T.Vector2>();
  let pinchGap = 0;
  const changeZoom = (factor: number) => {
    zoom = T.MathUtils.clamp(zoom * factor, 0.42, 1.28);
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (atlas) return;
      e.preventDefault();
      changeZoom(
        Math.exp(
          T.MathUtils.clamp(
            e.deltaY * (e.deltaMode === 1 ? 16 : 1) * 0.0015,
            -1,
            1,
          ),
        ),
      );
    },
    { passive: false },
  );
  canvas.addEventListener('pointerdown', (e) => {
    if (atlas) return;
    if (e.button !== 0) return;
    if (e.pointerType === 'touch') {
      touchPoints.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
      canvas.setPointerCapture(e.pointerId);
      if (touchPoints.size === 2) {
        const [a, b] = touchPoints.values();
        pinchGap = a.distanceTo(b);
        if (drag) drag.moved = true;
      }
    }
    if (drag || touchPoints.size > 1) return;
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    touchPoints.get(e.pointerId)?.set(e.clientX, e.clientY);
    if (touchPoints.size >= 2) {
      const [a, b] = touchPoints.values();
      const gap = a.distanceTo(b);
      if (pinchGap > 2 && gap > 2) changeZoom(pinchGap / gap);
      pinchGap = gap;
      if (drag?.id === e.pointerId) {
        drag.x = e.clientX;
        drag.y = e.clientY;
      }
      return;
    }
    if (drag?.id !== e.pointerId || !drag) return;
    if (
      !drag.moved &&
      Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 6
    )
      return;
    drag.moved = true;
    yaw -= (e.clientX - drag.x) * 0.006;
    pitch = T.MathUtils.clamp(pitch + (e.clientY - drag.y) * 0.003, 0.12, 0.82);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!drag || drag.id !== e.pointerId || drag.moved || atlas) return;
    const rect = canvas.getBoundingClientRect();
    const ndc = new T.Vector2(
      (2 * (e.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (e.clientY - rect.top)) / rect.height,
    );
    const point = combat.tapAim(camera, ndc, kits[active][0].range);
    attack(0, point);
  });
  canvas.addEventListener('lostpointercapture', (e) => {
    touchPoints.delete(e.pointerId);
    if (touchPoints.size < 2) pinchGap = 0;
    if (drag?.id === e.pointerId) drag = null;
  });
  setCamera(true);
  let last = performance.now();
  let redrawShadows = true;
  let lastShadowX = Infinity,
    lastShadowZ = Infinity;
  renderer.shadowMap.autoUpdate = false;
  function tick(now: number) {
    requestAnimationFrame(tick);
    if (document.hidden) {
      last = now;
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += dt;
    if (!atlas) {
      let sx =
        thumb.x +
        Number(pressed.has('KeyD') || pressed.has('ArrowRight')) -
        Number(pressed.has('KeyA') || pressed.has('ArrowLeft'));
      let sz =
        thumb.y +
        Number(pressed.has('KeyS') || pressed.has('ArrowDown')) -
        Number(pressed.has('KeyW') || pressed.has('ArrowUp'));
      const length = Math.max(1, Math.hypot(sx, sz));
      sx /= length;
      sz /= length;
      const vx = sx * Math.cos(yaw) + sz * Math.sin(yaw),
        vz = -sx * Math.sin(yaw) + sz * Math.cos(yaw);
      dx = T.MathUtils.damp(dx, vx, 16, dt);
      dz = T.MathUtils.damp(dz, vz, 16, dt);
      const dashTime = Math.min(dt, Math.max(0, dashLeft));
      if (turnTime > 0) {
        turnTime = Math.max(0, turnTime - dt);
        heading =
          turnFrom +
          turnArc * T.MathUtils.smoothstep(1 - turnTime / turnDuration, 0, 1);
      }
      dashLeft -= dashTime;
      const stride = 9 * (dt - dashTime);
      const oldX = pos.x,
        oldZ = pos.z;
      const nx = pos.x + dx * stride + Math.sin(heading) * 24 * dashTime,
        nz = pos.z + dz * stride + Math.cos(heading) * 24 * dashTime;
      if (world.canWalk(nx, pos.z)) pos.x = nx;
      if (world.canWalk(pos.x, nz)) pos.z = nz;
      const moved = Math.hypot(pos.x - oldX, pos.z - oldZ);
      travel += moved;
      if (moved > 0.001 && castLeft <= 0 && dashTime === 0)
        heading +=
          Math.atan2(
            Math.sin(Math.atan2(dx, dz) - heading),
            Math.cos(Math.atan2(dx, dz) - heading),
          ) *
          (1 - Math.exp(-17 * dt));
      pos.y = elevation(pos.x, pos.z);
      follow.lerp(pos, 1 - Math.exp(-9 * dt));
      anchor.position.copy(pos);
      anchor.rotation.y = heading;
      shadow.position.set(pos.x, pos.y + 0.055, pos.z);
      castLeft = Math.max(0, castLeft - dt);
      recovery = Math.max(0, recovery - dt);
      const state = dashLeft > 0 ? 'dash' : moved > 0.004 ? 'run' : 'idle';
      activeRig.update(elapsed, dt, state, travel, false);
      if (queue && castLeft <= 0) {
        const next = queue;
        queue = undefined;
        attack(next.slot, next.point);
      }
      combat.update(dt, elapsed);
      fx.syncHeroPos(pos.x, pos.z);
      fx.update(dt);
      setCamera();
      const nearest = sites.reduce<Site>(
        (a, s) =>
          Math.hypot(pos.x - s.x, pos.z - s.z) <
          Math.hypot(pos.x - a.x, pos.z - a.z)
            ? s
            : a,
        sites[0],
      );
      if (nearest !== region) {
        region = nearest;
        onRegion(region);
      }
      host.dataset.motion = activeRig.getActiveClipName();
      host.dataset.position = pos.x.toFixed(1) + ',' + pos.z.toFixed(1);
    } else {
      dot.position.set(pos.x, 28, pos.z);
    }
    if (Math.hypot(pos.x - lastShadowX, pos.z - lastShadowZ) > 5) {
      lastShadowX = pos.x;
      lastShadowZ = pos.z;
      redrawShadows = true;
    }
    if (redrawShadows) {
      sun.position.set(pos.x - 60, pos.y + 83, pos.z + 23);
      sun.target.position.copy(pos);
      renderer.shadowMap.needsUpdate = true;
      redrawShadows = false;
    }
    if (!reduced) world.update(elapsed);
    sky.position.copy(atlas ? atlasCamera.position : camera.position);
    renderer.render(scene, atlas ? atlasCamera : camera);
  }
  arrive(sites[0]);
  requestAnimationFrame(tick);
  return {
    setHero,
    setAtlas,
    arrive,
    dash,
    attack,
    thumb,
    stop,
    projectSite(site: Site) {
      const p = new T.Vector3(
        site.x,
        elevation(site.x, site.z),
        site.z,
      ).project(atlasCamera);
      return { left: (p.x + 1) * 50, top: (1 - p.y) * 50 };
    },
  };
}
