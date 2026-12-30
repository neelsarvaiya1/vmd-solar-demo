import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createDaylightEnvironment, getWaterFlowTexture } from './materials.js';
import { getModelInstance } from './assetLoader.js';
import { SHOWCASE_HOTSPOTS } from '../data/products.js';

const VIEW_PRESETS = {
  hero: { pos: [5.6, 3.25, 6.8], target: [0.0, 0.95, 0.0] },
  panels: { pos: [-3.6, 2.55, 3.6], target: [-1.45, 1.25, -0.55] },
  pump: { pos: [2.75, 1.45, 2.85], target: [1.35, 0.65, 0.35] },
  pipe: { pos: [3.2, 1.75, 2.45], target: [1.85, 0.95, 0.35] }
};

export async function initShowcaseScene({ canvas, hotspotLayer, quality, initialPump, onHotspotSelect, t }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality.antialias,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.environment = createDaylightEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(38, 4 / 3, 0.1, 80);
  camera.position.set(...VIEW_PRESETS.hero.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  // Disable wheel zoom so normal page scrolling never gets trapped inside the 3D viewport
  controls.enableZoom = false;
  controls.minDistance = 2.1;
  controls.maxDistance = 13.5;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.target.set(...VIEW_PRESETS.hero.target);

  // Studio-meets-outdoor lighting
  scene.add(new THREE.HemisphereLight('#ebf4fa', '#6f8064', 1.05));
  const key = new THREE.DirectionalLight('#fff4d8', 2.4);
  key.position.set(6, 9, 7);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
    key.shadow.camera.left = -6;
    key.shadow.camera.right = 6;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    key.shadow.bias = -0.0005;
  }
  scene.add(key);

  const rim = new THREE.DirectionalLight('#8ac4d8', 0.75);
  rim.position.set(-7, 4, -5);
  scene.add(rim);

  // Clean architectural display plinth disc
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(4.6, 4.85, 0.18, 48),
    new THREE.MeshStandardMaterial({ color: '#d7dfd4', roughness: 0.85, metalness: 0.04 })
  );
  plinth.position.y = -0.09;
  plinth.receiveShadow = true;
  scene.add(plinth);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(4.62, 0.025, 10, 64),
    new THREE.MeshStandardMaterial({ color: '#1B7F3B', roughness: 0.35, metalness: 0.4 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.005;
  scene.add(ring);

  // Load real modular Sculta GLB assets so Sample Pump A/B/C/D display true 2, 4, 6, and 8 physical panels!
  const assembly = new THREE.Group();
  scene.add(assembly);

  const [panel2, panel4, wing2, wing4, pumpUnit] = await Promise.all([
    getModelInstance('./models/solar-panel-2.glb', { castShadow: quality.shadows }),
    getModelInstance('./models/solar-panel.glb', { castShadow: quality.shadows }),
    getModelInstance('./models/solar-panel-2.glb', { castShadow: quality.shadows }),
    getModelInstance('./models/solar-panel.glb', { castShadow: quality.shadows }),
    getModelInstance('./models/solar-pump.glb', { castShadow: quality.shadows })
  ]);

  const arrayGroup = new THREE.Group();
  arrayGroup.position.set(-1.35, 0, -0.45);
  arrayGroup.rotation.y = 0.18;
  assembly.add(arrayGroup);

  // 2-panel base (Pump A)
  panel2.scale.setScalar(0.82);
  arrayGroup.add(panel2);

  // 4-panel base (Pump B, C, D)
  panel4.scale.setScalar(0.76);
  arrayGroup.add(panel4);

  // Flanking 2-panel rear row (adds +2 = 6 total for Pump C)
  wing2.scale.setScalar(0.76);
  wing2.position.set(0, 0, -1.78);
  arrayGroup.add(wing2);

  // Flanking 4-panel rear row (adds +4 = 8 total for Pump D)
  wing4.scale.setScalar(0.76);
  wing4.position.set(0, 0, -1.78);
  arrayGroup.add(wing4);

  pumpUnit.position.set(1.45, 0, 0.45);
  assembly.add(pumpUnit);

  // Measure EXACT local coordinate of discharge_flange inside pumpUnit so water stream NEVER floats!
  pumpUnit.updateMatrixWorld(true);
  const flangeAnchor = new THREE.Vector3(0.58, 1.15, 0.0);
  let flangeMesh = null;
  pumpUnit.traverse((child) => {
    if (child.isMesh && child.name.toLowerCase().includes('discharge_flange')) {
      flangeMesh = child;
    }
  });
  if (flangeMesh) {
    const fBox = new THREE.Box3().setFromObject(flangeMesh);
    const fCenter = new THREE.Vector3();
    fBox.getCenter(fCenter);
    flangeAnchor.copy(pumpUnit.worldToLocal(fCenter));
  }

  // Water jet lives INSIDE pumpUnit so it scales & tracks the brass flange seamlessly for A/B/C/D
  const waterTex = getWaterFlowTexture();
  waterTex.userData = { shared: true };
  const jetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(flangeAnchor.x - 0.01, flangeAnchor.y, flangeAnchor.z),
    new THREE.Vector3(flangeAnchor.x + 0.34, flangeAnchor.y - 0.06, flangeAnchor.z),
    new THREE.Vector3(flangeAnchor.x + 0.64, flangeAnchor.y * 0.52, flangeAnchor.z),
    new THREE.Vector3(flangeAnchor.x + 0.80, 0.04, flangeAnchor.z)
  ]);
  const jetMat = new THREE.MeshPhysicalMaterial({
    color: '#63d3f2',
    map: waterTex,
    roughness: 0.08,
    transparent: true,
    opacity: 0.9,
    clearcoat: 1.0
  });
  const jetMesh = new THREE.Mesh(new THREE.TubeGeometry(jetCurve, 26, 0.042, 12, false), jetMat);
  pumpUnit.add(jetMesh);

  // Small water puddle disc right beneath splash landing point inside pumpUnit
  const puddle = new THREE.Mesh(
    new THREE.CircleGeometry(0.28, 24),
    new THREE.MeshBasicMaterial({ color: '#4cb9d9', transparent: true, opacity: 0.55 })
  );
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(flangeAnchor.x + 0.80, 0.012, flangeAnchor.z);
  pumpUnit.add(puddle);

  // Connecting power cable
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.35, 0.08, 0.08),
    new THREE.Vector3(-0.08, 0.04, 0.28),
    new THREE.Vector3(0.84, 0.08, 0.52),
    new THREE.Vector3(0.92, 0.82, 0.72)
  ]);
  assembly.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(cableCurve, 20, 0.018, 8, false),
      new THREE.MeshStandardMaterial({ color: '#1f2622', roughness: 0.7 })
    )
  );

  // Create interactive DOM hotspot pins projected accurately from 3D world positions
  const hotspotBtns = SHOWCASE_HOTSPOTS.map((hs, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hotspot-dot';
    btn.textContent = String(index + 1);
    btn.dataset.hotspotId = hs.id;
    btn.setAttribute('data-i18n-aria', hs.titleKey);
    btn.setAttribute('aria-label', t ? t(hs.titleKey) : hs.titleKey);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      hotspotBtns.forEach((b) => b.btn.classList.toggle('is-active', b.btn === btn));
      onHotspotSelect?.(hs);
    });
    hotspotLayer.appendChild(btn);
    return { hs, btn, worldPos: new THREE.Vector3(...hs.position) };
  });

  // Apply real panel count (2 / 4 / 6 / 8) + material tint & pump scale for Sample Pump A/B/C/D
  function applyPumpConfig(pump, animate = true) {
    const count = pump.panelsCount;
    panel2.visible = count === 2;
    panel4.visible = count >= 4;
    wing2.visible = count === 6;
    wing4.visible = count >= 8;

    const sMot = pump.motorScale;
    if (animate) {
      gsap.to(pumpUnit.scale, { x: sMot, y: sMot, z: sMot, duration: 0.55, ease: 'power3.out' });
    } else {
      pumpUnit.scale.setScalar(sMot);
    }

    const panelTint = new THREE.Color(pump.panelTint).lerp(new THREE.Color('#ffffff'), 0.45);
    arrayGroup.traverse((c) => {
      if (c.isMesh && (c.material?.name || '').toLowerCase().includes('pv_glass')) {
        c.material.color.copy(panelTint);
      }
    });

    const motCol = new THREE.Color(pump.motorColor);
    pumpUnit.traverse((c) => {
      if (c.isMesh && (c.material?.name || '').toLowerCase().includes('pump_green')) {
        c.material.color.copy(motCol);
      }
    });

    flowSpeed = 0.016 * pump.flowStrength;
  }

  let flowSpeed = 0.016;
  applyPumpConfig(initialPump, false);

  function goToView(name) {
    const preset = VIEW_PRESETS[name] || VIEW_PRESETS.hero;
    gsap.to(camera.position, {
      x: preset.pos[0],
      y: preset.pos[1],
      z: preset.pos[2],
      duration: 0.9,
      ease: 'power3.inOut'
    });
    gsap.to(controls.target, {
      x: preset.target[0],
      y: preset.target[1],
      z: preset.target[2],
      duration: 0.9,
      ease: 'power3.inOut'
    });
  }

  function zoomBy(factor) {
    const dir = new THREE.Vector3().subVectors(camera.position, controls.target);
    const nextLen = Math.max(controls.minDistance, Math.min(controls.maxDistance, dir.length() * factor));
    dir.setLength(nextLen);
    gsap.to(camera.position, {
      x: controls.target.x + dir.x,
      y: controls.target.y + dir.y,
      z: controls.target.z + dir.z,
      duration: 0.4,
      ease: 'power2.out'
    });
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const aspect = w / h;
    camera.aspect = aspect;
    camera.fov = aspect < 1.15 ? Math.min(58, 38 + (1.15 - aspect) * 34) : 38;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement);

  let visible = false;
  const io = new IntersectionObserver(
    (entries) => {
      visible = entries[0]?.isIntersecting ?? false;
    },
    { threshold: 0.02 }
  );
  io.observe(canvas.parentElement);

  let rafId = null;
  const proj = new THREE.Vector3();

  function animate() {
    rafId = requestAnimationFrame(animate);
    if (!visible) return;

    controls.update();
    waterTex.offset.y -= flowSpeed;

    // Project 3D hotspots to 2D overlay coordinates
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    hotspotBtns.forEach(({ btn, worldPos }) => {
      proj.copy(worldPos).project(camera);
      const x = (proj.x * 0.5 + 0.5) * w;
      const y = (-proj.y * 0.5 + 0.5) * h;
      const inFront = proj.z < 1 && x > 18 && x < w - 18 && y > 18 && y < h - 18;
      btn.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      btn.style.opacity = inFront ? '1' : '0';
      btn.style.pointerEvents = inFront ? 'auto' : 'none';
    });

    renderer.render(scene, camera);
  }
  animate();

  return {
    applyPumpConfig,
    goToView,
    zoomBy,
    clearActiveHotspot() {
      hotspotBtns.forEach((b) => b.btn.classList.remove('is-active'));
    },
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      controls.dispose();
      renderer.dispose();
    }
  };
}
