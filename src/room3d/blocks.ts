// Step 5 (#80), object 2: what the building blocks do when they land (DESIGN.md, Building blocks):
// - V.A.U.L.T.: the vault dial spins on landing (one whole turn, easing out, as if knocked)
// - FloodNet Jamaica: once it is down, the wave blocks rise and fall like a tide, dying away
// The moving parts are their own Blender objects with their origin on the turning axis.
import * as THREE from 'three';

type Spin = { node: THREE.Object3D; base: THREE.Quaternion; axis: THREE.Vector3; t: number; turns: number; ms: number };
type Tide = { parts: { node: THREE.Object3D; y: number; phase: number }[]; t: number; ms: number };

const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

/** The node's own axis it turns about: the thinnest side of its mesh (a dial is a flat disc). */
function discAxis(node: THREE.Object3D) {
  const mesh = (node as THREE.Mesh).isMesh ? (node as THREE.Mesh) : (node.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined);
  if (!mesh) return new THREE.Vector3(0, 0, 1);
  mesh.geometry.computeBoundingBox();
  const s = mesh.geometry.boundingBox!.getSize(new THREE.Vector3()).multiply(mesh.scale);
  const axis = s.x <= s.y && s.x <= s.z ? new THREE.Vector3(1, 0, 0) : s.y <= s.z ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
  // a child mesh's own turn carried into the node's frame
  return mesh === node ? axis : axis.applyQuaternion(mesh.quaternion);
}

export class BlockMotions {
  private spins = new Map<string, Spin>();
  private tides = new Map<string, Tide>();
  private readonly q = new THREE.Quaternion();

  constructor(private readonly group: THREE.Object3D | undefined) {}

  private part(name: string) {
    return this.group?.getObjectByName(name) ?? null;
  }

  /** A block touched down for the first time. */
  landed(id: string) {
    if (id === 'block_vault') this.spin('block_vault__dial', 1, 1100);
  }

  /** A block is set down on its pad. */
  rested(id: string) {
    if (id === 'block_floodnet-jamaica') this.tide(id);
  }

  /** Back to how they were made (the toys put away). */
  reset() {
    for (const s of this.spins.values()) s.node.quaternion.copy(s.base);
    for (const t of this.tides.values()) for (const p of t.parts) p.node.position.y = p.y;
    this.spins.clear();
    this.tides.clear();
  }

  get busy() {
    return this.spins.size > 0 || this.tides.size > 0;
  }

  update(dt: number) {
    for (const [k, s] of this.spins) {
      s.t += dt;
      const a = easeOut(s.t / s.ms) * s.turns * Math.PI * 2;
      s.node.quaternion.copy(s.base).multiply(this.q.setFromAxisAngle(s.axis, a));
      if (s.t >= s.ms) {
        s.node.quaternion.copy(s.base); // a whole turn: back on its mark
        this.spins.delete(k);
      }
    }
    for (const [k, t] of this.tides) {
      t.t += dt;
      const fade = Math.max(0, 1 - t.t / t.ms);
      for (const p of t.parts) {
        // two slow swells, each wave a little behind the one before, the last fading out
        const w = Math.sin(((t.t / 1000) * Math.PI * 2) / 1.1 - p.phase);
        p.node.position.y = p.y + Math.max(0, w) * 0.013 * fade;
      }
      if (t.t >= t.ms) {
        for (const p of t.parts) p.node.position.y = p.y;
        this.tides.delete(k);
      }
    }
  }

  private spin(name: string, turns: number, ms: number) {
    const node = this.part(name);
    if (!node) return;
    const was = this.spins.get(name);
    const base = was ? was.base : node.quaternion.clone();
    this.spins.set(name, { node, base, axis: discAxis(node), t: 0, turns, ms });
  }

  private tide(id: string) {
    const block = this.part(id);
    if (!block) return;
    const was = this.tides.get(id);
    if (was) for (const p of was.parts) p.node.position.y = p.y;
    const order = ['__wave_front_low', '__wave_front', '__wave_end_a', '__wave_back', '__wave_end_b'];
    const parts = block.children
      .filter((c) => c.name.includes('__wave_'))
      .map((node) => ({ node, y: node.position.y, phase: Math.max(0, order.findIndex((o) => node.name.endsWith(o))) * 0.7 }));
    this.tides.set(id, { parts, t: 0, ms: 2600 });
  }
}
