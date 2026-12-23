// Step 5 (#80), object 4, part 2: the controller in the player's hands, under its game menu (#100). The real one is held up
// (held.ts) with its light on; its left stick leans and its nearest button goes in as the menu says (src/house/pad.ts).
// Its close-up model: art/scripts/export_controller.py.
import * as THREE from 'three';
import { heldPad, pad, PAD_DOWN, PAD_MID, PAD_VIEW } from '../house/pad';
import { LEAN, LIT, PRESS_M } from './controller';
import { facing, Held, reduced, type InHand } from './held';

const POSE = facing(PAD_DOWN, 0), MID = new THREE.Vector3(...PAD_MID), X = new THREE.Vector3(1, 0, 0);

export class ControllerShow extends Held {
  private rest?: { stick: THREE.Object3D; south: THREE.Object3D; p: THREE.Vector3; light: THREE.MeshStandardMaterial };
  private lean = 0;
  private press = 0;
  private clock = 0;

  protected place() {
    const r = heldPad(innerWidth, innerHeight);
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, px: r.width / PAD_VIEW[0], anchor: MID, pose: POSE };
  }
  protected act(h: InHand, dt: number, k: number) {
    if (!this.rest) {
      const [stick, south, light] = ['stick', 'south', 'light'].map((n) => h.body.getObjectByName(`controller_${n}`)!);
      this.rest = { stick: stick!, south: south!, p: south!.position.clone(), light: (light as THREE.Mesh).material as THREE.MeshStandardMaterial };
      // its shine: glossy plastic needs lamps to show in it, and the room's light is baked. What is held up is drawn
      // on its own (look.ts, AgxPass.render), so these two light nothing else
      for (const [x, y, z, power] of [[-0.2, 0.34, -0.05, 1.7], [0.2, 0.34, -0.05, 1.7]] as const) {
        const lamp = new THREE.PointLight(0xfff1e0, power, 0, 0);
        lamp.position.set(x, y, z);
        h.copy.add(lamp);
      }
    }
    const { stick, south, p, light } = this.rest, near = 1 - Math.exp(-dt / 35);
    this.lean += (pad.lean - this.lean) * near;
    this.press += (Number(pad.press) - this.press) * near;
    stick.quaternion.setFromAxisAngle(X, -LEAN * this.lean);
    south.position.y = p.y - PRESS_M * this.press;
    light.emissiveIntensity = LIT * 2.4 * k; // (in daylight the room puts its lamps out)
    this.clock += dt;
    return { up: reduced() ? 0 : 0.0015 * k * Math.sin(this.clock / 700) };
  }
}
