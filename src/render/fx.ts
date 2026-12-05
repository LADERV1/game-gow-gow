import * as THREE from 'three';
import type { ProjectileVisualStyle, SimEvent } from '../data/types';
import type {
  MeteorSim,
  OrbitBladeVisual,
  PickupSim,
  ProjectileSim,
  SummonSim,
  VortexSim,
  ZoneSim,
} from '../sim/world';
import { createZelligeStarGeometry, curvedBlade, easeOutCubic, geo, halo, part } from './kit';

interface TimedItem {
  obj: THREE.Object3D | null;
  t: number;
  dur: number;
  fn: (u: number, dt: number) => void;
  onEnd?: () => void;
  pooled?: boolean;
}

const MAX_PARTICLES = 1800;
const RING_GEO = new THREE.RingGeometry(0.88, 1.0, 56);
const PILLAR_GEO = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true);
const UNIT_CYL_GEO = new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1, true);
const METEOR_ROCK_GEO = new THREE.IcosahedronGeometry(0.58, 1);
const VORTEX_CONE_GEO = new THREE.CylinderGeometry(1.05, 0.22, 2.8, 20, 1, true);
const ZONE_PLANE_GEO = new THREE.PlaneGeometry(2, 2);

const TMP_COLOR = new THREE.Color();
const TMP_WHITE = new THREE.Color(0xffffff);
const TMP_VEC_A = new THREE.Vector3();
const TMP_VEC_B = new THREE.Vector3();
const TMP_VEC_C = new THREE.Vector3();
const TMP_QUAT = new THREE.Quaternion();
const TMP_SCALE = new THREE.Vector3();
const TMP_MAT4 = new THREE.Matrix4();
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const MAX_PICKUPS = 120;

// Bespoke cached geometries per ProjectileVisualStyle
function buildProjectileGeos(): Record<ProjectileVisualStyle, THREE.BufferGeometry> {
  const orb = new THREE.SphereGeometry(0.28, 12, 10);

  const comet = new THREE.ConeGeometry(0.26, 0.95, 12);
  comet.rotateX(Math.PI / 2);

  const dagger = curvedBlade(0.82, 0.22, 0.24, 0.05).clone();
  dagger.rotateX(Math.PI / 2);
  dagger.center();

  const star = createZelligeStarGeometry(0.46, 0.22, 8, 0.08).clone();
  star.rotateX(Math.PI / 2);

  // Sweeping horizontal gale crescent
  const cresShape = new THREE.Shape();
  cresShape.absarc(0, 0, 0.65, -1.15, 1.15, false);
  cresShape.absarc(-0.24, 0, 0.56, 1.02, -1.02, true);
  cresShape.closePath();
  const crescent = new THREE.ExtrudeGeometry(cresShape, {
    depth: 0.07,
    bevelEnabled: false,
    curveSegments: 14,
  });
  crescent.center();
  crescent.rotateX(Math.PI / 2);
  crescent.rotateY(-Math.PI / 2);

  // Giant spinning double-horned boomerang glaive ring
  const boomerang = new THREE.TorusGeometry(0.55, 0.11, 8, 20);
  boomerang.rotateX(Math.PI / 2);

  // Elongated solar spear lance
  const spear = new THREE.ConeGeometry(0.18, 1.45, 10);
  spear.rotateX(Math.PI / 2);

  // Emerald lotus petal dart
  const petal = new THREE.OctahedronGeometry(0.32, 0);
  petal.scale(0.65, 0.35, 1.55);

  const enemy_orb = new THREE.IcosahedronGeometry(0.3, 0);

  return { orb, comet, dagger, star, crescent, boomerang, spear, petal, enemy_orb };
}

/** Procedural CanvasTexture decals for distinct elemental ground zones */
function buildZoneDecalTexture(style: 'fire' | 'nature' | 'arcane'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const c = 128;

  // Soft outer glow wash
  const grad = ctx.createRadialGradient(c, c, 12, c, c, 124);
  grad.addColorStop(0, 'rgba(255,255,255,0.28)');
  grad.addColorStop(0.72, 'rgba(255,255,255,0.16)');
  grad.addColorStop(0.92, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, 114, 0, Math.PI * 2);
  ctx.stroke();

  if (style === 'fire') {
    // Cracked magma fissure spokes + ember ring
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 26, c + Math.sin(a) * 26);
      ctx.lineTo(c + Math.cos(a + 0.14) * 68, c + Math.sin(a + 0.14) * 68);
      ctx.lineTo(c + Math.cos(a - 0.08) * 108, c + Math.sin(a - 0.08) * 108);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(c, c, 64, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === 'nature') {
    // Blooming 8-petal lotus ring
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 28);
      ctx.quadraticCurveTo(26, 66, 0, 108);
      ctx.quadraticCurveTo(-26, 66, 0, 28);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Interlocking Maghrebi Rub-el-Hizb 8-point geometric seal
    ctx.lineWidth = 3.5;
    for (let rot = 0; rot < 2; rot++) {
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate((rot * Math.PI) / 4);
      ctx.strokeRect(-72, -72, 144, 144);
      ctx.restore();
    }
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c, c, 46, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft radial additive decal for fake ground light pools on heavy impacts (0 dynamic lights!) */
function buildGroundLightTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.52)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface SlashParams {
  pos: THREE.Vector3;
  rot: THREE.Euler;
  radius?: number;
  width?: number;
  color: number;
  dur?: number;
  a0?: number;
  a1?: number;
}

export interface OrbParams {
  from: THREE.Vector3;
  dir: THREE.Vector3;
  speed?: number;
  dist?: number;
  color: number;
  radius?: number;
  onHit?: (pos: THREE.Vector3) => void;
}

interface PooledProjectile {
  group: THREE.Group;
  core: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  halo: THREE.Sprite;
  style: ProjectileVisualStyle;
}

interface PooledZone {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

interface PooledMeteor {
  group: THREE.Group;
  rock: THREE.Mesh;
  rockMat: THREE.MeshBasicMaterial;
  rockHalo: THREE.Sprite;
  targetRing: THREE.Mesh;
  targetRingMat: THREE.MeshBasicMaterial;
  targetFill: THREE.Mesh;
  targetFillMat: THREE.MeshBasicMaterial;
}

interface PooledVortex {
  group: THREE.Group;
  cone: THREE.Mesh;
  coneMat: THREE.MeshBasicMaterial;
  rings: THREE.Mesh[];
  ringMats: THREE.MeshBasicMaterial[];
}

interface PooledOrbitBlade {
  group: THREE.Group;
  blade: THREE.Mesh;
  core: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  glowHalo: THREE.Sprite;
}

interface PooledSummon {
  group: THREE.Group;
  crystal: THREE.Mesh;
  crystalMat: THREE.MeshBasicMaterial;
  baseRing: THREE.Mesh;
  baseRingMat: THREE.MeshBasicMaterial;
  orbHalo: THREE.Sprite;
}

interface PooledBeam {
  group: THREE.Group;
  outer: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  inner: THREE.Mesh;
  innerMat: THREE.MeshBasicMaterial;
  busy: boolean;
}

interface PooledLightning {
  group: THREE.Group;
  segs: THREE.Mesh[];
  mat: THREE.MeshBasicMaterial;
  busy: boolean;
}

interface PooledRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  busy: boolean;
}

interface PooledPillar {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  busy: boolean;
}

interface PooledSlash {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  busy: boolean;
}

interface PooledFlash {
  sprite: THREE.Sprite;
  busy: boolean;
}

interface PooledGroundLight {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  busy: boolean;
}

interface PooledDamageNumber {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  dur: number;
  baseScale: number;
  isCrit: boolean;
}

const UNIT_SLASH_GEO = new THREE.RingGeometry(0.55, 1.05, 36, 1);

export class FxSystem {
  readonly group = new THREE.Group();
  private readonly items: TimedItem[] = [];
  private particleScale = 1.0;

  // Custom shader soft-disc GPU particle buffer (zero-GC)
  private readonly N = MAX_PARTICLES;
  private head = 0;
  private ambientAcc = 0;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly size: Float32Array;
  private readonly alpha: Float32Array;
  private readonly age: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly max: Float32Array;
  private readonly grav: Float32Array;
  private readonly drag: Float32Array;
  private readonly s0: Float32Array;
  private readonly pMat: THREE.ShaderMaterial;
  private readonly points: THREE.Points;

  private readonly projGeos: Record<ProjectileVisualStyle, THREE.BufferGeometry>;
  private readonly zoneTexFire: THREE.CanvasTexture;
  private readonly zoneTexNature: THREE.CanvasTexture;
  private readonly zoneTexArcane: THREE.CanvasTexture;
  private readonly groundLightTex: THREE.CanvasTexture;

  private heroX = 0;
  private heroZ = 0;

  // Dynamic pooled world combat visuals
  private readonly projPool: PooledProjectile[] = [];
  private readonly zonePool: PooledZone[] = [];
  private readonly orbitPool: PooledOrbitBlade[] = [];
  private readonly pickupMesh: THREE.InstancedMesh;
  private readonly meteorPool: PooledMeteor[] = [];
  private readonly vortexPool: PooledVortex[] = [];
  private readonly summonPool: PooledSummon[] = [];

  // Pooled timed transient VFX (zero per-cast allocation!)
  private readonly beamPool: PooledBeam[] = [];
  private readonly lightningPool: PooledLightning[] = [];
  private readonly ringPool: PooledRing[] = [];
  private readonly pillarPool: PooledPillar[] = [];
  private readonly slashPool: PooledSlash[] = [];
  private readonly flashPool: PooledFlash[] = [];
  private readonly groundLightPool: PooledGroundLight[] = [];
  private readonly dmgNumPool: PooledDamageNumber[] = [];
  private activeDmgCount = 0;

  constructor() {
    const N = this.N;
    this.pos = new Float32Array(N * 3);
    this.col = new Float32Array(N * 3);
    this.size = new Float32Array(N);
    this.alpha = new Float32Array(N);
    this.age = new Float32Array(N);
    this.vel = new Float32Array(N * 3);
    this.life = new Float32Array(N);
    this.max = new Float32Array(N);
    this.grav = new Float32Array(N);
    this.drag = new Float32Array(N);
    this.s0 = new Float32Array(N);

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    pGeo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    pGeo.setAttribute('aAge', new THREE.BufferAttribute(this.age, 1).setUsage(THREE.DynamicDrawUsage));

    this.pMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uScale: { value: 600 } },
      vertexShader: `
        attribute float aSize;
        attribute float aAlpha;
        attribute float aAge;
        attribute vec3 aColor;
        uniform float uScale;
        varying float vA;
        varying float vAge;
        varying vec3 vC;
        void main() {
          vA = aAlpha;
          vAge = aAge;
          vC = aColor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(aSize * uScale / max(-mv.z, 0.1), 0.0);
        }
      `,
      fragmentShader: `
        varying float vA;
        varying float vAge;
        varying vec3 vC;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = smoothstep(1.0, 0.0, r);
          a *= a;
          // Color-over-life ramp: white-hot birth -> element peak -> warm ember falloff
          vec3 hotBirth = mix(vec3(1.85, 1.78, 1.55), vC, smoothstep(0.0, 0.22, vAge));
          vec3 finalCol = mix(hotBirth, vC * vec3(0.74, 0.46, 0.36), smoothstep(0.55, 1.0, vAge));
          finalCol += vec3(0.42) * smoothstep(0.45, 0.0, r) * (1.0 - vAge * 0.7);
          gl_FragColor = vec4(finalCol, a * vA);
        }
      `,
    });

    this.points = new THREE.Points(pGeo, this.pMat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.group.add(this.points);

    this.projGeos = buildProjectileGeos();
    this.zoneTexFire = buildZoneDecalTexture('fire');
    this.zoneTexNature = buildZoneDecalTexture('nature');
    this.zoneTexArcane = buildZoneDecalTexture('arcane');
    this.groundLightTex = buildGroundLightTexture();

    // 1. Pooled stylized 3D projectiles (96 slots)
    for (let i = 0; i < 96; i++) {
      const g = new THREE.Group();
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
      const core = new THREE.Mesh(this.projGeos.orb, coreMat);
      const sp = halo(0xffffff, 1.35, 0.85);
      g.add(core, sp);
      g.visible = false;
      this.group.add(g);
      this.projPool.push({ group: g, core, coreMat, halo: sp, style: 'orb' });
    }

    // 2. Pooled patterned ground AoE zones (28 slots)
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.zoneTexArcane,
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const m = new THREE.Mesh(ZONE_PLANE_GEO, mat);
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.group.add(m);
      this.zonePool.push({ mesh: m, mat });
    }

    // 3. Pooled sculpted orbiting Maghrebi Zellige Chakrams (24 slots — metallic gold blade + glowing gem core!)
    const orbitGeo = createZelligeStarGeometry(0.46, 0.24, 8, 0.065);
    const orbitCoreGeo = geo.oct(0.16);
    for (let i = 0; i < 24; i++) {
      const g = new THREE.Group();
      const blade = part(orbitGeo, 0xf2ba52, {
        rim: 0xffe4a0,
        rimAmt: 0.85,
        specAmt: 0.98,
        specPow: 36,
        ink: 0.016,
      });
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffc247, toneMapped: false });
      const core = new THREE.Mesh(orbitCoreGeo, coreMat);
      core.scale.set(1.0, 1.0, 0.55);
      const glowHalo = halo(0xffc247, 1.15, 0.55);
      g.add(blade, core, glowHalo);
      g.visible = false;
      this.group.add(g);
      this.orbitPool.push({ group: g, blade, core, coreMat, glowHalo });
    }

    // 4. Instanced pickups (120 slots in 1 single draw call!)
    const pickupGeo = geo.oct(0.24);
    const pickupMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.pickupMesh = new THREE.InstancedMesh(pickupGeo, pickupMat, MAX_PICKUPS);
    this.pickupMesh.frustumCulled = false;
    this.pickupMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    TMP_MAT4.identity();
    for (let i = 0; i < MAX_PICKUPS; i++) {
      this.pickupMesh.setMatrixAt(i, TMP_MAT4);
      this.pickupMesh.setColorAt(i, TMP_WHITE);
    }
    this.pickupMesh.count = 0;
    this.pickupMesh.visible = false;
    this.group.add(this.pickupMesh);

    // 5. Pooled 3D falling meteors + ground danger reticles (18 slots)
    const circleFillGeo = new THREE.CircleGeometry(1, 32);
    for (let i = 0; i < 18; i++) {
      const g = new THREE.Group();
      const targetRingMat = new THREE.MeshBasicMaterial({
        color: 0xff6230,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const targetRing = new THREE.Mesh(RING_GEO, targetRingMat);
      targetRing.rotation.x = -Math.PI / 2;
      targetRing.position.y = 0.09;

      const targetFillMat = new THREE.MeshBasicMaterial({
        color: 0xff6230,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const targetFill = new THREE.Mesh(circleFillGeo, targetFillMat);
      targetFill.rotation.x = -Math.PI / 2;
      targetFill.position.y = 0.08;

      const rockMat = new THREE.MeshBasicMaterial({ color: 0xffaa44, toneMapped: false });
      const rock = new THREE.Mesh(METEOR_ROCK_GEO, rockMat);
      const rockHalo = halo(0xff6230, 3.2, 0.95);
      rock.add(rockHalo);

      g.add(targetRing, targetFill, rock);
      g.visible = false;
      this.group.add(g);
      this.meteorPool.push({
        group: g,
        rock,
        rockMat,
        rockHalo,
        targetRing,
        targetRingMat,
        targetFill,
        targetFillMat,
      });
    }

    // 6. Pooled 3D swirling tornado / singularity vortex funnels (12 slots)
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group();
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0x3de6ff,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const cone = new THREE.Mesh(VORTEX_CONE_GEO, coneMat);
      cone.position.y = 1.45;
      g.add(cone);

      const rings: THREE.Mesh[] = [];
      const ringMats: THREE.MeshBasicMaterial[] = [];
      for (let r = 0; r < 3; r++) {
        const rm = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        });
        const ring = new THREE.Mesh(RING_GEO, rm);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.25 + r * 0.85;
        g.add(ring);
        rings.push(ring);
        ringMats.push(rm);
      }
      g.visible = false;
      this.group.add(g);
      this.vortexPool.push({ group: g, cone, coneMat, rings, ringMats });
    }

    // 7. Pooled 3D autonomous allied summon obelisks/turrets (12 slots)
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group();
      const plinth = part(geo.cyl(0.32, 0.48, 0.95, 8), 0x3b2645, { rim: 0xffc247, ink: 0.024 });
      plinth.position.y = 0.48;
      const trim = part(geo.tor(0.38, 0.04), 0xf1b65f, { ink: 0 });
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.92;
      const crystalMat = new THREE.MeshBasicMaterial({ color: 0xffc247, toneMapped: false });
      const crystal = new THREE.Mesh(geo.oct(0.32), crystalMat);
      crystal.scale.set(0.85, 1.4, 0.85);
      crystal.position.y = 1.55;
      const orbHalo = halo(0xffc247, 1.85, 0.85);
      orbHalo.position.y = 1.55;

      const baseRingMat = new THREE.MeshBasicMaterial({
        map: this.zoneTexArcane,
        color: 0xffc247,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const baseRing = new THREE.Mesh(ZONE_PLANE_GEO, baseRingMat);
      baseRing.rotation.x = -Math.PI / 2;
      baseRing.position.y = 0.07;
      baseRing.scale.setScalar(0.95);

      g.add(plinth, trim, crystal, orbHalo, baseRing);
      g.visible = false;
      this.group.add(g);
      this.summonPool.push({ group: g, crystal, crystalMat, baseRing, baseRingMat, orbHalo });
    }

    // 8. Pooled 3D dual-layer volumetric beams (16 slots)
    for (let i = 0; i < 16; i++) {
      const g = new THREE.Group();
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xff5fa8,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const outer = new THREE.Mesh(UNIT_CYL_GEO, outerMat);
      const innerMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xffffff).multiplyScalar(2.4),
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const inner = new THREE.Mesh(UNIT_CYL_GEO, innerMat);
      g.add(outer, inner);
      g.visible = false;
      this.group.add(g);
      this.beamPool.push({ group: g, outer, outerMat, inner, innerMat, busy: false });
    }

    // 9. Pooled thick 3D jagged lightning bolts (18 slots, 6 cylinder segments each)
    for (let i = 0; i < 18; i++) {
      const g = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: 0x3de6ff,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const segs: THREE.Mesh[] = [];
      for (let s = 0; s < 6; s++) {
        const m = new THREE.Mesh(UNIT_CYL_GEO, mat);
        g.add(m);
        segs.push(m);
      }
      g.visible = false;
      this.group.add(g);
      this.lightningPool.push({ group: g, segs, mat, busy: false });
    }

    // 10. Pooled expanding shockwave rings (32 slots)
    for (let i = 0; i < 32; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffc247,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(RING_GEO, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.ringPool.push({ mesh, mat, busy: false });
    }

    // 11. Pooled vertical sky beams / pillars (12 slots)
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffc247,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(PILLAR_GEO, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.pillarPool.push({ mesh, mat, busy: false });
    }

    // 12. Pooled shader crescent slashes (14 slots — ZERO runtime shader compiles!)
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uC: { value: new THREE.Color(0xffc247).multiplyScalar(2.4) },
          uHead: { value: -1.2 },
          uA0: { value: -1.2 },
          uFade: { value: 1 },
          uR: { value: 0.8 },
          uW: { value: 0.25 },
        },
        vertexShader: `
          varying vec2 vP;
          void main() {
            vP = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uC;
          uniform float uHead, uA0, uFade, uR, uW;
          varying vec2 vP;
          void main() {
            float ang = atan(vP.y, vP.x);
            float r = length(vP);
            float t = clamp((ang - uA0) / max(uHead - uA0, 0.0001), 0.0, 1.0);
            float inside = step(ang, uHead) * step(uA0, ang);
            float w = uW * (0.25 + 0.75 * t);
            float rad = clamp(1.0 - abs(r - uR) / w, 0.0, 1.0);
            float a = pow(t, 2.0) * pow(rad, 0.6) * inside * uFade;
            gl_FragColor = vec4(uC, a);
          }
        `,
      });
      const mesh = new THREE.Mesh(UNIT_SLASH_GEO, mat);
      mesh.renderOrder = 6;
      mesh.visible = false;
      this.group.add(mesh);
      this.slashPool.push({ mesh, mat, busy: false });
    }

    // 13. Pooled flash sprites (28 slots — ZERO runtime SpriteMaterial allocs!)
    for (let i = 0; i < 28; i++) {
      const sp = halo(0xffffff, 1, 1);
      sp.visible = false;
      this.group.add(sp);
      this.flashPool.push({ sprite: sp, busy: false });
    }

    // 14. Pooled additive ground light pools (12 slots — fake impact lighting at 0 dynamic light cost)
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.groundLightTex,
        color: 0xffc247,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(ZONE_PLANE_GEO, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.068;
      mesh.renderOrder = 2;
      mesh.visible = false;
      this.group.add(mesh);
      this.groundLightPool.push({ mesh, mat, busy: false });
    }

    // 15. Pooled 3D floating damage numbers (36 pre-allocated canvas sprites)
    for (let i = 0; i < 36; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 64;
      const ctx = canvas.getContext('2d')!;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 14;
      this.group.add(sprite);
      this.dmgNumPool.push({
        sprite,
        canvas,
        ctx,
        tex,
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        dur: 0.65,
        baseScale: 1.4,
        isCrit: false,
      });
    }
  }

  syncHeroPos(x: number, z: number): void {
    this.heroX = x;
    this.heroZ = z;
  }

  setMobileMode(isMobile: boolean): void {
    this.particleScale = isMobile ? 0.55 : 1.0;
  }

  setView(pixelHeight: number, fovDeg: number): void {
    this.pMat.uniforms.uScale.value = pixelHeight / (2 * Math.tan((fovDeg * Math.PI) / 360));
  }

  emit(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    size: number,
    life: number,
    grav = 0,
    drag = 0.6,
    boost = 2.0
  ): void {
    const idx = this.head;
    this.head = (idx + 1) % this.N;
    const i3 = idx * 3;
    this.pos[i3] = x;
    this.pos[i3 + 1] = y;
    this.pos[i3 + 2] = z;
    this.vel[i3] = vx;
    this.vel[i3 + 1] = vy;
    this.vel[i3 + 2] = vz;
    TMP_COLOR.setHex(colorHex).multiplyScalar(boost);
    this.col[i3] = TMP_COLOR.r;
    this.col[i3 + 1] = TMP_COLOR.g;
    this.col[i3 + 2] = TMP_COLOR.b;
    this.s0[idx] = size;
    this.size[idx] = size;
    this.life[idx] = life;
    this.max[idx] = life;
    this.grav[idx] = grav;
    this.drag[idx] = drag;
    this.alpha[idx] = 1;
    this.age[idx] = 0;
  }

  burstVec(
    pos: THREE.Vector3,
    colorHex: number,
    count = 26,
    speed = 3.0,
    opts: { spread?: number; up?: number; size?: number; life?: number; grav?: number } = {}
  ): void {
    this.burstXYZ(pos.x, pos.y, pos.z, colorHex, count, speed, opts);
  }

  burstXYZ(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count = 24,
    speed = 3.0,
    opts: { spread?: number; up?: number; size?: number; life?: number; grav?: number } = {}
  ): void {
    const scaledCount = Math.max(2, Math.round(count * this.particleScale));
    const spread = opts.spread ?? 1;
    const up = opts.up ?? 0.4;
    const baseSize = opts.size ?? 0.16;
    const baseLife = opts.life ?? 0.65;
    const grav = opts.grav ?? 4;
    for (let i = 0; i < scaledCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const elevation = (Math.random() * 2 - 1) * spread;
      const horiz = Math.sqrt(Math.max(1 - elevation * elevation, 0));
      const spd = speed * (0.35 + Math.random() * 0.65);
      this.emit(
        x,
        y,
        z,
        Math.cos(a) * horiz * spd,
        (elevation * 0.6 + up) * spd,
        Math.sin(a) * horiz * spd,
        colorHex,
        baseSize * (0.6 + Math.random() * 0.8),
        baseLife * (0.6 + Math.random() * 0.6),
        grav,
        0.9
      );
    }
  }

  ambient(dt: number, colorHex: number, center: THREE.Vector3, radius = 2.2, rate = 12): void {
    this.ambientAcc += dt * rate;
    while (this.ambientAcc >= 1) {
      this.ambientAcc -= 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * radius;
      this.emit(
        center.x + Math.cos(a) * r,
        center.y + 0.05,
        center.z + Math.sin(a) * r,
        (Math.random() - 0.5) * 0.25,
        0.5 + Math.random() * 0.7,
        (Math.random() - 0.5) * 0.25,
        colorHex,
        0.07 + Math.random() * 0.09,
        2.2 + Math.random() * 2.0,
        -0.05,
        0.2,
        1.6
      );
    }
  }

  addTimed(
    obj: THREE.Object3D | null,
    dur: number,
    fn: (u: number, dt: number) => void,
    onEnd?: () => void,
    pooled = false
  ): TimedItem {
    if (obj && !pooled) this.group.add(obj);
    const item: TimedItem = { obj, t: 0, dur, fn, onEnd, pooled };
    this.items.push(item);
    fn(0, 0);
    return item;
  }

  /** Pooled shockwave ring (zero GPU allocations!) */
  ring(
    pos: THREE.Vector3,
    colorHex: number,
    r0: number,
    r1: number,
    dur = 0.58,
    opts: { rot?: THREE.Euler; opacity?: number } = {}
  ): void {
    let slot: PooledRing | null = null;
    for (let i = 0; i < this.ringPool.length; i++) {
      if (!this.ringPool[i].busy) {
        slot = this.ringPool[i];
        break;
      }
    }
    if (!slot) return;
    slot.busy = true;
    slot.mesh.visible = true;
    slot.mesh.position.copy(pos);
    if (opts.rot) slot.mesh.rotation.copy(opts.rot);
    else slot.mesh.rotation.set(-Math.PI / 2, 0, 0);
    slot.mat.color.setHex(colorHex).multiplyScalar(2.1);
    const baseOp = opts.opacity ?? 1;
    this.addTimed(
      slot.mesh,
      dur,
      (u) => {
        slot!.mesh.scale.setScalar(r0 + (r1 - r0) * easeOutCubic(u));
        slot!.mat.opacity = Math.pow(1 - u, 1.4) * baseOp;
      },
      () => {
        slot!.mesh.visible = false;
        slot!.busy = false;
      },
      true
    );
  }

  flash(pos: THREE.Vector3, colorHex: number, size = 2.0, dur = 0.35): void {
    let slot: PooledFlash | null = null;
    for (let i = 0; i < this.flashPool.length; i++) {
      if (!this.flashPool[i].busy) {
        slot = this.flashPool[i];
        break;
      }
    }
    if (!slot) return;
    slot.busy = true;
    slot.sprite.visible = true;
    slot.sprite.position.copy(pos);
    slot.sprite.material.color.setHex(colorHex).multiplyScalar(1.65);
    this.addTimed(
      slot.sprite,
      dur,
      (u) => {
        slot!.sprite.scale.setScalar(size * (0.5 + easeOutCubic(u) * 0.9));
        slot!.sprite.material.opacity = Math.pow(1 - u, 1.6);
      },
      () => {
        slot!.sprite.visible = false;
        slot!.busy = false;
      },
      true
    );
  }

  /** Pooled fake additive ground light pool for heavy impacts (0 dynamic Three.js lights) */
  groundLight(x: number, z: number, colorHex: number, radius = 4.6, dur = 0.44, intensity = 0.58): void {
    let slot: PooledGroundLight | null = null;
    for (let i = 0; i < this.groundLightPool.length; i++) {
      if (!this.groundLightPool[i].busy) {
        slot = this.groundLightPool[i];
        break;
      }
    }
    if (!slot) return;
    slot.busy = true;
    slot.mesh.visible = true;
    slot.mesh.position.set(x, 0.068, z);
    slot.mat.color.setHex(colorHex).multiplyScalar(1.45);
    this.addTimed(
      slot.mesh,
      dur,
      (u) => {
        const grow = 0.65 + easeOutCubic(Math.min(1, u * 2.2)) * 0.45;
        slot!.mesh.scale.setScalar(radius * grow);
        slot!.mat.opacity = Math.pow(1 - u, 1.5) * intensity;
      },
      () => {
        slot!.mesh.visible = false;
        slot!.busy = false;
      },
      true
    );
  }

  /** Pooled 3D floating damage number with crit emphasis & radial arc away from hero */
  spawnDamageNumber(x: number, z: number, value: number, colorHex: number, isCrit: boolean): void {
    // Keep thick swarms clean: throttle normal hits if >22 numbers already floating, always show crits
    if (!isCrit && this.activeDmgCount >= 22) return;

    let slot: PooledDamageNumber | null = null;
    let oldestSlot = this.dmgNumPool[0];
    for (let i = 0; i < this.dmgNumPool.length; i++) {
      const candidate = this.dmgNumPool[i];
      if (!candidate.active) {
        slot = candidate;
        break;
      }
      if (candidate.age > oldestSlot.age) oldestSlot = candidate;
    }
    if (!slot) slot = oldestSlot;

    const { ctx, canvas } = slot;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const text = isCrit ? `${value}!` : `${value}`;
    ctx.font = isCrit
      ? '900 42px system-ui, -apple-system, sans-serif'
      : '800 32px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = isCrit ? 9 : 7;
    ctx.strokeStyle = 'rgba(15, 7, 26, 0.96)';
    ctx.strokeText(text, 64, 34);

    if (isCrit) {
      ctx.fillStyle = '#ffe985';
    } else {
      TMP_COLOR.setHex(colorHex).lerp(TMP_WHITE, 0.45);
      ctx.fillStyle = `#${TMP_COLOR.getHexString()}`;
    }
    ctx.fillText(text, 64, 34);
    slot.tex.needsUpdate = true;

    // Arc gently away from the hero so numbers never obscure the center silhouette
    const dx = x - this.heroX;
    const dz = z - this.heroZ;
    const d = Math.hypot(dx, dz) || 1;
    const jitterX = (Math.random() - 0.5) * 1.1;
    const jitterZ = (Math.random() - 0.5) * 1.1;

    if (!slot.active) this.activeDmgCount++;
    slot.active = true;
    slot.isCrit = isCrit;
    slot.age = 0;
    slot.dur = isCrit ? 0.78 : 0.62;
    slot.baseScale = isCrit ? 2.1 : 1.48;
    slot.x = x + (Math.random() - 0.5) * 0.4;
    slot.y = isCrit ? 1.55 : 1.28;
    slot.z = z + (Math.random() - 0.5) * 0.4;
    slot.vx = (dx / d) * 1.45 + jitterX;
    slot.vy = isCrit ? 4.4 : 3.4;
    slot.vz = (dz / d) * 1.45 + jitterZ;

    slot.sprite.position.set(slot.x, slot.y, slot.z);
    slot.sprite.scale.set(slot.baseScale * 0.6, slot.baseScale * 0.3, 1);
    slot.sprite.material.opacity = 1;
    slot.sprite.visible = true;
  }

  /** Pooled shader crescent slash — zero runtime allocations or shader compiles */
  slash({
    pos,
    rot,
    radius = 1.2,
    width = 0.4,
    color,
    dur = 0.28,
    a0 = -1.3,
    a1 = 1.3,
  }: SlashParams): void {
    let slot: PooledSlash | null = null;
    for (let i = 0; i < this.slashPool.length; i++) {
      if (!this.slashPool[i].busy) {
        slot = this.slashPool[i];
        break;
      }
    }
    if (!slot) return;
    slot.busy = true;
    slot.mesh.visible = true;
    slot.mesh.position.copy(pos);
    slot.mesh.rotation.copy(rot);
    const scaleR = Math.max(0.4, radius / 0.8);
    slot.mesh.scale.setScalar(scaleR);
    slot.mat.uniforms.uC.value.setHex(color).multiplyScalar(2.4);
    slot.mat.uniforms.uA0.value = a0;
    slot.mat.uniforms.uHead.value = a0;
    slot.mat.uniforms.uFade.value = 1;
    slot.mat.uniforms.uR.value = 0.8;
    slot.mat.uniforms.uW.value = Math.min(0.45, Math.max(0.16, width / scaleR));

    this.addTimed(
      slot.mesh,
      dur,
      (u) => {
        slot!.mat.uniforms.uHead.value = a0 + (a1 - a0) * easeOutCubic(Math.min(u / 0.7, 1));
        slot!.mat.uniforms.uFade.value = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
      },
      () => {
        slot!.mesh.visible = false;
        slot!.busy = false;
      },
      true
    );
  }

  /** Pooled vertical glowing sky pillar (Lampstorm, Cinderfall, Shrine, Fusion) */
  beam(pos: THREE.Vector3, colorHex: number, height = 5.0, radius = 0.5, dur = 0.55): void {
    let slot: PooledPillar | null = null;
    for (let i = 0; i < this.pillarPool.length; i++) {
      if (!this.pillarPool[i].busy) {
        slot = this.pillarPool[i];
        break;
      }
    }
    if (!slot) return;
    slot.busy = true;
    slot.mesh.visible = true;
    slot.mesh.position.set(pos.x, pos.y + height * 0.5, pos.z);
    slot.mat.color.setHex(colorHex).multiplyScalar(2.0);
    this.addTimed(
      slot.mesh,
      dur,
      (u) => {
        const r = radius * (1 - easeOutCubic(u) * 0.72);
        slot!.mesh.scale.set(r, height, r);
        slot!.mat.opacity = Math.pow(1 - u, 1.2) * 0.85;
      },
      () => {
        slot!.mesh.visible = false;
        slot!.busy = false;
      },
      true
    );
  }

  /** Pooled 3D dual-layer volumetric laser beam */
  spawnGroundBeam(x: number, z: number, tx: number, tz: number, width: number, colorHex: number): void {
    let slot: PooledBeam | null = null;
    for (let i = 0; i < this.beamPool.length; i++) {
      if (!this.beamPool[i].busy) {
        slot = this.beamPool[i];
        break;
      }
    }
    if (!slot) return;
    slot.busy = true;
    slot.group.visible = true;

    const dx = tx - x;
    const dz = tz - z;
    const len = Math.hypot(dx, dz) || 1;
    TMP_VEC_A.set(dx / len, 0, dz / len);
    slot.group.position.set((x + tx) * 0.5, 0.88, (z + tz) * 0.5);
    slot.group.quaternion.setFromUnitVectors(UP_AXIS, TMP_VEC_A);

    slot.outerMat.color.setHex(colorHex).multiplyScalar(2.3);
    slot.innerMat.color.setHex(0xffffff).multiplyScalar(2.6);

    const baseW = Math.max(0.32, width * 0.72);
    this.addTimed(
      slot.group,
      0.34,
      (u) => {
        const w = baseW * (1 - u * 0.65);
        slot!.outer.scale.set(w, len, w);
        slot!.inner.scale.set(w * 0.36, len, w * 0.36);
        slot!.outerMat.opacity = (1 - u) * 0.82;
        slot!.innerMat.opacity = 1 - u;
      },
      () => {
        slot!.group.visible = false;
        slot!.busy = false;
      },
      true
    );
  }

  /** Pooled thick 3D jagged lightning bolt (6 volumetric glowing cylinders) */
  spawnLightning(x: number, z: number, tx: number, tz: number, colorHex: number): void {
    let slot: PooledLightning | null = null;
    for (let i = 0; i < this.lightningPool.length; i++) {
      if (!this.lightningPool[i].busy) {
        slot = this.lightningPool[i];
        break;
      }
    }
    if (!slot) return;
    slot.busy = true;
    slot.group.visible = true;
    slot.mat.color.setHex(colorHex).lerp(TMP_WHITE, 0.35).multiplyScalar(2.8);

    const segCount = slot.segs.length;
    let prevX = x;
    let prevY = 1.0;
    let prevZ = z;

    for (let i = 0; i < segCount; i++) {
      const f = (i + 1) / segCount;
      const jitter = i === segCount - 1 ? 0 : 0.58;
      const nextX = x + (tx - x) * f + (Math.random() - 0.5) * jitter;
      const nextY = 0.98 + (i === segCount - 1 ? 0 : (Math.random() - 0.5) * 0.45);
      const nextZ = z + (tz - z) * f + (Math.random() - 0.5) * jitter;

      TMP_VEC_B.set(nextX - prevX, nextY - prevY, nextZ - prevZ);
      const segLen = TMP_VEC_B.length() || 0.01;
      TMP_VEC_C.copy(TMP_VEC_B).divideScalar(segLen);

      const segMesh = slot.segs[i];
      segMesh.position.set((prevX + nextX) * 0.5, (prevY + nextY) * 0.5, (prevZ + nextZ) * 0.5);
      segMesh.quaternion.setFromUnitVectors(UP_AXIS, TMP_VEC_C);
      segMesh.scale.set(0.14, segLen, 0.14);

      prevX = nextX;
      prevY = nextY;
      prevZ = nextZ;
    }

    this.addTimed(
      slot.group,
      0.24,
      (u) => {
        slot!.mat.opacity = 1 - u;
      },
      () => {
        slot!.group.visible = false;
        slot!.busy = false;
      },
      true
    );
  }

  /** Glowing animated showcase projectile orb */
  orb({ from, dir, speed = 10, dist = 6, color, radius = 0.2, onHit }: OrbParams): void {
    const g = new THREE.Group();
    const coreGeo = new THREE.SphereGeometry(radius, 16, 12);
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).lerp(TMP_WHITE, 0.35).multiplyScalar(2.6),
      toneMapped: false,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    const sp = halo(color, radius * 8, 0.95);
    g.add(core, sp);
    g.position.copy(from);

    const ndir = dir.clone().normalize();
    const dur = dist / speed;
    this.addTimed(
      g,
      dur,
      (u) => {
        g.position.copy(from).addScaledVector(ndir, dist * u);
        core.scale.setScalar(1 + Math.sin(u * 40) * 0.08);
        const p = g.position;
        this.emit(
          p.x + (Math.random() - 0.5) * 0.12,
          p.y + (Math.random() - 0.5) * 0.12,
          p.z + (Math.random() - 0.5) * 0.12,
          -ndir.x * 0.8 + (Math.random() - 0.5) * 0.6,
          0.3 + Math.random() * 0.6,
          -ndir.z * 0.8 + (Math.random() - 0.5) * 0.6,
          color,
          0.13 + Math.random() * 0.1,
          0.45 + Math.random() * 0.3,
          -0.5,
          1.0
        );
      },
      () => {
        coreGeo.dispose();
        coreMat.dispose();
        if (onHit) onHit(g.position.clone());
      }
    );
  }

  emitter(dur: number, fn: (u: number, dt: number) => void): void {
    this.addTimed(null, dur, fn);
  }

  handleSimEvent(ev: SimEvent): void {
    TMP_VEC_A.set(ev.x, 0.14, ev.z);
    switch (ev.type) {
      case 'slash': {
        const ang = ev.angle ?? 0;
        const r = Math.min(3.4, (ev.radius ?? 3.6) * 0.68);
        this.slash({
          pos: new THREE.Vector3(ev.x, 0.95, ev.z),
          rot: new THREE.Euler(-Math.PI / 2, 0, -ang + Math.PI / 2),
          radius: r,
          width: Math.max(0.38, r * 0.32),
          color: ev.colorHex,
          dur: 0.25,
          a0: -1.15,
          a1: 1.15,
        });
        this.burstXYZ(ev.x, 0.9, ev.z, ev.secondaryHex ?? ev.colorHex, 10, 3.6, {
          up: 0.4,
          life: 0.42,
        });
        break;
      }
      case 'ring':
        this.ring(TMP_VEC_A, ev.colorHex, 0.3, ev.radius ?? 3.5, 0.5);
        if (ev.secondaryHex) {
          this.ring(TMP_VEC_A, ev.secondaryHex, 0.2, (ev.radius ?? 3.5) * 0.72, 0.4);
        }
        break;
      case 'nova':
        // Sunbreak already draws its damage boundary in the signature event.
        if (ev.abilityId === 'sig_sunbreak') break;
        this.ring(TMP_VEC_A, ev.colorHex, 0.35, ev.radius ?? 5.5, 0.58);
        this.groundLight(ev.x, ev.z, ev.colorHex, (ev.radius ?? 5.5) * 0.9, 0.42, 0.55);
        this.flash(new THREE.Vector3(ev.x, 0.9, ev.z), ev.colorHex, 2.5, 0.36);
        this.burstXYZ(ev.x, 0.8, ev.z, ev.colorHex, 28, 4.6, {
          up: 0.7,
          grav: 5,
          life: 0.68,
          size: 0.18,
        });
        if (ev.secondaryHex) {
          this.ring(TMP_VEC_A, ev.secondaryHex, 0.2, (ev.radius ?? 5.5) * 0.72, 0.45);
          this.burstXYZ(ev.x, 0.9, ev.z, ev.secondaryHex, 16, 3.8, {
            up: 0.6,
            grav: 4,
            life: 0.55,
            size: 0.15,
          });
        }
        break;
      case 'meteor_impact':
        this.ring(TMP_VEC_A, ev.colorHex, 0.4, ev.radius ?? 4.6, 0.62);
        this.ring(TMP_VEC_A, ev.secondaryHex ?? 0xffe08a, 0.2, (ev.radius ?? 4.6) * 0.68, 0.48);
        this.groundLight(ev.x, ev.z, ev.colorHex, (ev.radius ?? 4.6) * 1.15, 0.52, 0.72);
        this.beam(TMP_VEC_A, ev.colorHex, 6.2, Math.min(1.6, (ev.radius ?? 4.2) * 0.26), 0.52);
        this.flash(new THREE.Vector3(ev.x, 1.0, ev.z), ev.colorHex, 3.8, 0.42);
        this.burstXYZ(ev.x, 0.5, ev.z, ev.colorHex, 42, 6.2, {
          up: 1.0,
          grav: 6.5,
          life: 0.8,
          size: 0.22,
        });
        this.burstXYZ(ev.x, 0.6, ev.z, ev.secondaryHex ?? 0xffe48a, 20, 4.4, {
          up: 0.9,
          grav: 4.5,
          life: 0.68,
          size: 0.16,
        });
        break;
      case 'shrine_activate':
        this.ring(TMP_VEC_A, ev.colorHex, 0.5, 11.0, 0.85);
        this.ring(TMP_VEC_A, 0xffffff, 0.3, 6.5, 0.62);
        this.groundLight(ev.x, ev.z, ev.colorHex, 9.0, 0.72, 0.75);
        this.beam(TMP_VEC_A, ev.colorHex, 10.5, 1.0, 0.9);
        this.flash(new THREE.Vector3(ev.x, 1.5, ev.z), ev.colorHex, 4.8, 0.6);
        this.burstXYZ(ev.x, 1.0, ev.z, ev.colorHex, 64, 6.5, {
          up: 1.25,
          grav: 2.5,
          life: 1.05,
          size: 0.22,
        });
        break;
      case 'beam':
        this.spawnGroundBeam(ev.x, ev.z, ev.tx ?? ev.x, ev.tz ?? ev.z, ev.radius ?? 1.2, ev.colorHex);
        this.ring(new THREE.Vector3(ev.tx ?? ev.x, 0.16, ev.tz ?? ev.z), ev.colorHex, 0.2, 1.8, 0.3);
        if (ev.secondaryHex) {
          this.burstXYZ(ev.tx ?? ev.x, 0.85, ev.tz ?? ev.z, ev.secondaryHex, 10, 3.2, {
            up: 0.4,
            life: 0.4,
          });
        }
        break;
      case 'lightning':
        this.spawnLightning(ev.x, ev.z, ev.tx ?? ev.x, ev.tz ?? ev.z, ev.colorHex);
        this.flash(new THREE.Vector3(ev.tx ?? ev.x, 0.95, ev.tz ?? ev.z), ev.colorHex, 1.4, 0.2);
        this.burstXYZ(ev.tx ?? ev.x, 0.9, ev.tz ?? ev.z, ev.secondaryHex ?? ev.colorHex, 8, 3.4, {
          up: 0.5,
          life: 0.38,
        });
        break;
      case 'hit':
        if (ev.value && ev.value > 0) {
          this.spawnDamageNumber(ev.x, ev.z, Math.round(ev.value), ev.colorHex, Boolean(ev.crit));
        }
        this.burstXYZ(ev.x, 0.75, ev.z, ev.colorHex, ev.crit ? 10 : 5, ev.crit ? 3.8 : 2.5, {
          up: 0.5,
          grav: 5,
          life: 0.38,
          size: ev.crit ? 0.16 : 0.12,
        });
        break;
      case 'kill':
        this.flash(new THREE.Vector3(ev.x, 0.65, ev.z), ev.colorHex, 1.45, 0.26);
        this.groundLight(ev.x, ev.z, ev.colorHex, 2.2 + (ev.radius ?? 1) * 0.6, 0.3, 0.42);
        this.burstXYZ(ev.x, 0.65, ev.z, ev.colorHex, 14, 3.5, {
          up: 0.8,
          grav: 5.5,
          life: 0.58,
          size: 0.15,
        });
        // Warm Maghrebi desert sand-dissolve grain puff
        this.burstXYZ(ev.x, 0.55, ev.z, 0xe4ad70, 12, 2.3, {
          up: 0.65,
          grav: 2.2,
          life: 0.75,
          size: 0.13,
        });
        break;
      case 'dash':
        this.ring(TMP_VEC_A, ev.colorHex, 0.2, 2.0, 0.34);
        this.burstXYZ(ev.x, 0.6, ev.z, ev.colorHex, 16, 3.2, {
          up: 0.3,
          grav: 1.5,
          life: 0.42,
        });
        break;
      case 'signature':
        if (ev.abilityId === 'sig_sunbreak') {
          this.ring(TMP_VEC_A, ev.colorHex, 0.40, ev.radius ?? 8.5, 0.46);
          this.groundLight(ev.x, ev.z, ev.colorHex, 4.2, 0.28, 0.26);
          this.burstXYZ(ev.x, 0.20, ev.z, 0xffb96b, 22, 5.0, { up: 0.35, grav: 5, life: 0.38 });
          break;
        }

        this.ring(TMP_VEC_A, ev.colorHex, 0.35, Math.min(8.8, ev.radius ?? 7.5), 0.62);
        this.ring(TMP_VEC_A, 0xffffff, 0.2, Math.min(5.2, (ev.radius ?? 7.5) * 0.55), 0.42);
        this.groundLight(ev.x, ev.z, ev.colorHex, Math.min(8.5, ev.radius ?? 6.8), 0.52, 0.72);
        this.beam(TMP_VEC_A, ev.colorHex, 5.2, 0.62, 0.54);
        this.flash(new THREE.Vector3(ev.x, 1.1, ev.z), ev.colorHex, 3.2, 0.42);
        this.burstXYZ(ev.x, 0.8, ev.z, ev.colorHex, 42, 4.8, {
          up: 0.9,
          grav: 4,
          life: 0.8,
          size: 0.18,
        });
        break;
      case 'fusion':
        this.ring(TMP_VEC_A, ev.colorHex, 0.4, 10.5, 0.78);
        this.ring(TMP_VEC_A, ev.secondaryHex ?? 0xffffff, 0.25, 7.5, 0.62);
        this.groundLight(ev.x, ev.z, ev.colorHex, 9.5, 0.68, 0.78);
        this.beam(TMP_VEC_A, ev.colorHex, 7.6, 0.9, 0.72);
        this.flash(new THREE.Vector3(ev.x, 1.3, ev.z), ev.colorHex, 4.2, 0.55);
        this.burstXYZ(ev.x, 1.0, ev.z, ev.colorHex, 52, 5.8, {
          up: 1.1,
          grav: 3,
          life: 0.9,
          size: 0.2,
        });
        this.burstXYZ(ev.x, 1.0, ev.z, ev.secondaryHex ?? 0xffffff, 30, 4.4, {
          up: 0.9,
          grav: 3,
          life: 0.8,
          size: 0.18,
        });
        break;
      case 'boss_spawn':
        this.ring(TMP_VEC_A, ev.colorHex, 0.6, 11.5, 0.88);
        this.groundLight(ev.x, ev.z, ev.colorHex, 9.5, 0.72, 0.72);
        this.beam(TMP_VEC_A, ev.colorHex, 11.0, 1.2, 0.85);
        this.burstXYZ(ev.x, 1.0, ev.z, ev.colorHex, 46, 5.6, {
          up: 1.1,
          grav: 3,
          life: 0.95,
          size: 0.22,
        });
        break;
      case 'level_up':
        this.ring(TMP_VEC_A, 0xffc247, 0.3, 6.4, 0.6);
        this.groundLight(ev.x, ev.z, 0xffc247, 5.8, 0.5, 0.6);
        this.beam(TMP_VEC_A, 0xffc247, 6.5, 0.65, 0.62);
        this.burstXYZ(ev.x, 1.0, ev.z, 0xffc247, 30, 4.4, {
          up: 1.1,
          grav: 2,
          life: 0.76,
          size: 0.18,
        });
        break;
      case 'player_hit':
        this.ring(TMP_VEC_A, 0xff4c5b, 0.25, 2.6, 0.34);
        this.groundLight(ev.x, ev.z, 0xff4c5b, 3.2, 0.28, 0.48);
        this.burstXYZ(ev.x, 0.9, ev.z, 0xff4c5b, 14, 3.5, {
          up: 0.5,
          grav: 5,
          life: 0.42,
        });
        break;
      case 'xp_pickup':
        this.burstXYZ(ev.x, 0.5, ev.z, 0x3de6ff, 4, 2.0, {
          up: 0.8,
          grav: 1,
          life: 0.32,
          size: 0.11,
        });
        break;
      case 'gold_pickup':
        this.burstXYZ(ev.x, 0.5, ev.z, 0xffc247, 6, 2.4, {
          up: 0.9,
          grav: 2,
          life: 0.38,
          size: 0.13,
        });
        break;
      default:
        break;
    }
  }

  syncWorldEntities(
    projectiles: ProjectileSim[],
    zones: ZoneSim[],
    orbits: OrbitBladeVisual[],
    pickups: PickupSim[],
    meteors: MeteorSim[],
    vortices: VortexSim[],
    summons: SummonSim[],
    time: number
  ): void {
    // 1. Stylized 3D Projectiles per visualStyle
    for (let i = 0; i < this.projPool.length; i++) {
      const slot = this.projPool[i];
      if (i < projectiles.length) {
        const p = projectiles[i];
        slot.group.visible = true;
        slot.group.position.set(p.x, 0.92, p.z);

        const targetStyle: ProjectileVisualStyle = p.fromEnemy ? 'enemy_orb' : p.visualStyle ?? 'orb';
        if (slot.style !== targetStyle) {
          slot.style = targetStyle;
          slot.core.geometry = this.projGeos[targetStyle];
        }

        const heading = Math.atan2(p.vx, p.vz);
        if (targetStyle === 'boomerang' || targetStyle === 'star') {
          slot.group.rotation.set(0, time * 14 + p.id, 0);
        } else {
          slot.group.rotation.set(0, heading, 0);
        }

        const s = Math.max(0.7, p.radius * (p.isFusion ? 1.45 : 1.2));
        slot.group.scale.setScalar(s * (1 + Math.sin(time * 22 + i) * 0.06));
        const colHex = p.fromEnemy ? 0xff4949 : p.colorHex;
        slot.coreMat.color.setHex(colHex).lerp(TMP_WHITE, 0.14).multiplyScalar(1.65);
        slot.halo.material.color.setHex(colHex).multiplyScalar(1.55);

        // Emit crisp trailing sparks for high-impact projectile styles
        if (
          !p.fromEnemy &&
          (p.isFusion || targetStyle === 'comet' || targetStyle === 'boomerang' || targetStyle === 'spear') &&
          Math.random() < 0.32
        ) {
          this.emit(
            p.x + (Math.random() - 0.5) * 0.2,
            0.9,
            p.z + (Math.random() - 0.5) * 0.2,
            -p.vx * 0.08,
            0.4 + Math.random() * 0.5,
            -p.vz * 0.08,
            p.secondaryHex ?? colHex,
            0.12,
            0.28,
            0.5,
            1.4,
            1.8
          );
        }
      } else {
        slot.group.visible = false;
      }
    }

    // 2. Patterned Elemental Ground Zones
    for (let i = 0; i < this.zonePool.length; i++) {
      const slot = this.zonePool[i];
      if (i < zones.length) {
        const z = zones[i];
        slot.mesh.visible = true;
        slot.mesh.position.set(z.x, 0.09 + i * 0.003, z.z);
        const pulse = 1 + Math.sin(time * 6 + i) * 0.04;
        slot.mesh.scale.setScalar(z.radius * pulse);
        slot.mesh.rotation.z = time * (z.isFusion ? 1.4 : 0.55) * (i % 2 === 0 ? 1 : -1);

        const desiredTex =
          z.element === 'fire' || z.element === 'sun'
            ? this.zoneTexFire
            : z.element === 'nature'
            ? this.zoneTexNature
            : this.zoneTexArcane;
        if (slot.mat.map !== desiredTex) {
          slot.mat.map = desiredTex;
          slot.mat.needsUpdate = true;
        }
        slot.mat.color.setHex(z.colorHex).multiplyScalar(1.85);
        slot.mat.opacity = Math.min(0.78, (z.duration / Math.max(0.5, z.maxDuration)) * 0.9);
      } else {
        slot.mesh.visible = false;
      }
    }

    // 3. Orbiting Zellige Chakram Blades
    for (let i = 0; i < this.orbitPool.length; i++) {
      const slot = this.orbitPool[i];
      if (i < orbits.length) {
        const o = orbits[i];
        slot.group.visible = true;
        slot.group.position.set(o.x, 0.95, o.z);
        slot.group.rotation.set(Math.PI / 2, 0, time * 7.5 + o.angle);
        slot.group.scale.setScalar(o.isFusion ? 1.42 : 0.96);
        slot.coreMat.color.setHex(o.colorHex).lerp(TMP_WHITE, 0.22).multiplyScalar(1.75);
        slot.glowHalo.material.color.setHex(o.colorHex).multiplyScalar(1.35);
      } else {
        slot.group.visible = false;
      }
    }

    // 4. Falling 3D Meteors + Warning Reticles
    for (let i = 0; i < this.meteorPool.length; i++) {
      const slot = this.meteorPool[i];
      if (i < meteors.length) {
        const m = meteors[i];
        slot.group.visible = true;
        const progress = Math.max(0, Math.min(1, 1 - m.fallTimer / Math.max(0.05, m.maxFallTime)));
        const eased = progress * progress;

        slot.targetRing.position.set(m.x, 0.1, m.z);
        slot.targetRing.scale.setScalar(m.radius);
        slot.targetRingMat.color.setHex(m.colorHex).multiplyScalar(2.0);
        slot.targetRingMat.opacity = 0.45 + progress * 0.5;

        slot.targetFill.position.set(m.x, 0.08, m.z);
        slot.targetFill.scale.setScalar(Math.max(0.08, m.radius * progress));
        slot.targetFillMat.color.setHex(m.colorHex).multiplyScalar(1.5);
        slot.targetFillMat.opacity = 0.18 + progress * 0.34;

        const rx = m.startX + (m.x - m.startX) * eased;
        const rz = m.startZ + (m.z - m.startZ) * eased;
        const ry = (1 - eased) * 20.5 + 0.6;
        slot.rock.position.set(rx, ry, rz);
        slot.rock.rotation.set(time * 6 + i, time * 4, 0);
        slot.rock.scale.setScalar(m.isFusion ? 1.55 : 1.1);
        slot.rockMat.color.setHex(m.colorHex).lerp(TMP_WHITE, 0.18).multiplyScalar(1.75);
        slot.rockHalo.material.color.setHex(m.colorHex).multiplyScalar(1.65);

        if (Math.random() < 0.55) {
          this.emit(
            rx + (Math.random() - 0.5) * 0.4,
            ry,
            rz + (Math.random() - 0.5) * 0.4,
            (Math.random() - 0.5) * 1.4,
            2.2,
            (Math.random() - 0.5) * 1.4,
            m.secondaryHex ?? m.colorHex,
            0.22,
            0.35,
            0,
            1.2,
            2.1
          );
        }
      } else {
        slot.group.visible = false;
      }
    }

    // 5. 3D Swirling Vortex / Singularity Funnels
    for (let i = 0; i < this.vortexPool.length; i++) {
      const slot = this.vortexPool[i];
      if (i < vortices.length) {
        const v = vortices[i];
        slot.group.visible = true;
        slot.group.position.set(v.x, 0, v.z);
        const fade = Math.min(1, v.duration / 0.5);
        const rScale = v.radius * 0.46;

        slot.cone.rotation.y = time * 6.5;
        slot.cone.scale.set(rScale, 1 + Math.sin(time * 5 + i) * 0.08, rScale);
        slot.coneMat.color.setHex(v.colorHex).multiplyScalar(1.85);
        slot.coneMat.opacity = 0.28 * fade;

        for (let r = 0; r < slot.rings.length; r++) {
          const ring = slot.rings[r];
          const frac = (r + 1) / 3;
          ring.scale.setScalar(v.radius * (0.38 + frac * 0.58) * (1 + Math.sin(time * 8 + r) * 0.06));
          ring.rotation.z = time * (5 + r * 2.5) * (r % 2 === 0 ? 1 : -1);
          slot.ringMats[r].color.setHex(r === 1 && v.secondaryHex ? v.secondaryHex : v.colorHex).multiplyScalar(2.0);
          slot.ringMats[r].opacity = 0.62 * fade;
        }

        if (Math.random() < 0.45) {
          const a = time * 9 + Math.random() * Math.PI * 2;
          const dist = (0.3 + Math.random() * 0.7) * v.radius;
          this.emit(
            v.x + Math.cos(a) * dist,
            0.25 + Math.random() * 1.4,
            v.z + Math.sin(a) * dist,
            -Math.sin(a) * 4.5 - Math.cos(a) * 1.8,
            1.4,
            Math.cos(a) * 4.5 - Math.sin(a) * 1.8,
            v.secondaryHex ?? v.colorHex,
            0.14,
            0.42,
            0,
            0.8,
            1.9
          );
        }
      } else {
        slot.group.visible = false;
      }
    }

    // 6. 3D Autonomous Allied Summons (Obelisks / Sentinels / Turrets)
    for (let i = 0; i < this.summonPool.length; i++) {
      const slot = this.summonPool[i];
      if (i < summons.length) {
        const sm = summons[i];
        slot.group.visible = true;
        slot.group.position.set(sm.x, 0, sm.z);
        const pop = Math.min(1, (sm.maxDuration - sm.duration) / 0.25);
        const fade = Math.min(1, sm.duration / 0.4);
        slot.group.scale.setScalar((sm.isFusion ? 1.28 : 1.0) * Math.min(pop, fade));

        slot.crystal.position.y = 1.55 + Math.sin(time * 4.2 + sm.id) * 0.14;
        slot.crystal.rotation.y = time * 3.8 + sm.id;
        slot.crystalMat.color.setHex(sm.colorHex).lerp(TMP_WHITE, 0.25).multiplyScalar(2.4);
        slot.orbHalo.position.y = slot.crystal.position.y;
        slot.orbHalo.material.color.setHex(sm.colorHex).multiplyScalar(1.6);

        slot.baseRing.rotation.z = time * 1.4;
        slot.baseRingMat.color.setHex(sm.secondaryHex ?? sm.colorHex).multiplyScalar(1.7);
      } else {
        slot.group.visible = false;
      }
    }

    // 7. Instanced Pickups (XP gems, gold, lotus heals, fusion catalysts — 1 draw call total)
    const pkCount = Math.min(pickups.length, MAX_PICKUPS);
    this.pickupMesh.count = pkCount;
    this.pickupMesh.visible = pkCount > 0;
    if (pkCount > 0) {
      for (let i = 0; i < pkCount; i++) {
        const pk = pickups[i];
        const bob = 0.45 + Math.sin(time * 5 + pk.id) * 0.14;
        TMP_VEC_A.set(pk.x, bob, pk.z);
        TMP_QUAT.setFromAxisAngle(UP_AXIS, time * 3.5 + pk.id);
        if (pk.kind === 'xp') {
          TMP_SCALE.set(0.75, 1.35, 0.75);
          TMP_COLOR.setHex(0x3de6ff).multiplyScalar(2.0);
        } else if (pk.kind === 'gold') {
          TMP_SCALE.set(0.95, 0.95, 0.42);
          TMP_COLOR.setHex(0xffc247).multiplyScalar(2.1);
        } else if (pk.kind === 'heal') {
          TMP_SCALE.set(1.12, 1.12, 1.12);
          TMP_COLOR.setHex(0x7be08a).multiplyScalar(2.1);
        } else {
          TMP_SCALE.set(1.65, 1.65, 1.65);
          TMP_COLOR.setHex(0xff5fa8).multiplyScalar(2.4);
        }
        TMP_MAT4.compose(TMP_VEC_A, TMP_QUAT, TMP_SCALE);
        this.pickupMesh.setMatrixAt(i, TMP_MAT4);
        this.pickupMesh.setColorAt(i, TMP_COLOR);
      }
      this.pickupMesh.instanceMatrix.needsUpdate = true;
      if (this.pickupMesh.instanceColor) {
        this.pickupMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) continue;
      dirty = true;
      this.life[i] -= dt;
      const i3 = i * 3;
      if (this.life[i] <= 0) {
        this.alpha[i] = 0;
        this.size[i] = 0;
        continue;
      }
      const damp = Math.exp(-this.drag[i] * dt);
      this.vel[i3] *= damp;
      this.vel[i3 + 1] = this.vel[i3 + 1] * damp - this.grav[i] * dt;
      this.vel[i3 + 2] *= damp;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      if (this.pos[i3 + 1] < 0.05) {
        this.pos[i3 + 1] = 0.05;
        this.vel[i3 + 1] *= -0.35;
      }
      const ratio = this.life[i] / this.max[i];
      this.alpha[i] = Math.min(1, ratio * 2.2);
      this.age[i] = Math.min(1, Math.max(0, 1 - ratio));
      this.size[i] = this.s0[i] * (0.35 + 0.65 * ratio);
    }

    if (dirty) {
      const attrs = this.points.geometry.attributes;
      (attrs.position as THREE.BufferAttribute).needsUpdate = true;
      (attrs.aColor as THREE.BufferAttribute).needsUpdate = true;
      (attrs.aSize as THREE.BufferAttribute).needsUpdate = true;
      (attrs.aAlpha as THREE.BufferAttribute).needsUpdate = true;
      (attrs.aAge as THREE.BufferAttribute).needsUpdate = true;
    }

    // Update pooled 3D floating damage numbers (elastic pop + radial arc + smooth fade)
    if (this.activeDmgCount > 0) {
      let aliveCount = 0;
      for (let i = 0; i < this.dmgNumPool.length; i++) {
        const d = this.dmgNumPool[i];
        if (!d.active) continue;
        d.age += dt;
        const u = d.age / d.dur;
        if (u >= 1) {
          d.active = false;
          d.sprite.visible = false;
          continue;
        }
        aliveCount++;
        const damp = Math.exp(-3.4 * dt);
        d.vx *= damp;
        d.vz *= damp;
        d.vy -= 7.8 * dt;
        d.x += d.vx * dt;
        d.y = Math.max(0.6, d.y + d.vy * dt);
        d.z += d.vz * dt;
        d.sprite.position.set(d.x, d.y, d.z);

        // Elastic overshoot on birth (0..0.18), steady hold, crisp fade out (>0.62)
        const popScale =
          u < 0.18
            ? 0.55 + Math.sin((u / 0.18) * (Math.PI * 0.68)) * (d.isCrit ? 0.85 : 0.62)
            : u < 0.34
            ? 1.0 + (1 - (u - 0.18) / 0.16) * (d.isCrit ? 0.25 : 0.1)
            : 1.0 - Math.max(0, (u - 0.68) / 0.32) * 0.22;
        const sx = d.baseScale * popScale;
        d.sprite.scale.set(sx, sx * 0.5, 1);
        d.sprite.material.opacity = u < 0.64 ? 1 : Math.pow(1 - (u - 0.64) / 0.36, 1.3);
      }
      this.activeDmgCount = aliveCount;
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      const u = Math.min(it.t / it.dur, 1);
      it.fn(u, dt);
      if (u >= 1) {
        if (it.obj && !it.pooled) {
          this.group.remove(it.obj);
          it.obj.traverse((child) => {
            const mat = (child as THREE.Mesh).material;
            if (mat && !Array.isArray(mat) && mat.dispose) mat.dispose();
          });
        }
        if (it.onEnd) it.onEnd();
        this.items.splice(i, 1);
      }
    }
  }

  clearDynamic(): void {
    for (const m of this.projPool) m.group.visible = false;
    for (const m of this.zonePool) m.mesh.visible = false;
    for (const m of this.orbitPool) m.group.visible = false;
    this.pickupMesh.count = 0;
    this.pickupMesh.visible = false;
    for (const m of this.meteorPool) m.group.visible = false;
    for (const m of this.vortexPool) m.group.visible = false;
    for (const m of this.summonPool) m.group.visible = false;
    for (const g of this.groundLightPool) {
      g.mesh.visible = false;
      g.busy = false;
    }
    for (const d of this.dmgNumPool) {
      d.active = false;
      d.sprite.visible = false;
    }
    this.activeDmgCount = 0;
  }
}
