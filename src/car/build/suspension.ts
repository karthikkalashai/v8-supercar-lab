import * as THREE from 'three';
import type { CarMaterials } from './materials';
import {
  createPartGroup,
  finalizePartGroup,
  makeCoilSpringGeo,
  makeStrutGeo,
  mergeOrThrow,
  toLocal,
} from './helpers';
import type { Vec3 } from '../../types';

interface CornerDef {
  suffix: 'fl' | 'fr' | 'rl' | 'rr';
  side: -1 | 1;
  z: number;
  uprightX: number;
  chassisX: number;
}

const CORNERS: readonly CornerDef[] = [
  { suffix: 'fl', side: -1, z: -1.325, uprightX: -0.74, chassisX: -0.5 },
  { suffix: 'fr', side: 1, z: -1.325, uprightX: 0.74, chassisX: 0.5 },
  { suffix: 'rl', side: -1, z: 1.325, uprightX: -0.76, chassisX: -0.52 },
  { suffix: 'rr', side: 1, z: 1.325, uprightX: 0.76, chassisX: 0.52 },
];

export function buildSuspensionParts(mats: CarMaterials): Map<string, THREE.Group> {
  const parts = new Map<string, THREE.Group>();

  for (const c of CORNERS) {
    // 1. Double wishbones (upper + lower A-arms)
    {
      const partId = `wishbones_${c.suffix}`;
      const { group, mount } = createPartGroup(partId);
      const L = (p: Vec3) => toLocal(p, mount);
      const geos: THREE.BufferGeometry[] = [];
      const rArm = 0.013;

      // Lower A-arm
      geos.push(makeStrutGeo(L([c.chassisX, 0.24, c.z - 0.16]), L([c.uprightX, 0.25, c.z]), rArm));
      geos.push(makeStrutGeo(L([c.chassisX, 0.24, c.z + 0.16]), L([c.uprightX, 0.25, c.z]), rArm));
      // Upper A-arm
      geos.push(makeStrutGeo(L([c.chassisX, 0.45, c.z - 0.13]), L([c.uprightX, 0.46, c.z]), rArm * 0.9));
      geos.push(makeStrutGeo(L([c.chassisX, 0.45, c.z + 0.13]), L([c.uprightX, 0.46, c.z]), rArm * 0.9));

      const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.machinedAluminum);
      group.add(mesh);
      parts.set(partId, finalizePartGroup(group, partId));
    }

    // 2. Coilover (yellow helical spring + dark adaptive damper tube)
    {
      const partId = `coilover_${c.suffix}`;
      const { group, mount } = createPartGroup(partId);
      const L = (p: Vec3) => toLocal(p, mount);

      const bottomPt = new THREE.Vector3(...L([c.uprightX - c.side * 0.07, 0.28, c.z]));
      const topPt = new THREE.Vector3(...L([c.chassisX + c.side * 0.03, 0.68, c.z]));
      const dir = new THREE.Vector3().subVectors(topPt, bottomPt);
      const len = dir.length();
      const mid = new THREE.Vector3().addVectors(bottomPt, topPt).multiplyScalar(0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());

      const coilUnit = new THREE.Group();
      coilUnit.position.copy(mid);
      coilUnit.quaternion.copy(quat);

      const damperGeo = new THREE.CylinderGeometry(0.018, 0.015, len, 12);
      const damperMesh = new THREE.Mesh(damperGeo, mats.damperBody);
      coilUnit.add(damperMesh);

      const springGeo = makeCoilSpringGeo(0.036, 0.0065, len * 0.72, 7.5, 84, 7);
      const springMesh = new THREE.Mesh(springGeo, mats.coilSpringYellow);
      coilUnit.add(springMesh);

      group.add(coilUnit);
      parts.set(partId, finalizePartGroup(group, partId));
    }

    // 3. CNC billet upright & hub carrier
    {
      const partId = `upright_${c.suffix}`;
      const { group } = createPartGroup(partId);
      const geos: THREE.BufferGeometry[] = [];

      const body = new THREE.BoxGeometry(0.055, 0.23, 0.11);
      geos.push(body);

      const hub = new THREE.CylinderGeometry(0.052, 0.052, 0.08, 16);
      hub.rotateZ(Math.PI / 2);
      hub.translate(c.side * 0.03, 0, 0);
      geos.push(hub);

      const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.machinedAluminum);
      group.add(mesh);
      parts.set(partId, finalizePartGroup(group, partId));
    }
  }

  return parts;
}
