
# Torob Learn — Data Sources

## 1. Data Collection Policy

Torob Learn aggregates limited educational course metadata
for an independent product demonstration.

The MVP does not host, copy or distribute course videos.

Collect only necessary metadata where permitted.

Before automated collection:

1. Review website terms of use.
2. Review robots.txt.
3. Check official APIs or feeds.
4. Check sitemap availability.
5. Review applicable content usage restrictions.
6. Determine whether collection and redistribution are allowed.
7. Document the decision.

Public accessibility and robots.txt alone
do not establish permission to redistribute data.

Do not bypass authentication, CAPTCHAs,
rate limits or other access restrictions.

---

## 2. Candidate Providers

| Provider | ID | Priority | Status |
|---|---|---|---|
| Faradars | faradars | P0 | Pending Review |
| Maktabkhooneh | maktabkhooneh | P0 | Pending Review |
| TopLearn | toplearn | P0 | Pending Review |
| YouTube | youtube | P0 | Pending Review |
| SabzLearn | sabzlearn | P1 | Pending Review |
| Roocket | roocket | P1 | Pending Review |
| Daneshjooyar | daneshjooyar | P1 | Pending Review |
| Quera | quera | P2 | Pending Review |

Priority does not imply permission or verified availability.

---

## 3. Collection Targets

| Provider | Target Records |
|---|---:|
| Faradars | 30 |
| Maktabkhooneh | 30 |
| TopLearn | 30 |
| YouTube | 15 |
| SabzLearn | 20 |
| Roocket | 20 |
| Daneshjooyar | 20 |
| Quera | 10 |

Total proposed target: 175 records.

Actual counts depend on permitted access and data quality.

Start with 15–30 verified records.

---

## 4. Provider Assessment Template

Complete this section for each reviewed provider.

Provider:
Website:
Review date:
Terms of use URL:
Robots.txt URL:
API availability:
Sitemap availability:
Structured data availability:
Permitted collection method:
Redistribution limitations:
Image usage limitations:
Rate limits:
Sample course URLs:
Decision:
Reviewer notes:

Decision values:

- Approved
- Restricted
- Manual Only
- Rejected
- Pending Review

Do not mark a source as approved without a documented basis.

---

## 5. Metadata Fields

Collect only necessary fields:

- Course title
- Provider
- Instructor
- Short original summary
- Current price
- Original price
- Duration
- Difficulty level
- Topics
- Prerequisites
- Certificate availability
- Course format
- Language
- Original source URL
- Collection date

Ratings and review counts may be collected only
when available and permitted.

Prefer concise summaries instead of copying
full course descriptions or course content.

---

## 6. YouTube Policy

For the initial MVP:

- Prefer manually curated public educational playlists.
- Link directly to the original playlist.
- Verify that the educational videos are publicly accessible.
- Do not download or rehost videos.
- Do not copy transcripts without permission.
- Do not use unauthorized scraping.
- Follow relevant YouTube terms and API policies.

Only mark a playlist as free when access is verified.

Do not automatically assume certificate availability.

Use null for unknown certificate status.

Use content_type="playlist".

---

## 7. Data Quality Rules

### Prices

Normalize prices to integer Toman values.

If a source explicitly uses Rial,
convert to Toman correctly.

Do not infer currency when unclear.

Unknown price: null
Confirmed free price: 0

### Durations

Normalize to minutes.

Unknown duration: null

### Certificates

Confirmed available: true
Confirmed unavailable: false
Unknown: null

### Difficulty

Allowed levels:

- beginner
- intermediate
- advanced
- all_levels
- null

Do not assign a level without evidence.

### Ratings

Preserve the original rating scale.

Do not invent missing ratings.

Do not compare provider ratings directly
as equivalent quality measures.

---

## 8. Duplicate Handling

Remove identical records from the same provider
when they reference the same course.

Use stable IDs and normalized source URLs.

Similar courses from different providers are not duplicates
unless they are verified to represent the same course.

Keep comparable alternatives in the dataset.

---

## 9. Data Freshness

Every record must contain:

- source_url
- collected_at

The MVP dataset is a static snapshot.

Prices and availability may change.

The interface must link users to original providers
for final purchase information.

---

## 10. Source Review Log

| Provider | Reviewed At | Decision | Evidence |
|---|---|---|---|
| Faradars | Pending | Pending Review | Pending |
| Maktabkhooneh | Pending | Pending Review | Pending |
| TopLearn | Pending | Pending Review | Pending |
| YouTube | Pending | Pending Review | Pending |

---

## 11. Current Limitations

- Provider permissions have not yet been verified.
- The initial production dataset has not yet been collected.
- Automated collection is not part of Phase 1.
- No live price synchronization is available.
- Course descriptions and metadata may be incomplete.

## 12. Learning Path Coverage

The dataset should include educational foundations
required by the AI Learning Advisor.

Additional course topics:

- Linear algebra
- Probability
- Statistics
- Calculus
- NumPy
- Pandas
- HTML
- CSS
- JavaScript
- Git
- SQL
- Machine learning
- Deep learning
- Transformers
- Large language models

Prioritize course coverage across complete learning paths
instead of collecting many similar courses for one topic.

Do not fabricate records when course coverage is incomplete.