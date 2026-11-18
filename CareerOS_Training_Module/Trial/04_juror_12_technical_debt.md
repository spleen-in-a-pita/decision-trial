# Juror 12 Deliberation: Technical Debt & Maintenance

**Matter:** CareerOS Professional Training Module  
**Case Ref:** Matter-2026-11-18-CareerOS-Training  
**Juror Domain:** Long-Term Maintenance & System Debt Juror  
**Evaluation Target:** Code rot, API deprecations, scraper maintenance, schema migration debt, and ongoing operational burden.  
**File:** `04_juror_12_technical_debt.md`

---

## 1. Domain-Specific Technical Debt Analysis

### A. The Hidden Long-Term Maintenance Tax
- **The Delusion of "Finished" Software:** In applications that rely on external APIs, web searches, and generative LLMs, software is never "done"—it is an ongoing operational commitment.
- **Specific Debt Vectors Introduced by Training Module:**
  1. **Scraping & Verification Bit-Rot:** 
     - Phase T1 and T2 rely on code-level verification of external URLs, image headers, and YouTube video embeds.
     - Modern websites constantly rotate headers, enforce bot protection (Cloudflare, anti-scraping CAPTCHAs), and restructure URLs. A link verification script that works in November 2026 will suffer frequent false rejections within 6 months.
  2. **Schema & State Migration Bloat:**
     - Introducing 4+ new SQLite tables (`Topic`, `Lesson`, `VocabTerm`, `LessonEvent`) and linking them to existing telemetry increases the migration surface.
     - If Nadav later decides to refactor or export CareerOS data, he must maintain or prune orphaned training tables.
  3. **Prompt & Context Maintenance:**
     - The scoping doc introduces `app/knowledge/lesson-craft.md` and multi-phase outline/generator prompts.
     - As underlying foundation models change (e.g., updates to Sonnet or Opus versions), system prompts often experience behavior drift (formatting errors, word count violations), requiring ongoing prompt tuning sessions.

### B. Maintenance for a Single-User Local Tool
- For commercial SaaS, maintenance costs are amortized across thousands of paying users.
- For a **single-user personal app**, the maintenance-to-utility ratio is brutal: Nadav is the sole product manager, developer, tester, and SRE. Every hour spent fixing a broken background job in Training is an hour taken away from actual career execution.

---

## 2. Evaluation of Defence vs. Prosecution

- **Defence Position:** Argues that the architecture reuses existing SQLite and job pipelines, minimizing new dependencies.
- **Prosecution Position:** Identifies ongoing link verification, prompt drift, and schema bloat as ongoing maintenance drains.
- **Juror Synthesis:** The Prosecution’s analysis of technical debt is accurate. Generative systems with external link dependencies have the highest maintenance-to-code ratio in software. For a personal app with one user, this debt is unjustified.

---

## 3. Assumptions Highlighted
1. Assumes external web endpoints will continue to exhibit link rot and bot protection friction.
2. Assumes foundation model updates will periodically require prompt recalibration.

---

## 4. Final Recommendation & Vote

- **Vote:** **AGAINST**
- **Confidence:** 85%
- **Maintenance Verdict:** The long-term maintenance tax of automated web search verification, just-in-time generation prompts, and multi-table schemas in a single-user desktop application heavily outweighs the ephemeral benefit of reading 3-minute summaries.
