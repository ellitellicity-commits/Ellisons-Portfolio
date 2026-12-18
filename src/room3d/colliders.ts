// Every collider is authored in Blender as its own hidden object (COL_<asset>_<n>, ARCHITECTURE.md,
// Physics), exported in the GLBs with its shape and material as custom properties. This turns each
// into a Rapier shape description, in world space for the room's fixed parts, or relative to its
// toy's own frame for the dynamic toys.
import * as THREE from 'three';
import type { ColliderNode } from './look';

export type Shape =
  | { kind: 'cuboid'; half: [number, number, number] }
  | { kind: 'ball'; radius: number }
  | { kind: 'capsule'; halfHeight: number; radius: number }
  | { kind: 'cylinder'; halfHeight: number; radius: number }
  | { kind: 'hull'; points: Float32Array };

export type ColliderSpec = {
  name: string;
  /** the asset it belongs to: COL_block_vault_1 -> block_vault */
  asset: string;
  body: 'static' | 'dynamic' | 'kinematic';
  material: string;
  shape: Shape;
  position: [number, number, number];
  rotation: [number, number, number, number]; // quaternion x, y, z, w
  friction: number;
  frictionRug?: number;
  restitution: number;
  massG?: number;
  linearDamping?: number;
  angularDamping?: number;
  soft?: boolean;
};

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** A collider's spec. `frame` is the world matrix its position and rotation are given relative to
 *  (a toy's own frame for dynamic toys; omitted = world). */
export function colliderSpec(node: ColliderNode, frame?: THREE.Matrix4): ColliderSpec {
  const ud = node.userData;
  node.updateWorldMatrix(true, false);
  const m = node.matrixWorld.clone();
  if (frame) m.premultiply(frame.clone().invert());
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scale = new THREE.Vector3();
  m.decompose(pos, quat, scale);
  const geo = node.geometry;
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  const kind = String(ud.collider ?? 'cuboid');
  let shape: Shape;
  // the shape's centre: the mesh's own bounding-box centre, carried into the frame
  const centre = box.getCenter(new THREE.Vector3());
  if (kind === 'hull') {
    const p = geo.attributes.position!;
    const points = new Float32Array(p.count * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).multiply(scale);
      points.set([v.x, v.y, v.z], i * 3);
    }
    shape = { kind: 'hull', points };
    centre.set(0, 0, 0); // hull points are already in the node's own frame
  } else {
    const size = box.getSize(new THREE.Vector3()).multiply(scale);
    if (kind === 'ball') shape = { kind: 'ball', radius: num(ud.radius, Math.max(size.x, size.y, size.z) / 2) };
    else if (kind === 'capsule' || kind === 'cylinder') {
      // Blender's local Z (the long axis) is glTF's local Y, which is Rapier's capsule and cylinder axis
      const radius = num(ud.radius, Math.max(size.x, size.z) / 2);
      const halfHeight = num(ud.half_height, Math.max(0, size.y / 2 - (kind === 'capsule' ? radius : 0)));
      shape = { kind, halfHeight, radius };
    } else shape = { kind: 'cuboid', half: [size.x / 2, size.y / 2, size.z / 2] };
    centre.multiply(scale);
  }
  pos.add(centre.applyQuaternion(quat));
  return {
    name: node.name,
    asset: node.name.replace(/^COL_/, '').replace(/_\d+$/, ''),
    body: ud.body === 'dynamic' ? 'dynamic' : ud.body === 'kinematic' ? 'kinematic' : 'static',
    material: String(ud.material ?? 'wood'),
    shape,
    position: pos.toArray() as [number, number, number],
    rotation: quat.toArray() as [number, number, number, number],
    friction: num(ud.friction, 0.6),
    frictionRug: typeof ud.friction_rug === 'number' ? ud.friction_rug : undefined,
    restitution: num(ud.restitution, 0.15),
    massG: typeof ud.mass_g === 'number' ? ud.mass_g : undefined,
    linearDamping: typeof ud.linear_damping === 'number' ? ud.linear_damping : undefined,
    angularDamping: typeof ud.angular_damping === 'number' ? ud.angular_damping : undefined,
    soft: ud.soft === true,
  };
}
