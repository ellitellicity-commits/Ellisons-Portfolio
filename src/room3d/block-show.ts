// Step 5 (#80), object 2, part 2: a building block held up beside its project (#100; owner, 2026-12-22: "a cool and fun
// intro depending on each of the objects (projects) themes"). The real one is held up (held.ts) and plays its part of the
// intro, with its own ball, door, dials and waves; what flies around it is the popup's (src/house/BlockPopup.tsx), on the
// same clock (src/house/block-intro.ts). Its close-up model: art/scripts/export_blocks.py.
import * as THREE from 'three';
import { block, blockPose, heldBlock, since, tippedBy, VIEW } from '../house/block-intro';
import type { BlockId } from '../house/blocks';
import { facing, Held, reduced, type InHand } from './held';

const deg = THREE.MathUtils.degToRad;
/** Its middle, and how its telling face (the G, the vault door, the F, the P) comes to the front (render_block_frames.py). */
const HOW: Record<BlockId, { mid: THREE.Vector3; pose: THREE.Quaternion }> = {
  block_golazo26: { mid: new THREE.Vector3(0, 0.0435, 0), pose: facing(24, 14) },
  block_vault: { mid: new THREE.Vector3(0, 0.022, 0), pose: facing(20, 12) },
  'block_floodnet-jamaica': { mid: new THREE.Vector3(0, 0.043, 0), pose: facing(14, 14, -90) },
  block_pomodorocritter: { mid: new THREE.Vector3(0, 0.0435, 0), pose: facing(14, 14, 90) },
};
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const SLOPE = new THREE.Vector3(0, Math.SQRT1_2, -Math.SQRT1_2); // what the tomato dial turns about (blocks.ts)
const PEAK = 0.0875; // how high PomodoroCritter's block is, m, and how deep: its slope goes from there to its other foot
const WAVES = ['flood_wave_back', 'flood_wave_end_a', 'flood_wave_end_b', 'flood_wave_front', 'flood_wave_front_low'];

export class BlockShow extends Held {
  private readonly rest = new Map<string, { o: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion }>();
  private clock = 0;
  private door = 0; // the vault's, degrees: it shuts at a door's speed when its intro plays again
  private readonly turned = new THREE.Quaternion();
  private readonly by = new THREE.Quaternion();
  private readonly point = new THREE.Vector3();

  protected place(id: string) {
    const r = heldBlock(innerWidth, innerHeight), { mid, pose } = HOW[id as BlockId];
    return { x: r.x, y: r.y, px: r.side / VIEW[id as BlockId], anchor: mid, pose };
  }
  private part(h: InHand, name: string) {
    let r = this.rest.get(name);
    const o = r ? undefined : h.body.getObjectByName(name);
    if (o) this.rest.set(name, (r = { o, p: o.position.clone(), q: o.quaternion.clone() }));
    return r;
  }
  private spin(h: InHand, name: string, axis: THREE.Vector3, degrees: number) {
    const r = this.part(h, name);
    if (r) r.o.quaternion.copy(this.by.setFromAxisAngle(axis, deg(degrees))).multiply(r.q);
  }
  update(dt: number, camera: THREE.PerspectiveCamera, canvas: Element) {
    super.update(dt, camera, canvas);
    const h = this.held;
    block.slope = h?.id !== 'block_pomodorocritter' ? null : (down, off) => {
      const r = canvas.getBoundingClientRect(), p = this.point.set(0, PEAK - (down - off) * Math.SQRT1_2, PEAK / 2 - (down + off) * Math.SQRT1_2);
      p.applyMatrix4(h.body.matrixWorld).project(camera);
      return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
    };
  }
  protected act(h: InHand, dt: number, k: number) {
    const still = reduced(), id = h.id as BlockId;
    if (!still) this.clock += dt;
    const now = performance.now(), p = blockPose(id, still ? Infinity : since(now), this.clock, still ? 0 : tippedBy(id, now));
    if (id === 'block_golazo26') this.spin(h, 'golazo_ball', Y, p.ball);
    else if (id === 'block_vault') {
      this.spin(h, 'vault_dial', Z, -p.dial);
      this.door = Math.max(p.door, this.door - 0.4 * dt);
      this.spin(h, 'vault_door', Y, -this.door * k);
    } else if (id === 'block_floodnet-jamaica')
      WAVES.forEach((w, i) => {
        const r = this.part(h, w);
        if (r) r.o.position.y = r.p.y + 0.011 * p.swell * k * Math.sin(p.tide + i * 1.25);
      });
    else this.spin(h, 'pomodoro_dial', SLOPE, p.wound * k);
    return { up: p.hop * k, turn: this.turned.setFromAxisAngle(X, deg(p.nod * k)).multiply(this.by.setFromAxisAngle(Z, deg(p.lean * k))) };
  }
}
