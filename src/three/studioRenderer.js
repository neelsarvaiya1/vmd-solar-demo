import * as THREE from 'three';
import { createDaylightEnvironment } from './materials.js';
import { getModelInstance } from './assetLoader.js';

// Shared WebGL studio renderer with architectural soft contact shadow plane
// Inspired by SPAN.io / Polestar studio hardware photography.

function createContactShadowTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(10, 18, 12, 0.34)');
  grad.addColorStop(0.55, 'rgba(10, 18, 12, 0.12)');
  grad.addColorStop(1, 'rgba(10, 18, 12, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStudioRenderer(quality) {
  const width = quality.isMobile ? 560 : 840;
  const height = quality.isMobile ? 420 : 630;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'default'
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.environment = createDaylightEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);

  scene.add(new THREE.HemisphereLight('#f5f7f8', '#525b54', 1.05));
  const key = new THREE.DirectionalLight('#fff5de', 2.65);
  key.position.set(5.5, 8.5, 6.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#9bc8dc', 0.9);
  rim.position.set(-6.5, 4.2, -5.0);
  scene.add(rim);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.004;
  scene.add(shadowPlane);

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

    const box = new THREE.Box3().setFromObject(holder);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.5);
    const dist = maxDim * (options.zoom || 1.68);
    const elev = options.elev ?? 0.36;
    const yaw = options.camYaw ?? 0.64;

    scene.background = options.bg ? new THREE.Color(options.bg) : null;
    shadowPlane.scale.set(Math.max(size.x, 0.8) * 1.38, Math.max(size.z, 0.8) * 1.38, 1);
    shadowPlane.position.set(center.x, 0.004, center.z);
    shadowPlane.material.opacity = options.shadowOpacity ?? 0.85;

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

// Live turntable 3D preview inside Smart Pump Finder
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

  const camera = new THREE.PerspectiveCamera(35, 1.4, 0.1, 40);
  camera.position.set(2.55, 1.55, 2.85);
  camera.lookAt(0, 0.72, 0);

  scene.add(new THREE.HemisphereLight('#eef5f9', '#1e2c22', 1.15));
  const key = new THREE.DirectionalLight('#fff2d2', 2.5);
  key.position.set(4, 6, 5);
  scene.add(key);

  const model = await getModelInstance('./models/solar-pump.glb', { castShadow: false });
  scene.add(model);

  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.18, 0.04, 48),
    new THREE.MeshStandardMaterial({ color: '#1b2620', roughness: 0.62, metalness: 0.35 })
  );
  disc.position.y = -0.02;
  scene.add(disc);

  function updatePump(pump) {
    const s = 0.86 + (pump.motorScale - 0.88) * 0.62;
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
