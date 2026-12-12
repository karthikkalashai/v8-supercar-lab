import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getPartSpec } from '../partsCatalog';
import type { Vec3 } from '../../types';

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Create a cylinder BufferGeometry positioned and oriented between two points a -> b
 * in the assembly's local space.
 */
export function makeStrutGeo(
  a: Vec3,
  b: Vec3,
  radius: number,
  radialSegments = 10
): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(vb, va);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, Math.max(len, 1e-4), radialSegments);
  const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
  const mat = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(mat);
  return geo;
}

/**
 * Convert a world-space car point to local coordinates relative to mountPos.
 */
export function toLocal(world: Vec3, mount: Vec3): Vec3 {
  return [world[0] - mount[0], world[1] - mount[1], world[2] - mount[2]];
}

/**
 * Merge multiple BufferGeometries (normalizing to non-indexed so merge always succeeds)
 * and dispose the inputs.
 */
export function mergeOrThrow(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = geos.map((g) => {
    const nonIdx = g.index ? g.toNonIndexed() : g;
    if (!nonIdx.attributes.normal) {
      nonIdx.computeVertexNormals();
    }
    // Strip uv if inconsistent across geometries
    if (nonIdx.attributes.uv) {
      nonIdx.deleteAttribute('uv');
    }
    return nonIdx;
  });

  const merged = mergeGeometries(normalized, false);
  for (const g of geos) g.dispose();
  for (const g of normalized) {
    if (!geos.includes(g)) g.dispose();
  }
  if (!merged) {
    throw new Error('Failed to merge procedural geometries');
  }
  return merged;
}

/**
 * Create a root THREE.Group for a part ID positioned at its authoritative mountPos.
 */
export function createPartGroup(partId: string): { group: THREE.Group; mount: Vec3 } {
  const spec = getPartSpec(partId);
  const group = new THREE.Group();
  group.name = partId;
  group.position.set(spec.mountPos[0], spec.mountPos[1], spec.mountPos[2]);
  group.userData.partId = partId;
  return { group, mount: spec.mountPos };
}

/**
 * Tag all meshes under an assembly group with partId and enable shadows.
 */
export function finalizePartGroup(
  group: THREE.Group,
  partId: string,
  castShadow = true,
  receiveShadow = true
): THREE.Group {
  group.userData.partId = partId;
  group.traverse((obj) => {
    obj.userData.partId = partId;
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = castShadow;
      obj.receiveShadow = receiveShadow;
    }
  });
  return group;
}

/**
 * Create a helical coil spring BufferGeometry centered at origin along Y.
 */
export function makeCoilSpringGeo(
  coilRadius: number,
  wireRadius: number,
  height: number,
  turns: number,
  tubularSegments = 96,
  radialSegments = 8
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const angle = t * turns * Math.PI * 2;
    const y = (t - 0.5) * height;
    pts.push(new THREE.Vector3(Math.cos(angle) * coilRadius, y, Math.sin(angle) * coilRadius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, tubularSegments, wireRadius, radialSegments, false);
}
