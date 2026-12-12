import * as THREE from 'three';
import type { CarMaterials } from './materials';
import { createPartGroup, finalizePartGroup, makeStrutGeo, mergeOrThrow, toLocal } from './helpers';
import type { EngineSnapshot } from '../engineSim';
import type { Vec3 } from '../../types';

export interface DrivetrainVisualRig {
  parts: Map<string, THREE.Group>;
  update: (snapshot: EngineSnapshot) => void;
}

export function buildDrivetrainParts(mats: CarMaterials): DrivetrainVisualRig {
  const parts = new Map<string, THREE.Group>();

  // 1. Lightweight flywheel (spins with crankshaft)
  const flywheelSpin = new THREE.Group();
  {
    const { group } = createPartGroup('flywheel');
    const geos: THREE.BufferGeometry[] = [];

    const disc = new THREE.CylinderGeometry(0.125, 0.125, 0.024, 28);
    disc.rotateX(Math.PI / 2);
    geos.push(disc);

    // Starter ring gear notches around perimeter
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const tooth = new THREE.BoxGeometry(0.014, 0.018, 0.026);
      tooth.rotateZ(a);
      tooth.translate(Math.cos(a) * 0.126, Math.sin(a) * 0.126, 0);
      geos.push(tooth);
    }

    flywheelSpin.add(new THREE.Mesh(mergeOrThrow(geos), mats.forgedSteel));
    group.add(flywheelSpin);
    parts.set('flywheel', finalizePartGroup(group, 'flywheel'));
  }

  // 2. Twin-plate clutch (spins with flywheel)
  const clutchSpin = new THREE.Group();
  {
    const { group } = createPartGroup('clutch');
    const geos: THREE.BufferGeometry[] = [];

    const cover = new THREE.CylinderGeometry(0.105, 0.115, 0.055, 24);
    cover.rotateX(Math.PI / 2);
    geos.push(cover);

    const hub = new THREE.CylinderGeometry(0.036, 0.036, 0.075, 14);
    hub.rotateX(Math.PI / 2);
    geos.push(hub);

    clutchSpin.add(new THREE.Mesh(mergeOrThrow(geos), mats.caliperOrange));
    group.add(clutchSpin);
    parts.set('clutch', finalizePartGroup(group, 'clutch'));
  }

  // 3. 7-speed ribbed cast aluminum transaxle
  {
    const { group, mount } = createPartGroup('transaxle');
    const L = (p: Vec3) => toLocal(p, mount);
    const geos: THREE.BufferGeometry[] = [];

    // Tapered bellhousing connecting to clutch
    const bell = new THREE.CylinderGeometry(0.135, 0.165, 0.22, 20);
    bell.rotateX(Math.PI / 2);
    bell.translate(...L([0, 0.36, 1.15]));
    geos.push(bell);

    // Main ribbed gearcase body
    const mainCase = new THREE.BoxGeometry(0.28, 0.22, 0.44);
    mainCase.translate(...L([0, 0.38, 1.44]));
    geos.push(mainCase);

    // Structural cooling ribs along top of transaxle
    for (let i = 0; i < 6; i++) {
      const rib = new THREE.BoxGeometry(0.30, 0.025, 0.024);
      rib.translate(...L([0, 0.49, 1.26 + i * 0.072]));
      geos.push(rib);
    }

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.transaxleCast);
    group.add(mesh);
    parts.set('transaxle', finalizePartGroup(group, 'transaxle'));
  }

  // 4. Limited-slip differential (nested at rear axle Z = 1.325)
  {
    const { group } = createPartGroup('differential');
    const geos: THREE.BufferGeometry[] = [];

    const carrier = new THREE.CylinderGeometry(0.088, 0.088, 0.19, 20);
    carrier.rotateZ(Math.PI / 2);
    geos.push(carrier);

    const ringGear = new THREE.CylinderGeometry(0.105, 0.105, 0.026, 24);
    ringGear.rotateZ(Math.PI / 2);
    ringGear.translate(-0.04, 0, 0);
    geos.push(ringGear);

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.forgedSteel);
    group.add(mesh);
    parts.set('differential', finalizePartGroup(group, 'differential'));
  }

  // 5 & 6. Rear left & right half-shafts with CV boots
  const buildHalfShaft = (side: 'left' | 'right') => {
    const partId = side === 'left' ? 'half_shaft_rl' : 'half_shaft_rr';
    const s = side === 'left' ? -1 : 1;
    const { group, mount } = createPartGroup(partId);
    const L = (p: Vec3) => toLocal(p, mount);
    const geos: THREE.BufferGeometry[] = [];

    // Axle bar from diff flange to rear upright hub
    geos.push(makeStrutGeo(L([s * 0.15, 0.35, 1.325]), L([s * 0.74, 0.35, 1.325]), 0.017, 12));

    // Inner & outer CV joint boots
    for (const xPos of [s * 0.2, s * 0.68]) {
      const boot = new THREE.CylinderGeometry(0.036, 0.032, 0.08, 14);
      boot.rotateZ(Math.PI / 2);
      boot.translate(...L([xPos, 0.35, 1.325]));
      geos.push(boot);
    }

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.forgedSteel);
    group.add(mesh);
    parts.set(partId, finalizePartGroup(group, partId));
  };
  buildHalfShaft('left');
  buildHalfShaft('right');

  const update = (snapshot: EngineSnapshot) => {
    flywheelSpin.rotation.z = -snapshot.crankAngleRad;
    clutchSpin.rotation.z = -snapshot.crankAngleRad;
  };

  return { parts, update };
}
