/**
 * Main Application Controller for OpenNeuroOnc
 * Coordinates Tab 1 (TRAMs Clearance & Biopsy), Tab 2 (Molecular DS-GPA, BMV & Multi-Target SRS V12Gy),
 * Tab 3 (5-ALA PpIX Ratiometric Margin, Brain-Shift & WHO CNS5 RANO-Resect), Theme, and Printable MDT/OR Card.
 */

import {
  EVIDENCE_REFERENCES,
  TRAMS_PHANTOMS,
  analyzeTramsSlice,
  extractImageGrayGrid,
  generateTramsPhantomSlice,
  parseTramsJson,
  renderTramsCanvas,
  sampleTramsTargetAtPx
} from './tramsEngine.js';
import {
  DS_GPA_COHORTS,
  MET_PLAN_PRESETS,
  analyzeMultiLesionSrs,
  computeBmv,
  computeMolecularDsGpa,
  renderMets3dCanvas
} from './metsSrs.js';
import {
  CAVITY_PHANTOMS,
  WHO_CNS5_ENTITIES,
  analyzePpIXFrame,
  computeBrainShiftVector,
  computeRanoResect,
  formatPrintableReportHtml,
  generateCavityPhantomRgba,
  renderPpIXCanvas,
  samplePpIXPixel
} from './fluoroMargin.js';

const THEME_KEY = 'open-neuroonc.v1.theme';

const state = {
  theme: 'dark',
  activeTab: '1',
  // Tab 1 TRAMs state
  tramsPhantomId: TRAMS_PHANTOMS[0].id,
  tramsSlice: null,
  tramsAnalysis: null,
  tramsLayout: null,
  tramsSelectedPx: { ...TRAMS_PHANTOMS[0].recommendedTargetPx },
  tramsBiopsySample: null,
  customEarlyGrid: null,
  customDelayedGrid: null,
  // Tab 2 DS-GPA, BMV & SRS state
  srsPresetId: MET_PLAN_PRESETS[0].id,
  lesions: MET_PLAN_PRESETS[0].lesions.map((l) => ({ ...l })),
  selectedLesionId: MET_PLAN_PRESETS[0].lesions[0].id,
  projectedLesions: [],
  gpaSummary: null,
  bmvSummary: null,
  srsSummary: null,
  // Tab 3 5-ALA, Brain-Shift & RANO-Resect state
  ppixPhantomId: CAVITY_PHANTOMS[0].id,
  ppixFrame: null,
  ppixAnalysis: null,
  ppixLayout: null,
  ppixSelectedPx: { x: 84, y: 84 },
  shiftSummary: null,
  ranoSummary: null
};

function esc(v) {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function downloadBlob(textOrBuf, filename, mime) {
  const blob = new Blob([textOrBuf], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ==========================================================================
   Theme Management
   ========================================================================== */
function applyTheme(theme) {
  state.theme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  const btn = document.getElementById('theme-toggle');
  const label = document.getElementById('theme-toggle-label');
  const icon = document.getElementById('theme-toggle-icon');
  if (btn) {
    const isLight = state.theme === 'light';
    btn.setAttribute('aria-pressed', String(isLight));
    btn.setAttribute('aria-label', isLight ? 'Switch to dark obsidian theme' : 'Switch to light ivory-slate theme');
    if (label) label.textContent = isLight ? 'Dark Theme' : 'Light Theme';
    if (icon) {
      icon.innerHTML = isLight
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><line x1="12" y1="2" x2="12" y2="4.5"/><line x1="12" y1="19.5" x2="12" y2="22"/><line x1="4.9" y1="4.9" x2="6.7" y2="6.7"/><line x1="17.3" y1="17.3" x2="19.1" y2="19.1"/><line x1="2" y1="12" x2="4.5" y2="12"/><line x1="19.5" y1="12" x2="22" y2="12"/><line x1="4.9" y1="19.1" x2="6.7" y2="17.3"/><line x1="17.3" y1="6.7" x2="19.1" y2="4.9"/></svg>';
    }
  }
  try {
    window.localStorage.setItem(THEME_KEY, state.theme);
  } catch {
    // Ignore restricted storage
  }
  redrawTrams();
  redrawSrsCanvas();
  redrawPpIX();
}

/* ==========================================================================
   Tab Navigation
   ========================================================================== */
function switchTab(tabNum) {
  state.activeTab = String(tabNum);
  for (let i = 1; i <= 3; i += 1) {
    const btn = document.getElementById(`tab-btn-${i}`);
    const panel = document.getElementById(`tab-panel-${i}`);
    const active = String(i) === state.activeTab;
    if (btn) btn.setAttribute('aria-selected', String(active));
    if (panel) panel.hidden = !active;
  }
  if (state.activeTab === '1') redrawTrams();
  if (state.activeTab === '2') redrawSrsCanvas();
  if (state.activeTab === '3') redrawPpIX();
}

/* ==========================================================================
   Tab 1: TRAMs Contrast Clearance & Biopsy Targeter
   ========================================================================== */
function renderTramsPhantomChips() {
  const grid = document.getElementById('trams-phantom-grid');
  if (!grid) return;
  grid.innerHTML = TRAMS_PHANTOMS.map(
    (p) => `
      <button type="button" class="preset-chip" data-trams-id="${esc(p.id)}" aria-pressed="${String(p.id === state.tramsPhantomId)}">
        <span class="preset-chip-title">${esc(p.name)}</span>
        <span class="preset-chip-meta">Default T1/T2 LQ: ${esc(p.defaultLq)}</span>
      </button>
    `
  ).join('');
  const active = TRAMS_PHANTOMS.find((p) => p.id === state.tramsPhantomId) || TRAMS_PHANTOMS[0];
  document.getElementById('trams-phantom-context').textContent = active.clinicalContext;
}

function loadTramsPhantom(phantomId) {
  state.tramsPhantomId = phantomId;
  const phantom = TRAMS_PHANTOMS.find((p) => p.id === phantomId) || TRAMS_PHANTOMS[0];
  state.customEarlyGrid = null;
  state.customDelayedGrid = null;
  state.tramsSlice = generateTramsPhantomSlice(phantom.id, 160);
  state.tramsSelectedPx = { ...phantom.recommendedTargetPx };
  document.getElementById('trams-lq-input').value = String(phantom.defaultLq);
  document.getElementById('trams-dex-input').value = String(phantom.defaultDexMg);
  document.getElementById('trams-taper-select').value = phantom.defaultTaper;
  document.getElementById('trams-reg-dx').value = '0';
  document.getElementById('trams-reg-dy').value = '0';
  renderTramsPhantomChips();
  updateTramsUi();
}

function updateTramsUi() {
  if (!state.tramsSlice) return;
  const deltaThreshold = parseFloat(document.getElementById('trams-delta-range').value) || 0.09;
  document.getElementById('trams-delta-label').textContent = deltaThreshold.toFixed(2);

  const analysis = analyzeTramsSlice(state.tramsSlice, {
    deltaThreshold,
    regShiftX: parseInt(document.getElementById('trams-reg-dx').value, 10) || 0,
    regShiftY: parseInt(document.getElementById('trams-reg-dy').value, 10) || 0,
    lesionQuotient: parseFloat(document.getElementById('trams-lq-input').value) || 0.5,
    dexMg: parseFloat(document.getElementById('trams-dex-input').value) || 0,
    taperStatus: document.getElementById('trams-taper-select').value
  });

  state.tramsAnalysis = analysis;
  state.tramsBiopsySample = sampleTramsTargetAtPx(state.tramsSlice, analysis, state.tramsSelectedPx.x, state.tramsSelectedPx.y);

  document.getElementById('trams-blue-pct-val').textContent = `${analysis.blueFractionPct}%`;
  document.getElementById('trams-red-pct-val').textContent = `${analysis.redFractionPct}%`;
  document.getElementById('trams-lq-val').textContent = analysis.lesionQuotient.toFixed(2);
  document.getElementById('trams-best-mm-val').textContent = `${analysis.bestTargetMm.xMm}, ${analysis.bestTargetMm.yMm}`;

  const clsBox = document.getElementById('trams-classification-alert');
  clsBox.className = `alert-box alert-box--${analysis.severity}`;
  clsBox.innerHTML = `<strong>${esc(analysis.classification)}</strong><br/>${esc(analysis.mdtRecommendation)}`;

  const stBox = document.getElementById('trams-steroid-alert');
  stBox.className = 'alert-box alert-box--info';
  stBox.innerHTML = `<strong>Steroid &amp; BBB Context:</strong> ${esc(analysis.steroidNote)}`;

  const s = state.tramsBiopsySample;
  const bioBox = document.getElementById('trams-biopsy-readout');
  bioBox.className = `alert-box alert-box--${s.yieldSeverity}`;
  bioBox.innerHTML = `
    <strong>Stereotactic Biopsy Sample (${esc(s.xMm)} mm, ${esc(s.yMm)} mm) — ${esc(s.zoneLabel)}:</strong>
    Early=${esc(s.earlyIntensity)} · Delayed=${esc(s.delayedIntensity)} · ΔT1=${esc(s.deltaT1)}<br/>
    ${esc(s.biopsyYield)}
  `;

  redrawTrams();
}

function redrawTrams() {
  const canvas = document.getElementById('trams-canvas');
  if (!canvas || !state.tramsSlice || !state.tramsAnalysis) return;
  state.tramsLayout = renderTramsCanvas(canvas, state.tramsSlice, state.tramsAnalysis, state.tramsSelectedPx, state.theme);
}

/* ==========================================================================
   Tab 2: Molecular DS-GPA, BMV & Multi-Target SRS V12Gy Planner
   ========================================================================== */
function updateGpaAndBmvUi() {
  const gpa = computeMolecularDsGpa({
    cohort: document.getElementById('gpa-cohort-select').value,
    age: parseFloat(document.getElementById('gpa-age-input').value),
    kps: parseFloat(document.getElementById('gpa-kps-select').value),
    ecmPresent: document.getElementById('gpa-ecm-select').value === 'present',
    numBms: parseInt(document.getElementById('gpa-bms-input').value, 10),
    pdl1Status: document.getElementById('gpa-pdl1-select').value,
    egfrPositive: document.getElementById('gpa-egfr-check').checked,
    alkPositive: document.getElementById('gpa-alk-check').checked,
    brafPositive: document.getElementById('gpa-braf-check').checked,
    her2Positive: document.getElementById('gpa-her2-check').checked,
    erPositive: document.getElementById('gpa-er-check').checked,
    prPositive: document.getElementById('gpa-pr-check').checked,
    hemoglobin: parseFloat(document.getElementById('gpa-hgb-input').value)
  });
  state.gpaSummary = gpa;

  document.getElementById('gpa-score-val').textContent = `${gpa.totalScore.toFixed(1)} / 4.0`;
  document.getElementById('gpa-tier-badge').textContent = gpa.tier.split('(')[0].trim();

  const osBox = document.getElementById('gpa-os-alert');
  osBox.className = `alert-box alert-box--${gpa.tierSeverity}`;
  osBox.innerHTML = `
    <strong>${esc(gpa.tier)}</strong> · ${esc(gpa.medianOsRef)}<br/>
    ${esc(gpa.molecularSummary)}<br/>
    <em>Eligibility Quotient:</em> ${esc(gpa.eligibilityQuotientNote)}
  `;

  document.getElementById('gpa-breakdown-body').innerHTML = gpa.breakdown
    .map(
      (b) => `<tr><td>${esc(b.factor)}</td><td>${esc(b.selection)}</td><td><strong>+${esc(b.pts.toFixed(1))}</strong></td></tr>`
    )
    .join('');

  const bmv = computeBmv(
    parseFloat(document.getElementById('bmv-new-mets-input').value),
    parseFloat(document.getElementById('bmv-months-input').value)
  );
  state.bmvSummary = bmv;
  document.getElementById('bmv-val-display').textContent = `${bmv.bmvPerYear} /yr`;
  const bmvBox = document.getElementById('bmv-risk-alert');
  bmvBox.className = `alert-box alert-box--${bmv.severity}`;
  bmvBox.innerHTML = `<strong>BMV ${esc(bmv.riskGroup)}:</strong> ${esc(bmv.recommendation)}`;
}

function renderSrsPresetChips() {
  const grid = document.getElementById('srs-preset-grid');
  if (!grid) return;
  grid.innerHTML = MET_PLAN_PRESETS.map(
    (p) => `
      <button type="button" class="preset-chip" data-srs-preset="${esc(p.id)}" aria-pressed="${String(p.id === state.srsPresetId)}">
        <span class="preset-chip-title">${esc(p.name)}</span>
        <span class="preset-chip-meta">${esc(p.lesions.length)} targets</span>
      </button>
    `
  ).join('');
}

function loadSrsPreset(presetId) {
  const preset = MET_PLAN_PRESETS.find((p) => p.id === presetId) || MET_PLAN_PRESETS[0];
  state.srsPresetId = preset.id;
  state.lesions = preset.lesions.map((l) => ({ ...l }));
  state.selectedLesionId = state.lesions[0]?.id || null;
  document.getElementById('gpa-cohort-select').value = preset.cohort;
  document.getElementById('gpa-bms-input').value = String(state.lesions.length);
  renderSrsPresetChips();
  updateGpaAndBmvUi();
  updateSrsPlannerUi();
}

function updateSrsPlannerUi() {
  const fx = parseInt(document.getElementById('srs-fx-select').value, 10) || 1;
  const plan = analyzeMultiLesionSrs(state.lesions, fx);
  state.srsSummary = plan;

  document.getElementById('srs-count-val').textContent = String(plan.lesions.length);
  document.getElementById('srs-gtv-val').textContent = `${plan.totalGtvCm3} cm³`;
  document.getElementById('srs-v12-val').textContent = `${plan.netCumulativeV12Cm3} cm³ (${plan.metricLabel})`;
  document.getElementById('srs-bridge-val').textContent = String(plan.bridgingPairs.length);

  const alertBox = document.getElementById('srs-plan-alert');
  alertBox.className = `alert-box alert-box--${plan.planSeverity}`;
  alertBox.textContent = plan.planBanner;

  const tbody = document.getElementById('srs-lesion-table-body');
  tbody.innerHTML = plan.lesions
    .map(
      (l) => `
      <tr>
        <td><strong>${esc(l.id)}</strong> · ${esc(l.label)}</td>
        <td>(${esc(l.xMm)}, ${esc(l.yMm)}, ${esc(l.zMm)})</td>
        <td>${esc(l.diameterMm)} mm / ${esc(l.rxGy)} Gy</td>
        <td>${esc(l.v12NormalBrainCm3)} cm³</td>
        <td>${
          l.surgicalFlag
            ? `<span class="badge badge--rose">SURGICAL FLAG</span>`
            : `<span class="badge badge--emerald">SRS OK</span>`
        }</td>
        <td><button type="button" class="btn-danger" data-del-lesion="${esc(l.id)}" style="padding:0.25rem 0.5rem; font-size:0.76rem;">Remove</button></td>
      </tr>
    `
    )
    .join('');

  redrawSrsCanvas();
}

function redrawSrsCanvas() {
  const canvas = document.getElementById('mets-3d-canvas');
  if (!canvas || !state.srsSummary) return;
  const yawDeg = parseFloat(document.getElementById('srs-yaw-range').value) || 0;
  const pitchDeg = parseFloat(document.getElementById('srs-pitch-range').value) || 0;
  state.projectedLesions = renderMets3dCanvas(
    canvas,
    state.srsSummary,
    state.selectedLesionId,
    { yawDeg, pitchDeg },
    state.theme
  );
}

/* ==========================================================================
   Tab 3: 5-ALA PpIX Fluorescence, Brain-Shift & RANO-Resect
   ========================================================================== */
function renderPpixPhantomChips() {
  const grid = document.getElementById('ppix-phantom-grid');
  if (!grid) return;
  grid.innerHTML = CAVITY_PHANTOMS.map(
    (p) => `
      <button type="button" class="preset-chip" data-ppix-id="${esc(p.id)}" aria-pressed="${String(p.id === state.ppixPhantomId)}">
        <span class="preset-chip-title">${esc(p.name)}</span>
        <span class="preset-chip-meta">405 nm excitation cavity</span>
      </button>
    `
  ).join('');
  const active = CAVITY_PHANTOMS.find((p) => p.id === state.ppixPhantomId) || CAVITY_PHANTOMS[0];
  document.getElementById('ppix-phantom-note').textContent = active.clinicalNote;
}

function loadPpixPhantom(phantomId) {
  state.ppixPhantomId = phantomId;
  const phantom = CAVITY_PHANTOMS.find((p) => p.id === phantomId) || CAVITY_PHANTOMS[0];
  state.ppixFrame = generateCavityPhantomRgba(phantom.id, 180);
  state.ppixSelectedPx = { x: 84, y: 84 };
  document.getElementById('rano-who-select').value = phantom.defaultWhoEntity;
  renderPpixPhantomChips();
  updatePpixUi();
  updateRanoUi();
}

function updatePpixUi() {
  if (!state.ppixFrame) return;
  const strongCut = parseFloat(document.getElementById('ppix-strong-cutoff').value) || 2.1;
  const pinkCut = parseFloat(document.getElementById('ppix-pink-cutoff').value) || 1.15;
  document.getElementById('ppix-strong-label').textContent = strongCut.toFixed(2);
  document.getElementById('ppix-pink-label').textContent = pinkCut.toFixed(2);

  const analysis = analyzePpIXFrame(state.ppixFrame, {
    strongRatioCutoff: strongCut,
    pinkRatioCutoff: pinkCut
  });
  state.ppixAnalysis = analysis;

  document.getElementById('ppix-strong-val').textContent = `${analysis.strongCorePct}%`;
  document.getElementById('ppix-pink-val').textContent = `${analysis.pinkMarginPct}%`;
  document.getElementById('ppix-normal-val').textContent = `${analysis.nonFluorescentPct}%`;
  document.getElementById('ppix-quench-val').textContent = `${analysis.quenchedPct}%`;

  const gBox = document.getElementById('ppix-guidance-alert');
  gBox.className = `alert-box alert-box--${analysis.guidanceSeverity}`;
  gBox.textContent = analysis.guidanceText;

  const sample = samplePpIXPixel(state.ppixFrame, analysis, state.ppixSelectedPx.x, state.ppixSelectedPx.y);
  document.getElementById('ppix-pixel-readout').textContent =
    `Point (${sample.x}, ${sample.y}) | RGB(${sample.r}, ${sample.g}, ${sample.b}) | R/B PpIX Ratio = ${sample.rbRatio} | Class: ${sample.zoneLabel}`;

  redrawPpIX();
}

function redrawPpIX() {
  const canvas = document.getElementById('ppix-canvas');
  if (!canvas || !state.ppixFrame || !state.ppixAnalysis) return;
  state.ppixLayout = renderPpIXCanvas(canvas, state.ppixFrame, state.ppixAnalysis, state.ppixSelectedPx, state.theme);
}

function updateBrainShiftUi() {
  const res = computeBrainShiftVector({
    gravityAxis: document.getElementById('shift-gravity-select').value,
    csfDrainageMl: parseFloat(document.getElementById('shift-csf-input').value),
    cavityDepthMm: parseFloat(document.getElementById('shift-depth-input').value),
    cystDecompressed: document.getElementById('shift-cyst-check').checked,
    mannitolGiven: document.getElementById('shift-mannitol-check').checked,
    navXMm: parseFloat(document.getElementById('shift-nav-x').value),
    navYMm: parseFloat(document.getElementById('shift-nav-y').value),
    navZMm: parseFloat(document.getElementById('shift-nav-z').value)
  });
  state.shiftSummary = res;

  const box = document.getElementById('shift-result-alert');
  box.className = `alert-box alert-box--${res.shiftSeverity}`;
  box.textContent = res.shiftAlert;

  document.getElementById('shift-vector-code').textContent =
    `Displacement Vector Δs = (${res.dxMm}, ${res.dyMm}, ${res.dzMm}) mm | |Δs| = ${res.magnitudeMm} mm\nShift-Compensated True Cavity Coordinate: (${res.compensated.xMm}, ${res.compensated.yMm}, ${res.compensated.zMm}) mm`;
}

function updateRanoUi() {
  const res = computeRanoResect({
    whoEntityId: document.getElementById('rano-who-select').value,
    preCeCm3: parseFloat(document.getElementById('rano-pre-ce').value),
    resCeCm3: parseFloat(document.getElementById('rano-res-ce').value),
    preNonCeCm3: parseFloat(document.getElementById('rano-pre-nonce').value),
    resNonCeCm3: parseFloat(document.getElementById('rano-res-nonce').value),
    biopsyOnly: document.getElementById('rano-biopsy-check').checked
  });
  state.ranoSummary = res;

  const box = document.getElementById('rano-class-alert');
  box.className = `alert-box alert-box--${res.severity}`;
  box.innerHTML = `<strong>${esc(res.ranoClass)}</strong><br/>${esc(res.prognosisNote)}`;

  document.getElementById('rano-metrics-code').textContent =
    `WHO CNS5: ${res.entity.label}\n5-ALA Profile: ${res.entity.alaSensitivity}\nCE EOR: ${res.eorCePct}% (Residual ${res.resCeCm3} cm³) | Non-CE EOR: ${res.eorNonCePct}% (Residual ${res.resNonCeCm3} cm³)\nGuidance: ${res.entity.ranoNote}`;
}

/* ==========================================================================
   Evidence Cards & Printable MDT / OR Card
   ========================================================================== */
function renderReferences() {
  const grid = document.getElementById('references-grid');
  if (!grid) return;
  grid.innerHTML = EVIDENCE_REFERENCES.map(
    (ref) => `
      <article class="ref-card">
        <div class="btn-row" style="justify-content:space-between; margin-bottom:0.35rem;">
          <span class="badge badge--cyan">PMID ${esc(ref.pmid)}</span>
          <a href="${esc(ref.url)}" target="_blank" rel="noopener noreferrer">PubMed ↗</a>
        </div>
        <div><strong>${esc(ref.module)}</strong></div>
        <div style="color:var(--text-secondary); margin-top:0.25rem;">${esc(ref.citation)}</div>
      </article>
    `
  ).join('');
}

function populatePrintableReport() {
  const caseId = document.getElementById('case-id-input').value.trim() || 'NEUROONC-CASE';
  document.getElementById('printable-report').innerHTML = formatPrintableReportHtml({
    caseId,
    tramsSummary: state.tramsAnalysis,
    biopsySample: state.tramsBiopsySample,
    gpaSummary: state.gpaSummary,
    bmvSummary: state.bmvSummary,
    srsSummary: state.srsSummary,
    ppixSummary: state.ppixAnalysis,
    shiftSummary: state.shiftSummary,
    ranoSummary: state.ranoSummary
  });
}

/* ==========================================================================
   Initialization & Event Wiring
   ========================================================================== */
function init() {
  try {
    const savedTheme = window.localStorage.getItem(THEME_KEY);
    applyTheme(savedTheme === 'light' ? 'light' : 'dark');
  } catch {
    applyTheme('dark');
  }

  document.getElementById('theme-toggle').addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  // Tab switcher + keyboard shortcuts 1-3
  for (let i = 1; i <= 3; i += 1) {
    document.getElementById(`tab-btn-${i}`).addEventListener('click', () => switchTab(i));
  }
  window.addEventListener('keydown', (ev) => {
    if (ev.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(ev.target.tagName)) return;
    if (['1', '2', '3'].includes(ev.key)) switchTab(ev.key);
  });

  // Populate select options
  document.getElementById('gpa-cohort-select').innerHTML = DS_GPA_COHORTS.map(
    (c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`
  ).join('');
  document.getElementById('rano-who-select').innerHTML = WHO_CNS5_ENTITIES.map(
    (e) => `<option value="${esc(e.id)}">${esc(e.label)}</option>`
  ).join('');

  renderReferences();

  // Tab 1 listeners
  document.getElementById('trams-phantom-grid').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-trams-id]');
    if (btn) loadTramsPhantom(btn.getAttribute('data-trams-id'));
  });
  document.getElementById('trams-snap-blue-btn').addEventListener('click', () => {
    if (state.tramsAnalysis?.bestTargetPx) {
      state.tramsSelectedPx = { ...state.tramsAnalysis.bestTargetPx };
      updateTramsUi();
    }
  });
  document.getElementById('trams-download-json-btn').addEventListener('click', () => {
    if (!state.tramsSlice) return;
    const payload = {
      label: state.tramsSlice.label,
      width: state.tramsSlice.width,
      height: state.tramsSlice.height,
      fovMm: state.tramsSlice.fovMm,
      early: Array.from(state.tramsSlice.early, (v) => Number(v.toFixed(4))),
      delayed: Array.from(state.tramsSlice.delayed, (v) => Number(v.toFixed(4)))
    };
    downloadBlob(JSON.stringify(payload), `${state.tramsSlice.id}-trams.json`, 'application/json;charset=utf-8');
  });

  const handleLocalImage = (fileInputId, targetKey) => {
    document.getElementById(fileInputId).addEventListener('change', (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const grid = extractImageGrayGrid(img, 160);
        URL.revokeObjectURL(url);
        state[targetKey] = grid;
        const base = state.tramsSlice || generateTramsPhantomSlice(state.tramsPhantomId, 160);
        state.tramsSlice = {
          id: 'local-image-pair',
          label: 'Local Early/Delayed MRI Slice Pair (Zero-PHI)',
          width: 160,
          height: 160,
          fovMm: 180,
          early: state.customEarlyGrid || base.early,
          delayed: state.customDelayedGrid || base.delayed
        };
        updateTramsUi();
      };
      img.src = url;
    });
  };
  handleLocalImage('trams-early-img-input', 'customEarlyGrid');
  handleLocalImage('trams-delayed-img-input', 'customDelayedGrid');

  document.getElementById('trams-json-input').addEventListener('change', async (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      state.tramsSlice = parseTramsJson(txt);
      state.tramsSelectedPx = { x: Math.floor(state.tramsSlice.width / 2), y: Math.floor(state.tramsSlice.height / 2) };
      updateTramsUi();
    } catch (err) {
      const clsBox = document.getElementById('trams-classification-alert');
      clsBox.className = 'alert-box alert-box--danger';
      clsBox.textContent = `JSON slice load error: ${err.message}`;
    }
  });

  ['trams-delta-range', 'trams-lq-input', 'trams-dex-input', 'trams-taper-select', 'trams-reg-dx', 'trams-reg-dy'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateTramsUi);
    document.getElementById(id).addEventListener('change', updateTramsUi);
  });

  document.getElementById('trams-canvas').addEventListener('click', (ev) => {
    const canvas = ev.currentTarget;
    const layout = state.tramsLayout;
    if (!layout || !state.tramsSlice) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((ev.clientY - rect.top) / rect.height) * canvas.height;
    for (let p = 0; p < 3; p += 1) {
      const x0 = layout.pad + p * (layout.panelSize + layout.gap);
      if (cx >= x0 && cx <= x0 + layout.panelSize && cy >= layout.topY && cy <= layout.topY + layout.panelSize) {
        const normX = (cx - x0) / layout.panelSize;
        const normY = (cy - layout.topY) / layout.panelSize;
        state.tramsSelectedPx = {
          x: Math.round(normX * (state.tramsSlice.width - 1)),
          y: Math.round(normY * (state.tramsSlice.height - 1))
        };
        updateTramsUi();
        break;
      }
    }
  });

  // Tab 2 listeners
  [
    'gpa-cohort-select',
    'gpa-kps-select',
    'gpa-age-input',
    'gpa-ecm-select',
    'gpa-bms-input',
    'gpa-pdl1-select',
    'gpa-hgb-input',
    'gpa-egfr-check',
    'gpa-alk-check',
    'gpa-braf-check',
    'gpa-her2-check',
    'gpa-er-check',
    'gpa-pr-check',
    'bmv-new-mets-input',
    'bmv-months-input'
  ].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateGpaAndBmvUi);
    document.getElementById(id).addEventListener('change', updateGpaAndBmvUi);
  });

  document.getElementById('srs-preset-grid').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-srs-preset]');
    if (btn) loadSrsPreset(btn.getAttribute('data-srs-preset'));
  });
  document.getElementById('srs-reset-lesions-btn').addEventListener('click', () => loadSrsPreset(state.srsPresetId));
  document.getElementById('srs-fx-select').addEventListener('change', updateSrsPlannerUi);
  document.getElementById('srs-yaw-range').addEventListener('input', redrawSrsCanvas);
  document.getElementById('srs-pitch-range').addEventListener('input', redrawSrsCanvas);

  document.getElementById('srs-add-lesion-btn').addEventListener('click', () => {
    const nextNum = state.lesions.length + 1;
    const newId = `M${nextNum}-${Date.now().toString().slice(-3)}`;
    state.lesions.push({
      id: newId,
      label: document.getElementById('srs-lesion-label').value.trim() || `Met ${nextNum}`,
      xMm: parseFloat(document.getElementById('srs-lesion-x').value) || 0,
      yMm: parseFloat(document.getElementById('srs-lesion-y').value) || 0,
      zMm: parseFloat(document.getElementById('srs-lesion-z').value) || 0,
      diameterMm: parseFloat(document.getElementById('srs-lesion-diam').value) || 14,
      rxGy: parseFloat(document.getElementById('srs-lesion-rx').value) || 20,
      edemaMm: parseFloat(document.getElementById('srs-lesion-edema').value) || 0,
      posteriorFossa: document.getElementById('srs-lesion-pfossa').checked
    });
    state.selectedLesionId = newId;
    document.getElementById('gpa-bms-input').value = String(state.lesions.length);
    updateGpaAndBmvUi();
    updateSrsPlannerUi();
  });

  document.getElementById('srs-lesion-table-body').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-del-lesion]');
    if (!btn) return;
    const id = btn.getAttribute('data-del-lesion');
    state.lesions = state.lesions.filter((l) => l.id !== id);
    if (state.selectedLesionId === id) state.selectedLesionId = state.lesions[0]?.id || null;
    updateSrsPlannerUi();
  });

  document.getElementById('mets-3d-canvas').addEventListener('click', (ev) => {
    const canvas = ev.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const sx = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const sy = ((ev.clientY - rect.top) / rect.height) * canvas.height;

    if (document.getElementById('srs-click-add-check').checked) {
      const scale = Math.min(canvas.width, canvas.height) / 195;
      const xMm = Math.max(-65, Math.min(65, Math.round((sx - canvas.width * 0.5) / scale)));
      const zMm = Math.max(-45, Math.min(60, Math.round((canvas.height * 0.52 - sy) / scale)));
      document.getElementById('srs-lesion-x').value = String(xMm);
      document.getElementById('srs-lesion-z').value = String(zMm);
      document.getElementById('srs-add-lesion-btn').click();
      return;
    }

    let nearest = null;
    let bestD = 32;
    for (const p of state.projectedLesions) {
      const d = Math.hypot(p.sx - sx, p.sy - sy);
      if (d < bestD) {
        bestD = d;
        nearest = p.lesion.id;
      }
    }
    if (nearest) {
      state.selectedLesionId = nearest;
      redrawSrsCanvas();
    }
  });

  // Tab 3 listeners
  document.getElementById('ppix-phantom-grid').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-ppix-id]');
    if (btn) loadPpixPhantom(btn.getAttribute('data-ppix-id'));
  });
  document.getElementById('ppix-strong-cutoff').addEventListener('input', updatePpixUi);
  document.getElementById('ppix-pink-cutoff').addEventListener('input', updatePpixUi);

  document.getElementById('ppix-file-input').addEventListener('change', (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 180;
      canvas.height = 180;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, 180, 180);
      URL.revokeObjectURL(url);
      state.ppixFrame = {
        id: 'local-microscope-frame',
        label: 'Local Microscope Frame (Zero-PHI)',
        width: 180,
        height: 180,
        rgba: ctx.getImageData(0, 0, 180, 180).data
      };
      updatePpixUi();
    };
    img.src = url;
  });

  document.getElementById('ppix-canvas').addEventListener('click', (ev) => {
    const canvas = ev.currentTarget;
    const layout = state.ppixLayout;
    if (!layout || !state.ppixFrame) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((ev.clientY - rect.top) / rect.height) * canvas.height;
    for (let p = 0; p < 2; p += 1) {
      const x0 = layout.pad + p * (layout.panelSize + layout.gap);
      if (cx >= x0 && cx <= x0 + layout.panelSize && cy >= layout.topY && cy <= layout.topY + layout.panelSize) {
        state.ppixSelectedPx = {
          x: Math.round(((cx - x0) / layout.panelSize) * (state.ppixFrame.width - 1)),
          y: Math.round(((cy - layout.topY) / layout.panelSize) * (state.ppixFrame.height - 1))
        };
        updatePpixUi();
        break;
      }
    }
  });

  [
    'shift-gravity-select',
    'shift-csf-input',
    'shift-depth-input',
    'shift-cyst-check',
    'shift-mannitol-check',
    'shift-nav-x',
    'shift-nav-y',
    'shift-nav-z'
  ].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateBrainShiftUi);
    document.getElementById(id).addEventListener('change', updateBrainShiftUi);
  });

  ['rano-who-select', 'rano-pre-ce', 'rano-res-ce', 'rano-pre-nonce', 'rano-res-nonce', 'rano-biopsy-check'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateRanoUi);
    document.getElementById(id).addEventListener('change', updateRanoUi);
  });

  // Print & Export listeners
  document.getElementById('print-report-btn').addEventListener('click', () => {
    populatePrintableReport();
    window.print();
  });

  document.getElementById('export-summary-json-btn').addEventListener('click', () => {
    const caseId = document.getElementById('case-id-input').value.trim() || 'NEUROONC-CASE';
    const payload = {
      schema: 'open-neuroonc.v1',
      zeroPhiVerified: true,
      caseId,
      exportedAtUtc: new Date().toISOString(),
      trams: {
        classification: state.tramsAnalysis?.classification,
        blueFractionPct: state.tramsAnalysis?.blueFractionPct,
        redFractionPct: state.tramsAnalysis?.redFractionPct,
        lesionQuotient: state.tramsAnalysis?.lesionQuotient,
        bestTargetMm: state.tramsAnalysis?.bestTargetMm,
        selectedBiopsySample: state.tramsBiopsySample
      },
      dsGpa: state.gpaSummary,
      bmv: state.bmvSummary,
      srsV12Plan: state.srsSummary,
      ppix: {
        strongCorePct: state.ppixAnalysis?.strongCorePct,
        pinkMarginPct: state.ppixAnalysis?.pinkMarginPct,
        quenchedPct: state.ppixAnalysis?.quenchedPct,
        meanFluorRb: state.ppixAnalysis?.meanFluorRb
      },
      brainShift: state.shiftSummary,
      ranoResect: state.ranoSummary
    };
    downloadBlob(JSON.stringify(payload, null, 2), `${caseId}-mdt-summary.json`, 'application/json;charset=utf-8');
  });

  // Initial bootstrapping
  loadTramsPhantom(TRAMS_PHANTOMS[0].id);
  loadSrsPreset(MET_PLAN_PRESETS[0].id);
  loadPpixPhantom(CAVITY_PHANTOMS[0].id);
  updateBrainShiftUi();
  updateRanoUi();

  // Offline Service Worker registration
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').then(attachSwUpdateToast).catch(() => {
        // Ignore registration errors in isolated contexts
      });
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

function attachSwUpdateToast(reg) {
  if (!reg) return;
  const showBanner = (worker) => {
    if (document.querySelector('[data-sw-update-toast]')) return;
    const bar = document.createElement('div');
    bar.setAttribute('data-sw-update-toast', '1');
    bar.setAttribute('role', 'status');
    bar.setAttribute('aria-live', 'polite');
    bar.style.cssText = 'position:fixed;right:1rem;bottom:1rem;z-index:9999;display:flex;align-items:center;gap:0.6rem;padding:0.65rem 0.9rem;border-radius:10px;background:#0f172a;color:#f8fafc;border:1px solid #38bdf8;box-shadow:0 8px 24px rgba(0,0,0,0.4);font-size:0.84rem;';
    const msg = document.createElement('span');
    msg.textContent = 'New offline update ready.';
    const reloadBtn = document.createElement('button');
    reloadBtn.type = 'button';
    reloadBtn.textContent = 'Reload';
    reloadBtn.style.cssText = 'padding:0.3rem 0.65rem;border-radius:6px;border:0;background:#38bdf8;color:#061320;font-weight:700;cursor:pointer;';
    reloadBtn.addEventListener('click', () => {
      if (worker) worker.postMessage({ type: 'SKIP_WAITING' });
      window.location.reload();
    });
    const dismissBtn = document.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.textContent = 'Later';
    dismissBtn.style.cssText = 'padding:0.3rem 0.5rem;border-radius:6px;border:1px solid #475569;background:transparent;color:#cbd5e1;cursor:pointer;';
    dismissBtn.addEventListener('click', () => bar.remove());
    bar.append(msg, reloadBtn, dismissBtn);
    document.body.appendChild(bar);
  };
  if (reg.waiting && navigator.serviceWorker.controller) showBanner(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const nw = reg.installing;
    if (!nw) return;
    nw.addEventListener('statechange', () => {
      if (nw.state === 'installed' && navigator.serviceWorker.controller) {
        showBanner(nw);
      }
    });
  });
}
