// Step 6 (#125): the TV, the framed photo and the folder on the front door (art/scripts/export_keepsakes.py).
// - The folder swings a little on its nail when it is pointed at, and comes to rest
// - The light round it goes with it, wherever it swings and wherever the camera looks from
// - The TV shows the island by day in daylight, and by night with the lamps on
import * as THREE from 'three';
import { DOOR } from '../house/door';
import { CAM_FWD, CAM_POS, type Mood } from './look';

export const KEEPSAKES = ['photo_frame', 'door_folder', 'tv'];
const SWING_MS = 1700, WIDE = THREE.MathUtils.degToRad(3.2), BEATS = 2.5;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** How far the folder is turned, `t` ms after it was touched. */
export const swingAt = (t: number) => (t >= SWING_MS ? 0 : Math.sin((t / SWING_MS) * BEATS * Math.PI * 2) * WIDE * (1 - t / SWING_MS) ** 2);

export class Keepsakes {
  private readonly folder?: THREE.Object3D;
  private readonly rest = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();
  private readonly out = new THREE.Vector3(1, 0, 0); // the door faces along x: it swings about that
  private readonly screens: Partial<Record<Mood, THREE.Object3D>>;
  private outline: THREE.Vector3[] | null = null; // the folder's outline, on the folder itself
  private readonly p = new THREE.Vector3();
  private t = Infinity;
  private was: string | null = null;

  constructor(root: THREE.Object3D) {
    this.folder = root.getObjectByName('door_folder');
    if (this.folder) this.rest.copy(this.folder.quaternion);
    this.screens = { lamplit: root.getObjectByName('tv__screen_night'), daylight: root.getObjectByName('tv__screen_day') };
  }

  setMood(mood: Mood) {
    for (const m of ['lamplit', 'daylight'] as const) if (this.screens[m]) this.screens[m]!.visible = m === mood;
  }

  hot(id: string | null) {
    if (id === 'door_folder' && this.was !== id && this.t === Infinity && !reduced()) this.t = 0;
    this.was = id;
  }

  /** Draws the blinking light round the folder where the folder is now (House.tsx, Shine: drawn for the camera at rest). */
  follow(camera: THREE.PerspectiveCamera, view: HTMLElement) {
    const el = view.closest('.house-stage')?.querySelector<SVGElement>('.house-invite');
    if (!el || !this.folder) return;
    this.folder.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    if (!this.outline) {
      // seen from the camera at rest, each of its points lies somewhere on the folder: there it stays
      const home = camera.clone(), flat = new THREE.Plane(), ray = new THREE.Raycaster(), box = new THREE.Box3().setFromObject(this.folder);
      home.position.copy(CAM_POS);
      home.lookAt(CAM_POS.clone().add(CAM_FWD));
      home.updateMatrixWorld();
      flat.setFromNormalAndCoplanarPoint(this.out, box.getCenter(this.p));
      this.outline = [];
      for (let i = 0; i < DOOR.length; i += 2) {
        ray.setFromCamera(new THREE.Vector2(DOOR[i]! * 2 - 1, 1 - DOOR[i + 1]! * 2), home);
        this.outline.push(this.folder.worldToLocal(ray.ray.intersectPlane(flat, new THREE.Vector3())!));
      }
    }
    const w = view.clientWidth, h = view.clientHeight, x = parseFloat(el.style.left), y = parseFloat(el.style.top);
    const points = this.outline.map((q) => {
      const p = this.folder!.localToWorld(this.p.copy(q)).project(camera);
      return `${(((p.x + 1) / 2) * w - x).toFixed(1)} ${(((1 - p.y) / 2) * h - y).toFixed(1)}`;
    }).join(', ');
    if (el.firstElementChild!.getAttribute('points') !== points) for (const line of el.children) line.setAttribute('points', points);
  }

  update(ms: number) {
    if (this.t === Infinity || !this.folder) return;
    this.t += ms;
    this.folder.quaternion.copy(this.rest).premultiply(this.turn.setFromAxisAngle(this.out, swingAt(this.t)));
    if (this.t >= SWING_MS) {
      this.folder.quaternion.copy(this.rest);
      this.t = Infinity;
    }
  }
}
