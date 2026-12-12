import * as THREE from 'three';
import { PARTS } from './partsCatalog';
import { createCarMaterials, type CarMaterials } from './build/materials';
import { buildChassisParts } from './build/chassis';
import { buildEngineParts, type EngineVisualRig } from './build/engine';
import { buildIntakeExhaustParts } from './build/intakeExhaust';
import { buildDrivetrainParts, type DrivetrainVisualRig } from './build/drivetrain';
import { buildSuspensionParts } from './build/suspension';
import { buildBrakeParts } from './build/brakes';
import { buildWheelParts } from './build/wheels';
import { buildSteeringParts } from './build/steering';
import { buildAncillaryParts } from './build/ancillaries';
import type { EngineSnapshot } from './engineSim';
import type { PartSpec } from '../types';

export interface PartAssembly {
  spec: PartSpec;
  group: THREE.Group;
  mountPosition: THREE.Vector3;
  explodeVector: THREE.Vector3;
}

export interface CarAssembly {
  root: THREE.Group;
  materials: CarMaterials;
  parts: Map<string, PartAssembly>;
  updateEngine: (snapshot: EngineSnapshot) => void;
  dispose: () => void;
}

export function buildCarAssembly(): CarAssembly {
  const root = new THREE.Group();
  root.name = 'V8SupercarCore';

  const materials = createCarMaterials();

  const rawGroups = new Map<string, THREE.Group>();
  const register = (map: Map<string, THREE.Group>) => {
    for (const [id, grp] of map.entries()) {
      rawGroups.set(id, grp);
    }
  };

  register(buildChassisParts(materials));
  const engineRig: EngineVisualRig = buildEngineParts(materials);
  register(engineRig.parts);
  register(buildIntakeExhaustParts(materials));
  const drivetrainRig: DrivetrainVisualRig = buildDrivetrainParts(materials);
  register(drivetrainRig.parts);
  register(buildSuspensionParts(materials));
  register(buildBrakeParts(materials));
  register(buildWheelParts(materials));
  register(buildSteeringParts(materials));
  register(buildAncillaryParts(materials));

  const parts = new Map<string, PartAssembly>();

  for (const spec of PARTS) {
    const group = rawGroups.get(spec.id);
    if (!group) {
      throw new Error(`carBuilder missing procedural geometry for part "${spec.id}"`);
    }
    root.add(group);
    const explodeVec = new THREE.Vector3(...spec.explode.vector);
    if (explodeVec.lengthSq() > 1e-6) {
      explodeVec.normalize().multiplyScalar(spec.explode.distance);
    }
    parts.set(spec.id, {
      spec,
      group,
      mountPosition: new THREE.Vector3(...spec.mountPos),
      explodeVector: explodeVec,
    });
  }

  if (parts.size !== PARTS.length) {
    throw new Error(`Expected ${PARTS.length} car assemblies, built ${parts.size}`);
  }

  const updateEngine = (snapshot: EngineSnapshot) => {
    engineRig.update(snapshot);
    drivetrainRig.update(snapshot);
  };

  const dispose = () => {
    engineRig.dispose();
    materials.dispose();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
  };

  return {
    root,
    materials,
    parts,
    updateEngine,
    dispose,
  };
}
