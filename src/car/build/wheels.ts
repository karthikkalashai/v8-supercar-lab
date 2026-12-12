import * as THREE from 'three';
import type { CarMaterials } from './materials';
import { createPartGroup, finalizePartGroup, mergeOrThrow } from './helpers';

interface WheelCorner {
  suffix: 'fl' | 'fr' | 'rl' | 'rr';
  side: -1 | 1;
  width: number;
}

const WHEEL_CORNERS: readonly WheelCorner[] = [
  { suffix: 'fl', side: -1, width: 0.245 },
  { suffix: 'fr', side: 1, width: 0.245 },
  { suffix: 'rl', side: -1, width: 0.305 },
  { suffix: 'rr', side: 1, width: 0.305 },
];

export function buildWheelParts(mats: CarMaterials): Map<string, THREE.Group> {
  const parts = new Map<string, THREE.Group>();

  for (const c of WHEEL_CORNERS) {
    const partId = `wheel_${c.suffix}`;
    const { group } = createPartGroup(partId);

    const outerRadius = 0.35; // 20" wheel + low-profile tyre -> axle center at y = 0.35m
    const rimRadius = 0.255;

    // 1. Tyre carcass (smooth hollow profile built via LatheGeometry rotated onto X axle)
    const halfW = c.width * 0.5;
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(rimRadius, -halfW * 0.88),
      new THREE.Vector2(outerRadius - 0.018, -halfW),
      new THREE.Vector2(outerRadius, -halfW * 0.82),
      new THREE.Vector2(outerRadius, halfW * 0.82),
      new THREE.Vector2(outerRadius - 0.018, halfW),
      new THREE.Vector2(rimRadius, halfW * 0.88),
      new THREE.Vector2(rimRadius, -halfW * 0.88),
    ];
    const tyreGeo = new THREE.LatheGeometry(profile, 36);
    tyreGeo.rotateZ(Math.PI / 2);
    const tyreMesh = new THREE.Mesh(tyreGeo, mats.tyreRubber);
    group.add(tyreMesh);

    // 2. Forged 10-spoke alloy rim barrel + spokes merged into 1 draw call
    const rimGeos: THREE.BufferGeometry[] = [];

    // Outer & inner rim barrel
    const barrel = new THREE.CylinderGeometry(rimRadius, rimRadius, c.width * 0.86, 32, 1, true);
    barrel.rotateZ(Math.PI / 2);
    rimGeos.push(barrel);

    // Central hub ring
    const hubRing = new THREE.CylinderGeometry(0.068, 0.072, 0.055, 20);
    hubRing.rotateZ(Math.PI / 2);
    hubRing.translate(c.side * (halfW * 0.42), 0, 0);
    rimGeos.push(hubRing);

    // 10 Y-style forged spokes
    const spokeCount = 10;
    const spokeX = c.side * (halfW * 0.52);
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const spoke = new THREE.BoxGeometry(0.018, rimRadius - 0.058, 0.02);
      spoke.translate(0, (rimRadius + 0.058) * 0.5, 0);
      spoke.rotateX(a);
      spoke.translate(spokeX, 0, 0);
      rimGeos.push(spoke);
    }

    const rimMesh = new THREE.Mesh(mergeOrThrow(rimGeos), mats.wheelRim);
    group.add(rimMesh);

    // 3. Signature copper anodized center-lock hub nut (matching reference mockups)
    const nutGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.036, 12);
    nutGeo.rotateZ(Math.PI / 2);
    nutGeo.translate(c.side * (halfW * 0.62), 0, 0);
    const nutMesh = new THREE.Mesh(nutGeo, mats.centerLockCopper);
    group.add(nutMesh);

    parts.set(partId, finalizePartGroup(group, partId));
  }

  return parts;
}
