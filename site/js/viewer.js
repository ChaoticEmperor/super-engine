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
  // Vertical grid (XY plane) for the front and back views, where the floor grid is edge-on.
  const gridXY = new THREE.GridHelper(10, 20, 0x3a4150, 0x252a34);
  gridXY.rotation.x = Math.PI / 2; gridXY.visible = false; scene.add(gridXY);
  let gridOn = true;
  const loader = new GLTFLoader();
  const clock = new THREE.Clock();
  let model = null, mixer = null, current = null, speed = 1, boxHelper = null;
  let quad = false, quadOrtho = false, bounds = null;
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  const VIEWS = [
    { name: 'Front', dir: [0, 0, 1], up: [0, 1, 0] },
    { name: 'Back', dir: [0, 0, -1], up: [0, 1, 0] },
    { name: 'Top', dir: [0, 1, 0], up: [0, 0, -1] },
    { name: 'Free', free: true },
  ];
  const labels = VIEWS.map((v) => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;pointer-events:none;color:#9aa3b2;font:600 12px system-ui;padding:4px 8px;background:#0f1115aa;border-radius:4px'; d.hidden = true; container.appendChild(d); return d; });
  const api = { clips: [], scene, camera, renderer, controls, THREE };

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();
  // Viewport rectangle (x, y from bottom-left, w, h) for quadrant i, with a 2px gap.
  function rect(i) {
    const W = container.clientWidth, H = container.clientHeight, w = W / 2, h = H / 2;
    const col = i % 2, row = Math.floor(i / 2);
    return [col * w + 1, (1 - row) * h + 1, w - 2, h - 2];
  }
  function orthoFor(v, aspect) {
    const sz = bounds.getSize(new THREE.Vector3()), c = bounds.getCenter(new THREE.Vector3());
    const [dx, dy, dz] = v.dir;
    const wd = dy ? sz.x : dz ? sz.x : sz.z, hd = dy ? sz.z : sz.y;   // extents seen across / up the screen
    let hh = Math.max(hd, wd / aspect) / 2 * 1.25 + 1e-4;
    ortho.left = -hh * aspect; ortho.right = hh * aspect; ortho.top = hh; ortho.bottom = -hh;
    const far = Math.max(sz.length(), 1) * 4;
    ortho.near = -far; ortho.far = far;
    ortho.position.copy(c).add(new THREE.Vector3(dx, dy, dz).multiplyScalar(far / 2));
    ortho.up.set(...v.up); ortho.lookAt(c); ortho.updateProjectionMatrix();
    return ortho;
  }
  const perspToOrtho = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  function render() {
    const W = container.clientWidth, H = container.clientHeight;
    if (!quad || !bounds) {
      renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
      renderer.render(scene, camera); labels.forEach((l) => { l.hidden = true; }); return;
    }
    renderer.setScissorTest(true);
    renderer.setClearColor(0x0f1115, 1); renderer.setScissor(0, 0, W, H); renderer.setViewport(0, 0, W, H); renderer.clear();
    VIEWS.forEach((v, i) => {
      const [x, y, w, h] = rect(i);
      renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h);
      let cam;
      if (v.free) {
        camera.aspect = w / h; camera.updateProjectionMatrix();
        if (quadOrtho) {   // orthographic version of the orbit camera
          const dist = camera.position.distanceTo(controls.target), hh = Math.tan(camera.fov * Math.PI / 360) * dist;
          perspToOrtho.left = -hh * camera.aspect; perspToOrtho.right = hh * camera.aspect; perspToOrtho.top = hh; perspToOrtho.bottom = -hh;
          perspToOrtho.near = -dist * 100; perspToOrtho.far = dist * 100; perspToOrtho.position.copy(camera.position);
          perspToOrtho.quaternion.copy(camera.quaternion); perspToOrtho.updateProjectionMatrix(); cam = perspToOrtho;
        } else cam = camera;
      } else cam = orthoFor(v, w / h);
      // Grids per view: floor grid for top/free, vertical grid for front/back.
      const vertical = !v.free && v.dir[2] !== 0;
      grid.visible = gridOn && !vertical; gridXY.visible = gridOn && vertical;
      if (vertical) { const c = bounds.getCenter(new THREE.Vector3()); gridXY.position.set(c.x, c.y, c.z); }
      scene.background = new THREE.Color(v.free ? 0x14161c : 0x181b22);
      renderer.render(scene, cam);
      const l = labels[i]; l.hidden = false; l.textContent = v.free ? (quadOrtho ? 'Orthographic' : 'Perspective') : v.name + ' (ortho)';
      l.style.left = (x + 6) + 'px'; l.style.top = (H - y - h + 6) + 'px';
    });
    gridXY.visible = false; grid.visible = gridOn;
    camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  // In quad mode only the free quadrant orbits; the others are fixed views.
  const dom = renderer.domElement;
  const inFree = (e) => { if (!quad) return true; const r = dom.getBoundingClientRect(); return e.clientX - r.left > r.width / 2 && e.clientY - r.top > r.height / 2; };
  dom.addEventListener('pointerdown', (e) => { controls.enabled = inFree(e); }, true);
  dom.addEventListener('wheel', (e) => { controls.enabled = inFree(e); }, true);
  renderer.setAnimationLoop(() => {
    if (mixer) mixer.update(clock.getDelta() * speed); else clock.getDelta();
    controls.update();
    if (quad && model) bounds = new THREE.Box3().setFromObject(model).union(animBounds || new THREE.Box3());
    render();
  });
  let animBounds = null;

  function clear() {
    if (model) scene.remove(model);
    if (boxHelper) scene.remove(boxHelper);
    model = mixer = current = boxHelper = bounds = animBounds = null;
    api.clips = [];
  }

  api.load = (url, onProgress) => new Promise((resolve, reject) => {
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
      // Fit the whole model in view for both portrait (phone) and landscape frames.
      resize();
      const vf = THREE.MathUtils.degToRad(camera.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
      const dist = radius / Math.sin(Math.min(vf, hf) / 2) * 1.15;
      camera.position.copy(center).add(new THREE.Vector3(1, 0.6, 1.4).normalize().multiplyScalar(dist));
      camera.near = radius / 100; camera.far = radius * 100; camera.updateProjectionMatrix();
      grid.position.y = box.min.y;
      for (const g of [grid, gridXY]) g.scale.setScalar(Math.max(1, Math.ceil(size.length() * 2 / 10)));
      animBounds = box.clone(); bounds = box.clone();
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
    }, (e) => { if (onProgress && e.lengthComputable) onProgress(e.loaded / e.total); }, reject);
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
  api.setQuad = (v) => { quad = v; if (!v) scene.background = new THREE.Color(0x14161c); resize(); };
  api.setQuadOrtho = (v) => { quadOrtho = v; };
  api.setAutoRotate = (v, sp = 1.2) => { controls.autoRotate = v; controls.autoRotateSpeed = sp; };
  api.setGrid = (v) => { gridOn = v; grid.visible = v; };
  api.setWireframe = (v) => model && model.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => { m.wireframe = v; }); });
  api.setBounds = (v) => {
    if (boxHelper) { scene.remove(boxHelper); boxHelper = null; }
    if (v && model) { boxHelper = new THREE.BoxHelper(model, 0x6ea8ff); scene.add(boxHelper); }
  };
  return api;
}
