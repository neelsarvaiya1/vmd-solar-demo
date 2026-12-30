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

export function getHeroAutoLoadDecision(quality, hasWebGL) {
  if (!hasWebGL) {
    return { autoLoad: false, reason: 'no-webgl' };
  }

  const conn = typeof navigator !== 'undefined'
    ? (navigator.connection || navigator.mozConnection || navigator.webkitConnection)
    : null;

  if (conn?.saveData === true) {
    return { autoLoad: false, reason: 'save-data' };
  }

  if (conn?.effectiveType && (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g')) {
    return { autoLoad: false, reason: 'slow-network' };
  }

  const lowMem = typeof navigator !== 'undefined' && typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 2;
  const lowCores = typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 2;
  if (lowMem || lowCores || (quality?.isMobile && quality?.tier === 'LOW' && !quality?.reduced)) {
    return { autoLoad: false, reason: 'low-end' };
  }

  return { autoLoad: true, reason: 'ok' };
}

