// The 3D room's look (Step 5, #80), carried over from the owner-approved Step 4 preview (#44, #74):
// the baked lightmaps and sheen maps on the room, the toys lit by a cube map of the lightmapped room,
// and Blender's own AgX applied in a last pass, so the room matches the 2D renders. Plain three.js;
// the r3f scene (Room3D.tsx) owns the canvas and calls into this.
import * as THREE from 'three';
import { LAMP_MATERIALS } from './ceiling';
import { islandMaterial, setIsland } from './window';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { PileData } from './pile';

export type Mood = 'lamplit' | 'daylight';
export const BASE = '/art/room3d/';

// ---------------------------------------------------------------- the 2D house camera
/** CAM_house2d_desktop: Blender (1.78, -1.95, 1.6) in glTF axes, 22 mm lens on a 36 mm sensor. */
export const CAM_POS = new THREE.Vector3(1.78, 1.6, 1.95);
export const CAM_FWD = new THREE.Vector3(-0.0391, -0.2567, -0.9657).normalize();
export const CAM_ASPECT = 2560 / 1600;
export const CAM_HFOV = 78.5788;

// ---------------------------------------------------------------- manifest
type MapEntry = { file: string; set: string; mood: Mood; groups: string[]; scale: number };
/** Where the things that are in no light map lie (bake_lightmaps.py, PLACES): the share of its light that spot keeps
 *  with the curtains drawn, and what the ceiling light gives it. */
type Place = 'rug' | 'desk' | 'shelf' | 'folder_box' | 'door' | 'wall' | 'case' | 'front';
export type Manifest = {
  files: Record<string, number>;
  lightmaps: Record<string, MapEntry>;
  glossmaps?: Record<string, MapEntry>;
  /** the same maps with the curtains drawn, fetched only when they are */
  drawn: { lightmaps: Record<string, MapEntry>; glossmaps: Record<string, MapEntry> };
  /** the ceiling light alone, fetched when it may be needed: it adds to either mood */
  ceiling: { lightmaps: Record<string, MapEntry>; glossmaps: Record<string, MapEntry> };
  places: Record<Place, { drawn: Record<Mood, number>; lamp: [number, number, number] }>;
};

// ---------------------------------------------------------------- Blender's AgX, as a last pass
const AGX_N = 49; // art/scripts/bake_agx_lut.py
const AGX_LO = -12.47393, AGX_RANGE = 25.0;

async function loadAgxLut(): Promise<THREE.Data3DTexture> {
  const u = new Uint16Array(await (await fetch(`${BASE}agx_lut${AGX_N}.u16`)).arrayBuffer());
  const n = AGX_N ** 3;
  const h = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) {
    h[i * 4] = THREE.DataUtils.toHalfFloat(u[i * 3]! / 65535);
    h[i * 4 + 1] = THREE.DataUtils.toHalfFloat(u[i * 3 + 1]! / 65535);
    h[i * 4 + 2] = THREE.DataUtils.toHalfFloat(u[i * 3 + 2]! / 65535);
    h[i * 4 + 3] = 0x3c00; // 1.0
  }
  const t = new THREE.Data3DTexture(h, AGX_N, AGX_N, AGX_N);
  t.format = THREE.RGBAFormat;
  t.type = THREE.HalfFloatType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

const LIGHT_MS = 600; // lamplight to daylight and back (DESIGN.md, Room)
/** The scene renders linear into a float target; this pass adds a touch of softness (owner,
 *  2026-12-16: "sharp, with a subtle softness") and applies Blender's AgX. */
export class AgxPass {
  readonly target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  readonly material: THREE.ShaderMaterial;
  /** the picture as it was before the light changed: the new one comes up over it (hold, fade) */
  private readonly before = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private fading = Infinity;
  /** the room a quarter as large and out of focus, behind what is held up to the visitor (render, `front`) */
  private readonly small = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private readonly soft = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera();
  constructor(lut: THREE.Data3DTexture) {
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: this.target.texture },
        tLut: { value: lut },
        exposure: { value: 1 },
        soft: { value: 0.35 },
        dim: { value: 1 },
        tBefore: { value: this.before.texture },
        fade: { value: 1 }, // 0: the light as it was .. 1: as it is now
        tFar: { value: this.soft.texture },
        far: { value: 0 }, // 0: the room sharp .. 1: out of focus and dimmer, behind what is held up
        cut: { value: 0 }, // 1: only what is held up, over the room
        texel: { value: new THREE.Vector2(1, 1) },
        ring: { value: 0 }, // 1: something is marked for a ring round it (things.ts)
        ringColor: { value: new THREE.Color(1, 1, 1) },
        ringPx: { value: new THREE.Vector2() },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D tScene; uniform highp sampler3D tLut; uniform float exposure; uniform float soft; uniform float dim; uniform sampler2D tBefore; uniform float fade; uniform sampler2D tFar; uniform float far; uniform float cut; uniform vec2 texel; uniform float ring; uniform vec3 ringColor; uniform vec2 ringPx; varying vec2 vUv;
        void main() {
          vec4 s0 = texture2D(tScene, vUv);
          if (cut > 0.5 && s0.a < 0.002) discard;
          vec3 c0 = s0.rgb;
          vec2 o = texel * 0.6;
          vec3 nb = 0.25 * (texture2D(tScene, vUv + vec2(o.x, o.y)).rgb + texture2D(tScene, vUv + vec2(-o.x, o.y)).rgb
                          + texture2D(tScene, vUv + vec2(o.x, -o.y)).rgb + texture2D(tScene, vUv + vec2(-o.x, -o.y)).rgb);
          // (the left lamp's half of the room changes first, then the right one's)
          float k = smoothstep(0.0, 1.0, fade * 1.25 - 0.25 * vUv.x);
          vec3 now = mix(c0, nb, soft);
          if (cut > 0.5) now /= s0.a; // (its edges, without the empty dark around them)
          else if (far > 0.0) now = mix(now, texture2D(tFar, vUv).rgb, smoothstep(0.0, 0.55, far)) * (1.0 - 0.6 * far);
          vec3 c = max((fade < 1.0 && cut < 0.5 ? mix(texture2D(tBefore, vUv).rgb, now, k) : now) * exposure, vec3(1e-10));
          vec3 l = clamp((log2(c) - (${AGX_LO.toFixed(5)})) / ${AGX_RANGE.toFixed(4)}, 0.0, 1.0);
          vec3 film = texture(tLut, l * ${((AGX_N - 1) / AGX_N).toFixed(6)} + ${(0.5 / AGX_N).toFixed(6)}).rgb * dim;
          // the ring round what is pointed at: just outside it, and only where it is to be seen itself (alpha 0), so
          // nothing that stands in front of it (alpha 0.5 there) is ever outlined
          if (ring > 0.5 && cut < 0.5 && s0.a > 0.5) {
            float near = 0.0;
            for (int i = 0; i < 16; i++) {
              float a = float(i) * 0.392699;
              near = max(near, 1.0 - 2.0 * texture2D(tScene, vUv + vec2(cos(a), sin(a)) * ringPx).a);
            }
            film = mix(film, ringColor, clamp(near, 0.0, 1.0) * clamp(2.0 * s0.a - 1.0, 0.0, 1.0));
          }
          gl_FragColor = vec4(film, cut > 0.5 ? s0.a : 1.0);
        }`,
      depthTest: false,
      depthWrite: false,
      transparent: true,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }
  setSize(w: number, h: number) {
    const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
    if (W === this.target.width && H === this.target.height) return;
    this.target.setSize(W, H);
    (this.material.uniforms.texel!.value as THREE.Vector2).set(1 / this.target.width, 1 / this.target.height);
  }
  /** The ring round the marked thing: its colour as the page shows it, and its width as a share of the picture's (null:
   *  nothing is marked). */
  ring(color: THREE.Color | null, w = 0, h = 0) {
    const u = this.material.uniforms;
    u.ring!.value = color ? 1 : 0;
    if (!color) return;
    (u.ringColor!.value as THREE.Color).copy(color);
    (u.ringPx!.value as THREE.Vector2).set(w, h);
  }
  /** The old light is still giving way to the new one. */
  get busy() {
    return this.fading !== Infinity;
  }
  /** `held`: something held up to the visitor (its own object in the scene) and how far up it is, 0 .. 1: the room
   *  behind it goes out of focus and dims, as the flat house's does. */
  render(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, held?: { front: THREE.Object3D; k: number } | null) {
    const u = this.material.uniforms;
    u.far!.value = held?.k ?? 0;
    if (held) held.front.visible = false;
    gl.setRenderTarget(this.target); // render targets skip tone mapping: linear
    gl.render(scene, camera);
    if (held) this.blur(gl);
    gl.setRenderTarget(null);
    gl.render(this.scene, this.camera);
    if (!held) return;
    // ---- then what is held up, alone and sharp, over it
    const others = scene.children.filter((o) => o !== held.front && o.visible), ground = scene.background, auto = gl.autoClear;
    const colour = gl.getClearColor(new THREE.Color()), alpha = gl.getClearAlpha();
    for (const o of others) o.visible = false;
    held.front.visible = true;
    scene.background = null;
    gl.setClearColor(0x000000, 0);
    gl.setRenderTarget(this.target);
    gl.clear();
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    gl.autoClear = false;
    u.cut!.value = 1;
    gl.render(this.scene, this.camera);
    u.cut!.value = 0;
    gl.autoClear = auto;
    gl.setClearColor(colour, alpha);
    scene.background = ground;
    for (const o of others) o.visible = true;
  }
  private blur(gl: THREE.WebGLRenderer) {
    const w = Math.max(1, this.target.width >> 2), h = Math.max(1, this.target.height >> 2), quad = this.scene.children[0] as THREE.Mesh, u = this.disc.uniforms;
    if (this.small.width !== w || this.small.height !== h) {
      this.small.setSize(w, h);
      this.soft.setSize(w, h);
    }
    quad.material = this.disc;
    // (first a quarter of the size, then the disc of a lens)
    for (const [from, to, r, sx, sy] of [[this.target, this.small, 1.4, this.target.width, this.target.height], [this.small, this.soft, h * 0.013, w, h]] as const) {
      u.t!.value = from.texture;
      (u.px!.value as THREE.Vector2).set(r / sx, r / sy);
      gl.setRenderTarget(to);
      gl.render(this.scene, this.camera);
    }
    quad.material = this.material;
  }
  private readonly disc = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
      void main() {
        vec3 c = vec3(0.0);
        for (int i = 0; i < 28; i++) {
          float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 28.0);
          c += min(texture2D(t, vUv + vec2(cos(a), sin(a)) * r * px).rgb, vec3(12.0)); // (a lamp's core does not sparkle)
        }
        gl_FragColor = vec4(c / 28.0, 1.0);
      }`,
    depthTest: false,
    depthWrite: false,
  });
  /** Keeps the picture as it is now; the next light comes up over it in `fade`. */
  hold(gl: THREE.WebGLRenderer) {
    const u = this.material.uniforms;
    if (u.fade!.value < 1) return; // (changed again in the middle: from the same picture)
    this.before.setSize(this.target.width, this.target.height);
    this.copy.uniforms.t!.value = this.target.texture;
    const quad = this.scene.children[0] as THREE.Mesh;
    quad.material = this.copy;
    gl.setRenderTarget(this.before);
    gl.render(this.scene, this.camera);
    gl.setRenderTarget(null);
    quad.material = this.material;
    this.fading = 0;
    u.fade!.value = 0;
  }
  private readonly copy = new THREE.ShaderMaterial({
    uniforms: { t: { value: null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = texture2D(t, vUv); }',
    depthTest: false,
    depthWrite: false,
  });
  /** Once a frame: 600 ms from one light to the other. */
  update(dtMs: number) {
    if (this.fading === Infinity) return;
    this.fading += dtMs;
    this.material.uniforms.fade!.value = Math.min(1, this.fading / LIGHT_MS);
    if (this.fading >= LIGHT_MS) this.fading = Infinity;
  }
  dispose() {
    for (const t of [this.before, this.small, this.soft]) t.dispose();
    this.disc.dispose();
    this.copy.dispose();
    this.target.dispose();
    this.material.dispose();
  }
}

// ---------------------------------------------------------------- material patches
const BLACK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
BLACK.needsUpdate = true;

/** The loose toys' light per mood, matched to the 2D renders' toy layers (2026-12-16). */
export const TOY_GAIN: Record<Mood, number> = { lamplit: 6.0, daylight: 3.2 };
/** The ceiling light over each mood (daylight's pictures are taken half a stop brighter). */
const LAMP_POWER: Record<Mood, number> = { lamplit: 2.2, daylight: 3.6 };
const PLACES: Place[] = ['rug', 'desk', 'shelf', 'folder_box', 'door', 'wall', 'case', 'front'];
/** Step 6 (#125): where each of the keepsakes is, and how its spot is lit beside the rug, matched to the 2D renders. */
const KEEPSAKE_AT: Record<string, Place> = { photo_frame: 'wall', tv: 'case', door_folder: 'front', door_knob: 'front' };
const BASE_LIGHT: Partial<Record<Place, Record<Mood, number>>> = { wall: { lamplit: 0.64, daylight: 1.05 }, case: { lamplit: 1, daylight: 1 }, front: { lamplit: 1, daylight: 1 } };
/** What lies flat on something else there, the lowest first: a fraction of a millimetre, too thin to tell apart from across the room. */
const PRINTED = ['engraved', 'chalk', 'paper', 'shot', 'steel'];
/** The TV's picture glows by itself, in every light. */
const SCREEN = /^MAT_keep_screen/;
const PLACE_OF: Record<string, Place> = { desk: 'desk', extras: 'desk', trophies: 'shelf', folderbox: 'folder_box', 'folders-fine': 'folder_box', 'runonrise-fine': 'folder_box', lights: 'door' };
/** What is open is looked at closely, and the eye gets used to the dark: in a shady room it keeps this much light. */
const READING = 0.2;
const at = Object.fromEntries(PLACES.map((p) => [p, { gain: { value: TOY_GAIN.lamplit }, lamp: { value: new THREE.Vector3() }, near: 0 }])) as Record<Place, { gain: { value: number }; lamp: { value: THREE.Vector3 }; near: number }>;
const U = {
  toySat: { value: 0.5 }, // the cube map sees the orange floor; the toys sit on the white rug
  toySpecGain: { value: 1.0 },
  toySheen: { value: 0.5 },
  litSheen: { value: 1.0 },
  glossOn: { value: 1 },
  drawn: { value: 0 }, // 0: the curtains open .. 1: drawn (window.ts)
  lamp: { value: 0 }, // the ceiling light: 0 off .. its power in this mood (ceiling.ts)
};

/** Loose toys and the pile: lit by the room cube map, boosted per mood; half its reflection on paint and wood. The
 *  ceiling light comes on top, from above and off the walls. */
function patchLoose(mat: THREE.MeshStandardMaterial, place: Place) {
  const prev = mat.onBeforeCompile;
  const tinted = mat.customProgramCacheKey() === 'pf_pile_tint';
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    // the sheets' normal maps are stored as x and y only (optimize-glb.ts, --normal-mode). three rebuilds z
    // just for two-channel formats, and these arrive as RGBA with z at 0: read as pointing into the toy,
    // it broke the reflections into blocky patches (#80)
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.z = sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) );\n\tmapN.xy *= normalScale;'),
    );
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <lights_fragment_maps>',
      THREE.ShaderChunk.lights_fragment_maps
        .replace(
          'vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );',
          'vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * mix( pfSheen, 1.0, metalnessFactor ) * mix( 1.0, pfToyGain, pfSpecGain * smoothstep( 0.35, 0.5, material.roughness ) ) + pfLamp * 0.14 * mix( pfSheen, 1.0, metalnessFactor );',
        )
        .replace(
          'iblIrradiance += getIBLIrradiance( geometryNormal );',
          'vec3 pfIrr = getIBLIrradiance( geometryNormal );\n\tpfIrr = mix( vec3( dot( pfIrr, vec3( 0.2126, 0.7152, 0.0722 ) ) ), pfIrr, pfToySat );\n\tiblIrradiance += pfIrr * pfToyGain + pfLamp * ( 0.62 + 0.38 * inverseTransformDirection( geometryNormal, viewMatrix ).y );',
        ),
    );
    Object.assign(sh.uniforms, { pfSheen: U.toySheen, pfToyGain: at[place].gain, pfLamp: at[place].lamp, pfToySat: U.toySat, pfSpecGain: U.toySpecGain });
    sh.fragmentShader = 'uniform float pfSheen;\nuniform vec3 pfLamp;\nuniform float pfToyGain;\nuniform float pfToySat;\nuniform float pfSpecGain;\n' + sh.fragmentShader;
  };
  mat.customProgramCacheKey = () => 'pf_loose_' + (tinted ? 'tint' : 'plain');
  mat.needsUpdate = true;
}

type Tex = { value: THREE.Texture };
type GlossUniforms = { tex: Tex; scale: { value: number }; /** the same with the curtains drawn, and that light */ tex2: Tex; scale2: { value: number }; light2: Tex; lightScale2: { value: number }; /** the ceiling light's own */ lampTex: Tex; lampScale: { value: number }; lampGloss: Tex; lampGlossScale: { value: number } };
/** Lightmapped room surfaces: light = scale * texel^4; the baked sheen added on top. As the curtains are drawn, both
 *  become the ones baked behind them. */
function patchLightmapped(mat: THREE.MeshStandardMaterial): GlossUniforms {
  const gloss: GlossUniforms = { tex: { value: BLACK }, scale: { value: 0 }, tex2: { value: BLACK }, scale2: { value: 0 }, light2: { value: BLACK }, lightScale2: { value: 0 }, lampTex: { value: BLACK }, lampScale: { value: 0 }, lampGloss: { value: BLACK }, lampGlossScale: { value: 0 } };
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <lights_fragment_maps>',
      'vec3 pfG = vec3( 0.0 );\n' +
        THREE.ShaderChunk.lights_fragment_maps
          // (only the maps in use now are read: six of them for every point of the picture cost the room its smoothness)
          .replace('vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );', 'vec3 pfL = vec3( 0.0 );\n\tif ( pfDrawn < 1.0 ) {\n\t\tpfL += ( 1.0 - pfDrawn ) * lightMapIntensity * pfFour( lightMap );\n\t\tpfG += ( 1.0 - pfDrawn ) * pfGlossScale * pfFour( pfGloss );\n\t}\n\tif ( pfDrawn > 0.0 ) {\n\t\tpfL += pfDrawn * pfLightScale2 * pfFour( pfLight2 );\n\t\tpfG += pfDrawn * pfGlossScale2 * pfFour( pfGloss2 );\n\t}\n\tif ( pfLampOn > 0.0 ) {\n\t\tpfL += pfLampOn * pfLampScale * pfFour( pfLampTex );\n\t\tpfG += pfLampOn * pfLampGlossScale * pfFour( pfLampGloss );\n\t}')
          .replace('lightMapTexel.rgb * lightMapIntensity', 'pfL')
          .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '')
          .replace(
            'vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );',
            'vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * mix( pfSheen, 1.0, metalnessFactor ) * ( 1.0 - pfGlossOn );',
          ),
    );
    Object.assign(sh.uniforms, { pfSheen: U.litSheen, pfGlossOn: U.glossOn, pfGloss: gloss.tex, pfGlossScale: gloss.scale, pfDrawn: U.drawn, pfGloss2: gloss.tex2, pfGlossScale2: gloss.scale2, pfLight2: gloss.light2, pfLightScale2: gloss.lightScale2, pfLampOn: U.lamp, pfLampTex: gloss.lampTex, pfLampScale: gloss.lampScale, pfLampGloss: gloss.lampGloss, pfLampGlossScale: gloss.lampGlossScale });
    sh.fragmentShader =
      'uniform float pfSheen;\nuniform float pfGlossOn;\nuniform sampler2D pfGloss;\nuniform float pfGlossScale;\nuniform float pfDrawn;\nuniform sampler2D pfGloss2;\nuniform float pfGlossScale2;\nuniform sampler2D pfLight2;\nuniform float pfLightScale2;\nuniform float pfLampOn;\nuniform sampler2D pfLampTex;\nuniform float pfLampScale;\nuniform sampler2D pfLampGloss;\nuniform float pfLampGlossScale;\n' +
      sh.fragmentShader.replace('void main() {', '#ifdef USE_LIGHTMAP\nvec3 pfFour( sampler2D t ) {\n\tvec3 c = texture2D( t, vLightMapUv ).rgb;\n\tc *= c;\n\treturn c * c;\n}\n#endif\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight += pfG * pfGlossOn;\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'pf_lightmap_pow4';
  mat.needsUpdate = true;
  return gloss;
}

// ---------------------------------------------------------------- the room
export type ColliderNode = THREE.Mesh & { userData: Record<string, unknown> };

export type LoadedRoom = {
  root: THREE.Group;
  groups: Map<string, THREE.Group>;
  colliders: ColliderNode[];
  /** each GLB's animations, by group (toybox: toybox_open, toybox_hover) */
  clips: Map<string, THREE.AnimationClip[]>;
  /** the toy pile's pieces and the meshes that draw them (pile.ts moves them), if it is loaded */
  pile: PileData | null;
  setMood: (mood: Mood) => void;
  /** fetches this mood's light with the curtains drawn */
  dim: (mood: Mood) => Promise<void>;
  /** how far the curtains are drawn, 0 .. 1 */
  setDrawn: (k: number) => void;
  /** fetches the ceiling light's own light */
  lamp: () => Promise<void>;
  /** how far the ceiling light is on, 0 .. 1 */
  setLamp: (k: number) => void;
  /** the object the visitor has open: it keeps enough light to be read in a shady room */
  near: (id: string | null, dt: number) => void;
  /** goes up whenever the light of the room changes (pace.ts) */
  readonly light: number;
  dispose: () => void;
  stats: { bytes: number; pieces: number };
};

/** Clear glass (the marbles, the folder box's front) as three.js does it, `transmission`, draws the whole room a second
 *  time in every frame: 17 ms instead of 7 on the owner's Mac, and the reason the room was choppy (2026-12-23). Here it is
 *  simply see-through, its shine as strong as ever. And see-through cloth and tape are drawn in one go: in two, three.js
 *  sets their materials up again three times a frame. */
export function plainGlass(mat: THREE.Material) {
  const glass = mat as THREE.MeshPhysicalMaterial;
  if (glass.transmission > 0) {
    glass.transmission = 0;
    glass.transparent = true;
    // (glass has next to no colour of its own: a pane is hardly there, a marble is a little greyer, being thick)
    const thick = glass.opacity === 1;
    glass.color.multiplyScalar(thick ? 0.3 : 0.12);
    glass.opacity = thick ? 0.5 : 0.1;
    glass.depthWrite = false;
  }
  if (mat.transparent) mat.forceSinglePass = true;
}

/** The room, or with `only` just those groups (the workbench: one object on its own, #80). */
export async function loadRoom(
  gl: THREE.WebGLRenderer,
  onProgress?: (f: number) => void,
  opts: { only?: string[] } = {},
): Promise<{ room: LoadedRoom; agx: AgxPass }> {
  const want = (group: string) => !opts.only || opts.only.includes(group);
  const ktx2 = new KTX2Loader().setTranscoderPath('/art/room3d/basis/').detectSupport(gl);
  // the transcoder worker from its own file (vite.config.ts, basisTranscoder), not a blob: URL, so the
  // page itself never needs to allow eval
  await ktx2.init();
  const k = ktx2 as unknown as { workerPool: { setWorkerCreator: (f: () => Worker) => void }; workerConfig: unknown; transcoderBinary: ArrayBuffer; workerSourceURL: string };
  URL.revokeObjectURL(k.workerSourceURL);
  k.workerPool.setWorkerCreator(() => {
    const worker = new Worker('/art/room3d/basis/ktx2-worker.js');
    const transcoderBinary = k.transcoderBinary.slice(0);
    worker.postMessage({ type: 'init', config: k.workerConfig, transcoderBinary }, [transcoderBinary]);
    return worker;
  });
  const gltfLoader = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
  const manifest = (await (await fetch(`${BASE}manifest.json`)).json()) as Manifest;
  // the workbench: the room is loaded too, but hidden, shown only for the snapshot of it that lights
  // the loose toys, so an object on its own is lit just as in the room
  const envOnly = new Set<string>();
  const total = Object.values(manifest.files).reduce((n, kb) => n + kb, 0) * 1024;
  let bytes = 0;
  const fetched = async (url: string) => {
    const b = await (await fetch(url)).arrayBuffer();
    bytes += b.byteLength;
    onProgress?.(Math.min(1, bytes / total));
    return b;
  };
  const loadGLB = async (name: string): Promise<GLTF> => gltfLoader.parseAsync(await fetched(BASE + name), BASE);
  const loadKTX = async (file: string) => {
    const url = URL.createObjectURL(new Blob([await fetched(BASE + file)]));
    try {
      return await ktx2.loadAsync(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const lutP = loadAgxLut();
  const lightmaps: Record<string, Partial<Record<Mood, { tex: THREE.Texture; scale: number }>>> = {};
  const glossmaps: Record<string, Partial<Record<Mood, { tex: THREE.Texture; scale: number }>>> = {};
  const groupSet: Record<string, string> = {};
  const maps = async (list: MapEntry[], into: typeof lightmaps, lm: boolean) =>
    Promise.all(
      list.map(async (e) => {
        const tex = await loadKTX(e.file);
        tex.colorSpace = THREE.NoColorSpace;
        tex.flipY = false;
        if (lm) tex.channel = 1;
        (into[e.set] ??= {})[e.mood] = { tex, scale: e.scale };
        if (lm) for (const g of e.groups) groupSet[g] = e.set;
      }),
    );
  await Promise.all([
    maps(Object.values(manifest.lightmaps), lightmaps, true),
    maps(Object.values(manifest.glossmaps ?? {}), glossmaps, false),
  ]);

  const root = new THREE.Group();
  root.name = 'room3d';
  const groups = new Map<string, THREE.Group>();
  const looseRoots: THREE.Object3D[] = [];
  const lit: { mat: THREE.MeshStandardMaterial; set: string; gloss: GlossUniforms }[] = [];
  const loose: THREE.MeshStandardMaterial[] = [];
  const copies = new Map<string, THREE.MeshStandardMaterial>();
  const emissive: { mat: THREE.MeshStandardMaterial; intensity: number }[] = [];
  const colliders: ColliderNode[] = [];
  const clips = new Map<string, THREE.AnimationClip[]>();

  const names = Object.keys(manifest.files).filter((f) => f.endsWith('.glb') && f !== 'pile.glb');
  const loaded = await Promise.all(names.map(async (f) => [f.replace('.glb', ''), await loadGLB(f)] as const));
  for (const [group, gltf] of loaded) {
    const set = groupSet[group];
    const g = gltf.scene;
    g.name = `glb:${group}`; // never the same name as a node inside it (the toybox GLB has a 'toybox' node)
    g.traverse((o) => {
      const ud = o.userData ?? {};
      if (ud.collider || o.name.startsWith('COL_')) {
        if ((o as THREE.Mesh).isMesh && want(group)) colliders.push(o as ColliderNode);
        o.visible = false;
        return;
      }
      if (ud.pf_outside) {
        // the island beyond the window (window.ts)
        const mat = islandMaterial(Number(ud.pf_peak_lamp), Number(ud.pf_peak_day));
        o.traverse((m) => {
          if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).material = mat;
        });
        return;
      }
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      // the keepsakes hang in three places: each has its own copy of the brass and the steel they share
      let spot: Place | undefined;
      if (group === 'keepsakes') {
        for (let p: THREE.Object3D | null = o; p && !spot; p = p.parent) spot = KEEPSAKE_AT[p.name];
        const m = mesh.material as THREE.MeshStandardMaterial, key = `${spot}:${m.uuid}`;
        if (!copies.has(key)) {
          const own = m.clone(), layer = PRINTED.findIndex((k) => own.name.includes(k)) + 1;
          copies.set(key, own);
          if (layer) Object.assign(own, { polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -8 * layer });
        }
        mesh.material = copies.get(key)!;
      }
      for (const mat of ([] as THREE.Material[]).concat(mesh.material) as THREE.MeshStandardMaterial[]) {
        plainGlass(mat);
        if (mat.emissiveIntensity > 0 && mat.emissive?.getHex() && mat.name !== 'MAT_controller_light' && !SCREEN.test(mat.name) && !LAMP_MATERIALS.includes(mat.name)) emissive.push({ mat, intensity: mat.emissiveIntensity });
        if (set && /^MAT_rt_/.test(mat.name) && mesh.geometry.attributes.uv1) {
          if (!mat.userData.pfLit) {
            mat.userData.pfLit = true;
            lit.push({ mat, set, gloss: patchLightmapped(mat) });
          }
        } else if (!mat.userData.pfLoose) {
          mat.userData.pfLoose = true;
          patchLoose(mat, spot ?? PLACE_OF[group] ?? 'rug');
          loose.push(mat);
        }
      }
    });
    if (gltf.animations.length) clips.set(group, gltf.animations);
    if (!set) looseRoots.push(g);
    groups.set(group, g);
    root.add(g);
    if (!want(group)) {
      envOnly.add(group);
      g.visible = false;
    }
  }

  // ---- the trophies and the desk's things close enough to read (art/scripts/export_trophies.py,
  // export_desk.py), in the places of the ones made for the view from across the room (the pencil cup has
  // none of its own: it stays where it is)
  for (const fine of ['trophies', 'desk'].flatMap((g) => [...(groups.get(g)?.children ?? [])])) {
    const far = groups.get('extras')?.getObjectByName(fine.name);
    if (!far?.parent) continue;
    far.parent.updateWorldMatrix(true, false);
    far.parent.attach(fine);
    far.removeFromParent();
    far.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  }

  // ---- the toy pile: instanced from pile-instances.json; COLOR_0.r marks the tinted faces
  let pieces = 0;
  let pileData: PileData | null = null;
  if (want('pile')) {
    type Piece = { type: string; p: number[]; q: number[]; s: number[]; tint: [number, number, number] };
    const [pileJson, pile] = await Promise.all([
      fetched(`${BASE}pile-instances.json`).then((b) => JSON.parse(new TextDecoder().decode(b)) as { pieces: Piece[]; types: PileData['types'] }),
      loadGLB('pile.glb'),
    ]);
    pile.scene.updateMatrixWorld(true);
    pileData = { types: pileJson.types, pieces: pileJson.pieces, meshes: new Map() };
    const byType: Record<string, Piece[]> = {};
    for (const p of pileJson.pieces) (byType[p.type] ??= []).push(p);
    const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
    const pileGroup = new THREE.Group();
    pileGroup.name = 'glb:pile';
    for (const [type, list] of Object.entries(byType)) {
      const proto = pile.scene.getObjectByName(type);
      if (!proto) continue;
      proto.traverse((m) => {
        const mesh = m as THREE.Mesh;
        if (!mesh.isMesh) return;
        const rel = mesh.matrixWorld.clone();
        const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
        plainGlass(mat);
        const masked = !!mesh.geometry.attributes.color;
        if (masked) {
          mat.vertexColors = true;
          mat.onBeforeCompile = (sh) => {
            sh.vertexShader = sh.vertexShader.replace(
              '#include <color_vertex>',
              'vColor = vec4( 1.0 );\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb = mix( vec3( 1.0 ), instanceColor.rgb, color.r );\n#endif',
            );
          };
          mat.customProgramCacheKey = () => 'pf_pile_tint';
        }
        patchLoose(mat, 'rug');
        loose.push(mat);
        const inst = new THREE.InstancedMesh(mesh.geometry, mat, list.length);
        inst.name = `pile:${type}`;
        list.forEach((p, i) => {
          tmp.compose(v.fromArray(p.p), q.fromArray(p.q), s.fromArray(p.s)).multiply(rel);
          inst.setMatrixAt(i, tmp);
          if (masked) inst.setColorAt(i, new THREE.Color().setRGB(...p.tint, THREE.LinearSRGBColorSpace));
        });
        pileGroup.add(inst);
        pileData!.meshes.set(type, [...(pileData!.meshes.get(type) ?? []), { inst, rel }]);
      });
      pieces += list.length;
    }
    looseRoots.push(pileGroup);
    groups.set('pile', pileGroup);
    root.add(pileGroup);
  }

  // sharp at grazing angles: full anisotropic filtering on every texture
  const aniso = gl.capabilities.getMaxAnisotropy();
  const all = new Set<THREE.Texture>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of ([] as THREE.Material[]).concat(mesh.material) as THREE.MeshStandardMaterial[])
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'] as const) if (m[k]) all.add(m[k]!);
  });
  for (const set of [lightmaps, glossmaps]) for (const byMood of Object.values(set)) for (const e of Object.values(byMood)) all.add(e!.tex);
  for (const t of all) {
    t.anisotropy = aniso;
    t.needsUpdate = true;
  }

  // ---- the room's own light on the toys: a cube map from the middle of the lightmapped room
  const pmrem = new THREE.PMREMGenerator(gl);
  const cubeRT = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cubeCam = new THREE.CubeCamera(0.05, 50, cubeRT);
  cubeCam.position.set(1.6, 1.0, -1.3);
  const capture = new THREE.Scene();
  let envTex: THREE.Texture | null = null;
  const captureRoom = () => {
    // (always with the curtains open: how much less the toys get when they are drawn is a number of its own)
    // (and so is what the ceiling light adds)
    const k = U.drawn.value, lit3 = U.lamp.value;
    U.drawn.value = U.lamp.value = 0;
    const was = looseRoots.map((o) => o.visible);
    for (const o of looseRoots) o.visible = false;
    for (const g of envOnly) if (!looseRoots.includes(groups.get(g)!)) groups.get(g)!.visible = true;
    for (const { mat } of lit) mat.envMap = null;
    capture.add(root);
    const tm = gl.toneMapping;
    gl.toneMapping = THREE.NoToneMapping;
    cubeCam.update(gl, capture);
    gl.toneMapping = tm;
    capture.remove(root);
    looseRoots.forEach((o, i) => (o.visible = was[i]!));
    for (const g of envOnly) groups.get(g)!.visible = false;
    U.drawn.value = k;
    U.lamp.value = lit3;
    envTex?.dispose();
    envTex = pmrem.fromCubemap(cubeRT.texture).texture;
  };

  // ---- the curtains: the same room with them drawn, a second set of maps
  let now: Mood = 'lamplit';
  const darkLight: typeof lightmaps = {}, darkGloss: typeof glossmaps = {}, dimming: Partial<Record<Mood, Promise<void>>> = {};
  const useDrawn = () => {
    for (const { mat, set, gloss } of lit) {
      // (until they are here: as with the curtains open)
      const l = darkLight[set]?.[now] ?? lightmaps[set]?.[now], g = mat.userData.pf_matte ? undefined : (darkGloss[set]?.[now] ?? glossmaps[set]?.[now]);
      gloss.light2.value = l?.tex ?? BLACK;
      gloss.lightScale2.value = l ? l.scale * Math.PI : 0;
      gloss.tex2.value = g?.tex ?? BLACK;
      gloss.scale2.value = g?.scale ?? 0;
    }
  };
  let lampAt = 0;
  let light = 0;
  const toyLight = () => {
    light++;
    U.lamp.value = lampAt * LAMP_POWER[now];
    for (const p of PLACES) {
      const { drawn, lamp } = manifest.places[p], left = Math.max(drawn[now], READING * at[p].near);
      at[p].gain.value = TOY_GAIN[now] * (BASE_LIGHT[p]?.[now] ?? 1) * (1 + (left - 1) * U.drawn.value);
      at[p].lamp.value.fromArray(lamp).multiplyScalar(Math.PI * U.lamp.value);
    }
  };
  const near = (id: string | null, dt: number) => {
    const here: Place | null = !id ? null : /^(papers|desk)/.test(id) ? 'desk' : /^trophy/.test(id) ? 'shelf' : /^folder/.test(id) ? 'folder_box' : (KEEPSAKE_AT[id] ?? 'rug');
    let moved = false;
    for (const p of PLACES) {
      const to = p === here ? 1 : 0, was = at[p].near;
      at[p].near = to > was ? Math.min(to, was + dt / 700) : Math.max(to, was - dt / 700);
      moved ||= at[p].near !== was;
    }
    if (moved) toyLight();
  };
  /** a set of maps that comes later, onto the graphics card now and not in the middle of the change */
  const ready = (...sets: (typeof lightmaps)[]) => {
    for (const set of sets)
      for (const byMood of Object.values(set))
        for (const { tex } of Object.values(byMood)) {
          if (all.has(tex)) continue;
          tex.anisotropy = aniso;
          all.add(tex);
          gl.initTexture(tex);
        }
  };
  const dim = (mood: Mood) =>
    (dimming[mood] ??= (async () => {
      const of = (m: Record<string, MapEntry>) => Object.values(m).filter((e) => e.mood === mood);
      await Promise.all([maps(of(manifest.drawn.lightmaps), darkLight, true), maps(of(manifest.drawn.glossmaps), darkGloss, false)]);
      ready(darkLight, darkGloss);
      useDrawn();
    })().catch((e) => {
      delete dimming[mood]; // (tried again the next time)
      throw e;
    }));
  const setDrawn = (k: number) => {
    U.drawn.value = k;
    toyLight();
  };

  // ---- the ceiling light: what it adds
  let lamping: Promise<void> | null = null;
  const lamp = () =>
    (lamping ??= (async () => {
      const light: typeof lightmaps = {}, gloss: typeof glossmaps = {};
      await Promise.all([maps(Object.values(manifest.ceiling.lightmaps), light, true), maps(Object.values(manifest.ceiling.glossmaps), gloss, false)]);
      ready(light, gloss);
      for (const { mat, set, gloss: u } of lit) {
        const l = Object.values(light[set] ?? {})[0], g = mat.userData.pf_matte ? undefined : Object.values(gloss[set] ?? {})[0];
        u.lampTex.value = l?.tex ?? BLACK;
        u.lampScale.value = l ? l.scale * Math.PI : 0;
        u.lampGloss.value = g?.tex ?? BLACK;
        u.lampGlossScale.value = g?.scale ?? 0;
      }
    })().catch((e) => {
      lamping = null; // (tried again the next time)
      throw e;
    }));
  const setLamp = (k: number) => {
    lampAt = k;
    toyLight();
  };

  const setMood = (mood: Mood) => {
    for (const { mat, set, gloss } of lit) {
      const lm = lightmaps[set]?.[mood];
      mat.lightMap = lm?.tex ?? null;
      mat.lightMapIntensity = lm ? lm.scale * Math.PI : 1;
      // pf_matte (glTF extras): no sheen, e.g. the sign's painted name, which borrows the board's
      // light but must not take the cream board's gloss
      const gm = mat.userData.pf_matte ? undefined : glossmaps[set]?.[mood];
      gloss.tex.value = gm?.tex ?? BLACK;
      gloss.scale.value = gm?.scale ?? 0;
      mat.needsUpdate = true;
    }
    setIsland(mood);
    now = mood;
    useDrawn();
    const parent = root.parent;
    parent?.remove(root);
    captureRoom();
    parent?.add(root);
    for (const { mat } of lit) {
      mat.envMap = envTex;
      mat.needsUpdate = true;
    }
    toyLight();
    for (const mat of loose) {
      mat.envMap = envTex;
      mat.envMapIntensity = 1;
      mat.needsUpdate = true;
    }
    for (const { mat, intensity } of emissive) mat.emissiveIntensity = mood === 'daylight' ? 0 : intensity;
  };

  const dispose = () => {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      for (const m of ([] as THREE.Material[]).concat(mesh.material)) m.dispose();
    });
    for (const t of all) t.dispose();
    envTex?.dispose();
    cubeRT.dispose();
    pmrem.dispose();
    ktx2.dispose();
  };

  const agx = new AgxPass(await lutP);
  return { room: { root, groups, colliders, clips, pile: pileData, setMood, dim, setDrawn, lamp, setLamp, near, get light() { return light; }, dispose, stats: { bytes, pieces } }, agx };
}

/** Everything that only shows later (the toys out of the box, the glint and letter overlays) is
 *  drawn once, off screen, at load: its shaders compile and its textures reach the GPU now, not in
 *  the middle of the lid opening (a 117 ms stall at the first open, check 1; on the workbench, a
 *  stall as the toys first leave the box). `toyGroups`: the groups whose hidden toys to draw. */
export function warmUp(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, target: THREE.WebGLRenderTarget, room: LoadedRoom, toyGroups: string[]) {
  const hidden: THREE.Object3D[] = [];
  room.root.traverse((o) => {
    if (!o.visible && (o.userData.pfSweep || toyGroups.some((g) => room.groups.get(g) === o.parent))) hidden.push(o);
  });
  for (const o of hidden) o.visible = true;
  gl.setRenderTarget(target);
  gl.render(scene, camera);
  gl.setRenderTarget(null);
  for (const o of hidden) o.visible = false;
}
