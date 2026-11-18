# Multi-Agent Courtroom Decision System Protocol

## 1. Overview & Architecture

The Multi-Agent Decision Making System provides rigorous, adversarial, and multidimensional evaluation of proposals, problems, and strategic decisions. Instead of relying on a single conversational model prone to confirmation bias and user sycophancy, the matter is tried before a structured court of specialized agents.

```
                  +-----------------------------------+
                  |           THE BAILIFF             |
                  |     (Orchestrator & Intake)       |
                  +-----------------+-----------------+
                                    |
          Baseline Evidence & Matter Intake (Interviews, Web, Files)
          Creates Folder: <Matter_Name>/{Design, Trial}
                                    |
            +-----------------------+-----------------------+
            |                                               |
            v                                               v
    +---------------+                               +---------------+
    |    DEFENCE    | --- (Initial Arguments) ----> |  PROSECUTOR   |
    | (Pro-Thesis)  | <--- (Rebuttal Arguments) --- | (Con-Thesis)  |
    +-------+-------+                               +-------+-------+
            |                                               |
            +-----------------------+-----------------------+
                                    |
                   Complete Case Record (Pro, Con, Rebuttal)
                                    |
                                    v
            +-----------------------------------------------+
            |            THE JURY (12 Jurors)               |
            |     Independent, Blind, Specialized Votes     |
            |   [J1] [J2] [J3] [J4] [J5] [J6] ... [J12]     |
            +-----------------------+-----------------------+
                                    |
                   12 Recommendations & Deliberations
                                    |
                                    v
                  +-----------------------------------+
                  |             THE JUDGE             |
                  |  Final Synthesis & Recommendation |
                  +-----------------------------------+
```

---

## 2. Roles & Responsibilities

### The Bailiff (Orchestrator)
- **Intake & Discovery:** Interviews the user, conducts web search, reviews local files, and synthesizes the baseline case file.
- **Matter Workspace:** Creates `<Matter_Name>/Design/` and `<Matter_Name>/Trial/`.
- **System Design:** Generates `<Matter_Name>/Design/system_design.md` outlining the 12 tailored Juror dimensions, specific evidential standards, and trial sequence.
- **Trial Execution:** Coordinates runs, passes evidence packages without cross-contamination (e.g. keeps Jurors blinded to one another), and logs status updates to the user in real time.
- **Verdict Delivery:** Notifies the user with trial summaries, clickable links to trial exhibits, and final recommendations.

---

### The Defence (Advocate for the Proposal)
- **Mandate & Objective:** Represents the positive or benefits side of the matter. Argues why the user should proceed with the proposed problem or solution.
- **Independence of Argumentation:** The Bailiff defines the agent's role, goal, standards, and deliverables, but does **not** prescribe or dictate its substantive arguments. The Defence independently formulates its own key pro-arguments grounded in the baseline evidence, research, and data.
- **Evidentiary Standard:** Must be grounded in empirical data, quantitative projections, and cited references. Any assumptions made must be explicitly highlighted.
- **Deliverables & Files:**
  1. `01_defence_initial_argument.md`
  2. `03_defence_rebuttal.md` (addressing and answering the Prosecutor's challenges).

---

### The Prosecutor (Challenger of the Proposal)
- **Mandate & Objective:** Represents the negative, detriments, and risk side of the matter. Argues why the user should not proceed with the proposed problem or solution (or why it is not worth doing).
- **Independence of Argumentation:** The Bailiff defines the agent's role, goal, standards, and deliverables, but does **not** prescribe or dictate its substantive arguments. The Prosecutor independently cross-examines the proposal and Defence arguments, deriving its own key con-arguments and risk models from the evidence.
- **Evidentiary Standard:** Must be grounded in empirical data, risk probabilities, market friction, and historical precedents. Any assumptions made must be explicitly highlighted.
- **Deliverables & Files:**
  1. `02_prosecution_argument.md`

---

### The Jury (12 Independent Domain Jurors)
- Exactly 12 independent Juror agents representing distinct domains tailored to the matter (e.g., Financial, UX, Sales, Marketing, Compliance, Security, Architecture, Operational, Legal/Risk, Customer Support, HR/Talent, Strategic Alignment).
- **Execution Rule:** Each Juror evaluates the baseline evidence, Defence arguments, Prosecutor arguments, and Defence rebuttal in isolation. Jurors **never** see other Jurors' evaluations prior to submitting their verdict.
- **Deliverable:** Explicit recommendation (`FOR` or `AGAINST` the Defence proposal), supported by domain-specific criteria, quantitative analysis, trade-off assessment, and highlighted assumptions.
- Submits:
  - `04_juror_01_<domain>.md` through `04_juror_12_<domain>.md`

---

### The Judge (Synthesizer & Final Recommendation)
- Reviews the full trial record: Defence briefs, Prosecution indictment, and all 12 Jury verdicts.
- Evaluates weight of evidence, domain consensus versus critical red flags, and systemic risk.
- Delivers a comprehensive ruling:
  - Definitive recommendation: `FOR` or `AGAINST` (with conditions/stipulations if applicable).
  - Synthesis of jury distribution (e.g., 8-4, unanimous, key dissenting opinions).
  - Critical risk-mitigation directives.
- Submits:
  1. `05_judge_final_ruling.md`

---

## 3. Directory Layout per Matter

```
c:/Users/pgjaf/Antigravity/Decision Trial/
|-- DECISION_SYSTEM_PROTOCOL.md
`-- <Matter_Name>/
    |-- Design/
    |   `-- system_design.md
    `-- Trial/
        |-- 00_baseline_evidence.md
        |-- 01_defence_initial_argument.md
        |-- 02_prosecution_argument.md
        |-- 03_defence_rebuttal.md
        |-- 04_juror_01_<domain>.md
        |-- ...
        |-- 04_juror_12_<domain>.md
        `-- 05_judge_final_ruling.md
```
