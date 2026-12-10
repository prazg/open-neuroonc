/**
 * OpenNeuroOnc — Tab 2: Molecular DS-GPA, Brain Metastasis Velocity (BMV) & Multi-Target SRS V12Gy Planner
 * Grounded in Sperduto et al. (2020) J Clin Oncol (PMID 32931399) and Farris/Milano SRS V12Gy / BMV frameworks.
 * 100% browser-local Zero-PHI computation.
 */

export const DS_GPA_COHORTS = Object.freeze([
  { id: 'lung_adeno', name: 'Lung — Adenocarcinoma (Lung-molGPA)' },
  { id: 'lung_nonadeno', name: 'Lung — Non-Adenocarcinoma (NSCLC)' },
  { id: 'melanoma', name: 'Melanoma (Melanoma-molGPA)' },
  { id: 'breast', name: 'Breast Cancer (Breast-GPA)' },
  { id: 'renal', name: 'Renal Cell Carcinoma (Renal-GPA)' },
  { id: 'gi', name: 'Gastrointestinal (GI-GPA)' }
]);

export const MET_PLAN_PRESETS = Object.freeze([
  {
    id: 'oligomet-4-lung',
    name: 'Oligometastatic Lung Adeno (EGFR+, 4 Mets)',
    cohort: 'lung_adeno',
    clinicalNote: 'Well-separated small metastases (<20 mm); cumulative V12Gy remains <10 cm³ for single-fraction SRS.',
    lesions: [
      { id: 'M1', label: 'R Frontal', xMm: 28, yMm: 36, zMm: 22, diameterMm: 14, rxGy: 20, edemaMm: 1, posteriorFossa: false },
      { id: 'M2', label: 'L Parietal', xMm: -34, yMm: -22, zMm: 30, diameterMm: 12, rxGy: 20, edemaMm: 0, posteriorFossa: false },
      { id: 'M3', label: 'R Temporal', xMm: 46, yMm: -4, zMm: -10, diameterMm: 10, rxGy: 22, edemaMm: 0, posteriorFossa: false },
      { id: 'M4', label: 'L Cerebellar', xMm: -22, yMm: -58, zMm: -28, diameterMm: 11, rxGy: 20, edemaMm: 1, posteriorFossa: true }
    ]
  },
  {
    id: 'clustered-parietal-bridge',
    name: 'Clustered Parietal Mets (Dose-Bridging V12Gy > 10 cm³)',
    cohort: 'melanoma',
    clinicalNote: 'Three closely clustered right parietal metastases whose 12 Gy shells bridge and exceed 10 cm³ radionecrosis threshold — prompts fSRS (27 Gy/3 fx or 30 Gy/5 fx).',
    lesions: [
      { id: 'M1', label: 'R Sup Parietal', xMm: 30, yMm: -30, zMm: 36, diameterMm: 23, rxGy: 18, edemaMm: 3, posteriorFossa: false },
      { id: 'M2', label: 'R Inf Parietal', xMm: 38, yMm: -38, zMm: 24, diameterMm: 20, rxGy: 18, edemaMm: 2, posteriorFossa: false },
      { id: 'M3', label: 'R Postcentral', xMm: 26, yMm: -18, zMm: 32, diameterMm: 17, rxGy: 20, edemaMm: 2, posteriorFossa: false }
    ]
  },
  {
    id: 'large-symptomatic-motor',
    name: 'Large Symptomatic Frontal Met + Cerebellar Met',
    cohort: 'breast',
    clinicalNote: '34 mm symptomatic left frontal lesion with 7 mm midline shift / edema + 14 mm cerebellar lesion; surgical decompression + cavity SRS flagged.',
    lesions: [
      { id: 'M1', label: 'L Motor-Prefrontal', xMm: -32, yMm: 18, zMm: 26, diameterMm: 34, rxGy: 15, edemaMm: 7, posteriorFossa: false },
      { id: 'M2', label: 'R Cerebellar Hemisphere', xMm: 26, yMm: -56, zMm: -24, diameterMm: 14, rxGy: 20, edemaMm: 2, posteriorFossa: true }
    ]
  }
]);

/**
 * Computes Updated Molecular DS-GPA (Sperduto et al., J Clin Oncol 2020, PMID 32931399).
 */
export function computeMolecularDsGpa(input = {}) {
  const cohort = input.cohort || 'lung_adeno';
  const age = Number(input.age) || 62;
  const kps = Number(input.kps) || 90;
  const ecmPresent = Boolean(input.ecmPresent);
  const numBms = Math.max(1, Math.round(Number(input.numBms) || 1));
  const egfrPositive = Boolean(input.egfrPositive);
  const alkPositive = Boolean(input.alkPositive);
  const pdl1High = input.pdl1Status === 'high' || input.pdl1Status === 'positive';
  const brafPositive = Boolean(input.brafPositive);
  const her2Positive = Boolean(input.her2Positive);
  const erPositive = Boolean(input.erPositive);
  const prPositive = Boolean(input.prPositive);
  const hgbLow = Number(input.hemoglobin || 13.0) <= 12.5;

  const breakdown = [];
  let totalScore = 0;
  let molecularSummary = 'No molecular driver points applied.';

  const addFactor = (factor, selection, pts) => {
    breakdown.push({ factor, selection, pts: Number(pts.toFixed(1)) });
    totalScore += pts;
  };

  if (cohort === 'lung_adeno') {
    addFactor('Age', age < 70 ? '< 70 yrs' : '>= 70 yrs', age < 70 ? 0.5 : 0);
    addFactor('KPS', kps >= 90 ? '90-100' : kps >= 80 ? '80' : '<= 70', kps >= 90 ? 1.0 : kps >= 80 ? 0.5 : 0);
    addFactor('Extracranial Mets (ECM)', ecmPresent ? 'Present' : 'Absent', ecmPresent ? 0 : 0.5);
    addFactor('Number of Brain Mets', numBms <= 4 ? '1-4 Mets' : '> 4 Mets', numBms <= 4 ? 0.5 : 0);
    const driverPos = egfrPositive || alkPositive;
    addFactor(
      'EGFR / ALK Gene Alteration',
      driverPos ? `${egfrPositive ? 'EGFR+' : ''}${egfrPositive && alkPositive ? ' & ' : ''}${alkPositive ? 'ALK+' : ''}` : 'Negative / Wildtype',
      driverPos ? 1.0 : 0
    );
    addFactor('PD-L1 Expression (>=1%)', pdl1High ? 'Positive / High' : 'Negative / Unknown', pdl1High ? 0.5 : 0);
    molecularSummary = driverPos
      ? 'Actionable EGFR/ALK driver detected: evaluate CNS-penetrant TKI integration alongside focal SRS.'
      : pdl1High
      ? 'EGFR/ALK wildtype with PD-L1 positivity: checkpoint immunotherapy + SRS synergy candidate.'
      : 'Triple-negative Lung-molGPA biology; prioritize focal SRS/surgery per volume constraints.';
  } else if (cohort === 'lung_nonadeno') {
    addFactor('Age', age < 70 ? '< 70 yrs' : '>= 70 yrs', age < 70 ? 0.5 : 0);
    addFactor('KPS', kps >= 90 ? '90-100' : kps >= 70 ? '70-80' : '<= 60', kps >= 90 ? 2.0 : kps >= 70 ? 1.0 : 0);
    addFactor('Extracranial Mets (ECM)', ecmPresent ? 'Present' : 'Absent', ecmPresent ? 0 : 1.0);
    addFactor('Number of Brain Mets', numBms <= 4 ? '1-4 Mets' : '> 4 Mets', numBms <= 4 ? 0.5 : 0);
    molecularSummary = pdl1High
      ? 'Non-adenocarcinoma NSCLC with PD-L1 expression: consider ICI sequencing with focal RT.'
      : 'Non-adenocarcinoma Lung DS-GPA relies predominantly on KPS, ECM, age, and lesion count.';
  } else if (cohort === 'melanoma') {
    addFactor('Age', age < 70 ? '< 70 yrs' : '>= 70 yrs', age < 70 ? 0.5 : 0);
    addFactor('KPS', kps >= 90 ? '90-100' : kps >= 80 ? '80' : '<= 70', kps >= 90 ? 1.0 : kps >= 80 ? 0.5 : 0);
    addFactor('Extracranial Mets (ECM)', ecmPresent ? 'Present' : 'Absent', ecmPresent ? 0 : 1.0);
    addFactor('Number of Brain Mets', numBms === 1 ? '1 Met' : numBms <= 4 ? '2-4 Mets' : '> 4 Mets', numBms === 1 ? 1.0 : numBms <= 4 ? 0.5 : 0);
    addFactor('BRAF Mutation Status', brafPositive ? 'BRAF Mutated (+)' : 'BRAF Wildtype', brafPositive ? 0.5 : 0);
    molecularSummary = brafPositive
      ? 'BRAF-mutated melanoma: dual BRAF/MEK inhibition or ipi/nivo + focal SRS achieves durable intracranial control.'
      : 'BRAF wildtype melanoma: evaluate ipilimumab + nivolumab + early SRS for intact lesions.';
  } else if (cohort === 'breast') {
    const hrPos = erPositive || prPositive;
    let subtypeLabel = 'Basal / Triple-Negative (ER-/PR-/HER2-)';
    let subtypePts = 0;
    if (her2Positive && hrPos) {
      subtypeLabel = 'Luminal B (ER/PR+ & HER2+)';
      subtypePts = 1.5;
    } else if (her2Positive && !hrPos) {
      subtypeLabel = 'HER2-Enriched (ER-/PR-, HER2+)';
      subtypePts = 1.0;
    } else if (!her2Positive && hrPos) {
      subtypeLabel = 'Luminal A (ER/PR+, HER2-)';
      subtypePts = 0.5;
    }
    addFactor('Age', age < 60 ? '< 60 yrs' : '>= 60 yrs', age < 60 ? 0.5 : 0);
    addFactor('KPS', kps >= 90 ? '90-100' : kps >= 70 ? '70-80' : '<= 60', kps >= 90 ? 1.0 : kps >= 70 ? 0.5 : 0);
    addFactor('Extracranial Mets (ECM)', ecmPresent ? 'Present' : 'Absent', ecmPresent ? 0 : 0.5);
    addFactor('Number of Brain Mets', numBms === 1 ? '1 Met' : '>= 2 Mets', numBms === 1 ? 0.5 : 0);
    addFactor('Breast Molecular Subtype (ER/PR/HER2)', subtypeLabel, subtypePts);
    molecularSummary = her2Positive
      ? 'HER2+ Breast-GPA tier: CNS-active HER2 agents (tucatinib/capecitabine/trastuzumab or T-DXd) complement SRS.'
      : hrPos
      ? 'Hormone receptor-positive HER2- subtype: intermediate systemic sensitivity; prioritize local control.'
      : 'Triple-negative subtype carries higher distant brain relapse risk; monitor BMV closely post-SRS.';
  } else if (cohort === 'renal') {
    addFactor('KPS', kps >= 90 ? '90-100' : kps >= 80 ? '80' : '<= 70', kps >= 90 ? 2.0 : kps >= 80 ? 1.0 : 0);
    addFactor('Extracranial Mets (ECM)', ecmPresent ? 'Present' : 'Absent', ecmPresent ? 0 : 0.5);
    addFactor('Number of Brain Mets', numBms <= 4 ? '1-4 Mets' : '> 4 Mets', numBms <= 4 ? 1.0 : 0);
    addFactor('Hemoglobin (Hgb)', hgbLow ? '<= 12.5 g/dL' : '> 12.5 g/dL', hgbLow ? 0 : 0.5);
    molecularSummary = 'Renal cell carcinoma is relatively radioresistant to conventional fractionation; high-dose SRS or resection is preferred.';
  } else {
    // GI cohort
    addFactor('Age', age < 60 ? '< 60 yrs' : '>= 60 yrs', age < 60 ? 0.5 : 0);
    addFactor('KPS', kps >= 90 ? '90-100' : kps >= 70 ? '70-80' : '<= 60', kps >= 90 ? 2.0 : kps >= 70 ? 1.0 : 0);
    addFactor('Extracranial Mets (ECM)', ecmPresent ? 'Present' : 'Absent', ecmPresent ? 0 : 1.0);
    addFactor('Number of Brain Mets', numBms === 1 ? '1 Met' : '>= 2 Mets', numBms === 1 ? 0.5 : 0);
    molecularSummary = 'GI-GPA strongly tracks KPS & extracranial burden; surgical resection + cavity SRS helps symptomatic single lesions.';
  }

  totalScore = Number(Math.min(4.0, Math.max(0.0, totalScore)).toFixed(1));

  let tier = 'GPA 0.0 - 1.0 (Guarded Prognosis)';
  let tierSeverity = 'danger';
  let medianOsRef = 'Reference band ~3-7 months (histology-dependent; Sperduto 2020)';
  let eligibilityQuotientNote = 'Low DS-GPA tier: evaluate comfort/palliative goals vs. targeted relief of symptomatic mass effect; avoid reflexive trial exclusion if driver-mutated.';

  if (totalScore >= 3.5) {
    tier = 'GPA 3.5 - 4.0 (Favorable Prognosis)';
    tierSeverity = 'ok';
    medianOsRef = 'Reference band ~25-47+ months in molecularly targetable cohorts (Sperduto 2020)';
    eligibilityQuotientNote = 'High Eligibility Quotient tier: strong candidate for aggressive focal SRS/surgery and CNS clinical trials.';
  } else if (totalScore >= 2.5) {
    tier = 'GPA 2.5 - 3.0 (Good Prognosis)';
    tierSeverity = 'ok';
    medianOsRef = 'Reference band ~14-27 months (histology-dependent; Sperduto 2020)';
    eligibilityQuotientNote = 'Favorable Eligibility Quotient tier: prioritize hippocampal-sparing local therapy (SRS / surgery) and systemic integration.';
  } else if (totalScore >= 1.5) {
    tier = 'GPA 1.5 - 2.0 (Intermediate Prognosis)';
    tierSeverity = 'warn';
    medianOsRef = 'Reference band ~7-15 months (histology-dependent; Sperduto 2020)';
    eligibilityQuotientNote = 'Intermediate tier: balance local tumor control (SRS/fSRS) against systemic disease trajectory and BMV.';
  }

  return {
    cohort,
    totalScore,
    tier,
    tierSeverity,
    medianOsRef,
    molecularSummary,
    eligibilityQuotientNote,
    breakdown
  };
}

/**
 * Computes Brain Metastasis Velocity (BMV = new brain mets / years since initial SRS).
 */
export function computeBmv(newMetsCount, monthsSinceInitialSrs) {
  const mets = Math.max(0, Number(newMetsCount) || 0);
  const months = Math.max(0.5, Number(monthsSinceInitialSrs) || 6);
  const years = months / 12;
  const bmv = mets / years;

  let riskGroup = 'LOW RISK (< 4 mets/yr)';
  let severity = 'ok';
  let recommendation =
    'Low Brain Metastasis Velocity (<4/yr): strongly favors repeat Salvage SRS to preserve neurocognitive function and defer WBRT.';

  if (bmv > 13) {
    riskGroup = 'HIGH RISK (> 13 mets/yr)';
    severity = 'danger';
    recommendation =
      'High Brain Metastasis Velocity (>13/yr): rapid intracranial seeding; strongly consider Hippocampal-Avoidance WBRT (HA-WBRT + memantine) and CNS-penetrant systemic therapy.';
  } else if (bmv >= 4) {
    riskGroup = 'INTERMEDIATE RISK (4 - 13 mets/yr)';
    severity = 'warn';
    recommendation =
      'Intermediate Brain Metastasis Velocity (4-13/yr): MDT triage between repeat focal Salvage SRS (if V12Gy safe & systemic CNS control active) vs. HA-WBRT.';
  }

  return {
    newMets: mets,
    monthsSinceInitialSrs: months,
    bmvPerYear: Number(bmv.toFixed(2)),
    riskGroup,
    severity,
    recommendation
  };
}

function sphereOverlapVolumeCm3(r1Cm, r2Cm, distCm) {
  if (distCm >= r1Cm + r2Cm) return 0;
  if (distCm <= Math.abs(r1Cm - r2Cm)) {
    const rMin = Math.min(r1Cm, r2Cm);
    return (4 / 3) * Math.PI * rMin * rMin * rMin;
  }
  const sum = r1Cm + r2Cm - distCm;
  const diff = r1Cm - r2Cm;
  return (Math.PI * sum * sum * (distCm * distCm + 2 * distCm * (r1Cm + r2Cm) - 3 * diff * diff)) / (12 * distCm);
}

/**
 * Analytical Multi-Target SRS / fSRS Radionecrosis Shell (V12Gy for 1-fx, V18Gy for 3-fx, V20Gy for 5-fx),
 * Dose-Bridging & Surgical Decompression Analyzer (Minniti 2016 / HyTEC Milano 2021).
 */
export function analyzeMultiLesionSrs(lesions = [], fractionCount = 1) {
  const fx = Math.max(1, Math.round(Number(fractionCount) || 1));
  // Fraction-specific normal-brain radionecrosis isodose reference (Gy) & tolerance volume (cm³)
  const refIsoGy = fx === 1 ? 12 : fx <= 3 ? 18 : 20;
  const volumeLimitCm3 = fx === 1 ? 10.0 : fx <= 3 ? 20.0 : 25.0;
  const metricLabel = fx === 1 ? 'V12Gy' : fx <= 3 ? 'V18Gy (3-fx)' : `V20Gy (${fx}-fx)`;

  const items = lesions.map((l, idx) => {
    const dMm = Math.max(2, Number(l.diameterMm) || 10);
    const rMm = dMm / 2;
    const rxGy = Math.max(10, Number(l.rxGy) || 20);
    // When clinician switches single-fx preset (18-22 Gy) to 3-fx or 5-fx without retyping Rx, scale to standard fSRS Rx (27 / 30 Gy)
    const effectiveRxGy = fx === 1 ? rxGy : rxGy < refIsoGy + 2 ? (fx <= 3 ? 27 : 30) : rxGy;
    const edemaMm = Math.max(0, Number(l.edemaMm) || 0);
    const gtvCm3 = (4 / 3) * Math.PI * Math.pow(rMm / 10, 3);

    // Analytical reference isodose shell radius for SRS/fSRS steep gradient kernel (p ~ 2.15)
    const r12Mm = rMm * Math.pow(Math.max(refIsoGy + 0.5, effectiveRxGy) / refIsoGy, 1 / 2.15) + 0.8;
    const v12TotalCm3 = (4 / 3) * Math.PI * Math.pow(r12Mm / 10, 3);
    const v12NormalBrainCm3 = Math.max(0, v12TotalCm3 - gtvCm3);

    const reasons = [];
    if (dMm >= 30) reasons.push(`Diameter ${dMm} mm (>=30 mm surgical cutoff)`);
    if (edemaMm >= 5) reasons.push(`Midline/mass effect ${edemaMm} mm`);
    if (l.posteriorFossa && dMm >= 25) reasons.push('Posterior fossa mass effect risk');

    return {
      ...l,
      index: idx + 1,
      diameterMm: dMm,
      effectiveRxGy,
      rMm,
      r12Mm: Number(r12Mm.toFixed(1)),
      gtvCm3: Number(gtvCm3.toFixed(2)),
      v12TotalCm3: Number(v12TotalCm3.toFixed(2)),
      v12NormalBrainCm3: Number(v12NormalBrainCm3.toFixed(2)),
      surgicalFlag: reasons.length > 0,
      surgicalReasons: reasons
    };
  });

  // Check pairwise 3D Euclidean distances & reference-isodose shell bridging
  const bridgingPairs = [];
  let overlapCorrectionCm3 = 0;
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i];
      const b = items[j];
      const distMm = Math.hypot(a.xMm - b.xMm, a.yMm - b.yMm, a.zMm - b.zMm);
      const bridgeGapMm = distMm - (a.r12Mm + b.r12Mm);
      if (bridgeGapMm <= 3.0) {
        bridgingPairs.push({
          aLabel: a.label || a.id,
          bLabel: b.label || b.id,
          centerDistMm: Number(distMm.toFixed(1)),
          bridgeGapMm: Number(bridgeGapMm.toFixed(1)),
          overlapping: bridgeGapMm < 0
        });
      }
      if (distMm > 0) {
        overlapCorrectionCm3 += sphereOverlapVolumeCm3(a.r12Mm / 10, b.r12Mm / 10, distMm / 10);
      }
    }
  }

  const rawCumulativeV12Cm3 = items.reduce((acc, l) => acc + l.v12NormalBrainCm3, 0);
  const netCumulativeV12Cm3 = Math.max(0, rawCumulativeV12Cm3 - overlapCorrectionCm3 * 0.5);
  const totalGtvCm3 = items.reduce((acc, l) => acc + l.gtvCm3, 0);
  const surgicalCandidates = items.filter((l) => l.surgicalFlag);

  const v12Exceeded = netCumulativeV12Cm3 > volumeLimitCm3;
  const hasBridging = bridgingPairs.length > 0;

  let planSeverity = 'ok';
  let planBanner =
    fx === 1
      ? `Single-fraction SRS V12Gy constraint satisfied (${netCumulativeV12Cm3.toFixed(2)} <= ${volumeLimitCm3.toFixed(1)} cm³ normal brain, no 12 Gy dose bridging).`
      : `${fx}-Fraction fSRS ${metricLabel} constraint satisfied (${netCumulativeV12Cm3.toFixed(2)} <= ${volumeLimitCm3.toFixed(1)} cm³ normal brain, no ${refIsoGy} Gy dose bridging).`;

  if (surgicalCandidates.length > 0) {
    planSeverity = 'danger';
    planBanner = `SURGICAL DECOMPRESSION FLAGGED (${surgicalCandidates.map((s) => s.label).join(', ')}): Evaluate microsurgical resection + pre-op or cavity fSRS before definitive radiosurgery.`;
  } else if (fx === 1 && (v12Exceeded || hasBridging)) {
    planSeverity = 'danger';
    planBanner = `RADIONECROSIS & DOSE-BRIDGING WARNING (Single-Fx V12Gy = ${netCumulativeV12Cm3.toFixed(2)} cm³${
      hasBridging ? `, ${bridgingPairs.length} bridging pair(s)` : ''
    }): Single-fraction SRS carries high symptomatic radionecrosis risk — switch to Fractionated SRS (27 Gy / 3 fx or 30 Gy / 5 fx).`;
  } else if (fx > 1 && (v12Exceeded || hasBridging)) {
    planSeverity = 'warn';
    planBanner = `${fx}-FRACTION fSRS CAUTION (${metricLabel} = ${netCumulativeV12Cm3.toFixed(2)} cm³ vs ${volumeLimitCm3.toFixed(1)} cm³ limit${
      hasBridging ? `, ${bridgingPairs.length} bridging pair(s)` : ''
    }): Consider 5-fraction schedule (30 Gy / 5 fx), staged SRS, or surgical resection of dominant lesion.`;
  }

  return {
    lesions: items,
    fractionCount: fx,
    refIsoGy,
    metricLabel,
    volumeLimitCm3,
    totalGtvCm3: Number(totalGtvCm3.toFixed(2)),
    rawCumulativeV12Cm3: Number(rawCumulativeV12Cm3.toFixed(2)),
    netCumulativeV12Cm3: Number(netCumulativeV12Cm3.toFixed(2)),
    v12Exceeded,
    bridgingPairs,
    hasBridging,
    surgicalCandidates,
    planSeverity,
    planBanner
  };
}

/**
 * Projects 3D stereotactic cranial coordinates onto 2D interactive canvas with 12 Gy isodose shells & bridging vectors.
 */
export function renderMets3dCanvas(canvas, planAnalysis, selectedLesionId, viewAngles = { yawDeg: 28, pitchDeg: 22 }, theme = 'dark') {
  if (!canvas || !planAnalysis) return [];
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const isLight = theme === 'light';

  ctx.fillStyle = isLight ? '#0f172a' : '#060b14';
  ctx.fillRect(0, 0, W, H);

  const yaw = ((Number(viewAngles.yawDeg) || 0) * Math.PI) / 180;
  const pitch = ((Number(viewAngles.pitchDeg) || 0) * Math.PI) / 180;
  const scale = Math.min(W, H) / 195;
  const cx = W * 0.5;
  const cy = H * 0.52;

  const project = (xMm, yMm, zMm) => {
    const x1 = xMm * Math.cos(yaw) - yMm * Math.sin(yaw);
    const y1 = xMm * Math.sin(yaw) + yMm * Math.cos(yaw);
    const z2 = zMm * Math.cos(pitch) - y1 * Math.sin(pitch);
    const yDepth = zMm * Math.sin(pitch) + y1 * Math.cos(pitch);
    return {
      sx: cx + x1 * scale,
      sy: cy - z2 * scale,
      depth: yDepth
    };
  };

  // Wireframe cranial vault ellipse + axial/sagittal axes
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1.2;
  for (let ring = 0; ring < 3; ring += 1) {
    ctx.beginPath();
    const steps = 64;
    for (let s = 0; s <= steps; s += 1) {
      const a = (s / steps) * Math.PI * 2;
      let px = 0;
      let py = 0;
      let pz = 0;
      if (ring === 0) {
        px = 68 * Math.cos(a);
        py = 84 * Math.sin(a);
      } else if (ring === 1) {
        px = 68 * Math.cos(a);
        pz = 62 * Math.sin(a);
      } else {
        py = 84 * Math.cos(a);
        pz = 62 * Math.sin(a);
      }
      const pt = project(px, py, pz);
      if (s === 0) ctx.moveTo(pt.sx, pt.sy);
      else ctx.lineTo(pt.sx, pt.sy);
    }
    ctx.stroke();
  }

  // Axis labels
  const ant = project(0, 88, 0);
  const post = project(0, -88, 0);
  const left = project(-72, 0, 0);
  const right = project(72, 0, 0);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('ANT', ant.sx - 12, ant.sy);
  ctx.fillText('POST', post.sx - 15, post.sy);
  ctx.fillText('L', left.sx - 6, left.sy);
  ctx.fillText('R', right.sx - 4, right.sy);

  // Project lesions and sort back-to-front
  const projected = planAnalysis.lesions
    .map((l) => {
      const p = project(l.xMm, l.yMm, l.zMm);
      return { lesion: l, ...p };
    })
    .sort((a, b) => a.depth - b.depth);

  // Draw bridging vectors first
  const byId = new Map(projected.map((p) => [p.lesion.id, p]));
  for (const lA of planAnalysis.lesions) {
    for (const lB of planAnalysis.lesions) {
      if (lA.id >= lB.id) continue;
      const distMm = Math.hypot(lA.xMm - lB.xMm, lA.yMm - lB.yMm, lA.zMm - lB.zMm);
      if (distMm <= lA.r12Mm + lB.r12Mm + 3.0) {
        const pA = byId.get(lA.id);
        const pB = byId.get(lB.id);
        if (pA && pB) {
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(pA.sx, pA.sy);
          ctx.lineTo(pB.sx, pB.sy);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }
  }

  // Draw each lesion's V12Gy shell and GTV sphere
  for (const item of projected) {
    const { lesion, sx, sy } = item;
    const rGtvPx = Math.max(4, lesion.rMm * scale);
    const r12Px = Math.max(7, lesion.r12Mm * scale);
    const isSel = lesion.id === selectedLesionId;

    // 12 Gy shell
    ctx.fillStyle = lesion.surgicalFlag ? 'rgba(251, 113, 133, 0.18)' : 'rgba(245, 158, 11, 0.16)';
    ctx.strokeStyle = lesion.surgicalFlag ? '#fb7185' : '#f59e0b';
    ctx.lineWidth = isSel ? 2.2 : 1.3;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(sx, sy, r12Px, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    // GTV tumor sphere
    ctx.fillStyle = lesion.surgicalFlag ? '#fb7185' : isSel ? '#38bdf8' : '#10b981';
    ctx.beginPath();
    ctx.arc(sx, sy, rGtvPx, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isSel ? '#ffffff' : '#0f172a';
    ctx.lineWidth = isSel ? 2 : 1;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.fillText(`${lesion.id} (${lesion.diameterMm}mm)`, sx + r12Px + 4, sy + 4);
  }

  return projected;
}
