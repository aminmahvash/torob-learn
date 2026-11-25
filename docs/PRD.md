
# Product Requirements Document

## Torob Learn — ترب آموزش

Version: 1.0
Status: Discovery redesign foundation
Product Type: AI-powered vertical search engine
Target Market: Iran
Primary Language: Persian

---

## 1. Background

Torob Learn is an independent product concept created for
the Torob AI Product Manager hiring challenge.

The challenge is to design a new vertical search product
in a market where search and comparison can create
meaningful value for users.

Torob Learn applies this concept to educational courses.

---

## 2. Product Vision

Become a trusted search and comparison engine that helps
users discover the right educational course for their
learning goals, existing skills, budget and preferences.
The product should help users discover both what to learn
and which educational courses to choose.
Persian value proposition:

«هر مهارتی، از هر آموزشگاهی؛ بهترین آموزش را پیدا کن.»

---

## 3. Problem Statement

Educational courses are distributed across multiple platforms.

Users must visit different websites to compare:

- Course prices
- Course duration
- Syllabus and topics
- Instructor information
- Prerequisites
- Difficulty level
- Certificates
- Free and paid alternatives

Course titles alone do not provide enough information
to determine whether a course is suitable for a learner.

The product hypothesis is that this fragmented discovery
process increases search effort and makes course selection difficult.

This hypothesis must be validated through user research.

---

## 4. Product Solution

Provide a centralized search interface for discovering
and comparing courses from multiple educational providers.

The system should support:

1. Traditional keyword search.
2. Natural-language Persian search.
3. Structured course filters.
4. Transparent result ranking.
5. Side-by-side course comparison.
6. Direct navigation to the original provider.

The platform does not sell or host courses.

---

## 5. Target Users

### Primary Persona: Student

Needs:

- Affordable courses
- Clear prerequisites
- Beginner-friendly content
- Practical skills
- Free alternatives

### Secondary Persona: Junior Developer

Needs:

- Career-oriented education
- Project-based courses
- Intermediate and advanced topics
- Relevant technical skills
- Efficient learning

### Secondary Persona: Working Professional

Needs:

- Time-efficient education
- Flexible learning
- Specialized technical courses
- Relevant certificates

---

## 6. Jobs To Be Done

When I want to learn a new skill,
I want to discover relevant courses across different providers
so that I can make an informed decision without manually
searching multiple websites.

When I have a limited budget,
I want to compare free and paid alternatives
so that I can select a suitable course.

When I already know a programming language,
I want to find courses appropriate for my skill level
so that I do not waste time repeating familiar topics.

---

## 7. MVP Scope

The initial domain includes:

- Programming
- Python
- JavaScript
- Web development
- Data science
- Machine learning
- Deep learning
- Artificial intelligence
- Related software development skills

Initial provider candidates:

- Faradars
- Maktabkhooneh
- TopLearn
- SabzLearn
- Roocket
- Daneshjooyar
- YouTube educational playlists

Provider inclusion depends on lawful data access,
data quality and implementation feasibility.

Initial data target:

- 15–30 verified records for development
- Controlled expansion to 150–300 verified records after source and sample review
- At least 3 verified providers
- 10–20 verified public educational playlists, if feasible

Quality is more important than record count.

---

## 8. Core User Journey

1. User opens the homepage or browses a category, provider, or topic.
2. User enters a keyword or natural-language request.
3. The system analyzes the query.
4. Relevant filters are displayed.
5. Search results are retrieved and ranked.
6. User modifies filters if necessary.
7. User selects two or three courses.
8. User compares course attributes.
9. User visits the original course provider.

Example query:

«پایتون بلدم، می‌خوام یادگیری ماشین یاد بگیرم،
دو میلیون بودجه دارم و مدرک هم می‌خوام.»

---

## 9. Functional Requirements

### FR-01 — Homepage

Priority: P0

- Main search input.
- Clear Persian value proposition.
- Example search queries.
- Popular learning categories.
- Responsive navigation.
- Independent project disclosure.

### FR-02 — Keyword Search

Priority: P0

- Persian and English keyword support.
- Persian text normalization.
- BM25 relevance ranking.
- Search over title, description and topics.
- Results must contain real dataset records only.

### FR-03 — Search Results

Priority: P0

Each result should display, when available:

- Course title
- Provider
- Price
- Original price
- Duration
- Difficulty level
- Certificate availability
- Course format
- Relevant topics
- Source link
- Reason for recommendation

Unknown fields must be clearly marked or omitted.

### FR-04 — Filters

Priority: P0

Primary filters cover price and free/paid, language, provider, delivery mode, and difficulty. Show verified province and city when onsite or hybrid delivery is selected. Put supported certificate, duration, project, prerequisite, syllabus, format, instructor, recorded/live, and freshness filters under «فیلترهای بیشتر».

Represent explicit constraints in the URL. Provide editable and removable chips and clear-all. Unknown values never satisfy strict filters.

### FR-05 — Intelligent Query Understanding

Priority: P0

Convert Persian natural-language queries into
structured search parameters.

Extract only information supported by the query:

- Learning goal
- Requested topics
- Existing skills
- Budget
- Preferred difficulty
- Certificate requirement
- Maximum duration
- Language or format preferences

The user must be able to edit extracted filters.

The system must work with a deterministic fallback
when the LLM is unavailable.

### FR-06 — Recommendation Explanation

Priority: P0

Display a short, evidence-based explanation
of why a result matches the query.

Example:

«شامل Scikit-learn و یادگیری ماشین، در محدوده بودجه شما.»

Do not generate unsupported claims.

### FR-07 — Course Comparison

Priority: P0

Allow users to select two or three courses.

Comparison attributes:

- Price
- Duration
- Provider
- Level
- Instructor
- Topics
- Prerequisites
- Certificate
- Course format
- Original source link

Distinguish missing information from negative values.

### FR-08 — Sorting

Priority: P0

Support:

- Most relevant
- Lowest known price
- Highest known price
- Shortest known duration
- Longest known duration

Unknown values must be placed after known values.

### FR-09 — Free Alternatives

Priority: P1

Display relevant free alternatives when available.

Do not automatically treat a free course as superior
to a paid course.

### FR-10 — Favorites

Priority: P2

Save courses locally without requiring an account.

Not required for the initial MVP.


### FR-11 — AI Learning Advisor

Priority: P0

Provide a persistent Learning Advisor on all public pages, including future comparison pages. The redesign ships a labeled predefined roadmap preview. The later live assistant helps users identify suitable educational learning paths.

The assistant must support questions such as:

- How can I learn artificial intelligence from scratch?
- What should I learn after Python?
- How can I become a frontend developer?
- What mathematics do I need for machine learning?
- How can I learn machine learning with a limited budget?

The assistant should consider:

- Learning goal
- Existing skills
- Experience level
- Available time
- Budget
- Learning preferences

Unspecified preferences must remain unknown.

### FR-12 — AI Learning Roadmaps

Priority: P0

Generate structured learning paths containing:

- Learning steps
- Recommended topics
- Required prerequisites
- Suggested ordering
- Explanation for each step
- Optional specialization branches
- Internal course search links

Allow parallel learning steps when appropriate.

Do not present every learning path as a mandatory
linear sequence.

### FR-13 — Course-Grounded Recommendations

Priority: P0

Each learning step must connect to the internal
course search engine.

When matching courses exist:

- Display verified course recommendations.
- Display actual prices when available.
- Provide valid internal search links.
- Provide original course provider links.

When no matching course exists:

- Explain the dataset coverage limitation.
- Do not invent a course.
- Allow the user to search the relevant topic.

### FR-14 — Conversational Context

Priority: P0

Support follow-up questions during the active conversation.

Examples:

- I already know Python.
- I only have one month.
- My budget is two million Toman.
- Show me free courses.
- Remove the advanced topics.

Update the learning path according to the new information.

Keep the preview and later active conversation in browser-tab session storage. Support minimize, restore, new conversation, and clear conversation. Internal result links preserve the session.

### FR-15 — AI Advisor Evaluation

Priority: P0

Evaluate the advisor using predefined Persian questions.

Evaluation dimensions:

- Learning path relevance
- Prerequisite correctness
- Learning step ordering
- Constraint compliance
- Context retention
- Course grounding
- Search link validity
- Hallucination rate
- Response latency

---

## 10. Non-Functional Requirements

- Persian-first interface.
- Full RTL support.
- Responsive mobile and desktop design.
- Accessible components.
- Fast search response.
- Graceful handling of missing information.
- No mandatory registration.
- No paid AI dependency for basic functionality.
- No exposed credentials.
- Clear source attribution.
- Reproducible local setup.
- Production-compatible deployment.

---

## 11. Search and Ranking Principles

Initial baseline:

BM25 keyword retrieval.

Enhanced search:

- Structured query understanding.
- Explicit constraint filtering.
- Topic relevance.
- Level preference matching.
- Explainable ranking.

Price and popularity must not overpower relevance.

Provider ratings are not directly comparable
without an appropriate normalization method.

Semantic embeddings may be added only after
the baseline is implemented and evaluated.

---

## 12. Data Requirements

Every record must comply with data/schema.json.

Data collection must follow docs/SOURCES.md.

Requirements:

- Valid original course URL.
- Identifiable provider.
- Collection timestamp.
- Correct currency normalization.
- Explicit missing-value handling.
- No invented data.
- No duplicated identical records.
- Clear distinction between courses and playlists.

The MVP uses a static dataset snapshot.

---

## 13. Business Model Hypotheses

Possible future revenue models:

- Cost-per-click provider referrals.
- Affiliate partnerships.
- Qualified lead generation.
- Premium provider analytics.
- Clearly labeled sponsored placements.

Revenue generation is not part of the MVP.

Sponsored placement must not be disguised as organic relevance.

---

## 14. Success Metrics

These are proposed targets, not achieved results.

- 15–30 verified sample records and a controlled expansion to 150–300 where feasible.
- At least 3 educational providers.
- At least 20 manually evaluated search queries.
- Zero fabricated course records.
- Zero violations of explicit hard filters in evaluation.
- Improved Precision@5 compared with the BM25 baseline,
  if the enhanced search is effective.
- Warm search response target below 1 second for keyword search.
- Intelligent search response target below 5 seconds.
- Usability testing with 3–5 participants, if feasible.

Actual measured results must be reported honestly.

---

## 15. Out of Scope

- User registration
- Course payments
- Video hosting
- Instructor dashboards
- Provider dashboards
- Permanent crawling infrastructure
- Advanced automated curricula outside supported learning domains
- Full educational marketplace
- Native mobile apps
- Database infrastructure
- Model fine-tuning

---

## 16. Risks and Mitigation

### Restricted data access

Use approved sources, APIs or manually verified records
where permitted.

### Incomplete course metadata

Use nullable fields and transparent UI labels.

### Outdated prices

Display collection timestamps and link to original providers.

### LLM unavailability

Use a deterministic fallback parser.

### Poor Persian query understanding

Create a fixed evaluation dataset before implementation.

### Free hosting limitations

Use a lightweight application architecture
and preserve core search without external AI services.

### Brand confusion

Clearly disclose that Torob Learn is an independent
hiring challenge project.

---

## 17. MVP Acceptance Criteria

The MVP is ready for demonstration when:

- Users can search real course records.
- Relevant results are displayed.
- Users can apply and modify filters.
- Natural-language queries can produce structured filters.
- Users can compare two or three courses.
- Provider links work.
- Free and paid courses are correctly distinguished.
- Missing data is handled honestly.
- The application works on mobile and desktop.
- Basic search works without an LLM.
- Search quality has been evaluated.
- The application is publicly accessible.
- Known limitations are documented.

## 18. Approved discovery redesign

The sticky two-row header provides search, category navigation, theme, and the global advisor. The homepage keeps its central search and catalog pages place search in the header. Category, topic, and provider pages share the catalog and expose actual coverage. Topic groups preserve individual course records and distinguish university and high-school Physics II. Provider pages link to original websites and show internally reported counts and pending status.

Light, dark, and system modes persist locally. Users can clear on-device recent searches. Related suggestions use the taxonomy and verified course topics.

The next phase reviews sources, collects 15–30 verified records, validates the schema and topic normalization, and expands to 150–300 records where feasible. Backend and search refinement precede live AI. Voice including Gemini Live, provider registration and dashboards, admin dashboards, authentication, reviews and AI review summaries, payments, databases, permanent crawling, and semantic embeddings are deferred.
