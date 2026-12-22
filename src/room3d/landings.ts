// Step 5 (#80), objects 3 to 5: what the flasks, the controller and the photo prints do as they come
// out of the box and land (DESIGN.md, Crocheted flasks, Controller, Photo prints), beside the
// blocks' own (blocks.ts):
// - Flasks: the stitched face blinks once, once it has settled after landing, and on hover (their
//   jiggle, squash and lean: flasks.ts)
// - Controller: a short vibration shake once it is down (about ±1 mm, 150 ms), as a rumble, and at
//   the start of a hover (its light, sticks and button: controller.ts)
// - Photo prints: they leave the box as one neat stack and fan out into their places (prints.ts)
// The moving parts are their own Blender objects (flask_*__eyes, photo_prints__print_*).
import * as THREE from 'three';
import { BlockMotions } from './blocks';
import { ControllerMotions } from './controller';
import { FlaskMotions } from './flasks';
import { PrintMotions } from './prints';

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

type Blink = { node: THREE.Object3D; y: THREE.Vector3; s: number; centre: number; t: number; delay: number };
type Buzz = { node: THREE.Object3D; p: THREE.Vector3; t: number };

const BLINK_MS = 260; // shut in 70, held 50, open in 140
const BLINK_DELAY = 150;
const BUZZ_MS = 150;

export class ToyMotions {
  private readonly blocks: BlockMotions;
  private readonly flasks: FlaskMotions;
  readonly controller: ControllerMotions;
  readonly prints: PrintMotions;
  private readonly blinks = new Map<string, Blink>();
  private readonly buzzes = new Map<string, Buzz>();
  /** the controller moved in the last frame: one more puts its light out */
  private lit = false;

  constructor(private readonly groups: Map<string, THREE.Object3D>) {
    this.blocks = new BlockMotions(groups.get('toy-blocks'));
    this.flasks = new FlaskMotions(groups.get('toy-flasks'));
    this.controller = new ControllerMotions(groups.get('toy-controller'));
    this.prints = new PrintMotions(groups.get('toy-prints'));
  }

  get busy() {
    return this.lit || this.blocks.busy || this.flasks.busy || this.controller.busy || this.blinks.size > 0 || this.buzzes.size > 0 || this.prints.busy;
  }

  /** The prints squared up into one stack (`on`), or fanned as made. */
  stack(id: string, on: boolean) {
    if (this.prints.has(id)) this.prints.stack(on);
  }

  /** A toy is picked up: the prints are squared up in the hand, as anyone gathers photos. */
  gathered(id: string) {
    this.stop(id);
    if (this.prints.has(id)) this.prints.gather();
  }

  /** The pointer or the focus is on this toy (null: none), and the toy whose panel is open (null: none). */
  hot(id: string | null) {
    this.blocks.hot(id);
    this.flasks.hot(id);
    this.controller.hot(id);
    this.prints.hot(id);
    if (id) this.blink(id, 60);
    if (id) this.buzz(id);
  }
  present(id: string | null, still = false) {
    this.blocks.present(id, still);
    this.flasks.present(id, still);
    this.controller.present(id, still);
    this.prints.present(id, still);
  }
  /** The keyboard's focus is on this toy (null: none): a flask leans toward the camera, the
   *  controller's sticks make a circle. */
  lean(id: string | null) {
    this.flasks.lean(id);
    this.controller.lean(id);
  }
  /** As it lay on the rug, now: its body, or the hand, moves it from here on. */
  drop(id: string) {
    this.blocks.drop(id);
    this.flasks.drop(id);
    if (this.prints.has(id)) this.prints.still();
    const z = this.buzzes.get(id);
    if (z) z.node.position.copy(z.p);
    this.buzzes.delete(id);
  }

  /** Something moved a toy that lay still: the fanned prints close up, so they stay as small as their body. */
  knocked(id: string) {
    this.drop(id);
    if (this.prints.has(id)) this.prints.knocked();
  }

  /** A toy leaves the box. */
  launched(id: string) {
    this.stop(id);
    this.stack(id, true);
  }

  /** A toy touched down (bounce 1, 2 ...). */
  landed(id: string, n: number) {
    if (n === 1) this.blocks.landed(id);
  }

  /** A toy is set down on its pad, or lies still somewhere else; `room`: the prints can fan out here. */
  rested(id: string, room = true) {
    this.blocks.rested(id);
    this.blink(id, BLINK_DELAY);
    this.buzz(id);
    if (this.prints.has(id)) this.prints.rested(room);
  }

  /** Put down just where it was: only the prints have something left to do, fan out again. */
  settled(id: string, room = true) {
    if (this.prints.has(id)) this.prints.settled(room);
  }

  /** Finish whatever this toy is doing now (it is picked up, or put on its pad). */
  stop(id: string) {
    this.drop(id);
    const b = this.blinks.get(id);
    if (b) this.eyes(b, 1);
    this.blinks.delete(id);
    this.stack(id, false);
  }

  /** Back to how they were made (the toys put away). */
  reset() {
    this.blocks.reset();
    this.flasks.reset();
    this.controller.reset();
    this.prints.reset();
    for (const id of [...this.blinks.keys(), ...this.buzzes.keys()]) this.stop(id);
  }

  update(dt: number) {
    if (this.blocks.busy) this.blocks.update(dt);
    if (this.flasks.busy) this.flasks.update(dt);
    if (this.controller.busy || this.lit) this.controller.update(dt);
    this.lit = this.controller.busy;
    for (const [id, b] of this.blinks) {
      b.t += dt;
      const t = b.t - b.delay;
      // shut fast, a beat closed, open a little slower
      const open = t < 0 ? 1 : t < 70 ? 1 - smooth(t / 70) : t < 120 ? 0 : smooth((t - 120) / 140);
      this.eyes(b, Math.max(0.08, open));
      if (t >= BLINK_MS) {
        this.eyes(b, 1);
        this.blinks.delete(id);
      }
    }
    for (const [id, z] of this.buzzes) {
      z.t += dt;
      // a rumble: a fast shake of about a millimetre, dying away
      const k = 1 - z.t / BUZZ_MS;
      const a = 0.0012 * Math.max(0, k);
      z.node.position.set(z.p.x + a * Math.sin(z.t * 0.55), z.p.y, z.p.z + a * Math.sin(z.t * 0.41 + 1.3));
      if (z.t >= BUZZ_MS) {
        z.node.position.copy(z.p);
        this.buzzes.delete(id);
      }
    }
    if (this.prints.busy) this.prints.update(dt);
  }

  private buzz(id: string) {
    const node = id === 'controller' && !this.buzzes.has(id) ? this.groups.get('toy-controller')?.getObjectByName(id) : null;
    if (node) this.buzzes.set(id, { node, p: node.position.clone(), t: 0 });
  }

  /** The eyes shut along their own up, about their own middle (open = 1). */
  private eyes(b: Blink, open: number) {
    b.node.scale.y = b.s * open;
    b.node.position.copy(b.node.userData.__eyesAt as THREE.Vector3).addScaledVector(b.y, b.centre * b.s * (1 - open));
  }

  private blink(id: string, delay: number) {
    const node = this.groups.get('toy-flasks')?.getObjectByName(`${id}__eyes`);
    if (!node) return;
    const mesh = ((node as THREE.Mesh).isMesh ? node : node.children.find((c) => (c as THREE.Mesh).isMesh)) as THREE.Mesh | undefined;
    mesh?.geometry.computeBoundingBox();
    const centre = mesh?.geometry.boundingBox ? mesh.geometry.boundingBox.getCenter(new THREE.Vector3()).y : 0;
    node.userData.__eyesAt ??= node.position.clone();
    const was = this.blinks.get(id);
    this.blinks.set(id, { node, y: new THREE.Vector3(0, 1, 0).applyQuaternion(node.quaternion), s: was?.s ?? node.scale.y, centre, t: 0, delay });
  }
}
