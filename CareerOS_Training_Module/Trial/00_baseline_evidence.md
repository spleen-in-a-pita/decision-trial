# Baseline Evidence Dossier: CareerOS Training Module

**Case Reference:** Matter-2026-11-18-CareerOS-Training  
**Subject:** Deliberation on whether to design and implement the "Professional Training" module in CareerOS.  
**Primary Stakeholder:** Nadav (Senior Product Manager, 20+ years experience).  
**Current Stakeholder Status & Urgency:** Actively job searching, currently unemployed. High urgency on career placement and opportunity cost of personal time.

---

## 1. Project Background & Context

- **What is CareerOS?**
  - A local-first, single-user desktop application designed to manage Nadav's career growth over time and across employers.
  - Core existing functionality:
    1. Job search pipeline: evaluates job descriptions, tailors resumes, tracks applications, and prepares Nadav for interviews.
    2. Repository/management hub for an integrated tool managing his LinkedIn presence.
    3. Profile & context engine: holds professional history, personal background, skills, and preferences.
    4. System Coach (`/coach`): reviews feedback, suggests corpus edits, code behaviour prompts, and answers questions.
  - Dual purpose of CareerOS (from `CLAUDE.md`):
    1. A functional personal tool.
    2. A personal classroom: Nadav is developing hands-on mastery of Claude Code, Claude Design, prompt engineering, and schema/migration authoring.

---

## 2. Proposed Training Module Scope (Summary of `training-module-scoping.md` v2)

- **Purpose:** Widen horizons on topics a senior PM is expected to speak about (MCP, AI evals, prioritization frameworks, etc.) through 2-5 minute micro-lessons, enough to speak with confidence in interviews and executive meetings.
- **Key Characteristics:**
  - Bite-sized (350–800 words per lesson, 3–8 lessons per course).
  - Just-in-time LLM lesson generation with verified web links and media.
  - Ongoing "Series" (e.g., "Latest in AI Product Management" weekly issues).
  - Light gamification: Weekday-only streak with automatic freeze bank (up to 5 freezes).
  - Integrated with System Coach for feedback loops.
  - Explicitly **NOT**: An LMS, certification tracker, skill-acquisition deep dive, or resume write-back engine.
- **Implementation Phases:**
  - **Phase T1:** Lesson engine, player, On Deck screen, streak engine, telemetry, prompt context (`lesson-craft.md`), Coach feedback hook. (Requires 7 structured sessions across Cowork, Claude Design, and Claude Code).
  - **Phase T2:** Series issues, daily chain job, Library, My Vocab, cheat sheets.
  - **Phase T3:** "Add a topic" from phrase, Coach topic suggestions.

---

## 3. Financial & Resource Estimates

- **Direct Token Costs:**
  - Course generation: ~$1.50 to $3.00 per 6-lesson course.
  - Series issues: ~$1.50 to $2.50 per month.
  - Coach reviews: ~$0.88 per review.
  - Failure/validation retries: double the per-lesson cost (~$0.40 - $1.00).
- **Time & Effort Investment:**
  - 7 development sessions across design briefs, mocks, architecture decisions (ADR-0012), prompt authoring reps, schema creation reps, and multiple code build PRs.
  - Estimated Nadav hands-on development time: 20 to 40 hours for T1.
  - Daily/weekly ongoing usage: 2–5 minutes per weekday.

---

## 4. Key Stated Risks & Dilemmas

1. **Risk of Abandonment ("It gets ignored"):** Nadav explicitly recognized this as the primary risk: if it feels like homework or an obligation, it will be dropped.
2. **Streak Burnout / Guilt:** Daily tracking can transform from an incentive into a chore or guilt mechanism.
3. **Core Utility vs. Feature Creep:** CareerOS was built for job search, resume tailoring, and interview prep. Does building a bespoke micro-learning reader add high career leverage, or is it a distraction from shipping core job-search capabilities or using existing learning channels (newsletters, podcasts, ChatGPT/Claude ad-hoc)?
4. **Learning Value of the Build:** The build itself serves as Nadav's designated classroom rep for prompt authoring and schema/migration authoring.
