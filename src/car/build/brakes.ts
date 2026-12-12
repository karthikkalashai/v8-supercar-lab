import * as THREE from 'three';
import type { CarMaterials } from './materials';
import { createPartGroup, finalizePartGroup, mergeOrThrow } from './helpers';

interface BrakeCorner {
  suffix: 'fl' | 'fr' | 'rl' | 'rr';
  side: -1 | 1;
  isFront: boolean;
}

const BRAKE_CORNERS: readonly BrakeCorner[] = [
  { suffix: 'fl', side: -1, isFront: true },
  { suffix: 'fr', side: 1, isFront: true },
  { suffix: 'rl', side: -1, isFront: false },
  { suffix: 'rr', side: 1, isFront: false },
];

export function buildBrakeParts(mats: CarMaterials): Map<string, THREE.Group> {
  const parts = new Map<string, THREE.Group>();

  for (const c of BRAKE_CORNERS) {
    const rotorRadius = c.isFront ? 0.195 : 0.178;

    // 1. Carbon-ceramic vented brake disc + aluminum hat
    {
      const partId = `brake_disc_${c.suffix}`;
      const { group } = createPartGroup(partId);

      const rotorGeo = new THREE.CylinderGeometry(rotorRadius, rotorRadius, 0.032, 32);
      rotorGeo.rotateZ(Math.PI / 2);
      const rotorMesh = new THREE.Mesh(rotorGeo, mats.brakeRotor);
      group.add(rotorMesh);

      const hatGeo = new THREE.CylinderGeometry(0.088, 0.095, 0.046, 20);
      hatGeo.rotateZ(Math.PI / 2);
      hatGeo.translate(c.side * 0.008, 0, 0);
      const hatMesh = new THREE.Mesh(hatGeo, mats.brakeHat);
      group.add(hatMesh);

      parts.set(partId, finalizePartGroup(group, partId));
    }

    // 2. Anodized monobloc brake caliper
    {
      const partId = `brake_caliper_${c.suffix}`;
      const { group } = createPartGroup(partId);
      const geos: THREE.BufferGeometry[] = [];

      const caliperLen = c.isFront ? 0.165 : 0.135;
      const body = new THREE.BoxGeometry(0.082, caliperLen, 0.075);
      geos.push(body);

      const bridge = new THREE.BoxGeometry(0.09, caliperLen * 0.65, 0.05);
      bridge.translate(0, 0, c.isFront ? -0.025 : 0.025);
      geos.push(bridge);

      const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.caliperOrange);
      group.add(mesh);
      parts.set(partId, finalizePartGroup(group, partId));
    }
  }

  return parts;
}
