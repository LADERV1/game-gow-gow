import * as THREE from 'three';

/** A woven scarf with a continuous hem. Both edges share the collar attachment. */
export function buildShadeScarf(cloth: number, hem: number) {
  const segments = 12;
  const positions = new THREE.Float32BufferAttribute(
    new Float32Array((segments + 1) * 3 * 3),
    3,
  );
  positions.setUsage(THREE.DynamicDrawUsage);
  const colors: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    for (const tint of [hem, cloth, hem])
      new THREE.Color(tint).toArray(colors, colors.length);
    if (i === segments) continue;
    for (let edge = 0; edge < 2; edge++) {
      const v = i * 3 + edge;
      indices.push(v, v + 3, v + 1, v + 1, v + 3, v + 4);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
  mesh.userData.dynamic = true;
  mesh.frustumCulled = false;
  function pose(time: number, moving: boolean, dash: boolean) {
    const speed = moving ? 7 : 3.6;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments,
        phase = time * speed - t * 5;
      const width = (1 - t * 0.9) * 0.155;
      const x = 0.13 + 0.33 * t + 0.16 * t * Math.sin(phase);
      const y =
        0.37 -
        t * (dash ? 0.08 : moving ? 0.23 : 0.62) +
        0.11 * t * Math.cos(phase);
      const z = -0.16 - t * (moving ? 1.42 : 1.05);
      const twist = 0.32 + Math.sin(phase) * t * 0.8;
      for (let j = 0; j < 3; j++) {
        const offset = (j - 1) * width;
        positions.setXYZ(
          i * 3 + j,
          x + offset * Math.cos(twist),
          y + offset * Math.sin(twist) + (j === 1 ? width * 0.22 : 0),
          z,
        );
      }
    }
    positions.needsUpdate = true;
  }
  pose(0, false, false);
  return { mesh, pose };
}
