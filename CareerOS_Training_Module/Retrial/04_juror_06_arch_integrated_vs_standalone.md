# Juror 06 Deliberation: Architecture (Integrated vs. Standalone)

**Matter:** CareerOS Professional Training Module (Appellate Retrial)  
**Case Ref:** Matter-2026-11-18-CareerOS-Training-RETRIAL  
**Juror Domain:** Architectural Strategy & System Topology Juror  
**Evaluation Target:** Architectural risks, dependency boundaries, repo contamination, and Standalone vs. Integrated topology.  
**File:** `04_juror_06_arch_integrated_vs_standalone.md`

---

## 1. Retrial Architectural Analysis

### A. The Architectural Dilemma: Inside CareerOS vs. Standalone
1. **Option A: Integrated Directly into CareerOS Repo (`app/`)**
   - *Pros:* Reuses existing ADR-0005 job pipelines, SQLite migrations, and the `/coach` review table directly.
   - *Cons:* Confined to desktop runtime; complicates CareerOS core migrations; mixes a content-reading engine into a personal data management system; impossible to open-source as a clean public portfolio repo without scrubbing personal career data.
2. **Option B: Independent Standalone Web App / Repository (Satellite Service)**
   - *Pros:*
     - Clean, isolated repository with zero risk of breaking CareerOS core.
     - Can be hosted publicly on GitHub as an open-source portfolio artifact with zero personal data leakage.
     - Deployable to Vercel/Cloudflare as a mobile-accessible PWA.
     - Decouples LLM generation pipelines and validation logic from CareerOS local runtime.
   - *Cons:* Requires a lightweight separate database (e.g. Turso / Supabase / local SQLite) and separate deployment configuration.

### B. Architectural Recommendation: The Satellite Pattern
- The ideal architectural strategy is the **Satellite Model**:
  - Build the Training Engine in its own repository (`training-os` or `pm-micro-learn`).
  - Implement a simple export/webhook or sync endpoint that emits JSON summary packets (`{topic, completed_at, vocab: [], reflections: []}`).
  - CareerOS can ingest these packets into its profile corpus via a single sync script whenever desired.

---

## 2. Evaluation of Retrial Briefs

- The Defence advocates for a standalone/mobile approach to eliminate friction and maximize portfolio visibility.
- The Prosecution warns against premature architectural coupling.
- **Synthesis:** The standalone approach satisfies both parties: it decouples the risk, creates an isolated open-source portfolio project, and protects CareerOS from scope creep.

---

## 3. Assumptions Highlighted
1. Assumes a modern lightweight stack (Next.js / TypeScript / SQLite or Turso) can be bootstrapped rapidly.
2. Assumes data sync between standalone app and CareerOS can be achieved via clean JSON exports.

---

## 4. Final Recommendation & Vote

- **Vote:** **FOR (With Mandatory Standalone Architecture)**
- **Confidence:** 90%
- **Architectural Verdict:** Build the Training Module as an independent standalone repository. Do NOT embed it directly into the core CareerOS desktop application. This isolates technical risk, enables mobile accessibility, and creates an unencumbered public portfolio asset.
