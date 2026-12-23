// Step 5 (#80): the soft contact shadows of everything loose on the rug (DESIGN.md, Baking: "a single
// blob/contact shadow per dynamic toy"). The toy pile's shadows used to be baked into the rug's
// lightmap, so a piece pushed aside left a dark smudge where it had been. Now each piece and each toy
// has its own, which goes where it goes, and widens and fades as it leaves the rug.
// One instanced quad for all of them: one draw call, uploaded only when something moved.
import * as THREE from 'three';

/** A box round the thing: its centre and half sizes in its own frame, or in one turned by `frame`. */
export type Bounds = { centre: THREE.Vector3; half: THREE.Vector3; frame?: THREE.Quaternion };
/** The shadow on the floor: centre, half sizes along its own two axes, the turn, the soft edge, how dark. */
export type Footprint = { x: number; z: number; a: number; b: number; turn: number; soft: number; dark: number };

const DARK = 0.74; // at the contact; the AgX pass softens it on the bright rug
const v = new THREE.Vector3();
const c = new THREE.Vector3();
const turned = new THREE.Quaternion();

/** What a box at `p`, turned by `q`, covers of the floor at `floorY`, seen from above. */
export function footprint(box: Bounds, p: THREE.Vector3, rot: THREE.Quaternion, floorY: number): Footprint {
  const q = turned.copy(rot);
  if (box.frame) q.multiply(box.frame);
  c.copy(box.centre).applyQuaternion(q).add(p);
  // the spread of its three half axes over the floor: the two main directions of that are the shadow's
  let xx = 0, xz = 0, zz = 0, tall = 0;
  for (const [i, h] of [box.half.x, box.half.y, box.half.z].entries()) {
    v.set(i === 0 ? h : 0, i === 1 ? h : 0, i === 2 ? h : 0).applyQuaternion(q);
    xx += v.x * v.x;
    xz += v.x * v.z;
    zz += v.z * v.z;
    tall += Math.abs(v.y);
  }
  const mid = (xx + zz) / 2, d = Math.hypot((xx - zz) / 2, xz);
  const a = Math.sqrt(mid + d), b = Math.sqrt(Math.max(0, mid - d));
  const low = Math.max(0, c.y - tall - floorY); // how far it is off the rug
  const fade = Math.max(0, 1 - low / (0.05 + a * 2.5));
  return { x: c.x, z: c.z, a, b, turn: 0.5 * Math.atan2(2 * xz, xx - zz), soft: 0.005 + Math.min(0.02, 0.35 * b) + low * 0.5, dark: DARK * fade * fade };
}

/** The closest box round a toy's points as it stands at `rest`: turned about the upright until it
 *  covers the least floor (a block made at an angle would otherwise get a shadow far too wide). */
export function boundsOf(pts: THREE.Vector3[], rest: THREE.Quaternion): Bounds {
  let best: { area: number; box: Bounds } | null = null;
  for (let deg = 0; deg < 90; deg += 3) {
    const frame = rest.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, THREE.MathUtils.degToRad(deg)));
    const back = frame.clone().invert();
    const b = new THREE.Box3().setFromPoints(pts.map((p) => p.clone().applyQuaternion(back)));
    const size = b.getSize(new THREE.Vector3());
    const area = size.x * size.z;
    if (!best || area < best.area - 1e-9) best = { area, box: { centre: b.getCenter(new THREE.Vector3()), half: size.multiplyScalar(0.5), frame } };
  }
  return best!.box;
}

export class ContactShadows {
  readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly shape: THREE.InstancedBufferAttribute; // half sizes, soft edge, darkness
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private changed = false;
  private readonly was: Float32Array; // where each was when its shadow was last worked out

  constructor(
    count: number,
    private readonly floorY: (x: number, z: number) => number,
  ) {
    this.was = new Float32Array(count * 8).fill(-1);
    const geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.shape = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('shape', this.shape);
    this.mesh = new THREE.InstancedMesh(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: `attribute vec4 shape; varying vec2 vP; varying vec4 vShape;
          void main() {
            vShape = shape;
            vP = position.xz * ( shape.xy + shape.z );
            gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 );
          }`,
        // a rounded box, dark under the thing and soft past its edge; black over the linear picture
        fragmentShader: `varying vec2 vP; varying vec4 vShape;
          void main() {
            float r = 0.6 * vShape.y;
            vec2 e = abs( vP ) - vShape.xy + r;
            float d = length( max( e, 0.0 ) ) + min( max( e.x, e.y ), 0.0 ) - r;
            float k = 1.0 - smoothstep( -0.1 * vShape.y, vShape.z, d );
            gl_FragColor = vec4( 0.0, 0.0, 0.0, vShape.w * k );
          }`,
        transparent: true,
        depthWrite: false,
      }),
      count,
    );
    this.mesh.name = 'contact-shadows';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1; // before the glass and the overlays
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }

  /** Thing number `i` is here now; no box: it is not seen, so it has no shadow. */
  set(i: number, box: Bounds | null, p?: THREE.Vector3, q?: THREE.Quaternion) {
    // (nothing moved: nothing is worked out or sent to the graphics card again)
    const k = i * 8, was = this.was;
    const now = box && p && q ? [1, p.x, p.y, p.z, q.x, q.y, q.z, q.w] : [0, 0, 0, 0, 0, 0, 0, 0];
    if (now.every((x, j) => was[k + j] === Math.fround(x))) return;
    was.set(now, k);
    this.changed = true;
    if (!box || !p || !q) return void this.shape.setW(i, 0);
    // (its own place is near enough its middle to tell the rug from the boards)
    const y = this.floorY(p.x, p.z);
    const f = footprint(box, p, q, y);
    this.shape.setXYZW(i, f.a, f.b, f.soft, f.dark);
    this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -f.turn);
    this.mesh.setMatrixAt(i, this.m.compose(this.at.set(f.x, y + 0.0008, f.z), this.q, this.s.set(f.a + f.soft, 1, f.b + f.soft)));
  }

  /** Once a frame, after the moves. */
  flush() {
    if (!this.changed) return;
    this.changed = false;
    this.shape.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
