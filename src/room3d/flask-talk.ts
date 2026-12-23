// Step 5 (#80), object 3, part 2: the talking flasks (#100; owner, 2026-12-22: "The Flasks actually TALK"). The real one
// is held up (held.ts) where its popup's words are; the popup (src/house/FlaskPopup.tsx) moves its face through
// flask-pose.ts. Its close-up model and its other faces' parts: art/scripts/export_flasks.py.
import * as THREE from 'three';
import { BASE, flask, FLASK_FACES, heldFlask, VIEW_M } from '../house/flask-pose';
import { facing, Held, reduced, type InHand } from './held';

const POSE = facing(5, 9), FOOT = new THREE.Vector3(); // as its pictures are taken (render_flask_frames.py)

export class FlaskTalk extends Held {
  private declare parts?: THREE.Object3D[]; // (filled while the base reads the file; `declare`, or it would be emptied again)
  private clock = 0;

  protected override spare(o: THREE.Object3D) {
    (this.parts ??= []).push(o);
  }
  protected place() {
    const r = heldFlask(innerWidth, innerHeight);
    return { x: r.left + r.width / 2, y: r.top + r.height * BASE, px: r.height / VIEW_M, anchor: FOOT, pose: POSE };
  }
  protected act(h: InHand, dt: number, k: number) {
    // ---- its face
    const [eyes, mouth] = FLASK_FACES[flask.face];
    for (const p of this.parts ?? []) {
      if (p.parent !== h.body) h.body.add(p);
      p.visible = [eyes, mouth].includes(p.name.replace('face_', ''));
    }
    const own = h.body.getObjectByName(`${h.id}__eyes_fine`);
    if (own) own.visible = eyes === 'eyes';
    // ---- it bounces as it talks; asleep it breathes
    this.clock += dt;
    const ms = flask.asleep ? 3200 : h.id === 'flask_ra' ? 900 : 420, by = flask.asleep ? -0.022 : flask.talking ? 0.018 : 0;
    return { tall: reduced() ? 1 : 1 + by * k * (0.5 - 0.5 * Math.cos((this.clock / ms) * Math.PI * 2)) };
  }
}
