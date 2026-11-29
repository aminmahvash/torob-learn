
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
| TopLearn | toplearn | P0 | Restricted |
| YouTube | youtube | P0 | Pending Review |
| SabzLearn | sabzlearn | P1 | Pending Review |
| Roocket | roocket | P1 | Pending Review |
| Daneshjooyar | daneshjooyar | P1 | Pending Review |
| Quera | quera | P2 | Pending Review |

Priority does not imply permission or verified availability.

---

### Three-provider pilot review (2026-11-25)

| Source | Result | Evidence and blocker |
|---|---|---|
| Faradars | Pending Review | [robots.txt](https://faradars.org/robots.txt) lists a sitemap and disallows paths including `/product/` and `/rss/`. The official [machine-readable guide](https://faradars.org/llms.txt) points to public course pages for current details. The guide provides discovery links, and the [published policy](https://faradars.org/privacy-policy) covers privacy. Neither documents permission to collect and reuse catalog metadata in Torob Learn. |
| Maktabkhooneh | Pending Review | [robots.txt](https://maktabkhooneh.org/robots.txt) lists a sitemap and excludes search, preview, and account-related paths. The [terms](https://maktabkhooneh.org/tos/) restrict redistribution of course content and do not address a catalog metadata grant. The [reseller program](https://maktabkhooneh.org/landings/reseller/) covers organizational sales. No applicable catalog feed or reuse grant was verified. |
| TopLearn | Restricted | The public catalog and [robots.txt](https://toplearn.com/robots.txt) were reachable. The robots file allows crawling and lists a sitemap. The [site terms and copyright notice](https://toplearn.com/page/terms) restrict copying and course redistribution, and no separate metadata reuse grant was verified. |

Pilot result: zero eligible sources and zero collected records. An adapter and staging dataset require a documented grant for the proposed fields and reuse, or a provider-approved export whose terms cover the pilot. Production data is unchanged.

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
| Faradars | 2026-11-25 | Pending Review | Three-provider pilot review |
| Maktabkhooneh | 2026-11-25 | Pending Review | Three-provider pilot review |
| TopLearn | 2026-11-25 | Restricted | Three-provider pilot review |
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
## Open-index catalog verification — 2026-11-25

The previous source decisions still govern direct acquisition. The licensed Persian index supplies reference metadata and attribution. Its license covers the index and provides no reuse grant for linked course content or current offer metadata.

The catalog review checked all 51 references for URL structure, attributed identity, provider mapping, and index-derived topics and formats. Of the 23 YouTube public playlist lookups, 14 returned older metadata snapshots, seven were throttled, and two failed to retrieve the page. No lookup established current full playback or free access. The verification manifest records these observations. No API credential was available and no YouTube API data was collected. [YouTube Terms](https://www.youtube.com/t/terms) · [API policies](https://developers.google.com/youtube/terms/developer-policies/)

Commercial listings remain unverified for availability and price. Ten references keep hostnames because the registry has no verified match. The manual workflow supports authorized provider and independent instructor submissions.

## Owner-submitted link review (2026-11-26)

`npm run import:course-targets -- --input <pasted-list.txt>` stages the owner’s seven-column text list into `data/staging/acquisition.targets.json`. It checks URL syntax, matches registered provider hosts, flags duplicate URLs, and links exact matches to the existing attributed index. The queue preserves the original row, title and URL, and records the input and index checksums. The importer operates on local files. The catalog merger and publisher consume the existing catalog inputs only.

| Result | Count |
| --- | ---: |
| Submitted URLs with valid syntax | 70 |
| Course-like paths pending review | 42 |
| TopLearn short links requiring destination review | 8 |
| Faradars learning paths | 4 |
| Classino package pages | 4 |
| YouTube search pages | 12 |
| URLs matching a registered provider domain | 64 |
| Exact overlap with the existing 51-reference index | 1 |
| Duplicate submitted URLs | 0 |
| New verified, publication-eligible course records | 0 |

Rows 53–55 use `tamedu.ir`, which differs from Tamland’s registered `tamland.ir`. Rows 56–58 use `biomaze.ir`, which lacks a registry entry. Both require identity verification. Row 39 matches the existing SabzLearn Python reference. Its index attribution and unverified availability status still apply. The remaining URL classifications are based on path and host and leave reachability and identity open.

### SabzLearn pilot decision

**Restricted.** Three submitted listings, [HTML](https://sabzlearn.ir/course/html-tutorial/), [Python](https://sabzlearn.ir/course/python/) and [JavaScript](https://sabzlearn.ir/course/java-script-zero-to-hero/), expose titles, an offer display, duration, delivery details, and syllabus text in the public page view. An offer display gives no evidence of full-course free access. The Python page gives different duration figures in its summary and body. Verify a single agreed duration with the provider before mapping it. The [robots file](https://sabzlearn.ir/robots.txt) lists a sitemap and excludes lesson and account paths. The [official terms](https://sabzlearn.ir/terms-conditions/) reserve use of product listings and prices and restrict automated extraction. A documented catalog feed or written grant was not found. JSON-LD was not verified. We stopped at page assessment, retained the previously licensed index reference, and stored no extracted offer metadata or course content.

The existing Faradars, Maktabkhooneh and TopLearn decisions above still govern their submitted URLs. Other supplied providers remain pending targeted review. YouTube rows need a direct video or playlist identity and the relevant access and reuse checks. The authorized path for a later 5–10-record pilot is a provider-supplied export or explicit grant followed by the [manual catalog workflow](MANUAL_DATA_ENTRY.md).

Keep each future API, feed, sitemap discovery, structured metadata or HTML adapter separate. Use the provider registry for identity, the shared course schema for normalized records, and the existing evidence, merge and publication checks for catalog entry. Record the grant and required attribution per source. Sitemaps provide discovery only. Rate limits and field coverage must come from the authorized source. Imported prices, certificate status, and exact level or duration require evidence. Use the published catalog interfaces for future advisor retrieval. Evaluate a separately labeled reference-discovery mode only after attribution and publication rules for index references are reviewed.
