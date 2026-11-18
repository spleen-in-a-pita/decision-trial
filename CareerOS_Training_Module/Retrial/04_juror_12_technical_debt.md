# Juror 12 Deliberation: Technical Debt & System Longevity (Retrial)

**Matter:** CareerOS Professional Training Module (Appellate Retrial)  
**Case Ref:** Matter-2026-11-18-CareerOS-Training-RETRIAL  
**Juror Domain:** Technical Debt & System Longevity Juror  
**Evaluation Target:** Long-term maintenance footprint, dependency isolation, schema evolution, and API deprecation exposure.  
**File:** `04_juror_12_technical_debt.md`

---

## 1. Retrial Technical Debt Analysis

### A. The Debt Isolation Advantage of a Standalone Architecture
- In Trial 1, the primary technical debt concern was cluttering CareerOS's core SQLite database with ephemeral training tables and coupling its desktop runtime to brittle web-search verification scrapers.
- **The Standalone Architectural Paradigm:**
  - By establishing the Training Engine as an independent repository (e.g., Next.js / TypeScript / SQLite or Turso):
    1. **Zero CareerOS Core Contamination:** A bug, schema failure, or API deprecation in the Training app has zero blast radius on CareerOS’s job-search and resume-generation pipelines.
    2. **Modern Web Tooling:** Web applications on Vercel/Cloudflare have native, highly robust support for background queues, edge caching, and mobile responsiveness.
    3. **Disposable / Refactorable:** If the training tool ever becomes stale or Nadav's learning routine evolves, the repo can be archived with zero cleanup required inside CareerOS.

### B. Pruning Brittle Features for Longevity
- To ensure long-term maintenance remains near-zero:
  - **Prune Phase T2 automated web-scraping news series initially:** Automated scrapers rot quickly as target websites evolve anti-bot protections.
  - Focus T1 entirely on **finite course generation** (MCP, AI evals, prioritization), where prompts generate static, validated markdown cards that are saved once and never break.

---

## 2. Evaluation of Retrial Briefs

- The Prosecution warns of ongoing scraper rot and model drift.
- The Defence proposes a standalone architecture that isolates all technical risk.
- **Synthesis:** Standalone architecture eliminates systemic debt. Pruning automated web scrapers keeps maintenance trivial.

---

## 3. Assumptions Highlighted
1. Assumes the standalone app is built with standard, boring web primitives (TypeScript, Next.js, Tailwind, SQLite/Turso).
2. Assumes automated web scraping for series issues is deferred until core course generation is proven.

---

## 4. Final Recommendation & Vote

- **Vote:** **FOR (With Standalone Architecture & Scraper Deferral)**
- **Confidence:** 85%
- **Technical Debt Verdict:** As a standalone satellite application with deferred web scraping, the technical debt profile is completely manageable and carries zero operational risk to CareerOS core.
