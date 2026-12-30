// Centralized demo product data for VMD Solar Energy (Himmatnagar, Gujarat)
// NOTE: All model labels, capacities, and specifications are illustrative placeholders only.

export const WA_NUMBER = '910000000000'; // Demo number only — never a real phone number

export const PUMP_MODELS = [
  {
    id: 'A',
    nameKey: 'pump.A.name',
    tier: 'compact',
    specKey: 'pump.wattsSample',
    hpLabelKey: 'pump.A.hp',
    panelsCount: 2,
    landKey: 'pump.A.land',
    benefitKey: 'pump.A.benefit',
    panelTint: '#0b2247',
    motorColor: '#1B7F3B',
    pipeScale: 0.85,
    arrayScale: 0.72,
    flowStrength: 0.72,
    motorScale: 0.88,
    accentHex: '#1B7F3B'
  },
  {
    id: 'B',
    nameKey: 'pump.B.name',
    tier: 'balanced',
    specKey: 'pump.wattsSample',
    hpLabelKey: 'pump.B.hp',
    panelsCount: 4,
    landKey: 'pump.B.land',
    benefitKey: 'pump.B.benefit',
    panelTint: '#091d3f',
    motorColor: '#146631',
    pipeScale: 1.0,
    arrayScale: 0.92,
    flowStrength: 1.0,
    motorScale: 1.0,
    accentHex: '#104C2B'
  },
  {
    id: 'C',
    nameKey: 'pump.C.name',
    tier: 'high',
    specKey: 'pump.wattsSample',
    hpLabelKey: 'pump.C.hp',
    panelsCount: 6,
    landKey: 'pump.C.land',
    benefitKey: 'pump.C.benefit',
    panelTint: '#061733',
    motorColor: '#0e522a',
    pipeScale: 1.15,
    arrayScale: 1.08,
    flowStrength: 1.24,
    motorScale: 1.14,
    accentHex: '#F5B400'
  },
  {
    id: 'D',
    nameKey: 'pump.D.name',
    tier: 'heavy',
    specKey: 'pump.wattsSample',
    hpLabelKey: 'pump.D.hp',
    panelsCount: 8,
    landKey: 'pump.D.land',
    benefitKey: 'pump.D.benefit',
    panelTint: '#051226',
    motorColor: '#1f2b26',
    pipeScale: 1.28,
    arrayScale: 1.2,
    flowStrength: 1.48,
    motorScale: 1.26,
    accentHex: '#202820'
  }
];

export const SHOWCASE_HOTSPOTS = [
  {
    id: 'pv',
    position: [-1.45, 1.55, -0.55],
    titleKey: 'hs.pv.title',
    descKey: 'hs.pv.desc'
  },
  {
    id: 'pump',
    position: [1.35, 0.56, 0.35],
    titleKey: 'hs.pump.title',
    descKey: 'hs.pump.desc'
  },
  {
    id: 'pipe',
    position: [1.88, 1.16, 0.35],
    titleKey: 'hs.pipe.title',
    descKey: 'hs.pipe.desc'
  },
  {
    id: 'mount',
    position: [-1.45, 0.52, 0.08],
    titleKey: 'hs.mount.title',
    descKey: 'hs.mount.desc'
  }
];

export const OTHER_PRODUCTS = [
  {
    id: 'pv',
    modelPath: './models/solar-panel.glb',
    titleKey: 'prod.pv.title',
    lineKey: 'prod.pv.line',
    specKey: 'prod.pv.spec',
    tagKey: 'prod.pv.tag',
    layout: 'featured'
  },
  {
    id: 'heater',
    modelPath: './models/water-heater.glb',
    titleKey: 'prod.heater.title',
    lineKey: 'prod.heater.line',
    specKey: 'prod.heater.spec',
    tagKey: 'prod.heater.tag',
    layout: 'split'
  },
  {
    id: 'rooftop',
    modelPath: './models/rooftop-system.glb',
    titleKey: 'prod.rooftop.title',
    lineKey: 'prod.rooftop.line',
    specKey: 'prod.rooftop.spec',
    tagKey: 'prod.rooftop.tag',
    layout: 'wide'
  },
  {
    id: 'street',
    modelPath: './models/street-light.glb',
    titleKey: 'prod.street.title',
    lineKey: 'prod.street.line',
    specKey: 'prod.street.spec',
    tagKey: 'prod.street.tag',
    layout: 'compact'
  },
  {
    id: 'submersible',
    modelPath: './models/submersible-pump.glb',
    titleKey: 'prod.sub.title',
    lineKey: 'prod.sub.line',
    specKey: 'prod.sub.spec',
    tagKey: 'prod.sub.tag',
    layout: 'compact'
  }
];

// Smarter Agricultural Pump Finder mapping
// Depth (ft) sets practical base pump type & HP; larger acreage and high-water-demand crops bump slightly upward.
const DEPTH_TIERS = {
  '0-30': { baseTier: 0, baseType: 'surface' }, // 1–2 HP Surface
  '30-100': { baseTier: 2, baseType: 'submersible' }, // 3–5 HP Submersible
  '100-200': { baseTier: 3, baseType: 'submersible' }, // 5–7.5 HP Submersible
  '200-300+': { baseTier: 4, baseType: 'submersible' } // 7.5–10 HP Submersible
};

const HP_TIERS = [
  { hp: '1–2 HP', pumpId: 'A' },
  { hp: '2–3 HP', pumpId: 'A' },
  { hp: '3–5 HP', pumpId: 'B' },
  { hp: '5–7.5 HP', pumpId: 'C' },
  { hp: '7.5–10 HP', pumpId: 'D' }
];

export function recommendPump({ depth = '30-100', land = '2-5', crop = 'cotton', grid = 'none' } = {}) {
  const cfg = DEPTH_TIERS[depth] || DEPTH_TIERS['30-100'];
  let bump = 0;
  if (land === '5-10') bump += 0.5;
  else if (land === '10+') bump += 1;
  if (crop === 'cotton' || crop === 'wheat') bump += 0.5;

  const step = Math.floor(bump);
  const tierIdx = Math.min(HP_TIERS.length - 1, cfg.baseTier + step);
  const tier = HP_TIERS[tierIdx];

  return {
    hpRange: tier.hp,
    pumpTypeKey: cfg.baseType === 'surface' ? 'finder.type.surface' : 'finder.type.submersible',
    pumpId: tier.pumpId,
    adjustedUp: step > 0,
    showDaytimeWarning: grid === 'daytime',
    gridNoteKey: grid === 'daytime' ? 'finder.gridNote.daytime' : grid === 'night' ? 'finder.gridNote.night' : 'finder.gridNote.none'
  };
}

export const GALLERY_ITEMS = [
  {
    id: 'field',
    model: 'solar-pump',
    preset: 'field',
    titleKey: 'gal.1.title',
    subKey: 'gal.1.sub'
  },
  {
    id: 'array',
    model: 'solar-panel',
    preset: 'array',
    titleKey: 'gal.2.title',
    subKey: 'gal.2.sub'
  },
  {
    id: 'rooftop',
    model: 'rooftop-system',
    preset: 'rooftop',
    titleKey: 'gal.3.title',
    subKey: 'gal.3.sub'
  },
  {
    id: 'heater',
    model: 'water-heater',
    preset: 'heater',
    titleKey: 'gal.4.title',
    subKey: 'gal.4.sub'
  },
  {
    id: 'street',
    model: 'street-light',
    preset: 'street',
    titleKey: 'gal.5.title',
    subKey: 'gal.5.sub'
  }
];

export function buildWhatsAppUrl(message) {
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message)}`;
}
