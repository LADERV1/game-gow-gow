import { mkdir, writeFile } from 'node:fs/promises';
import {
  AnimationClip,
  QuaternionKeyframeTrack,
  VectorKeyframeTrack,
} from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { authorShade } from '../src/render/heroes/shadeModel';
import { shadeTwin, shadeThrow, shadeVeil } from '../src/explore/attackKits';
import {
  ANIM_CLIPS,
  createPoseBuffer,
  sampleClip,
} from '../src/render/anim/clips';
import { applyPoseToRig, bakeRestPose } from '../src/render/anim/skeleton';
import { ALL_BONE_IDS } from '../src/render/anim/types';

// GLTFExporter uses FileReader for binary buffers. Node already supplies Blob.
class BinaryReader {
  result: ArrayBuffer | null = null;
  onloadend?: () => void;
  readAsArrayBuffer(blob: Blob) {
    void blob.arrayBuffer().then((result) => {
      this.result = result;
      this.onloadend?.();
    });
  }
}
Object.assign(globalThis, { FileReader: BinaryReader });

const rig = authorShade();
rig.root.traverse((node) => {
  if (node.name) node.userData.shadePart = node.name;
});
bakeRestPose(rig);
const pose = createPoseBuffer();
const clips = [
  ANIM_CLIPS.idle,
  ANIM_CLIPS.run,
  ANIM_CLIPS.dash,
  shadeTwin,
  shadeThrow,
  shadeVeil,
];
const animations = clips.map((clip) => {
  const frameCount = Math.ceil(clip.duration * 48);
  const times = Array.from(
    { length: frameCount + 1 },
    (_, i) => (i / frameCount) * clip.duration,
  );
  const animated = ALL_BONE_IDS.filter((id) => id !== 'root');
  const transforms = animated.map((id) => ({
    id,
    positions: [] as number[],
    rotations: [] as number[],
  }));
  times.forEach((time) => {
    sampleClip(clip, time / clip.duration, pose);
    applyPoseToRig(rig, pose, 0);
    transforms.forEach(({ id, positions, rotations }) => {
      positions.push(...rig.bones[id].position.toArray());
      rotations.push(...rig.bones[id].quaternion.toArray());
    });
  });
  const tracks = transforms.flatMap(({ id, positions, rotations }) => [
    new VectorKeyframeTrack(id + '.position', times, positions),
    new QuaternionKeyframeTrack(id + '.quaternion', times, rotations),
  ]);
  return new AnimationClip(clip.id, clip.duration, tracks);
});
for (const id of ALL_BONE_IDS) {
  rig.bones[id].position.copy(rig.rest[id].pos);
  rig.bones[id].rotation.copy(rig.rest[id].rot);
  rig.bones[id].scale.copy(rig.rest[id].scale);
}
const data = await new GLTFExporter().parseAsync(rig.root, {
  binary: true,
  animations,
});
if (!(data instanceof ArrayBuffer))
  throw new Error('Dune Shade export must be a GLB');
const output = new URL('../src/render/heroes/models/', import.meta.url);
await mkdir(output, { recursive: true });
await writeFile(new URL('dune-shade-v3.glb', output), new Uint8Array(data));
console.log(
  'Exported Dune Shade',
  data.byteLength,
  'bytes with',
  animations.length,
  'animation clips',
);
