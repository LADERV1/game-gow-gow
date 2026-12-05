import * as T from 'three';

// Keep a short strip between successive cutting-edge positions in hero space.
export function bladeTrail(root: T.Group, dagger: T.Object3D) {
  const samples = 8,
    positions = new Float32Array(samples * 6);
  const geometry = new T.BufferGeometry(),
    indices: number[] = [],
    colors: number[] = [];
  for (let i = 0; i < samples; i++) {
    const t = 1 - i / (samples - 1);
    colors.push(0.25 * t, 0.08 * t, 0.65 * t, t, 0.82 * t, t);
    if (i < samples - 1) {
      const n = i * 2;
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  }
  const attribute = new T.BufferAttribute(positions, 3).setUsage(
    T.DynamicDrawUsage,
  );
  geometry.setAttribute('position', attribute);
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const mesh = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  mesh.frustumCulled = false;
  mesh.userData.dynamic = true;
  mesh.visible = false;
  root.add(mesh);
  const edgeStart = dagger.getObjectByName('Trail heel')!;
  const edgeEnd = dagger.getObjectByName('Trail tip')!;
  const hilt = new T.Vector3(),
    tip = new T.Vector3();
  let used = 0,
    acc = 0;
  return (active: boolean, dt: number) => {
    if (!active) {
      used = 0;
      acc = 0;
      mesh.visible = false;
      return;
    }
    acc += dt;
    if (used && acc < 1 / 75) return;
    acc = 0;
    root.worldToLocal(edgeStart.getWorldPosition(hilt));
    root.worldToLocal(edgeEnd.getWorldPosition(tip));
    positions.copyWithin(6, 0, positions.length - 6);
    hilt.toArray(positions, 0);
    tip.toArray(positions, 3);
    used = Math.min(samples, used + 1);
    geometry.setDrawRange(0, (used - 1) * 6);
    attribute.needsUpdate = true;
    mesh.visible = used >= 2;
  };
}
