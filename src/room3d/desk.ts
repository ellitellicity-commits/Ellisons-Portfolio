// Step 5 (#80), object 12: the paper stacks on the desk, Education and Interests (DESIGN.md, Paper stacks).
// - Hover, focus or tap: the near corner of the top sheet lifts once and settles, as if a draft had caught it
//   (owner, 2026-12-23: three quick flips over a black shadow looked like a glitch)
// - Click: the top sheet slides 3 cm toward the visitor from under the clip; the Interests sheets under it
//   also fan out, turning about the clip. Closed: everything slides back
// The sheets are their own Blender objects (art/scripts/export_desk.py). The flat house does the same with
// rendered frames (src/house/desk-motion.ts).
import * as THREE from 'three';
import { Curl } from './prints';

export const PAPERS = ['papers_education', 'papers_interests'];
const SLIDE_M = 0.03;
const SLIDE_MS = 250;
const FAN_MS = 380; // the sheets under it follow, one after another
const FAN_STAGGER = 45;
/** How far each Interests sheet turns about the clip, the bottom one first (degrees; the top one only slides). */
export const FAN = [-2.6, -1.2, 4.2, 2];
const LIFT_M = 0.0005; // fanned, they lie a little looser, still under the clip
const FLUTTER_MS = 1100, UP_BY = 0.34; // (up by a third of the way, then slowly down)
const CURL_M = 0.075, CURL_TURN = 1.0;
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const UP = new THREE.Vector3(0, 1, 0);

/** How far the corner is up, `t` ms into its flutter: one soft lift, then flat again. */
export const flutter = (t: number) => (t <= 0 || t >= FLUTTER_MS ? 0 : t < FLUTTER_MS * UP_BY ? smooth(t / (FLUTTER_MS * UP_BY)) : 1 - smooth((t / FLUTTER_MS - UP_BY) / (1 - UP_BY)));

const SHADE_M = 0.007; // the soft shadow each sheet throws on what it lies on: how far it reaches past the edge
const SHADE = 0.93, SHADE_UP = 0.3; // SHADE_UP: under the corner's tip, lifted (black over linear light above 1: less than this hardly shows)

// It lies 0.2 mm under its sheet: from across the room that is too little for the depth buffer to tell the two apart, and it
// came through the paper in flickering stripes (owner, 2026-12-23). Too fine to be seen from there, it is only drawn close by (metres)
const SHADE_NEAR = 1.5, SHADE_FAR = 2.2;

/** A sheet's own soft shadow, just under it: without one, white paper on white paper has no edge. */
function shadeUnder(sheet: THREE.Mesh) {
  sheet.geometry.computeBoundingBox();
  const size = sheet.geometry.boundingBox!.getSize(new THREE.Vector3());
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(size.x + 2 * SHADE_M, size.z + 2 * SHADE_M).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      // uCorner: the way to the corner that lifts (x, z), where its fold is, and how far past it the tip is; uUp: how far up
      uniforms: { uHalf: { value: new THREE.Vector2(size.x / 2, size.z / 2) }, uCorner: { value: new THREE.Vector4(0, 0, 0, 1) }, uUp: { value: 0 } },
      vertexShader: 'varying vec2 vP; varying float vAway; void main() { vP = position.xz; vec4 v = modelViewMatrix * vec4( position, 1.0 ); vAway = length( v.xyz ); gl_Position = projectionMatrix * v; }',
      fragmentShader: `uniform vec2 uHalf; uniform vec4 uCorner; uniform float uUp; varying vec2 vP; varying float vAway; void main() { float by = 1.0 - smoothstep( ${SHADE_NEAR.toFixed(1)}, ${SHADE_FAR.toFixed(1)}, vAway ); if ( by <= 0.0 ) discard; float d = length( max( abs( vP ) - uHalf + ${SHADE_M.toFixed(4)} * 0.3, 0.0 ) ) / ${(SHADE_M * 1.3).toFixed(4)}; float k = 1.0 - smoothstep( 0.0, 1.0, d ); float open = uUp * smoothstep( 0.0, 0.75, ( dot( vP, uCorner.xy ) - uCorner.z ) / uCorner.w ); gl_FragColor = vec4( 0.0, 0.0, 0.0, mix( ${SHADE.toFixed(2)}, ${SHADE_UP.toFixed(2)}, open ) * k * k * by ); }`,
      transparent: true,
      depthWrite: false,
    }),
  );
  m.position.y = -0.0002;
  m.name = 'sheet_shade';
  sheet.add(m);
  return m.material;
}

type Sheet = { node: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; /** its turn about the clip, fanned */ fan: number; rank: number };
type Stack = { id: string; top: Sheet; under: Sheet[]; /** where the clip holds them, in the stack's own frame */ clip: THREE.Vector3; curl: Curl | null; /** the top sheet's shadow */ shade: THREE.ShaderMaterial | null; flutter: number | null; t: number };

export class PaperMotions {
  private readonly stacks: Stack[] = [];
  private on: string | null = null;
  private open: string | null = null;
  private readonly r = new THREE.Quaternion();

  constructor(root: THREE.Object3D | undefined) {
    for (const id of PAPERS) {
      const body = root?.getObjectByName(id);
      const nodes = (body?.children ?? []).filter((c) => c.name.startsWith(`${id}__sheet`)).sort((a, b) => a.position.y - b.position.y);
      const top = nodes.pop();
      if (!body || !top) continue;
      const as = (node: THREE.Object3D, rank: number): Sheet => ({ node, p: node.position.clone(), q: node.quaternion.clone(), fan: THREE.MathUtils.degToRad(FAN[rank] ?? 0), rank });
      let shade: THREE.ShaderMaterial | null = null;
      for (const n of [...nodes, top]) if ((n as THREE.Mesh).isMesh) shade = shadeUnder(n as THREE.Mesh);
      const mesh = top as THREE.Mesh;
      if (mesh.isMesh) mesh.geometry.computeBoundingBox();
      const far = mesh.isMesh ? mesh.geometry.boundingBox!.min.z : 0; // (the sheet's far edge: z runs toward the room)
      this.stacks.push({ id, top: as(top, 4), under: nodes.map(as), clip: new THREE.Vector3(0, 0, far).applyQuaternion(top.quaternion).add(top.position), curl: null, shade, flutter: null, t: 0 });
    }
  }

  /** The pointer or the focus is on this object now (null: on none of them). */
  hot(id: string | null) {
    if (id === this.on) return;
    this.on = id;
    const s = this.stacks.find((k) => k.id === id);
    if (!s || reduced() || this.open === id) return;
    const mesh = s.top.node as THREE.Mesh;
    if (!s.curl && mesh.isMesh) {
      s.curl = new Curl(mesh, CURL_M, CURL_TURN);
      (s.shade?.uniforms.uCorner!.value as THREE.Vector4 | undefined)?.set(s.curl.out.x, s.curl.out.z, s.curl.fold, s.curl.len);
    }
    s.flutter ??= 0; // (one that is still moving goes on: starting over would drop it flat in one frame)
  }

  /** The stack whose panel is open (null: none). */
  present(id: string | null) {
    this.open = PAPERS.includes(id ?? '') ? id : null;
    if (reduced()) for (const s of this.stacks) s.t = s.id === this.open ? this.length(s) : 0;
  }

  private length(s: Stack) {
    return s.under.length ? FAN_MS + FAN_STAGGER * s.under.length : SLIDE_MS;
  }

  get busy() {
    return this.stacks.some((s) => s.flutter !== null || s.t !== (s.id === this.open ? this.length(s) : 0));
  }

  update(dt: number) {
    for (const s of this.stacks) {
      const all = this.length(s);
      s.t = s.id === this.open ? Math.min(all, s.t + dt) : Math.max(0, s.t - dt);
      if (s.flutter !== null) {
        s.flutter += dt;
        const up = flutter(s.flutter);
        s.curl?.bend(up);
        if (s.shade) s.shade.uniforms.uUp!.value = up;
        if (s.flutter >= FLUTTER_MS) s.flutter = null;
      }
      const k = smooth(s.t / SLIDE_MS);
      // along the sheet itself, straight out from under the clip
      s.top.node.position.set(0, 0, SLIDE_M * k).applyQuaternion(s.top.q).add(s.top.p);
      s.top.node.position.y += LIFT_M * k * (s.under.length ? s.under.length + 1 : 0.4);
      for (const u of s.under) {
        const f = smooth((s.t - (s.under.length - u.rank) * FAN_STAGGER) / FAN_MS);
        this.r.setFromAxisAngle(UP, -u.fan * f); // (positive: its near end toward the left)
        u.node.position.copy(u.p).sub(s.clip).applyQuaternion(this.r).add(s.clip);
        u.node.position.y += LIFT_M * f * (u.rank + 1);
        u.node.quaternion.copy(this.r).multiply(u.q);
      }
    }
  }
}
