// Reusable three.js GLB viewer with orbit controls, lighting, grid and animation playback.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export function createViewer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14161c);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 1000);
  camera.position.set(2, 1.5, 3);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  const grid = new THREE.GridHelper(10, 20, 0x3a4150, 0x252a34);
  scene.add(grid);
  const loader = new GLTFLoader();
  const clock = new THREE.Clock();
  let model = null, mixer = null, current = null, speed = 1, boxHelper = null;
  const api = { clips: [], scene, camera, renderer, controls, THREE };

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();
  renderer.setAnimationLoop(() => {
    if (mixer) mixer.update(clock.getDelta() * speed); else clock.getDelta();
    controls.update();
    renderer.render(scene, camera);
  });

  function clear() {
    if (model) scene.remove(model);
    if (boxHelper) scene.remove(boxHelper);
    model = mixer = current = boxHelper = null;
    api.clips = [];
  }

  api.load = (url) => new Promise((resolve, reject) => {
    clear();
    loader.load(url, (gltf) => {
      model = gltf.scene;
      scene.add(model);
      const box = new THREE.Box3().setFromObject(model);
      if (gltf.animations.length) {
        // Frame the whole motion range, not just the first pose.
        const probe = new THREE.AnimationMixer(model);
        for (const clip of gltf.animations) {
          const act = probe.clipAction(clip).play();
          for (let i = 0; i <= 16; i++) { act.time = clip.duration * i / 16; probe.update(0); model.updateMatrixWorld(true); box.union(new THREE.Box3().setFromObject(model)); }
          act.stop();
        }
        probe.stopAllAction(); probe.uncacheRoot(model);
        model.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.pose(); });
      }
      const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
      const radius = Math.max(size.length() / 2, 0.01);
      controls.target.copy(center);
      camera.position.copy(center).add(new THREE.Vector3(1, 0.6, 1.4).normalize().multiplyScalar(radius * 2.6));
      camera.near = radius / 100; camera.far = radius * 100; camera.updateProjectionMatrix();
      grid.position.y = box.min.y;
      let tris = 0, verts = 0; const mats = new Set(), tex = new Set();
      model.traverse((o) => {
        if (o.isMesh) {
          const g = o.geometry;
          verts += g.attributes.position.count;
          tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
          [].concat(o.material).forEach((m) => { mats.add(m); for (const k in m) if (m[k] && m[k].isTexture) tex.add(m[k]); });
        }
      });
      api.clips = gltf.animations;
      if (gltf.animations.length) mixer = new THREE.AnimationMixer(model);
      api.stats = { triangles: Math.round(tris), vertices: verts, materials: mats.size, textures: tex.size,
        animations: gltf.animations.length, size: [size.x, size.y, size.z].map((n) => +n.toFixed(3)) };
      resolve(api);
    }, undefined, reject);
  });

  api.play = (i, { loop = true } = {}) => {
    if (!mixer) return null;
    if (current) current.stop();
    current = mixer.clipAction(api.clips[i]);
    current.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    current.clampWhenFinished = !loop;
    current.reset().play();
    return current;
  };
  api.action = () => current;
  api.setSpeed = (s) => { speed = s; };
  api.setPaused = (p) => { if (current) current.paused = p; };
  api.setTime = (t) => { if (current) { current.paused = true; current.time = t; mixer.update(0); } };
  api.setGrid = (v) => { grid.visible = v; };
  api.setWireframe = (v) => model && model.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => { m.wireframe = v; }); });
  api.setBounds = (v) => {
    if (boxHelper) { scene.remove(boxHelper); boxHelper = null; }
    if (v && model) { boxHelper = new THREE.BoxHelper(model, 0x6ea8ff); scene.add(boxHelper); }
  };
  return api;
}
