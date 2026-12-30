import * as THREE from 'three';

let cachedPvTex = null;
let cachedWaterTex = null;
let cachedSoilTex = null;

export function getPvCellTexture() {
  if (cachedPvTex) return cachedPvTex;
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  // Deep monocrystalline navy-indigo silicon base
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#071833');
  grad.addColorStop(0.5, '#0c2752');
  grad.addColorStop(1, '#06142a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const cols = 6;
  const rows = 10;
  const cw = size / cols;
  const ch = size / rows;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = x * cw;
      const py = y * ch;
      // Subtle per-cell luminance variation for realism
      const shade = 12 + ((x * 7 + y * 13) % 9);
      ctx.fillStyle = `rgba(38, 92, 168, ${(shade / 100).toFixed(2)})`;
      ctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);

      // Fine horizontal collector fingers
      ctx.fillStyle = 'rgba(205, 224, 245, 0.22)';
      for (let f = 1; f < 6; f++) {
        ctx.fillRect(px + 2, py + (ch / 6) * f, cw - 4, 1);
      }

      // Main silver vertical busbars
      ctx.fillStyle = 'rgba(220, 232, 246, 0.62)';
      ctx.fillRect(px + cw * 0.28, py + 1, 2, ch - 2);
      ctx.fillRect(px + cw * 0.72, py + 1, 2, ch - 2);
    }
  }

  // White backsheet cell gaps
  ctx.strokeStyle = 'rgba(230, 236, 242, 0.85)';
  ctx.lineWidth = 2.5;
  for (let x = 0; x <= cols; x++) {
    ctx.beginPath();
    ctx.moveTo(x * cw, 0);
    ctx.lineTo(x * cw, size);
    ctx.stroke();
  }
  for (let y = 0; y <= rows; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * ch);
    ctx.lineTo(size, y * ch);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  cachedPvTex = tex;
  return tex;
}

export function getWaterFlowTexture() {
  if (cachedWaterTex) return cachedWaterTex;
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#38a7c7';
  ctx.fillRect(0, 0, w, h);

  // Flowing white/cyan streaks
  for (let i = 0; i < 90; i++) {
    const x = (i * 47) % w;
    const y = (i * 83) % h;
    const len = 36 + (i % 55);
    const alpha = 0.14 + (i % 6) * 0.06;
    ctx.fillStyle = `rgba(228, 250, 255, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + (i % 4), len * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  cachedWaterTex = tex;
  return tex;
}

export function getSoilTexture() {
  if (cachedSoilTex) return cachedSoilTex;
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#6f5c41';
  ctx.fillRect(0, 0, size, size);

  // Subtle plowed furrow bands
  for (let y = 0; y < size; y += 16) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 16);
    grad.addColorStop(0, 'rgba(62, 49, 32, 0.45)');
    grad.addColorStop(0.5, 'rgba(138, 114, 78, 0.35)');
    grad.addColorStop(1, 'rgba(54, 42, 28, 0.45)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, size, 16);
  }

  // Organic soil grain
  for (let i = 0; i < 1800; i++) {
    const x = (i * 173) % size;
    const y = (i * 293) % size;
    const r = 1 + (i % 3);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 74, 49, 0.22)' : 'rgba(155, 134, 96, 0.18)';
    ctx.fillRect(x, y, r, r);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  cachedSoilTex = tex;
  return tex;
}

// Create a procedural golden-daylight sky PMREM environment (zero external HDR downloads)
export function createDaylightEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(30, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      topColor: { value: new THREE.Color('#3b79b8') },
      midColor: { value: new THREE.Color('#cfe1ea') },
      horizonColor: { value: new THREE.Color('#f7e8c4') },
      groundColor: { value: new THREE.Color('#4a5f3b') },
      sunDir: { value: new THREE.Vector3(0.55, 0.42, -0.72).normalize() }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 groundColor;
      uniform vec3 sunDir;
      varying vec3 vWorldPos;
      void main() {
        float h = vWorldPos.y;
        vec3 col;
        if (h >= 0.0) {
          col = mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
          col = mix(col, topColor, smoothstep(0.22, 0.85, h));
        } else {
          col = mix(horizonColor, groundColor, smoothstep(0.0, -0.25, h));
        }
        float sunAmt = max(dot(vWorldPos, sunDir), 0.0);
        col += vec3(1.0, 0.88, 0.56) * pow(sunAmt, 36.0) * 1.4;
        col += vec3(1.0, 0.96, 0.85) * pow(sunAmt, 240.0) * 2.8;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  envScene.add(new THREE.Mesh(geo, mat));

  const envRT = pmrem.fromScene(envScene, 0.04);
  geo.dispose();
  mat.dispose();
  pmrem.dispose();
  return envRT.texture;
}

// Upgrade Sculta GLB materials to richer Three.js PBR / MeshPhysicalMaterial
export function enhanceModelMaterials(root, options = {}) {
  const pvTex = getPvCellTexture();
  const castShadow = options.castShadow !== false;
  const receiveShadow = options.receiveShadow !== false;

  root.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = castShadow;
    child.receiveShadow = receiveShadow;

    const orig = child.material;
    if (!orig) return;
    const matName = (orig.name || '').toLowerCase();

    if (matName.includes('pv_glass')) {
      const tint = options.panelTint ? new THREE.Color(options.panelTint) : new THREE.Color('#13305e');
      child.material = new THREE.MeshPhysicalMaterial({
        name: orig.name,
        color: tint.lerp(new THREE.Color('#ffffff'), 0.48),
        map: pvTex,
        metalness: 0.35,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        reflectivity: 0.9
      });
    } else if (matName.includes('vac_glass')) {
      child.material = new THREE.MeshPhysicalMaterial({
        name: orig.name,
        color: new THREE.Color('#cbe7f5'),
        metalness: 0.05,
        roughness: 0.06,
        transparent: true,
        opacity: 0.46,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05
      });
    } else if (matName.includes('pump_green') && options.motorColor) {
      const m = orig.clone();
      m.color = new THREE.Color(options.motorColor);
      m.metalness = 0.58;
      m.roughness = 0.28;
      child.material = m;
    } else if (matName.includes('stainless') || matName.includes('brass') || matName.includes('copper')) {
      const m = orig.clone();
      m.envMapIntensity = 1.35;
      child.material = m;
    } else if (matName.includes('led_warm')) {
      const m = orig.clone();
      m.emissive = new THREE.Color('#ffd366');
      m.emissiveIntensity = 1.8;
      child.material = m;
    } else if (matName.includes('ctrl_screen') || matName.includes('led_green')) {
      const m = orig.clone();
      m.emissiveIntensity = 1.25;
      child.material = m;
    }
  });
}

export function createSkyDome(sunDirection) {
  const geo = new THREE.SphereGeometry(95, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#3d7ec1') },
      midColor: { value: new THREE.Color('#bfd8e5') },
      horizonColor: { value: new THREE.Color('#f7ecd1') },
      sunDir: { value: sunDirection.clone().normalize() }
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
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.24, 0.9, h));

        float sunAmt = max(dot(vDir, sunDir), 0.0);
        col += vec3(1.0, 0.85, 0.45) * pow(sunAmt, 14.0) * 0.42;
        col += vec3(1.0, 0.93, 0.72) * pow(sunAmt, 120.0) * 1.1;
        col += vec3(1.0, 0.98, 0.90) * smoothstep(0.9965, 0.9985, sunAmt) * 1.8;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}
