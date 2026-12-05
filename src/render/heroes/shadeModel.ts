import * as T from 'three';
import { bentConeGeo, curvedBlade, geo, latheProfile } from '../kit';
import { createHumanoidRig } from '../anim/skeleton';

export const shadeProportions = {
  hipsY: 0.64,
  spineY: 0.2,
  chestY: 0.23,
  headY: 0.52,
  shoulderX: 0.34,
  shoulderY: 0.21,
  handY: -0.52,
  legX: 0.23,
  legY: -0.03,
  footY: -0.46,
};
const textile = (color: number) =>
  new T.MeshStandardMaterial({ color, roughness: 0.89 });
const silk = textile(0x742cac);
const scarfEdge = textile(0xa665cf);
const bronze = new T.MeshStandardMaterial({
  color: 0xd69e4c,
  metalness: 0.65,
  roughness: 0.34,
});
const blade = new T.MeshStandardMaterial({
  color: 0xe5d7ec,
  metalness: 0.2,
  roughness: 0.35,
});
const cowl = textile(0x46334f),
  coat = textile(0x623b51),
  dark = textile(0x342a3e);
const sand = textile(0xae8062),
  trim = textile(0xc78c68),
  leather = textile(0x4e3130);
const steel = textile(0x435675),
  glove = textile(0x372b46);
const shadow = new T.MeshBasicMaterial({ color: 0x110b17 });
const eyes = new T.MeshBasicMaterial({ color: 0xffeadb });

function mesh(
  parent: T.Object3D,
  name: string,
  geom: T.BufferGeometry,
  mat: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const node = new T.Mesh(geom, mat);
  node.name = name;
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}
function group(parent: T.Object3D, name: string, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  node.name = name;
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}
function plate(points: T.Vector2[]) {
  return new T.ExtrudeGeometry(new T.Shape(points), {
    depth: 0.027,
    bevelEnabled: true,
    bevelThickness: 0.011,
    bevelSize: 0.011,
    bevelSegments: 1,
  });
}
const daggerEdge = curvedBlade(0.47, 0.22, 0.125, 0.036);
export function makeShadeDagger(parent: T.Object3D, name: string) {
  const weapon = group(parent, name);
  const handle = mesh(
    weapon,
    'Wrapped grip',
    geo.cyl(0.047, 0.043, 0.172, 10),
    glove,
    0,
    -0.035,
  );
  for (let i = 0; i < 5; i++)
    mesh(
      handle,
      'Grip wrap',
      geo.tor(0.044, 0.006),
      silk,
      0,
      -0.063 + i * 0.031,
    ).rotation.x = Math.PI / 2;
  mesh(
    weapon,
    'Brass pommel',
    geo.cyl(0.05, 0.055, 0.027, 12),
    bronze,
    0,
    -0.123,
  );
  mesh(
    weapon,
    'Brass oval guard',
    geo.cyl(0.103, 0.093, 0.045, 16),
    bronze,
    0,
    0.066,
  ).scale.z = 0.68;
  mesh(weapon, 'Crescent blade', daggerEdge, blade, 0, 0.086);
  group(weapon, 'Trail tip', 0.22, 0.55);
  group(weapon, 'Trail heel', 0, 0.17);
  return weapon;
}
function finger(parent: T.Object3D, x: number, y: number) {
  const joint = group(parent, 'Finger', x, y, 0.029);
  mesh(joint, 'Curled finger', geo.cap(0.028, 0.067, 8), glove).rotation.z =
    Math.PI / 2;
  return joint;
}
function mountHand(socket: T.Group, name: string, side: number) {
  socket.userData.fixedGrip = true;
  const wrist = group(socket, name);
  wrist.rotation.set(0.78, side * 0.2, side * -0.18);
  mesh(
    wrist,
    'Glove palm',
    geo.sph(0.082, 12, 8),
    glove,
    -side * 0.021,
    -0.025,
    -0.039,
  ).scale.set(0.92, 1.17, 0.64);
  const fingers = group(wrist, side < 0 ? 'Throw fingers' : 'Sword fingers');
  for (let i = 0; i < 4; i++)
    finger(fingers, -side * 0.002, -0.084 + i * 0.033);
  mesh(
    fingers,
    'Glove thumb',
    geo.cap(0.033, 0.052, 8),
    glove,
    -side * 0.043,
    0.038,
    0.002,
  ).rotation.set(0.28, 0, side * 0.48);
  const dagger = makeShadeDagger(
    wrist,
    side > 0 ? 'Right dagger' : 'Left dagger',
  );
  if (side < 0) {
    dagger.rotation.y = Math.PI;
    group(wrist, 'Throw origin', 0, 0.044, 0.045);
  }
}
function scarf(
  parent: T.Object3D,
  name: string,
  width: number,
  length: number,
  z: number,
) {
  const joints: T.Group[] = [];
  let previous = parent;
  for (let i = 0; i < 5; i++) {
    const joint = group(
      previous,
      name + i,
      i === 0 ? -0.27 : -length / 5,
      i === 0 ? 0.26 : 0,
      i === 0 ? z : 0,
    );
    const w = width * (1 - i * 0.135),
      tipWidth = i === 4 ? w * 0.09 : w * 0.425;
    const shape = plate([
      new T.Vector2(-length / 5 - 0.052, -tipWidth),
      new T.Vector2(0.009, -w * 0.48),
      new T.Vector2(0.009, w * 0.53),
      new T.Vector2(-length / 5 - 0.052, tipWidth),
    ]);
    mesh(joint, 'Violet weave', shape, i === 4 ? scarfEdge : silk);
    if (i === 3)
      mesh(
        joint,
        'Sand stripe',
        geo.box(0.052, w, 0.005),
        trim,
        -length / 8,
        0,
        0.031,
      ).rotation.z = 0.13;
    previous = joint;
    joints.push(joint);
  }
  return joints;
}
/** Built as named modular mounts so the model can use the same animation contract as other heroes. */
export function authorShade() {
  const rig = createHumanoidRig(shadeProportions),
    { bones: b } = rig;
  const vest = latheProfile(
    'shade_v3_vest',
    [
      [0.001, -0.29],
      [0.265, -0.23],
      [0.235, -0.08],
      [0.305, 0.22],
      [0.246, 0.315],
      [0.001, 0.33],
    ],
    24,
  );
  mesh(b.chest, 'Wrapped tunic', vest, dark);
  mesh(
    b.chest,
    'Crossbody strap',
    geo.box(0.079, 0.64, 0.059, 0.012),
    leather,
    0.013,
    0.024,
    0.247,
  ).rotation.z = 0.62;
  mesh(
    b.chest,
    'Strap clasp',
    geo.oct(0.066),
    bronze,
    -0.112,
    0.18,
    0.269,
  ).scale.set(0.72, 0.85, 0.4);
  mesh(
    b.chest,
    'Shoulder plate',
    geo.sph(0.217, 18, 12),
    steel,
    0.323,
    0.235,
    0.018,
  ).scale.set(1.08, 0.62, 1.12);
  mesh(
    b.chest,
    'Shoulder edging',
    geo.tor(0.19, 0.022),
    bronze,
    0.322,
    0.226,
    0.012,
  ).rotation.x = Math.PI / 2;
  mesh(
    b.chest,
    'Folded scarf',
    geo.tor(0.274, 0.079),
    silk,
    0,
    0.302,
    0.027,
  ).rotation.x = Math.PI / 2;
  scarf(b.chest, 'Upper scarf ', 0.16, 0.84, -0.124);
  scarf(b.chest, 'Lower scarf ', 0.126, 0.65, -0.149);
  mesh(
    b.hips,
    'Leather belt',
    geo.cyl(0.274, 0.279, 0.095, 24),
    leather,
    0,
    0.22,
    0,
  );
  mesh(
    b.hips,
    'Buckle',
    geo.box(0.12, 0.092, 0.046, 0.016),
    bronze,
    0,
    0.223,
    0.285,
  );
  mesh(
    b.hips,
    'Buckle inset',
    geo.box(0.062, 0.05, 0.012, 0.008),
    dark,
    0,
    0.223,
    0.309,
  );
  const beltSpike = group(b.hips, 'Belt throwing spike', -0.21, 0.175, 0.247);
  mesh(
    beltSpike,
    'Spike handle',
    geo.cyl(0.022, 0.024, 0.127, 8),
    glove,
  ).rotation.z = -1.35;
  mesh(
    beltSpike,
    'Spike point',
    geo.oct(0.064),
    blade,
    0.089,
    0.018,
    0,
  ).scale.set(1.17, 0.39, 0.34);
  for (const side of [-1, 1]) {
    const leg = side < 0 ? b.leftLeg : b.rightLeg,
      foot = side < 0 ? b.leftFoot : b.rightFoot;
    mesh(leg, 'Trousers', geo.cap(0.129, 0.2, 12), dark, 0, -0.13);
    mesh(leg, 'Sand gaiter', geo.cyl(0.115, 0.1, 0.225, 12), sand, 0, -0.335);
    for (let i = 0; i < 3; i++)
      mesh(
        leg,
        'Gaiter wrap',
        geo.tor(0.105 + i * 0.006, 0.014),
        i === 1 ? trim : leather,
        0,
        -0.41 + i * 0.053,
      ).rotation.set(Math.PI * 0.48, 0, side * 0.12);
    mesh(
      foot,
      'Soft boot',
      geo.box(0.239, 0.177, 0.335, 0.065),
      leather,
      0,
      -0.038,
      0.046,
    );
    mesh(
      foot,
      'Boot sole',
      geo.box(0.247, 0.046, 0.348, 0.022),
      dark,
      0,
      -0.12,
      0.055,
    );
    const flap = group(b.hips, 'Split coat panel', side * 0.17, 0.18, 0.175);
    flap.rotation.set(-0.19, side * 0.35, side * 0.19);
    const panel = plate([
      new T.Vector2(-0.14, 0),
      new T.Vector2(0.14, 0),
      new T.Vector2(0.167, -0.32),
      new T.Vector2(0, -0.44),
      new T.Vector2(-0.144, -0.285),
    ]);
    mesh(flap, 'Copper hem', panel, trim);
    mesh(flap, 'Aubergine cloth', panel, coat, 0, -0.017, 0.023).scale.set(
      0.87,
      0.85,
      1,
    );
    const lozenge = mesh(
      flap,
      'Woven lozenge',
      geo.box(0.052, 0.052, 0.011, 0.003),
      trim,
      0,
      -0.252,
      0.061,
    );
    lozenge.rotation.z = Math.PI / 4;
    const backFlap = mesh(
      b.hips,
      'Coat rear lining',
      panel,
      coat,
      side * 0.169,
      0.16,
      -0.205,
    );
    backFlap.rotation.set(0.27, side * -0.29, side * 0.23);
    const sheath = group(
      b.hips,
      'Empty hip sheath',
      side * 0.267,
      0.105,
      -0.015,
    );
    sheath.rotation.set(0.24, 0, side * 0.27);
    mesh(
      sheath,
      'Scabbard leather',
      geo.box(0.099, 0.49, 0.082, 0.034),
      leather,
      0,
      -0.134,
    );
    mesh(
      sheath,
      'Scabbard throat',
      geo.box(0.109, 0.055, 0.092, 0.014),
      bronze,
      0,
      0.095,
    );
    mesh(
      sheath,
      'Scabbard tip',
      geo.box(0.102, 0.065, 0.087, 0.016),
      bronze,
      0,
      -0.346,
    );
    const shoulder = side < 0 ? b.leftShoulder : b.rightShoulder;
    shoulder.rotation.set(-0.61, 0, side * 0.34);
    mesh(shoulder, 'Sleeve', geo.cap(0.096, 0.25, 12), dark, 0, -0.163);
    mesh(
      shoulder,
      'Forearm wraps',
      geo.cyl(0.098, 0.08, 0.205, 14),
      sand,
      0,
      -0.379,
    );
    for (let i = 0; i < 4; i++)
      mesh(
        shoulder,
        'Wrap overlap',
        geo.tor(0.082 + i * 0.004, 0.011),
        i % 2 ? trim : leather,
        0,
        -0.47 + i * 0.047,
      ).rotation.set(Math.PI / 2, 0, side * 0.15);
  }
  mesh(
    b.head,
    'Low hood',
    geo.sph(0.413, 24, 16),
    cowl,
    0,
    0.028,
    -0.039,
  ).scale.set(1, 0.91, 1.06);
  const fold = mesh(
    b.head,
    'Swept hood tail',
    bentConeGeo(0.205, 0.44, 0.023, -0.18, 20, 9),
    cowl,
    0,
    0.168,
    -0.17,
  );
  fold.rotation.x = -0.92;
  mesh(
    b.head,
    'Tail base fold',
    geo.sph(0.218, 16, 10),
    cowl,
    0,
    0.125,
    -0.156,
  ).scale.set(1, 0.62, 0.81);
  for (let i = 0; i < 6; i++) {
    const angle = 0.65 + i * 0.22;
    mesh(
      b.head,
      'Hood topstitch',
      geo.box(0.021, 0.008, 0.011, 0.002),
      trim,
      0.29 * Math.cos(angle),
      0.027 + 0.29 * Math.sin(angle),
      -0.272 - 0.087 * Math.cos(angle),
    ).rotation.z = angle + 0.5;
  }
  mesh(
    b.head,
    'Face shadow',
    geo.sph(0.335, 24, 16),
    shadow,
    0,
    -0.015,
    0.232,
  ).scale.set(1, 0.88, 0.55);
  mesh(
    b.head,
    'Hood seam',
    new T.TorusGeometry(0.322, 0.016, 9, 32),
    scarfEdge,
    0,
    -0.014,
    0.262,
  ).scale.y = 0.89;
  mesh(
    b.head,
    'Stitched face veil',
    geo.sph(0.289, 20, 12),
    coat,
    0,
    -0.136,
    0.312,
  ).scale.set(1, 0.47, 0.43);
  for (let i = 0; i < 5; i++)
    mesh(
      b.head,
      'Veil stitch',
      geo.box(0.017, 0.011, 0.008, 0.002),
      trim,
      0,
      -0.08 - i * 0.028,
      0.434 - i * i * 0.0019,
    ).rotation.z = i % 2 ? 0.25 : -0.25;
  mesh(b.head, 'Brow clasp', geo.oct(0.051), bronze, 0, 0.265, 0.278).scale.set(
    0.71,
    1,
    0.61,
  );
  for (const side of [-1, 1]) {
    mesh(
      b.head,
      'Eye',
      geo.box(0.126, 0.041, 0.024, 0.012),
      eyes,
      side * 0.131,
      0.017,
      0.391,
    ).rotation.z = side * 0.3;
    mesh(
      b.head,
      'Veil clasp',
      geo.oct(0.036),
      bronze,
      side * 0.255,
      -0.118,
      0.364,
    ).scale.set(0.8, 1, 0.6);
  }
  mountHand(b.weaponSocket, 'Right grip', 1);
  mountHand(b.offhandSocket, 'Left grip', -1);
  return rig;
}
