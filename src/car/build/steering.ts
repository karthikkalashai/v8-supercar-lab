import * as THREE from 'three';
import type { CarMaterials } from './materials';
import { createPartGroup, finalizePartGroup, makeStrutGeo, mergeOrThrow, toLocal } from './helpers';
import type { Vec3 } from '../../types';

export function buildSteeringParts(mats: CarMaterials): Map<string, THREE.Group> {
  const parts = new Map<string, THREE.Group>();

  // 1. Steering rack and tie rods
  {
    const { group, mount } = createPartGroup('steering_rack');
    const L = (p: Vec3) => toLocal(p, mount);
    const geos: THREE.BufferGeometry[] = [];

    // Main rack housing across front bulkhead
    const housing = new THREE.CylinderGeometry(0.026, 0.026, 0.72, 14);
    housing.rotateZ(Math.PI / 2);
    housing.translate(...L([0, 0.30, -1.20]));
    geos.push(housing);

    // Left & right tie rods extending to front uprights
    geos.push(makeStrutGeo(L([-0.36, 0.30, -1.20]), L([-0.72, 0.32, -1.26]), 0.011, 10));
    geos.push(makeStrutGeo(L([0.36, 0.30, -1.20]), L([0.72, 0.32, -1.26]), 0.011, 10));

    // Pinion input tower
    const pinion = new THREE.CylinderGeometry(0.022, 0.022, 0.09, 12);
    pinion.rotateX(0.45);
    pinion.translate(...L([-0.24, 0.34, -1.16]));
    geos.push(pinion);

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.machinedAluminum);
    group.add(mesh);
    parts.set('steering_rack', finalizePartGroup(group, 'steering_rack'));
  }

  // 2. Steering column and flat-bottom wheel
  {
    const { group, mount } = createPartGroup('steering_column');
    const L = (p: Vec3) => toLocal(p, mount);

    // Column shaft from rack pinion up to driver position
    const shaftGeo = makeStrutGeo(L([-0.25, 0.36, -1.14]), L([-0.36, 0.74, -0.70]), 0.018, 12);
    const shaftMesh = new THREE.Mesh(shaftGeo, mats.forgedSteel);
    group.add(shaftMesh);

    // Steering wheel rim + hub + spokes
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(...L([-0.36, 0.74, -0.70]));
    wheelGroup.rotation.x = -0.32;

    const rimGeo = new THREE.TorusGeometry(0.165, 0.018, 12, 32);
    wheelGroup.add(new THREE.Mesh(rimGeo, mats.alcantara));

    const hubGeos: THREE.BufferGeometry[] = [];
    const hub = new THREE.CylinderGeometry(0.048, 0.048, 0.036, 16);
    hub.rotateX(Math.PI / 2);
    hubGeos.push(hub);

    // Three carbon spokes
    hubGeos.push(makeStrutGeo([-0.155, 0, 0], [0.155, 0, 0], 0.012, 8));
    hubGeos.push(makeStrutGeo([0, 0, 0], [0, -0.155, 0], 0.013, 8));
    wheelGroup.add(new THREE.Mesh(mergeOrThrow(hubGeos), mats.carbon));

    group.add(wheelGroup);
    parts.set('steering_column', finalizePartGroup(group, 'steering_column'));
  }

  return parts;
}
