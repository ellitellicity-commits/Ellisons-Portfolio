// Object 1 (Step 5, #80): the toy box and its nameplate in the 3D room. Follows the 2D house's own
// state (its lid frames, the hovered object, the toys out), so both views stay one house:
// - the lid swings open and shut with the Blender animation (toybox_open: 0 to 105 degrees with
//   its 3 degree overshoot, the brass stays folding with it), 600 ms open, 420 ms shut
// - it lifts 2 degrees and settles on hover (toybox_hover), and rattles to invite a click
// - the box jolts when the lid comes down
// - a narrow highlight crosses the brass nameplate once on hover (400 ms)
// - on the first open, the "Ellison's Toys" letters light up one by one, left to right
import * as THREE from 'three';

const OPEN_MS = 600;
const CLOSE_MS = 420;
const GLINT_MS = 400;
const LETTERS_MS = 1300;
const JOLT_MS = 220;
const HOP_MS = 300;
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** An additive overlay on a mesh: a band of light that sweeps along the mesh's local x.
 *  With `letters`, only the painted engraving lights up (its colour picked out of the sheet). */
function sweepOverlay(mesh: THREE.Mesh, letters: boolean) {
  const base = mesh.material as THREE.MeshStandardMaterial;
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox!;
  // the sweep runs along the mesh's longer horizontal side (the box front, the plate's length)
  const size = box.getSize(new THREE.Vector3());
  const alongZ = size.z > size.x;
  const uniforms = {
    uPos: { value: -1 }, // 0..1 along x; outside = off
    uWidth: { value: letters ? 0.12 : 0.1 },
    uMinX: { value: alongZ ? box.min.z : box.min.x },
    uMaxX: { value: alongZ ? box.max.z : box.max.x },
    uAxis: { value: alongZ ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0) },
    uColor: { value: letters ? new THREE.Color(1.5, 1.2, 0.9) : new THREE.Color(1.0, 0.8, 0.5).multiplyScalar(0.9) },
    uMap: { value: base.map ?? null },
    uLetters: { value: letters ? 1 : 0 },
    uTrail: { value: letters ? 1 : 0 }, // the letters stay lit behind the sweep, then fade together
    uFade: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: `uniform vec3 uAxis; varying float vX; varying vec2 vUv; varying vec3 vN;
      void main() { vX = dot(position, uAxis); vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uPos, uWidth, uMinX, uMaxX, uLetters, uTrail, uFade; uniform vec3 uColor; uniform sampler2D uMap;
      varying float vX; varying vec2 vUv; varying vec3 vN;
      void main() {
        float x = (vX - uMinX) / max(1e-5, uMaxX - uMinX);
        float d = x - uPos;
        float band = uTrail > 0.5 ? (1.0 - smoothstep(-uWidth, 0.0, d)) * uFade : exp(-d * d / (uWidth * uWidth * 0.25));
        vec3 glow = uColor;
        if (uLetters > 0.5) {
          vec3 c = texture2D(uMap, vUv).rgb;
          float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
          // the painted orange of the engraving: warm, saturated (the cream body and oak are not);
          // the glow is the paint's own colour, so the letters brighten instead of turning white
          float m = smoothstep(0.3, 0.6, (hi - lo) / max(hi, 1e-4)) * smoothstep(-0.02, 0.02, c.r - c.b);
          glow *= c * m;
        }
        gl_FragColor = vec4(glow * band, 1.0);
      }`,
  });
  const overlay = new THREE.Mesh(mesh.geometry, mat);
  overlay.userData.pfSweep = true;
  overlay.name = `${mesh.name || 'mesh'}:sweep`;
  overlay.renderOrder = 2;
  overlay.visible = false;
  mesh.add(overlay);
  return { overlay, uniforms };
}

/** The rim's glow (DESIGN.md, Toy box: "the rim glows lamplight under a dragged toy"): a soft
 *  band of warm light round the top of the box's walls, flat on the rim, brightest at its edge. */
function rimGlow() {
  const [hx, hz, out] = [0.421, 0.211, 0.07]; // the walls' middles (COL_toybox_*), and how far it spreads
  const geo = new THREE.PlaneGeometry(2 * (hx + out), 2 * (hz + out));
  geo.rotateX(-Math.PI / 2);
  const uniforms = { uOn: { value: 0 }, uHalf: { value: new THREE.Vector2(hx, hz) }, uColor: { value: new THREE.Color(1.0, 0.62, 0.26).multiplyScalar(1.6) } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uOn; uniform vec2 uHalf; uniform vec3 uColor; varying vec2 vP;
      void main() {
        vec2 d = abs(vP) - uHalf;
        float r = abs(length(max(d, 0.0)) + min(max(d.x, d.y), 0.0)); // distance to the rim line
        float glow = exp(-r * r / 0.00012) + 0.35 * exp(-r / 0.02);
        gl_FragColor = vec4(uColor * glow * uOn * (1.0 - smoothstep(0.045, 0.07, r)), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'toybox:rim';
  mesh.userData.pfSweep = true; // drawn once at load (look.ts, warmUp)
  mesh.position.y = 0.503;
  mesh.renderOrder = 3;
  mesh.visible = false;
  return { mesh, uniforms };
}

export class ToyBox {
  private readonly mixer: THREE.AnimationMixer;
  private readonly open: THREE.AnimationAction | null;
  private readonly hover: THREE.AnimationAction | null;
  private readonly group: THREE.Object3D;
  private readonly rest: THREE.Vector3;
  private readonly restRot: THREE.Euler;
  private readonly glint: ReturnType<typeof sweepOverlay> | null;
  private readonly letters: ReturnType<typeof sweepOverlay> | null;
  private readonly rim = rimGlow();
  private rimOn = false;
  private hopT = -1; // ms since a toy was dropped in, or -1
  private isOpen = false;
  private everOpened = false;
  private jolt = -1; // ms since the lid came down, or -1
  private glintT = -1;
  private lettersT = -1;
  private closeTimer = 0;
  /** true while anything here moves, so the room keeps drawing */
  busy = false;
  /** the workbench's slow motion: 1 is real time (timers here follow it too) */
  speed = 1;

  constructor(group: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.group = group;
    this.rest = group.position.clone();
    this.restRot = group.rotation.clone();
    this.mixer = new THREE.AnimationMixer(group);
    const clip = (n: string) => clips.find((c) => c.name === n) ?? null;
    const openClip = clip('toybox_open');
    const hoverClip = clip('toybox_hover');
    this.open = openClip ? this.mixer.clipAction(openClip) : null;
    this.hover = hoverClip ? this.mixer.clipAction(hoverClip) : null;
    for (const a of [this.open, this.hover]) {
      if (!a) continue;
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
    }
    const plate = group.getObjectByName('toybox__nameplate') as THREE.Mesh | undefined;
    this.glint = plate?.isMesh ? sweepOverlay(plate, false) : null;
    // the body: the toy box node's own mesh (the front carries the engraving)
    const node = group.getObjectByName('toybox') ?? group;
    const body = (node.children.find((o) => (o as THREE.Mesh).isMesh && !o.name.startsWith('COL_')) as THREE.Mesh | undefined) ?? null;
    this.letters = body ? sweepOverlay(body, true) : null;
    node.add(this.rim.mesh);
  }

  /** A toy is held over the open box: its rim glows. */
  glow(on: boolean) {
    this.rimOn = on;
  }

  /** A toy was dropped in: the box gives a small hop. */
  hop() {
    if (!reduce()) this.hopT = 0;
  }

  /** The 2D house's lid frame: 'closed', 'open_f04' ... 'open'. Opening starts on the first step
   *  away from 'closed', shutting on the first step away from 'open'. */
  setLid(prev: string, next: string) {
    if (!this.open) return;
    if (prev === 'closed' && next !== 'closed' && !this.isOpen) this.swing(true);
    else if (prev === 'open' && next !== 'open' && this.isOpen) this.swing(false);
  }

  private swing(open: boolean) {
    const a = this.open!;
    this.isOpen = open;
    this.hover?.stop();
    const d = a.getClip().duration;
    a.enabled = true;
    a.paused = false;
    if (reduce()) {
      a.play();
      a.time = open ? d : 0;
      a.timeScale = 0;
      this.mixer.update(0);
      return;
    }
    if (open) {
      if (a.time >= d || !a.isRunning()) a.reset();
      a.timeScale = (d * 1000) / OPEN_MS;
      a.play();
      if (!this.everOpened) {
        this.everOpened = true;
        this.lettersT = 0;
      }
    } else {
      if (!a.isRunning()) a.time = d;
      a.timeScale = -(d * 1000) / CLOSE_MS;
      a.play();
      clearTimeout(this.closeTimer);
      this.closeTimer = window.setTimeout(() => (this.jolt = 0), (CLOSE_MS * 0.95) / this.speed);
    }
  }

  /** The workbench: the next open plays the letters again, as on a first visit. */
  firstOpenAgain() {
    this.everOpened = false;
  }

  /** The 2D house's hovered object. */
  setHot(id: string | null) {
    if (id === 'toybox' && !this.isOpen) this.lift();
    if (id === 'nameplate' && !reduce()) this.glintT = 0;
  }

  /** The lid lifts 2 degrees and settles (hover), or twice in a row (the inviting rattle). */
  lift(times = 1) {
    if (!this.hover || this.isOpen || reduce()) return;
    this.hover.reset();
    this.hover.timeScale = times > 1 ? 2 : 1;
    this.hover.play();
    if (times > 1) {
      const again = () => {
        if (this.isOpen || !this.hover) return;
        this.hover.reset();
        this.hover.play();
      };
      window.setTimeout(again, ((this.hover.getClip().duration * 1000) / 2 + 40) / this.speed);
    }
  }

  update(realMs: number) {
    const dtMs = realMs * this.speed;
    this.mixer.update(dtMs / 1000);
    let busy = Boolean(this.open?.isRunning() || this.hover?.isRunning());
    const glow = this.rim.uniforms.uOn;
    const to = this.rimOn ? 1 : 0;
    if (glow.value !== to) {
      const step = dtMs / (this.rimOn ? 120 : 220);
      glow.value = reduce() ? to : THREE.MathUtils.clamp(glow.value + (this.rimOn ? step : -step), 0, 1);
      this.rim.mesh.visible = glow.value > 0;
      busy = true;
    }
    // the hop: it squats a hair under the toy, jumps 9 mm and lands
    if (this.hopT >= 0) {
      this.hopT += dtMs;
      const t = Math.min(1, this.hopT / HOP_MS);
      const y = t < 0.18 ? -0.0015 * Math.sin((t / 0.18) * Math.PI) : 0.009 * Math.sin(((t - 0.18) / 0.82) * Math.PI);
      this.group.position.set(this.rest.x, this.rest.y + y, this.rest.z);
      if (t >= 1) {
        this.hopT = -1;
        this.group.position.copy(this.rest);
      }
      busy = true;
    }
    // the jolt: the box dips 2.5 mm and rocks back a hair as the lid lands, then settles
    if (this.jolt >= 0) {
      this.jolt += dtMs;
      const t = Math.min(1, this.jolt / JOLT_MS);
      const k = Math.sin(t * Math.PI) * (1 - t * 0.5);
      this.group.position.set(this.rest.x, this.rest.y - 0.0025 * k, this.rest.z);
      this.group.rotation.set(this.restRot.x + 0.006 * k, this.restRot.y, this.restRot.z);
      if (t >= 1) {
        this.jolt = -1;
        this.group.position.copy(this.rest);
        this.group.rotation.copy(this.restRot);
      }
      busy = true;
    }
    if (this.glint && this.glintT >= 0) {
      this.glintT += dtMs;
      const t = this.glintT / GLINT_MS;
      this.glint.overlay.visible = t < 1;
      this.glint.uniforms.uPos.value = -0.2 + 1.4 * t;
      if (t >= 1) this.glintT = -1;
      busy = true;
    }
    if (this.letters && this.lettersT >= 0) {
      this.lettersT += dtMs;
      const t = this.lettersT / LETTERS_MS;
      // the sweep crosses the engraving in the first 60%, then the lit letters fade together
      this.letters.overlay.visible = t < 1;
      this.letters.uniforms.uPos.value = 0.12 + Math.min(1, t / 0.6) * 0.8;
      this.letters.uniforms.uFade.value = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
      if (t >= 1) this.lettersT = -1;
      busy = true;
    }
    this.busy = busy;
  }

  dispose() {
    clearTimeout(this.closeTimer);
    this.mixer.stopAllAction();
    this.rim.mesh.removeFromParent();
    this.rim.mesh.geometry.dispose();
    this.rim.mesh.material.dispose();
    for (const s of [this.glint, this.letters]) {
      s?.overlay.removeFromParent();
      (s?.overlay.material as THREE.Material | undefined)?.dispose();
    }
    this.group.position.copy(this.rest);
    this.group.rotation.copy(this.restRot);
  }
}
