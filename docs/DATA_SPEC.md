
# Torob Learn — Data Specification

## Catalog and registries

The only production course catalog is `data/courses.json`. It is a static snapshot of verified metadata and is currently empty. Collect records only after documenting the source decision in [SOURCES.md](SOURCES.md). Fixture files beneath `test/fixtures/` contain synthetic test records and are excluded from production and relevance evaluation.

| File | Purpose |
| --- | --- |
| `data/schema.json` | Course JSON Schema with required source URL, collection time, provider, and price semantics. |
| `data/categories.json` | Category ID, URL slug, Persian title, parent ID, and recognized legacy names. |
| `data/providers.json` | Stable provider ID, URL slug, Persian and English names, aliases, and official website. |
| `data/topics.json` | Stable topic ID, slug, Persian and English titles, aliases, categories, academic context, and related topic IDs. |

Registry IDs are stable ASCII identifiers. Slugs are the public, hyphenated routing keys. The catalog derives provider activity and counts from valid records. Registry inclusion communicates a candidate source, with no implied partnership, approval to collect, external availability, or catalog coverage.

## Backward-compatible course extensions

| Field | Values and meaning |
| --- | --- |
| `provider_id` | Registered provider ID or null. The existing required `provider` display value remains valid, with recognized aliases resolving legacy records. |
| `category_id` | Registered category ID or null. Where absent, use a recognized legacy `category` or available standardized topic categories. |
| `topic_ids` | Array of registered topic IDs or null. An explicit empty array means no assigned groups. A missing or null value permits conservative legacy mapping. |
| `online_format` | `recorded`, `live`, `mixed`, or null. Use only for verified online or hybrid delivery. |
| `province`, `city` | Verified place names or null. Use for onsite or hybrid delivery. A city requires a province. |

All extensions are optional. The runtime validates referential integrity and location/delivery rules in addition to the JSON schema. Missing optional fields normalize to null. Prices are integer Toman, zero means confirmed free access, and durations are minutes. Use the actual content-update date for freshness filters and the collection date for snapshot attribution.

## Topic mapping

Prefer explicit topic IDs. Fallback uses title and topic aliases along with verified category or level metadata. Generic Physics II requires school or university category context. Courses lacking sufficient context can still appear as individual BM25 results. Topic pages group alternatives without merging records, provider links, prices, instructors, or descriptions.

## Search and filter contract

BM25 ranks title, description, and topics. The catalog then applies the requested category, provider or topic scope and explicit filters. Filters combine with AND. Unknown fields never satisfy explicit constraints. Sorts place unknown values last and preserve baseline ordering for ties.

Search state keeps the original query in q and can store confirmed keywords, academic topic, category, sort and active filters. Price bounds, duration bounds, delivery, location, certificate, project, and provider apply to verified metadata. Explicit exclusions support provider, level, language and delivery. Provider filters support a set of stable IDs in one comma-separated value. Intelligent parsing validates its output before the user applies these parameters. Search and browsing share the same deterministic retrieval service. See [API details](AI_SPEC.md#6-intelligent-search-api).

## Acquisition sequence

Review source feasibility. Collect 15–30 verified samples, validate records and registry references, and audit topic matching. Expand in controlled batches to 150–300 records if source access and data quality support it. Follow with search refinement and later AI integration.

## Open-index staging import

Run the one-time importer from the repository root.

~~~powershell
npm run import:persian-courses
~~~

The importer downloads the Persian course index from a pinned Free Ebook Foundation revision and verifies its SHA-256. It uses Node fetch, with curl as a fallback for connection errors. A local copy of the exact snapshot can be passed with the input option.

~~~powershell
npm run import:persian-courses -- --input "C:\path\to\free-courses-fa_IR.md"
~~~

The output pair is [courses.sample.json](../data/staging/courses.sample.json) and [courses.sample.attribution.json](../data/staging/courses.sample.attribution.json). Share them together. The manifest records the index title, contributors, pinned source revision, license and changes, individual source lines, and a catalog checksum. The index is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Linked resources have their own terms. The importer makes no requests to those sites.

Adapters implement CourseSource and emit CourseReference values. The shared catalog step normalizes identities, deduplicates references, maps known provider domains and existing topics, and runs the application validator. The same boundary can accept future CSV, JSON feed, API, permitted crawler or provider-submitted adapters.

Credited authors and titles are taken from the index, including historical wording. Prices, certificates, ratings, and other unverified fields are null. A YouTube link with a playlist ID is classified as a playlist. Other entries retain the index's course classification. Unregistered direct domains are shown by hostname without a registry ID. Short URLs with an unresolved destination are skipped and logged. The staging file is separate from the production catalog.
## Verified catalog lifecycle

The manual input, pinned open index, index attribution, and verification manifest are staging inputs. The existing course schema remains compatible. Availability, access evidence, prices, reuse decisions, and manual_snapshot provenance live in the linked manifest. Index metadata alone confirms the reference. Unknown prices and certificates remain null.

Merge deduplicates canonical course URLs and YouTube playlist IDs. It preserves distinct courses, stable identities, attribution, and source observations. Newer evidenced price snapshots can supersede older snapshots. Unresolved conflicts block the affected records.

Publication excludes records without a documented reuse basis or current availability evidence. An explicit dry-run and checksum gate protect the local catalog. The publisher writes content-addressed provenance and then atomically replaces the catalog. The current staging snapshot holds 93 candidates with unknown current prices and unverified availability. Production remains empty. [Manual entry and commands](MANUAL_DATA_ENTRY.md)

## Incoming acquisition batches

Keep the submitted files in `data/incoming/` as evidence. Run `npm run import:incoming-courses` to generate a review report and normalized snapshot. Adding `-- --merge` appends compatible rows to the manual staging array. Repeating the command preserves existing entries. Follow with the existing manual validation, merge, validate and publication dry-run commands.

The 26 November 2026 batch supplied 51 course records and 51 corresponding observations. The parser reconciled 30 positive prices and 13 zeros against the submitted snapshots. Eight prices were unknown. Captured amounts, including the 98,890,000 Toman Classino package and differing Maktabkhooneh access tiers, are evidence for follow-up. The course price and certificate fields stay null. The package supplied no verified price, full free access, availability or reuse grant.

The adapter normalized 44 rows. Four Classino packages use an unsupported content type, and three listings use `tamedu.ir` with no corresponding provider ID. The TopLearn Python listing under a changed path is held for identity verification. The established merger combines one exact SabzLearn Python match with its attributed index reference and flags conflicting metadata. The stopped TopLearn sale stays unavailable. Git.ir, TopLearn and SabzLearn records retain their source restrictions.

The audit records file hashes, evidence row numbers, explicit mappings and review reasons. Descriptions, syllabus keyword lists and uncorroborated fields stay in the supplied evidence. Resolve the unmatched registry IDs using course-level evidence before creating new IDs or changing the current taxonomies. [Incoming audit](../data/staging/courses.incoming.report.json) · [Publication dry-run](../data/staging/catalog.publish.report.json)

## Local catalog modes

Production reads the existing publication catalog. The loopback-only development launcher accepts a server-side --catalog option.

| Option | Snapshot | Disclosure |
| --- | --- | --- |
| production | data/courses.json | Published catalog |
| reference | data/staging/courses.sample.json | 51 educational references with unverified access and unknown prices |
| demo | data/demo/courses.demo.json | 12 fictional courses, fictional provider names and sample attributes |
| acquisition | data/staging/courses.acquisition-review.json | 20 pending course observations for localhost review |

Reference preview checks the snapshot hash and row coverage against the existing attribution manifest. The global banner links to the pinned source and CC BY 4.0 license. Course cards render the original URL and the observed collection date. Demo comparison and recommendations stay within the demo catalog. Fictional records use an invalid reserved domain and their cards omit external purchase links. Catalog mode is chosen when the private server starts. Ordinary development and the production build use the publication catalog.

Acquisition review includes Faradars, Maktabkhooneh, eligible Classino course listings and Jaheshino. It labels observed prices separately from the unknown course price. Search filters, sorting, comparison and the offline advisor use only canonical course fields. Unresolved topic mappings are omitted from the preview's topic groups.

The preview has 20 of the 51 incoming rows. It excludes 24 restricted observations across Git.ir, TopLearn and SabzLearn, including the stopped sale, the possible overlapping TopLearn URL and the exact SabzLearn index match. It also excludes four unsupported Classino packages and three unregistered `tamedu.ir` listings. Staging retains 93 unique candidates and zero publication approvals. The reference preview and synthetic demo remain separately selectable.

## Price evidence review

Representative readings from the 26 November 2026 snapshots reconcile with the stored displayed amounts. Faradars lists 13,900,000 IRR, or 1,390,000 Toman. Maktabkhooneh's 1,039,600 IRR FULL tier converts to 103,960 Toman, while CONTENT and UPGRADE have different prices. TopLearn displays a discount of 70% and 540,000 Toman against 1,800,000 Toman. Jaheshino displays 2,499,000 Toman against a crossed-out 6,000,000 Toman. Those Toman values require no additional conversion. The 98,890,000 Toman Classino observation belongs to a package. The stopped TopLearn sale retains its historical amount in the audit.

These differences came from access tiers, discount displays and package scope. The snapshots yielded no evidence for a uniform offset or a current price correction. Acquisition cards identify the recorded FULL tier when other tiers differ. Current availability and price need separate verification before a record can satisfy a price filter or enter production. [Source evidence](../data/incoming/courses.evidence.json)

## Course details and comparisons

`/courses/[id]` resolves an exact ID in the active catalog. The detail page and advisor use the same related-course matcher. Matching prioritizes registered topics, checks school and university context, and separates different levels and broader matches. Title similarities require category context. Syllabus comparison uses affirmative recorded entries and keeps distinct technical concepts separate.

Each comparison group defaults to canonical price ascending, with free first and unknown last. Private observations and their timestamps stay separate. The price-per-instructional-hour metric requires a checksum-matched production evidence manifest, a verified canonical price and a positive duration from a reviewed manual-only record. Blended or missing duration evidence leaves the rate unknown. The metric represents cost only.
