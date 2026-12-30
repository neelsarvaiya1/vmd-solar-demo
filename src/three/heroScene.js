import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createDaylightEnvironment, createSkyDome, getSoilTexture, getWaterFlowTexture } from './materials.js';
import { getModelInstance } from './assetLoader.js';

gsap.registerPlugin(ScrollTrigger);

// Choreographed camera waypoints across the 5-chapter storytelling track
const CAMERA_TRACK = [
  // Chapter 0: The Sun — wide establishing vista framed to right of headline
  { pos: new THREE.Vector3(6.2, 3.35, 9.6), target: new THREE.Vector3(-1.4, 1.05, -0.3) },
  // Chapter 1: Energy Generation — sweeping close to tilted PV modules
  { pos: new THREE.Vector3(-4.6, 2.55, 3.65), target: new THREE.Vector3(-1.85, 1.25, -0.85) },
  // Chapter 2: Energy to Water — gliding across power cable to MPPT controller & motor
  { pos: new THREE.Vector3(1.15, 1.92, 3.55), target: new THREE.Vector3(1.65, 0.85, 0.35) },
  // Chapter 3: Water Flow — low dynamic framing of riser pipe & splashing water discharge
  { pos: new THREE.Vector3(4.95, 1.35, 3.4), target: new THREE.Vector3(2.95, 0.58, 0.45) },
  // Chapter 4: Agricultural Impact — soaring pull-back revealing irrigated Gujarat fields
  { pos: new THREE.Vector3(9.4, 5.4, 10.6), target: new THREE.Vector3(0.3, 0.8, -0.6) }
];

export async function initHeroScene({ canvas, quality, onStoryStep, onProgress }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality.antialias,
    powerPreference: 'high-performance',
    alpha: false
  });
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#dde6dc', 0.0175);

  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 180);
  camera.position.copy(CAMERA_TRACK[0].pos);

  // Sky & PMREM Environment
  const sunDirection = new THREE.Vector3(16, 11.5, -20).normalize();
  scene.add(createSkyDome(sunDirection));
  scene.environment = createDaylightEnvironment(renderer);

  // Warm sunlight + natural sky/field hemisphere bounce
  const hemi = new THREE.HemisphereLight('#d4e8f7', '#5a6e42', 0.92);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight('#fff2d2', 2.85);
  sunLight.position.copy(sunDirection).multiplyScalar(32);
  sunLight.castShadow = quality.shadows;
  if (quality.shadows) {
    sunLight.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
    sunLight.shadow.camera.near = 6;
    sunLight.shadow.camera.far = 70;
    const d = 14;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
  }
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight('#8ec4df', 0.55);
  fillLight.position.set(-14, 7, 12);
  scene.add(fillLight);

  // Soft glowing sun disc in sky for composition anchor
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 24, 24),
    new THREE.MeshBasicMaterial({ color: '#fff4cf' })
  );
  sunMesh.position.copy(sunDirection).multiplyScalar(78);
  scene.add(sunMesh);

  // ---- Agricultural Landscape & Distant Aravalli-inspired Hills ----
  const groundMat = new THREE.MeshStandardMaterial({
    color: '#6b7e48',
    roughness: 0.94,
    metalness: 0.0
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 48), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Plowed fertile soil irrigation plot beside pump
  const soilMat = new THREE.MeshStandardMaterial({
    map: getSoilTexture(),
    roughness: 0.96,
    metalness: 0.0
  });
  const plot = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.08, 7.6), soilMat);
  plot.position.set(4.5, 0.02, -0.35);
  plot.receiveShadow = true;
  scene.add(plot);

  // Concrete equipment pad under solar array + pump
  const padMat = new THREE.MeshStandardMaterial({ color: '#c8c4b8', roughness: 0.92, metalness: 0.0 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.06, 4.6), padMat);
  pad.position.set(-0.4, 0.025, -0.35);
  pad.receiveShadow = true;
  scene.add(pad);

  // Soft distant rolling hills around the horizon
  const hillMat = new THREE.MeshStandardMaterial({ color: '#5f7651', roughness: 0.98, metalness: 0.0 });
  const hillConfigs = [
    { x: -34, z: -48, rx: 28, ry: 8.5, rz: 16 },
    { x: 10, z: -56, rx: 34, ry: 10.2, rz: 18 },
    { x: 46, z: -40, rx: 24, ry: 7.4, rz: 16 },
    { x: -52, z: -22, rx: 20, ry: 6.2, rz: 20 }
  ];
  hillConfigs.forEach((h) => {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), hillMat);
    hill.scale.set(h.rx, h.ry, h.rz);
    hill.position.set(h.x, -1.8, h.z);
    scene.add(hill);
  });

  // ---- InstancedMesh Agricultural Crop Field (sways gently in breeze) ----
  const cropCount = quality.cropCount;
  const leafGeo = new THREE.ConeGeometry(0.16, 0.56, 5);
  leafGeo.translate(0, 0.28, 0);
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#2d7a36',
    roughness: 0.78,
    metalness: 0.0
  });
  const crops = new THREE.InstancedMesh(leafGeo, leafMat, cropCount);
  crops.castShadow = quality.shadows;
  crops.receiveShadow = true;

  const cropMeta = [];
  const dummy = new THREE.Object3D();
  const cols = Math.ceil(Math.sqrt(cropCount * 1.4));
  const rows = Math.ceil(cropCount / cols);
  let idx = 0;
  for (let r = 0; r < rows && idx < cropCount; r++) {
    for (let c = 0; c < cols && idx < cropCount; c++) {
      const x = 3.8 + (c / Math.max(1, cols - 1)) * 6.8 + ((r % 2) * 0.14 - 0.07);
      const z = -3.4 + (r / Math.max(1, rows - 1)) * 6.2;
      const sc = 0.78 + ((idx * 37) % 10) * 0.045;
      const phase = (idx * 0.73) % (Math.PI * 2);
      cropMeta.push({ x, z, sc, phase });
      dummy.position.set(x, 0.06, z);
      dummy.scale.set(sc, sc * 1.08, sc);
      dummy.rotation.set(0, phase, 0);
      dummy.updateMatrix();
      crops.setMatrixAt(idx, dummy.matrix);
      idx++;
    }
  }
  crops.instanceMatrix.needsUpdate = true;
  scene.add(crops);

  // Subtle earthen water basin & stone channel where water pours in
  const basinRim = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.24, 1.45),
    new THREE.MeshStandardMaterial({ color: '#9f998a', roughness: 0.92 })
  );
  basinRim.position.set(3.25, 0.12, 0.52);
  basinRim.receiveShadow = true;
  basinRim.castShadow = quality.shadows;
  scene.add(basinRim);

  const waterTex = getWaterFlowTexture();
  waterTex.userData = { shared: true };
  const basinWaterMat = new THREE.MeshPhysicalMaterial({
    color: '#2596b8',
    map: waterTex,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.9
  });
  const basinWater = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.12), basinWaterMat);
  basinWater.rotation.x = -Math.PI / 2;
  basinWater.position.set(3.25, 0.245, 0.52);
  scene.add(basinWater);

  // Irrigation pipeline extension from pump outlet to the basin
  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.26, 1.14, 0.35),
    new THREE.Vector3(2.58, 1.14, 0.38),
    new THREE.Vector3(2.74, 0.98, 0.44),
    new THREE.Vector3(2.84, 0.66, 0.50)
  ]);
  const pipeMesh = new THREE.Mesh(
    new THREE.TubeGeometry(pipeCurve, 24, 0.048, 14, false),
    new THREE.MeshStandardMaterial({ color: '#adb6bb', metalness: 0.85, roughness: 0.28 })
  );
  pipeMesh.castShadow = quality.shadows;
  scene.add(pipeMesh);

  // Animated parabolic water jet pouring out of pipeline into basin
  const streamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.84, 0.66, 0.50),
    new THREE.Vector3(3.06, 0.62, 0.51),
    new THREE.Vector3(3.22, 0.46, 0.52),
    new THREE.Vector3(3.30, 0.25, 0.52)
  ]);
  const streamMat = new THREE.MeshPhysicalMaterial({
    color: '#7cdbf5',
    map: waterTex,
    roughness: 0.08,
    metalness: 0.0,
    transparent: true,
    opacity: 0.88,
    clearcoat: 1.0
  });
  const streamMesh = new THREE.Mesh(new THREE.TubeGeometry(streamCurve, 28, 0.042, 12, false), streamMat);
  scene.add(streamMesh);

  // Splash foam ring on basin surface
  const splashMat = new THREE.MeshBasicMaterial({ color: '#e6fbff', transparent: true, opacity: 0.72 });
  const splashRing = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.22, 24), splashMat);
  splashRing.rotation.x = -Math.PI / 2;
  splashRing.position.set(3.30, 0.255, 0.52);
  scene.add(splashRing);

  // Conceptual DC power cable linking solar array conduit -> MPPT controller
  const dcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.85, 0.14, -0.05),
    new THREE.Vector3(-0.45, 0.06, 0.24),
    new THREE.Vector3(0.62, 0.12, 0.34),
    new THREE.Vector3(1.12, 0.92, 0.65)
  ]);
  const dcCable = new THREE.Mesh(
    new THREE.TubeGeometry(dcCurve, 28, 0.02, 10, false),
    new THREE.MeshStandardMaterial({ color: '#1b211e', roughness: 0.72, metalness: 0.12 })
  );
  scene.add(dcCable);

  // Soft travelling sunlight energy pulse along DC cable (subtle, restrained)
  const pulseOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 12, 12),
    new THREE.MeshBasicMaterial({ color: '#F5B400' })
  );
  scene.add(pulseOrb);

  // Load real Sculta-built GLB assets in parallel
  const [panelArr, pumpUnit, streetLight] = await Promise.all([
    getModelInstance('./models/solar-panel.glb', { castShadow: quality.shadows }),
    getModelInstance('./models/solar-pump.glb', { castShadow: quality.shadows }),
    getModelInstance('./models/street-light.glb', { castShadow: quality.shadows })
  ]);

  panelArr.position.set(-1.95, 0.055, -0.82);
  panelArr.rotation.y = 0.22;
  scene.add(panelArr);

  pumpUnit.position.set(1.68, 0.055, 0.35);
  scene.add(pumpUnit);

  streetLight.position.set(-5.2, 0.0, -3.4);
  streetLight.rotation.y = 0.6;
  scene.add(streetLight);

  // Subtle moving sunlight glint light that sweeps over PV cells during hero reveal
  const glintLight = new THREE.PointLight('#fff0be', 0, 8);
  glintLight.position.set(-4.0, 2.7, -0.2);
  scene.add(glintLight);

  // Smooth scroll state & pointer parallax
  const state = {
    scrollProgress: 0,
    targetX: 0,
    targetY: 0,
    pointerX: 0,
    pointerY: 0,
    heroIntroDone: false,
    waterLevel: quality.reduced ? 1 : 0,
    visible: true
  };

  const lookTarget = CAMERA_TRACK[0].target.clone();
  const desiredPos = CAMERA_TRACK[0].pos.clone();
  const desiredTarget = CAMERA_TRACK[0].target.clone();

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const aspect = w / h;
    camera.aspect = aspect;
    // Widen vertical FOV on portrait mobile screens so horizontal farm vista isn't cropped
    camera.fov = aspect < 1.0 ? Math.min(68, 42 + (1 - aspect) * 34) : 42;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();

  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement);

  // Pointer parallax (desktop only)
  const onPointerMove = (e) => {
    if (quality.isMobile || quality.reduced) return;
    state.pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
    state.pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  // Pause render loop when scrolled past hero track
  let rafId = null;
  const io = new IntersectionObserver(
    (entries) => {
      state.visible = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.02 }
  );
  io.observe(canvas.parentElement.parentElement);

  // Handle WebGL context loss gracefully
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (rafId) cancelAnimationFrame(rafId);
  });

  // Choreographed Hero Intro Timeline (short & crisp, never delays CTA)
  if (!quality.reduced) {
    gsap.timeline({
      onComplete: () => {
        state.heroIntroDone = true;
      }
    })
      .to(glintLight, { intensity: 14, duration: 0.7, ease: 'power2.out' }, 0.2)
      .to(glintLight.position, { x: 0.5, duration: 1.5, ease: 'power2.inOut' }, 0.2)
      .to(glintLight, { intensity: 0, duration: 0.6 }, 1.2)
      .to(state, { waterLevel: 1, duration: 1.1, ease: 'power2.out' }, 0.5);
  } else {
    state.heroIntroDone = true;
  }

  // GSAP ScrollTrigger linking vertical scroll to coherent 3D camera journey
  let activeStep = -1;
  const trackEl = canvas.closest('.cinema-track');
  const st = ScrollTrigger.create({
    trigger: trackEl,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.75,
    onUpdate: (self) => {
      state.scrollProgress = self.progress;
      onProgress?.(self.progress);

      const step = Math.min(4, Math.floor(self.progress * 5));
      if (step !== activeStep) {
        activeStep = step;
        onStoryStep?.(step, self.progress);
      }
    }
  });

  const clock = new THREE.Clock();
  function animate() {
    rafId = requestAnimationFrame(animate);
    if (!state.visible) return;

    const t = clock.getElapsedTime();

    // Sample interpolated camera track from scroll progress
    const scaled = state.scrollProgress * (CAMERA_TRACK.length - 1);
    const i0 = Math.floor(scaled);
    const i1 = Math.min(CAMERA_TRACK.length - 1, i0 + 1);
    const f = scaled - i0;
    const smoothF = f * f * (3 - 2 * f);

    desiredPos.lerpVectors(CAMERA_TRACK[i0].pos, CAMERA_TRACK[i1].pos, smoothF);
    desiredTarget.lerpVectors(CAMERA_TRACK[i0].target, CAMERA_TRACK[i1].target, smoothF);

    // Pull camera back & center slightly on portrait screens so array + pump + water fit cleanly
    if (camera.aspect < 0.95) {
      const pull = THREE.MathUtils.clamp(1.0 + (0.95 - camera.aspect) * 0.72, 1.0, 1.48);
      desiredTarget.x = THREE.MathUtils.lerp(desiredTarget.x, 0.35, 0.65);
      desiredPos.sub(desiredTarget).multiplyScalar(pull).add(desiredTarget);
      desiredPos.y += (pull - 1) * 0.85;
    }

    // Subtle pointer parallax or gentle auto drift on touch devices
    if (!quality.reduced) {
      if (quality.isMobile) {
        desiredPos.x += Math.sin(t * 0.35) * 0.22;
        desiredPos.y += Math.cos(t * 0.28) * 0.08;
      } else {
        state.targetX += (state.pointerX - state.targetX) * 0.06;
        state.targetY += (state.pointerY - state.targetY) * 0.06;
        desiredPos.x += state.targetX * 0.55;
        desiredPos.y -= state.targetY * 0.24;
      }
    }

    camera.position.lerp(desiredPos, 0.08);
    lookTarget.lerp(desiredTarget, 0.08);
    camera.lookAt(lookTarget);

    // Animate water stream & basin ripple
    streamMesh.visible = state.waterLevel > 0.05;
    streamMesh.scale.setScalar(0.5 + 0.5 * state.waterLevel);
    waterTex.offset.y -= 0.018 * (0.4 + state.waterLevel);
    waterTex.offset.x += 0.002;
    const s = 0.75 + ((t * 1.1) % 1) * 1.35;
    splashRing.scale.set(s, s, 1);
    splashMat.opacity = (1 - ((t * 1.1) % 1)) * 0.65 * state.waterLevel;

    // Travelling golden solar energy pulse along DC cable
    const pT = (t * 0.38) % 1;
    pulseOrb.position.copy(dcCurve.getPoint(pT));

    // Gentle crop breeze animation
    if (!quality.reduced) {
      for (let i = 0; i < cropMeta.length; i++) {
        const m = cropMeta[i];
        dummy.position.set(m.x, 0.06, m.z);
        dummy.scale.set(m.sc, m.sc * 1.08, m.sc);
        dummy.rotation.set(Math.sin(t * 1.35 + m.phase) * 0.055, m.phase, Math.cos(t * 1.1 + m.phase) * 0.04);
        dummy.updateMatrix();
        crops.setMatrixAt(i, dummy.matrix);
      }
      crops.instanceMatrix.needsUpdate = true;
    }

    renderer.render(scene, camera);
  }
  animate();

  return {
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      st.kill();
      window.removeEventListener('pointermove', onPointerMove);
      renderer.dispose();
    }
  };
}
