// Verified December 2026 Gujarat Rooftop Solar Subsidy data
// Based on Oct 22, 2026 Gujarat GR top-up + central PM Surya Ghar scheme.
// Always advise confirming current portal status & exact figures on pmsuryaghar.gov.in.

export const SUBSIDY_SIZES = ['1', '2', '2.18', '3', '4', '5'];

export const ROOFTOP_SUBSIDY_TIERS = {
  '1': {
    kw: 1,
    label: '1 kW',
    stateEligible: true,
    isApprox: false,
    benchmarkMin: 54000,
    benchmarkMax: 54000,
    central: 30000,
    general: { state: 18600, userPays: 5400, pct: 10 },
    scst: { state: 21300, userPays: 2700, pct: 5 }
  },
  '2': {
    kw: 2,
    label: '2 kW',
    stateEligible: true,
    isApprox: false,
    benchmarkMin: 107200,
    benchmarkMax: 107200,
    central: 60000,
    general: { state: 36480, userPays: 10720, pct: 10 },
    scst: { state: 41840, userPays: 5360, pct: 5 }
  },
  '2.18': {
    kw: 2.18,
    label: '2.18 kWp',
    stateEligible: true,
    isApprox: true, // Benchmark varies slightly by source (₹1,08,100–₹1,16,000)
    benchmarkMin: 108100,
    benchmarkMax: 116000,
    central: 63240, // 2 × ₹30,000 + 0.18 × ₹18,000
    general: { stateMin: 34050, stateMax: 41160, userPaysMin: 10810, userPaysMax: 11600, pct: 10 },
    scst: { stateMin: 39455, stateMax: 46960, userPaysMin: 5405, userPaysMax: 5800, pct: 5 }
  },
  '3': { kw: 3, label: '3 kW', stateEligible: false, isApprox: false, central: 78000 },
  '4': { kw: 4, label: '4 kW', stateEligible: false, isApprox: false, central: 78000 },
  '5': { kw: 5, label: '5 kW', stateEligible: false, isApprox: false, central: 78000 }
};

const inrFormatter = new Intl.NumberFormat('en-IN');

export function formatInr(amount) {
  return `₹${inrFormatter.format(Math.round(amount))}`;
}

export function formatInrRange(min, max) {
  if (min === max) return formatInr(min);
  return `${formatInr(min)}–${formatInr(max)}`;
}

export function calculateSubsidy(sizeKey = '2', category = 'general') {
  const tier = ROOFTOP_SUBSIDY_TIERS[sizeKey] || ROOFTOP_SUBSIDY_TIERS['2'];
  const cat = category === 'scst' ? 'scst' : 'general';

  if (!tier.stateEligible) {
    return {
      tier,
      category: cat,
      stateEligible: false,
      isApprox: false,
      benchmarkText: null,
      central: tier.central,
      stateText: formatInr(0),
      userPaysText: null,
      pct: null
    };
  }

  if (tier.isApprox) {
    const breakdown = tier[cat];
    return {
      tier,
      category: cat,
      stateEligible: true,
      isApprox: true,
      benchmarkText: formatInrRange(tier.benchmarkMin, tier.benchmarkMax),
      central: tier.central,
      stateText: formatInrRange(breakdown.stateMin, breakdown.stateMax),
      userPaysText: formatInrRange(breakdown.userPaysMin, breakdown.userPaysMax),
      pct: breakdown.pct
    };
  }

  const breakdown = tier[cat];
  return {
    tier,
    category: cat,
    stateEligible: true,
    isApprox: false,
    benchmarkText: formatInr(tier.benchmarkMin),
    central: tier.central,
    stateText: formatInr(breakdown.state),
    userPaysText: formatInr(breakdown.userPays),
    pct: breakdown.pct
  };
}
