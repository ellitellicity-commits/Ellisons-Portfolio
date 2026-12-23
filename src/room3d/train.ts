// Step 5 (#80), object 17: the toy engine and the flag (DESIGN.md, "Toy bridge and engine"; #76).
// - Hover or focus: it rocks on its springs
// - A click asks about LinkedIn, and meanwhile it runs one lap: round the front, up over the bridge, through the tunnel.
//   Its wheels turn exactly as far as it goes, the brass side rods with them, and cotton wool comes out of its chimney
// - The flag swings once as it goes by, stiff as the board it is
// - Off to LinkedIn: a toot, and one big puff, as it pulls in
import * as THREE from 'three';

const AXLES = [0.036, 0.008, -0.03] as const, AXLE_Y = 0.0068, WHEEL_R = 0.0103, CRANK = 0.0046, ROD_X = 0.0172;
const CHIMNEY = new THREE.Vector3(0, 0.073, 0.048);
const PUFFS = 14, PUFF_MS = 1500, EVERY_M = 0.115;
const POLE = { x: 0.6925, z: -0.95 }, SWING = THREE.MathUtils.degToRad(8), SWING_MS = 1900;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const Y = new THREE.Vector3(0, 1, 0);
/** How far round the lap it is (0..1): it pulls away, runs, and draws in. */
export const along = (t: number) => {
  const a = 0.14, v = 1 / (1 - a); // a: the share of the time it gains speed, and loses it again
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < a) return (v * t * t) / (2 * a);
  if (t > 1 - a) return 1 - (v * (1 - t) ** 2) / (2 * a);
  return v * (t - a / 2);
};

/** Its shadow on the track goes where it goes (the track's own light is baked without it: bake_lightmaps.py, --hide). */
function shadow() {
  const [a, b, soft] = [0.0175, 0.057, 0.012];
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec2 vP;
      void main() {
        vec2 e = abs( vP ) - vec2( ${a}, ${b} ) + 0.008;
        float d = length( max( e, 0.0 ) ) + min( max( e.x, e.y ), 0.0 ) - 0.008;
        gl_FragColor = vec4( 0.0, 0.0, 0.0, 0.72 * ( 1.0 - smoothstep( -0.006, ${soft}, d ) ) );
      }`,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  // (as wide as the track's deck: past it there is only the floor, further down)
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.049, 2 * (b + soft)).rotateX(-Math.PI / 2).translate(0, 0.0008, 0), mat);
  mesh.renderOrder = -1;
  mesh.name = 'engine-shadow';
  return mesh;
}

type Puff = { mesh: THREE.Mesh; age: number; big: number; at: THREE.Vector3; drift: number };

export class TrainMotion {
  private readonly parked: THREE.Object3D | undefined;
  private readonly engine = new THREE.Group();
  private readonly shadow = shadow();
  private readonly axles: THREE.Object3D[] = [];
  private readonly rods: THREE.Object3D[] = [];
  private readonly puffs: Puff[] = [];
  private readonly flag: THREE.Object3D | undefined;
  private readonly flagP = new THREE.Vector3();
  private readonly flagQ = new THREE.Quaternion();
  private readonly home = new THREE.Vector3();
  private path: THREE.CatmullRomCurve3 | null = null;
  private length = 1;
  private t = -1; // ms into the lap; -1: parked
  private lapMs = 4000;
  private lastPuff = 0;
  private swing = -1;
  private wasZ = 0;
  private on = false;
  private rock = 0;
  private toots = 0;

  constructor(bridge: THREE.Object3D | undefined, fine: THREE.Object3D | undefined, path: { p: number[] }[] | undefined) {
    this.parked = bridge?.getObjectByName('bridge__engine');
    this.flag = bridge?.getObjectByName('bridge__flag');
    if (!this.parked || !fine || !path?.length) return;
    if (this.flag) {
      this.flagP.copy(this.flag.position);
      this.flagQ.copy(this.flag.quaternion);
    }
    const part = (n: string) => fine.getObjectByName(n)!;
    const pivot = (o: THREE.Object3D) => {
      const g = new THREE.Group();
      g.add(o);
      this.engine.add(g);
      return g;
    };
    const [rod, puff] = [part('engine__rod'), part('engine__puff')];
    this.engine.add(part('engine__body'));
    AXLES.forEach((z, i) => {
      const g = pivot(part(`engine__axle_${i + 1}`));
      g.position.set(0, AXLE_Y, z);
      this.axles.push(g);
    });
    for (const side of [1, -1]) {
      const g = pivot(side > 0 ? rod : rod.clone());
      g.rotation.y = Math.PI; // (made facing the other way)
      g.position.x = side * ROD_X;
      this.rods.push(g);
    }
    const wool = ((puff as THREE.Mesh).isMesh ? puff : puff.getObjectByProperty('isMesh', true)) as THREE.Mesh;
    for (let i = 0; i < PUFFS; i++) {
      const from = wool.material as THREE.MeshStandardMaterial, own = from.clone();
      own.onBeforeCompile = from.onBeforeCompile; // (a clone forgets how the room lights it: look.ts)
      own.customProgramCacheKey = from.customProgramCacheKey;
      own.transparent = true;
      own.emissive.set('#fff6e8'); // (thin wool lets the light through)
      own.emissiveIntensity = 0.32;
      const mesh = new THREE.Mesh(wool.geometry, own);
      mesh.visible = false;
      mesh.userData.unit = wool.scale.x; // (quantised: its own size is in its scale)
      this.puffs.push({ mesh, age: Infinity, big: 1, at: new THREE.Vector3(), drift: 0 });
      bridge!.add(mesh);
    }
    puff.removeFromParent(); // (the one they are all made from)
    this.engine.visible = false;
    bridge!.add(this.engine, this.shadow);
    this.home.fromArray(path[0]!.p);
    this.path = new THREE.CatmullRomCurve3(path.slice(0, -1).map((q) => new THREE.Vector3().fromArray(q.p)), true, 'centripetal');
    this.path.arcLengthDivisions = 600;
    this.length = this.path.getLength();
  }

  hot(id: string | null) {
    const on = id === 'bridge';
    if (on && !this.on && this.t < 0 && !reduced()) this.rock = 1;
    this.on = on;
  }

  /** One lap, `ms` long. */
  lap(ms: number) {
    if (!this.path || this.t >= 0 || reduced()) return;
    this.lapMs = ms;
    this.t = 0;
    this.lastPuff = 0;
  }

  /** It toots: a big puff. */
  toot(n: number) {
    if (n > this.toots && !reduced()) for (const big of [1.5, 2]) this.puff(big);
    this.toots = n;
  }

  private puff(big = 1) {
    const p = this.puffs.reduce((a, b) => (b.age > a.age ? b : a), this.puffs[0]!);
    if (!p) return;
    p.age = 0;
    p.big = big;
    p.at.copy(CHIMNEY).applyMatrix4(this.engine.matrix);
    p.drift = (Math.random() - 0.5) * 0.03;
    p.mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
  }

  update(dt: number) {
    if (!this.path || !this.parked) return;
    // ---- the lap
    if (this.t >= 0) this.t += dt;
    const running = this.t >= 0 && this.t < this.lapMs, u = running ? along(this.t / this.lapMs) : 0;
    if (this.t >= this.lapMs) this.t = -1;
    this.rock = Math.max(0, this.rock - dt / 700);
    // (standing still it is the baked one, with its own shadow)
    this.engine.visible = running || this.rock > 0;
    this.parked.visible = !this.engine.visible;
    const gone = u * this.length;
    if (running) {
      this.path.getPointAt(u, this.engine.position);
      const t = this.path.getTangentAt(u);
      this.engine.rotation.set(-Math.asin(t.y), Math.atan2(t.x, t.z), 0, 'YXZ');
      if (gone - this.lastPuff > EVERY_M) {
        this.lastPuff = gone;
        this.engine.updateMatrix();
        this.puff(0.75 + 0.35 * Math.random());
      }
    } else {
      this.engine.position.copy(this.home);
      this.engine.rotation.set(0, 0, 0);
    }
    this.shadow.position.copy(this.engine.position);
    this.shadow.rotation.copy(this.engine.rotation);
    if (this.rock > 0 && !running) {
      const a = Math.sin((1 - this.rock) * Math.PI * 5) * this.rock;
      this.engine.rotation.x = a * 0.035;
      this.engine.rotation.z = a * 0.045;
      this.engine.position.y += Math.abs(a) * 0.001;
    }
    this.engine.updateMatrix();
    const turn = gone / WHEEL_R;
    for (const a of this.axles) a.rotation.x = turn;
    this.rods.forEach((r, i) => {
      const a = turn + (i * Math.PI) / 2;
      r.position.y = AXLE_Y + Math.cos(a) * CRANK;
      r.position.z = 0.003 + Math.sin(a) * CRANK;
    });
    // ---- the steam: up, wider, gone
    for (const p of this.puffs) {
      if (p.age === Infinity) continue;
      p.age += dt;
      const k = p.age / PUFF_MS;
      p.mesh.visible = k < 1;
      if (k >= 1) {
        p.age = Infinity;
        continue;
      }
      const rise = 1 - (1 - k) ** 2;
      p.mesh.position.set(p.at.x + p.drift * rise, p.at.y + 0.085 * rise * p.big ** 0.5, p.at.z + p.drift * 0.5 * rise);
      p.mesh.scale.setScalar((p.mesh.userData.unit as number) * p.big * (0.011 + 0.03 * rise));
      (p.mesh.material as THREE.Material).opacity = Math.min(1, k * 10) * (1 - k) ** 0.8 * 0.95;
    }
    // ---- the flag, as it goes by
    if (!this.flag) return;
    const { x, z } = this.engine.position; // (between two pictures it may go right past: what counts is that it did)
    if (running && x < POLE.x && (this.wasZ - POLE.z) * (z - POLE.z) <= 0 && this.swing < 0) this.swing = 0;
    this.wasZ = z;
    if (this.swing >= 0) this.swing += dt;
    if (this.swing > SWING_MS) this.swing = -1;
    const s = this.swing < 0 ? 0 : this.swing / SWING_MS, angle = this.swing < 0 ? 0 : SWING * Math.sin(s * Math.PI * 5) * (1 - s) ** 1.4 * 1.25;
    const q = new THREE.Quaternion().setFromAxisAngle(Y, THREE.MathUtils.clamp(angle, -SWING, SWING)), pole = new THREE.Vector3(POLE.x, 0, POLE.z);
    this.flag.position.copy(this.flagP).sub(pole).applyQuaternion(q).add(pole);
    this.flag.quaternion.copy(q).multiply(this.flagQ);
  }
}
