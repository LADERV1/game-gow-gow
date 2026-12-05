"""Import the exported Shade with separate equipment and actions into Blender.

blender -b --python scripts/shade-blender.py -- GLB SOURCE_BLEND
"""
import sys
from pathlib import Path
import bpy

model, output = (Path(arg).resolve() for arg in sys.argv[sys.argv.index("--") + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 48
bpy.ops.import_scene.gltf(filepath=str(model))
starts = {"idle": (1, "Idle"), "run": (120, "Run"), "dash": (160, "Dash"),
          "attack_twin_cut": (184, "Twin Cut"), "attack_knife_throw": (224, "Knife Throw"),
          "cast_whirlwind": (260, "Veilstep")}
for obj in bpy.data.objects:
    if not obj.animation_data:
        continue
    obj.animation_data.action = None
    for track in obj.animation_data.nla_tracks:
        if track.name not in starts:
            continue
        frame, _ = starts[track.name]
        track.mute = False
        track.is_solo = False
        for strip in track.strips:
            duration = strip.frame_end - strip.frame_start
            strip.frame_end = frame + duration
            strip.frame_start = frame
            strip.extrapolation = 'NOTHING'
for frame, label in starts.values():
    scene.timeline_markers.new(label, frame=frame)
scene.frame_end = 310
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True)
