// The Runonrise folder shines (#122; owner, 2026-12-23: "maybe like a glow or shiny folder should do the trick"): a soft light
// of its own behind it, gold over pink over indigo as in its opening, and a gleam that goes over its glossy cover every few
// seconds. No other folder has either. The mark itself is never touched: the gleam is light on the cover, as on any gloss.
// Under reduced motion the light is there and still, and nothing goes over it.
import * as THREE from 'three';

const vertex = 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
/** How much larger than the folder the light behind it is; how long from one gleam to the next, and how long one takes, ms. */
const HALO = 1.7, EVERY = 5200, SWEEP = 1100;

const light = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

export class HeroShine {
  readonly all = new THREE.Group();
  private readonly halo: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly gleam: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  /** `w`, `h`: the cover, m; `front`: how far its face is in front of the folder's middle. */
  constructor(w: number, h: number, front: number) {
    const on = () => ({ value: 0 });
    // the distance to the cover's edge, in covers: brightest there, gone before the plane ends
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(w * HALO, h * HALO), light(`
      varying vec2 at; uniform float on;
      void main() {
        vec2 p = abs(at - 0.5) * ${HALO.toFixed(2)} - 0.47;
        float d = length(max(p, 0.0)) / ${((HALO - 1) / 2).toFixed(3)};
        float k = pow(max(0.0, 1.0 - d), 2.2);
        vec3 c = mix(vec3(0.16, 0.10, 0.95), mix(vec3(1.0, 0.16, 0.34), vec3(1.0, 0.60, 0.12), smoothstep(0.35, 0.9, k)), smoothstep(0.05, 0.5, k));
        gl_FragColor = vec4(c * k * on, 1.0);
      }`, { on: on() }));
    this.halo.position.z = -0.012;
    this.gleam = new THREE.Mesh(new THREE.PlaneGeometry(w, h), light(`
      varying vec2 at; uniform float on, k;
      void main() {
        float x = at.x + at.y * 0.45 - (k * 2.0 - 0.3);
        float band = exp(-x * x * 130.0) + 0.45 * exp(-(x + 0.16) * (x + 0.16) * 900.0);
        gl_FragColor = vec4(vec3(0.80, 0.86, 1.0) * band * on, 1.0);
      }`, { on: on(), k: on() }));
    this.gleam.position.z = front + 0.0012;
    this.halo.renderOrder = -1;
    this.gleam.renderOrder = 2;
    this.all.add(this.halo, this.gleam);
    this.all.visible = false;
  }

  /** `up`: how far out of the box, 0 .. 1; `hot`: pointed at, 0 .. 1; `clock`: ms. */
  show(up: number, hot: number, clock: number, still: boolean) {
    this.all.visible = up > 0.01;
    this.halo.material.uniforms.on!.value = up * up * (0.85 + 0.5 * hot + (still ? 0 : 0.16 * Math.sin(clock / 700)));
    const k = (clock % EVERY) / SWEEP;
    this.gleam.visible = !still && k < 1;
    this.gleam.material.uniforms.k!.value = k;
    this.gleam.material.uniforms.on!.value = up * 0.5 * Math.sin(Math.min(1, k) * Math.PI);
  }
}
