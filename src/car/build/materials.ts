import * as THREE from 'three';

export interface CarMaterials {
  spaceframe: THREE.MeshStandardMaterial;
  carbon: THREE.MeshStandardMaterial;
  crashAlloy: THREE.MeshStandardMaterial;
  castAluminum: THREE.MeshStandardMaterial;
  machinedAluminum: THREE.MeshStandardMaterial;
  camCoverRed: THREE.MeshStandardMaterial;
  forgedSteel: THREE.MeshStandardMaterial;
  titanium: THREE.MeshStandardMaterial;
  exhaustHeader: THREE.MeshStandardMaterial;
  exhaustTitanium: THREE.MeshStandardMaterial;
  plenumAlloy: THREE.MeshStandardMaterial;
  transaxleCast: THREE.MeshStandardMaterial;
  coilSpringYellow: THREE.MeshStandardMaterial;
  damperBody: THREE.MeshStandardMaterial;
  caliperOrange: THREE.MeshStandardMaterial;
  brakeRotor: THREE.MeshStandardMaterial;
  brakeHat: THREE.MeshStandardMaterial;
  tyreRubber: THREE.MeshStandardMaterial;
  wheelRim: THREE.MeshStandardMaterial;
  centerLockCopper: THREE.MeshStandardMaterial;
  coolantBlue: THREE.MeshStandardMaterial;
  radiatorCore: THREE.MeshStandardMaterial;
  fuelCellDark: THREE.MeshStandardMaterial;
  batteryCase: THREE.MeshStandardMaterial;
  alcantara: THREE.MeshStandardMaterial;
  oilPanDark: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createCarMaterials(): CarMaterials {
  const materials = {
    spaceframe: new THREE.MeshStandardMaterial({
      color: 0x38414f,
      metalness: 0.72,
      roughness: 0.34,
    }),
    carbon: new THREE.MeshStandardMaterial({
      color: 0x1b1f26,
      metalness: 0.2,
      roughness: 0.45,
    }),
    crashAlloy: new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      metalness: 0.65,
      roughness: 0.38,
    }),
    castAluminum: new THREE.MeshStandardMaterial({
      color: 0xaab3bf,
      metalness: 0.78,
      roughness: 0.36,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    }),
    machinedAluminum: new THREE.MeshStandardMaterial({
      color: 0xdbe3ec,
      metalness: 0.9,
      roughness: 0.18,
    }),
    camCoverRed: new THREE.MeshStandardMaterial({
      color: 0xc22b2b,
      metalness: 0.22,
      roughness: 0.44,
    }),
    forgedSteel: new THREE.MeshStandardMaterial({
      color: 0x7c8694,
      metalness: 0.88,
      roughness: 0.24,
    }),
    titanium: new THREE.MeshStandardMaterial({
      color: 0xb6bdc6,
      metalness: 0.85,
      roughness: 0.26,
    }),
    exhaustHeader: new THREE.MeshStandardMaterial({
      color: 0xb58556,
      metalness: 0.82,
      roughness: 0.28,
    }),
    exhaustTitanium: new THREE.MeshStandardMaterial({
      color: 0x8a95a3,
      metalness: 0.82,
      roughness: 0.3,
    }),
    plenumAlloy: new THREE.MeshStandardMaterial({
      color: 0x8f99a8,
      metalness: 0.62,
      roughness: 0.34,
    }),
    transaxleCast: new THREE.MeshStandardMaterial({
      color: 0x9aa4b2,
      metalness: 0.74,
      roughness: 0.38,
    }),
    coilSpringYellow: new THREE.MeshStandardMaterial({
      color: 0xeab308,
      metalness: 0.3,
      roughness: 0.35,
    }),
    damperBody: new THREE.MeshStandardMaterial({
      color: 0x2a313c,
      metalness: 0.72,
      roughness: 0.28,
    }),
    caliperOrange: new THREE.MeshStandardMaterial({
      color: 0xe86b2a,
      metalness: 0.38,
      roughness: 0.26,
    }),
    brakeRotor: new THREE.MeshStandardMaterial({
      color: 0x6f7785,
      metalness: 0.76,
      roughness: 0.38,
    }),
    brakeHat: new THREE.MeshStandardMaterial({
      color: 0x262c36,
      metalness: 0.68,
      roughness: 0.32,
    }),
    tyreRubber: new THREE.MeshStandardMaterial({
      color: 0x1a1e24,
      metalness: 0.04,
      roughness: 0.86,
    }),
    wheelRim: new THREE.MeshStandardMaterial({
      color: 0x3b424d,
      metalness: 0.84,
      roughness: 0.22,
    }),
    centerLockCopper: new THREE.MeshStandardMaterial({
      color: 0xd97736,
      metalness: 0.78,
      roughness: 0.26,
    }),
    coolantBlue: new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      metalness: 0.2,
      roughness: 0.42,
    }),
    radiatorCore: new THREE.MeshStandardMaterial({
      color: 0x647080,
      metalness: 0.76,
      roughness: 0.4,
    }),
    fuelCellDark: new THREE.MeshStandardMaterial({
      color: 0x161a21,
      metalness: 0.14,
      roughness: 0.62,
    }),
    batteryCase: new THREE.MeshStandardMaterial({
      color: 0x1d232c,
      metalness: 0.18,
      roughness: 0.52,
    }),
    alcantara: new THREE.MeshStandardMaterial({
      color: 0x1f242c,
      metalness: 0.05,
      roughness: 0.9,
    }),
    oilPanDark: new THREE.MeshStandardMaterial({
      color: 0x2e3540,
      metalness: 0.65,
      roughness: 0.42,
    }),
  };

  const dispose = () => {
    for (const mat of Object.values(materials)) {
      mat.dispose();
    }
  };

  return { ...materials, dispose };
}
