import * as THREE from 'three';
import type { CarMaterials } from './materials';
import { createPartGroup, finalizePartGroup, mergeOrThrow, toLocal } from './helpers';
import {
  CYLINDER_SPECS,
  FLAT_PLANE_THROWS,
  V8_BORE_M,
  V8_CRANK_RADIUS_M,
  V8_MAX_VALVE_LIFT_M,
  V8_ROD_LENGTH_M,
  type EngineSnapshot,
} from '../engineSim';
import type { Vec3 } from '../../types';

export interface EngineVisualRig {
  parts: Map<string, THREE.Group>;
  update: (snapshot: EngineSnapshot) => void;
  dispose: () => void;
}

const CRANK_CENTER_WORLD: Vec3 = [0, 0.36, 0.55];

export function buildEngineParts(mats: CarMaterials): EngineVisualRig {
  const parts = new Map<string, THREE.Group>();

  // 1. Engine block (90° V8 cast aluminum crankcase with semi-open decks so pistons read crisply)
  {
    const { group, mount } = createPartGroup('engine_block');
    const L = (p: Vec3) => toLocal(p, mount);
    const geos: THREE.BufferGeometry[] = [];

    // Lower crankcase skirt around crank centerline
    const skirt = new THREE.BoxGeometry(0.28, 0.16, 0.52);
    skirt.translate(...L([0, 0.35, 0.55]));
    geos.push(skirt);

    // Left & right cylinder bank castings at ±45°
    for (const bankAngle of [-Math.PI / 4, Math.PI / 4]) {
      const ux = Math.sin(bankAngle);
      const uy = Math.cos(bankAngle);
      const bankBox = new THREE.BoxGeometry(0.14, 0.21, 0.50);
      bankBox.rotateZ(-bankAngle);
      bankBox.translate(
        ...L([
          CRANK_CENTER_WORLD[0] + ux * 0.165,
          CRANK_CENTER_WORLD[1] + uy * 0.165,
          CRANK_CENTER_WORLD[2],
        ])
      );
      geos.push(bankBox);
    }

    // Front timing cover & rear bellhousing flange
    const frontPlate = new THREE.BoxGeometry(0.32, 0.26, 0.03);
    frontPlate.translate(...L([0, 0.44, 0.285]));
    geos.push(frontPlate);

    const rearFlange = new THREE.CylinderGeometry(0.15, 0.15, 0.03, 20);
    rearFlange.rotateX(Math.PI / 2);
    rearFlange.translate(...L([0, 0.36, 0.825]));
    geos.push(rearFlange);

    // Slightly translucent cutaway block material or solid metallic block — solid cast alloy with cutaway windows
    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.castAluminum);
    group.add(mesh);
    parts.set('engine_block', finalizePartGroup(group, 'engine_block'));
  }

  // 2 & 3. Left & right cylinder heads + 8 combustion flash discs
  const combustionMats: THREE.MeshBasicMaterial[] = [];
  const buildHead = (side: 'left' | 'right') => {
    const partId = side === 'left' ? 'cylinder_head_l' : 'cylinder_head_r';
    const bankAngle = side === 'left' ? -Math.PI / 4 : Math.PI / 4;
    const { group, mount } = createPartGroup(partId);
    const L = (p: Vec3) => toLocal(p, mount);
    const ux = Math.sin(bankAngle);
    const uy = Math.cos(bankAngle);

    const headGeo = new THREE.BoxGeometry(0.16, 0.095, 0.51);
    headGeo.rotateZ(-bankAngle);
    headGeo.translate(
      ...L([
        CRANK_CENTER_WORLD[0] + ux * 0.295,
        CRANK_CENTER_WORLD[1] + uy * 0.295,
        CRANK_CENTER_WORLD[2],
      ])
    );

    const mesh = new THREE.Mesh(headGeo, mats.machinedAluminum);
    group.add(mesh);

    // Emissive combustion flash discs seated at the chamber deck for each cylinder in this bank
    const bankCyls = CYLINDER_SPECS.filter((c) => c.bank === side);
    for (const cyl of bankCyls) {
      const flashGeo = new THREE.CylinderGeometry(V8_BORE_M * 0.44, V8_BORE_M * 0.44, 0.016, 16);
      const flashMat = new THREE.MeshBasicMaterial({
        color: 0xff7b29,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      combustionMats[cyl.index - 1] = flashMat;
      const flashMesh = new THREE.Mesh(flashGeo, flashMat);
      flashMesh.rotation.z = -bankAngle;
      flashMesh.position.set(
        ...L([
          CRANK_CENTER_WORLD[0] + ux * 0.235,
          CRANK_CENTER_WORLD[1] + uy * 0.235,
          CRANK_CENTER_WORLD[2] + cyl.zOffset,
        ])
      );
      group.add(flashMesh);
    }

    parts.set(partId, finalizePartGroup(group, partId));
  };
  buildHead('left');
  buildHead('right');

  // 4 & 5. Left & right wrinkle-red magnesium cam covers
  const buildCamCover = (side: 'left' | 'right') => {
    const partId = side === 'left' ? 'cam_cover_l' : 'cam_cover_r';
    const bankAngle = side === 'left' ? -Math.PI / 4 : Math.PI / 4;
    const { group, mount } = createPartGroup(partId);
    const L = (p: Vec3) => toLocal(p, mount);
    const ux = Math.sin(bankAngle);
    const uy = Math.cos(bankAngle);
    const geos: THREE.BufferGeometry[] = [];

    const cover = new THREE.BoxGeometry(0.155, 0.068, 0.50);
    cover.rotateZ(-bankAngle);
    cover.translate(
      ...L([
        CRANK_CENTER_WORLD[0] + ux * 0.378,
        CRANK_CENTER_WORLD[1] + uy * 0.378,
        CRANK_CENTER_WORLD[2],
      ])
    );
    geos.push(cover);

    // 4 coil-pack bosses along the top of each cam cover
    for (const zOff of [-0.17, -0.055, 0.055, 0.17]) {
      const boss = new THREE.BoxGeometry(0.042, 0.02, 0.048);
      boss.rotateZ(-bankAngle);
      boss.translate(
        ...L([
          CRANK_CENTER_WORLD[0] + ux * 0.415,
          CRANK_CENTER_WORLD[1] + uy * 0.415,
          CRANK_CENTER_WORLD[2] + zOff,
        ])
      );
      geos.push(boss);
    }

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.camCoverRed);
    group.add(mesh);
    parts.set(partId, finalizePartGroup(group, partId));
  };
  buildCamCover('left');
  buildCamCover('right');

  // 6. Flat-plane Crankshaft (rotates around Z axis)
  const crankSpinGroup = new THREE.Group();
  {
    const { group } = createPartGroup('crankshaft');
    const geos: THREE.BufferGeometry[] = [];

    // Main shaft spine along Z
    const spine = new THREE.CylinderGeometry(0.022, 0.022, 0.58, 16);
    spine.rotateX(Math.PI / 2);
    geos.push(spine);

    // 4 flat-plane throws (0°, 180°, 180°, 0°) + counterweights
    const journalZ = [-0.18, -0.06, 0.06, 0.18];
    for (let j = 0; j < 4; j++) {
      const theta = -Math.PI / 4 + FLAT_PLANE_THROWS[j];
      const px = V8_CRANK_RADIUS_M * Math.sin(theta);
      const py = V8_CRANK_RADIUS_M * Math.cos(theta);

      // Crankpin journal
      const pin = new THREE.CylinderGeometry(0.017, 0.017, 0.056, 12);
      pin.rotateX(Math.PI / 2);
      pin.translate(px, py, journalZ[j]);
      geos.push(pin);

      // Pair of forged crank webs / counterweights per throw
      for (const webZ of [-0.034, 0.034]) {
        const web = new THREE.BoxGeometry(0.042, 0.095, 0.014);
        web.rotateZ(-theta);
        web.translate(px * 0.2, py * 0.2, journalZ[j] + webZ);
        geos.push(web);
      }
    }

    // Front harmonic damper pulley
    const pulley = new THREE.CylinderGeometry(0.062, 0.062, 0.028, 20);
    pulley.rotateX(Math.PI / 2);
    pulley.translate(0, 0, -0.30);
    geos.push(pulley);

    const mesh = new THREE.Mesh(mergeOrThrow(geos), mats.forgedSteel);
    crankSpinGroup.add(mesh);
    group.add(crankSpinGroup);
    parts.set('crankshaft', finalizePartGroup(group, 'crankshaft'));
  }

  // 7. Pistons (8) — single InstancedMesh updated every frame
  const pistonGeo = new THREE.CylinderGeometry(V8_BORE_M * 0.46, V8_BORE_M * 0.46, 0.052, 18);
  const pistonsInstanced = new THREE.InstancedMesh(pistonGeo, mats.machinedAluminum, 8);
  {
    const { group } = createPartGroup('pistons');
    group.add(pistonsInstanced);
    parts.set('pistons', finalizePartGroup(group, 'pistons'));
  }

  // 8. Connecting rods (8) — single InstancedMesh updated every frame
  const rodGeo = new THREE.BoxGeometry(0.018, V8_ROD_LENGTH_M, 0.016);
  const rodsInstanced = new THREE.InstancedMesh(rodGeo, mats.titanium, 8);
  {
    const { group } = createPartGroup('connecting_rods');
    group.add(rodsInstanced);
    parts.set('connecting_rods', finalizePartGroup(group, 'connecting_rods'));
  }

  // 9 & 10. Left & right dual overhead camshafts (4 shafts spinning at 0.5x crank speed)
  const camSpinGroups: THREE.Group[] = [];
  const buildCamshafts = (side: 'left' | 'right') => {
    const partId = side === 'left' ? 'camshafts_l' : 'camshafts_r';
    const bankAngle = side === 'left' ? -Math.PI / 4 : Math.PI / 4;
    const { group, mount } = createPartGroup(partId);
    const L = (p: Vec3) => toLocal(p, mount);
    const ux = Math.sin(bankAngle);
    const uy = Math.cos(bankAngle);
    const vx = Math.cos(bankAngle);
    const vy = -Math.sin(bankAngle);

    for (const lateral of [-0.036, 0.036]) {
      const spinGroup = new THREE.Group();
      const geos: THREE.BufferGeometry[] = [];
      const shaft = new THREE.CylinderGeometry(0.011, 0.011, 0.48, 12);
      shaft.rotateX(Math.PI / 2);
      geos.push(shaft);

      // 4 cam lobes + front sprocket
      for (let i = 0; i < 4; i++) {
        const lobe = new THREE.BoxGeometry(0.018, 0.032, 0.016);
        lobe.rotateZ(i * (Math.PI / 2));
        lobe.translate(0, 0.005, -0.18 + i * 0.12);
        geos.push(lobe);
      }
      const sprocket = new THREE.CylinderGeometry(0.03, 0.03, 0.014, 16);
      sprocket.rotateX(Math.PI / 2);
      sprocket.translate(0, 0, -0.25);
      geos.push(sprocket);

      spinGroup.add(new THREE.Mesh(mergeOrThrow(geos), mats.forgedSteel));
      spinGroup.position.set(
        ...L([
          CRANK_CENTER_WORLD[0] + ux * 0.345 + vx * lateral,
          CRANK_CENTER_WORLD[1] + uy * 0.345 + vy * lateral,
          CRANK_CENTER_WORLD[2],
        ])
      );
      group.add(spinGroup);
      camSpinGroups.push(spinGroup);
    }

    parts.set(partId, finalizePartGroup(group, partId));
  };
  buildCamshafts('left');
  buildCamshafts('right');

  // 11. Intake & exhaust valves (16) — single InstancedMesh updated every frame
  const valveStem = new THREE.CylinderGeometry(0.004, 0.004, 0.075, 8);
  const valveHead = new THREE.CylinderGeometry(0.015, 0.015, 0.006, 12);
  valveHead.translate(0, -0.038, 0);
  const valveGeo = mergeOrThrow([valveStem, valveHead]);
  const valvesInstanced = new THREE.InstancedMesh(valveGeo, mats.titanium, 16);
  {
    const { group } = createPartGroup('valves');
    group.add(valvesInstanced);
    parts.set('valves', finalizePartGroup(group, 'valves'));
  }

  // 12. Dry-sump oil pan
  {
    const { group } = createPartGroup('oil_sump');
    const panGeo = new THREE.BoxGeometry(0.30, 0.065, 0.50);
    const mesh = new THREE.Mesh(panGeo, mats.oilPanDark);
    group.add(mesh);
    parts.set('oil_sump', finalizePartGroup(group, 'oil_sump'));
  }

  // Pre-allocated scratch transforms for zero-GC 60fps updates
  const dummy = new THREE.Object3D();
  const pistonMount = parts.get('pistons')!.position;
  const rodMount = parts.get('connecting_rods')!.position;
  const valveMount = parts.get('valves')!.position;

  const update = (snapshot: EngineSnapshot) => {
    // 1. Rotate crankshaft (negative Z rotation matches sin/cos clockwise angle)
    crankSpinGroup.rotation.z = -snapshot.crankAngleRad;

    // 2. Rotate all 4 camshafts at exactly 0.5x crank speed
    for (const cam of camSpinGroups) {
      cam.rotation.z = -snapshot.camAngleRad;
    }

    // 3. Update 8 pistons, 8 connecting rods, 16 valves, and 8 combustion flashes
    for (let i = 0; i < snapshot.cylinders.length; i++) {
      const c = snapshot.cylinders[i];

      // World position of piston pin -> local to pistons group
      const pxW = CRANK_CENTER_WORLD[0] + c.pistonX;
      const pyW = CRANK_CENTER_WORLD[1] + c.pistonY;
      const pzW = CRANK_CENTER_WORLD[2] + c.zOffset;

      dummy.position.set(pxW - pistonMount.x, pyW - pistonMount.y, pzW - pistonMount.z);
      dummy.rotation.set(0, 0, -c.bankAngle);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pistonsInstanced.setMatrixAt(i, dummy.matrix);

      // Connecting rod midpoint between crankpin and piston wrist pin
      const midX = CRANK_CENTER_WORLD[0] + (c.pinX + c.pistonX) * 0.5;
      const midY = CRANK_CENTER_WORLD[1] + (c.pinY + c.pistonY) * 0.5;
      dummy.position.set(midX - rodMount.x, midY - rodMount.y, pzW - rodMount.z);
      dummy.rotation.set(0, 0, -c.rodAngle);
      dummy.updateMatrix();
      rodsInstanced.setMatrixAt(i, dummy.matrix);

      // Intake & Exhaust valves (2 per cylinder = 16 total)
      const ux = Math.sin(c.bankAngle);
      const uy = Math.cos(c.bankAngle);
      const vx = Math.cos(c.bankAngle);
      const vy = -Math.sin(c.bankAngle);

      // Intake valve sits toward the V-valley, Exhaust valve sits toward the outside
      const intakeSide = c.bank === 'left' ? 0.022 : -0.022;
      const exhaustSide = -intakeSide;

      const intakeDist = 0.285 - c.intakeValveLift * V8_MAX_VALVE_LIFT_M;
      dummy.position.set(
        CRANK_CENTER_WORLD[0] + ux * intakeDist + vx * intakeSide - valveMount.x,
        CRANK_CENTER_WORLD[1] + uy * intakeDist + vy * intakeSide - valveMount.y,
        pzW - valveMount.z
      );
      dummy.rotation.set(0, 0, -c.bankAngle);
      dummy.updateMatrix();
      valvesInstanced.setMatrixAt(i * 2, dummy.matrix);

      const exhaustDist = 0.285 - c.exhaustValveLift * V8_MAX_VALVE_LIFT_M;
      dummy.position.set(
        CRANK_CENTER_WORLD[0] + ux * exhaustDist + vx * exhaustSide - valveMount.x,
        CRANK_CENTER_WORLD[1] + uy * exhaustDist + vy * exhaustSide - valveMount.y,
        pzW - valveMount.z
      );
      dummy.rotation.set(0, 0, -c.bankAngle);
      dummy.updateMatrix();
      valvesInstanced.setMatrixAt(i * 2 + 1, dummy.matrix);

      // Emissive combustion flash
      const flashMat = combustionMats[c.index - 1];
      if (flashMat) {
        flashMat.opacity = c.combustionGlow * 0.9;
      }
    }

    pistonsInstanced.instanceMatrix.needsUpdate = true;
    rodsInstanced.instanceMatrix.needsUpdate = true;
    valvesInstanced.instanceMatrix.needsUpdate = true;
  };

  const dispose = () => {
    pistonGeo.dispose();
    rodGeo.dispose();
    valveGeo.dispose();
    for (const m of combustionMats) m?.dispose();
  };

  return { parts, update, dispose };
}
