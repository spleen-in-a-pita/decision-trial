# Juror 02 Deliberation: Product Strategy & Scope

**Matter:** CareerOS Professional Training Module  
**Case Ref:** Matter-2026-11-18-CareerOS-Training  
**Juror Domain:** Product Strategy & Scope Arbiter  
**Evaluation Target:** Product cohesion, core value proposition alignment, feature creep, and portfolio integrity.  
**File:** `04_juror_02_product_strategy.md`

---

## 1. Domain-Specific Analysis & Scope Evaluation

### A. The Definition and Boundaries of CareerOS
- What is CareerOS? Per `CLAUDE.md`, it is: *"A personal career-management app for Nadav (profile & context, job-search pipeline, and the career-event history connecting them)."*
- Core jobs-to-be-done (JTBD):
  1. Evaluate job postings against personal preferences.
  2. Tailor resumes and cover letters with high match accuracy.
  3. Track pipelines and prep for specific company interview loops.
  4. Curate professional context for LinkedIn.
- Does a general-purpose micro-learning reader (covering topics like MCP, generic prioritization frameworks, and AI news) belong inside CareerOS?
- **Analysis:** In classical product strategy, this is a textbook example of **lateral feature creep**. When an application transitions from a workflow execution tool (managing job searches and career history) into a content consumption vehicle (reading 3-minute articles and maintaining daily streaks), the product loses its architectural and functional center of gravity.

### B. Synergy vs. Disconnect
- The scoping doc v2 explicitly disconnected the training module from CareerOS's core database:
  - Table in Section 0: *"Mastery states, profile write-back, claimability rules: REMOVED. Nothing reaches the resume or corpus."*
  - Section 0: *"Topics mined from evaluation gaps: PARKED."*
- **Critical Strategic Finding:** By severing the connection between what Nadav learns in Training and what writes back to his Profile, Corpus, or Resume, **Training is no longer integrated with CareerOS; it is merely an independent app piggybacking on the CareerOS repo**.
- If it does not update skills in the corpus, does not feed the resume builder, and does not draw from interview debrief gaps, it shares zero true data synergy with CareerOS.

---

## 2. Evaluation of Defence vs. Prosecution

- **Defence Position:** Argues that the Training module widens PM horizons, reinforces executive presence, and connects via the System Coach.
- **Prosecution Position:** Points out that adding an LMS to a job-search tracker dilutes product focus and introduces disconnected feature baggage.
- **Juror Synthesis:** The Prosecution is strategicially correct. The moment v2 stripped out "profile write-back", "corpus claims", and "mining topics from JD evaluation gaps", the strategic justification for embedding this inside CareerOS collapsed. It became a disconnected micro-learning sidecar.

---

## 3. Assumptions Highlighted
1. Assumes a product should maintain tight cohesion around its primary job-to-be-done.
2. Assumes that keeping disconnected features inside a single local application increases cognitive friction and context-switching overhead.

---

## 4. Final Recommendation & Vote

- **Vote:** **AGAINST**
- **Confidence:** 85%
- **Strategic Recommendation:** Do not build the Training Module inside CareerOS in its current v2 disconnected state. If training is to be built inside CareerOS in the future, it must be strategically coupled with the job search: e.g., generating 3-minute targeted interview prep briefs directly derived from an active target company's job description or past interview debrief gaps. A generic micro-reader violates product strategy integrity.
