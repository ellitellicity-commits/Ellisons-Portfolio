import type RAPIER from '@dimforge/rapier3d-compat';

// The toys are collision group 2; all else is in every group, so everything solid stays solid to them.
/** Solid to everything, the other toys too. */
export const TOY = (0x0002 << 16) | 0xffff;
/** It passes the other toys for now (just picked up from among them, or leaving the box together). */
export const TOY_FREE = (0x0002 << 16) | 0xfffd;
export function setGroups(body: RAPIER.RigidBody, groups: number) {
  for (let i = 0; i < body.numColliders(); i++) body.collider(i).setCollisionGroups(groups);
}

/** Take a body out of its world, if that world is still there. Leaving the room frees the world, with
 *  all its bodies, before the rest of the room is cleaned up; taking a body out of it after that broke
 *  the physics engine (one for the whole page) until the page was reloaded: "unreachable" (#80). */
export function letGo(world: RAPIER.World, body: RAPIER.RigidBody) {
  if (world.getRigidBody(body.handle) === body) world.removeRigidBody(body);
}
