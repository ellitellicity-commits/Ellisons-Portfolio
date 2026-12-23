// Step 5 (#80), object 11, part 2: the trophy a visitor takes off the shelf (#100). The real one is held up (held.ts) over
// its plaque (src/house/TrophyPopup.tsx) and turns slowly from side to side, so the light moves on its brass.
import * as THREE from 'three';
import { heldTrophy, TROPHY_BASE, TROPHY_VIEW } from '../house/trophy-held';
import { facing, Held, reduced, type InHand } from './held';
import { TROPHIES } from './trophies';

const UP = new THREE.Vector3(0, 1, 0);
const POSE = facing(6, -14), LEANS = POSE.clone().multiply(facing(-8, 0)); // (the plaque leans back on its stand)

export class TrophyShow extends Held {
  private declare foot?: Map<string, THREE.Vector3>;
  private clock = 0;
  private readonly by = new THREE.Quaternion();

  constructor(shelf: THREE.Object3D | undefined, scene: THREE.Object3D) {
    super(shelf, undefined, scene);
    for (const id of TROPHIES) {
      const body = shelf?.getObjectByName(id)?.clone(true); // (made close enough to read: export_trophies.py)
      if (!body) continue;
      body.position.set(0, 0, 0);
      body.quaternion.identity();
      this.bodies.set(id, body);
      const b = new THREE.Box3().setFromObject(body); // (where its model begins differs from one to the next)
      (this.foot ??= new Map()).set(id, b.getCenter(new THREE.Vector3()).setY(b.min.y));
    }
  }
  protected place(id: string) {
    const r = heldTrophy(innerWidth, innerHeight);
    return { x: r.left + r.width / 2, y: r.top + r.height * (1 - TROPHY_BASE), px: r.height / TROPHY_VIEW[1], anchor: this.foot!.get(id)!, pose: id === 'trophy_3_plaque' ? LEANS : POSE };
  }
  protected override taken(h: InHand) {
    this.lamps(h, [[-0.5, 0.5, 0.3, 1.1], [0.6, 0.25, 0.1, 0.8]]);
  }
  protected act(_: InHand, dt: number, k: number) {
    if (reduced()) return {};
    this.clock = k ? this.clock + dt : 0;
    return { turn: this.by.setFromAxisAngle(UP, 0.32 * k * Math.sin(this.clock / 1500)) };
  }
}
