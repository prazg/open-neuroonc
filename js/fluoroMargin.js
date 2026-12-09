/**
 * OpenNeuroOnc — Tab 3: 5-ALA PpIX Ratiometric Fluorescence, Brain-Shift Vector Compensator,
 * WHO CNS5 Context & RANO-Resect Supramarginal Outcome Planner + Printable MDT/OR Report.
 * Grounded in Stummer et al. (2006, PMID 16648043), Karschnia et al. (2023, PMID 35961053 / 37253096),
 * and Louis et al. (2021, PMID 34185076).
 */

export const CAVITY_PHANTOMS = Object.freeze([
  {
    id: 'hgg-classic-core',
    name: 'HGG Cavity: Strong Lava-Red Core + Vague Pink Margin',
    clinicalNote: '405 nm blue excitation reveals central solid tumor (R/B >= 2.1, lava-red) ringed by vague salmon-pink infiltrative rim (R/B 1.15-2.1) within blue normal white matter.',
    defaultWhoEntity: 'gbm_idh_wt'
  },
  {
    id: 'eloquent-vague-margin',
    name: 'Eloquent Margin Corridor: Vague Pink Infiltrative Rim',
    clinicalNote: 'Contrast-enhancing core removed; residual vague pink 5-ALA fluorescence along subcortical corridor guides supramarginal RANO-Resect Class 1 vs. functional preservation.',
    defaultWhoEntity: 'gbm_idh_wt'
  },
  {
    id: 'blood-quenched-trap',
    name: 'Blood-Pooled Cavity: Hemoglobin Quenching Trap',
    clinicalNote: 'Pooled blood in dependent surgical cavity absorbs 405 nm excitation and 635 nm PpIX emission — false-negative dark floor until suctioned and irrigated.',
    defaultWhoEntity: 'astro_idh_mut_g4'
  }
]);

export const WHO_CNS5_ENTITIES = Object.freeze([
  {
    id: 'gbm_idh_wt',
    label: 'Glioblastoma, IDH-wildtype (WHO CNS5 Grade 4)',
    alaSensitivity: 'High (~85-95% strong core fluorescence)',
    ranoNote: 'RANO-Resect Class 1 (0 cm³ CE + <=5 cm³ non-CE) and Class 2A (0 cm³ CE) confer longest overall survival in IDH-wildtype GBM (Karschnia 2023).'
  },
  {
    id: 'astro_idh_mut_g4',
    label: 'Astrocytoma, IDH-mutant (WHO CNS5 Grade 4)',
    alaSensitivity: 'Moderate-High (focal bright core + variable pink margin)',
    ranoNote: 'Maximal CE + non-CE resection remains strongly prognostic; validate 5-ALA margins alongside T2-FLAIR boundaries.'
  },
  {
    id: 'astro_idh_mut_low',
    label: 'Astrocytoma, IDH-mutant (WHO CNS5 Grade 2-3)',
    alaSensitivity: 'Low (~10-25% focal hotspots only; mostly non-fluorescent)',
    ranoNote: 'Predominantly non-CE disease; non-CE FLAIR volume reduction & functional awake/IONM mapping supersede 5-ALA fluorescence.'
  },
  {
    id: 'oligo_1p19q',
    label: 'Oligodendroglioma, IDH-mutant & 1p/19q-codeleted (WHO Grade 2-3)',
    alaSensitivity: 'Low (occasional anaplastic Grade 3 foci fluoresce)',
    ranoNote: 'Maximal safe resection of non-CE FLAIR disease improves progression-free survival while preserving eloquent cortex/subcortical tracts.'
  }
]);

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Generates synthetic 180x180 405 nm 5-ALA microscope RGBA buffer.
 */
export function generateCavityPhantomRgba(phantomId, size = 180) {
  const phantom = CAVITY_PHANTOMS.find((p) => p.id === phantomId) || CAVITY_PHANTOMS[0];
  const data = new Uint8ClampedArray(size * size * 4);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const maxR = size * 0.47;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;
      const distCenter = Math.hypot(x - cx, y - cy);
      if (distCenter > maxR) {
        data[idx] = 6;
        data[idx + 1] = 11;
        data[idx + 2] = 20;
        data[idx + 3] = 255;
        continue;
      }

      const vignette = 1 - 0.28 * Math.pow(distCenter / maxR, 2);
      const tex = Math.sin(x * 0.21) * Math.cos(y * 0.19) * 10;

      // Baseline 405 nm blue-violet illuminated brain parenchyma
      let r = (46 + tex * 0.5) * vignette;
      let g = (58 + tex * 0.6) * vignette;
      let b = (148 + tex) * vignette;

      if (phantom.id === 'hgg-classic-core') {
        const dCore = Math.hypot((x - (cx - 8)) / 24, (y - (cy - 6)) / 20);
        const dMargin = Math.hypot((x - cx) / 46, (y - cy) / 40);
        if (dCore < 1.0) {
          const coreW = 1 - 0.35 * dCore;
          r = (232 * coreW + 30) * vignette;
          g = (44 * coreW + 18) * vignette;
          b = (74 * coreW + 25) * vignette;
        } else if (dMargin < 1.0) {
          const pinkW = 1 - Math.max(0, (dMargin - 0.45) / 0.55);
          r = (r * (1 - pinkW) + 195 * pinkW) * vignette;
          g = (g * (1 - pinkW) + 74 * pinkW) * vignette;
          b = (b * (1 - pinkW) + 126 * pinkW) * vignette;
        }
      } else if (phantom.id === 'eloquent-vague-margin') {
        // Upper-right vague pink infiltrative margin; resected lower-left normal parenchyma
        const dPink = Math.hypot((x - (cx + 18)) / 36, (y - (cy - 14)) / 32);
        const hotSpot = Math.hypot((x - (cx + 26)) / 10, (y - (cy - 20)) / 9);
        if (hotSpot < 1.0) {
          r = 225 * vignette;
          g = 55 * vignette;
          b = 85 * vignette;
        } else if (dPink < 1.0) {
          const w = 0.85 * (1 - dPink * 0.55);
          r = r * (1 - w) + 182 * w;
          g = g * (1 - w) + 74 * w;
          b = b * (1 - w) + 124 * w;
        }
      } else {
        // Blood-pooled dependent floor quenching central PpIX
        const dTumor = Math.hypot((x - cx) / 44, (y - cy) / 38);
        const dBlood = Math.hypot((x - (cx + 4)) / 22, (y - (cy + 16)) / 18);
        if (dTumor < 1.0) {
          r = 212 * vignette;
          g = 56 * vignette;
          b = 86 * vignette;
        }
        if (dBlood < 1.0) {
          // Hemoglobin strongly quenches both blue excitation and red emission
          r = 16 + tex * 0.2;
          g = 12;
          b = 18;
        }
      }

      data[idx] = clampByte(r);
      data[idx + 1] = clampByte(g);
      data[idx + 2] = clampByte(b);
      data[idx + 3] = 255;
    }
  }

  return {
    id: phantom.id,
    label: phantom.name,
    width: size,
    height: size,
    rgba: data
  };
}

/**
 * Extracts local RGB image pixels into a standardized square buffer purely in browser memory.
 */
export function extractMicroscopeRgba(imgEl, targetSize = 180) {
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(imgEl, 0, 0, targetSize, targetSize);
  const imgData = ctx.getImageData(0, 0, targetSize, targetSize);
  return {
    id: 'local-microscope-frame',
    label: 'Local Microscope Frame (Zero-PHI)',
    width: targetSize,
    height: targetSize,
    rgba: imgData.data
  };
}

/**
 * Computes Red-to-Blue PpIX ratiometric classification across the surgical cavity.
 */
export function analyzePpIXFrame(frame, options = {}) {
  const strongRatioCutoff = Math.max(1.4, Number(options.strongRatioCutoff) || 2.1);
  const pinkRatioCutoff = Math.max(0.95, Number(options.pinkRatioCutoff) || 1.15);
  const darkQuenchCutoff = Math.max(10, Number(options.darkQuenchCutoff) || 30);

  const { width, height, rgba } = frame;
  const n = width * height;
  const classMap = new Uint8Array(n); // 0=outside/mask, 1=strong_core, 2=pink_margin, 3=non_fluorescent, 4=quenched_blood
  const ratioMap = new Float32Array(n);

  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxR = width * 0.46;

  let roiCount = 0;
  let strongCount = 0;
  let pinkCount = 0;
  let normalCount = 0;
  let quenchedCount = 0;
  let fluorRatioSum = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      const p = idx * 4;
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > maxR && frame.id !== 'local-microscope-frame') {
        continue;
      }
      const r = rgba[p];
      const g = rgba[p + 1];
      const b = rgba[p + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const rbRatio = r / Math.max(b, 14);
      ratioMap[idx] = rbRatio;
      roiCount += 1;

      if (luma < darkQuenchCutoff) {
        classMap[idx] = 4; // Quenched blood / shadow
        quenchedCount += 1;
      } else if (rbRatio >= strongRatioCutoff && r >= 90) {
        classMap[idx] = 1; // Strong glowing PpIX core
        strongCount += 1;
        fluorRatioSum += rbRatio;
      } else if (rbRatio >= pinkRatioCutoff && r >= 65) {
        classMap[idx] = 2; // Vague pink infiltrative margin
        pinkCount += 1;
        fluorRatioSum += rbRatio;
      } else {
        classMap[idx] = 3; // Non-fluorescent parenchyma
        normalCount += 1;
      }
    }
  }

  const denom = Math.max(1, roiCount);
  const strongCorePct = (strongCount / denom) * 100;
  const pinkMarginPct = (pinkCount / denom) * 100;
  const nonFluorescentPct = (normalCount / denom) * 100;
  const quenchedPct = (quenchedCount / denom) * 100;
  const fluorTotal = strongCount + pinkCount;
  const meanFluorRb = fluorTotal > 0 ? fluorRatioSum / fluorTotal : 0;

  let guidanceSeverity = 'ok';
  let guidanceText =
    'Cavity floor predominantly non-fluorescent parenchyma; check subcortical functional tracts before any further margin expansion.';

  if (quenchedPct >= 12) {
    guidanceSeverity = 'warn';
    guidanceText = `BLOOD / SHADOW QUENCHING ALERT (${quenchedPct.toFixed(1)}% dark ROI): Hemoglobin absorbs 405 nm excitation and 635 nm emission — suction pooled blood and irrigate before declaring margin negative.`;
  } else if (strongCorePct >= 5) {
    guidanceSeverity = 'danger';
    guidanceText = `STRONG PpIX CORE RESIDUAL (${strongCorePct.toFixed(1)}% strong red, ${pinkMarginPct.toFixed(1)}% pink rim): Active proliferating tumor remains in cavity — resect strong glowing tissue if outside eloquent CST/language tracks.`;
  } else if (pinkMarginPct >= 4) {
    guidanceSeverity = 'warn';
    guidanceText = `VAGUE PINK INFILTRATIVE MARGIN (${pinkMarginPct.toFixed(1)}% pink rim): Low-density glioma infiltration — integrate subcortical mapping (1 mA ≈ 1 mm) to balance RANO-Resect Class 1 vs. neurological deficit.`;
  }

  return {
    width,
    height,
    classMap,
    ratioMap,
    roiCount,
    strongCorePct: Number(strongCorePct.toFixed(1)),
    pinkMarginPct: Number(pinkMarginPct.toFixed(1)),
    nonFluorescentPct: Number(nonFluorescentPct.toFixed(1)),
    quenchedPct: Number(quenchedPct.toFixed(1)),
    meanFluorRb: Number(meanFluorRb.toFixed(2)),
    guidanceSeverity,
    guidanceText
  };
}

/**
 * Samples local RGB and R/B PpIX fluorescence ratio at clicked cavity coordinate.
 */
export function samplePpIXPixel(frame, analysis, pxX, pxY) {
  const x = Math.max(0, Math.min(frame.width - 1, Math.round(pxX)));
  const y = Math.max(0, Math.min(frame.height - 1, Math.round(pxY)));
  const idx = y * frame.width + x;
  const p = idx * 4;
  const r = frame.rgba[p];
  const g = frame.rgba[p + 1];
  const b = frame.rgba[p + 2];
  const cls = analysis.classMap[idx];
  const rbRatio = Number(analysis.ratioMap[idx].toFixed(2));

  const labels = {
    0: 'Outside Illuminated Aperture',
    1: 'Strong Glowing Core (Solid Tumor PpIX)',
    2: 'Vague Pink Infiltrative Margin',
    3: 'Non-Fluorescent Parenchyma',
    4: 'Blood Pool / Shadow Quenching (Suction Required)'
  };

  return {
    x,
    y,
    r,
    g,
    b,
    rbRatio,
    zoneClass: cls,
    zoneLabel: labels[cls] || 'Unclassified'
  };
}

/**
 * Draws side-by-side 405 nm raw surgical cavity vs. PpIX ratiometric classification map.
 */
export function renderPpIXCanvas(canvas, frame, analysis, selectedPx, theme = 'dark') {
  if (!canvas || !frame || !analysis) return null;
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const isLight = theme === 'light';

  ctx.fillStyle = isLight ? '#0f172a' : '#060b14';
  ctx.fillRect(0, 0, W, H);

  const pad = 14;
  const headerH = 26;
  const gap = 16;
  const panelSize = Math.min(Math.floor((W - pad * 2 - gap) / 2), H - headerH - pad * 2);
  const topY = headerH + 8;

  const { width, height, rgba } = frame;
  const { classMap } = analysis;

  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const octx = off.getContext('2d');

  // Panel 1: Raw 405 nm frame
  const rawImg = octx.createImageData(width, height);
  rawImg.data.set(rgba);
  octx.putImageData(rawImg, 0, 0);
  ctx.drawImage(off, pad, topY, panelSize, panelSize);

  // Panel 2: Ratiometric PpIX classification map
  const clsImg = octx.createImageData(width, height);
  const cd = clsImg.data;
  for (let i = 0; i < width * height; i += 1) {
    const p = i * 4;
    const c = classMap[i];
    if (c === 1) {
      cd[p] = 244;
      cd[p + 1] = 63;
      cd[p + 2] = 94; // Strong crimson-rose core
    } else if (c === 2) {
      cd[p] = 244;
      cd[p + 1] = 162;
      cd[p + 2] = 185; // Salmon-pink infiltrative margin
    } else if (c === 3) {
      cd[p] = 30;
      cd[p + 1] = 64;
      cd[p + 2] = 128; // Non-fluorescent blue parenchyma
    } else if (c === 4) {
      cd[p] = 245;
      cd[p + 1] = 158;
      cd[p + 2] = 11; // Amber warning for blood/shadow quenching
    } else {
      cd[p] = 8;
      cd[p + 1] = 13;
      cd[p + 2] = 24;
    }
    cd[p + 3] = 255;
  }
  octx.putImageData(clsImg, 0, 0);
  const p2X = pad + panelSize + gap;
  ctx.drawImage(off, p2X, topY, panelSize, panelSize);

  const panels = [
    { x0: pad, title: '1. 405 nm Blue-Light Microscope Frame' },
    { x0: p2X, title: '2. R/B PpIX Ratiometric Margin Classifier' }
  ];

  for (const pn of panels) {
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(pn.x0, topY, panelSize, panelSize);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(pn.title, pn.x0, 20);

    if (selectedPx) {
      const sx = pn.x0 + (selectedPx.x / width) * panelSize;
      const sy = topY + (selectedPx.y / height) * panelSize;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx - 8, sy);
      ctx.lineTo(sx + 8, sy);
      ctx.moveTo(sx, sy - 8);
      ctx.lineTo(sx, sy + 8);
      ctx.stroke();
    }
  }

  return { pad, topY, gap, panelSize };
}

/**
 * Computes analytical CSF / gravity brain-shift displacement vector (mm).
 */
export function computeBrainShiftVector(input = {}) {
  const gravityAxis = input.gravityAxis || 'vertex_supine';
  const csfMl = Math.max(0, Number(input.csfDrainageMl) || 0);
  const depthMm = Math.max(5, Number(input.cavityDepthMm) || 35);
  const cystDecompressed = Boolean(input.cystDecompressed);
  const mannitolGiven = Boolean(input.mannitolGiven);
  const navX = Number(input.navXMm) || 0;
  const navY = Number(input.navYMm) || 0;
  const navZ = Number(input.navZMm) || 0;

  // Analytical CSF + gravity displacement magnitude (mm)
  const rawShift =
    0.11 * csfMl +
    0.04 * depthMm +
    (cystDecompressed ? 2.8 : 0) +
    (mannitolGiven ? 1.2 : 0);
  const magnitudeMm = Number(Math.min(18.0, Math.max(0, rawShift)).toFixed(1));

  const dirVectors = {
    vertex_supine: { x: -0.15, y: -0.88, z: -0.45 },
    lateral_left: { x: -0.92, y: -0.25, z: -0.30 },
    lateral_right: { x: 0.92, y: -0.25, z: -0.30 },
    park_bench: { x: -0.65, y: -0.58, z: -0.49 }
  };
  const v = dirVectors[gravityAxis] || dirVectors.vertex_supine;
  const dxMm = Number((v.x * magnitudeMm).toFixed(1));
  const dyMm = Number((v.y * magnitudeMm).toFixed(1));
  const dzMm = Number((v.z * magnitudeMm).toFixed(1));

  const compensated = {
    xMm: Number((navX + dxMm).toFixed(1)),
    yMm: Number((navY + dyMm).toFixed(1)),
    zMm: Number((navZ + dzMm).toFixed(1))
  };

  let shiftSeverity = 'ok';
  let shiftAlert = 'Minimal brain-shift (<2.5 mm); neuronavigation retains acceptable registration accuracy.';
  if (magnitudeMm >= 5.0) {
    shiftSeverity = 'danger';
    shiftAlert = `CRITICAL NAVIGATION DRIFT (${magnitudeMm} mm >= 5 mm): Do NOT rely solely on pre-op MRI navigation at deep margins — verify visually with 5-ALA PpIX fluorescence, iUS, or subcortical To5 stimulation.`;
  } else if (magnitudeMm >= 2.5) {
    shiftSeverity = 'warn';
    shiftAlert = `MODERATE BRAIN-SHIFT (${magnitudeMm} mm): Re-register against anatomical sulcal/ventricular landmarks and cross-check 5-ALA margins.`;
  }

  return {
    gravityAxis,
    magnitudeMm,
    dxMm,
    dyMm,
    dzMm,
    compensated,
    shiftSeverity,
    shiftAlert
  };
}

/**
 * Computes RANO-Resect Class 1-4 (Karschnia et al. 2023, PMID 35961053 / 37253096)
 * with WHO CNS5 (Louis et al. 2021, PMID 34185076) molecular integration.
 */
export function computeRanoResect(input = {}) {
  const whoEntityId = input.whoEntityId || 'gbm_idh_wt';
  const entity = WHO_CNS5_ENTITIES.find((e) => e.id === whoEntityId) || WHO_CNS5_ENTITIES[0];

  const preCeCm3 = Math.max(0, Number(input.preCeCm3) || 0);
  const resCeCm3 = Math.max(0, Number(input.resCeCm3) || 0);
  const preNonCeCm3 = Math.max(0, Number(input.preNonCeCm3) || 0);
  const resNonCeCm3 = Math.max(0, Number(input.resNonCeCm3) || 0);
  const biopsyOnly = Boolean(input.biopsyOnly);

  const eorCePct = preCeCm3 > 0 ? Math.max(0, Math.min(100, ((preCeCm3 - resCeCm3) / preCeCm3) * 100)) : 100;
  const eorNonCePct =
    preNonCeCm3 > 0 ? Math.max(0, Math.min(100, ((preNonCeCm3 - resNonCeCm3) / preNonCeCm3) * 100)) : 100;

  let ranoClass = 'Class 2A · Maximal CE Resection (Complete CE)';
  let severity = 'ok';
  let prognosisNote =
    '0 cm³ residual CE tumor with >5 cm³ residual non-CE tumor; superior survival compared with incomplete CE resection (Karschnia 2023).';

  if (biopsyOnly || (preCeCm3 > 0 && resCeCm3 / preCeCm3 > 0.85)) {
    ranoClass = 'Class 4 · Biopsy / No Macroscopic Reduction';
    severity = 'danger';
    prognosisNote =
      'Diagnostic biopsy or minimal cytoreduction; prioritize molecular WHO CNS5 profiling and timely adjuvant chemoradiotherapy.';
  } else if (resCeCm3 <= 0.05 && resNonCeCm3 <= 5.0) {
    ranoClass = 'Class 1 · Supramaximal CE Resection';
    severity = 'ok';
    prognosisNote =
      '0 cm³ residual CE tumor AND <=5 cm³ residual non-CE FLAIR tumor — highest RANO-Resect survival tier when functional tracts preserved.';
  } else if (resCeCm3 <= 0.05) {
    ranoClass = 'Class 2A · Maximal CE Resection (Complete CE)';
    severity = 'ok';
    prognosisNote =
      'Complete elimination of contrast-enhancing tumor (0 cm³ residual CE, >5 cm³ non-CE).';
  } else if (resCeCm3 <= 1.0) {
    ranoClass = 'Class 2B · Maximal CE Resection (Near-Total <= 1 cm³)';
    severity = 'warn';
    prognosisNote =
      'Near-total CE resection (<=1 cm³ residual CE). Evaluate if residual focus corresponds to eloquent margin vs. resectable 5-ALA-positive focus.';
  } else if (resCeCm3 <= 5.0) {
    ranoClass = 'Class 3A · Submaximal CE Resection (> 1 to <= 5 cm³)';
    severity = 'warn';
    prognosisNote =
      'Subtotal CE resection (>1 to <=5 cm³ residual CE); review intraoperative brain-shift / vascular constraints.';
  } else {
    ranoClass = 'Class 3B · Submaximal Partial CE Resection (> 5 cm³)';
    severity = 'danger';
    prognosisNote =
      'Partial CE resection (>5 cm³ residual CE); check whether deep eloquent involvement limited cytoreduction.';
  }

  return {
    entity,
    preCeCm3: Number(preCeCm3.toFixed(1)),
    resCeCm3: Number(resCeCm3.toFixed(2)),
    preNonCeCm3: Number(preNonCeCm3.toFixed(1)),
    resNonCeCm3: Number(resNonCeCm3.toFixed(2)),
    eorCePct: Number(eorCePct.toFixed(1)),
    eorNonCePct: Number(eorNonCePct.toFixed(1)),
    ranoClass,
    severity,
    prognosisNote
  };
}

/**
 * Generates clean Black-and-White printable MDT / OR summary card HTML inside #printable-report.
 */
export function formatPrintableReportHtml({ caseId, tramsSummary, biopsySample, gpaSummary, bmvSummary, srsSummary, ppixSummary, shiftSummary, ranoSummary }) {
  const esc = (s) =>
    String(s ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');

  const timestampUtc = new Date().toISOString();

  return `
    <div style="border-bottom: 2px solid #000; padding-bottom: 8pt; margin-bottom: 10pt;">
      <h1 style="margin:0; font-size: 15pt;">OpenNeuroOnc — Neuro-Oncology MDT &amp; OR Summary Card</h1>
      <p style="margin:4pt 0 0; font-size:9.5pt;">
        <strong>De-Identified Case ID:</strong> ${esc(caseId)} &nbsp;|&nbsp;
        <strong>Generated (UTC):</strong> ${esc(timestampUtc)} &nbsp;|&nbsp;
        <strong>Governance:</strong> Non-SaMD Educational / Research Tool · Zero-PHI
      </p>
    </div>

    <table>
      <thead>
        <tr><th style="width:24%;">Clinical Domain</th><th>Quantitative Summary &amp; Actionable Decision Support</th></tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>1. TRAMs Contrast Clearance &amp; Biopsy Target</strong><br/>(Zach 2015, PMID 25452395)</td>
          <td>
            <strong>Classification:</strong> ${esc(tramsSummary.classification)}<br/>
            <strong>Blue Washout / Red Pooling:</strong> ${esc(tramsSummary.blueFractionPct)}% Blue vs. ${esc(tramsSummary.redFractionPct)}% Red | <strong>T1/T2 LQ:</strong> ${esc(tramsSummary.lesionQuotient)}<br/>
            <strong>Steroid Guidance:</strong> ${esc(tramsSummary.steroidNote)}<br/>
            <strong>Recommended Blue Target:</strong> (${esc(tramsSummary.bestTargetMm.xMm)}, ${esc(tramsSummary.bestTargetMm.yMm)}) mm &nbsp;|&nbsp;
            <strong>Selected Sample:</strong> (${esc(biopsySample.xMm)}, ${esc(biopsySample.yMm)}) mm — ${esc(biopsySample.zoneLabel)}
          </td>
        </tr>
        <tr>
          <td><strong>2. Molecular DS-GPA &amp; BMV</strong><br/>(Sperduto 2020, PMID 32931399)</td>
          <td>
            <strong>Cohort &amp; Score:</strong> ${esc(gpaSummary.cohort)} · <strong>DS-GPA = ${esc(gpaSummary.totalScore)} / 4.0</strong> (${esc(gpaSummary.tier)})<br/>
            <strong>Molecular Profile:</strong> ${esc(gpaSummary.molecularSummary)}<br/>
            <strong>Brain Metastasis Velocity:</strong> ${esc(bmvSummary.bmvPerYear)} mets/yr (${esc(bmvSummary.riskGroup)}) — ${esc(bmvSummary.recommendation)}
          </td>
        </tr>
        <tr>
          <td><strong>3. Multi-Target SRS V12Gy Planner</strong></td>
          <td>
            <strong>Lesions:</strong> ${esc(srsSummary.lesions.length)} | <strong>Total GTV:</strong> ${esc(srsSummary.totalGtvCm3)} cm³ |
            <strong>Net Cumulative V12Gy:</strong> ${esc(srsSummary.netCumulativeV12Cm3)} cm³ (${esc(srsSummary.fractionCount)}-fx schedule)<br/>
            <strong>Plan Status:</strong> ${esc(srsSummary.planBanner)}
          </td>
        </tr>
        <tr>
          <td><strong>4. 5-ALA PpIX, Brain-Shift &amp; RANO-Resect</strong><br/>(PMIDs 16648043, 35961053, 37253096, 34185076)</td>
          <td>
            <strong>5-ALA PpIX Frame:</strong> Strong Core ${esc(ppixSummary.strongCorePct)}% | Pink Margin ${esc(ppixSummary.pinkMarginPct)}% | Blood-Quenched ${esc(ppixSummary.quenchedPct)}% (Mean R/B: ${esc(ppixSummary.meanFluorRb)})<br/>
            <strong>Brain-Shift Vector:</strong> |Δs| = ${esc(shiftSummary.magnitudeMm)} mm (${esc(shiftSummary.dxMm)}, ${esc(shiftSummary.dyMm)}, ${esc(shiftSummary.dzMm)} mm)<br/>
            <strong>WHO CNS5 Entity:</strong> ${esc(ranoSummary.entity.label)}<br/>
            <strong>RANO-Resect Class:</strong> ${esc(ranoSummary.ranoClass)} (Residual CE: ${esc(ranoSummary.resCeCm3)} cm³, Residual Non-CE: ${esc(ranoSummary.resNonCeCm3)} cm³; CE EOR ${esc(ranoSummary.eorCePct)}%)
          </td>
        </tr>
      </tbody>
    </table>

    <p style="font-size:8.5pt; margin-top:8pt;">
      Disclaimer: OpenNeuroOnc is educational and decision-reference software only (Non-SaMD). Confirm all imaging coordinates, radiosurgery isodose volumes, and histological metrics on certified clinical systems.
    </p>
  `;
}
