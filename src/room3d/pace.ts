// How the 3D room stays smooth (owner, 2026-12-23: "the 3D Room becomes pretty choppy and goes well below 60 FPS").
// A picture of the room at a laptop's full resolution takes the graphics card about as long as one frame at 60 a second
// allows, and it was drawn 60 times a second even when nothing in it moved: no room to spare, and a card that grew hot
// and slowed down.
// - Still: draws the room only when something in the picture is different from the last one
// - Pace: while things move and the machine cannot keep up, the picture is drawn a little smaller; as they come to rest
//   it is drawn once more in full
import * as THREE from 'three';

const SAME = 2e-6;
const AGAIN_MS = 1000; // a picture this old is drawn once more, whatever it is

export class Still {
  private was = new Float64Array(4096);
  private n = 0;
  private count = 0;
  private differs = true;
  private age = 0;

  private put(x: number) {
    if (this.n === this.was.length) {
      const more = new Float64Array(this.n * 2);
      more.set(this.was);
      this.was = more;
    }
    if (Math.abs(this.was[this.n]! - x) > SAME) {
      this.differs = true;
      this.was[this.n] = x;
    }
    this.n++;
  }

  private material(m: THREE.Material) {
    this.put(m.id);
    this.put(m.version);
    this.put(m.opacity);
    const s = m as THREE.MeshStandardMaterial, u = (m as THREE.ShaderMaterial).uniforms;
    if (s.color) {
      this.put(s.color.r);
      this.put(s.color.g);
      this.put(s.color.b);
    }
    if (s.map) this.put(s.map.id + s.map.version * 1e6);
    if (s.emissiveIntensity !== undefined) this.put(s.emissiveIntensity);
    for (const k in u) {
      const v = u[k]!.value as unknown;
      if (typeof v === 'number') this.put(v);
      else if (v && typeof (v as THREE.Vector4).toArray === 'function' && !(v as THREE.Texture).isTexture) for (const x of (v as THREE.Vector4).toArray()) this.put(x);
    }
  }

  private node = (o: THREE.Object3D) => {
    this.put(o.id);
    const { position: p, quaternion: q, scale: s } = o;
    this.put(p.x); this.put(p.y); this.put(p.z);
    this.put(q.x); this.put(q.y); this.put(q.z); this.put(q.w);
    this.put(s.x); this.put(s.y); this.put(s.z);
    const mesh = o as THREE.InstancedMesh;
    if (!mesh.isMesh) return;
    if (!o.matrixAutoUpdate) for (const x of o.matrixWorld.elements) this.put(x); // (placed by hand: the ring)
    this.put(mesh.geometry.id);
    const at = mesh.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (at?.version !== undefined) this.put(at.version);
    if (mesh.isInstancedMesh) this.put(mesh.instanceMatrix.version);
    if (Array.isArray(mesh.material)) for (const m of mesh.material) this.material(m);
    else this.material(mesh.material);
  };

  /** True: the picture would be the same as the last one. `also`: what it depends on besides the scene and the camera. */
  same(scene: THREE.Scene, camera: THREE.PerspectiveCamera, dt: number, also: number[]): boolean {
    this.n = 0;
    this.differs = false;
    this.age += dt;
    this.node(camera);
    this.put(camera.fov);
    this.put(camera.aspect);
    for (const x of also) this.put(x);
    scene.traverseVisible(this.node);
    if (this.n !== this.count) this.differs = true;
    this.count = this.n;
    if (!this.differs && this.age < AGAIN_MS) return true;
    this.age = 0;
    return false;
  }
}

const SIZES = [1, 0.85, 0.72, 0.6]; // of the full picture's width and height
const SLOW_MS = 1000 / 51, FRAMES = 21, LATER_MS = 20000;

export class Pace {
  private step = 0;
  private readonly last: number[] = [];
  private before = 0; // a frame's time at the size before, while the new one is on trial
  private noUp = 0; // ms until a larger size, or a smaller one, may be tried again
  private noDown = 0;

  /** The size to draw at while things move. */
  get size() {
    return SIZES[this.step]!;
  }

  /** A frame was drawn right after another one, this long after it. */
  frame(ms: number) {
    this.noUp = Math.max(0, this.noUp - ms);
    this.noDown = Math.max(0, this.noDown - ms);
    if (ms > 250) return; // (the window was away)
    if (this.last.push(ms) < FRAMES) return;
    const usual = this.last.sort((a, b) => a - b)[FRAMES >> 1]!; // (one late frame is no slow machine)
    this.last.length = 0;
    if (this.before) {
      // smaller, and no faster: it is not the picture that is slow (a browser saving power): in full again
      if (usual > this.before * 0.94) {
        this.step--;
        this.noDown = LATER_MS;
      }
      this.before = 0;
      this.noUp = LATER_MS;
      return;
    }
    if (usual > SLOW_MS && this.step < SIZES.length - 1 && !this.noDown) {
      this.before = usual;
      this.step++;
    } else if (usual <= SLOW_MS && this.step > 0 && !this.noUp) {
      this.step--; // it keeps up: once in a while a size larger is tried
      this.noUp = LATER_MS;
    }
  }
}
