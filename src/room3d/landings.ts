// Step 5 (#80), objects 3 to 5: what the flasks, the controller and the photo prints do as they come
// out of the box and land (DESIGN.md, Crocheted flasks, Controller, Photo prints), beside the
// blocks' own (blocks.ts):
// - Flasks: the stitched face blinks once, once it has settled after landing, and on hover (their
//   jiggle, squash and lean: flasks.ts)
// - Controller: a short vibration shake once it is down (about ±1 mm, 150 ms), as a rumble, and at
//   the start of a hover (its light, sticks and button: controller.ts)
// - Photo prints: they leave the box as one neat stack and fan out into their places on their pad
// The moving parts are their own Blender objects (flask_*__eyes, photo_prints__print_*).
import * as THREE from 'three';
import { BlockMotions } from './blocks';
import { ControllerMotions } from './controller';
import { FlaskMotions } from './flasks';

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

type Blink = { node: THREE.Object3D; y: THREE.Vector3; s: number; centre: number; t: number; delay: number };
type Buzz = { node: THREE.Object3D; p: THREE.Vector3; t: number };
type Print = { node: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; sp: THREE.Vector3; sq: THREE.Quaternion; rank: number };
type Fan = { prints: Print[]; t: number; /** squaring up into a stack (picked up), not fanning out */ back?: boolean };

const BLINK_MS = 260; // shut in 70, held 50, open in 140
const BLINK_DELAY = 150;
const BUZZ_MS = 150;
const FAN_MS = 420; // DESIGN.md: the prints fan out on their pad
const FAN_STAGGER = 45;
const GATHER_MS = 160; // picked up: squared up into a stack

export class ToyMotions {
  private readonly blocks: BlockMotions;
  private readonly flasks: FlaskMotions;
  readonly controller: ControllerMotions;
  private readonly blinks = new Map<string, Blink>();
  private readonly buzzes = new Map<string, Buzz>();
  private readonly fans = new Map<string, Fan>();
  /** each print stack: its prints, fanned (as made) and stacked */
  private readonly stacks = new Map<string, Print[]>();
  /** the stacks squared up now: only those fan out when they come to rest */
  private readonly stacked = new Set<string>();
  /** the controller moved in the last frame: one more puts its light out */
  private lit = false;

  constructor(private readonly groups: Map<string, THREE.Object3D>) {
    this.blocks = new BlockMotions(groups.get('toy-blocks'));
    this.flasks = new FlaskMotions(groups.get('toy-flasks'));
    this.controller = new ControllerMotions(groups.get('toy-controller'));
    for (const stack of groups.get('toy-prints')?.children ?? []) {
      const prints = stack.children.filter((c) => c.name.startsWith(`${stack.name}__print_`));
      if (!prints.length) continue;
      // the stack: from the bottom print to the top one, each squared up over the middle, a little
      // of its own turn left so it reads as a real stack of prints
      const byHeight = [...prints].sort((a, b) => a.position.y - b.position.y);
      this.stacks.set(
        stack.name,
        prints.map((node) => ({
          node,
          p: node.position.clone(),
          q: node.quaternion.clone(),
          sp: new THREE.Vector3(node.position.x * 0.1, node.position.y, node.position.z * 0.1),
          sq: new THREE.Quaternion().slerp(node.quaternion, 0.2),
          rank: byHeight.indexOf(node),
        })),
      );
    }
  }

  get busy() {
    return this.lit || this.blocks.busy || this.flasks.busy || this.controller.busy || this.blinks.size > 0 || this.buzzes.size > 0 || this.fans.size > 0;
  }

  /** A print stack's prints squared up into one stack (`on`), or fanned as made. */
  stack(id: string, on: boolean) {
    this.fans.delete(id);
    if (on) this.stacked.add(id);
    else this.stacked.delete(id);
    for (const pr of this.stacks.get(id) ?? []) {
      pr.node.position.copy(on ? pr.sp : pr.p);
      pr.node.quaternion.copy(on ? pr.sq : pr.q);
      pr.node.updateMatrixWorld(true);
    }
  }

  /** A toy is picked up: the prints are squared up in the hand, as anyone gathers photos. */
  gathered(id: string) {
    this.stop(id);
    if (this.stacks.has(id)) this.fans.set(id, { prints: this.stacks.get(id)!, t: 0, back: true });
  }

  /** The pointer or the focus is on this toy (null: none), and the toy whose panel is open (null: none). */
  hot(id: string | null) {
    this.blocks.hot(id);
    this.flasks.hot(id);
    this.controller.hot(id);
    if (id) this.blink(id, 60);
    if (id) this.buzz(id);
  }
  present(id: string | null, still = false) {
    this.blocks.present(id, still);
    this.flasks.present(id, still);
    this.controller.present(id, still);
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
    const z = this.buzzes.get(id);
    if (z) z.node.position.copy(z.p);
    this.buzzes.delete(id);
  }

  /** Something moved a toy that lay still: the fanned prints close up, so they stay as small as their body. */
  knocked(id: string) {
    this.drop(id);
    const fan = this.fans.get(id);
    if (fan && !fan.back) this.stack(id, true); // still fanning out
    else if (this.stacks.has(id) && !this.stacked.has(id)) this.gathered(id);
  }

  /** A toy leaves the box. */
  launched(id: string) {
    this.stop(id);
    if (this.stacks.has(id)) this.stack(id, true);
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
    if (this.fans.get(id)?.back) this.stack(id, true); // put down before it was squared up
    if (this.stacked.has(id) && room) this.fans.set(id, { prints: this.stacks.get(id)!, t: 0 });
    // knocked while they lay fanned out, up against something: gathered into a stack again
    else if (!room && !this.stacked.has(id) && this.stacks.has(id)) this.fans.set(id, { prints: this.stacks.get(id)!, t: 0, back: true });
  }

  /** Put down just where it was: only the prints have something left to do, fan out again. */
  settled(id: string, room = true) {
    if (this.stacked.has(id) || !room || this.fans.get(id)?.back) this.rested(id, room);
  }

  /** Finish whatever this toy is doing now (it is picked up, or put on its pad). */
  stop(id: string) {
    this.drop(id);
    const b = this.blinks.get(id);
    if (b) this.eyes(b, 1);
    this.blinks.delete(id);
    if (this.fans.has(id) || this.stacks.has(id)) this.stack(id, false);
  }

  /** Back to how they were made (the toys put away). */
  reset() {
    this.blocks.reset();
    this.flasks.reset();
    this.controller.reset();
    for (const id of [...this.blinks.keys(), ...this.buzzes.keys(), ...this.stacks.keys()]) this.stop(id);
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
    for (const [id, f] of this.fans) {
      f.t += dt;
      if (f.back) {
        const k = smooth(f.t / GATHER_MS);
        for (const pr of f.prints) {
          pr.node.position.lerpVectors(pr.p, pr.sp, k);
          pr.node.quaternion.slerpQuaternions(pr.q, pr.sq, k);
        }
        if (f.t >= GATHER_MS) this.stack(id, true);
        continue;
      }
      // from the bottom print to the top, each slides out to its place a little after the one under it
      for (const pr of f.prints) {
        const k = smooth((f.t - pr.rank * FAN_STAGGER) / (FAN_MS - (f.prints.length - 1) * FAN_STAGGER));
        pr.node.position.lerpVectors(pr.sp, pr.p, k);
        pr.node.quaternion.slerpQuaternions(pr.sq, pr.q, k);
      }
      if (f.t >= FAN_MS) {
        this.stack(id, false);
        this.fans.delete(id);
      }
    }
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
