// Step 5 (#80), object 15: the hanging folders (DESIGN.md, Folder box; #100, owner 2026-12-22, for the 3D room only:
// "zoom a bit closer to the box, take that folder out, and in that folder is all the directories, files, README being a
// standout colourful paper").
// - The view goes to the box: the folders come up out of it one after the other and float over it in rows, facing the
//   visitor, each with its name (owner, 2026-12-23: no staircase, "a clear indicator of each project, with it floating")
// - Hover, focus or tap on one: it comes a little nearer
// - Click: it comes over, turns once on its way to the visitor and opens like a book, the others back in the box; closed,
//   it goes back the same way and they come out again
// - The Runonrise folder is the special one: heavier, and shut in the visitor's hands until the three sails have brought
//   its mark (src/house/SailCutscene.tsx), the first time in a visit
// Its words are the house's own DOM on its two sheets (src/house/FolderPopup.tsx), once it is open.
import * as THREE from 'three';
import { HeroShine } from './hero-shine';
import { COVER_MS, FLY_MS, FOLDERS, HANGS_W, HERO, HUNG, SIDE_W, floating, held, liftMs, hand } from '../house/folder-place';

const RIPPLE_MS = 34, RISE_MS = 620, HOT = 0.1; // one after the other; how long each is on its way; how much nearer
const FLOAT_M = 0.42; // how far from the eye they float: in front of all the furniture
const LEAN = 0.2; // their tops towards the visitor, so the papers inside show
const BOB_PX = 4;
const NEAR = 0.4; // held this much nearer and smaller than life: the same in the view, and no furniture cuts into it
const BACK = 1.5; // it goes back this much faster
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const Y = new THREE.Vector3(0, 1, 0);
export const isFolder = (id: string | null | undefined) => id === HERO || /^folder_(0[1-9]|1\d)$/.test(id ?? '');
const whole = (f: { id: string }) => liftMs(f.id === HERO) + FLY_MS + COVER_MS;

type Hanging = { id: string; k: number; /** the one in the box as it is seen from across the room, and the fine one */ far?: THREE.Object3D; near?: THREE.Object3D; farY: number; nearP: THREE.Vector3; nearS: THREE.Vector3; middle: THREE.Vector3; up: number; hot: number; /** ms it has been let out of the box, while another is not open */ home: number; /** where it floats now, in the room */ p: THREE.Vector3; q: THREE.Quaternion; s: number };
/** The one that opens, about its hinge. */
type Book = { all: THREE.Group; cover: THREE.Group; card: THREE.MeshStandardMaterial[]; mark?: THREE.Object3D };

export class FolderMotion {
  private readonly box: THREE.Object3D | undefined;
  private readonly all: Hanging[] = [];
  private readonly books: { repo?: Book; hero?: Book } = {};
  private readonly coverAt = new THREE.Vector3();
  private shine: HeroShine | undefined; // the Runonrise folder's own light, which no other has
  private sealed = true; // the mark is on the Runonrise folder: it may open
  private near = false;
  private on: string | null = null;
  private taken: Hanging | null = null;
  private want: string | null = null;
  private rise = 0; // ms into the ripple
  private t = 0; // ms into taking one out
  private clock = 0; // ms, for the bobbing
  private readonly q = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();
  private readonly m2 = new THREE.Matrix4();
  private readonly e = new THREE.Euler();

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
    for (const [k, id] of [HERO, ...HUNG].entries()) {
      const far = this.box.getObjectByName(id), near = parts.find((p) => p.name === id);
      if (!far && !near) continue;
      const middle = near ? new THREE.Box3().setFromObject(near).getCenter(new THREE.Vector3()) : new THREE.Vector3();
      if (near) {
        near.visible = false;
        this.box.add(near);
      }
      this.all.push({ id, k, far, near, farY: far?.position.y ?? 0, nearP: near?.position.clone() ?? new THREE.Vector3(), nearS: near?.scale.clone() ?? new THREE.Vector3(1, 1, 1), middle, up: 0, hot: 0, home: RISE_MS, p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 });
    }
    const cover = this.all[0]?.id === HERO && this.all[0].near?.getObjectByName('hero_box__folder');
    if (cover) {
      const card = new THREE.Box3().setFromBufferAttribute((cover as THREE.Mesh).geometry.getAttribute('position') as THREE.BufferAttribute).applyMatrix4(cover.matrix), size = card.getSize(new THREE.Vector3());
      this.shine = new HeroShine(size.x, size.y, size.z / 2);
      this.coverAt.copy(card.getCenter(new THREE.Vector3())).sub(this.all[0]!.middle);
      root!.parent?.add(this.shine.all);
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

  /** This folder's middle at `p` in the room, turned so and this large. */
  private put(f: Hanging, p: THREE.Vector3, turn: THREE.Quaternion, size: number) {
    const near = f.near!;
    this.m.compose(p, turn, this.v.setScalar(size)).premultiply(this.m2.copy(this.box!.matrixWorld).invert());
    this.m.decompose(near.position, near.quaternion, near.scale);
    near.scale.multiply(f.nearS);
    near.position.add(this.v.copy(f.nearP).sub(f.middle).multiplyScalar(size).applyQuaternion(near.quaternion));
  }

  /** Each on its way between its place in the box and its place in front of the visitor. */
  private float(camera: THREE.PerspectiveCamera, view: DOMRect) {
    const box = this.box!, { at } = floating(innerWidth, innerHeight), still = reduced();
    box.updateWorldMatrix(true, false);
    camera.updateWorldMatrix(true, false);
    const aq = box.getWorldQuaternion(new THREE.Quaternion()), bq = camera.getWorldQuaternion(new THREE.Quaternion());
    const px = view.height / (2 * FLOAT_M * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))); // in one metre, there
    for (const f of this.all) {
      if (!f.near) continue;
      const to = at[f.k]!, turn = this.clock / 1000 + f.k * 1.7, bob = still ? 0 : BOB_PX * Math.sin(turn * 1.3);
      const a = box.localToWorld(f.middle.clone()), size = (to.w / px / HANGS_W) * (1 + HOT * f.hot);
      const b = new THREE.Vector3((to.x - view.left - view.width / 2) / px, (view.top + view.height / 2 - to.y - bob) / px, -FLOAT_M).applyMatrix4(camera.matrixWorld);
      // straight up out of the box, then over in a curve
      const t = f.up, c = a.clone().setY(a.y + 0.42);
      f.p.copy(a).multiplyScalar((1 - t) * (1 - t)).addScaledVector(c, 2 * t * (1 - t)).addScaledVector(b, t * t);
      f.q.copy(aq).slerp(bq, t);
      if (still) f.q.multiply(this.q2.setFromEuler(this.e.set(LEAN * t, 0, 0)));
      else f.q.multiply(this.q2.setFromEuler(this.e.set((LEAN + 0.03 * Math.sin(turn)) * t, 0.1 * Math.sin(turn * 0.8) * t, 0.02 * Math.sin(turn * 1.1) * t)));
      f.s = 1 + (size - 1) * t;
      this.put(f, f.p, f.q, f.s);
      // the name on its front moves with it (CloseUp.tsx; its button stays where it is, easy to press)
      const name = document.querySelector<HTMLElement>(`.is-rows [data-id="${f.id}"] .house-closeup-name`);
      if (name) name.style.transform = still ? '' : `translateY(${-bob}px) rotate(${-0.02 * Math.sin(turn * 1.1)}rad) scale(${1 + HOT * f.hot})`;
    }
  }

  update(dt: number, camera: THREE.PerspectiveCamera, canvas: Element) {
    if (!this.box || !this.all.length) return;
    const up = RISE_MS + RIPPLE_MS * FOLDERS;
    if (this.rise === Infinity) this.rise = up;
    this.rise = Math.min(up, Math.max(0, this.rise + (this.near || this.t > 0 ? dt : -dt)));
    this.clock += dt;
    // one at a time: another one is taken only when the last is back
    if (this.want && this.taken?.id !== this.want && this.t === 0) {
      this.taken = this.all.find((f) => f.id === this.want && f.near) ?? null;
      const from = this.taken && ([] as THREE.Material[]).concat(this.first(this.taken.near!))[0];
      if (from && this.want !== HERO) for (const c of this.books.repo?.card ?? []) c.color.copy((from as THREE.MeshStandardMaterial).color);
      if (reduced() && this.taken) this.t = whole(this.taken);
    }
    const going = this.taken && this.want === this.taken.id;
    const end = this.taken ? whole(this.taken) - (this.taken.id === HERO && !this.sealed ? COVER_MS : 0) : 0;
    // (its opening played again, the Runonrise folder shuts first)
    this.t = going ? (this.t > end ? Math.max(end, this.t - dt) : Math.min(end, this.t + dt)) : Math.max(0, this.t - dt * BACK);
    if (!this.t && !going) this.taken = null;
    hand.out = this.taken?.id ?? '';
    hand.back = this.t / BACK;
    hand.open = going && this.sealed && this.t >= end ? hand.out : '';

    let out = false;
    for (const f of this.all) {
      // (while one is open the others wait in the box)
      const mine = f === this.taken || !this.taken;
      f.home = Math.max(0, Math.min(RISE_MS, f.home + (mine ? dt : -dt) * (reduced() ? Infinity : 1.4)));
      f.up = smooth(Math.min(this.rise - f.k * RIPPLE_MS, f === this.taken ? RISE_MS : f.home) / RISE_MS);
      f.hot += ((f.id === this.on && this.near && !this.taken && !reduced() ? 1 : 0) - f.hot) * (1 - Math.exp(-dt / 60));
      out ||= f.up > 0;
    }
    out ||= this.t > 0;
    for (const f of this.all) {
      if (!f.near) continue;
      f.near.visible = out;
      if (f.far) f.far.visible = !out;
    }
    if (out) this.float(camera, canvas.getBoundingClientRect());
    for (const b of [this.books.repo, this.books.hero]) if (b) b.all.visible = false;
    const hero = this.all[0]!, on = out && this.taken?.id !== HERO ? hero.up : 0; // (its opening has a glow of its own)
    if (this.shine) {
      this.shine.show(on, hero.hot, this.clock, reduced());
      if (on) {
        this.shine.all.quaternion.copy(hero.q);
        this.shine.all.scale.setScalar(hero.s);
        this.shine.all.position.copy(this.coverAt).multiplyScalar(hero.s).applyQuaternion(hero.q).add(hero.p);
      }
    }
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
    const near = f.near!, hero = f.id === HERO, book = hero ? this.books.hero : this.books.repo, up = liftMs(hero);
    if (!book) return;
    const lift = smooth(this.t / up), fly = smooth((this.t - up) / FLY_MS), open = smooth((this.t - up - FLY_MS) / COVER_MS);
    // where it floats, lifted a little out of its row
    const a = f.p.clone(), aq = f.q.clone(), from = f.s * (1 + 0.12 * lift);
    a.y += 0.02 * lift;
    // where it is held: square to the view, as large as the window lets it be
    const h = held(innerWidth, innerHeight), d = view.height / (2 * h.px * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.updateWorldMatrix(true, false);
    const mid = -((1 - open) * SIDE_W) / 2; // shut, its one side is in the middle
    const b = new THREE.Vector3((h.x - view.left - view.width / 2) / h.px, (view.top + view.height / 2 - h.y) / h.px, -d).multiplyScalar(NEAR).applyMatrix4(camera.matrixWorld);
    const bq = camera.getWorldQuaternion(new THREE.Quaternion());
    const p = a.clone().lerp(b, fly);
    p.y += Math.sin(fly * Math.PI) * 0.06;
    const size = from + (NEAR - from) * fly;
    const turn = this.q.copy(aq).slerp(bq, fly);
    // once round: at the half, edge on, the hanging folder gives its place to the one that opens
    const half = fly < 0.5, spin = Math.PI * (half ? fly : fly - 1);
    turn.multiply(this.q2.setFromAxisAngle(Y, spin));
    if (half) {
      this.put(f, p, turn, size);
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
