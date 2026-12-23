// The window (owner, 2026-12-22, #101): the island outside it is real 3D, its grass and its trees moving ever so
// slightly now and then; and its curtains can be drawn, which changes the light in the whole room.
// - The island is art/scripts/build_outside_3d.py's: the light of each mood is in its corners, so no lamp shines on it
// - The room's light with the curtains drawn is a second set of light maps (bake_lightmaps.py --drawn), fetched the
//   first time it may be needed. As the linen moves, the one becomes the other (look.ts, U.drawn)
// Under reduced motion nothing sways, and the curtains are simply there.
import * as THREE from 'three';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const between = (a: number, b: number) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- the island
const isle = { day: { value: 0 }, wind: { value: 0 }, clock: { value: 0 } };
/** Its own light only: linear, like the room's, before the film look of AgxPass. */
export function islandMaterial(lamp: number, day: number) {
  return new THREE.ShaderMaterial({
    uniforms: { ...isle, peaks: { value: new THREE.Vector2(lamp, day) } },
    vertexShader: `attribute vec3 _lamp; attribute vec3 _day; attribute float _sway;
      uniform float day; uniform float wind; uniform float clock; uniform vec2 peaks; varying vec3 vLight; varying vec3 vAt;
      void main() {
        vLight = mix(_lamp * _lamp * peaks.x, _day * _day * peaks.y, day);
        vec4 at = modelMatrix * vec4(position, 1.0);
        float by = at.x * 0.55 + at.z * 0.8;
        at.x += _sway * wind * (0.7 + 0.3 * sin(clock * 2.3 + by * 2.1)) * sin(clock * 1.15 + by) * 0.05;
        at.z += _sway * wind * sin(clock * 0.9 + by * 1.4) * 0.03;
        vAt = at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    // only where the visitor looks at it through the window, never in a hairline gap between two walls
    fragmentShader: `varying vec3 vLight; varying vec3 vAt;
      void main() {
        vec3 p = mix(cameraPosition, vAt, (-0.05 - cameraPosition.x) / (vAt.x - cameraPosition.x));
        if (p.y < 0.93 || p.y > 2.07 || p.z < -3.17 || p.z > -2.25) discard;
        gl_FragColor = vec4(vLight, 1.0);
      }`,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}
export const setIsland = (mood: 'lamplit' | 'daylight') => void (isle.day.value = mood === 'daylight' ? 1 : 0);

const BREATH_MS = 7000;
/** A breath of wind now and then, 7 s long, 14 to 26 s apart. */
export class Breeze {
  private t = Infinity;
  private next = between(4000, 9000);
  /** `idle`: the visitor is looking at the room, nothing is open. */
  update(dt: number, idle: boolean) {
    if (reduced()) return void (isle.wind.value = 0);
    if (this.t >= BREATH_MS) {
      isle.wind.value = 0;
      if (idle) this.next -= dt;
      if (this.next > 0) return;
      this.next = between(14000, 26000);
      this.t = 0;
      isle.clock.value = between(0, 40);
    }
    this.t += dt;
    isle.clock.value += dt / 1000;
    isle.wind.value = Math.sin(Math.min(1, this.t / BREATH_MS) * Math.PI) ** 2;
  }
  /** For the tests: the next one is due. */
  soon() {
    this.next = 0;
  }
  get wind() {
    return isle.wind.value;
  }
}

// ---------------------------------------------------------------- the curtains
/** Each panel hangs from the outer end of the rod and is pulled to the middle (bake_lightmaps.py, CURTAINS), glTF z. */
const PANELS = [
  { hang: -1.94, inner: -2.36, to: -2.75 },
  { hang: -3.44, inner: -3.04, to: -2.65 },
] as const;
const DRAW_MS = 1300;
const ease = (t: number) => t * t * (3 - 2 * t);

export class Curtains {
  private cloth: { at: THREE.BufferAttribute; rest: Float32Array; z: Float32Array; tz: number; unit: number; low: number; high: number } | null = null;
  private t = 0; // 0: open .. 1: drawn
  private to = 0;

  /** `light`: tells the room how far they are drawn, 0 .. 1. */
  constructor(root: THREE.Object3D, private readonly light: (k: number) => void) {
    const mesh = root.getObjectByName('curtains')?.getObjectByProperty('isMesh', true) as THREE.Mesh | undefined;
    if (!mesh) return;
    // its corners as plain numbers (the file packs them into small ones), so the linen can move
    const g = (mesh.geometry = mesh.geometry.clone()), was = g.getAttribute('position'), rest = new Float32Array(was.count * 3);
    for (let i = 0; i < was.count; i++) rest.set([was.getX(i), was.getY(i), was.getZ(i)], i * 3);
    const at = new THREE.BufferAttribute(rest.slice(), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', at);
    mesh.frustumCulled = false;
    mesh.updateWorldMatrix(true, false);
    const unit = mesh.getWorldScale(new THREE.Vector3()).z, tz = mesh.getWorldPosition(new THREE.Vector3()).z;
    const z = new Float32Array(was.count);
    for (let i = 0; i < z.length; i++) z[i] = rest[i * 3 + 2]! * unit + tz;
    const box = new THREE.Box3().setFromBufferAttribute(at);
    this.cloth = { at, rest, z, tz, unit, low: box.min.y, high: box.max.y };
  }

  /** Drawn, or open again. `now`: it is so already (the room is only just arriving). */
  draw(on: boolean, now = false) {
    this.to = on ? 1 : 0;
    if (now || reduced()) {
      this.t = this.to;
      this.place(0);
    }
  }

  update(dt: number) {
    if (this.t === this.to) return;
    const way = Math.sign(this.to - this.t);
    this.t = THREE.MathUtils.clamp(this.t + (way * dt) / DRAW_MS, 0, 1);
    this.place(way * Math.sin(this.t * Math.PI));
  }

  /** `pull`: the hand that moves them; the hems come a little after the rings. */
  private place(pull: number) {
    const k = ease(this.t), c = this.cloth;
    this.light(k);
    if (!c) return;
    const a = c.at.array as Float32Array;
    for (let i = 0; i < c.z.length; i++) {
      const z = c.z[i]!, p = z > -2.7 ? PANELS[0] : PANELS[1];
      const down = (c.high - c.rest[i * 3 + 1]!) / (c.high - c.low);
      const f = (p.to - p.hang) / (p.inner - p.hang), own = (z - p.hang) / (p.inner - p.hang); // 0 where it hangs .. 1 at its inner edge
      const late = pull * 0.07 * down * down * own * Math.sign(p.hang - p.to);
      a[i * 3] = c.rest[i * 3]! + (Math.sin(own * 9 + this.t * 11) * 0.012 * Math.abs(pull) * down) / c.unit;
      a[i * 3 + 2] = (p.hang + (z - p.hang) * (1 + (f - 1) * k) + late - c.tz) / c.unit;
    }
    c.at.needsUpdate = true;
  }

  /** How far they are drawn, 0 .. 1. */
  get drawn() {
    return this.t;
  }
}
