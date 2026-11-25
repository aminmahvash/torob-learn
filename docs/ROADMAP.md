
# Torob Learn — Development Roadmap

## Project Goal

Build a functional, evaluated and publicly accessible
AI-powered course search MVP for a five-minute hiring demo.

Target duration: 3 focused development days.

This timeline is an estimate and depends on data availability.

---

## Phase 0 — Project Foundation

Status: In Progress

Objectives:

- Establish product requirements.
- Define the visual direction.
- Define the course data schema.
- Identify potential data providers.
- Prepare search evaluation queries.

Deliverables:

- AGENTS.md
- README.md
- PRD.md
- DESIGN.md
- ROADMAP.md
- SOURCES.md
- TASKS.md
- data/schema.json
- data/courses.json
- eval/queries.json
- UI reference screenshots

Exit criteria:

- Product scope is defined.
- Data schema is approved.
- Visual direction is defined.
- Initial data feasibility has been assessed.

---

## Phase 1 — Core Search and UI

Target: Day 1

Objectives:

- Initialize the Next.js application.
- Implement the design system.
- Build the homepage.
- Build the search results page.
- Implement Persian text normalization.
- Implement BM25 search.
- Load the JSON dataset.
- Build reusable course cards.

Deliverables:

- Working homepage.
- Working keyword search.
- Responsive results page.
- Tested normalization module.
- Tested BM25 search module.

Exit criteria:

- Users can search available course records.
- Empty datasets are handled correctly.
- No fabricated course data appears in production.
- Mobile and desktop layouts work.
- Lint, typecheck, tests and build pass.

---

## Phase 1.5 — Educational Discovery Redesign

Deliver the two-row header, theme, category/provider/topic registries and routes, strict URL-backed filters, recent searches, and the persistent global advisor preview. Verify with the empty production catalog and isolated fixtures. Live AI, voice, dashboards, reviews, provider workflows, and embeddings remain future work.

## Next Workstream — Source Feasibility and Data Expansion

Begin after the redesign checkpoint, before search refinement and live AI.

Objectives:

- Verify potential educational providers.
- Collect 15–30 permitted, verified sample records.
- Normalize prices and durations.
- Validate records against the JSON schema.
- Remove exact duplicate records.
- Audit topic mappings and normalize registry IDs before expanding.

Target:

- 150–300 verified records after the sample audit, subject to source feasibility.
- At least 3 providers, subject to data access.
- Verified free educational alternatives.

Exit criteria:

- All published records pass validation.
- Every record has an original source URL.
- Collection dates are available.
- No synthetic fixtures are included in production.

---

## Phase 2 — Deterministic Search Refinement

Start after source feasibility and catalog expansion.

Objectives:

- Build deterministic Persian query parsing.
- Extract budget, topics and user preferences.
- Map validated parser output to the existing URL-backed filters.
- Evaluate strict constraint compliance and topic relevance.
- Add evidence-based result explanations.

Deliverables:

- Query parser.
- Parser integration with the existing filter engine.
- Explainable search ranking.
- Fallback behavior.

Exit criteria:

- Natural-language queries can be processed.
- Explicit budget limits are respected.
- Unknown values do not satisfy hard constraints.
- Search works when the LLM is unavailable.
- No AI-generated fictional course records exist.

---

## Phase 3 — Course Comparison

Target: Day 2

Objectives:

- Implement course selection.
- Build side-by-side comparison.
- Display free alternatives when relevant.
- Handle incomplete course information.

Deliverables:

- Comparison selection component.
- Comparison page or panel.
- Mobile comparison experience.

Exit criteria:

- Users can compare two or three courses.
- Prices and durations are displayed correctly.
- Missing fields are clearly distinguished.
- Original provider links are available.

---


## Phase 3.5 — AI Learning Advisor

Priority: P0

Objectives:

- Implement the dedicated advisor page.
- Implement the server-side advisor endpoint.
- Integrate the LLM through a shared provider adapter.
- Generate structured educational roadmaps.
- Validate generated roadmap data.
- Connect roadmap steps to the existing search engine.
- Retrieve verified course recommendations.
- Support conversational follow-up questions.
- Implement predefined fallback learning paths.

Deliverables:

- Live conversation in the existing global advisor panel
- /api/advisor endpoint
- Chat interface
- Learning roadmap components
- Course retrieval integration
- Conversation state management
- Fallback learning paths
- Advisor evaluation dataset

Exit criteria:

- Users can ask educational questions in Persian.
- The advisor generates relevant learning paths.
- Follow-up questions can update the learning path.
- Learning steps have valid internal search links.
- Course recommendations are grounded in real records.
- No fictional course information is displayed.
- The fallback mode is clearly identified.
- Automated checks pass.

Do not introduce a database, authentication,
vector database or separate backend.

Complete this phase before final evaluation and deployment.
---

## Phase 5 — Evaluation and Quality Assurance

Target: Day 3

Objectives:

- Evaluate baseline BM25 search.
- Evaluate intelligent search.
- Measure strict filter compliance.
- Test query parsing.
- Test mobile and desktop layouts.
- Test loading, empty and error states.
- Verify external links.
- Check accessibility and performance.

Deliverables:

- Evaluation results.
- Known limitations.
- Bug fixes.
- Final production build.

Exit criteria:

- Evaluation results are reproducible.
- Metrics are based on actual measurements.
- Critical bugs are resolved.
- Search and comparison work end to end.

---

## Phase 6 — Deployment

Target: Day 3

Objectives:

- Prepare production configuration.
- Deploy the Next.js application.
- Verify environment variables.
- Test the public URL.
- Test search with and without optional AI.
- Verify access from Iran where possible.

Preferred candidate:

- Vercel

Alternative:

- A static deployment with client-side search
  and deterministic parsing, if necessary.

Exit criteria:

- Public application URL is accessible.
- No private credentials are exposed.
- Core functionality works without paid services.
- Hosting limitations are documented.

---

## Phase 7 — Hiring Demo

Target: Day 3

Deliverables:

- Public application link.
- GitHub repository.
- Five-minute video demo.
- Product requirements document.
- Search evaluation summary.
- Known limitations and future roadmap.

Demo structure:

00:00–00:30 — User problem
00:30–01:00 — Product introduction
01:00–02:00 — Traditional search
02:00–03:00 — Intelligent search
03:00–04:00 — Course comparison
04:00–04:35 — Architecture and evaluation
04:35–05:00 — Business opportunity and next steps

---

## Critical Path

Core search
→ Discovery redesign
→ Source feasibility and 15–30 verified samples
→ Schema validation and topic normalization
→ Controlled expansion to 150–300 courses
→ Backend and deterministic search refinement
→ Course comparison and live AI
→ Evaluation
→ Deployment
→ Demo

UI development and data collection may proceed in parallel
after the data schema is stable.

If data collection takes longer than expected,
reduce the dataset size rather than fabricate records.

If LLM deployment is not feasible,
preserve the deterministic parser and disclose the limitation.

---

## Scope Freeze

Keep implementation within the currently approved phase.

Prioritize a complete and reliable user journey
over additional features.
