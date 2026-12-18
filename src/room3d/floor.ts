// Step 5 (#80): the floor the toys play on, and what is solid in the room besides the GLBs' own
// colliders (COL_*: the rug, the floor, the toy box, the bridge, the mailbox, the folder box).
// Owner, 2026-12-17: toys and loose pieces may leave the rug, and everything in the room is solid.
// Measured from the room (x to the right, z toward the camera, metres); the art's own sizes.
import type { ColliderSpec } from './colliders';

/** The rug (room-shell.glb, COL_rug_1): its edges and its top. */
export const RUG = { x0: 0.55, x1: 2.55, z0: -1.65, z1: -0.15, y: 0.012 };
/** Where toys may go: wall to wall, and toward the camera only as far as the picture shows. */
export const YARD = { x0: 0, x1: 3.2, z0: -3.45, z1: 0 };

/** How high the floor is here: the rug's top, or the boards. */
export const floorAt = (x: number, z: number) => (x > RUG.x0 && x < RUG.x1 && z > RUG.z0 && z < RUG.z1 ? RUG.y : 0);

const solid = (name: string, x: [number, number], y: [number, number], z: [number, number], yaw = 0): ColliderSpec => ({
  name, asset: 'solid', body: 'static', material: 'wood', shape: { kind: 'cuboid', half: [(x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2] },
  position: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], rotation: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], friction: 0.5, restitution: 0.12,
});

const { x0, x1, z0, z1 } = YARD;
/** The walls (thick, so nothing thrown gets through), and the edge of the picture. */
export const WALLS: ColliderSpec[] = [
  solid('wall_left', [x0 - 0.4, x0], [-0.2, 2.4], [z0 - 0.4, z1 + 0.4]),
  solid('wall_right', [x1, x1 + 0.4], [-0.2, 2.4], [z0 - 0.4, z1 + 0.4]),
  solid('wall_back', [x0 - 0.4, x1 + 0.4], [-0.2, 2.4], [z0 - 0.4, z0]),
  solid('wall_front', [x0 - 0.4, x1 + 0.4], [-0.2, 2.4], [z1, z1 + 0.4]),
];
/** Behind the toy box, from its back to the bed: no one would see a toy there, so none fits in. */
export const BEHIND_BOX = solid('behind_box', [1.262, 2.182], [0, 0.46], [-1.458, -1.128], 0.2445);
export const FURNITURE: ColliderSpec[] = [
  solid('bed', [0.84, 1.87], [0, 0.4], [-3.45, -1.55]),
  solid('duvet', [0.75, 1.95], [0.2, 0.6], [-3.45, -1.45]),
  // the floor between the bed and the chair, hidden by the toy box
  solid('beside_bed', [1.95, 2.4], [0, 0.46], [-3.45, -1.45]),
  solid('desk', [2.33, 3.13], [0, 0.75], [-3.45, -3.14]),
  solid('chair_seat', [2.43, 2.93], [0.42, 0.45], [-3.12, -2.64]),
  solid('chair_leg_1', [2.505, 2.538], [0, 0.42], [-2.666, -2.633]),
  solid('chair_leg_2', [2.822, 2.855], [0, 0.42], [-3.127, -3.094]),
  solid('chair_leg_3', [2.424, 2.458], [0, 0.42], [-3.043, -3.01]),
  solid('chair_leg_4', [2.902, 2.936], [0, 0.42], [-2.75, -2.717]),
  solid('bookcase', [2.89, 3.2], [0, 0.9], [-1.05, -0.05]),
  // the corner between the bookcase and the folder box, hidden by the bookcase
  solid('behind_bookcase', [3.0, 3.2], [0, 0.9], [-1.8, -1.05]),
  solid('curtain_front', [0, 0.19], [0.02, 2.2], [-2.36, -1.94]),
  solid('curtain_back', [0, 0.18], [0.02, 2.2], [-3.44, -3.04]),
  solid('plant', [0.28, 0.52], [0, 0.7], [-3.29, -3.05]),
];
