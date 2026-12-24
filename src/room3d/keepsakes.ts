// Step 6 (#125): the TV, the framed photo and the folder on the front door (art/scripts/export_keepsakes.py).
// - The folder swings a little on its nail when it is pointed at, and comes to rest
// - The TV shows the island by day in daylight, and by night with the lamps on
import * as THREE from 'three';
import type { Mood } from './look';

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
