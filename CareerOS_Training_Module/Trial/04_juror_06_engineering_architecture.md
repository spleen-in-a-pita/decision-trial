# Juror 06 Deliberation: Engineering & Architecture

**Matter:** CareerOS Professional Training Module  
**Case Ref:** Matter-2026-11-18-CareerOS-Training  
**Juror Domain:** Engineering Complexity & Architectural Integrity Juror  
**Evaluation Target:** Schema complexity, job pipeline orchestration, runtime latency, asynchronous state management, and architectural bloat.  
**File:** `04_juror_06_engineering_architecture.md`

---

## 1. Domain-Specific Architectural Analysis

### A. System Footprint and Moving Parts
- **Entities Introduced:** `Topic`, `Lesson`, `VocabTerm`, `LessonEvent` (telemetry), `Feedback` extensions, and `LearningPreferences`.
- **Background Jobs (ADR-0005 Pipeline):**
  1. `course-outline`: Triggers upon topic start; multi-step prompt reading profile summary, context, and `lesson-craft.md`.
  2. `lesson-generate`: Just-in-time generation on lesson $N$ open to produce $N+1$; requires web search, URL resolution verification, media validation, and length validation (350–800 words).
  3. `series-issue`: Scheduled daily chain job searching recent web articles, deduplicating against prior issues in SQLite, and writing structured issues.
  4. `topic-shape`: On-demand parser for freeform input phrases.

### B. Architectural Fragility & Edge Cases
1. **Asynchronous Just-in-Time Generation Latency:**
   - The design mandates: *"Always one tap from the next thing. Opening lesson N queues N+1."*
   - What happens when a user reads Lesson 1 in 2 minutes, but the background job for Lesson 2 fails validation or hits rate limits? The user encounters an unexpected loading spinner or blank state, violating Principle 6.
2. **Web Verification in a Restricted Sandbox:**
   - Baseline documentation confirms: *"Model jobs can search the web, not fetch pages. WebSearch is allowed per job; WebFetch is disallowed. So a link or an embed is found by search and verified by code."*
   - Writing deterministic code to verify arbitrary YouTube embeds, image headers, and external URLs without executing full headless browsers or handling CORS/redirects in a local desktop environment is notoriously brittle.
3. **Architectural Coherence with CareerOS:**
   - To its credit, the scoping doc strictly follows established patterns: SQLite migrations, ADR-0005 job pipelines, and the existing `/coach` feedback table. It does not introduce exotic frameworks or separate microservices.

---

## 2. Evaluation of Defence vs. Prosecution

- **Defence Position:** Argues the architecture cleanly reuses existing patterns (ADR-0005, Coach loops, SQLite) without alien dependencies.
- **Prosecution Position:** Highlights the fragility of automated web verification, length validators, and double-cost failure retries.
- **Juror Synthesis:** While the architecture is disciplined and well-specified, building reliable just-in-time generation with web search verification and media checks is non-trivial. It is not an 8-hour MVP; real-world engineering of these asynchronous pipelines and failure states typically requires 25–35 hours of debugging and prompt tuning.

---

## 3. Assumptions Highlighted
1. Assumes the existing job pipeline (ADR-0005) handles concurrent background execution without lock contention in SQLite.
2. Assumes external web search APIs return valid, live URLs consistently.

---

## 4. Final Recommendation & Vote

- **Vote:** **AGAINST (Full T1 Scope) / CONDITIONAL FOR (Radically Stripped Local-Only MVP)**
- **Confidence:** 75%
- **Architectural Verdict:** The full Phase T1 specification (with automated web link verification, media embeds, just-in-time background queueing, and daily series jobs) introduces excessive moving parts. If attempted, it should be stripped of all web verification and dynamic embeds, generating pure local markdown lessons up front.
