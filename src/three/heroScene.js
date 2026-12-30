import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createDaylightEnvironment, getSoilTexture, getWaterFlowTexture } from './materials.js';
import { getModelInstance } from './assetLoader.js';

gsap.registerPlugin(ScrollTrigger);

// Choreographed camera waypoints across the 5-chapter storytelling track
const CAMERA_TRACK = [
  // 0: Wide golden vista — solar installation framed crisply right-of-center
  { pos: new THREE.Vector3(6.8, 3.1, 10.2), target: new THREE.Vector3(-0.7, 1.05, -0.35) },
  // 1: Energy Generation — low sweeping shot across angled PV glass & silver busbars
  { pos: new THREE.Vector3(-4.8, 2.35, 3.85), target: new THREE.Vector3(-1.95, 1.28, -0.8) },
  // 2: Energy to Water — gliding along DC conduit to MPPT controller & green motor
  { pos: new THREE.Vector3(1.1, 1.82, 3.7), target: new THREE.Vector3(1.55, 0.88, 0.35) },
  // 3: Water Flow — dramatic close shot of discharge pipe & splashing irrigation arc
  { pos: new THREE.Vector3(5.05, 1.25, 3.25), target: new THREE.Vector3(3.0, 0.54, 0.5) },
  // 4: Agricultural Impact — soaring pull-back revealing thriving irrigated Gujarat farm
  { pos: new THREE.Vector3(10.2, 5.6, 11.4), target: new THREE.Vector3(0.4, 0.75, -0.8) }
];

// Atmospheric sky dome with animated soft horizon clouds & crisp golden sun disc
function createAnimatedSkyDome(sunDirection) {
  const geo = new THREE.SphereGeometry(105, 36, 22);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#2d6da8') },
      midColor: { value: new THREE.Color('#b6d4e5') },
      horizonColor: { value: new THREE.Color('#f7e6bd') },
      sunDir: { value: sunDirection.clone().normalize() },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform float uTime;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.22, 0.9, h));

        // Subtle drifting high-altitude clouds
        if (vDir.y > 0.03) {
          vec2 uv = vDir.xz / (vDir.y + 0.22) * 1.4;
          float c1 = noise(uv + vec2(uTime * 0.012, uTime * 0.004));
          float c2 = noise(uv * 2.1 - vec2(uTime * 0.008, -uTime * 0.006));
          float cloud = smoothstep(0.54, 0.84, c1 * 0.65 + c2 * 0.35);
          cloud *= smoothstep(0.03, 0.22, vDir.y) * smoothstep(0.95, 0.45, vDir.y);
          col = mix(col, vec3(1.0, 0.97, 0.91), cloud * 0.45);
        }

        float sunAmt = max(dot(vDir, sunDir), 0.0);
        col += vec3(1.0, 0.82, 0.42) * pow(sunAmt, 12.0) * 0.45;
        col += vec3(1.0, 0.93, 0.72) * pow(sunAmt, 110.0) * 1.15;
        col += vec3(1.0, 0.98, 0.91) * smoothstep(0.996, 0.9985, sunAmt) * 2.0;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}

// Organic multi-blade row crop geometry (far richer than single cones)
function createCropClusterGeometry() {
  const positions = [];
  const normals = [];
  const blades = 5;
  for (let b = 0; b < blades; b++) {
    const angle = (b / blades) * Math.PI * 2 + (b % 2) * 0.25;
    const tilt = 0.22 + (b % 3) * 0.1;
    const height = 0.50 + (b % 2) * 0.14;
    const width = 0.11;

    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const perpX = -dirZ * width;
    const perpZ = dirX * width;

    const bx = dirX * 0.04;
    const bz = dirZ * 0.04;
    const tx = bx + dirX * tilt;
    const tz = bz + dirZ * tilt;

    // Two triangles per leaf blade
    const p0 = [bx - perpX, 0, bz - perpZ];
    const p1 = [bx + perpX, 0, bz + perpZ];
    const p2 = [tx, height, tz];

    positions.push(...p0, ...p1, ...p2);
    // Outward tilted normal
    const nx = dirX * 0.4;
    const ny = 0.9;
    const nz = dirZ * 0.4;
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

export async function initHeroScene({ canvas, quality, onStoryStep, onProgress, onContextLost }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality.antialias,
    powerPreference: 'high-performance',
    alpha: false
  });
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#dde4d8', 0.0145);

  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 200);
  // Start wide & slightly elevated for the opening GSAP swoop once assets mount
  camera.position.set(12.4, 6.2, 14.5);

  // Animated sky dome & PMREM environment
  const sunDirection = new THREE.Vector3(16, 10.5, -20).normalize();
  const skyDome = createAnimatedSkyDome(sunDirection);
  scene.add(skyDome);
  scene.environment = createDaylightEnvironment(renderer);

  // Warm Gujarat golden-hour lighting + natural sky/soil bounce
  const hemi = new THREE.HemisphereLight('#d6e8f6', '#56643c', 0.88);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight('#ffefd0', 0.2); // ramps up in intro timeline
  sunLight.position.copy(sunDirection).multiplyScalar(32);
  sunLight.castShadow = quality.shadows;
  if (quality.shadows) {
    sunLight.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
    sunLight.shadow.camera.near = 6;
    sunLight.shadow.camera.far = 70;
    const d = 15;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.00045;
    sunLight.shadow.normalBias = 0.025;
  }
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight('#8ec4df', 0.55);
  fillLight.position.set(-14, 7, 12);
  scene.add(fillLight);

  // ---- Agricultural Landscape & Distant Aravalli Hills ----
  const groundMat = new THREE.MeshStandardMaterial({
    color: '#637542',
    roughness: 0.95,
    metalness: 0.0
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(100, 56), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Compacted dirt farm access track leading past the installation
  const track = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 2.8),
    new THREE.MeshStandardMaterial({ color: '#9c8667', roughness: 0.96 })
  );
  track.rotation.x = -Math.PI / 2;
  track.position.set(-1.5, 0.015, -4.4);
  track.receiveShadow = true;
  scene.add(track);

  // Plowed fertile soil irrigation plot beside pump
  const soilMat = new THREE.MeshStandardMaterial({
    map: getSoilTexture(),
    roughness: 0.96,
    metalness: 0.0
  });
  const plot = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.08, 7.8), soilMat);
  plot.position.set(4.6, 0.02, -0.35);
  plot.receiveShadow = true;
  scene.add(plot);

  // Architectural concrete plinth pad under solar array + pump station
  const padMat = new THREE.MeshStandardMaterial({ color: '#c4c1b7', roughness: 0.9, metalness: 0.02 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.07, 4.7), padMat);
  pad.position.set(-0.4, 0.03, -0.35);
  pad.receiveShadow = true;
  scene.add(pad);

  // Distant rolling hills (Aravalli silhouette)
  const hillMat = new THREE.MeshStandardMaterial({ color: '#586e4c', roughness: 0.98, metalness: 0.0 });
  [
    { x: -38, z: -52, rx: 30, ry: 9.2, rz: 18 },
    { x: 8, z: -60, rx: 38, ry: 11.4, rz: 20 },
    { x: 48, z: -42, rx: 28, ry: 8.1, rz: 18 },
    { x: -58, z: -20, rx: 24, ry: 6.5, rz: 22 }
  ].forEach((h) => {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), hillMat);
    hill.scale.set(h.rx, h.ry, h.rz);
    hill.position.set(h.x, -2.0, h.z);
    scene.add(hill);
  });

  // Distant neem/banyan tree silhouettes along field perimeter (adds true rural scale!)
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4d3b2b', roughness: 0.95 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#33522b', roughness: 0.88 });
  [
    [-11.5, -9.5, 1.25],
    [-6.2, -13.5, 1.45],
    [1.8, -14.2, 1.15],
    [9.5, -11.8, 1.5],
    [14.2, -6.5, 1.1],
    [-14.5, -3.5, 1.05]
  ].forEach(([tx, tz, s]) => {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 2.1 * s, 7), trunkMat);
    trunk.position.y = 1.05 * s;
    trunk.castShadow = quality.shadows;
    tree.add(trunk);

    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45 * s, 1), canopyMat);
    c1.scale.set(1.25, 0.82, 1.15);
    c1.position.set(0, 2.6 * s, 0);
    c1.castShadow = quality.shadows;
    tree.add(c1);

    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 * s, 1), canopyMat);
    c2.position.set(0.75 * s, 2.25 * s, 0.35 * s);
    tree.add(c2);

    tree.position.set(tx, 0, tz);
    scene.add(tree);
  });

  // Subtle wooden/steel farm boundary fence posts behind the access track
  const postGeo = new THREE.CylinderGeometry(0.045, 0.055, 1.1, 6);
  const railGeo = new THREE.BoxGeometry(2.6, 0.045, 0.045);
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#6b563f', roughness: 0.9 });
  for (let fx = -10; fx <= 12; fx += 2.6) {
    const post = new THREE.Mesh(postGeo, fenceMat);
    post.position.set(fx, 0.55, -6.1);
    scene.add(post);
    if (fx < 11) {
      const r1 = new THREE.Mesh(railGeo, fenceMat);
      r1.position.set(fx + 1.3, 0.82, -6.1);
      scene.add(r1);
      const r2 = new THREE.Mesh(railGeo, fenceMat);
      r2.position.set(fx + 1.3, 0.45, -6.1);
      scene.add(r2);
    }
  }

  // ---- Organic InstancedMesh Multi-Blade Crop Field ----
  const cropCount = quality.cropCount;
  const leafGeo = createCropClusterGeometry();
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.78,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  const crops = new THREE.InstancedMesh(leafGeo, leafMat, cropCount);
  crops.castShadow = quality.shadows;
  crops.receiveShadow = true;

  const cropPalette = [
    new THREE.Color('#2d6e32'),
    new THREE.Color('#3b7e34'),
    new THREE.Color('#4a863a'),
    new THREE.Color('#295d2c')
  ];
  const cropMeta = [];
  const dummy = new THREE.Object3D();
  const cols = Math.ceil(Math.sqrt(cropCount * 1.45));
  const rows = Math.ceil(cropCount / cols);
  let idx = 0;
  for (let r = 0; r < rows && idx < cropCount; r++) {
    for (let c = 0; c < cols && idx < cropCount; c++) {
      const x = 4.15 + (c / Math.max(1, cols - 1)) * 6.5 + ((r % 2) * 0.14 - 0.07);
      const z = -3.45 + (r / Math.max(1, rows - 1)) * 6.35;
      const sc = 0.78 + ((idx * 37) % 10) * 0.048;
      const phase = (idx * 0.67) % (Math.PI * 2);
      cropMeta.push({ x, z, sc, phase });
      dummy.position.set(x, 0.055, z);
      dummy.scale.set(sc, sc * 1.05, sc);
      dummy.rotation.set(0, phase, 0);
      dummy.updateMatrix();
      crops.setMatrixAt(idx, dummy.matrix);
      crops.setColorAt(idx, cropPalette[idx % cropPalette.length]);
      idx++;
    }
  }
  crops.instanceMatrix.needsUpdate = true;
  if (crops.instanceColor) crops.instanceColor.needsUpdate = true;
  scene.add(crops);

  // ---- Stone Irrigation Sump Basin & Animated Flowing Water ----
  const basinRim = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.28, 1.5),
    new THREE.MeshStandardMaterial({ color: '#9c9586', roughness: 0.92 })
  );
  basinRim.position.set(3.25, 0.14, 0.52);
  basinRim.receiveShadow = true;
  basinRim.castShadow = quality.shadows;
  scene.add(basinRim);

  const waterTex = getWaterFlowTexture();
  waterTex.userData = { shared: true };
  const basinWaterMat = new THREE.MeshPhysicalMaterial({
    color: '#1e8fb5',
    map: waterTex,
    roughness: 0.1,
    metalness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.92
  });
  const basinWater = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.18), basinWaterMat);
  basinWater.rotation.x = -Math.PI / 2;
  basinWater.position.set(3.25, 0.285, 0.52);
  scene.add(basinWater);

  // Load real Sculta-built GLB assets in parallel FIRST before firing entrance animation!
  const [panelArr, pumpUnit, streetLight] = await Promise.all([
    getModelInstance('./models/solar-panel.glb', { castShadow: quality.shadows }),
    getModelInstance('./models/solar-pump.glb', { castShadow: quality.shadows }),
    getModelInstance('./models/street-light.glb', { castShadow: quality.shadows })
  ]);

  panelArr.position.set(-1.95, 0.065, -0.82);
  panelArr.rotation.y = 0.22;
  scene.add(panelArr);

  pumpUnit.position.set(1.68, 0.065, 0.35);
  scene.add(pumpUnit);

  streetLight.position.set(-5.4, 0.0, -3.5);
  streetLight.rotation.y = 0.6;
  scene.add(streetLight);

  // Measure EXACT world position of discharge_flange so pipeline meets pump seamlessly
  pumpUnit.updateMatrixWorld(true);
  const flangeWorld = new THREE.Vector3(2.26, 1.18, 0.35);
  pumpUnit.traverse((child) => {
    if (child.isMesh && child.name.toLowerCase().includes('discharge_flange')) {
      const fBox = new THREE.Box3().setFromObject(child);
      fBox.getCenter(flangeWorld);
    }
  });

  // Irrigation pipe extension connecting directly from measured flange to basin
  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(flangeWorld.x - 0.01, flangeWorld.y, flangeWorld.z),
    new THREE.Vector3(flangeWorld.x + 0.36, flangeWorld.y, flangeWorld.z + 0.04),
    new THREE.Vector3(flangeWorld.x + 0.54, flangeWorld.y - 0.18, flangeWorld.z + 0.1),
    new THREE.Vector3(flangeWorld.x + 0.64, 0.72, 0.50)
  ]);
  const pipeMesh = new THREE.Mesh(
    new THREE.TubeGeometry(pipeCurve, 24, 0.048, 14, false),
    new THREE.MeshStandardMaterial({ color: '#b4bcc2', metalness: 0.86, roughness: 0.26 })
  );
  pipeMesh.castShadow = quality.shadows;
  scene.add(pipeMesh);

  // Parabolic water jet pouring out of pipeline directly into basin
  const jetStart = new THREE.Vector3(flangeWorld.x + 0.64, 0.72, 0.50);
  const splashTarget = new THREE.Vector3(3.32, 0.29, 0.52);
  const streamCurve = new THREE.CatmullRomCurve3([
    jetStart,
    new THREE.Vector3(jetStart.x + 0.18, jetStart.y - 0.03, 0.51),
    new THREE.Vector3(splashTarget.x - 0.08, (jetStart.y + splashTarget.y) * 0.56, 0.52),
    splashTarget
  ]);
  const streamMat = new THREE.MeshPhysicalMaterial({
    color: '#7cdbf5',
    map: waterTex,
    roughness: 0.06,
    metalness: 0.0,
    transparent: true,
    opacity: 0.9,
    clearcoat: 1.0
  });
  const streamMesh = new THREE.Mesh(new THREE.TubeGeometry(streamCurve, 28, 0.046, 12, false), streamMat);
  scene.add(streamMesh);

  // Double concentric ripples on basin surface
  const rippleA = new THREE.Mesh(
    new THREE.RingGeometry(0.08, 0.16, 28),
    new THREE.MeshBasicMaterial({ color: '#e8fcff', transparent: true, opacity: 0.75 })
  );
  rippleA.rotation.x = -Math.PI / 2;
  rippleA.position.set(splashTarget.x, 0.296, splashTarget.z);
  scene.add(rippleA);

  const rippleB = new THREE.Mesh(
    new THREE.RingGeometry(0.08, 0.14, 28),
    new THREE.MeshBasicMaterial({ color: '#c8f5ff', transparent: true, opacity: 0.6 })
  );
  rippleB.rotation.x = -Math.PI / 2;
  rippleB.position.set(splashTarget.x, 0.297, splashTarget.z);
  scene.add(rippleB);

  // Instanced airborne water splash droplets bursting where the jet strikes the basin
  const dropCount = quality.tier === 'LOW' ? 12 : 28;
  const dropGeo = new THREE.SphereGeometry(0.022, 6, 6);
  const dropMat = new THREE.MeshBasicMaterial({ color: '#e6faff', transparent: true, opacity: 0.85 });
  const droplets = new THREE.InstancedMesh(dropGeo, dropMat, dropCount);
  const dropMeta = Array.from({ length: dropCount }, (_, i) => ({
    angle: (i / dropCount) * Math.PI * 2 + (i % 3) * 0.2,
    speed: 0.45 + (i % 5) * 0.14,
    height: 0.18 + (i % 4) * 0.09,
    offset: (i / dropCount)
  }));
  scene.add(droplets);

  // Conceptual DC power cable linking solar array conduit -> MPPT controller base (flush)
  const dcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.85, 0.14, -0.05),
    new THREE.Vector3(-0.45, 0.08, 0.24),
    new THREE.Vector3(0.68, 0.16, 0.34),
    new THREE.Vector3(1.12, 0.56, 0.08),
    new THREE.Vector3(1.12, 1.08, 0.05)
  ]);
  scene.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(dcCurve, 28, 0.02, 10, false),
      new THREE.MeshStandardMaterial({ color: '#1b211e', roughness: 0.72, metalness: 0.12 })
    )
  );

  // Travelling amber solar energy pulses along DC cable (2 spaced orbs)
  const pulseGeo = new THREE.SphereGeometry(0.048, 12, 12);
  const pulseMat = new THREE.MeshBasicMaterial({ color: '#F5B400' });
  const pulseOrb1 = new THREE.Mesh(pulseGeo, pulseMat);
  const pulseOrb2 = new THREE.Mesh(pulseGeo, pulseMat);
  scene.add(pulseOrb1, pulseOrb2);

  // Moving sunlight glint light that sweeps periodically over PV cells
  const glintLight = new THREE.PointLight('#fff0be', 0, 9);
  glintLight.position.set(-4.2, 2.75, -0.25);
  scene.add(glintLight);

  // Smooth scroll state & pointer parallax
  const state = {
    scrollProgress: 0,
    targetX: 0,
    targetY: 0,
    pointerX: 0,
    pointerY: 0,
    introProgress: quality.reduced ? 1 : 0,
    waterLevel: quality.reduced ? 1 : 0,
    visible: true
  };

  const lookTarget = CAMERA_TRACK[0].target.clone();
  const desiredPos = CAMERA_TRACK[0].pos.clone();
  const desiredTarget = CAMERA_TRACK[0].target.clone();
  const introStartPos = new THREE.Vector3(12.2, 6.0, 14.2);

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const aspect = w / h;
    camera.aspect = aspect;
    // Gentle FOV bump on portrait mobile so horizontal farm vista breathes WITHOUT flattening swoops!
    camera.fov = aspect < 0.95 ? Math.min(60, 42 + (0.95 - aspect) * 28) : 42;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();

  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement);

  const onPointerMove = (e) => {
    if (quality.isMobile || quality.reduced) return;
    state.pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
    state.pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  let rafId = null;
  const io = new IntersectionObserver(
    (entries) => {
      state.visible = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.02 }
  );
  io.observe(canvas.parentElement.parentElement);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (rafId) cancelAnimationFrame(rafId);
    onContextLost?.(e);
  });

  // Choreographed Hero Entrance Timeline — runs AFTER real GLB models mount so user ALWAYS sees it!
  if (!quality.reduced) {
    gsap.timeline()
      .to(sunLight, { intensity: 2.9, duration: 1.4, ease: 'power2.out' }, 0)
      .to(state, { introProgress: 1, duration: 1.9, ease: 'power3.out' }, 0)
      .to(glintLight, { intensity: 16, duration: 0.7, ease: 'power2.out' }, 0.35)
      .to(glintLight.position, { x: 0.6, duration: 1.8, ease: 'power2.inOut' }, 0.35)
      .to(glintLight, { intensity: 0, duration: 0.7 }, 1.65)
      .to(state, { waterLevel: 1, duration: 1.15, ease: 'power2.out' }, 0.55);
  } else {
    sunLight.intensity = 2.9;
  }

  // GSAP ScrollTrigger linking vertical scroll to coherent 3D camera journey
  let activeStep = -1;
  const trackEl = canvas.closest('.cinema-track');
  const st = ScrollTrigger.create({
    trigger: trackEl,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.65,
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
    skyDome.material.uniforms.uTime.value = t;

    // Sample interpolated scroll camera track
    const scaled = state.scrollProgress * (CAMERA_TRACK.length - 1);
    const i0 = Math.floor(scaled);
    const i1 = Math.min(CAMERA_TRACK.length - 1, i0 + 1);
    const f = scaled - i0;
    const smoothF = f * f * (3 - 2 * f);

    desiredPos.lerpVectors(CAMERA_TRACK[i0].pos, CAMERA_TRACK[i1].pos, smoothF);
    desiredTarget.lerpVectors(CAMERA_TRACK[i0].target, CAMERA_TRACK[i1].target, smoothF);

    // Blend dramatic opening swoop ONLY at the very start before scrolling
    if (state.introProgress < 1 && state.scrollProgress < 0.04) {
      desiredPos.lerpVectors(introStartPos, desiredPos, state.introProgress);
    }

    // Subtle living motion at rest (works on both desktop & mobile!)
    if (!quality.reduced) {
      const driftX = Math.sin(t * 0.42) * (quality.isMobile ? 0.35 : 0.24);
      const driftY = Math.cos(t * 0.33) * 0.1;
      desiredPos.x += driftX;
      desiredPos.y += driftY;

      if (!quality.isMobile) {
        state.targetX += (state.pointerX - state.targetX) * 0.06;
        state.targetY += (state.pointerY - state.targetY) * 0.06;
        desiredPos.x += state.targetX * 0.65;
        desiredPos.y -= state.targetY * 0.28;
      }

      // Gentle repeating sunlight sheen glide over solar panels every ~6s
      const sweepPhase = (t * 0.18) % 1;
      if (state.introProgress >= 1) {
        glintLight.position.x = -4.2 + sweepPhase * 5.2;
        glintLight.intensity = Math.sin(sweepPhase * Math.PI) * 9.0;
      }
    }

    camera.position.lerp(desiredPos, 0.085);
    lookTarget.lerp(desiredTarget, 0.085);
    camera.lookAt(lookTarget);

    // Animate water stream, double ripples & bursting splash droplets
    streamMesh.visible = state.waterLevel > 0.04;
    streamMesh.scale.set(1, 0.4 + 0.6 * state.waterLevel, 1);
    waterTex.offset.y -= 0.022 * (0.4 + state.waterLevel);
    waterTex.offset.x += 0.002;

    const r1 = (t * 1.15) % 1;
    const r2 = (t * 1.15 + 0.5) % 1;
    rippleA.scale.set(0.75 + r1 * 1.65, 0.75 + r1 * 1.65, 1);
    rippleA.material.opacity = (1 - r1) * 0.72 * state.waterLevel;
    rippleB.scale.set(0.75 + r2 * 1.65, 0.75 + r2 * 1.65, 1);
    rippleB.material.opacity = (1 - r2) * 0.55 * state.waterLevel;

    for (let i = 0; i < dropCount; i++) {
      const d = dropMeta[i];
      const life = (t * d.speed + d.offset) % 1;
      const dx = Math.cos(d.angle) * life * 0.34;
      const dz = Math.sin(d.angle) * life * 0.30;
      const dy = Math.sin(life * Math.PI) * d.height * state.waterLevel;
      const sc = (1 - life * 0.6) * state.waterLevel;
      dummy.position.set(splashTarget.x + dx, splashTarget.y + 0.02 + dy, splashTarget.z + dz);
      dummy.scale.setScalar(sc);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      droplets.setMatrixAt(i, dummy.matrix);
    }
    droplets.instanceMatrix.needsUpdate = true;

    // Travelling golden solar energy pulses along DC cable
    pulseOrb1.position.copy(dcCurve.getPoint((t * 0.36) % 1));
    pulseOrb2.position.copy(dcCurve.getPoint((t * 0.36 + 0.5) % 1));

    // Travelling breeze wave across organic row crops
    if (!quality.reduced) {
      for (let i = 0; i < cropMeta.length; i++) {
        const m = cropMeta[i];
        const wave = Math.sin(t * 1.5 + m.x * 0.65 + m.phase) * 0.085;
        dummy.position.set(m.x, 0.055, m.z);
        dummy.scale.set(m.sc, m.sc * 1.05, m.sc);
        dummy.rotation.set(wave, m.phase, wave * 0.55);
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
