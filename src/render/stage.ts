import duskSandUrl from '../assets/terrain/dusk-erg-sand.webp';
import * as THREE from 'three';
import { STAGE_MAP } from '../data/stages';
import type { StageId } from '../data/types';
import { WORLD_RADIUS, type WorldObstacle, type WorldShrine } from '../sim/world';
import {
  contactShadow,
  createZelligeStarGeometry,
  geo,
  getHaloTexture,
  getSharedToonMaterial,
  glow,
  halo,
  horseshoeArchGeo,
  latheProfile,
  mergeStaticMeshes,
  palmFrondGeo,
  part,
} from './kit';

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** 3-layer painted Saharan dusk dune skyline wrapped onto a horizon cylinder */
function buildPaintedDuneRing(): THREE.Mesh {
  const tex = makeCanvasTexture(2048, 256, (ctx, w, h) => {
    const layers = [
      { col: '#4a294d', base: 148, amp: 36, k: [3, 7, 13], ph: 0.4 },
      { col: '#311a3d', base: 188, amp: 30, k: [2, 5, 11], ph: 2.1 },
      { col: '#1f102e', base: 224, amp: 22, k: [4, 9, 17], ph: 4.0 },
    ];
    for (const layer of layers) {
      ctx.fillStyle = layer.col;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) {
        const a = (x / w) * Math.PI * 2;
        const y =
          layer.base -
          layer.amp *
            (0.55 * Math.sin(a * layer.k[0] + layer.ph) +
              0.3 * Math.sin(a * layer.k[1] + layer.ph * 2) +
              0.15 * Math.sin(a * layer.k[2]));
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }
  });

  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(62, 62, 22, 64, 1, true),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    })
  );
  mesh.position.y = 8.0;
  return mesh;
}

/** Seamless tileable warm sunlit wind-rippled Saharan sand texture (512x512) */
function buildSeamlessSandTexture(): THREE.CanvasTexture {
  const tex = makeCanvasTexture(512, 512, (ctx, w, h) => {
    // Warm sunlit apricot-terracotta base (tinted per stage in shader)
    ctx.fillStyle = '#9c6c60';
    ctx.fillRect(0, 0, w, h);

    // Broad warm sunlit / cool twilight dune wave undulations
    for (let i = 0; i < 6; i++) {
      const y = (i / 6) * h;
      const g = ctx.createLinearGradient(0, y, 0, y + h / 6);
      g.addColorStop(0, 'rgba(232, 168, 122, 0.24)');
      g.addColorStop(0.5, 'rgba(84, 48, 72, 0.18)');
      g.addColorStop(1, 'rgba(232, 168, 122, 0.24)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, w, h / 6);
    }

    // Crisp wind-swept Saharan sand ripples
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 58; i++) {
      const baseY = (i / 58) * h + Math.sin(i * 3.1) * 3;
      const alpha = 0.045 + ((i * 19) % 10) * 0.0055;
      ctx.strokeStyle = `rgba(255, 228, 194, ${alpha})`;
      ctx.beginPath();
      const phase = (i * 1.7) % (Math.PI * 2);
      for (let x = 0; x <= w; x += 16) {
        const t = (x / w) * Math.PI * 2;
        const y = baseY + Math.sin(t * 2 + phase) * 5.5 + Math.sin(t * 5 + phase * 2) * 2.2;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Fine warm quartz sand sparkle speckles
    for (let i = 0; i < 1400; i++) {
      const rx = (i * 733) % 512;
      const ry = (i * 419 + Math.floor(i / 3) * 17) % 512;
      const a = 0.03 + ((i * 13) % 7) * 0.011;
      ctx.fillStyle = i % 5 === 0 ? `rgba(255, 244, 215, ${a * 1.4})` : `rgba(68, 38, 56, ${a * 0.7})`;
      ctx.fillRect(rx, ry, 2, 2);
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Crisp 512x512 Maghrebi astrolabe & Rub-el-Hizb rune mandala */
function buildRuneMandalaTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, (ctx) => {
    ctx.scale(0.5, 0.5);
    const mid = 512;
    ctx.translate(mid, mid);
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const ring = (r: number, lw: number) => {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    };

    ring(490, 10);
    ring(462, 3);
    ring(380, 6);

    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const r0 = 400;
      const r1 = i % 8 === 0 ? 452 : 424;
      ctx.lineWidth = i % 8 === 0 ? 7 : 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }

    const square = (r: number, rot: number, lw: number) => {
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = rot + (i / 4) * Math.PI * 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    };
    square(340, Math.PI / 4, 8);
    square(340, 0, 8);
    square(230, Math.PI / 4, 5);
    square(230, 0, 5);
    ring(150, 6);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(
        Math.cos(a) * 255,
        Math.sin(a) * 255,
        40,
        a + Math.PI * 0.55,
        a + Math.PI * 1.45
      );
      ctx.stroke();
    }

    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 150, Math.sin(a) * 150);
      ctx.lineTo(Math.cos(a) * 232, Math.sin(a) * 232);
      ctx.stroke();
    }
  });
}

interface ShrineVisual {
  root: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  chargeFill: THREE.Mesh;
  glowHalo: THREE.Sprite;
  baseColor: number;
}

export class DesertStage {
  readonly group = new THREE.Group();
  readonly skyMesh: THREE.Mesh;
  readonly skyMat: THREE.ShaderMaterial;
  readonly duneRing: THREE.Mesh;
  readonly horizonSun: THREE.Sprite;
  readonly groundMat: THREE.ShaderMaterial;
  readonly daisGroup = new THREE.Group();
  readonly daisRunes: THREE.Mesh;
  readonly daisFloorGlow: THREE.Mesh;
  readonly daisShadow: THREE.Mesh;
  readonly propGroup = new THREE.Group();
  readonly shrineGroup = new THREE.Group();
  readonly mesaInstanced: THREE.InstancedMesh;
  readonly bossRing: THREE.Mesh;

  // 4-light Golden-Dusk Studio Rig
  readonly hemiLight: THREE.HemisphereLight;
  readonly keyLight: THREE.DirectionalLight;
  readonly rimLight: THREE.DirectionalLight;
  readonly accentPointLight: THREE.PointLight;

  private readonly currentAccent = new THREE.Color(0xffc247);
  private readonly targetAccent = new THREE.Color(0xffc247);
  private shrineVisuals: ShrineVisual[] = [];
  private oasisPools: THREE.Mesh[] = [];

  constructor(scene: THREE.Scene) {
    // 1. Starlit Dusk Sky Dome Shader
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x0f0924) },
        uMid: { value: new THREE.Color(0x522552) },
        uGlow: { value: new THREE.Color(0xffc247) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop, uMid, uGlow;
        varying vec3 vDir;
        float hash31(vec3 p) {
          p = fract(p * vec3(443.897, 441.423, 437.195));
          p += dot(p, p.yzx + 19.19);
          return fract((p.x + p.y) * p.z);
        }
        void main() {
          float h = vDir.y;
          vec3 c = mix(uMid, uTop, smoothstep(0.0, 0.58, h));
          c += uGlow * exp(-abs(h) * 5.8) * 0.48;
          // Crisp twilight zenith stars
          if (h > 0.12) {
            vec3 cell = floor(vDir * 145.0);
            float star = step(0.9962, hash31(cell)) * smoothstep(0.12, 0.42, h);
            c += vec3(1.0, 0.94, 0.85) * star * 0.75;
          }
          if (h < 0.0) c = mix(uMid * 0.8, uTop * 0.5, smoothstep(0.0, -0.4, h));
          gl_FragColor = vec4(c, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(102, 28, 16), this.skyMat);
    this.group.add(this.skyMesh);

    // 2. Painted 3-layer Saharan dusk dune skyline
    this.duneRing = buildPaintedDuneRing();
    this.group.add(this.duneRing);

    // 3. Warm golden dusk horizon sun halo
    this.horizonSun = halo(0xffc247, 50, 0.36);
    this.horizonSun.material.fog = false;
    this.horizonSun.position.set(0, 5.5, -36);
    this.group.add(this.horizonSun);

    // 4. Sun-Baked Maghrebi Multi-Zone Terrain Shader:
    //    - Warm wind-rippled desert sand with organic rolling dunes & quartz glint
    //    - Weathered carved sandstone courtyard & caravan roads with per-stone tonal variation
    //    - Procedural sand-drift masking so wind-blown sand creeps naturally over stone edges
    //    - Crisp carved stone curbing & subtle inlaid brass geometry (NO blurry orange rings or dark bathroom tile!)
    const sandTex = buildSeamlessSandTexture();
    const duskSandReady = { value: 0 };
    const duskSand = new THREE.TextureLoader().load(duskSandUrl, () => { duskSandReady.value = 1; });
    duskSand.wrapS = duskSand.wrapT = THREE.MirroredRepeatWrapping;
    duskSand.anisotropy = 2;

    this.groundMat = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: sandTex },
        uDuskSand: { value: duskSand },
        uDuskSandReady: duskSandReady,
        uTint: { value: new THREE.Color(0xe0a27e) },
        uStoneColor: { value: new THREE.Color(0x9b6d62) },
        uStoneLight: { value: new THREE.Color(0xc2917b) },
        uAccentColor: { value: new THREE.Color(0xffc247) },
        uEdgeColor: { value: new THREE.Color(0x221330) },
        uCenter: { value: new THREE.Vector2(0, 0) },
        uShowcase: { value: 1.0 },
        uDuskErg: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform sampler2D uDuskSand;
        uniform float uDuskSandReady;
        uniform vec3 uTint;
        uniform vec3 uStoneColor;
        uniform vec3 uStoneLight;
        uniform vec3 uAccentColor;
        uniform vec3 uEdgeColor;
        uniform vec2 uCenter;
        uniform float uShowcase;
        uniform float uDuskErg;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec2 p = vWorldPos.xz;
          vec3 texA = texture2D(uTex, p * 0.042).rgb;
          vec3 texB = texture2D(uTex, p * 0.017 + vec2(0.37, 0.61)).rgb;
          vec3 sand = mix(texA, texB, 0.35) * uTint;

          // Broad sculptural desert dune ridge lighting (sunlit crests + rich rose-plum troughs)
          float duneSlope = sin(p.x * 0.08 + p.y * 0.055 + vnoise(p * 0.06) * 2.2);
          vec3 warmCrest = sand * 1.18 + vec3(0.06, 0.03, 0.0);
          vec3 coolTrough = sand * vec3(0.76, 0.66, 0.82);
          sand = mix(coolTrough, warmCrest, smoothstep(-0.85, 0.85, duneSlope));

          // Fine wind-drift noise for organic sand encroaching over ancient stonework
          float driftNoise = vnoise(p * 0.18) * 0.65 + vnoise(p * 0.45) * 0.35;

          if (uShowcase < 0.5 && uDuskErg > 0.5) {
            // Sand owns the center. Buried sandstone and wind marks lead toward the landmarks.
            float drift = vnoise(p * 0.34);
            vec3 materialA = texture2D(uDuskSand, p * 0.063 + vec2(0.41, 0.28)).rgb;
            vec3 materialB = texture2D(uDuskSand, p.yx * 0.031 + vec2(0.65, 0.62)).rgb;
            vec3 paintedSand = mix(materialA, materialB, 0.28);
            vec3 duskTint = paintedSand * vec3(0.55, 0.58, 0.68) + vec3(0.020, 0.022, 0.046);
            vec3 quietSand = mix(vec3(0.40, 0.28, 0.20), duskTint, uDuskSandReady);
            quietSand *= 0.86 + 0.17 * driftNoise + 0.06 * drift;
            vec2 roadDist = abs(p + vec2((driftNoise - 0.5) * 2.0));
            float roads = 1.0 - smoothstep(1.4, 3.2, min(roadDist.x, roadDist.y));
            roads *= smoothstep(4.5, 9.8, length(p)) * (1.0 - smoothstep(28.0, 39.0, length(p)));
            float exposedRock = smoothstep(0.49, 0.81, driftNoise) * roads;
            sand = mix(quietSand, mix(uStoneColor, uStoneLight, drift), exposedRock * 0.42);
          } else if (uShowcase < 0.5) {
            float rOrigin = length(p);

            // Central Maghrebi Courtyard (r < 13.8m)
            float courtyard = 1.0 - smoothstep(12.6, 14.2, rOrigin + (driftNoise - 0.5) * 1.6);
            // 4 Cardinal Caravan Flagstone Roads connecting Courtyard to Landmark Shrines
            float roadN = (1.0 - smoothstep(2.2, 3.3, abs(p.x) + (driftNoise - 0.5) * 0.9)) * (1.0 - smoothstep(33.5, 37.5, abs(p.y)));
            float roadE = (1.0 - smoothstep(2.2, 3.3, abs(p.y) + (driftNoise - 0.5) * 0.9)) * (1.0 - smoothstep(33.5, 37.5, abs(p.x)));
            float roads = clamp(roadN + roadE, 0.0, 1.0);

            // 4 Circular Landmark Shrine Plazas
            float s1 = 1.0 - smoothstep(5.0, 6.4, length(p - vec2(0.0, -32.0)) + (driftNoise - 0.5) * 1.1);
            float s2 = 1.0 - smoothstep(5.0, 6.4, length(p - vec2(32.0, 0.0)) + (driftNoise - 0.5) * 1.1);
            float s3 = 1.0 - smoothstep(5.0, 6.4, length(p - vec2(0.0, 32.0)) + (driftNoise - 0.5) * 1.1);
            float s4 = 1.0 - smoothstep(5.0, 6.4, length(p - vec2(-32.0, 0.0)) + (driftNoise - 0.5) * 1.1);
            float shrines = clamp(s1 + s2 + s3 + s4, 0.0, 1.0);

            float paved = clamp(max(courtyard, max(roads * 0.88, shrines)), 0.0, 1.0);
            // Natural drifting sand patches partially covering worn courtyard tiles
            float sandDriftMask = smoothstep(0.58, 0.86, driftNoise) * 0.52;
            float stoneVis = clamp(paved * (1.0 - sandDriftMask), 0.0, 1.0);

            if (stoneVis > 0.01) {
              // Ashlar staggered sandstone flagstones with per-stone warm/cool tonal variation
              vec2 brickP = p * 0.34;
              float row = floor(brickP.y);
              brickP.x += mod(row, 2.0) * 0.5;
              vec2 tileId = floor(brickP);
              vec2 tileUV = fract(brickP);

              float tileTone = hash21(tileId);
              float grout = smoothstep(0.025, 0.065, tileUV.x) * smoothstep(0.025, 0.065, tileUV.y)
                          * smoothstep(0.025, 0.065, 1.0 - tileUV.x) * smoothstep(0.025, 0.065, 1.0 - tileUV.y);

              vec3 baseStone = mix(uStoneColor, uStoneLight, tileTone * 0.72 + 0.12);
              // Subtle sunlit top-left bevel on each flagstone
              float bevel = smoothstep(0.85, 0.15, tileUV.x + tileUV.y * 0.8);
              baseStone *= mix(0.92, 1.08, bevel);
              // Fill stone joints with warm wind-blown sand
              vec3 stone = mix(sand * 0.85, baseStone, grout);

              // Crisp architectural carved sandstone border curbing + subtle inlaid brass hairline
              float curbOuter = smoothstep(0.55, 0.2, abs(rOrigin - 13.4));
              float brassLine = smoothstep(0.09, 0.02, abs(rOrigin - 13.15)) * 0.42;
              float innerCurb = smoothstep(0.32, 0.1, abs(rOrigin - 7.4)) * 0.25;
              stone = mix(stone, uStoneLight * 1.1, curbOuter * 0.55 + innerCurb);
              stone += uAccentColor * brassLine * (1.0 - sandDriftMask);

              sand = mix(sand, stone, stoneVis);
            }
          }

          float dist = length(p - uCenter);
          float warmR = mix(38.0, 22.0, uShowcase);
          float warmPool = 1.0 - smoothstep(0.0, warmR, dist);
          vec3 col = mix(sand * mix(0.88, 0.8, uShowcase), sand * mix(1.1, 1.16, uShowcase), warmPool);

          float fadeStart = mix(38.0, 15.0, uShowcase);
          float fadeEnd = mix(82.0, 50.0, uShowcase);
          float edgeFade = smoothstep(fadeStart, fadeEnd, dist);
          col = mix(col, uEdgeColor, edgeFade);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    this.group.add(ground);

    // 5. Soft additive floor glow puddle beneath dais
    const glowMat = new THREE.MeshBasicMaterial({
      map: getHaloTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: new THREE.Color(0xffc247).multiplyScalar(0.5),
      toneMapped: false,
      fog: false,
    });
    this.daisFloorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat);
    this.daisFloorGlow.scale.setScalar(14);
    this.daisFloorGlow.rotation.x = -Math.PI / 2;
    this.daisFloorGlow.position.y = 0.03;
    this.daisFloorGlow.renderOrder = -1;
    this.daisGroup.add(this.daisFloorGlow);

    // 6. Carved Stepped Stone Rune Dais + Gleaming Gold Rim + Rotating Astrolabe Mandala
    const plinth = part(geo.cyl(2.2, 2.42, 0.16, 48), 0x3b2a4a, { rimAmt: 0.4, specAmt: 0.35, ink: 0.03 });
    plinth.position.set(0, 0.08, 0);
    this.daisGroup.add(plinth);

    const goldRim = part(geo.tor(2.2, 0.038), 0xf6c15c, { ink: 0, specAmt: 0.96, rimAmt: 0.75 });
    goldRim.rotation.x = Math.PI / 2;
    goldRim.position.y = 0.165;
    this.daisGroup.add(goldRim);

    this.daisRunes = new THREE.Mesh(
      new THREE.CircleGeometry(2.12, 64),
      new THREE.MeshBasicMaterial({
        map: buildRuneMandalaTexture(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        color: new THREE.Color(0xffc247).multiplyScalar(1.45),
      })
    );
    this.daisRunes.rotation.x = -Math.PI / 2;
    this.daisRunes.position.y = 0.172;
    this.daisGroup.add(this.daisRunes);

    this.daisShadow = contactShadow(1.65, 0.85);
    this.daisShadow.position.y = 0.176;
    this.daisGroup.add(this.daisShadow);
    this.group.add(this.daisGroup);

    // 7. Instanced Stratified Desert Sandstone Mesas framing WORLD_RADIUS (1 draw call!)
    const mesaGeo = latheProfile(
      'desert_mesa',
      [
        [5.6, 0.0],
        [4.9, 2.4],
        [4.1, 3.1],
        [3.6, 5.8],
        [2.7, 7.2],
        [0.01, 7.4],
      ],
      7
    );
    const mesaMat = getSharedToonMaterial(0x6e4254, { rim: 0xffc247, rimAmt: 0.45, uniqueMat: true });
    const mesaCount = 52;
    this.mesaInstanced = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < mesaCount; i++) {
      const a = (i / mesaCount) * Math.PI * 2;
      const r = WORLD_RADIUS + 4.8 + ((i * 19) % 5) * 1.4;
      const sx = 1.05 + ((i * 7) % 5) * 0.28;
      const sy = 0.72 + ((i * 13) % 7) * 0.22;
      const sz = 1.0 + ((i * 11) % 4) * 0.3;
      dummy.position.set(Math.cos(a) * r, -0.2, Math.sin(a) * r);
      dummy.rotation.set(0, a + (i % 3) * 0.4, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      this.mesaInstanced.setMatrixAt(i, dummy.matrix);
    }
    this.mesaInstanced.instanceMatrix.needsUpdate = true;
    this.group.add(this.mesaInstanced);

    // 8. Boss Sandstorm Arena Ring
    this.bossRing = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 3.8, 44, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff6230,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.bossRing.visible = false;
    this.group.add(this.bossRing);

    this.group.add(this.propGroup, this.shrineGroup);

    // 9. Rich Golden-Dusk 4-Light Rig (warm sunset key + twilight lavender / warm desert bounce fill!)
    this.hemiLight = new THREE.HemisphereLight(0xd2c4ff, 0x8e5344, 1.15);
    this.keyLight = new THREE.DirectionalLight(0xfff3de, 2.45);
    this.keyLight.position.set(4.2, 7.5, 5.2);
    this.rimLight = new THREE.DirectionalLight(0xffc247, 1.85);
    this.rimLight.position.set(-4.5, 4.0, -5.2);
    this.accentPointLight = new THREE.PointLight(0xffc247, 1.65, 9, 1.5);
    this.accentPointLight.position.set(0, 1.5, 1.8);

    scene.add(this.hemiLight, this.keyLight, this.rimLight, this.accentPointLight, this.group);
    scene.fog = new THREE.Fog(0x221330, 42, 104);
  }

  applyStagePalette(stageId: StageId, accentHex?: number): void {
    const stage = STAGE_MAP[stageId];
    this.skyMat.uniforms.uTop.value.setHex(stage.skyTop);
    this.skyMat.uniforms.uMid.value.setHex(stage.skyMid);
    this.groundMat.uniforms.uEdgeColor.value.setHex(stage.fogColor);
    this.groundMat.uniforms.uAccentColor.value.setHex(stage.accentHex);
    this.groundMat.uniforms.uDuskErg.value = stageId === 'dusk_erg' ? 1.0 : 0.0;

    if (stageId === 'dusk_erg') {
      // Sun-baked apricot/terracotta Sahara dunes + warm sandstone courtyard
      this.groundMat.uniforms.uTint.value.setHex(0xc7a38b);
      this.groundMat.uniforms.uStoneColor.value.setHex(0x78685e);
      this.groundMat.uniforms.uStoneLight.value.setHex(0xa59481);
      (this.mesaInstanced.material as THREE.MeshToonMaterial).color.setHex(0x754454);
    } else if (stageId === 'sunken_oasis') {
      // Sunlit pale travertine sand + turquoise-veined oasis limestone
      this.groundMat.uniforms.uTint.value.setHex(0xd6c7a8);
      this.groundMat.uniforms.uStoneColor.value.setHex(0x527d7e);
      this.groundMat.uniforms.uStoneLight.value.setHex(0x89aba6);
      (this.mesaInstanced.material as THREE.MeshToonMaterial).color.setHex(0x42686c);
    } else if (stageId === 'shattered_kasbah') {
      // Rich burnt-sienna copper sand + crimson fortress masonry
      this.groundMat.uniforms.uTint.value.setHex(0xd98f76);
      this.groundMat.uniforms.uStoneColor.value.setHex(0x824448);
      this.groundMat.uniforms.uStoneLight.value.setHex(0xb06862);
      (this.mesaInstanced.material as THREE.MeshToonMaterial).color.setHex(0x6b323b);
    } else {
      // Starlit royal amethyst basalt + inlaid gold-veined temple marble
      this.groundMat.uniforms.uTint.value.setHex(0x9a82ba);
      this.groundMat.uniforms.uStoneColor.value.setHex(0x3e2c61);
      this.groundMat.uniforms.uStoneLight.value.setHex(0x60478a);
      (this.mesaInstanced.material as THREE.MeshToonMaterial).color.setHex(0x2d1e4a);
    }

    this.setAccent(accentHex ?? stage.accentHex, true);
  }

  setAccent(hex: number, immediate = false): void {
    this.targetAccent.setHex(hex);
    if (immediate) {
      this.currentAccent.setHex(hex);
      this.applyAccentColor(this.currentAccent);
    }
  }

  private applyAccentColor(c: THREE.Color): void {
    this.skyMat.uniforms.uGlow.value.copy(c);
    this.horizonSun.material.color.copy(c).multiplyScalar(1.55);
    (this.daisFloorGlow.material as THREE.MeshBasicMaterial).color.copy(c).multiplyScalar(0.5);
    (this.daisRunes.material as THREE.MeshBasicMaterial).color.copy(c).multiplyScalar(1.45);
    this.rimLight.color.copy(c);
    this.accentPointLight.color.copy(c);
  }

  populateShrines(shrines: WorldShrine[]): void {
    while (this.shrineGroup.children.length > 0) {
      this.shrineGroup.remove(this.shrineGroup.children[0]);
    }
    this.shrineVisuals = [];

    const ringGeo = new THREE.RingGeometry(3.15, 3.45, 40);
    const fillGeo = new THREE.CircleGeometry(3.15, 36);
    const altarGeo = latheProfile(
      'shrine_altar',
      [
        [1.42, 0.0],
        [1.36, 0.18],
        [1.18, 0.24],
        [1.08, 0.5],
        [0.95, 0.56],
        [0.01, 0.56],
      ],
      10
    );

    for (const sh of shrines) {
      const root = new THREE.Group();
      root.position.set(sh.x, 0, sh.z);

      const base = part(altarGeo, 0x3f2a4c, { rim: sh.colorHex, specAmt: 0.4, ink: 0.026 });
      root.add(base);

      const collar = part(geo.tor(0.98, 0.055), 0xf4be58, { specAmt: 0.96, ink: 0 });
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.55;
      root.add(collar);

      const crystal = glow(geo.oct(0.45), sh.colorHex, 2.2, true);
      crystal.scale.set(0.85, 1.45, 0.85);
      crystal.position.y = 1.72;
      root.add(crystal);

      const glowHalo = halo(sh.colorHex, 2.8, 0.78);
      glowHalo.position.y = 1.72;
      root.add(glowHalo);

      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(sh.colorHex).multiplyScalar(1.75),
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.07;
      root.add(ring);

      const chargeFill = new THREE.Mesh(
        fillGeo,
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(sh.colorHex).multiplyScalar(1.35),
          transparent: true,
          opacity: 0.3,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        })
      );
      chargeFill.rotation.x = -Math.PI / 2;
      chargeFill.position.y = 0.06;
      chargeFill.scale.setScalar(0.01);
      root.add(chargeFill);

      this.shrineGroup.add(root);
      this.shrineVisuals.push({
        root,
        crystal,
        ring,
        chargeFill,
        glowHalo,
        baseColor: sh.colorHex,
      });
    }
  }

  syncShrines(shrines: WorldShrine[], time: number): void {
    for (let i = 0; i < this.shrineVisuals.length && i < shrines.length; i++) {
      const vis = this.shrineVisuals[i];
      const sh = shrines[i];
      if (sh.activated) {
        vis.crystal.position.y = 2.45 + Math.sin(time * 1.5 + i) * 0.08;
        vis.crystal.rotation.y = time * 0.8;
        vis.crystal.scale.set(0.45, 0.75, 0.45);
        (vis.ring.material as THREE.MeshBasicMaterial).opacity = 0.14;
        vis.chargeFill.visible = false;
        vis.glowHalo.material.opacity = 0.25;
      } else {
        const pulse = 1 + Math.sin(time * 4 + i) * 0.08;
        vis.crystal.position.y = 1.72 + Math.sin(time * 2.5 + i) * 0.16 + sh.charge * 0.55;
        vis.crystal.rotation.y = time * (1.8 + sh.charge * 6.0);
        vis.crystal.scale.set(0.85 * pulse, 1.45 * pulse, 0.85 * pulse);
        (vis.ring.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(time * 5) * 0.18 + sh.charge * 0.25;
        vis.chargeFill.visible = sh.charge > 0.01;
        vis.chargeFill.scale.setScalar(Math.max(0.02, sh.charge));
        vis.glowHalo.material.opacity = 0.72 + sh.charge * 0.28;
      }
    }
  }

  populateObstacles(obstacles: WorldObstacle[], stageId: StageId): void {
    while (this.propGroup.children.length > 0) {
      this.propGroup.remove(this.propGroup.children[0]);
    }
    this.oasisPools = [];

    const stage = STAGE_MAP[stageId];
    const rim = stage.accentHex;
    const stoneCol =
      stageId === 'sunken_oasis'
        ? 0x7a9696
        : stageId === 'shattered_kasbah'
        ? 0x9c5652
        : stageId === 'obsidian_sanctum'
        ? 0x4b3670
        : 0xa66e64;
    const stoneTrim =
      stageId === 'sunken_oasis'
        ? 0xb5c9bc
        : stageId === 'shattered_kasbah'
        ? 0xc48272
        : stageId === 'obsidian_sanctum'
        ? 0x6f559e
        : 0xd19c82;
    const stoneDark = stageId === 'obsidian_sanctum' ? 0x22153a : 0x4a2f44;
    const brass = 0xebb652;

    // Shared sculpted prop geometries (lean mobile triangle budget!)
    const archGeo = horseshoeArchGeo(3.9, 4.0, 1.18, 0.82);
    const pillarGeo = latheProfile(
      'kasbah_pillar',
      [
        [1.06, 0.0],
        [0.98, 0.34],
        [0.74, 0.52],
        [0.64, 0.72],
        [0.54, 2.55],
        [0.74, 2.86],
        [0.86, 3.08],
        [0.76, 3.22],
        [0.01, 3.22],
      ],
      9
    );
    const frondMain = palmFrondGeo(2.35, 0.62, 0.85, 5);
    const frondInner = palmFrondGeo(1.75, 0.46, 0.55, 4);
    const lanternPoolMat = new THREE.MeshBasicMaterial({
      map: getHaloTexture(),
      color: new THREE.Color(0xffb84a).multiplyScalar(0.85),
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    for (const obs of obstacles) {
      const g = new THREE.Group();
      g.position.set(obs.x, 0, obs.z);
      g.rotation.y = obs.rotation;
      g.scale.setScalar(obs.scale);

      if (obs.kind === 'arch') {
        g.add(contactShadow(2.4, 0.46));
        const archMesh = part(archGeo, stoneCol, { rim, specAmt: 0.25, ink: 0.026 });
        g.add(archMesh);
        const cornice = part(geo.box(4.35, 0.32, 1.06, 0.04), stoneTrim, { rim, specAmt: 0.3, ink: 0.022 });
        cornice.position.set(0, 4.08, 0);
        g.add(cornice);
        for (const sx of [-1, 1]) {
          const plinth = part(geo.box(1.16, 0.38, 1.08, 0.04), stoneDark, { rim, ink: 0.022 });
          plinth.position.set(sx * 1.46, 0.19, 0);
          g.add(plinth);
        }
        const keystone = glow(createZelligeStarGeometry(0.32, 0.16, 8, 0.05), stage.accentHex, 1.85);
        keystone.position.set(0, 3.55, 0.48);
        g.add(keystone);
      } else if (obs.kind === 'pillar') {
        g.add(contactShadow(1.4, 0.48));
        const col = part(pillarGeo, stoneCol, { rim, specAmt: 0.3, ink: 0.026 });
        g.add(col);
        const brassBand = part(new THREE.TorusGeometry(0.59, 0.055, 6, 14), brass, { specAmt: 0.96, rim, ink: 0 });
        brassBand.rotation.x = Math.PI / 2;
        brassBand.position.y = 2.6;
        g.add(brassBand);
        const cap = glow(new THREE.TorusGeometry(0.62, 0.048, 6, 14), stage.accentHex, 1.75);
        cap.rotation.x = Math.PI / 2;
        cap.position.y = 3.12;
        g.add(cap);
      } else if (obs.kind === 'palm') {
        g.add(contactShadow(1.5, 0.42));
        for (let seg = 0; seg < 4; seg++) {
          const trunk = part(
            geo.cyl(0.24 - seg * 0.03, 0.3 - seg * 0.03, 1.08, 7),
            0x724932,
            { rim, ink: 0.022 }
          );
          trunk.position.set(seg * 0.19, 0.52 + seg * 0.96, 0);
          trunk.rotation.z = -0.14 - seg * 0.04;
          g.add(trunk);
        }
        const crown = new THREE.Group();
        crown.position.set(0.75, 4.25, 0);
        for (let d = 0; d < 2; d++) {
          const da = d * Math.PI + 0.5;
          const dates = part(geo.sph(0.16, 7, 5), 0xd98e36, { rim: 0xffd27a, ink: 0 });
          dates.position.set(Math.cos(da) * 0.24, -0.22, Math.sin(da) * 0.24);
          dates.scale.set(0.85, 1.25, 0.85);
          crown.add(dates);
        }
        // 7 lush arched pleated botanical palm fronds (shared material -> 1 merged draw call!)
        for (let f = 0; f < 7; f++) {
          const a = (f / 7) * Math.PI * 2;
          const frond = part(frondMain, 0x38985e, {
            rim: 0x92f09c,
            rimAmt: 0.65,
            ink: 0.018,
          });
          frond.rotation.set(f % 2 === 0 ? 0.18 : -0.12, a, 0);
          crown.add(frond);
        }
        g.add(crown);
      } else if (obs.kind === 'lantern') {
        g.add(contactShadow(0.9, 0.38));
        const base = part(geo.cyl(0.24, 0.34, 0.28, 8), stoneDark, { rim, ink: 0.022 });
        base.position.y = 0.14;
        g.add(base);
        const pole = part(geo.cyl(0.072, 0.105, 2.65, 8), 0x311e38, { specAmt: 0.5, rim, ink: 0.02 });
        pole.position.y = 1.42;
        g.add(pole);
        const arm = part(geo.box(0.72, 0.085, 0.085, 0.02), brass, { specAmt: 0.96, rim, ink: 0.016 });
        arm.position.set(0.3, 2.62, 0);
        g.add(arm);
        // Ornate brass mashrabiya cap & base around warm lantern glass
        const cap = part(geo.cone(0.25, 0.26, 6), brass, { specAmt: 0.96, ink: 0.016 });
        cap.position.set(0.58, 2.46, 0);
        g.add(cap);
        const glass = glow(geo.cyl(0.17, 0.14, 0.34, 6), 0xffca58, 2.1);
        glass.position.set(0.58, 2.18, 0);
        g.add(glass);
        const h = halo(0xffb84a, 2.3, 0.6);
        h.position.copy(glass.position);
        g.add(h);
        // Warm additive lantern light pool cast on the sand beneath!
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), lanternPoolMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(0.52, 0.045, 0);
        g.add(pool);
      } else if (obs.kind === 'oasis') {
        // Multi-layered shimmering turquoise oasis spring + stepped carved limestone rim + lush reeds
        const pool = glow(new THREE.CircleGeometry(3.55, 24), 0x2fd4c4, 1.25, true);
        pool.userData.dynamic = true;
        pool.rotation.x = -Math.PI / 2;
        pool.position.y = 0.055;
        g.add(pool);
        this.oasisPools.push(pool);

        const innerPool = glow(new THREE.CircleGeometry(2.35, 20), 0x7ef2e6, 1.35);
        innerPool.rotation.x = -Math.PI / 2;
        innerPool.position.y = 0.062;
        g.add(innerPool);

        const rimStone = part(new THREE.TorusGeometry(3.65, 0.3, 7, 22), stoneTrim, { rim: 0x7be08a, specAmt: 0.25, ink: 0.026 });
        rimStone.rotation.x = Math.PI / 2;
        rimStone.position.y = 0.09;
        g.add(rimStone);

        // Decorative oasis reed fronds along pool edge
        for (let r = 0; r < 6; r++) {
          const ra = (r / 6) * Math.PI * 2 + 0.4;
          const reed = part(frondInner, 0x359c60, { rim: 0x8ef2a8, ink: 0.014 });
          reed.position.set(Math.cos(ra) * 3.55, 0.14, Math.sin(ra) * 3.55);
          reed.rotation.set(-0.55, ra + Math.PI * 0.5, 0);
          reed.scale.setScalar(0.55);
          g.add(reed);
        }
      } else {
        // Angular stratified desert sandstone outcrop (not lumpy spheres!)
        g.add(contactShadow(1.4, 0.44));
        const rock1 = part(geo.cyl(0.68, 1.15, 0.92, 7), stoneCol, { rim, specAmt: 0.22, ink: 0.026 });
        rock1.position.y = 0.42;
        rock1.scale.set(1.2, 0.85, 0.95);
        g.add(rock1);
        const rock2 = part(geo.cyl(0.42, 0.72, 0.65, 6), stoneTrim, { rim, specAmt: 0.25, ink: 0.022 });
        rock2.position.set(0.75, 0.28, 0.32);
        rock2.rotation.y = 0.8;
        g.add(rock2);
      }

      this.propGroup.add(g);
    }

    // Collapse static prop sub-meshes into ~12 draw calls for locked 60 FPS on phones!
    mergeStaticMeshes(this.propGroup);
  }

  update(
    dt: number,
    time: number,
    focusX: number,
    focusZ: number,
    arenaCenterX: number,
    arenaCenterZ: number,
    arenaRadius: number,
    showBossRing: boolean,
    isShowcase: boolean
  ): void {
    this.currentAccent.lerp(this.targetAccent, 1 - Math.exp(-dt * 5));
    this.applyAccentColor(this.currentAccent);

    this.daisRunes.rotation.z += dt * 0.12;
    this.daisShadow.visible = isShowcase;
    this.propGroup.visible = !isShowcase;
    this.shrineGroup.visible = !isShowcase;
    this.mesaInstanced.visible = !isShowcase;

    // Gentle oasis water shimmer
    for (let i = 0; i < this.oasisPools.length; i++) {
      const s = 1 + Math.sin(time * 2.2 + i) * 0.015;
      this.oasisPools[i].scale.set(s, s, 1);
    }

    this.groundMat.uniforms.uCenter.value.set(focusX, focusZ);
    this.groundMat.uniforms.uShowcase.value = isShowcase ? 1.0 : 0.0;
    this.skyMesh.position.set(focusX, 0, focusZ);
    this.duneRing.position.set(focusX, 8.0, focusZ);
    this.horizonSun.position.set(focusX, 5.5, focusZ - 36);
    this.accentPointLight.position.set(focusX, 1.5, focusZ + 1.8);

    if (showBossRing) {
      this.bossRing.visible = true;
      this.bossRing.position.set(arenaCenterX, 1.9, arenaCenterZ);
      this.bossRing.scale.set(arenaRadius, 1, arenaRadius);
      this.bossRing.rotation.y = time * 0.3;
    } else {
      this.bossRing.visible = false;
    }
  }
}
