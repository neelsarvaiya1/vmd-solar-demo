import * as THREE from 'three';
import { createDaylightEnvironment } from './materials.js';
import { getModelInstance } from './assetLoader.js';

// Single shared WebGL studio renderer for crisp product catalogue visuals, gallery concept renders,
// and live pump finder preview — keeps active WebGL contexts minimal across desktop & Android.

export function createStudioRenderer(quality) {
  const width = quality.isMobile ? 512 : 768;
  const height = quality.isMobile ? 384 : 576;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'default'
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.environment = createDaylightEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);

  scene.add(new THREE.HemisphereLight('#f2f7fc', '#6a7c5e', 1.1));
  const key = new THREE.DirectionalLight('#fff2d1', 2.45);
  key.position.set(5, 8, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#8ac4d8', 0.85);
  rim.position.set(-6, 4, -5);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(6, 40),
    new THREE.MeshStandardMaterial({ color: '#c8d1c5', roughness: 0.9, metalness: 0.0 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.005;
  scene.add(floor);

  const snapshotCache = new Map();

  async function renderSnapshot(modelUrl, options = {}) {
    const cacheKey = `${modelUrl}|${JSON.stringify(options)}`;
    if (snapshotCache.has(cacheKey)) return snapshotCache.get(cacheKey);

    const holder = new THREE.Group();
    const model = await getModelInstance(modelUrl, {
      castShadow: false,
      receiveShadow: false,
      panelTint: options.panelTint,
      motorColor: options.motorColor
    });
    holder.add(model);
    if (options.rotY) holder.rotation.y = options.rotY;

    // Fit camera cleanly to bounding sphere
    const box = new THREE.Box3().setFromObject(holder);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.5);
    const dist = maxDim * (options.zoom || 1.75);
    const elev = options.elev ?? 0.42;
    const yaw = options.camYaw ?? 0.65;

    scene.background = options.bg ? new THREE.Color(options.bg) : null;
    floor.visible = options.showFloor !== false;
    floor.material.color.set(options.floorColor || '#cfd8cc');

    camera.position.set(
      center.x + Math.sin(yaw) * dist,
      center.y + maxDim * elev,
      center.z + Math.cos(yaw) * dist
    );
    camera.lookAt(center);

    scene.add(holder);
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    scene.remove(holder);

    snapshotCache.set(cacheKey, dataUrl);
    return dataUrl;
  }

  return {
    renderSnapshot,
    dispose() {
      renderer.dispose();
    }
  };
}

// Lightweight live interactive canvas exclusively for the Smart Pump Finder card
export async function initFinderPreview({ canvas, quality, initialPump }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality.antialias,
    alpha: true,
    powerPreference: 'default'
  });
  renderer.setPixelRatio(Math.min(quality.pixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.environment = createDaylightEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(36, 1.4, 0.1, 40);
  camera.position.set(2.55, 1.65, 2.75);
  camera.lookAt(0, 0.72, 0);

  scene.add(new THREE.HemisphereLight('#ebf5fc', '#2a4a33', 1.1));
  const key = new THREE.DirectionalLight('#fff2d2', 2.4);
  key.position.set(4, 6, 5);
  scene.add(key);

  const model = await getModelInstance('./models/solar-pump.glb', { castShadow: false });
  scene.add(model);

  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.25, 0.08, 36),
    new THREE.MeshStandardMaterial({ color: '#1b472d', roughness: 0.65, metalness: 0.25 })
  );
  disc.position.y = -0.04;
  scene.add(disc);

  function updatePump(pump) {
    const s = 0.85 + (pump.motorScale - 0.88) * 0.65;
    model.scale.setScalar(s);
    const col = new THREE.Color(pump.motorColor);
    model.traverse((c) => {
      if (c.isMesh && (c.material?.name || '').toLowerCase().includes('pump_green')) {
        c.material.color.copy(col);
      }
    });
  }
  updatePump(initialPump);

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement);

  let visible = false;
  const io = new IntersectionObserver((e) => { visible = e[0]?.isIntersecting ?? false; }, { threshold: 0.05 });
  io.observe(canvas.parentElement);

  let rafId = null;
  function animate() {
    rafId = requestAnimationFrame(animate);
    if (!visible) return;
    if (!quality.reduced) model.rotation.y += 0.0055;
    renderer.render(scene, camera);
  }
  animate();

  return {
    updatePump,
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      renderer.dispose();
    }
  };
}
