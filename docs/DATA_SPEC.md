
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

Search state uses `q`, optional `category`, `sort`, and allowed filter keys. Primary keys include `min_price`, `max_price`, `pricing`, `language`, `provider`, `delivery`, and `level`. Additional keys are `province`, `city`, `certificate`, `max_minutes`, `project`, `prerequisite`, `syllabus`, `format`, `instructor`, `online_format`, and `updated_after`. Provider values use stable IDs where available. Sorted and filtered URLs can be shared. Future model output must be validated before generating these parameters.

## Acquisition sequence

Review source feasibility. Collect 15–30 verified samples, validate records and registry references, and audit topic matching. Expand in controlled batches to 150–300 records if source access and data quality support it. Follow with search refinement and later AI integration.
