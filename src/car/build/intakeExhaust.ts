import * as THREE from 'three';
import type { CarMaterials } from './materials';
import { createPartGroup, finalizePartGroup, mergeOrThrow, toLocal } from './helpers';
import type { Vec3 } from '../../types';

export function buildIntakeExhaustParts(mats: CarMaterials): Map<string, THREE.Group> {
  const parts = new Map<string, THREE.Group>();

  // 1. Intake plenum and 8 equal-length curved runners
  {
    const { group, mount } = createPartGroup('intake_plenum');
    const L = (p: Vec3) => toLocal(p, mount);
    const geos: THREE.BufferGeometry[] = [];

    // Main central airbox plenum sitting in the V-valley
    const plenum = new THREE.BoxGeometry(0.24, 0.095, 0.50);
    plenum.translate(...L([0, 0.85, 0.55]));
    geos.push(plenum);

    // Front twin throttle bodies
    for (const sx of [-0.065, 0.065]) {
      const tb = new THREE.CylinderGeometry(0.032, 0.032, 0.08, 14);
      tb.rotateX(Math.PI / 2);
      tb.translate(...L([sx, 0.85, 0.26]));
      geos.push(tb);
    }

    // 8 curved runners feeding both cylinder heads
    const zPositions = [0.37, 0.49, 0.61, 0.73];
    for (const side of [-1, 1] as const) {
      for (const z of zPositions) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(...L([side * 0.08, 0.83, z])),
          new THREE.Vector3(...L([side * 0.16, 0.78, z])),
          new THREE.Vector3(...L([side * 0.19, 0.67, z])),
        ]);
        geos.push(new THREE.TubeGeometry(curve, 12, 0.018, 10, false));
      }
    }

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.plenumAlloy);
    group.add(mesh);
    parts.set('intake_plenum', finalizePartGroup(group, 'intake_plenum'));
  }

  // 2 & 3. Left & Right 4-into-1 tubular exhaust headers + catalytic collectors
  const buildHeader = (side: 'left' | 'right') => {
    const partId = side === 'left' ? 'exhaust_headers_l' : 'exhaust_headers_r';
    const s = side === 'left' ? -1 : 1;
    const { group, mount } = createPartGroup(partId);
    const L = (p: Vec3) => toLocal(p, mount);
    const geos: THREE.BufferGeometry[] = [];

    const zPorts = [0.37, 0.49, 0.61, 0.73];
    for (let i = 0; i < zPorts.length; i++) {
      const zp = zPorts[i];
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(...L([s * 0.30, 0.56, zp])),
        new THREE.Vector3(...L([s * 0.41, 0.49, zp + 0.04])),
        new THREE.Vector3(...L([s * 0.41, 0.35, zp + 0.15])),
        new THREE.Vector3(...L([s * 0.31, 0.33, 1.06])),
      ]);
      geos.push(new THREE.TubeGeometry(curve, 18, 0.019, 10, false));
    }

    // 4-into-1 collector + catalytic converter can + mid-pipe to rear silencer
    const cat = new THREE.CylinderGeometry(0.048, 0.042, 0.22, 14);
    cat.rotateX(Math.PI / 2);
    cat.translate(...L([s * 0.31, 0.33, 1.22]));
    geos.push(cat);

    const midPipe = new THREE.CatmullRomCurve3([
      new THREE.Vector3(...L([s * 0.31, 0.33, 1.34])),
      new THREE.Vector3(...L([s * 0.27, 0.35, 1.56])),
      new THREE.Vector3(...L([s * 0.22, 0.38, 1.72])),
    ]);
    geos.push(new THREE.TubeGeometry(midPipe, 14, 0.026, 10, false));

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.exhaustHeader);
    group.add(mesh);
    parts.set(partId, finalizePartGroup(group, partId));
  };
  buildHeader('left');
  buildHeader('right');

  // 4. Rear titanium silencer box and quad tailpipes
  {
    const { group, mount } = createPartGroup('silencer_tailpipes');
    const L = (p: Vec3) => toLocal(p, mount);
    const geos: THREE.BufferGeometry[] = [];

    // Main transverse muffler box
    const box = new THREE.BoxGeometry(0.76, 0.18, 0.22);
    box.translate(...L([0, 0.39, 1.82]));
    geos.push(box);

    // Quad 95mm tailpipes protruding cleanly at rear fascia
    for (const tx of [-0.30, -0.19, 0.19, 0.30]) {
      const tip = new THREE.CylinderGeometry(0.036, 0.036, 0.22, 16);
      tip.rotateX(Math.PI / 2);
      tip.translate(...L([tx, 0.37, 2.02]));
      geos.push(tip);
    }

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.exhaustTitanium);
    group.add(mesh);
    parts.set('silencer_tailpipes', finalizePartGroup(group, 'silencer_tailpipes'));
  }

  return parts;
}
