import * as THREE from 'three';
import type { CarMaterials } from './materials';
import { createPartGroup, finalizePartGroup, makeStrutGeo, mergeOrThrow, toLocal } from './helpers';
import type { Vec3 } from '../../types';

export function buildAncillaryParts(mats: CarMaterials): Map<string, THREE.Group> {
  const parts = new Map<string, THREE.Group>();

  // 1. Cooling: Twin front radiators and blue sill coolant lines
  {
    const { group, mount } = createPartGroup('radiators_lines');
    const L = (p: Vec3) => toLocal(p, mount);

    // Twin angled aluminum radiator cores at front
    const radGeos: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1] as const) {
      const core = new THREE.BoxGeometry(0.42, 0.24, 0.055);
      core.rotateX(0.32);
      core.translate(...L([s * 0.28, 0.34, -1.74]));
      radGeos.push(core);
    }
    group.add(new THREE.Mesh(mergeOrThrow(radGeos), mats.radiatorCore));

    // Twin signature blue coolant pipes running along the sills back to the mid-mounted V8
    const pipeGeos: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1] as const) {
      pipeGeos.push(makeStrutGeo(L([s * 0.44, 0.26, -1.72]), L([s * 0.56, 0.24, -1.05]), 0.018, 10));
      pipeGeos.push(makeStrutGeo(L([s * 0.56, 0.24, -1.05]), L([s * 0.56, 0.24, 0.25]), 0.018, 10));
      pipeGeos.push(makeStrutGeo(L([s * 0.56, 0.24, 0.25]), L([s * 0.22, 0.36, 0.32]), 0.018, 10));
    }
    group.add(new THREE.Mesh(mergeOrThrow(pipeGeos), mats.coolantBlue));

    parts.set('radiators_lines', finalizePartGroup(group, 'radiators_lines'));
  }

  // 2. Fuel and electrical: Mid-chassis baffled fuel tank
  {
    const { group } = createPartGroup('fuel_tank');
    const geos: THREE.BufferGeometry[] = [];

    const tankBody = new THREE.BoxGeometry(0.92, 0.30, 0.26);
    geos.push(tankBody);

    const fillerNeck = new THREE.CylinderGeometry(0.026, 0.026, 0.14, 12);
    fillerNeck.rotateZ(0.45);
    fillerNeck.translate(-0.46, 0.14, 0);
    geos.push(fillerNeck);

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.fuelCellDark);
    group.add(mesh);
    parts.set('fuel_tank', finalizePartGroup(group, 'fuel_tank'));
  }

  // 3. Fuel and electrical: Lithium starter battery
  {
    const { group } = createPartGroup('battery');
    const box = new THREE.BoxGeometry(0.22, 0.15, 0.14);
    group.add(new THREE.Mesh(box, mats.batteryCase));

    // Positive (red) and negative (metal) terminal posts
    const posPost = new THREE.CylinderGeometry(0.012, 0.012, 0.025, 10);
    posPost.translate(-0.06, 0.085, 0);
    group.add(new THREE.Mesh(posPost, mats.camCoverRed));

    const negPost = new THREE.CylinderGeometry(0.012, 0.012, 0.025, 10);
    negPost.translate(0.06, 0.085, 0);
    group.add(new THREE.Mesh(negPost, mats.machinedAluminum));

    parts.set('battery', finalizePartGroup(group, 'battery'));
  }

  // 4. Fuel and electrical: Alternator and starter motor
  {
    const { group } = createPartGroup('alternator_starter');
    const geos: THREE.BufferGeometry[] = [];

    // Alternator housing + pulley
    const alt = new THREE.CylinderGeometry(0.062, 0.062, 0.11, 16);
    alt.rotateX(Math.PI / 2);
    geos.push(alt);

    const pulley = new THREE.CylinderGeometry(0.032, 0.032, 0.022, 14);
    pulley.rotateX(Math.PI / 2);
    pulley.translate(0, 0, -0.068);
    geos.push(pulley);

    // Compact planetary starter motor beside lower crankcase
    const starter = new THREE.CylinderGeometry(0.042, 0.042, 0.15, 14);
    starter.rotateX(Math.PI / 2);
    starter.translate(-0.08, -0.04, 0.45);
    geos.push(starter);

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.castAluminum);
    group.add(mesh);
    parts.set('alternator_starter', finalizePartGroup(group, 'alternator_starter'));
  }

  return parts;
}
