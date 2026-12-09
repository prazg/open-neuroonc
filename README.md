# OpenNeuroOnc — TRAMs Contrast Clearance, Molecular DS-GPA, SRS V12Gy & 5-ALA RANO-Resect PWA

[![Verify & Deploy OpenNeuroOnc to GitHub Pages](https://github.com/prazg/open-neuroonc/actions/workflows/pages.yml/badge.svg)](https://github.com/prazg/open-neuroonc/actions/workflows/pages.yml)

**Live PWA:** [https://prazg.github.io/open-neuroonc/](https://prazg.github.io/open-neuroonc/)  
Part of the [**prazg.github.io**](https://prazg.github.io/) Open-Science & Clinical AI Observatory suite (`MIT License © 2026 Dr Prajwal Ghimire`).

OpenNeuroOnc is a **zero-build, zero-PHI, offline-first Progressive Web App (PWA)** for multidisciplinary neuro-oncology boards (MDT) and operating rooms. All MRI slice subtraction, radiosurgical dosimetry math, and surgical microscope ratiometric analyses run **100% locally in browser memory** with zero external CDNs and zero patient data transmission.

---

## Core Modules (3 Workspace Tabs)

1. **Tab 1 · TRAMs Contrast-Clearance & Stereotactic Biopsy Targeter (`js/tramsEngine.js`):**
   - Multi-timepoint **Early (5 min)** vs. **Delayed (60–75 min)** post-contrast T1 subtraction ($\Delta T1 = T1_{\text{delayed}} - T1_{\text{early}}$) separating **Blue contrast washout** (viable hypervascular tumor) from **Red contrast pooling** (radiation necrosis / pseudoprogression).
   - Includes **3 built-in synthetic post-RT GBM & metastasis phantoms**, local browser-only PNG/JPG/JSON slice loaders, **T1/T2 Lesion Quotient (LQ)** weighting, **dexamethasone taper / BBB pseudoresponse adjustment**, and a clickable **stereotactic biopsy coordinate target picker** directing trajectories to the viable Blue rim rather than necrotic Red core.
2. **Tab 2 · Molecular DS-GPA, BMV & Multi-Target SRS V12Gy Planner (`js/metsSrs.js`):**
   - Full **Updated Molecular DS-GPA** calculator across **Lung Adenocarcinoma** (`EGFR`, `ALK`, `PD-L1`), **Lung Non-Adenocarcinoma**, **Melanoma** (`BRAF`), **Breast** (`HER2`, `ER`, `PR` subtypes), **Renal**, and **Gastrointestinal** cohorts.
   - **Brain Metastasis Velocity (BMV)** calculator (`new mets / year`) stratifying Low (`<4/yr`), Intermediate (`4–13/yr`), and High (`>13/yr`) risk for Salvage SRS vs. HA-WBRT triage.
   - **Interactive 3D Centroid Canvas & Analytical Cumulative V12Gy Planner** computing lesion diameters, surgical decompression flags (`>=30 mm` or mass effect), pairwise **12 Gy shell dose-bridging**, and cumulative **V12Gy (`>10 cm³`)** radionecrosis warnings prompting **fractionated SRS (fSRS)**.
3. **Tab 3 · 5-ALA PpIX Ratiometric Fluorescence, Brain-Shift & RANO-Resect (`js/fluoroMargin.js`):**
   - Local 405 nm surgical microscope image upload + **3 synthetic cavity fluorescence phantoms** computing pixel-wise **Red-to-Blue (`R/B`) PpIX ratios** to separate **strong lava-red tumor core**, **vague pink infiltrative margin**, **non-fluorescent parenchyma**, and **hemoglobin blood-quenching artifacts**.
   - **CSF / Gravity Brain-Shift Vector Compensator (mm)** warning when navigation drift exceeds `5 mm`.
   - **WHO CNS5** molecular context & **RANO-Resect Class 1–4** residual CE / non-CE volume outcome calculator + black-and-white `@media print` MDT/OR summary card (`#printable-report`).

---

## Verified Peer-Reviewed Literature (6 NCBI PubMed PMIDs)

1. **PMID 25452395**: Zach L et al. Delayed contrast extravasation MRI: a new paradigm in neuro-oncology (*Neuro-Oncology*, 2015; DOI: `10.1093/neuonc/nou230`).
2. **PMID 32931399**: Sperduto PW et al. Survival in patients with brain metastases: summary report on the updated Diagnosis-Specific Graded Prognostic Assessment (DS-GPA) and Eligibility Quotient (*J Clin Oncol*, 2020).
3. **PMID 16648043**: Stummer W et al. Fluorescence-guided surgery with 5-aminolevulinic acid for resection of malignant glioma (*Lancet Oncol*, 2006).
4. **PMID 35961053**: Karschnia P et al. Prognostic validation of a new classification system for extent of resection in glioblastoma: a report of the RANO resect group (*Neuro-Oncology*, 2023).
5. **PMID 37253096**: Karschnia P et al. Prognostic evaluation of re-resection for recurrent glioblastoma using the novel RANO classification for extent of resection (*Neuro-Oncology*, 2023).
6. **PMID 34185076**: Louis DN et al. The 2021 WHO Classification of Tumors of the Central Nervous System: a summary (*Neuro-Oncology*, 2021).

---

## Verification Gate & Local Preview

Run the zero-dependency Python 3.12 verification suite locally:

```bash
python tests/verify_open_neuroonc.py
python -m http.server 8080
```

## Non-SaMD & Zero-PHI Notice

OpenNeuroOnc is provided strictly for **medical education, simulation, algorithmic reference, and open scientific research (Non-SaMD)**. It is **not** a cleared clinical diagnostic, neuronavigation, or radiosurgery treatment-planning medical device. All computation stays locally in browser memory with zero PHI storage or transmission.
