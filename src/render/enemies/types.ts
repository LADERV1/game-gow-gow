import * as THREE from 'three';
import type { EnemyDef, EnemyTypeId } from '../../data/types';

export interface PrimaryMeshSlot {
  mesh: THREE.Mesh;
  baseMat: THREE.Material;
}

export interface EnemyAnimParts {
  spinHalo?: THREE.Object3D;
  spinRings?: THREE.Object3D[];
  arms?: THREE.Object3D[];
  crown?: THREE.Object3D;
  core?: THREE.Object3D;
}

/** Smooth per-instance damped animation state (zero snap between chase, windup, attack, hit!) */
export interface EnemyAnimRuntime {
  pitch: number;
  roll: number;
  hopY: number;
  armLift: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

export interface EnemyVisual {
  id: number;
  typeId: EnemyTypeId;
  root: THREE.Group;
  body: THREE.Group;
  telegraphRing: THREE.Mesh;
  primaryMeshes: PrimaryMeshSlot[];
  animParts: EnemyAnimParts;
  animState: EnemyAnimRuntime;
  currentTint: 'base' | 'flash' | 'burn' | 'root';
}

export type EnemyBlueprint = (
  body: THREE.Group,
  def: EnemyDef,
  animParts: EnemyAnimParts
) => void;
