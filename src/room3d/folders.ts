// Step 5 (#80), object 15: the hanging folders (DESIGN.md, Folder box; #100, owner 2026-12-22, for the 3D room only:
// "zoom a bit closer to the box, take that folder out, and in that folder is all the directories, files, README being a
// standout colourful paper").
// - The view goes to the box: the folders ripple up into a staircase, 30 ms apart
// - Hover, focus or tap on one: it lifts a little
// - Click: it comes out, turns once on its way to the visitor and opens like a book; closed, it goes back the same way
// - The Runonrise folder is the special one: heavier, and shut in the visitor's hands until the three sails have brought
//   its mark (src/house/SailCutscene.tsx), the first time in a visit
// Its words are the house's own DOM on its two sheets (src/house/FolderPopup.tsx), once it is open.
import * as THREE from 'three';
import { COVER_MS, FLY_MS, HERO, SIDE_W, held, liftMs } from '../house/folder-place';

export const BASE_M = 0.03, STEP_M = 0.065; // the staircase (art/scripts/build_closeups.py, pose_folder_box)
const RIPPLE_MS = 30, RISE_MS = 340, HOT_M = 0.012;
const NEAR = 0.4; // held this much nearer and smaller than life: the same in the view, and no furniture cuts into it
const BACK = 1.5; // it goes back this much faster
const COUNT = 12;
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const Y = new THREE.Vector3(0, 1, 0);
export const isFolder = (id: string | null | undefined) => id === HERO || /^folder_(0[1-9]|1\d)$/.test(id ?? '');
const whole = (f: { id: string }) => liftMs(f.id === HERO) + FLY_MS + COVER_MS;

type Hanging = { id: string; k: number; /** the one in the box as it is seen from across the room, and the fine one */ far?: THREE.Object3D; near?: THREE.Object3D; farY: number; nearP: THREE.Vector3; nearS: THREE.Vector3; middle: THREE.Vector3; up: number; hot: number };
/** The one that opens, about its hinge. */
type Book = { all: THREE.Group; cover: THREE.Group; card: THREE.MeshStandardMaterial[]; mark?: THREE.Object3D };

export class FolderMotion {
  private readonly box: THREE.Object3D | undefined;
  private readonly all: Hanging[] = [];
  private readonly books: { repo?: Book; hero?: Book } = {};
  private sealed = true; // the mark is on the Runonrise folder: it may open
  private near = false;
  private on: string | null = null;
  private taken: Hanging | null = null;
  private want: string | null = null;
  private rise = 0; // ms into the ripple
  private t = 0; // ms into taking one out
  private readonly q = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();

  constructor(root: THREE.Object3D | undefined, fine: THREE.Object3D | undefined, heroFine: THREE.Object3D | undefined) {
    this.box = root?.getObjectByName('folder_box');
    if (!this.box || !fine) return;
    const parts = [...fine.children];
    if (heroFine) {
      const hanging = new THREE.Group(), own = [...heroFine.children];
      hanging.name = HERO;
      for (const p of own.filter((p) => p.name.startsWith('hero_box__'))) hanging.add(p);
      parts.push(hanging);
      this.books.hero = this.bind(own.filter((p) => p.name.startsWith('hero_open__')), root!);
    }
    for (let k = 0; k < COUNT; k++) {
      const id = k ? `folder_${String(k).padStart(2, '0')}` : 'folder_00_runonrise';
      const far = this.box.getObjectByName(id), near = parts.find((p) => p.name === id);
      if (!far && !near) continue;
      const middle = near ? new THREE.Box3().setFromObject(near).getCenter(new THREE.Vector3()) : new THREE.Vector3();
      if (near) {
        near.visible = false;
        this.box.add(near);
      }
      this.all.push({ id, k, far, near, farY: far?.position.y ?? 0, nearP: near?.position.clone() ?? new THREE.Vector3(), nearS: near?.scale.clone() ?? new THREE.Vector3(1, 1, 1), middle, up: 0, hot: 0 });
    }
    this.books.repo = this.bind(parts.filter((p) => p.name.startsWith('open_folder__')), root!);
  }

  private bind(parts: THREE.Object3D[], root: THREE.Object3D): Book {
    const b: Book = { all: new THREE.Group(), cover: new THREE.Group(), card: [] };
    for (const p of parts) {
      (/cover|pages|mark/.test(p.name) ? b.cover : b.all).add(p);
      if (/__(cover|back)$/.test(p.name)) p.traverse((o) => (o as THREE.Mesh).isMesh && b.card.push((o as THREE.Mesh).material as THREE.MeshStandardMaterial));
      if (/__mark$/.test(p.name)) b.mark = p;
    }
    b.all.add(b.cover);
    b.all.visible = false;
    root.parent?.add(b.all);
    return b;
  }

  /** The pointer or the focus is on this object now (null: on none of them). */
  hot(id: string | null) {
    this.on = id;
  }

  /** `near`: the view is at the box; `open`: the folder whose words are open (null: none). */
  present(near: boolean, open: string | null, sealed = true) {
    this.sealed = sealed;
    this.near = near;
    this.want = near && isFolder(open) ? open : null;
    if (reduced() && !this.want) this.t = 0;
    if (reduced()) this.rise = near ? Infinity : 0;
  }

  private top(k: number) {
    return BASE_M + STEP_M * k;
  }

  update(dt: number, camera: THREE.PerspectiveCamera, canvas: Element) {
    if (!this.box || !this.all.length) return;
    const up = RISE_MS + RIPPLE_MS * COUNT;
    if (this.rise === Infinity) this.rise = up;
    this.rise = Math.min(up, Math.max(0, this.rise + (this.near || this.t > 0 ? dt : -dt)));
    const out = this.rise > 0;
    // one at a time: another one is taken only when the last is back
    if (this.want && this.taken?.id !== this.want && this.t === 0) {
      this.taken = this.all.find((f) => f.id === this.want && f.near) ?? null;
      const from = this.taken && ([] as THREE.Material[]).concat(this.first(this.taken.near!))[0];
      if (from && this.want !== HERO) for (const c of this.books.repo?.card ?? []) c.color.copy((from as THREE.MeshStandardMaterial).color);
      if (reduced() && this.taken) this.t = whole(this.taken);
    }
    const going = this.taken && this.want === this.taken.id;
    const end = this.taken ? whole(this.taken) - (this.taken.id === HERO && !this.sealed ? COVER_MS : 0) : 0;
    this.t = going ? Math.min(end, this.t + dt) : Math.max(0, this.t - dt * BACK);
    if (!this.t && !going) this.taken = null;

    for (const f of this.all) {
      f.up = smooth((this.rise - f.k * RIPPLE_MS) / RISE_MS);
      f.hot += ((f.id === this.on && this.near && !this.taken && !reduced() ? 1 : 0) - f.hot) * (1 - Math.exp(-dt / 60));
      const y = this.top(f.k) * f.up + HOT_M * f.hot;
      if (f.near) {
        f.near.visible = out;
        f.near.position.copy(f.nearP);
        f.near.position.y += y;
        f.near.quaternion.identity();
        f.near.scale.copy(f.nearS);
        if (f.far) f.far.visible = !out;
      } else if (f.far) f.far.position.y = f.farY + y;
    }
    for (const b of [this.books.repo, this.books.hero]) if (b) b.all.visible = false;
    if (this.taken) this.carry(this.taken, camera, canvas.getBoundingClientRect());
  }

  private first(o: THREE.Object3D): THREE.Material | THREE.Material[] {
    let m: THREE.Material | THREE.Material[] = [];
    o.traverse((c) => {
      const mat = (c as THREE.Mesh).material as THREE.Material | undefined;
      if (mat && !Array.isArray(m)) return;
      if (mat && /MAT_folder/.test(([] as THREE.Material[]).concat(mat)[0]!.name)) m = mat;
    });
    return m;
  }

  /** Out of the box, once round, and open in front of the visitor. */
  private carry(f: Hanging, camera: THREE.PerspectiveCamera, view: DOMRect) {
    const box = this.box!, near = f.near!, hero = f.id === HERO, book = hero ? this.books.hero : this.books.repo, up = liftMs(hero);
    if (!book) return;
    const lift = smooth(this.t / up), fly = smooth((this.t - up) / FLY_MS), open = smooth((this.t - up - FLY_MS) / COVER_MS);
    // where it hangs, lifted clear of the ones around it
    const from = this.v.copy(f.middle).setY(f.middle.y + this.top(f.k) + 0.1 * lift);
    box.updateWorldMatrix(true, false);
    const a = box.localToWorld(from.clone()), aq = box.getWorldQuaternion(new THREE.Quaternion());
    // where it is held: square to the view, as large as the window lets it be
    const h = held(innerWidth, innerHeight), d = view.height / (2 * h.px * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.updateWorldMatrix(true, false);
    const mid = -((1 - open) * SIDE_W) / 2; // shut, its one side is in the middle
    const b = new THREE.Vector3((h.x - view.left - view.width / 2) / h.px, (view.top + view.height / 2 - h.y) / h.px, -d).multiplyScalar(NEAR).applyMatrix4(camera.matrixWorld);
    const bq = camera.getWorldQuaternion(new THREE.Quaternion());
    const p = a.clone().lerp(b, fly);
    p.y += Math.sin(fly * Math.PI) * 0.06;
    const size = 1 + (NEAR - 1) * fly;
    const turn = this.q.copy(aq).slerp(bq, fly);
    // once round: at the half, edge on, the hanging folder gives its place to the one that opens
    const half = fly < 0.5, spin = Math.PI * (half ? fly : fly - 1);
    turn.multiply(this.q2.setFromAxisAngle(Y, spin));
    if (half) {
      // (in the box's own space, about its own middle)
      this.m.compose(p, turn, this.v.setScalar(size)).premultiply(box.matrixWorld.clone().invert());
      this.m.decompose(near.position, near.quaternion, near.scale);
      near.scale.multiply(f.nearS);
      near.position.add(f.nearP.clone().sub(f.middle).multiplyScalar(size).applyQuaternion(near.quaternion));
      return;
    }
    near.visible = false;
    book.all.visible = true;
    book.all.quaternion.copy(turn);
    book.all.scale.setScalar(size);
    book.all.position.set(mid * size, 0, 0).applyQuaternion(turn).add(p);
    book.cover.rotation.y = Math.PI * (1 - open);
    book.cover.position.z = 0.006 * (1 - open);
    if (book.mark) book.mark.visible = this.sealed;
  }
}
