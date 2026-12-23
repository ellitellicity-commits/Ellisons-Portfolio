// Step 5 (#80), objects 3 to 5: what the photo prints do (DESIGN.md, Photo prints).
// - They leave the box as one neat stack and fan out into their places on their pad; picked up or
//   knocked they are squared up again
// - Hover, focus or tap: the top two shuffle past each other, and the top one lifts and curls at the
//   corner nearest the camera for as long as it is pointed at
// - Click: the top one's photo lifts off the rug into the gallery (src/house/photo-flight.ts) and the
//   others are squared up into a stack; with Next and Previous it goes back and another one leaves (#94)
// - Closed: the photo flies back down onto the stack, and it fans out again
// Each print is its own Blender object (photo_prints__print_*). The flat house does the same with held
// frames (src/house/prints-motion.ts).
import * as THREE from 'three';
import { FLIGHT_MS } from '../house/tidy';
import { CAM_FWD, CAM_POS } from './look';

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const UP = new THREE.Vector3(0, 1, 0);

const FAN_MS = 420; // DESIGN.md: the prints fan out on their pad
const FAN_STAGGER = 45;
const GATHER_MS = 160; // squared up into a stack
const SHUFFLE_MS = 340;
const SHUFFLE_M = 0.008; // each of the top two, one each way: a few pixels in the room
const PEEL_IN_MS = 90, PEEL_OUT_MS = 70; // how fast the corner follows
const PEEL_M = 0.055; // how much of the corner curls, along its diagonal
const PEEL_TURN = 1.15; // radians, at its very tip
const BOW_M = 0.00136; // the ends of a print lie this much higher than its middle
const SHADE = 0.95; // (black over linear light far above 1: less than this hardly shows)
const PEEL_LIFT = 0.0015; // m: the whole print comes up a little with it

type Print = {
  node: THREE.Object3D;
  /** its photo's name, as Blender has it */
  name: string;
  p: THREE.Vector3;
  q: THREE.Quaternion;
  sp: THREE.Vector3;
  sq: THREE.Quaternion;
  /** 0: the bottom one, as made */
  rank: number;
};

export class PrintMotions {
  private readonly body: THREE.Object3D | null = null;
  private readonly prints: Print[] = [];
  /** the stack now, the bottom one first: the gallery shuffles it */
  private order: Print[] = [];
  /** the heights of the places in the stack, the bottom one first */
  private readonly slots: number[] = [];
  /** squared up into one stack: only then do they fan out when they come to rest */
  private squared = false;
  private fan: { t: number; /** squaring up, not fanning out */ back: boolean } | null = null;
  private hovered = false;
  private shuffle: number | null = null;
  private peel = 0;
  private curl: Curl | null = null;
  /** the soft shadow under the curled corner (there from the start, so the room warms it up too) */
  private readonly shade: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  private open = false;
  /** the photos are on their way back down: ms until they land */
  private landing: number | null = null;
  /** whether the fan fits where they lie */
  private room = true;
  /** the print whose photo is up in the gallery, and the one before it, until its photo has landed */
  private up: Print | null = null;
  private back: { pr: Print; t: number } | null = null;
  private readonly right = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();
  private readonly r = new THREE.Quaternion();

  constructor(group: THREE.Object3D | undefined) {
    const body = group?.getObjectByName('photo_prints');
    const nodes = body?.children.filter((c) => c.name.startsWith('photo_prints__print_')) ?? [];
    if (!body || !nodes.length) return;
    this.body = body;
    // the stack: from the bottom print to the top one, each squared up over the middle, a little of
    // its own turn left so it reads as a real stack of prints
    nodes.sort((a, b) => a.position.y - b.position.y);
    this.prints = nodes.map((node, rank) => ({
      node,
      name: node.name.slice('photo_prints__print_'.length),
      p: node.position.clone(),
      q: node.quaternion.clone(),
      sp: new THREE.Vector3(node.position.x * 0.1, node.position.y, node.position.z * 0.1),
      sq: new THREE.Quaternion().slerp(node.quaternion, 0.2),
      rank,
    }));
    this.slots = this.prints.map((pr) => pr.p.y);
    this.order = [...this.prints];
    const top = nodes.at(-1)!, mesh = meshOf(top);
    if (mesh) {
      const at = top.worldToLocal(nearCorner(mesh, mesh.geometry).applyMatrix4(mesh.matrixWorld));
      // the paper bows (its ends a little higher than its middle): so does the shadow, just under it
      const size = PEEL_M * 1.7, x = at.x * 0.86, plane = new THREE.PlaneGeometry(size, size, 12, 1).rotateX(-Math.PI / 2), pos = plane.getAttribute('position');
      for (let i = 0; i < pos.count; i++) pos.setY(i, BOW_M * ((x + pos.getX(i)) / at.x) ** 2 - 0.0012);
      this.shade = new THREE.Mesh(plane, spot(size));
      this.shade.name = 'corner_shade';
      this.shade.position.set(x, 0, at.z * 0.82);
      top.add(this.shade);
    }
  }

  has(id: string) {
    return id === 'photo_prints' && this.body !== null;
  }

  private get top() {
    return this.prints.at(-1);
  }
  /** Lying fanned out, nothing else going on: only then does it answer the pointer. */
  private get lying() {
    return !this.squared && !this.fan && !this.open;
  }

  get busy() {
    return this.fan !== null || this.shuffle !== null || this.landing !== null || this.back !== null || this.peel !== (this.hovered && this.lying ? 1 : 0);
  }

  /** Squared up into one stack (`on`), or fanned as made, now. */
  stack(on: boolean) {
    this.fan = null;
    this.squared = on;
    this.still();
  }

  /** Squared up over a moment, as anyone gathers photos. */
  gather() {
    if (this.squared) return this.stack(true); // (fanning out just now, or a stack already)
    this.fan ??= { t: 0, back: true };
    this.still();
  }

  /** At rest: they fan out where there is room for it; up against something they stay a stack. */
  rested(room: boolean) {
    this.room = room;
    if (this.fan?.back) this.stack(true); // put down before they were squared up
    if (this.open || this.landing !== null) return; // (their photos are in the gallery)
    if (this.squared && room) this.fan = { t: 0, back: false };
    // knocked while they lay fanned out, up against something: gathered into a stack again
    else if (!room && !this.squared) this.gather();
  }

  /** Put down just where they were: only what is left to do. */
  settled(room: boolean) {
    this.room = room;
    if (this.squared || !room || this.fan?.back) this.rested(room);
  }

  /** Something moved them as they lay: they close up, so they stay as small as their body. */
  knocked() {
    this.gather();
  }

  /** The hover's own moves over, now: the hand or their body moves them from here on. */
  still() {
    this.shuffle = null;
    this.peel = 0;
    this.curl?.bend(0);
    if (this.shade) this.shade.material.uniforms.dark!.value = 0;
    this.pose();
  }

  /** The pointer or the focus is on this toy now (null: on none of them). */
  hot(id: string | null) {
    const on = this.has(id ?? '');
    if (on === this.hovered) return;
    this.hovered = on;
    if (on && this.lying) this.shuffle = 0;
  }

  /** The toy whose panel is open (null: none). */
  present(id: string | null, still = false) {
    const on = this.has(id ?? '');
    if (on === this.open) return;
    this.open = on;
    if (!on) this.back = null;
    if (still) return;
    if (on) {
      this.landing = null;
      this.gather();
    } else if (this.squared || this.fan) this.landing = 0;
    else {
      this.up = null; // (put as made while its photo was up: nothing to wait for)
      this.order = [...this.prints];
      this.show();
      this.pose();
    }
  }

  /** This print's photo is up in the gallery now (by its name): it has left the stack, which goes on
   *  from there in its own order, round and round. The one before it is back once its photo has landed. */
  lift(name: string) {
    const at = this.prints.findIndex((pr) => pr.name === name);
    if (!this.open || at < 0) return;
    if (this.fan && !this.fan.back) this.stack(true);
    if (this.up && this.up !== this.prints[at]) this.back = { pr: this.up, t: 0 };
    this.up = this.prints[at]!;
    if (this.back?.pr === this.up) this.back = null;
    this.order = [...this.prints.slice(at + 1), ...this.prints.slice(0, at + 1)];
    this.show();
  }

  /** Every print is there but the one in the gallery and the one still on its way back. */
  private show() {
    for (const pr of this.prints) pr.node.visible = pr !== this.up && pr !== this.back?.pr;
  }

  /** Each print's paper where it is now, in the room: its photo's top-left corner, then clockwise. */
  corners(): Map<string, THREE.Vector3[]> {
    const out = new Map<string, THREE.Vector3[]>();
    for (const { node, name } of this.prints) {
      const mesh = meshOf(node);
      if (!mesh) continue;
      const g = this.curl?.mesh === mesh ? this.curl.flat : mesh.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      mesh.updateWorldMatrix(true, false);
      out.set(name, [[min.x, min.z], [max.x, min.z], [max.x, max.z], [min.x, max.z]].map(([x, z]) => new THREE.Vector3(x, max.y, z).applyMatrix4(mesh.matrixWorld)));
    }
    return out;
  }

  /** As they were made, now (put away). */
  reset() {
    this.hovered = this.open = false;
    this.room = true;
    this.landing = this.up = this.back = null;
    this.show();
    this.order = [...this.prints];
    this.stack(false);
  }

  update(dt: number) {
    if (this.landing !== null && (this.landing += dt) >= FLIGHT_MS) {
      // the photo has landed: it is a print again, and the stack is back in its own order
      this.landing = this.up = null;
      this.show();
      this.order = [...this.prints];
      this.stack(true);
      if (this.room) this.fan = { t: 0, back: false };
    }
    if (this.fan && (this.fan.t += dt) >= (this.fan.back ? GATHER_MS : FAN_MS)) {
      this.squared = this.fan.back;
      this.fan = null;
    }
    if (this.shuffle !== null && ((this.shuffle += dt) >= SHUFFLE_MS || !this.lying)) this.shuffle = null;
    if (this.back && (this.back.t += dt) >= FLIGHT_MS) {
      this.back = null;
      this.show();
    }
    const want = this.hovered && this.lying ? 1 : 0;
    this.peel += (want - this.peel) * (1 - Math.exp(-dt / (want ? PEEL_IN_MS : PEEL_OUT_MS)));
    if (Math.abs(want - this.peel) < 0.004) this.peel = want;
    const mesh = this.top && meshOf(this.top.node);
    if (this.peel && !this.curl && mesh) this.curl = new Curl(mesh);
    this.curl?.bend(this.peel);
    if (this.shade) this.shade.material.uniforms.dark!.value = SHADE * this.peel;
    this.pose();
  }

  /** One metre to the right across the picture, in the stack's own frame (which is turned and scaled). */
  private across() {
    this.body!.updateWorldMatrix(true, false);
    this.right.crossVectors(CAM_FWD, UP).normalize().applyMatrix4(this.m.copy(this.body!.matrixWorld).setPosition(0, 0, 0).invert());
  }

  /** Puts every print where all of this has it now. */
  private pose() {
    if (!this.body) return;
    if (this.shuffle !== null) this.across();
    for (const [i, pr] of this.order.entries()) {
      // 0: squared up into the stack, 1: in its place in the fan
      let k = this.squared ? 0 : 1;
      if (this.fan?.back) k = this.squared ? 0 : 1 - smooth(this.fan.t / GATHER_MS);
      // from the bottom print to the top, each slides out to its place a little after the one under it
      else if (this.fan) k = smooth((this.fan.t - pr.rank * FAN_STAGGER) / (FAN_MS - (this.prints.length - 1) * FAN_STAGGER));
      const { node } = pr;
      node.position.lerpVectors(pr.sp, pr.p, k);
      node.quaternion.slerpQuaternions(pr.sq, pr.q, k);
      const y = this.slots[i]!;
      const way = this.shuffle === null ? 0 : pr.rank === this.prints.length - 1 ? 1 : pr.rank === this.prints.length - 2 ? -1 : 0;
      if (way) {
        const out = Math.sin(Math.PI * smooth(this.shuffle! / SHUFFLE_MS)) * way;
        node.position.addScaledVector(this.right, SHUFFLE_M * out);
        node.quaternion.premultiply(this.r.setFromAxisAngle(UP, -0.03 * out));
      }
      node.position.y = y + (pr === this.top ? PEEL_LIFT * this.peel : 0);
      node.updateMatrixWorld(true);
    }
  }
}

const meshOf = (node: THREE.Object3D) => ((node as THREE.Mesh).isMesh ? node : node.children.find((c) => (c as THREE.Mesh).isMesh && !c.name.startsWith('COL_'))) as THREE.Mesh | undefined;

/** The corner of a print's paper nearest the camera, the right one of the two, in its mesh's own frame. */
function nearCorner(mesh: THREE.Mesh, g: THREE.BufferGeometry): THREE.Vector3 {
  mesh.updateWorldMatrix(true, false);
  if (!g.boundingBox) g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const mid = mesh.getWorldPosition(new THREE.Vector3());
  const to = CAM_POS.clone().sub(mid).setY(0).normalize().addScaledVector(new THREE.Vector3().crossVectors(CAM_FWD, UP).normalize(), 0.6);
  const score = (c: THREE.Vector3) => c.clone().applyMatrix4(mesh.matrixWorld).sub(mid).dot(to);
  return [min.x, max.x].flatMap((x) => [min.z, max.z].map((z) => new THREE.Vector3(x, 0, z))).reduce((a, b) => (score(b) > score(a) ? b : a));
}

/** A soft round shadow, `dark` in the middle and gone at the rim (as shadows.ts: black over the linear picture). */
const spot = (size: number) =>
  new THREE.ShaderMaterial({
    uniforms: { dark: { value: 0 } },
    vertexShader: `varying vec2 vP; void main() { vP = position.xz / ${(size / 2).toFixed(4)}; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: 'uniform float dark; varying vec2 vP; void main() { gl_FragColor = vec4( 0.0, 0.0, 0.0, dark * ( 1.0 - smoothstep( 0.15, 1.0, length( vP ) ) ) ); }',
    transparent: true,
    depthWrite: false,
  });

/** Paper rolling up at one corner (the prints', the desk's: `peel` metres of it, `turn` radians at the tip). Its mesh is a few long strips, so a copy of it cut finer
 *  takes its place (made on the first hover); only the corner's points move. */
export class Curl {
  readonly flat: THREE.BufferGeometry;
  private readonly bent: THREE.BufferGeometry;
  /** the points past the fold, and how far past it */
  private readonly past: { i: number; d: number }[] = [];
  /** toward the corner, across the fold, in the mesh's own frame */
  readonly out = new THREE.Vector3();
  readonly len: number;
  /** where along `out` it starts to curl */
  readonly fold: number;
  private at = 0;
  /** the height of its face */
  private readonly top: number;

  constructor(readonly mesh: THREE.Mesh, peel = PEEL_M, private readonly turn = PEEL_TURN) {
    mesh.updateWorldMatrix(true, false);
    this.len = peel / new THREE.Vector3().setFromMatrixScale(mesh.matrixWorld).x;
    this.flat = cutFine(mesh.geometry, this.len / 9);
    this.bent = this.flat.clone();
    this.flat.computeBoundingBox();
    this.top = this.flat.boundingBox!.max.y;
    const corner = nearCorner(mesh, this.flat);
    this.out.set(Math.sign(corner.x), 0, Math.sign(corner.z)).normalize();
    const pos = this.flat.getAttribute('position');
    let tip = -Infinity; // (its own furthest point: a round sticker does not reach its box's corner)
    for (let i = 0; i < pos.count; i++) tip = Math.max(tip, pos.getX(i) * this.out.x + pos.getZ(i) * this.out.z);
    const fold = (this.fold = tip - this.len);
    for (let i = 0; i < pos.count; i++) {
      const d = pos.getX(i) * this.out.x + pos.getZ(i) * this.out.z - fold;
      if (d > 0) this.past.push({ i, d });
    }
    mesh.geometry = this.bent;
  }

  bend(k: number) {
    if (k === this.at) return;
    this.at = k;
    const [p0, n0] = [this.flat.getAttribute('position'), this.flat.getAttribute('normal')];
    const [p, n] = [this.bent.getAttribute('position'), this.bent.getAttribute('normal')];
    const turn = this.turn * k, { x: ox, z: oz } = this.out;
    for (const { i, d } of this.past) {
      // rolled round a cylinder that lies along the fold: tighter the further it curls
      const a = (d / this.len) * turn, R = this.len / (turn || 1);
      const along = turn ? R * Math.sin(a) - d : 0, up = turn ? R * (1 - Math.cos(a)) : 0;
      // its thickness turns with it, so its back stays behind its face past upright
      const h = p0.getY(i) - this.top, side = along - h * Math.sin(a);
      p.setXYZ(i, p0.getX(i) + ox * side, this.top + up + h * Math.cos(a), p0.getZ(i) + oz * side);
      const [nx, ny, nz] = [n0.getX(i), n0.getY(i), n0.getZ(i)];
      const flat = nx * ox + nz * oz, f = flat * Math.cos(a) - ny * Math.sin(a);
      n.setXYZ(i, nx + ox * (f - flat), ny * Math.cos(a) + flat * Math.sin(a), nz + oz * (f - flat));
    }
    p.needsUpdate = n.needsUpdate = true;
  }
}

/** The same surface with every edge shorter than `max`: edges are halved, the longest first, so both
 *  triangles at an edge are cut at the same point and no gap can open between them. */
export function cutFine(g: THREE.BufferGeometry, max: number): THREE.BufferGeometry {
  const names = Object.keys(g.attributes);
  const size = names.map((n) => g.getAttribute(n).itemSize);
  const data = names.map((n, a) => {
    const at = g.getAttribute(n), out: number[] = [];
    for (let i = 0; i < at.count; i++) for (let c = 0; c < size[a]!; c++) out.push(at.getComponent(i, c));
    return out;
  });
  const P = names.indexOf('position'), pos = data[P]!;
  const halves = new Map<string, number>();
  const half = (i: number, j: number) => {
    const key = i < j ? `${i} ${j}` : `${j} ${i}`;
    let m = halves.get(key);
    if (m === undefined) {
      m = pos.length / 3;
      data.forEach((d, a) => {
        for (let c = 0; c < size[a]!; c++) d.push((d[i * size[a]! + c]! + d[j * size[a]! + c]!) / 2);
      });
      halves.set(key, m);
    }
    return m;
  };
  const long = (i: number, j: number) => Math.hypot(pos[i * 3]! - pos[j * 3]!, pos[i * 3 + 1]! - pos[j * 3 + 1]!, pos[i * 3 + 2]! - pos[j * 3 + 2]!);
  const count = g.index?.count ?? g.getAttribute('position').count;
  const todo: [number, number, number][] = [], done: number[] = [];
  for (let i = 0; i < count; i += 3) todo.push([0, 1, 2].map((k) => g.index?.getX(i + k) ?? i + k) as [number, number, number]);
  for (let t = todo.pop(); t; t = todo.pop()) {
    const [a, b, c] = t, ab = long(a, b), bc = long(b, c), ca = long(c, a), most = Math.max(ab, bc, ca);
    if (most <= max) done.push(a, b, c);
    else if (most === ab) todo.push([a, half(a, b), c], [half(a, b), b, c]);
    else if (most === bc) todo.push([b, half(b, c), a], [half(b, c), c, a]);
    else todo.push([c, half(c, a), b], [half(c, a), a, b]);
  }
  const out = new THREE.BufferGeometry();
  names.forEach((n, a) => out.setAttribute(n, new THREE.Float32BufferAttribute(data[a]!, size[a]!)));
  out.setIndex(done);
  return out;
}
