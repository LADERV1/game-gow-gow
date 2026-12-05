import * as T from 'three';

export const extent = { x: 126, z: 96 };
export const sites = [
  { id: 'souk', name: 'Saffron Souk', x: 0, z: 26, tint: '#ffcc76' },
  { id: 'springs', name: 'Mirror Springs', x: -77, z: 38, tint: '#7cdec9' },
  { id: 'arches', name: 'The High Aqueduct', x: -45, z: -40, tint: '#e9b394' },
  { id: 'stars', name: 'Moon Observatory', x: 64, z: -57, tint: '#bdb2f5' },
  { id: 'glass', name: 'Glass Gardens', x: 78, z: 46, tint: '#9ed9ef' },
] as const;
export type Site = (typeof sites)[number];

type Point = readonly [number, number];
const trails: Point[][] = [
  [
    [0, 66],
    [0, 26],
    [0, 9],
    [-9, -6],
    [-27, -22],
    [-45, -40],
    [-49, -69],
  ],
  [
    [0, 26],
    [-22, 27],
    [-44, 34],
    [-77, 38],
    [-93, 24],
    [-76, -5],
    [-45, -40],
  ],
  [
    [0, 26],
    [22, 30],
    [42, 43],
    [78, 46],
    [96, 22],
    [91, -12],
    [64, -57],
  ],
  [
    [-45, -40],
    [-21, -49],
    [9, -42],
    [38, -50],
    [64, -57],
  ],
  [
    [0, 9],
    [15, -8],
    [29, -22],
    [38, -50],
  ],
];
export function elevation(x: number, z: number) {
  const hill = (cx: number, cz: number, r: number, h: number) =>
    h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
  return (
    0.65 * Math.sin(x * 0.045) +
    0.5 * Math.cos(z * 0.065) +
    hill(66, -64, 36, 10) +
    hill(-44, -52, 39, 4.3) +
    hill(80, 56, 32, 3)
  );
}

function pathDistance(x: number, z: number) {
  let nearest = Infinity;
  for (const trail of trails)
    for (let i = 1; i < trail.length; i++) {
      const [ax, az] = trail[i - 1],
        [bx, bz] = trail[i];
      const dx = bx - ax,
        dz = bz - az;
      const t = T.MathUtils.clamp(
        ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz),
        0,
        1,
      );
      nearest = Math.min(nearest, Math.hypot(x - ax - t * dx, z - az - t * dz));
    }
  return nearest;
}

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function palmLeaf() {
  const positions: number[] = [];
  for (let i = 0; i < 8; i++) {
    const rib = (n: number, side: number) => {
      const t = n / 8;
      return [
        t,
        Math.sin(t * Math.PI) * 0.24 - t * t * 0.21 - Math.abs(side) * 0.07,
        side * Math.sin(Math.PI * t) ** 0.65 * (n % 2 ? 0.122 : 0.085),
      ];
    };
    for (const s of [-1, 1])
      positions.push(
        ...rib(i, 0),
        ...rib(i + 1, 0),
        ...rib(i + 1, s),
        ...rib(i, 0),
        ...rib(i + 1, s),
        ...rib(i, s),
      );
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

function archMasonry() {
  const shape = new T.Shape();
  // Open horseshoe arch with feet at x +/- 1, fitted into a square parapet.
  shape.moveTo(-1, 0);
  shape.lineTo(-1, 1.6);
  shape.lineTo(1, 1.6);
  shape.lineTo(1, 0);
  shape.lineTo(0.67, 0);
  shape.lineTo(0.67, 0.57);
  shape.bezierCurveTo(0.94, 0.94, 0.56, 1.22, 0, 1.43);
  shape.bezierCurveTo(-0.56, 1.22, -0.94, 0.94, -0.67, 0.57);
  shape.lineTo(-0.67, 0);
  shape.closePath();
  const g = new T.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
    curveSegments: 8,
  });
  g.translate(0, 0, -0.5);
  return g;
}

function canopy() {
  const g = new T.PlaneGeometry(1, 1, 8, 2);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setY(
      i,
      -0.19 * Math.cos(p.getX(i) * Math.PI) + 0.045 * Math.cos(p.getZ(i) * 5),
    );
  g.computeVertexNormals();
  return g;
}

export function makeValley(scene: T.Scene) {
  const rand = seeded(8817);
  const shapes = {
    box: new T.BoxGeometry(1, 1, 1),
    block: new T.CylinderGeometry(0.48, 0.58, 1, 7),
    drum: new T.CylinderGeometry(0.5, 0.5, 1, 16),
    jar: new T.SphereGeometry(0.5, 10, 8),
    dome: new T.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    jewel: new T.OctahedronGeometry(0.5),
    stone: new T.IcosahedronGeometry(0.5, 0),
    arch: archMasonry(),
    leaf: palmLeaf(),
    cloth: canopy(),
    disc: new T.CylinderGeometry(0.5, 0.5, 1, 32),
    ring: new T.TorusGeometry(0.5, 0.024, 5, 40),
  };
  type Shape = keyof typeof shapes;
  const batches = new Map<Shape, { matrix: T.Matrix4; color: T.Color }[]>();
  const dummy = new T.Object3D();
  function put(
    kind: Shape,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    if (!batches.has(kind)) batches.set(kind, []);
    batches
      .get(kind)!
      .push({ matrix: dummy.matrix.clone(), color: new T.Color(color) });
  }
  const solids: { x: number; z: number; w: number; d: number }[] = [];
  const solid = (x: number, z: number, w: number, d: number) =>
    solids.push({ x, z, w: w / 2, d: d / 2 });
  const stonePalette = ['#dc9676', '#d68a65', '#e0ab81', '#d58b75', '#c67d65'];
  const glaze = ['#176d78', '#339992', '#ac5b4d', '#394c76'];
  const vines = ['#53876c', '#669160', '#678c66', '#407763', '#80a575'];
  const pick = (values: string[]) => values[Math.floor(rand() * values.length)];
  const g = new T.PlaneGeometry(385, 318, 156, 130);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const sandColors = new Float32Array(p.count * 3);
  const sand = new T.Color(),
    pale = new T.Color('#eabb88'),
    deep = new T.Color('#be7859'),
    road = new T.Color('#f1c798');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      dist = pathDistance(x, z);
    p.setY(i, elevation(x, z));
    sand
      .copy(deep)
      .lerp(
        pale,
        0.48 + 0.22 * Math.sin(x * 0.08 + Math.cos(z * 0.08)) + rand() * 0.09,
      );
    sand.lerp(road, 0.86 * (1 - T.MathUtils.smoothstep(dist, 2.2, 6.0)));
    sand.toArray(sandColors, i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(sandColors, 3));
  g.computeVertexNormals();
  const grain = document.createElement('canvas');
  grain.width = grain.height = 256;
  const brush = grain.getContext('2d')!;
  brush.fillStyle = '#fffcf8';
  brush.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const x = rand() * 256,
      y = rand() * 256;
    brush.strokeStyle = i % 5 ? '#97785f24' : '#e1b38644';
    brush.lineWidth = 0.5 + rand() * 0.9;
    brush.beginPath();
    brush.moveTo(x, y);
    brush.quadraticCurveTo(x + 3, y + 1.5, x + 5 + rand() * 7, y + 1);
    brush.stroke();
  }
  const sandGrain = new T.CanvasTexture(grain);
  sandGrain.wrapS = sandGrain.wrapT = T.RepeatWrapping;
  sandGrain.repeat.set(55, 45);
  sandGrain.colorSpace = T.SRGBColorSpace;
  scene.add(
    new T.Mesh(
      g,
      new T.MeshLambertMaterial({ vertexColors: true, map: sandGrain }),
    ),
  );

  function palm(x: number, z: number, height: number) {
    const y = elevation(x, z),
      twist = rand() * 6;
    put(
      'block',
      x,
      y + height * 0.48,
      z,
      0.56,
      height,
      0.56,
      '#92674c',
      0,
      twist,
      -0.05,
    );
    for (let i = 0; i < 3; i++)
      put(
        'drum',
        x + (i - 1) * 0.06,
        y + height * (0.28 + i * 0.19),
        z,
        0.62,
        0.16,
        0.62,
        '#bc8961',
      );
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4 + twist,
        size = height * (i < 6 ? 0.65 : 0.5);
      put(
        'leaf',
        x + 0.12,
        y + height - 0.1,
        z,
        size,
        size,
        size,
        pick(vines),
        0,
        a,
        i < 6 ? 0.11 : 0.55,
      );
    }
    put(
      'disc',
      x + height * 0.14,
      y + 0.055,
      z + 0.4,
      height * 0.7,
      0.03,
      1.2,
      '#b38c66',
      0,
      -0.5,
    );
    solid(x, z, 0.72, 0.72);
  }

  function facade(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    body: string,
    roof: string,
    domed = false,
  ) {
    const y = elevation(x, z),
      front = z + d / 2;
    solid(x, z, w, d);
    put('box', x, y + h / 2 - 0.32, z, w, h + 0.64, d, body);
    put('box', x, y + h - 0.2, z, w + 0.32, 0.4, d + 0.32, '#f4cd99');
    put('box', x, y + h + 0.05, z, w + 0.08, 0.35, d + 0.08, body);
    for (const side of [-1, 1]) {
      put(
        'box',
        x + side * (w * 0.5 - 0.14),
        y + h * 0.52,
        front + 0.02,
        0.28,
        h,
        0.22,
        '#edbc8a',
      );
      put(
        'box',
        x + side * w * 0.32,
        y + h * 0.64,
        front + 0.04,
        0.82,
        1.15,
        0.12,
        '#57404b',
      );
      put(
        'arch',
        x + side * w * 0.32,
        y + h * 0.64 - 0.6,
        front + 0.14,
        0.57,
        0.92,
        0.15,
        '#e6b281',
      );
      put(
        'box',
        x + side * w * 0.32,
        y + h * 0.64 - 0.64,
        front + 0.17,
        1.23,
        0.16,
        0.42,
        roof,
      );
    }
    put('box', x, y + 1.14, front + 0.035, 1.55, 2.5, 0.14, '#543d46');
    put('arch', x, y - 0.05, front + 0.16, 1.04, 2.05, 0.25, '#f1c893');
    put('box', x, y + h - 0.65, front + 0.09, w, 0.21, 0.16, roof);
    for (let i = 0; i < Math.floor(w / 0.7); i++) {
      const bandX = x - w * 0.5 + 0.42 + i * 0.69;
      put(
        'box',
        bandX,
        y + h - 0.65,
        front + 0.19,
        0.19,
        0.19,
        0.04,
        '#efc58e',
        0,
        0,
        0.785,
      );
    }
    put('box', x, y + 0.72, front + 0.13, 1.15, 1.5, 0.12, '#456c70');
    for (const offset of [-0.37, 0, 0.37])
      put(
        'box',
        x + offset,
        y + 0.72,
        front + 0.2,
        0.04,
        1.48,
        0.03,
        '#c6a67b',
      );
    put('box', x, y + 0.33, front + 0.21, 1.2, 0.09, 0.06, '#d0ac78');
    put('box', x, y + 1.17, front + 0.21, 1.2, 0.09, 0.06, '#d0ac78');
    for (let i = 0; i < 4; i++) {
      const px = x + (i % 2 === 0 ? -1 : 1) * (w * 0.5 - 0.45);
      put(
        'box',
        px,
        y + 0.4 + Math.floor(i / 2) * 0.44,
        front + 0.025,
        0.72,
        0.17,
        0.09,
        '#cb936f',
      );
    }
    if (domed) {
      const diam = Math.min(w, d) * 0.94;
      put('drum', x, y + h + 0.4, z, diam, 0.52, diam, '#e3b783');
      put('dome', x, y + h + 0.62, z, diam, diam * 0.82, diam, roof);
      put('drum', x, y + h + 0.78 + diam * 0.41, z, 0.14, 0.9, 0.14, '#f6c168');
      put('jewel', x, y + h + 1.3 + diam * 0.41, z, 0.55, 0.9, 0.55, '#ffe1a0');
    } else {
      for (let i = 0; i < Math.floor(w / 1.2); i++)
        put(
          'box',
          x - w * 0.5 + 0.58 + i * 1.21,
          y + h + 0.48,
          front - 0.25,
          0.66,
          0.58,
          0.54,
          body,
        );
    }
  }

  function gate(x: number, z: number, scale: number) {
    const y = elevation(x, z);
    put('arch', x, y - 0.16, z, scale, scale, (1.5 * scale) / 4, '#d78c64');
    put(
      'arch',
      x,
      y - 0.1,
      z + 0.55,
      scale * 0.9,
      scale * 0.94,
      0.34,
      '#f0bc86',
    );
    put('box', x, y + scale * 1.57, z, scale * 2.12, 0.44, 2.1, '#f4c58c');
    put(
      'box',
      x,
      y + scale * 1.43,
      z + 0.02,
      scale * 2.05,
      0.25,
      1.9,
      '#418b83',
    );
    for (const s of [-1, 1]) {
      solid(x + s * scale * 0.85, z, scale * 0.32, 1.8);
      put(
        'block',
        x + s * scale * 0.95,
        y + scale * 0.84,
        z,
        scale * 0.52,
        scale * 1.75,
        scale * 0.52,
        '#cc805f',
      );
      put(
        'dome',
        x + s * scale * 0.95,
        y + scale * 1.71,
        z,
        scale * 0.57,
        scale * 0.62,
        scale * 0.57,
        '#3a8582',
      );
    }
  }
  function urn(x: number, z: number, s: number, c: string) {
    const y = elevation(x, z);
    put('jar', x, y + s * 0.48, z, s, s * 1.12, s, c);
    put('drum', x, y + s * 0.95, z, s * 0.5, s * 0.15, s * 0.5, '#e1a276');
    put('disc', x, y + s * 1.04, z, s * 0.34, 0.04, s * 0.34, '#644650');
  }
  function stall(x: number, z: number, c: string) {
    const y = elevation(x, z);
    for (const dx of [-2, 2])
      for (const dz of [-1.4, 1.4])
        put('drum', x + dx, y + 1.75, z + dz, 0.13, 3.5, 0.13, '#775544');
    for (let i = 0; i < 7; i++)
      put(
        'cloth',
        x,
        y + 3.75,
        z - 1.5 + i * 0.5,
        4.6,
        2,
        0.53,
        i % 2 ? c : '#eedab3',
      );
    put('box', x, y + 0.69, z, 3.8, 1.35, 1.75, '#9e6a50');
    solid(x, z, 3.8, 1.75);
    for (let i = 0; i < 9; i++)
      put(
        'jar',
        x - 1.45 + (i % 5) * 0.63,
        y + 1.45 + Math.floor(i / 5) * 0.18,
        z + 0.28,
        (i % 3) * 0.07 + 0.4,
        0.45,
        0.42,
        i % 2 ? '#dca449' : '#b45745',
      );
  }
  gate(0, 9, 4.5);
  // The tiled medallion is visible on approach and from the atlas.
  const medY = elevation(0, 22) + 0.15;
  for (const [diam, tint] of [
    [8.1, '#bf8159'],
    [7.7, '#f0c993'],
    [7.1, '#5e9087'],
    [6.65, '#eac293'],
  ] as const) {
    put('disc', 0, medY + (8.2 - diam) * 0.035, 22, diam, 0.05, diam, tint);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    put(
      'box',
      Math.cos(a) * 1.65,
      medY + 0.103,
      22 + Math.sin(a) * 1.65,
      1.48,
      0.045,
      0.72,
      i % 2 ? '#58928c' : '#b67a64',
      0,
      -a,
      0,
    );
  }
  put('box', 0, medY + 0.14, 22, 2.2, 0.05, 2.2, '#437a7c', 0, Math.PI / 4);
  put('box', 0, medY + 0.18, 22, 1.1, 0.04, 1.1, '#edbf75');
  for (let z = -1; z < 54; z += 1.36)
    for (const side of [-1, 1]) {
      const x = side * (3.5 + Math.sin(z * 0.09) * 0.23);
      put(
        'box',
        x,
        elevation(x, z) + 0.055,
        z,
        0.33,
        0.09,
        0.98,
        '#b38469',
        0,
        0.07 * Math.sin(z),
      );
    }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = s * (11 + (i % 2) * 3),
        z = 2 + i * 10;
      facade(
        x,
        z,
        6.2 + (i % 2),
        6,
        4.4 + (i % 3) * 1.15,
        pick(stonePalette),
        pick(glaze),
        i % 2 === 0,
      );
      if (i % 2 === 1) stall(s * 5.8, z + 1, s < 0 ? '#934c5d' : '#388887');
    }
    for (let i = 0; i < 6; i++) {
      const x = s * (22 + (i % 2) * 7),
        z = -7 + i * 8;
      facade(
        x,
        z,
        5 + rand() * 3,
        6,
        4 + rand() * 3,
        pick(stonePalette),
        pick(glaze),
        i % 3 !== 0,
      );
    }
    palm(s * 6.7, 16, 6.2);
    palm(s * 8.3, 38, 7.1);
    urn(s * 5.8, 19, 0.98, '#a85c47');
    urn(s * 6.8, 20, 0.69, '#69968b');
  }
  // Woven flags above the street leave the central lane open.
  for (const row of [14, 29]) {
    const y = elevation(0, row) + 7.9;
    put('box', 0, y, row, 15, 0.045, 0.045, '#92745f');
    for (const i of [0, 1, 2, 3, 9, 10, 11, 12])
      put(
        'jewel',
        -6.6 + i * 1.1,
        y - 0.35,
        row,
        0.52,
        0.7,
        0.06,
        ['#e8bb61', '#478a85', '#bb6461'][i % 3],
      );
  }
  // A minaret and bakery chimneys give the souk a skyline above the awnings.
  facade(-18, -11, 4.5, 4.5, 12, '#ce8c74', '#397e84');
  facade(-18, -11, 3.15, 3.15, 14.8, '#dda27d', '#397e84', true);
  for (let i = 0; i < 9; i++) {
    const x = 18 + (i % 3) * 6,
      z = -13 + Math.floor(i / 3) * 6,
      y = elevation(x, z),
      h = 2.9 + rand() * 3;
    put('block', x, y + h / 2, z, 2.1, h, 2.1, '#bd7960');
    put('drum', x, y + h + 0.15, z, 1.45, 0.4, 1.45, '#f1b989');
    solid(x, z, 1.8, 1.8);
  }
  // Stepped arcade carries water across the northern ridge.
  for (let i = 0; i < 11; i++) {
    const x = -76 + i * 6.1,
      z = -52,
      y = elevation(x, z);
    put('arch', x, y - 0.45, z, 3.07, 4.7, 2.05, '#c98c77');
    put('box', x, y + 7.02, z, 6.16, 0.56, 2.45, '#eac09a');
    put('box', x, y + 7.28, z, 6.16, 0.16, 1.4, '#509e9c');
    solid(x - 2.74, z, 0.72, 2.2);
  }
  facade(-57, -64, 9, 8, 8, '#c48271', '#5a8b8b', true);
  // Low cistern and date orchard.
  const poolX = -77,
    poolZ = 27,
    waterY = elevation(poolX, poolZ) + 0.31;
  put('disc', poolX, waterY - 0.06, poolZ, 27, 0.6, 18, '#c5a783');
  put('disc', poolX, waterY + 0.27, poolZ, 25, 0.08, 16, '#3aabad');
  put('disc', poolX - 1, waterY + 0.32, poolZ, 18, 0.02, 10, '#51c3bd');
  const waterRings: T.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const m = new T.Mesh(
      shapes.ring,
      new T.MeshBasicMaterial({ color: 0xc0edce }),
    );
    m.position.set(poolX - 3, waterY + 0.35 + i * 0.012, poolZ);
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    waterRings.push(m);
  }
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4;
    const x = poolX + Math.cos(a) * (15 + rand() * 5),
      z = poolZ + Math.sin(a) * (11 + rand() * 6);
    if (pathDistance(x, z) > 2.8) palm(x, z, 4.8 + rand() * 3.4);
  }
  facade(-96, 37, 7, 6, 4.5, '#dfb686', '#328e86', true);
  const obsX = 66,
    obsZ = -82,
    obsY = elevation(obsX, obsZ);
  facade(obsX, obsZ, 16, 14, 7.5, '#c99789', '#426580', true);
  for (const s of [-1, 1]) {
    facade(obsX + s * 12, obsZ + 1, 5, 5, 10, '#c79686', '#497f85', true);
  }
  const armillary = new T.Group();
  armillary.position.set(obsX, obsY + 17.7, obsZ);
  scene.add(armillary);
  for (let i = 0; i < 3; i++) {
    const hoop = new T.Mesh(
      new T.TorusGeometry(2.9 - i * 0.37, 0.09, 6, 48),
      new T.MeshStandardMaterial({
        color: 0xf9bd6e,
        metalness: 0.28,
        roughness: 0.48,
      }),
    );
    hoop.rotation.set(i * 0.62, 0.6 + i * 0.8, i * 0.92);
    armillary.add(hoop);
  }
  armillary.add(
    new T.Mesh(
      new T.IcosahedronGeometry(0.88),
      new T.MeshBasicMaterial({ color: 0xffdb8c }),
    ),
  );
  for (let i = 0; i < 53; i++) {
    const a = rand() * Math.PI * 2,
      rad = 5 + rand() * 22;
    const x = 78 + Math.cos(a) * rad,
      z = 52 + Math.sin(a) * rad;
    if (pathDistance(x, z) < 3.1) continue;
    const h = 2 + rand() * 8,
      w = 1 + rand() * 2;
    put(
      'jewel',
      x,
      elevation(x, z) + h * 0.35,
      z,
      w,
      h,
      w,
      pick(['#60abb3', '#849dbf', '#a8dccc', '#9686aa']),
      rand() * 0.3 - 0.15,
      rand() * 3,
      rand() * 0.45 - 0.225,
    );
    solid(x, z, w * 0.6, w * 0.6);
  }
  // Low dry-stone terraces and caravan shelters vary the skyline between landmarks.
  for (const [x, z] of [
    [-40, 42],
    [-62, -9],
    [23, -33],
    [51, 37],
    [95, 7],
    [-18, -61],
  ]) {
    for (let i = 0; i < 3; i++) {
      const tx = x + i * 3.5,
        tz = z + Math.sin(i) * 2.7,
        y = elevation(tx, tz);
      put(
        'cloth',
        tx,
        y + 1.9,
        tz,
        3.7,
        2.2,
        3.2,
        i % 2 ? '#967587' : '#bf8065',
        0,
        0.1,
      );
      for (const s of [-1, 1])
        put('drum', tx + s * 1.6, y + 0.83, tz, 0.15, 2, 0.15, '#704f42');
      urn(tx + 0.8, tz + 0.8, 0.75, '#c2846b');
    }
    if (pathDistance(x - 3, z - 2) > 3) palm(x - 3, z - 2, 5.2);
  }
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 8; j++) {
      const x = -98 + i * 2.4,
        z = 9 - j * 1.1,
        y = elevation(x, z);
      put('block', x, y + 0.4, z, 1.9, 0.95, 1.4, '#7d9665');
      put('block', x, y + 0.1, z, 2.2, 0.4, 1.7, '#b58a63');
    }
  for (let i = 0; i < 4; i++) {
    const x = 39 + i * 8,
      z = -55 - i * 4,
      y = elevation(x, z);
    put('drum', x, y + 1.5, z, 1.15, 3.1, 1.15, '#d0aa8a');
    put('jewel', x, y + 3.48, z, 0.94, 0.95, 0.94, '#78aaa9');
    solid(x, z, 1, 1);
  }
  for (let i = 0; i < 500; i++) {
    const x = (rand() - 0.5) * 252,
      z = (rand() - 0.5) * 192;
    if (
      pathDistance(x, z) < 4 ||
      sites.some((site) => Math.hypot(x - site.x, z - site.z) < 22)
    )
      continue;
    const s = 0.25 + rand() * 1.2;
    put(
      'stone',
      x,
      elevation(x, z) + s * 0.12,
      z,
      s * 2,
      s * 0.63,
      s,
      pick(['#b48870', '#c99777', '#b38472']),
      0,
      rand() * 6,
    );
    if (i % 5 === 0)
      put(
        'leaf',
        x,
        elevation(x, z),
        z,
        1.4,
        2.2,
        1.2,
        '#98a278',
        0,
        rand() * 6,
        0.8,
      );
  }
  // Layered mesas make a skyline even at the edge of the walkable valley.
  for (let i = 0; i < 95; i++) {
    const a = i * 2.4,
      radius = 141 + rand() * 63,
      x = Math.cos(a) * radius * 1.17,
      z = Math.sin(a) * radius * 0.92;
    const w = 14 + rand() * 28,
      h = 6 + rand() * 24,
      y = elevation(x, z);
    put(
      'block',
      x,
      y + h * 0.26 - 1,
      z,
      w,
      h * 0.68,
      w * 0.62,
      '#b67670',
      0,
      a,
    );
    put(
      'block',
      x,
      y + h * 0.6,
      z,
      w * 0.76,
      h * 0.27,
      w * 0.46,
      '#cb8a7c',
      0,
      a,
    );
    put(
      'block',
      x,
      y + h * 0.77,
      z,
      w * 0.61,
      h * 0.1,
      w * 0.39,
      '#dfa286',
      0,
      a,
    );
  }

  const material = new T.MeshLambertMaterial({
    flatShading: true,
    side: T.DoubleSide,
  });
  for (const [shape, instances] of batches) {
    const mesh = new T.InstancedMesh(shapes[shape], material, instances.length);
    instances.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }
  function canWalk(x: number, z: number) {
    if (Math.abs(x) > extent.x || Math.abs(z) > extent.z) return false;
    if (((x - poolX) / 12.8) ** 2 + ((z - poolZ) / 8.3) ** 2 < 1) return false;
    return !solids.some(
      (b) => Math.abs(x - b.x) < b.w + 0.4 && Math.abs(z - b.z) < b.d + 0.4,
    );
  }
  return {
    canWalk,
    update(t: number) {
      armillary.rotation.y = t * 0.22;
      waterRings.forEach((m, i) => {
        const phase = (t * 0.13 + i / 3) % 1;
        m.scale.set(2 + phase * 8, 1 + phase * 4, 1);
        m.visible = phase < 0.93;
      });
    },
  };
}
