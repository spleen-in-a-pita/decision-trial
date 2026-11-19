# The Tribunal: Decision Trial — Master Architecture & Specification

This repository contains the productized **Multi-Agent Courtroom Decision System** (*The Tribunal*).

### Canonical Master Specifications & Blueprints
* Master Specification: [decision_trial_master_specification.md](file:///C:/Users/pgjaf/.gemini/antigravity/brain/a2ee9edd-83e7-486d-8a88-2fcb086d1a44/decision_trial_master_specification.md)
* Core Decision Protocol: [DECISION_SYSTEM_PROTOCOL.md](file:///c:/Users/pgjaf/Antigravity/Decision%20Trial/DECISION_SYSTEM_PROTOCOL.md)
* Reference Trial & Retrial Run: [CareerOS_Training_Module/](file:///c:/Users/pgjaf/Antigravity/Decision%20Trial/CareerOS_Training_Module/)

### Architectural Pillars (Approved Sessions 1–4)
1. **Runtime & Port:** Next.js 15 App Router running on `http://localhost:3500`.
2. **Local Database:** SQLite with Prisma ORM (`data/decision_trial.db`), strictly isolated via `.gitignore`.
3. **The Grand Docket:** Prioritized trial sorting (Active $\rightarrow$ Drafts $\rightarrow$ Completed), Last 30-Day metrics ribbon, Appeals overturn %, and unified search.
4. **NotebookLM-Style Intake:** 3-panel workspace (Evidence Sources, Bailiff Discovery Chatbot, and Live Baseline Dossier Preview).
5. **Dynamic Stage Graph:** Flexible Bailiff-orchestrated execution graph with lock confirmation before starting.
6. **The Courtroom:** Dual live supervision & historical record view with 4-phase stage morphing, air-gap verification badge, and bottom Stenographer cost ledger.
7. **Appeals Chamber:** Kick-start appeal intake + side-by-side comparative matrix inside the appeal trial.
8. **Cognitive & Cost Observability:** Full chain-of-thought traces, decisive evidence weights, counterfactual logging, and system-wide worker metrics.
