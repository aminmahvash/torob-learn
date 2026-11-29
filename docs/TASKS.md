
# Torob Learn — Development Tasks

## Task Status

- TODO
- IN_PROGRESS
- BLOCKED
- DONE

Only mark a task DONE when its acceptance criteria are met.

---

# TASK-001: Application Foundation

Priority: P0
Status: DONE

## Requirements

- Initialize Next.js with App Router.
- Configure TypeScript strict mode.
- Configure Tailwind CSS.
- Configure shadcn/ui.
- Configure Vazirmatn font.
- Implement RTL and Persian locale.
- Establish design tokens.
- Create reusable layout components.
- Configure npm scripts for development,
  lint, typecheck, test and build.
- Preserve all existing project documentation.

## Acceptance Criteria

- npm install succeeds.
- npm run dev starts the application.
- npm run lint passes.
- npm run typecheck passes.
- npm run build succeeds.
- Persian text renders correctly.
- Responsive layout works.

---

# TASK-002: Course Data Layer

Priority: P0
Status: DONE

## Requirements

- Read data/courses.json.
- Follow data/schema.json.
- Define TypeScript course types.
- Validate course records.
- Handle missing optional values.
- Handle an empty dataset.
- Detect exact duplicate IDs.
- Keep development fixtures separate.

## Acceptance Criteria

- Valid course records load correctly.
- Invalid data produces meaningful errors.
- Unknown values remain null.
- Unknown prices are not treated as free.
- No real-looking fake records appear in production.

---

# TASK-003: Persian Text Normalization

Priority: P0
Status: DONE

## Requirements

Create lib/search/normalize.ts.

Support:

- Arabic Yeh to Persian Yeh.
- Arabic Kaf to Persian Kaf.
- Persian and Arabic digits to Latin digits.
- Latin lowercase conversion.
- Removal of Arabic diacritics.
- Removal of Tatweel.
- Consistent whitespace.
- ZWNJ-aware tokenization.
- Common Persian and English technical terms.

Preserve original display text.

Normalize only the search representation.

## Acceptance Criteria

Add automated tests for:

- ي and ی
- ك and ک
- Persian digits
- Arabic digits
- پایتون and Python aliases
- ماشین and ماشين
- برنامه‌نویسی and برنامه نویسی
- Extra whitespace
- Empty strings

---

# TASK-004: BM25 Search Engine

Priority: P0
Status: DONE

## Requirements

Create lib/search/bm25.ts.

Implement BM25 without an additional search library.

Searchable fields:

- title
- description
- topics

Requirements:

- Use normalized Persian text.
- Compute term frequencies.
- Compute document frequencies.
- Compute average document length.
- Rank matching documents.
- Handle empty queries.
- Handle empty datasets.
- Use deterministic tie-breaking.

Initial BM25 parameters:

- k1 = 1.2
- b = 0.75

These are baseline values, not optimized parameters.

## Acceptance Criteria

- Relevant documents are ranked above irrelevant documents.
- Empty queries do not cause errors.
- Empty datasets do not cause errors.
- Repeated searches return consistent results.
- Search functions have automated tests.

---

# TASK-005: Homepage

Priority: P0
Status: DONE

## Requirements

Follow docs/DESIGN.md.

Implement:

- Minimal header.
- Brand identity.
- Persian value proposition.
- Main search input.
- Three example searches.
- Relevant category shortcuts.
- Footer disclosure.

Submit searches to /results?q=...

All visible interactive elements must work.

## Acceptance Criteria

- Search input is prominent.
- Example searches work.
- Category shortcuts work.
- Mobile layout is usable.
- No decorative features are presented as functional.

---

# TASK-006: Search Results

Priority: P0
Status: DONE

## Requirements

Implement /results?q=...

Include:

- Persistent search input.
- BM25 search results.
- Real result count.
- Reusable course cards.
- Original provider links.
- Price formatting.
- Loading state where applicable.
- Empty results state.
- Error state.

Full filtering will be implemented in Task 008.

Do not add non-functional filter buttons.

## Acceptance Criteria

- Search results correspond to the query.
- Course cards display actual records.
- Missing data is handled correctly.
- Provider links are accessible.
- Mobile and desktop layouts work.

---

# PHASE 1 CHECKPOINT

Complete Tasks 001–006.

Run:

- npm run lint
- npm run typecheck
- npm run test
- npm run build

Report implementation and remaining issues.

Stop and request user approval.

---

# TASK-007: Intelligent Query Parser

Priority: P0
Status: Implemented with deterministic fallback and mocked provider verification. Live Gemini evaluation awaits permitted credentials.

## Requirements

Build a deterministic Persian query parser first.

[The versioned application contract](AI_SPEC.md#6-intelligent-search-api) describes parser source, the interpreted goal and existing skills, structured filters and clarification signals.

Rules:

- Do not infer unspecified learning goals.
- Do not invent a budget or level.
- Convert explicit prices to Toman.
- Convert explicit durations to minutes.
- Preserve negations and upper/lower bounds.
- Do not assume ambiguous price expressions.
- Known skills are not automatically target topics.
- Omit unspecified constraints.

Backend implementation:

- POST /api/parse
- Server-side API credentials.
- Strict structured output validation.
- Timeout handling.
- Deterministic fallback.
- Limit query input length.
- No sensitive information in logs.

Sources are rules, keyword, and gemini. Gemini is opt-in and disabled by default.

## Acceptance Criteria

- Explicit budget extraction works.
- Persian number expressions work.
- Missing goals are handled correctly.
- Invalid LLM output triggers fallback.
- LLM unavailability does not block basic search.

---

# TASK-008: Parser-Driven Filters and Ranking

Priority: P0
Status: Implemented with URL-backed interpretation and shared deterministic retrieval.

## Requirements

Connect validated parser output to the two-level filters delivered by TASK-018.

Display AI-applied filter chips with edit, removal, and clear-all actions. Apply constraints through the deterministic filtering module and keep shareable filters in the URL.

Use explicit constraints as hard filters.

Use relevance as the primary ranking criterion.

Use explicit levels as filters. An explicit academic topic can scope results to the correct registry group. Preserve BM25 relevance and the current sort behavior.

Do not use price-per-hour as a primary quality signal.

Do not rank courses using fabricated scores.

## Acceptance Criteria

- Explicit budget limits are respected.
- Unknown prices do not satisfy price constraints.
- Unknown certificate status does not satisfy
  a certificate requirement.
- Users can edit or remove filters.
- Filters do not silently relax.

---

# TASK-009: Explainable Recommendations

Priority: P0
Status: TODO

## Requirements

Generate short recommendation explanations
using verified fields and matched query constraints.

Examples:

- Matches requested Python topics.
- Within the selected budget.
- Certificate availability is confirmed.

Do not use unsupported percentages.

## Acceptance Criteria

- Every explanation is supported by actual course data.
- Explanations do not invent features or outcomes.

---

# PHASE 2 CHECKPOINT

Complete Tasks 007–009.

Run all automated checks.

Test natural-language Persian queries.

Report fallback behavior and limitations.

Stop and request user approval.

---

# TASK-010: Course Comparison

Priority: P0
Status: Implemented for two or three catalog courses.

## Requirements

- Select two or three distinct courses.
- Show selected items in a comparison tray.
- Allow removing selected courses.
- Build side-by-side comparison.
- Include original source links.
- Support mobile comparison.

## Acceptance Criteria

- Duplicate selection is prevented.
- Comparison supports two or three courses.
- Unknown data is correctly labeled.
- Users can return to search results.

---

# TASK-011: Dataset Expansion

Priority: P0
Status: TODO

## Requirements

- Assess source feasibility using docs/SOURCES.md.
- Collect 15–30 verified samples, then expand to 150–300 where feasible.
- Audit schema validation, registry IDs, topic matching, and normalization before expansion.
- Use one-time collection where appropriate.
- Validate and normalize all records.
- Remove exact duplicates.
- Update data/courses.json.
- Document data sources and collection dates.

Do not build a permanent crawler.

Do not collect from unapproved sources.

## Acceptance Criteria

- Production records pass schema validation.
- Every record has a source URL.
- Data collection dates are recorded.
- No generated fixtures are included.

---

# TASK-012: Search Evaluation

Priority: P0
Status: TODO

## Requirements

Use eval/queries.json.

Create manually judged relevance labels
for the actual dataset before tuning the enhanced search.

Compare:

Baseline:
Raw query + BM25.

Enhanced:
Query understanding + structured filters + ranking.

Measure:

- Precision@5
- Hard filter violations
- Query parsing accuracy
- Search latency
- Empty result cases

Use the same dataset and evaluation queries.

Separate parser expectations from relevance judgments.

## Acceptance Criteria

- Metrics are reproducible.
- Ground truth uses actual course IDs.
- No invented metrics.
- Failed queries are documented.
- Evaluation limitations are disclosed.

---

# TASK-013: Deployment and Final QA

Priority: P0
Status: TODO

## Requirements

- Verify the production build.
- Test mobile and desktop workflows.
- Test empty and error states.
- Verify source links.
- Verify environment variable handling.
- Prepare deployment configuration.
- Update README.
- Deploy only after explicit approval.

## Acceptance Criteria

- Public URL works.
- Core search works without paid services.
- No API keys are exposed.
- Known limitations are documented.

---

# TASK-014: Hiring Demo Preparation

Priority: P0
Status: TODO

## Requirements

- Prepare the five-minute demo.
- Summarize the product opportunity.
- Demonstrate real search.
- Demonstrate comparison.
- Explain AI architecture.
- Present measured evaluation results.
- Explain future business model.
- Provide public product and repository links.

Do not claim unimplemented features.

---

# Deferred Tasks

Priority: P1/P2

- Semantic embeddings
- Advanced personalized learning paths
- Favorites
- Price history
- Price alerts
- Offline training centers
- Provider integrations
- Automated data refresh
- User personalization


# TASK-015: AI Advisor Backend

Priority: P0
Status: Implemented with deterministic fallback and mocked Gemini validation. Eligible live verification is pending.
Phase: 3.5

Dependencies:

- TASK-007
- TASK-008
- TASK-009
- TASK-010

Requirements:

- Follow docs/AI_SPEC.md.
- Implement POST /api/advisor.
- Reuse the shared LLM provider adapter.
- Validate conversation inputs.
- Validate structured learning roadmaps.
- Support educational follow-up questions.
- Retrieve courses using the existing search engine.
- Generate internal search URLs programmatically.
- Implement timeout and error handling.
- Implement labeled deterministic fallback.

Acceptance criteria:

- Valid structured responses are returned.
- Invalid model responses are handled.
- No fabricated course records are returned.
- API keys remain server-side.
- Follow-up context is preserved.
- Fallback mode works without an LLM.

---

# TASK-016: AI Advisor Interface

Priority: P0
Status: Implemented with session chat, cancellation, retry and private provider settings.
Phase: 3.5

Dependencies:

- TASK-015

Requirements:

- Extend the persistent advisor panel in the root layout.
- Implement Persian RTL chat interface.
- Implement suggested questions.
- Implement learning roadmap cards.
- Implement course recommendation cards.
- Add working internal search links.
- Support follow-up messages.
- Support new conversations.
- Implement loading and error states.
- Preserve launcher, minimize/restore, and session behavior across public pages.

Acceptance criteria:

- The interface works on mobile and desktop.
- Roadmap cards render correctly.
- Course search links work.
- Follow-up responses update the roadmap.
- Missing courses are handled honestly.
- No non-functional controls are displayed.

---

# TASK-017: AI Advisor Evaluation

Priority: P0
Status: Local scenarios and mocked errors verified. Live model quality and latency remain unmeasured.
Phase: 5

Dependencies:

- TASK-015
- TASK-016
- TASK-011

Requirements:

- Use eval/advisor-queries.json.
- Evaluate Persian learning questions.
- Evaluate prerequisite ordering.
- Evaluate follow-up context retention.
- Evaluate budget constraint compliance.
- Verify course recommendation grounding.
- Verify internal search links.
- Measure response latency.
- Document failure cases.

Acceptance criteria:

- Actual evaluation results are recorded.
- No invented metrics are reported.
- No fabricated course recommendations are displayed.
- Known limitations are documented.


Do not implement deferred tasks during the MVP.

# TASK-018: Educational Discovery Redesign

Priority: P0
Status: DONE
Phase: 1.5

## Acceptance criteria

- Two-row Persian RTL header, one search input per page, category menu, and persisted system/light/dark control.
- Category, topic, and provider pages use registries and report actual counts and coverage.
- Existing keyword search and explicit URL refinements work across scopes, with verified metadata and conditional geography.
- The global advisor preview supports minimize/restore, session persistence, and deterministic course search links.
- Desktop and mobile verification covers both themes, keyboard use, and empty and fixture-backed catalogs.
- Lint, typecheck, tests, and build pass. Source feasibility and live integration await subsequent phases.
# TASK-019: Verified Catalog Ingestion Workflow

Priority: P0
Status: DONE

- Review availability evidence and keep inconclusive references in staging.
- Validate manual input and write normalized outputs with provenance.
- Merge source records, report conflicts, and dry-run publication.
- Verify isolated app flows with real staging data and labeled price fixtures.
- Keep the 25–30 manual paid-record target under TASK-011 until offers and reuse rights are documented.
