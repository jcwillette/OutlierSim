import * as THREE from 'three';
import { lightScene } from './fieldView.ts';

/**
 * Compiles the shader programs a match needs while the menu is open.
 *
 * Three.js compiles a program the first time it draws a new combination of material kind and
 * features, shadow flags, instancing and lights. A match's first frame compiles ten of them: about
 * 450 ms on the test container's software GPU, a visible hitch on a laptop's, between the Play
 * click and the first picture. The renderer caches programs by those parameters across scenes, so
 * one draw of a tiny stand-in scene with the same light rig and one object per kind the field view
 * draws leaves them compiled (a program compiled for an object with a map, say, is a different
 * program, so each kind is here). The stand-in is kept, since disposing its materials would release
 * the programs again; it is a dozen tiny objects. The draw goes to one pixel of the canvas, behind
 * the menu, and is cleared: a render target would compile other variants (no tone mapping, another
 * output color space).
 */
let kept: THREE.Scene | null = null;

export function warmShaders(renderer: THREE.WebGLRenderer): void {
  if (kept) return;
  const scene = (kept = new THREE.Scene());
  const L = 16.5;
  const W = 8.2;
  lightScene(scene, L, W, 256);
  // In the sun's shadow frustum (laid out for the field) and in front of the camera.
  const at = new THREE.Vector3(L / 2, W / 2, 0.5);
  const add = (o: THREE.Object3D, cast = false, receive = false) => {
    o.position.copy(at);
    o.frustumCulled = false;
    o.castShadow = cast;
    o.receiveShadow = receive;
    scene.add(o);
  };
  const box = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  // Field elements are merged without uv (see `elementGeometry`).
  const bare = box.toNonIndexed();
  bare.deleteAttribute('uv');
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  add(new THREE.Mesh(bare, std({ roughness: 0.6, metalness: 0.1 })), true, true); // elements
  add(new THREE.Mesh(bare, std({ transparent: true, opacity: 0.35 })), true, true); // see-through ones
  add(new THREE.Mesh(box, std({ roughness: 0.95 })), false, true); // carpet
  add(new THREE.Mesh(box, std({ roughness: 1 }))); // surroundings, held pieces
  add(new THREE.Mesh(box, std({ transparent: true, opacity: 0.25 }))); // alliance walls
  add(new THREE.Mesh(box, std({ roughness: 0.8 })), true); // robots, station pieces
  const pieces = new THREE.InstancedMesh(box, std({ roughness: 0.5 }), 1);
  pieces.setMatrixAt(0, new THREE.Matrix4());
  add(pieces, true); // pieces (PieceBatch)
  const line = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0.1, 0, 0)]);
  add(new THREE.LineSegments(line, new THREE.LineBasicMaterial({ transparent: true, opacity: 0.6 }))); // outlines
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2;
  add(new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false }))); // labels
  add(new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x7cfc00, depthTest: false }))); // progress bars
  add(
    new THREE.Mesh(
      new THREE.RingGeometry(0.05, 0.06, 8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9 }),
    ),
  ); // player ring

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.up.set(0, 0, 1);
  camera.position.set(at.x, at.y - 3, at.z + 2);
  camera.lookAt(at);
  renderer.setScissorTest(true);
  renderer.setScissor(0, 0, 1, 1);
  // Twice: the shadow pass's depth programs are keyed by the light counts of the scene's previous
  // frame, so a scene's first frame uses one variant and every later frame another.
  renderer.render(scene, camera);
  renderer.render(scene, camera);
  renderer.setScissorTest(false);
  renderer.clear();
}
