// What the visitor points at in the 3D room, by the real things in it (owner, 2026-12-23: "the highlights aren't EXACTLY
// around the object", "the Toy Box highlight goes around the Flask").
// - Things: the meshes each of the house's objects is made of, as they are now
// - Ring: marks the pointed one in the picture itself (its alpha), so the ring that AgxPass draws round it follows its
//   true outline from wherever the camera is. What stands in front of it is never outlined
// - Things.at: which object is under the pointer: the nearest real surface, not the flat house's button
import * as THREE from 'three';

/** The objects that are not simply the node of their own name. */
const NODES: Record<string, string[]> = {
  nameplate: ['toybox__nameplate'],
  desk: ['papers_education', 'papers_interests', 'desk_laptop', 'desk_pencil_cup', 'desk_chair'],
};
/** The desk with its chair and the books on it is one mesh with the rest of the furniture: its part of the room, glTF metres. */
const DESK = new THREE.Box3(new THREE.Vector3(2.28, -0.02, -3.52), new THREE.Vector3(3.2, 1.2, -2.6));
/** The window between the curtains means them too (only they have the ring). */
const PANE = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.16), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
PANE.position.set(-0.02, 1.5, -2.7);
PANE.rotation.y = Math.PI / 2;
PANE.updateMatrixWorld(true);
const nodesOf = (id: string) => NODES[id] ?? [id.startsWith('sticker_') ? `desk_laptop__${id}` : id];
const NEAR_PX = 12; // a pointer this close to a thing, on nothing else, still means it (owner, #50: easy to reach)
const seen = (o: THREE.Object3D | null) => {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
};

/** The triangles of `mesh` that lie wholly in `box`, as a mesh in the same place. */
function part(mesh: THREE.Mesh, box: THREE.Box3): THREE.Mesh | null {
  const from = mesh.geometry, index = from.index, at = from.getAttribute('position');
  if (!index) return null;
  mesh.updateWorldMatrix(true, false);
  const v = new THREE.Vector3(), inside = new Uint8Array(at.count);
  for (let i = 0; i < at.count; i++) inside[i] = box.containsPoint(v.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld)) ? 1 : 0;
  const keep: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (inside[a] && inside[b] && inside[c]) keep.push(a, b, c);
  }
  if (!keep.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', at);
  g.setIndex(keep);
  const out = new THREE.Mesh(g, mesh.material);
  out.matrixAutoUpdate = out.matrixWorldAutoUpdate = false;
  out.matrixWorld.copy(mesh.matrixWorld);
  return out;
}

export class Things {
  private readonly nodes = new Map<string, THREE.Object3D[]>();
  private readonly desk: THREE.Mesh[];
  private readonly walls: THREE.Mesh[] = [];
  private readonly ray = new THREE.Raycaster();
  private readonly v = new THREE.Vector2();

  constructor(private readonly root: THREE.Object3D) {
    const furniture: THREE.Mesh[] = [];
    root.getObjectByName('furniture')?.traverse((o) => (o as THREE.Mesh).isMesh && furniture.push(o as THREE.Mesh));
    this.walls = furniture;
    this.desk = furniture.flatMap((m) => part(m, DESK) ?? []);
  }

  /** The meshes of this object that are to be seen now (its glints, its smoke and its colliders are not it). */
  meshes(id: string): THREE.Mesh[] {
    let nodes = this.nodes.get(id);
    if (!nodes) {
      const names = nodesOf(id), found: THREE.Object3D[] = [];
      this.root.traverse((o) => names.includes(o.name) && found.push(o));
      this.nodes.set(id, (nodes = found));
    }
    const out: THREE.Mesh[] = id === 'desk' ? [...this.desk] : [];
    const walk = (o: THREE.Object3D) => {
      if (!o.visible) return;
      const mesh = o as THREE.Mesh, mat = mesh.material as THREE.Material | undefined;
      if (mesh.isMesh && !Array.isArray(mat) && !(mat as THREE.ShaderMaterial).isShaderMaterial && !(mat!.transparent && !mat!.depthWrite)) out.push(mesh);
      o.children.forEach(walk);
    };
    for (const n of nodes) if (seen(n)) walk(n);
    return out;
  }

  private hit(x: number, y: number, camera: THREE.Camera, sets: [string, THREE.Mesh[]][]): string | null {
    this.ray.setFromCamera(this.v.set(x, y), camera);
    let best: string | null = null, far = Infinity;
    for (const [id, meshes] of sets)
      for (const h of this.ray.intersectObjects(meshes, false)) {
        // (a part of something bigger, the nameplate on the box, wins where the two are the same surface)
        if (h.distance < far - 1e-3 || (h.distance < far + 1e-3 && id === 'nameplate')) [best, far] = [id, h.distance];
        break;
      }
    if (!best || best === 'desk') return best;
    return this.ray.intersectObjects(this.walls, false).some((h) => h.distance < far - 0.01) ? null : best;
  }

  /** The one of `ids` at this point of the window, or the nearest within NEAR_PX. */
  at(x: number, y: number, ids: string[], camera: THREE.Camera, view: DOMRect): string | null {
    const sets = ids.map((id) => [id, id === 'curtains' ? [...this.meshes(id), PANE] : this.meshes(id)] as [string, THREE.Mesh[]]);
    const to = (dx: number, dy: number) => this.hit(((x + dx - view.left) / view.width) * 2 - 1, 1 - ((y + dy - view.top) / view.height) * 2, camera, sets);
    let id = to(0, 0);
    for (const r of [NEAR_PX / 2, NEAR_PX]) for (let i = 0; !id && i < 8; i++) id = to(Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r);
    return id;
  }

  dispose() {
    // (its corners are the furniture's own: only the list of its triangles goes)
    for (const d of this.desk) d.geometry.setIndex(null);
  }
}

/** Writes nothing but the picture's alpha: 1 is the room, 0.5 where the pointed thing is, though something hides it,
 *  0 where it is to be seen. */
const mark = (alpha: number, depthTest: boolean) =>
  new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, ${alpha.toFixed(1)}); }`,
    transparent: true,
    depthTest,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: depthTest,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    blending: THREE.CustomBlending,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.ZeroFactor,
  });

export class Ring {
  private readonly group = new THREE.Group();
  private readonly whole = mark(0.5, false);
  private readonly shown = mark(0, true);
  private readonly pool: THREE.Mesh[] = [];
  private id: string | null = null;

  constructor(scene: THREE.Scene, private readonly things: Things) {
    this.group.name = 'ring';
    scene.add(this.group);
  }

  /** Round this object (null: none). */
  round(id: string | null) {
    this.id = id;
  }

  /** Once a frame, after the moves. True: something is marked. */
  update(): boolean {
    const meshes = this.id ? this.things.meshes(this.id) : [];
    let n = 0;
    for (const m of meshes) {
      m.updateWorldMatrix(true, false);
      for (const [mat, order] of [[this.whole, 998], [this.shown, 999]] as const) {
        let p = this.pool[n];
        if (!p) {
          this.pool.push((p = new THREE.Mesh()));
          p.matrixAutoUpdate = p.matrixWorldAutoUpdate = p.frustumCulled = false;
          this.group.add(p);
        }
        p.geometry = m.geometry;
        p.material = mat;
        p.renderOrder = order;
        p.matrixWorld.copy(m.matrixWorld);
        p.visible = true;
        n++;
      }
    }
    for (let i = n; i < this.pool.length; i++) this.pool[i]!.visible = false;
    return n > 0;
  }

  dispose() {
    this.group.removeFromParent();
    this.whole.dispose();
    this.shown.dispose();
  }
}
