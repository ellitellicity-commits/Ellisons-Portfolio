// Step 5 (#80), object 14: the mailbox and its face (DESIGN.md, Mailbox; #100, owner 2026-12-22: "It has facial
// expressions too"). How it stands and looks comes from the house (src/house/mail-pose.ts), where its popup talks and
// takes the letter; the flat house shows rendered frames of the same poses (art/scripts/render_mailbox_frames.py).
// - Hover, focus or tap: it blinks
// - Open: the flap lifts to 110 degrees, the letter slides up and is taken out
// - Sent: the letter goes in, the flap shuts, the flag goes up to 90 degrees and stays up
import * as THREE from 'three';
import { mail, type Body, type Face } from '../house/mail-pose';

const K = 0.15 / 104; // one unit of the icon the envelope is made from, m
/** Per body: the flap and the flag in degrees, the letter's lift in m (null: not there). */
export const BODIES: Record<Body, [flap: number, letter: number | null, flag: number]> = {
  shut: [0, 0, 0], open_1: [-36, 0, 0], open_2: [-80, 0, 0], letter_1: [-110, 0.022, 0], letter_2: [-110, 0.052, 0],
  taken: [-110, null, 0], flag_1: [0, null, -48], sent: [0, null, -90],
};
/** Per face: its eyes and mouth, the brows (up in icon units, tilt in degrees), where it looks (right, down). */
export const FACES: Record<Face, [eyes: string, mouth: string, up: number, tilt: number, x: number, y: number]> = {
  rest: ['eyes', 'smile', 0, 0, 0, 0], talk_1: ['eyes', 'mouth_small', 0.8, 0, 0, 0], talk_2: ['eyes', 'mouth_open', 1.4, 0, 0, 0],
  blink: ['eyes_shut', 'smile', -0.6, 0, 0, 0], happy: ['eyes_happy', 'mouth_grin', 1.8, 0, 0, 0], happy_talk: ['eyes_happy', 'mouth_open', 1.8, 0, 0, 0],
  look: ['eyes', 'smile', 1.2, 0, 2.2, 1], worried: ['eyes', 'mouth_worried', 1.4, 17, 0.8, 0], worried_talk: ['eyes', 'mouth_small', 1.8, 17, 0.8, 0],
};
const PARTS = ['eyes', 'smile', 'shine', 'brow_l', 'brow_r', 'eyes_shut', 'eyes_happy', 'mouth_small', 'mouth_open', 'mouth_grin', 'mouth_worried'];
const EASE_MS = 75, BLINK_MS = 130;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
/** What the flap and the flag turn about, in the envelope's own space (export_mailbox.py prints them). The file's
 *  packing moves its nodes' own origins, so these are not read from it; a brow tilts about its own middle. */
const HINGES: Record<string, THREE.Vector3> = { flap: new THREE.Vector3(0, 0.207, 0.038), flag: new THREE.Vector3(0.079, 0.14881, -0.012) };
type Part = { o: THREE.Object3D; q: THREE.Quaternion; /** from its hinge or middle to its origin */ p: THREE.Vector3; at: THREE.Vector3 };

export class MailboxMotion {
  private readonly parts = new Map<string, Part>();
  private readonly at = { flap: 0, flag: 0, letter: 0, up: 0, tilt: 0, x: 0, y: 0 };
  private readonly q = new THREE.Quaternion();
  private blinkMs = 0;

  constructor(root: THREE.Object3D | undefined, fine: THREE.Object3D | undefined) {
    const box = root?.getObjectByName('mailbox');
    if (!box) return;
    // the one made for the view from across the room gives its place to the fine one (export_mailbox.py), which can
    // be looked in the eye
    const far = [...box.children], own = box as THREE.Mesh;
    if (!fine?.children.length) return;
    for (const c of far) if (!c.userData.collider && !c.name.startsWith('COL_')) c.visible = false;
    if (own.isMesh) own.layers.disableAll(); // (its children stay)
    const middle = new THREE.Vector3();
    for (const o of [...fine.children]) {
      const n = o.name.replace(/^mailbox__/, ''), at = HINGES[n]?.clone() ?? new THREE.Box3().setFromObject(o).getCenter(middle).clone();
      this.parts.set(n, { o, q: o.quaternion.clone(), p: o.position.clone().sub(at), at });
    }
    for (const p of this.parts.values()) box.add(p.o);
    this.show('rest', false);
  }

  /** The pointer or the focus is on this object now: it blinks. */
  hot(id: string | null) {
    if (id === 'mailbox' && !reduced()) this.blinkMs = BLINK_MS;
  }

  /** `near`: the view is face to face with it. From across the room it keeps its icon's own plain face. */
  private show(face: Face, near: boolean) {
    const [eyes, mouth] = FACES[face];
    for (const n of PARTS) {
      const p = this.parts.get(n);
      if (p) p.o.visible = n === eyes || n === mouth || (near && (n.startsWith('brow_') || (n === 'shine' && eyes === 'eyes')));
    }
  }

  update(dt: number, near: boolean) {
    if (!this.parts.size) return;
    this.blinkMs = Math.max(0, this.blinkMs - dt);
    const face: Face = this.blinkMs > 0 && mail.face === 'rest' ? 'blink' : mail.face;
    this.show(face, near);
    const [flap, letter, flag] = BODIES[mail.body], [, , up, tilt, x, y] = FACES[face];
    const k = reduced() ? 1 : 1 - Math.exp(-dt / EASE_MS), a = this.at;
    const to = { flap, flag, letter: letter ?? 0, up, tilt, x, y };
    for (const n of Object.keys(a) as (keyof typeof a)[]) a[n] += (to[n] - a[n]) * k;
    const pose = (n: string, dx: number, dy: number, axis = X, deg = 0) => {
      const p = this.parts.get(n);
      if (!p) return;
      this.q.setFromAxisAngle(axis, THREE.MathUtils.degToRad(deg));
      p.o.quaternion.copy(this.q).multiply(p.q);
      p.o.position.copy(p.p).applyQuaternion(this.q).add(p.at);
      p.o.position.x += dx;
      p.o.position.y += dy;
    };
    pose('flap', 0, 0, X, a.flap);
    pose('flag', 0, 0, X, a.flag);
    pose('letter', 0, a.letter);
    const sheet = this.parts.get('letter');
    if (sheet) sheet.o.visible = letter !== null;
    for (const n of ['eyes', 'shine']) pose(n, a.x * K, -a.y * K);
    for (const [n, s] of [['brow_l', 1], ['brow_r', -1]] as const) pose(n, 0, a.up * K, Z, a.tilt * s);
  }
}
