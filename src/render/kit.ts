import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// 4-band stylized cel ramp: rich readable shadow -> warm midtone -> bright lit -> crisp highlight
const TOON_RAMP: THREE.DataTexture = (() => {
  const bands = new Uint8Array([96, 170, 226, 255]);
  const tex = new THREE.DataTexture(bands, bands.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
})();

// Deep twilight-plum ink (richer & less muddy than pure black)
const INK_COLOR = new THREE.Color(0x160a24);
const outlineMatCache = new Map<number, THREE.ShaderMaterial>();
const weldedGeoCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const primitiveGeoCache = new Map<string, THREE.BufferGeometry>();
const toonMatCache = new Map<string, THREE.MeshToonMaterial>();
const glowMatCache = new Map<string, THREE.MeshBasicMaterial>();
const basicMatCache = new Map<number, THREE.MeshBasicMaterial>();

function memoGeo<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  const cached = primitiveGeoCache.get(key);
  if (cached) return cached as T;
  const g = create();
  primitiveGeoCache.set(key, g);
  return g;
}

export function getOutlineMaterial(thickness: number): THREE.ShaderMaterial {
  // Quantize into 3 shared tiers so static batching merges outlines into 1 draw call per bone/entity
  const tier = thickness <= 0.017 ? 0.015 : thickness <= 0.024 ? 0.021 : 0.028;
  const key = Math.round(tier * 1000);
  let mat = outlineMatCache.get(key);
  if (!mat) {
    mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      fog: false,
      uniforms: {
        uThick: { value: tier },
        uColor: { value: INK_COLOR },
      },
      vertexShader: `
        uniform float uThick;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vec3 n = normalize(normalMatrix * normal);
          // Subtle distance clamp keeps outlines crisp up close and readable from top-down camera
          float distScale = clamp(length(mv.xyz) * 0.095, 0.72, 1.32);
          mv.xyz += n * (uThick * distScale);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        void main() {
          gl_FragColor = vec4(uColor, 1.0);
        }
      `,
    });
    outlineMatCache.set(key, mat);
  }
  return mat;
}

/**
 * Welds duplicate vertices before averaging vertex normals so inverted-hull
 * ink outlines wrap smoothly around rounded boxes, cylinders, and cones with
 * zero split-edge cracks. Cached per shared geometry instance.
 */
export function getWeldedGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
  let welded = weldedGeoCache.get(source);
  if (!welded) {
    const clone = source.clone();
    clone.deleteAttribute('normal');
    clone.deleteAttribute('uv');
    welded = mergeVertices(clone, 0.001);
    welded.computeVertexNormals();
    clone.dispose();
    weldedGeoCache.set(source, welded);
  }
  return welded;
}

/**
 * Stylized cel shader enhancement injected into MeshToonMaterial:
 * - Warm sunset-lit / cool-plum shadow color harmony
 * - Material-aware crisp cel specular band (matte cloth/skin vs gleaming brass/gold/steel!)
 * - Crisp Fresnel silhouette rim light
 * Single shared customProgramCacheKey guarantees 1 compiled shader program across all meshes.
 */
function injectToonShader(
  mat: THREE.MeshToonMaterial,
  rimHex: number,
  rimAmt: number,
  specAmt: number,
  specPow: number
): void {
  mat.customProgramCacheKey = () => 'ember-toon-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRim = { value: new THREE.Color(rimHex) };
    shader.uniforms.uRimAmt = { value: rimAmt };
    shader.uniforms.uSpecAmt = { value: specAmt };
    shader.uniforms.uSpecPow = { value: specPow };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uRim;
uniform float uRimAmt;
uniform float uSpecAmt;
uniform float uSpecPow;`
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 nrm = normalize(vNormal);
         vec3 viewDir = normalize(vViewPosition);
         // Crisp stylized Fresnel rim
         float rimF = pow(1.0 - saturate(dot(nrm, viewDir)), 2.85);
         outgoingLight += uRim * rimF * uRimAmt;
         // Stylized cel specular band for brass, gold, steel, lacquer & gems
         if (uSpecAmt > 0.01) {
           vec3 keyDir = normalize(vec3(0.38, 0.72, 0.58));
           vec3 halfDir = normalize(keyDir + viewDir);
           float specRaw = pow(saturate(dot(nrm, halfDir)), uSpecPow);
           float specBand = smoothstep(0.36, 0.56, specRaw);
           vec3 specCol = mix(vec3(1.0, 0.96, 0.88), uRim, 0.35);
           outgoingLight += specCol * specBand * uSpecAmt * 0.52;
         }
         #include <opaque_fragment>`
      );
  };
}

export interface PartOptions {
  emissive?: number;
  ei?: number;
  rim?: number;
  rimAmt?: number;
  ink?: number;
  /** Cel specular sheen strength: 0 = matte cloth/skin, 0.45 = leather/stone, 0.95 = gold/steel/brass */
  specAmt?: number;
  /** Cel specular tightness (higher = sharper metallic glint) */
  specPow?: number;
  uniqueMat?: boolean;
}

export function getSharedToonMaterial(
  color: number | THREE.Color,
  opts: PartOptions = {}
): THREE.MeshToonMaterial {
  const colHex = typeof color === 'number' ? color : color.getHex();
  const emHex = opts.emissive ?? 0x000000;
  const ei = opts.ei ?? 1;
  const rimHex = opts.rim ?? 0xffe4b8;
  const rimAmt = (opts.rimAmt ?? 0.55) * 0.58;
  const specAmt = opts.specAmt ?? 0.0;
  const specPow = opts.specPow ?? 26.0;

  if (!opts.uniqueMat) {
    const key = `${colHex}_${emHex}_${Math.round(ei * 100)}_${rimHex}_${Math.round(rimAmt * 100)}_${Math.round(specAmt * 100)}_${Math.round(specPow)}`;
    const cached = toonMatCache.get(key);
    if (cached) return cached;

    const mat = new THREE.MeshToonMaterial({
      color: colHex,
      gradientMap: TOON_RAMP,
      emissive: emHex,
      emissiveIntensity: ei,
    });
    injectToonShader(mat, rimHex, rimAmt, specAmt, specPow);
    toonMatCache.set(key, mat);
    return mat;
  }

  const mat = new THREE.MeshToonMaterial({
    color: colHex,
    gradientMap: TOON_RAMP,
    emissive: emHex,
    emissiveIntensity: ei,
  });
  injectToonShader(mat, rimHex, rimAmt, specAmt, specPow);
  return mat;
}

export function part(
  geometry: THREE.BufferGeometry,
  color: number | THREE.Color,
  opts: PartOptions = {}
): THREE.Mesh {
  const mat = getSharedToonMaterial(color, opts);
  const mesh = new THREE.Mesh(geometry, mat);
  const ink = opts.ink ?? 0.021;
  if (ink > 0) {
    const hull = new THREE.Mesh(getWeldedGeometry(geometry), getOutlineMaterial(ink));
    hull.userData.ink = true;
    mesh.add(hull);
  }
  return mesh;
}

export function glow(
  geometry: THREE.BufferGeometry,
  color: number | THREE.Color,
  boost = 2.0,
  uniqueMat = false
): THREE.Mesh {
  const colHex = typeof color === 'number' ? color : color.getHex();
  let mat: THREE.MeshBasicMaterial;
  if (!uniqueMat) {
    const key = `${colHex}_${Math.round(boost * 100)}`;
    const cached = glowMatCache.get(key);
    if (cached) {
      mat = cached;
    } else {
      mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colHex).multiplyScalar(boost),
        toneMapped: false,
      });
      glowMatCache.set(key, mat);
    }
  } else {
    mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colHex).multiplyScalar(boost),
      toneMapped: false,
    });
  }
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.userData.glow = true;
  return mesh;
}

function getBasicMat(colorHex: number): THREE.MeshBasicMaterial {
  let mat = basicMatCache.get(colorHex);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color: colorHex });
    basicMatCache.set(colorHex, mat);
  }
  return mat;
}

let cachedHaloTex: THREE.CanvasTexture | null = null;

export function getHaloTexture(): THREE.CanvasTexture {
  if (!cachedHaloTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.52)');
    grad.addColorStop(0.65, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    cachedHaloTex = new THREE.CanvasTexture(canvas);
    cachedHaloTex.colorSpace = THREE.SRGBColorSpace;
  }
  return cachedHaloTex;
}

export function halo(color: number | THREE.Color, size = 1, opacity = 0.85): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: getHaloTexture(),
    color: new THREE.Color(color).multiplyScalar(1.5),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.setScalar(size);
  return sprite;
}

let cachedShadowTex: THREE.CanvasTexture | null = null;
const shadowMatCache = new Map<number, THREE.MeshBasicMaterial>();
const UNIT_PLANE_GEO = new THREE.PlaneGeometry(2, 2);

export function contactShadow(radius = 0.7, opacity = 0.55): THREE.Mesh {
  if (!cachedShadowTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(18,7,28,0.72)');
    grad.addColorStop(0.55, 'rgba(18,7,28,0.3)');
    grad.addColorStop(1, 'rgba(18,7,28,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    cachedShadowTex = new THREE.CanvasTexture(canvas);
  }
  const opKey = Math.round(opacity * 100);
  let mat = shadowMatCache.get(opKey);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      map: cachedShadowTex,
      transparent: true,
      opacity,
      depthWrite: false,
      fog: false,
    });
    shadowMatCache.set(opKey, mat);
  }
  const mesh = new THREE.Mesh(UNIT_PLANE_GEO, mat);
  mesh.scale.set(radius, radius, 1);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.026;
  return mesh;
}

const q = (n: number) => Math.round(n * 1000);

/** Memoized smooth geometry builders balanced for locked mobile 60 FPS */
export const geo = {
  sph: (r: number, w = 18, h = 12) =>
    memoGeo(`sph_${q(r)}_${w}_${h}`, () => new THREE.SphereGeometry(r, w, h)),
  cap: (r: number, len: number, radial = 14) =>
    memoGeo(`cap_${q(r)}_${q(len)}_${radial}`, () => new THREE.CapsuleGeometry(r, len, 4, radial)),
  cyl: (rt: number, rb: number, h: number, radial = 16) =>
    memoGeo(`cyl_${q(rt)}_${q(rb)}_${q(h)}_${radial}`, () => new THREE.CylinderGeometry(rt, rb, h, radial, 1)),
  cone: (r: number, h: number, radial = 16) =>
    memoGeo(`cone_${q(r)}_${q(h)}_${radial}`, () => new THREE.ConeGeometry(r, h, radial, 1)),
  box: (w: number, h: number, d: number, radius = 0.05) =>
    memoGeo(`box_${q(w)}_${q(h)}_${q(d)}_${q(radius)}`, () => new RoundedBoxGeometry(w, h, d, 2, radius)),
  tor: (r: number, tube: number, arc = Math.PI * 2) =>
    memoGeo(`tor_${q(r)}_${q(tube)}_${q(arc)}`, () => new THREE.TorusGeometry(r, tube, 9, 24, arc)),
  dome: (r: number, frac = 0.55) =>
    memoGeo(
      `dome_${q(r)}_${q(frac)}`,
      () => new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, Math.PI * frac)
    ),
  oct: (r: number) => memoGeo(`oct_${q(r)}`, () => new THREE.OctahedronGeometry(r, 0)),
};

/**
 * Smooth sculpted LatheGeometry from [radius, y] profile pairs.
 * Used for seamless flared kaftans, layered robes, Djinn vapor tails, fluted pillars, lamps & greaves.
 */
export function latheProfile(
  key: string,
  pts: Array<[number, number]>,
  radial = 28
): THREE.LatheGeometry {
  return memoGeo(`lathe_${key}_${radial}`, () => {
    const vecs = pts.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
    const g = new THREE.LatheGeometry(vecs, radial);
    g.computeVertexNormals();
    return g;
  });
}

/**
 * Seamless smoothly curved wizard hat / assassin cowl cone — ZERO harsh seam between base and tip!
 */
export function bentConeGeo(
  baseR = 0.44,
  height = 1.12,
  bendX = 0.24,
  bendZ = -0.32,
  radial = 28,
  heightSegs = 14
): THREE.BufferGeometry {
  return memoGeo(
    `bentcone_${q(baseR)}_${q(height)}_${q(bendX)}_${q(bendZ)}_${radial}_${heightSegs}`,
    () => {
      const g = new THREE.ConeGeometry(baseR, height, radial, heightSegs, false);
      g.translate(0, height * 0.5, 0);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const t = clamp(y / height, 0, 1);
        const curve = t * t * (0.65 + 0.35 * t);
        // Subtle organic pinch near mid-crown
        const pinch = 1.0 - Math.sin(t * Math.PI) * 0.14;
        const x = pos.getX(i) * pinch + bendX * curve;
        const z = pos.getZ(i) * pinch + bendZ * curve;
        // Droop the very tip gracefully downward
        const yDroop = y - Math.pow(t, 3.2) * (Math.hypot(bendX, bendZ) * 0.35);
        pos.setXYZ(i, x, yDroop, z);
      }
      g.computeVertexNormals();
      return g;
    }
  );
}

/**
 * Sculpted contoured armor pauldron shell (replaces blobby shoulder spheres).
 */
export function pauldronGeo(radius = 0.25): THREE.BufferGeometry {
  return memoGeo(`pauldron_${q(radius)}`, () => {
    const g = new THREE.SphereGeometry(radius, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      // Slight flared outer skirt lip + angular ridge
      const flare = y < radius * 0.12 ? 1.12 : 1.0;
      pos.setXYZ(i, x * 1.18 * flare, y * 0.88, z * 1.08 * flare);
    }
    g.computeVertexNormals();
    return g;
  });
}

/**
 * Gracefully arched, pleated botanical palm leaf frond (used on desert palms & Oasis Druid crown!).
 */
export function palmFrondGeo(length = 2.0, maxWidth = 0.48, droop = 0.72, segs = 10): THREE.BufferGeometry {
  return memoGeo(`frond_${q(length)}_${q(maxWidth)}_${q(droop)}_${segs}`, () => {
    const positions: number[] = [];
    const indices: number[] = [];
    // 3 vertices per cross-section (left edge, raised central midrib, right edge)
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const z = t * length;
      const y = Math.sin(t * Math.PI * 0.72) * droop * 0.55 - t * t * droop;
      const halfW = Math.sin(Math.pow(t, 0.72) * Math.PI) * maxWidth * 0.5;
      const ribLift = halfW * 0.22;

      positions.push(-halfW, y - ribLift * 0.5, z); // left
      positions.push(0, y + ribLift, z); // center spine
      positions.push(halfW, y - ribLift * 0.5, z); // right

      if (i < segs) {
        const b = i * 3;
        const n = (i + 1) * 3;
        // Top faces
        indices.push(b, n, b + 1, b + 1, n, n + 1);
        indices.push(b + 1, n + 1, b + 2, b + 2, n + 1, n + 2);
        // Underside faces so fronds look solid from every angle
        indices.push(b, b + 1, n, b + 1, n + 1, n);
        indices.push(b + 1, b + 2, n + 1, b + 2, n + 2, n + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  });
}

/**
 * Authentic Maghrebi / Moorish horseshoe arch extruded masonry block!
 */
export function horseshoeArchGeo(
  outerW = 3.8,
  outerH = 3.9,
  archR = 1.15,
  depth = 0.78
): THREE.ExtrudeGeometry {
  return memoGeo(`hsarch_${q(outerW)}_${q(outerH)}_${q(archR)}_${q(depth)}`, () => {
    const hw = outerW * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, 0);
    shape.lineTo(-hw, outerH);
    shape.lineTo(hw, outerH);
    shape.lineTo(hw, 0);

    const jambHalf = archR * 0.84;
    const centerY = 2.15;
    const startAng = -Math.acos(jambHalf / archR);
    const endAng = Math.PI + Math.acos(jambHalf / archR);
    const jambTopY = centerY + Math.sin(startAng) * archR;

    shape.lineTo(jambHalf, 0);
    shape.lineTo(jambHalf, jambTopY);
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const a = startAng + (i / steps) * (endAng - startAng);
      const apexLift = Math.pow(Math.max(0, Math.sin(a)), 6) * 0.16;
      shape.lineTo(Math.cos(a) * archR, centerY + Math.sin(a) * archR + apexLift);
    }
    shape.lineTo(-jambHalf, 0);
    shape.closePath();

    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.045,
      bevelSegments: 1,
      curveSegments: 6,
    });
    g.translate(0, 0, -depth * 0.5);
    g.computeVertexNormals();
    return g;
  });
}

/**
 * Sculpted curved crescent emblem (crowns, turbans, staffs, Sultan crest).
 */
export function crescentGeo(outerR = 0.22, thick = 0.05): THREE.ExtrudeGeometry {
  return memoGeo(`crescent_${q(outerR)}_${q(thick)}`, () => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outerR, -Math.PI * 0.72, Math.PI * 0.72, false);
    shape.absarc(outerR * 0.32, 0, outerR * 0.78, Math.PI * 0.62, -Math.PI * 0.62, true);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: thick,
      bevelEnabled: true,
      bevelThickness: thick * 0.28,
      bevelSize: thick * 0.22,
      bevelSegments: 2,
      curveSegments: 14,
    });
    g.center();
    return g;
  });
}

/**
 * Curved botanical shepherd's crook staff shaft for Oasis Druid.
 */
export function shepherdCrookGeo(): THREE.TubeGeometry {
  return memoGeo('druid_crook_v1', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(-0.02, 0.72, 0.01),
      new THREE.Vector3(0.03, 1.48, -0.02),
      new THREE.Vector3(0.02, 1.92, 0.02),
      new THREE.Vector3(-0.09, 2.24, 0.08),
      new THREE.Vector3(-0.28, 2.34, 0.06),
      new THREE.Vector3(-0.36, 2.15, 0.02),
      new THREE.Vector3(-0.24, 2.02, 0.0),
    ]);
    return new THREE.TubeGeometry(curve, 32, 0.044, 10, false);
  });
}

/**
 * Sweeping curved helmet plume (replaces stacked sphere dots on Sand Warden!).
 */
export function helmetPlumeGeo(): THREE.TubeGeometry {
  return memoGeo('warden_plume_v1', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0, 0.04),
      new THREE.Vector3(0, 0.16, -0.14),
      new THREE.Vector3(0, 0.2, -0.36),
      new THREE.Vector3(0, 0.08, -0.56),
      new THREE.Vector3(0, -0.14, -0.68),
    ]);
    const g = new THREE.TubeGeometry(curve, 22, 0.11, 10, false);
    const pos = g.attributes.position;
    // Taper smoothly toward tip & widen into dramatic horsehair crest
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const t = clamp((-z + 0.04) / 0.72, 0, 1);
      const taperX = (1.0 - t * 0.58) * 0.75;
      const flareY = 1.0 + Math.sin(t * Math.PI) * 0.35;
      pos.setX(i, pos.getX(i) * taperX);
      pos.setY(i, pos.getY(i) * flareY);
    }
    g.computeVertexNormals();
    return g;
  });
}

/**
 * Tapered curved blade (shamshir scimitar / jambiya dagger) with crisp bevel.
 */
export function curvedBlade(len = 1.0, curve = 0.35, width = 0.16, thick = 0.046): THREE.ExtrudeGeometry {
  return memoGeo(`blade_${q(len)}_${q(curve)}_${q(width)}_${q(thick)}`, () => {
    const left: THREE.Vector2[] = [];
    const right: THREE.Vector2[] = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      // Classic Maghrebi shamshir flare near 65% length tapering to needle tip
      const flare = 1.0 + Math.sin(t * Math.PI * 0.85) * 0.22;
      const halfW = width * flare * (1 - Math.pow(t, 2.5)) * 0.5 + 0.004;
      const xCurve = curve * Math.pow(t, 1.85);
      left.push(new THREE.Vector2(xCurve - halfW, t * len));
      right.push(new THREE.Vector2(xCurve + halfW * 0.48, t * len));
    }
    const shape = new THREE.Shape();
    shape.moveTo(left[0].x, left[0].y);
    for (let i = 1; i <= 18; i++) shape.lineTo(left[i].x, left[i].y);
    for (let i = 18; i >= 0; i--) shape.lineTo(right[i].x, right[i].y);
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: thick,
      bevelEnabled: true,
      bevelThickness: thick * 0.45,
      bevelSize: thick * 0.32,
      bevelSegments: 2,
      curveSegments: 4,
    });
    extrude.translate(0, 0, -thick / 2);
    return extrude;
  });
}

/** Crisp 8-point Maghrebi star disc (Rub el Hizb emblem) */
export function starDiscGeometry(outerR = 0.3, innerR = 0.17): THREE.ShapeGeometry {
  return memoGeo(`stardisc_${q(outerR)}_${q(innerR)}`, () => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
      const r = i % 2 === 0 ? outerR : innerR;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  });
}

/** 3D extruded Zellige star for floating tiles, shields, halos & orbital chakrams */
export function createZelligeStarGeometry(
  outerR: number,
  innerR: number,
  points = 8,
  depth = 0.08
): THREE.ExtrudeGeometry {
  return memoGeo(`zstar_${q(outerR)}_${q(innerR)}_${points}_${q(depth)}`, () => {
    const shape = new THREE.Shape();
    const total = points * 2;
    for (let i = 0; i < total; i++) {
      const a = (i / total) * Math.PI * 2 + Math.PI / total;
      const r = i % 2 === 0 ? outerR : innerR;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.28,
      bevelSize: depth * 0.22,
      bevelSegments: 2,
    });
    geom.center();
    return geom;
  });
}

export function place<T extends THREE.Object3D>(
  parent: THREE.Object3D,
  obj: T,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = sx,
  sz = sx
): T {
  obj.position.set(x, y, z);
  obj.rotation.set(rx, ry, rz);
  obj.scale.set(sx, sy, sz);
  parent.add(obj);
  return obj;
}

export function groupAt(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

const _headNormal = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);

/** Projects facial features cleanly onto the curved spherical chibi head surface */
export function placeOnHead<T extends THREE.Object3D>(
  head: THREE.Object3D,
  headR: number,
  x: number,
  y: number,
  obj: T,
  zOffset = 0
): T {
  const z = Math.sqrt(Math.max(headR * headR - x * x - y * y, 0.001)) + zOffset;
  obj.position.set(x, y, z);
  _headNormal.set(x, y, z).normalize();
  obj.quaternion.setFromUnitVectors(_zAxis, _headNormal);
  head.add(obj);
  return obj;
}

/** Sculpted anime/chibi bangs & side-framing hair locks so heroes never look like bald eggs */
export function addHairFraming(
  head: THREE.Object3D,
  headR: number,
  hairColor: number,
  opts: {
    rim?: number;
    bangs?: number;
    sideLength?: number;
    backHair?: boolean;
  } = {}
): void {
  const rim = opts.rim ?? 0xffe4b8;
  const bangCount = opts.bangs ?? 5;
  const sideLen = opts.sideLength ?? 0.34;

  // Sculpted forehead fringe bangs sweeping cleanly across brow
  for (let i = 0; i < bangCount; i++) {
    const f = bangCount === 1 ? 0 : (i / (bangCount - 1)) * 2 - 1;
    const lock = part(geo.cone(0.115 - Math.abs(f) * 0.02, 0.28 + (1 - Math.abs(f)) * 0.06, 12), hairColor, {
      rim,
      rimAmt: 0.4,
      ink: 0.015,
    });
    const bx = f * 0.32;
    const by = 0.24 - Math.abs(f) * 0.07;
    placeOnHead(head, headR * 1.02, bx, by, lock, 0.015);
    lock.rotateX(Math.PI * 0.94);
    lock.rotateZ(-f * 0.32);
    lock.scale.set(1.0, 1.0, 0.55);
  }

  // Side-framing cheek locks
  [-1, 1].forEach((side) => {
    const sideLock = part(geo.cap(0.105, sideLen, 12), hairColor, { rim, rimAmt: 0.4, ink: 0.016 });
    place(head, sideLock, side * (headR * 0.88), -0.05, 0.08, 0.08, 0, side * 0.14, 0.85, 1.0, 0.85);
    const tip = part(geo.cone(0.085, 0.2, 10), hairColor, { rim, rimAmt: 0.35, ink: 0.014 });
    place(head, tip, side * (headR * 0.91), -0.08 - sideLen * 0.72, 0.1, Math.PI, 0, side * -0.18);
  });

  if (opts.backHair) {
    const backMass = part(geo.sph(headR * 1.05, 22, 16), hairColor, { rim, rimAmt: 0.35, ink: 0.018 });
    place(head, backMass, 0, -0.02, -0.12, 0, 0, 0, 1.0, 1.04, 0.94);
  }
}

/** Subtle painterly warm cheek blush for appealing stylized chibi faces */
export function chibiBlush(head: THREE.Object3D, headR: number, color = 0xd96b6b): void {
  [-1, 1].forEach((side) => {
    const b = new THREE.Mesh(geo.sph(1, 12, 8), getBasicMat(color));
    b.scale.set(0.068, 0.032, 0.012);
    placeOnHead(head, headR, side * 0.29, -0.13, b, -0.002);
  });
}

export interface EyeOptions {
  spread?: number;
  y?: number;
  w?: number;
  h?: number;
  dark?: number;
  iris?: number;
  irisBoost?: number;
}

/** Glossy anime/chibi oval eye with optional glowing HDR iris, pupil, and dual specular catchlights */
export function chibiEye(
  head: THREE.Object3D,
  headR: number,
  side: number,
  opts: EyeOptions = {}
): THREE.Group {
  const x = side * (opts.spread ?? 0.19);
  const y = opts.y ?? -0.02;
  const w = opts.w ?? 0.098;
  const h = opts.h ?? 0.132;
  const g = new THREE.Group();

  const sclera = new THREE.Mesh(geo.sph(1, 18, 12), getBasicMat(opts.dark ?? 0x170d1e));
  sclera.scale.set(w, h, 0.048);
  g.add(sclera);

  if (opts.iris !== undefined) {
    const iris = glow(geo.sph(1, 18, 12), opts.iris, opts.irisBoost ?? 1.55);
    iris.scale.set(w * 0.78, h * 0.64, 0.054);
    iris.position.set(0, -h * 0.16, 0.004);
    g.add(iris);

    const pupil = new THREE.Mesh(geo.sph(1, 12, 8), getBasicMat(0x140c18));
    pupil.scale.set(w * 0.36, h * 0.34, 0.058);
    pupil.position.set(0, -h * 0.16, 0.006);
    g.add(pupil);
  }

  const hi1 = new THREE.Mesh(geo.sph(1, 10, 8), getBasicMat(0xffffff));
  hi1.scale.set(w * 0.32, w * 0.32, 0.05);
  hi1.position.set(-w * 0.3, h * 0.36, 0.03);
  g.add(hi1);

  const hi2 = new THREE.Mesh(geo.sph(1, 10, 8), getBasicMat(0xffffff));
  hi2.scale.set(w * 0.14, w * 0.14, 0.05);
  hi2.position.set(w * 0.34, -h * 0.28, 0.03);
  g.add(hi2);

  placeOnHead(head, headR, x, y, g, -0.003);
  return g;
}

export interface BrowOptions {
  spread?: number;
  y?: number;
  len?: number;
  th?: number;
  tilt?: number;
}

export function chibiBrow(
  head: THREE.Object3D,
  headR: number,
  side: number,
  color: number,
  opts: BrowOptions = {}
): THREE.Mesh {
  const x = side * (opts.spread ?? 0.19);
  const y = opts.y ?? 0.15;
  const brow = part(geo.box(opts.len ?? 0.18, opts.th ?? 0.044, 0.045, 0.018), color, {
    ink: 0,
    rimAmt: 0.1,
  });
  placeOnHead(head, headR, x, y, brow, 0);
  brow.rotateZ(side * (opts.tilt ?? 0.28));
  return brow;
}

export function chibiMouth(
  head: THREE.Object3D,
  headR: number,
  y: number,
  radius = 0.08,
  smile = 1,
  color = 0x3a181c
): THREE.Mesh {
  const mouth = new THREE.Mesh(geo.tor(radius, 0.014, Math.PI * 0.72), getBasicMat(color));
  placeOnHead(head, headR, 0, y, mouth, 0);
  mouth.rotateZ(smile > 0 ? Math.PI + Math.PI * 0.14 : Math.PI * 0.14);
  return mouth;
}

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const bellCurve = (t: number, t0: number, t1: number): number => {
  if (t <= t0 || t >= t1) return 0;
  return Math.sin(((t - t0) / (t1 - t0)) * Math.PI);
};
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Collapses all static THREE.Mesh descendants under `root` into one merged
 * BufferGeometry per unique Material (massive draw-call reduction for mobile GPUs).
 * Any object (or ancestor) flagged with `userData.dynamic = true`, and any Sprite,
 * is preserved untouched in place.
 */
export function mergeStaticMeshes(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMat = new THREE.Matrix4();

  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const toRemove: THREE.Mesh[] = [];

  const isDynamicBranch = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== root) {
      if (cur.userData?.dynamic) return true;
      cur = cur.parent;
    }
    return false;
  };

  root.traverse((obj) => {
    if (obj === root) return;
    if (!(obj as THREE.Mesh).isMesh) return;
    if ((obj as THREE.InstancedMesh).isInstancedMesh) return;
    const mesh = obj as THREE.Mesh;
    if (isDynamicBranch(mesh)) return;
    if (Array.isArray(mesh.material)) return;
    if (!mesh.geometry) return;

    const mat = mesh.material;
    const src = mesh.geometry;
    const g = src.index ? src.toNonIndexed() : src.clone();

    relMat.multiplyMatrices(invRoot, mesh.matrixWorld);
    g.applyMatrix4(relMat);

    // Ensure consistent attribute set within every material bucket
    const needsUv = Boolean((mat as THREE.MeshBasicMaterial).map);
    const attrNames = Object.keys(g.attributes);
    for (let i = 0; i < attrNames.length; i++) {
      const name = attrNames[i];
      if (name === 'position' || name === 'normal') continue;
      if (name === 'uv' && needsUv) continue;
      g.deleteAttribute(name);
    }
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    if (needsUv && !g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }

    let list = buckets.get(mat);
    if (!list) {
      list = [];
      buckets.set(mat, list);
    }
    list.push(g);
    toRemove.push(mesh);
  });

  if (toRemove.length === 0) return;

  for (let i = 0; i < toRemove.length; i++) {
    const m = toRemove[i];
    if (m.parent) m.parent.remove(m);
  }

  for (const [mat, geos] of buckets) {
    if (geos.length === 0) continue;
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (geos.length > 1) {
      for (let i = 0; i < geos.length; i++) geos[i].dispose();
    }
    if (merged) {
      const mergedMesh = new THREE.Mesh(merged, mat);
      mergedMesh.frustumCulled = true;
      if (mat.side === THREE.BackSide) {
        mergedMesh.userData.ink = true;
      } else if (mat instanceof THREE.MeshBasicMaterial && mat.toneMapped === false && !mat.transparent) {
        mergedMesh.userData.glow = true;
      }
      root.add(mergedMesh);
    }
  }
}
