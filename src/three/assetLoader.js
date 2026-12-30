import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { enhanceModelMaterials } from './materials.js';

const loader = new GLTFLoader();
const cache = new Map();

export function loadGlb(url) {
  if (!cache.has(url)) {
    const promise = new Promise((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    });
    cache.set(url, promise);
  }
  return cache.get(url);
}

// Clones a cached GLB scene, enhances materials, and grounds min.y at 0 centered on X/Z
export async function getModelInstance(url, options = {}) {
  const gltf = await loadGlb(url);
  const clone = gltf.scene.clone(true);

  enhanceModelMaterials(clone, options);

  const wrapper = new THREE.Group();
  wrapper.add(clone);

  const box = new THREE.Box3().setFromObject(clone);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  clone.position.x -= center.x;
  clone.position.z -= center.z;
  clone.position.y -= box.min.y;

  wrapper.userData.size = size;
  return wrapper;
}

export function disposeObject(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      if (child.geometry) child.geometry.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (!m) return;
        if (m.map && !m.map.userData?.shared) m.map.dispose();
        m.dispose();
      });
    }
  });
}
