/**
 * OpenNeuroOnc — Tab 1: TRAMs Contrast-Clearance MRI Engine & Stereotactic Biopsy Targeter
 * Grounded in Zach et al. (2015) Delayed Contrast Extravasation MRI (PMID 25452395 / DOI 10.1093/neuonc/nou230).
 * 100% browser-local Zero-PHI computation.
 */

export const EVIDENCE_REFERENCES = Object.freeze([
  {
    pmid: '25452395',
    citation: 'Zach L et al. Delayed contrast extravasation MRI: a new paradigm in neuro-oncology (TRAMs). Neuro-Oncology (2015) 17(3):457-465.',
    module: 'Tab 1 · TRAMs Contrast-Clearance & Biopsy Targeter',
    url: 'https://pubmed.ncbi.nlm.nih.gov/25452395/'
  },
  {
    pmid: '32931399',
    citation: 'Sperduto PW et al. Survival in Patients With Brain Metastases: Summary Report on the Updated Diagnosis-Specific Graded Prognostic Assessment (DS-GPA) and Definition of the Eligibility Quotient. J Clin Oncol (2020) 38:3773-3784.',
    module: 'Tab 2 · Molecular DS-GPA, BMV & SRS V12Gy Planner',
    url: 'https://pubmed.ncbi.nlm.nih.gov/32931399/'
  },
  {
    pmid: '16648043',
    citation: 'Stummer W et al. Fluorescence-guided surgery with 5-aminolevulinic acid for resection of malignant glioma: randomised controlled multicentre phase III trial. Lancet Oncol (2006) 7:392-401.',
    module: 'Tab 3 · 5-ALA PpIX Ratiometric Margin Classifier',
    url: 'https://pubmed.ncbi.nlm.nih.gov/16648043/'
  },
  {
    pmid: '35961053',
    citation: 'Karschnia P et al. Prognostic validation of a new classification system for extent of resection in glioblastoma: a report of the RANO resect group. Neuro-Oncology (2023) 25(5):940-954.',
    module: 'Tab 3 · RANO-Resect Class 1-4 Primary GBM Calculator',
    url: 'https://pubmed.ncbi.nlm.nih.gov/35961053/'
  },
  {
    pmid: '37253096',
    citation: 'Karschnia P et al. Prognostic evaluation of re-resection for recurrent glioblastoma using the novel RANO classification for extent of resection: A report of the RANO resect group. Neuro-Oncology (2023) 25(9):1672-1685.',
    module: 'Tab 3 · RANO-Resect Recurrent GBM Re-Resection Validation',
    url: 'https://pubmed.ncbi.nlm.nih.gov/37253096/'
  },
  {
    pmid: '34185076',
    citation: 'Louis DN et al. The 2021 WHO Classification of Tumors of the Central Nervous System: a summary. Neuro-Oncology (2021) 23:1231-1251.',
    module: 'Tab 3 · WHO CNS5 Molecular Integration',
    url: 'https://pubmed.ncbi.nlm.nih.gov/34185076/'
  }
]);

export const TRAMS_PHANTOMS = Object.freeze([
  {
    id: 'gbm-mixed-rim',
    name: 'Post-RT GBM: Viable Blue Rim + Red Necrotic Core',
    clinicalContext: '6 mo post-Stupp chemoRT; conventional T1+C shows thick ring enhancement. TRAMs distinguishes peripheral Blue washout crescent from central Red radionecrosis.',
    defaultLq: 0.68,
    defaultDexMg: 4,
    defaultTaper: 'stable',
    recommendedTargetPx: { x: 46, y: 66 },
    fovMm: 180
  },
  {
    id: 'gbm-pure-pspd',
    name: 'Post-ChemoRT GBM (10 wks): Pseudoprogression / Necrosis',
    clinicalContext: '10 wks post-RT MGMT-methylated GBM with enlarging T1+C ring; >80% Red delayed contrast pooling and low T1/T2 LQ favor pseudoprogression over true progression.',
    defaultLq: 0.22,
    defaultDexMg: 8,
    defaultTaper: 'tapering_down',
    recommendedTargetPx: { x: 80, y: 80 },
    fovMm: 180
  },
  {
    id: 'srs-met-recurrence',
    name: 'Post-SRS Brain Met (9 mo): Focal Blue Recurrence + Halo',
    clinicalContext: '9 mo post-20 Gy SRS parietal metastasis; nodular posteromedial Blue washout focus abutting Red SRS radionecrosis halo — optimal target for LITT or stereotactic biopsy.',
    defaultLq: 0.58,
    defaultDexMg: 2,
    defaultTaper: 'stable',
    recommendedTargetPx: { x: 104, y: 92 },
    fovMm: 160
  }
]);

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function gaussian2d(x, y, cx, cy, sx, sy) {
  const dx = (x - cx) / sx;
  const dy = (y - cy) / sy;
  return Math.exp(-0.5 * (dx * dx + dy * dy));
}

/**
 * Generates synthetic 160x160 Early (5 min) & Delayed (60-75 min) post-contrast T1 grids
 * representing canonical post-treatment neuro-oncology TRAMs phenotypes.
 */
export function generateTramsPhantomSlice(phantomId, size = 160) {
  const phantom = TRAMS_PHANTOMS.find((p) => p.id === phantomId) || TRAMS_PHANTOMS[0];
  const n = size * size;
  const early = new Float32Array(n);
  const delayed = new Float32Array(n);
  const cx = size * 0.5;
  const cy = size * 0.5;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = y * size + x;
      const nx = (x - cx) / (size * 0.44);
      const ny = (y - cy) / (size * 0.47);
      const skullR = nx * nx + ny * ny;

      if (skullR > 1.0) {
        early[idx] = 0.03;
        delayed[idx] = 0.03;
        continue;
      }

      // Subtle cortical ribbon & ventricle background for realistic anatomical frame
      const skullRim = Math.exp(-Math.pow((Math.sqrt(skullR) - 0.94) / 0.035, 2)) * 0.14;
      const ventLeft = gaussian2d(x, y, cx - size * 0.06, cy - size * 0.02, size * 0.03, size * 0.10);
      const ventRight = gaussian2d(x, y, cx + size * 0.06, cy - size * 0.02, size * 0.03, size * 0.10);
      const csfDip = Math.max(ventLeft, ventRight) * 0.12;
      const baseParenchyma = clamp01(0.20 + skullRim - csfDip + 0.02 * Math.sin(x * 0.17) * Math.cos(y * 0.17));

      let eEnh = 0;
      let dEnh = 0;

      if (phantom.id === 'gbm-mixed-rim') {
        // Left-frontal resection/RT lesion centered at (64, 72)
        const lx = 64;
        const ly = 72;
        const dist = Math.hypot(x - lx, y - ly);
        const angle = Math.atan2(y - ly, x - lx);
        const coreCavity = Math.exp(-Math.pow(dist / 10, 2));
        const ring = Math.exp(-Math.pow((dist - 19) / 6.5, 2));
        // Anterolateral viable hypervascular blue arc (angle near -2.6 rad / left-upper)
        const blueArcWeight = 0.5 + 0.5 * Math.cos(angle + 2.55);
        const blueRim = ring * Math.pow(blueArcWeight, 1.8);
        const redRim = ring * Math.pow(1 - blueArcWeight, 1.3);

        eEnh = 0.68 * blueRim + 0.24 * redRim - 0.11 * coreCavity;
        dEnh = 0.22 * blueRim + 0.66 * redRim - 0.10 * coreCavity;
      } else if (phantom.id === 'gbm-pure-pspd') {
        // Predominantly delayed contrast pooling (Red) ring around resection cavity
        const lx = 90;
        const ly = 68;
        const dist = Math.hypot(x - lx, y - ly);
        const ring = Math.exp(-Math.pow((dist - 20) / 7.5, 2));
        const core = Math.exp(-Math.pow(dist / 9, 2));
        const tinyBlue = gaussian2d(x, y, lx - 18, ly - 10, 5, 5);

        eEnh = 0.26 * ring + 0.44 * tinyBlue - 0.10 * core;
        dEnh = 0.72 * ring + 0.22 * tinyBlue - 0.09 * core;
      } else {
        // Post-SRS metastasis with focal posteromedial Blue nodule + Red SRS halo
        const lx = 96;
        const ly = 92;
        const dist = Math.hypot(x - lx, y - ly);
        const halo = Math.exp(-Math.pow((dist - 11) / 6.5, 2));
        const blueNodule = gaussian2d(x, y, 104, 92, 7.5, 8.5);

        eEnh = 0.72 * blueNodule + 0.22 * halo;
        dEnh = 0.25 * blueNodule + 0.64 * halo;
      }

      early[idx] = clamp01(baseParenchyma + eEnh);
      delayed[idx] = clamp01(baseParenchyma + dEnh);
    }
  }

  return {
    id: phantom.id,
    label: phantom.name,
    width: size,
    height: size,
    fovMm: phantom.fovMm,
    early,
    delayed
  };
}

/**
 * Parses a Zero-PHI JSON MRI slice array locally in memory.
 */
export function parseTramsJson(jsonText) {
  const parsed = JSON.parse(jsonText);
  const width = Number(parsed.width);
  const height = Number(parsed.height);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16 || width > 512 || height > 512) {
    throw new Error('JSON slice width and height must be integers between 16 and 512.');
  }
  if (!Array.isArray(parsed.early) || !Array.isArray(parsed.delayed)) {
    throw new Error('JSON slice must contain numeric arrays "early" and "delayed".');
  }
  const expected = width * height;
  if (parsed.early.length !== expected || parsed.delayed.length !== expected) {
    throw new Error(`Expected ${expected} voxels in early/delayed arrays.`);
  }
  const early = new Float32Array(expected);
  const delayed = new Float32Array(expected);
  for (let i = 0; i < expected; i += 1) {
    early[i] = clamp01(Number(parsed.early[i]) || 0);
    delayed[i] = clamp01(Number(parsed.delayed[i]) || 0);
  }
  return {
    id: 'local-json-slice',
    label: typeof parsed.label === 'string' && parsed.label.trim() ? parsed.label.trim() : 'Local JSON Slice (Zero-PHI)',
    width,
    height,
    fovMm: Number(parsed.fovMm) > 40 ? Number(parsed.fovMm) : 180,
    early,
    delayed
  };
}

/**
 * Extracts normalized [0..1] grayscale grid from an HTMLImageElement / ImageBitmap locally.
 */
export function extractImageGrayGrid(imgEl, targetSize = 160) {
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(imgEl, 0, 0, targetSize, targetSize);
  const imgData = ctx.getImageData(0, 0, targetSize, targetSize).data;
  const grid = new Float32Array(targetSize * targetSize);
  for (let i = 0; i < grid.length; i += 1) {
    const off = i * 4;
    grid[i] = (0.299 * imgData[off] + 0.587 * imgData[off + 1] + 0.114 * imgData[off + 2]) / 255;
  }
  return grid;
}

/**
 * Computes TRAMs subtraction map (Delayed 60-75 min minus Early 5 min),
 * T1/T2 Lesion Quotient (LQ) weighting, steroid taper adjustment, and optimal Blue biopsy target.
 */
export function analyzeTramsSlice(slice, options = {}) {
  const {
    deltaThreshold = 0.09,
    enhCutoff = 0.32,
    regShiftX = 0,
    regShiftY = 0,
    lesionQuotient = 0.65,
    dexMg = 4,
    taperStatus = 'stable'
  } = options;

  const { width, height, early, delayed, fovMm = 180 } = slice;
  const n = width * height;
  const deltaMap = new Float32Array(n);
  const classMap = new Uint8Array(n); // 0=bg, 1=blue(viable washout), 2=red(necrosis pooling), 3=mixed/enh

  let blueCount = 0;
  let redCount = 0;
  let mixedCount = 0;
  let enhCount = 0;
  let sumWashout = 0;
  let bestScore = -1;
  let bestPx = { x: Math.floor(width / 2), y: Math.floor(height / 2) };

  const dxShift = Math.round(Number(regShiftX) || 0);
  const dyShift = Math.round(Number(regShiftY) || 0);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      const sx = Math.min(width - 1, Math.max(0, x + dxShift));
      const sy = Math.min(height - 1, Math.max(0, y + dyShift));
      const dVal = delayed[sy * width + sx];
      const eVal = early[idx];
      const delta = dVal - eVal;
      deltaMap[idx] = delta;

      if (Math.max(eVal, dVal) > enhCutoff) {
        enhCount += 1;
        if (delta <= -deltaThreshold) {
          classMap[idx] = 1; // Blue: contrast washout (viable tumor)
          blueCount += 1;
          sumWashout += -delta;
        } else if (delta >= deltaThreshold) {
          classMap[idx] = 2; // Red: contrast pooling (radiation necrosis)
          redCount += 1;
        } else {
          classMap[idx] = 3; // Indeterminate enhancing rim
          mixedCount += 1;
        }
      }
    }
  }

  // Locate peak 3x3 contiguous Blue cluster for stereotactic biopsy targeting
  for (let y = 2; y < height - 2; y += 1) {
    for (let x = 2; x < width - 2; x += 1) {
      const idx = y * width + x;
      if (classMap[idx] !== 1) continue;
      let neighborhoodScore = 0;
      for (let oy = -2; oy <= 2; oy += 1) {
        for (let ox = -2; ox <= 2; ox += 1) {
          const nIdx = (y + oy) * width + (x + ox);
          if (classMap[nIdx] === 1) {
            neighborhoodScore += -deltaMap[nIdx];
          } else if (classMap[nIdx] === 2) {
            neighborhoodScore -= 0.4; // Penalize borders adjacent to necrosis
          }
        }
      }
      if (neighborhoodScore > bestScore) {
        bestScore = neighborhoodScore;
        bestPx = { x, y };
      }
    }
  }

  const activeTrams = blueCount + redCount;
  const blueFractionPct = activeTrams > 0 ? (blueCount / activeTrams) * 100 : 0;
  const redFractionPct = activeTrams > 0 ? (redCount / activeTrams) * 100 : 0;
  const meanWashout = blueCount > 0 ? sumWashout / blueCount : 0;

  // Steroid taper & BBB permeability adjustment
  const dex = Math.max(0, Number(dexMg) || 0);
  const steroidSuppressionIndex = Math.min(1, dex / 16);
  let steroidNote = 'Low/absent steroid effect on early gadolinium extravasation.';
  if (dex >= 8 && taperStatus === 'initiated_up') {
    steroidNote =
      'HIGH-DOSE STEROID PSEUDORESPONSE CAUTION (>=8 mg/day escalated): BBB stabilization dampens early T1+C amplitude; even modest Blue washout volume warrants vigilance for active tumor.';
  } else if (dex >= 8) {
    steroidNote =
      'High dexamethasone (>=8 mg/day) reduces capillary leakage; interpret border-zone enhancement alongside T2/FLAIR and Blue washout intensity.';
  } else if (taperStatus === 'tapering_down') {
    steroidNote =
      'Active steroid taper: transient rebound BBB permeability can mimic progression on standard T1+C; rely on Blue vs. Red clearance kinetics.';
  }

  // Combined TRAMs + T1/T2 Lesion Quotient integrated assessment
  const lq = Math.max(0, Math.min(1.5, Number(lesionQuotient) || 0));
  const compositeTumorScore =
    0.65 * (blueFractionPct / 100) +
    0.35 * clamp01((lq - 0.15) / 0.65) +
    (dex >= 8 && blueFractionPct >= 20 ? 0.08 : 0);

  let classification = 'MIXED TREATMENT EFFECT & VIABLE TUMOR';
  let severity = 'warn';
  let mdtRecommendation =
    'Heterogeneous Blue/Red lesion: target stereotactic biopsy or LITT specifically to the Blue contrast-washout focus; avoid Red necrosis core.';

  if (blueFractionPct >= 52 && lq >= 0.45) {
    classification = 'VIABLE HYPERVASCULAR TUMOR PROGRESSION (BLUE DOMINANT)';
    severity = 'danger';
    mdtRecommendation =
      'Active tumor progression supported by Blue contrast clearance and elevated T1/T2 LQ. Prioritize surgical re-resection, targeted biopsy of Blue rim, or salvage therapy.';
  } else if (redFractionPct >= 70 && lq <= 0.35) {
    classification = 'RADIATION NECROSIS / PSEUDOPROGRESSION (RED DOMINANT)';
    severity = 'ok';
    mdtRecommendation =
      'Delayed contrast pooling (Red >70%) and low T1/T2 LQ support radiation necrosis / pseudoprogression. Favor conservative MRI surveillance, steroid taper, or anti-VEGF (bevacizumab) over premature tumor switch.';
  }

  const mmPerPx = fovMm / width;
  const bestTargetMm = {
    xMm: Number(((bestPx.x - width / 2) * mmPerPx).toFixed(1)),
    yMm: Number(((height / 2 - bestPx.y) * mmPerPx).toFixed(1))
  };

  return {
    width,
    height,
    fovMm,
    mmPerPx,
    deltaMap,
    classMap,
    blueCount,
    redCount,
    mixedCount,
    enhCount,
    blueFractionPct: Number(blueFractionPct.toFixed(1)),
    redFractionPct: Number(redFractionPct.toFixed(1)),
    meanWashout: Number(meanWashout.toFixed(3)),
    lesionQuotient: Number(lq.toFixed(2)),
    steroidSuppressionIndex: Number(steroidSuppressionIndex.toFixed(2)),
    steroidNote,
    compositeTumorScore: Number((compositeTumorScore * 100).toFixed(1)),
    classification,
    severity,
    mdtRecommendation,
    bestTargetPx: bestPx,
    bestTargetMm,
    hasViableBlueCluster: bestScore > 0
  };
}

/**
 * Samples local stereotactic biopsy coordinates at a clicked canvas pixel.
 */
export function sampleTramsTargetAtPx(slice, analysis, pxX, pxY) {
  const x = Math.max(0, Math.min(slice.width - 1, Math.round(pxX)));
  const y = Math.max(0, Math.min(slice.height - 1, Math.round(pxY)));
  const idx = y * slice.width + x;
  const eVal = slice.early[idx];
  const dVal = slice.delayed[idx];
  const delta = analysis.deltaMap[idx];
  const cls = analysis.classMap[idx];
  const mmPerPx = analysis.mmPerPx;
  const xMm = Number(((x - slice.width / 2) * mmPerPx).toFixed(1));
  const yMm = Number(((slice.height / 2 - y) * mmPerPx).toFixed(1));

  let zoneLabel = 'Non-Enhancing Parenchyma / Cystic Core';
  let biopsyYield = 'LOW DIAGNOSTIC YIELD — Avoid non-enhancing/necrotic core; redirect trajectory to Blue rim.';
  let yieldSeverity = 'warn';

  if (cls === 1) {
    zoneLabel = 'Blue Contrast Washout (Viable Tumor)';
    biopsyYield = 'OPTIMAL BIOPSY TARGET — Hypervascular viable tumor with rapid gadolinium clearance.';
    yieldSeverity = 'ok';
  } else if (cls === 2) {
    zoneLabel = 'Red Contrast Pooling (Radiation Necrosis)';
    biopsyYield = 'RADIONECROSIS WARNING — High risk of sampling gliotic/necrotic tissue only; shift trajectory toward Blue rim.';
    yieldSeverity = 'danger';
  } else if (cls === 3) {
    zoneLabel = 'Indeterminate Enhancing Border';
    biopsyYield = 'BORDERLINE YIELD — Mixed vascularity; adjust 2-4 mm toward highest Blue washout cluster if feasible.';
    yieldSeverity = 'warn';
  }

  return {
    x,
    y,
    xMm,
    yMm,
    earlyIntensity: Number(eVal.toFixed(3)),
    delayedIntensity: Number(dVal.toFixed(3)),
    deltaT1: Number(delta.toFixed(3)),
    zoneClass: cls,
    zoneLabel,
    biopsyYield,
    yieldSeverity
  };
}

/**
 * Draws synchronized 3-panel TRAMs canvas (Early 5 min | Delayed 60-75 min | TRAMs Color Map)
 * with interactive stereotactic biopsy crosshairs.
 */
export function renderTramsCanvas(canvas, slice, analysis, selectedPx, theme = 'dark') {
  if (!canvas || !slice || !analysis) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const isLight = theme === 'light';

  ctx.fillStyle = isLight ? '#0f172a' : '#060b14';
  ctx.fillRect(0, 0, W, H);

  const pad = 12;
  const headerH = 28;
  const gap = 10;
  const panelSize = Math.min(Math.floor((W - pad * 2 - gap * 2) / 3), H - headerH - pad * 2);
  const topY = headerH + 6;

  // Build offscreen ImageData buffers at native slice dimensions
  const { width, height, early, delayed } = slice;
  const { classMap, deltaMap } = analysis;

  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const octx = off.getContext('2d');

  const panels = [
    { title: '1. Early T1+C (~5 min)', mode: 'early', x0: pad },
    { title: '2. Delayed T1+C (60-75 min)', mode: 'delayed', x0: pad + panelSize + gap },
    { title: '3. TRAMs Map (Blue=Tumor, Red=RN)', mode: 'trams', x0: pad + (panelSize + gap) * 2 }
  ];

  for (const panel of panels) {
    const img = octx.createImageData(width, height);
    const data = img.data;

    for (let i = 0; i < width * height; i += 1) {
      const p = i * 4;
      const eG = Math.round(clamp01(early[i]) * 255);
      const dG = Math.round(clamp01(delayed[i]) * 255);

      if (panel.mode === 'early') {
        data[p] = eG;
        data[p + 1] = eG;
        data[p + 2] = eG;
        data[p + 3] = 255;
      } else if (panel.mode === 'delayed') {
        data[p] = dG;
        data[p + 1] = dG;
        data[p + 2] = dG;
        data[p + 3] = 255;
      } else {
        // TRAMs overlay on anatomical T1 delayed background
        const base = Math.round(clamp01(delayed[i] * 0.72) * 255);
        const cls = classMap[i];
        const mag = Math.min(1, Math.abs(deltaMap[i]) / 0.35);
        if (cls === 1) {
          // Blue washout = viable hypervascular tumor
          data[p] = Math.round(base * 0.25);
          data[p + 1] = Math.round(135 + 95 * mag);
          data[p + 2] = Math.round(215 + 40 * mag);
        } else if (cls === 2) {
          // Red contrast pooling = radiation necrosis / treatment effect
          data[p] = Math.round(210 + 45 * mag);
          data[p + 1] = Math.round(55 + base * 0.15);
          data[p + 2] = Math.round(70 + base * 0.15);
        } else if (cls === 3) {
          // Indeterminate enhancing border (amber tint)
          data[p] = Math.min(255, base + 55);
          data[p + 1] = Math.min(255, base + 35);
          data[p + 2] = Math.max(0, base - 25);
        } else {
          data[p] = base;
          data[p + 1] = base;
          data[p + 2] = base;
        }
        data[p + 3] = 255;
      }
    }

    octx.putImageData(img, 0, 0);
    ctx.drawImage(off, panel.x0, topY, panelSize, panelSize);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(panel.x0, topY, panelSize, panelSize);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(panel.title, panel.x0, 20);

    // Draw recommended optimal Blue target marker (green ring)
    if (analysis.hasViableBlueCluster) {
      const rx = panel.x0 + (analysis.bestTargetPx.x / width) * panelSize;
      const ry = topY + (analysis.bestTargetPx.y / height) * panelSize;
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rx, ry, 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw interactive selected stereotactic biopsy crosshair (amber)
    if (selectedPx) {
      const sx = panel.x0 + (selectedPx.x / width) * panelSize;
      const sy = topY + (selectedPx.y / height) * panelSize;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx - 9, sy);
      ctx.lineTo(sx + 9, sy);
      ctx.moveTo(sx, sy - 9);
      ctx.lineTo(sx, sy + 9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  return { pad, topY, gap, panelSize };
}
