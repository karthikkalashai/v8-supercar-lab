import * as THREE from 'three';
import type { CarMaterials } from './materials';
import { createPartGroup, finalizePartGroup, makeStrutGeo, mergeOrThrow, toLocal } from './helpers';
import type { Vec3 } from '../../types';

export function buildChassisParts(mats: CarMaterials): Map<string, THREE.Group> {
  const parts = new Map<string, THREE.Group>();

  // 1. Aluminum spaceframe (extruded tubular chassis cage)
  {
    const { group, mount } = createPartGroup('spaceframe');
    const L = (p: Vec3) => toLocal(p, mount);
    const geos: THREE.BufferGeometry[] = [];
    const rMain = 0.024;
    const rSub = 0.018;

    for (const s of [-1, 1] as const) {
      // Lower sill rails from front bulkhead to rear diffuser frame
      geos.push(makeStrutGeo(L([s * 0.62, 0.2, -1.68]), L([s * 0.66, 0.2, -0.95]), rMain));
      geos.push(makeStrutGeo(L([s * 0.66, 0.2, -0.95]), L([s * 0.66, 0.2, 0.15]), rMain));
      geos.push(makeStrutGeo(L([s * 0.66, 0.2, 0.15]), L([s * 0.56, 0.22, 1.05]), rMain));
      geos.push(makeStrutGeo(L([s * 0.56, 0.22, 1.05]), L([s * 0.48, 0.24, 1.85]), rMain));

      // Upper sill / beltline rails
      geos.push(makeStrutGeo(L([s * 0.52, 0.54, -1.62]), L([s * 0.6, 0.6, -0.92]), rSub));
      geos.push(makeStrutGeo(L([s * 0.6, 0.6, -0.92]), L([s * 0.6, 0.6, 0.12]), rSub));
      geos.push(makeStrutGeo(L([s * 0.6, 0.6, 0.12]), L([s * 0.54, 0.58, 1.1]), rSub));
      geos.push(makeStrutGeo(L([s * 0.54, 0.58, 1.1]), L([s * 0.48, 0.5, 1.85]), rSub));

      // Cabin A-pillar, roof rail, and rear roll-hoop / B-pillar
      geos.push(makeStrutGeo(L([s * 0.6, 0.6, -0.82]), L([s * 0.48, 1.05, -0.28]), rSub));
      geos.push(makeStrutGeo(L([s * 0.48, 1.05, -0.28]), L([s * 0.48, 1.05, 0.16]), rSub));
      geos.push(makeStrutGeo(L([s * 0.48, 1.05, 0.16]), L([s * 0.6, 0.6, 0.12]), rMain));
      // Engine bay rear buttress braces
      geos.push(makeStrutGeo(L([s * 0.48, 1.05, 0.16]), L([s * 0.52, 0.58, 1.15]), rSub));

      // Vertical & diagonal shear struts
      geos.push(makeStrutGeo(L([s * 0.62, 0.2, -1.68]), L([s * 0.52, 0.54, -1.62]), rSub));
      geos.push(makeStrutGeo(L([s * 0.66, 0.2, -0.95]), L([s * 0.6, 0.6, -0.92]), rSub));
      geos.push(makeStrutGeo(L([s * 0.66, 0.2, 0.15]), L([s * 0.6, 0.6, 0.12]), rSub));
      geos.push(makeStrutGeo(L([s * 0.56, 0.22, 1.05]), L([s * 0.54, 0.58, 1.1]), rSub));
      geos.push(makeStrutGeo(L([s * 0.48, 0.24, 1.85]), L([s * 0.48, 0.5, 1.85]), rSub));

      // Front shock tower & suspension pick-up triangulations
      geos.push(makeStrutGeo(L([s * 0.52, 0.54, -1.62]), L([s * 0.48, 0.64, -1.325]), rSub));
      geos.push(makeStrutGeo(L([s * 0.48, 0.64, -1.325]), L([s * 0.6, 0.6, -0.92]), rSub));
      geos.push(makeStrutGeo(L([s * 0.48, 0.64, -1.325]), L([s * 0.52, 0.22, -1.325]), rSub));

      // Rear shock tower pick-up
      geos.push(makeStrutGeo(L([s * 0.54, 0.58, 1.1]), L([s * 0.52, 0.68, 1.325]), rSub));
      geos.push(makeStrutGeo(L([s * 0.52, 0.68, 1.325]), L([s * 0.48, 0.5, 1.85]), rSub));
      geos.push(makeStrutGeo(L([s * 0.52, 0.68, 1.325]), L([s * 0.52, 0.24, 1.325]), rSub));
    }

    // Crossmembers tying left & right rails
    const crossPairs: Array<[Vec3, Vec3]> = [
      [[-0.62, 0.2, -1.68], [0.62, 0.2, -1.68]],
      [[-0.52, 0.54, -1.62], [0.52, 0.54, -1.62]],
      [[-0.66, 0.2, -0.95], [0.66, 0.2, -0.95]],
      [[-0.6, 0.6, -0.92], [0.6, 0.6, -0.92]],
      [[-0.48, 1.05, -0.28], [0.48, 1.05, -0.28]],
      [[-0.48, 1.05, 0.16], [0.48, 1.05, 0.16]],
      [[-0.66, 0.2, 0.15], [0.66, 0.2, 0.15]],
      [[-0.6, 0.6, 0.12], [0.6, 0.6, 0.12]],
      [[-0.48, 0.24, 1.85], [0.48, 0.24, 1.85]],
      [[-0.48, 0.5, 1.85], [0.48, 0.5, 1.85]],
    ];
    for (const [a, b] of crossPairs) {
      geos.push(makeStrutGeo(L(a), L(b), rSub));
    }

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.spaceframe);
    group.add(mesh);
    parts.set('spaceframe', finalizePartGroup(group, 'spaceframe'));
  }

  // 2. Carbon floor and rear firewall
  {
    const { group, mount } = createPartGroup('carbon_floor');
    const L = (p: Vec3) => toLocal(p, mount);
    const geos: THREE.BufferGeometry[] = [];

    // Flat underbody floor pan
    const floorPan = new THREE.BoxGeometry(1.26, 0.024, 3.15);
    floorPan.translate(...L([0, 0.16, 0.02]));
    geos.push(floorPan);

    // Central spine tunnel
    const tunnel = new THREE.BoxGeometry(0.22, 0.12, 1.05);
    tunnel.translate(...L([0, 0.22, -0.45]));
    geos.push(tunnel);

    // Cabin-to-engine bulkhead firewall
    const firewall = new THREE.BoxGeometry(1.18, 0.42, 0.032);
    firewall.translate(...L([0, 0.4, 0.14]));
    geos.push(firewall);

    // Front footwell bulkhead
    const frontBulk = new THREE.BoxGeometry(1.12, 0.34, 0.028);
    frontBulk.translate(...L([0, 0.35, -0.95]));
    geos.push(frontBulk);

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.carbon);
    group.add(mesh);
    parts.set('carbon_floor', finalizePartGroup(group, 'carbon_floor'));
  }

  // 3. Front and rear crash structures
  {
    const { group, mount } = createPartGroup('crash_structures');
    const L = (p: Vec3) => toLocal(p, mount);
    const geos: THREE.BufferGeometry[] = [];

    // Front impact beam + twin crush cans
    const frontBeam = new THREE.BoxGeometry(1.18, 0.09, 0.08);
    frontBeam.translate(...L([0, 0.34, -2.02]));
    geos.push(frontBeam);

    for (const s of [-1, 1] as const) {
      const can = new THREE.BoxGeometry(0.11, 0.11, 0.32);
      can.translate(...L([s * 0.42, 0.34, -1.84]));
      geos.push(can);
    }

    // Rear crash bumper beam + crush boxes (positioned cleanly above the quad tailpipes)
    const rearBeam = new THREE.BoxGeometry(1.02, 0.075, 0.07);
    rearBeam.translate(...L([0, 0.50, 2.01]));
    geos.push(rearBeam);

    for (const s of [-1, 1] as const) {
      const rCan = new THREE.BoxGeometry(0.08, 0.075, 0.16);
      rCan.translate(...L([s * 0.44, 0.50, 1.92]));
      geos.push(rCan);
    }

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.crashAlloy);
    group.add(mesh);
    parts.set('crash_structures', finalizePartGroup(group, 'crash_structures'));
  }

  return parts;
}
