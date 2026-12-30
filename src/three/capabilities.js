// Adaptive rendering capability detection for desktop and ordinary Android devices

export function detectWebGL() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function getQualityProfile() {
  const isMobile = window.innerWidth < 768 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const reduced = prefersReducedMotion();

  if (reduced || (isMobile && (cores <= 4 || mem <= 3))) {
    return {
      tier: 'LOW',
      pixelRatio: Math.min(window.devicePixelRatio || 1, 1.15),
      shadows: false,
      shadowSize: 512,
      cropCount: 90,
      antialias: false,
      isMobile,
      reduced
    };
  }

  if (isMobile || cores <= 4 || mem <= 4) {
    return {
      tier: 'MEDIUM',
      pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
      shadows: true,
      shadowSize: 1024,
      cropCount: 220,
      antialias: true,
      isMobile,
      reduced
    };
  }

  return {
    tier: 'HIGH',
    pixelRatio: Math.min(window.devicePixelRatio || 1, 2.0),
    shadows: true,
    shadowSize: 2048,
    cropCount: 420,
    antialias: true,
    isMobile,
    reduced
  };
}
