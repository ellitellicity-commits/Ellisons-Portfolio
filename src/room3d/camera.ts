// The 3D room's camera (Step 5, #80): at rest it is the 2D house's own camera with a little pointer
// parallax; a focus shot glides it to frame one object, set to the left of the open panel, and back.
// DESIGN.md: selecting an object dollies the camera to frame it (0.7 s, ease in and out); Escape
// returns it; under reduced motion it cuts.
import * as THREE from 'three';
import { CAM_ASPECT, CAM_FWD, CAM_HFOV, CAM_POS } from './look';

const PARALLAX_DEG = 2;
const PIVOT_DIST = 2.6;
const MOVE_MS = 700;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** `h`: how wide the view is, in degrees, at the renders' own 16:10. */
type Pose = { pos: THREE.Vector3; target: THREE.Vector3; h: number };

/** The flat house's close-ups that the camera goes to itself (art/scripts/build_closeups.py, in glTF
 *  axes): the same place and lens as the render, so the close-up's buttons lie on the real things. */
export const SHOTS: Record<string, Pose> = {
  trophy_shelf: { pos: new THREE.Vector3(2.73, 1.52, -2.28), target: new THREE.Vector3(2.73, 1.44, -3.4), h: 48.4555 }, // 40 mm
  desk: { pos: new THREE.Vector3(2.73, 1.56, -2.6), target: new THREE.Vector3(2.73, 1.56 - 0.78564, -2.6 - 0.61869), h: 50.6924 }, // 38 mm, leaning over it
  // straight at the open laptop's display (render_laptop_frames.py prints it): an upright rectangle in the view,
  // so the live screen that lies on it stays sharp
  desk_laptop: { pos: new THREE.Vector3(2.99, 1.0888, -2.9596), target: new THREE.Vector3(2.99, 0.839, -3.3923), h: 50.6924 },
  // down by the track, over the engine's lap, the question at the side (train.ts)
  bridge: { pos: new THREE.Vector3(1.34, 0.6, -0.02), target: new THREE.Vector3(0.98, 0.06, -0.86), h: 58 },
  // over the folder box, its folders floating above it in rows (folders.ts)
  folder_box: { pos: new THREE.Vector3(2.68, 1.0, -1.0), target: new THREE.Vector3(2.86, 0.56, -2.06), h: 60.606 },
  // straight at the framed photo on the right wall, and at the folder on the front door (#125)
  photo_frame: { pos: new THREE.Vector3(2.2, 1.475, -0.74), target: new THREE.Vector3(3.19, 1.475, -0.74), h: 50.6924 },
  door_folder: { pos: new THREE.Vector3(0.9, 1.32, -0.775), target: new THREE.Vector3(-0.05, 1.32, -0.775), h: 50.6924 },
  // from where the visitor stands, up at the ceiling light as it comes on for the first time (Room3D.tsx, `glance`)
  ceiling: { pos: CAM_POS.clone(), target: new THREE.Vector3(1.68, 1.95, -2.8), h: CAM_HFOV },
  // face to face with the mailbox (build_closeups.py; render_mailbox_frames.py prints it)
  mailbox: { pos: new THREE.Vector3(1.0528, 0.2098, 0.1681), target: new THREE.Vector3(0.713, 0.091, -0.765), h: 54.4322 }, // 35 mm
};
const half = (deg: number) => Math.tan(THREE.MathUtils.degToRad(deg / 2));
/** The stage keeps the render's 16:10, so this is the render's own vertical view; at any other aspect the
 *  render's width is kept when wider, its height when taller (the stage covers, never bars). */
const heightOf = (h: number, aspect: number) => THREE.MathUtils.radToDeg(2 * Math.atan(half(h) / Math.max(aspect, CAM_ASPECT)));

export class CameraRig {
  private readonly pivot = CAM_POS.clone().addScaledVector(CAM_FWD, PIVOT_DIST);
  private readonly off = CAM_POS.clone().sub(this.pivot);
  private readonly pointer = { x: 0, y: 0 };
  private readonly swing = { x: 0, y: 0 };
  private from: Pose | null = null;
  private to: Pose | null = null; // null = home
  private t = 1;
  private readonly cur: Pose = { pos: CAM_POS.clone(), target: this.pivot.clone(), h: CAM_HFOV };
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly v = new THREE.Vector3();
  /** the camera is away from home, or on its way: the house's DOM over the room no longer lines up */
  away = false;

  setPointer(x: number, y: number) {
    this.pointer.x = x;
    this.pointer.y = y;
  }

  private home(): Pose {
    const yaw = THREE.MathUtils.degToRad(-this.swing.x * PARALLAX_DEG);
    const pitch = THREE.MathUtils.degToRad(-this.swing.y * PARALLAX_DEG * 0.5);
    this.q.setFromEuler(this.e.set(pitch, yaw, 0));
    return { pos: this.pivot.clone().add(this.v.copy(this.off).applyQuaternion(this.q)), target: this.pivot.clone(), h: CAM_HFOV };
  }

  /**
   * Frame `obj` (its bounding box) from the 2D house camera's side of it, filling about `fill` of
   * the view's height, and shifted so it sits in the middle of the room left of a panel `panelFrac`
   * of the view wide. `camera` gives the field of view and aspect.
   *  `from`: looked at from a close-up's own side (SHOTS), not from the middle of the room.
   */
  focus(obj: THREE.Object3D | null, camera: THREE.PerspectiveCamera, panelFrac = 0, fill = 0.42, from?: Pose) {
    if (!obj && !this.to && this.t >= 1) return; // home already: the house's buttons stay where they are
    if (!obj) {
      this.go(null);
    } else {
      const h = from?.h ?? this.to?.h ?? CAM_HFOV; // through the lens it has now
      const box = new THREE.Box3().setFromObject(obj);
      const centre = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const radius = Math.max(0.05, size.length() / 2);
      const vfov = THREE.MathUtils.degToRad(heightOf(h, camera.aspect));
      const dist = Math.max(0.35, radius / Math.tan((vfov * fill) / 2));
      // look at it along the 2D camera's own direction, a little more from above
      const dir = from ? from.target.clone().sub(from.pos) : centre.clone().sub(CAM_POS).normalize();
      if (!from) dir.y = Math.min(dir.y, -0.38);
      dir.normalize();
      const pos = centre.clone().addScaledVector(dir, -dist);
      // set the object left of the panel: aim the camera right of it by half the panel's width
      const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      const halfW = Math.tan(vfov / 2) * camera.aspect * dist;
      const target = centre.clone().addScaledVector(right, halfW * panelFrac);
      pos.addScaledVector(right, halfW * panelFrac);
      this.go({ pos, target, h });
    }
  }

  /** To one of the close-ups (SHOTS), or home (null). */
  go(to: Pose | null) {
    if (!to && !this.to && this.t >= 1) return;
    this.from = { pos: this.cur.pos.clone(), target: this.cur.target.clone(), h: this.cur.h };
    this.to = to;
    this.t = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;
    this.away = true;
  }

  /** Moves the camera; true while it is moving. */
  update(camera: THREE.Camera, dtMs: number): boolean {
    const k = 1 - Math.exp(-(dtMs / 1000) * 4);
    const parallax = !this.to && this.t >= 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (parallax) {
      this.swing.x += (this.pointer.x - this.swing.x) * k;
      this.swing.y += (this.pointer.y - this.swing.y) * k;
    }
    const goal = this.to ?? this.home();
    let moving = false;
    if (this.t < 1 && this.from) {
      this.t = Math.min(1, this.t + dtMs / MOVE_MS);
      const e = ease(this.t);
      this.cur.pos.lerpVectors(this.from.pos, goal.pos, e);
      this.cur.target.lerpVectors(this.from.target, goal.target, e);
      this.cur.h = this.from.h + (goal.h - this.from.h) * e;
      moving = true;
    } else {
      this.cur.pos.copy(goal.pos);
      this.cur.target.copy(goal.target);
      this.cur.h = goal.h;
    }
    const cam = camera as THREE.PerspectiveCamera, fov = heightOf(this.cur.h, cam.aspect);
    if (Math.abs(cam.fov - fov) > 1e-4) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    if (!this.to && this.t >= 1) this.away = false;
    camera.position.copy(this.cur.pos);
    camera.lookAt(this.cur.target);
    return moving || (parallax && (Math.abs(this.pointer.x - this.swing.x) > 1e-3 || Math.abs(this.pointer.y - this.swing.y) > 1e-3));
  }
}
