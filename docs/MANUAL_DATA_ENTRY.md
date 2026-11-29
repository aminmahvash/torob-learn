# Manual course data entry

Copy the `entry` object from the [template](../data/templates/course.manual.template.json) into the array in [courses.manual.json](../data/staging/courses.manual.json). Enter one object per original course URL.

1. Fill `id`, `title`, `provider_id`, `source_url`, `content_type`, `price_toman`, and `collected_at`. Use a stable ID and the course page on the registered provider domain. The importer fills `provider` from the registry when omitted and records `collection_method: "manual"`.
2. Use the IDs in the [provider](../data/providers.json), [category](../data/categories.json), and [topic](../data/topics.json) registries. Pick the most specific evidenced category and only supported topic groups. For an authorized independent provider or instructor, verify their identity and domain before registering them.
3. Use verified instructor, description, language, level, duration, syllabus, prerequisites, delivery, and location fields where known. Write descriptions in your own words. Use `true` or `false` for certificates and projects only when supported by evidence. Keep unknown values `null`. Location requires onsite or hybrid delivery. A city requires a province. Keep ratings with their original provider and scale.
4. Record `collected_at` as the actual ISO 8601 snapshot time, including its timezone. Fill verification and source references as described below. Keep sensitive information and signed URLs out of the catalog.

| Field | How to fill it |
| --- | --- |
| `price_toman`, `original_price_toman` | Enter integer Toman or a digit string. Label Rial explicitly. Every 10 Rial equals one Toman. `"۱۸٬۰۰۰٬۰۰۰ ریال"` yields `1800000` Toman. Persian and Arabic digits are accepted. The importer rejects amounts that require rounding. |
| `duration_minutes` | Enter integer minutes, `"۲:۳۰"`, or `"۲ ساعت و ۳۰ دقیقه"`. The last two examples yield 150 minutes. Decimal hours work when they yield a whole number of minutes. |
| `verification.status` | Choose `available`, `unavailable`, `restricted`, or `unverified`. Record the checked time, method, and evidence URL. A public listing or successful HTTP response leaves availability unverified. A current purchasable offer can establish availability for a paid course. |
| `verification.price_verified_at`, `price_evidence_url` | Required for a paid price or an original price. Match price and certificate to the same offer. |
| `verification.free_verified_at`, `free_verification_method`, `free_evidence_url` | Required to use zero. Check access to the relevant course. A trial or preview lesson is insufficient. For YouTube playlists, verify public visibility and manually check that all relevant lessons play without payment. Record existence, visibility, and playback separately in `playlist`. |
| `verification.publication` | Keep `pending` when reuse is unclear. Set `approved` only with a documented basis and an evidence URL for the exact metadata and intended use. Use `restricted` when the intended use is restricted. |
| `verification.note` | Record the offer, observation region, or other evidence context. Only use a URL a reviewer can open. |

The [provider permission findings](SOURCES.md) still apply to manual collection. Keep restricted assets, videos, transcripts, and copied course descriptions out of the catalog. YouTube metadata or oEmbed alone cannot establish full free playback. Follow the [YouTube API policies](https://developers.google.com/youtube/terms/developer-policies/) if using the API. Refresh or delete expiring API data. The publisher excludes API evidence at 30 days, including evidence carried in linked provenance.

## راهنمای سریع ورود دستی

۱. فقط شیء `entry` را از قالب بردارید و داخل آرایهٔ `data/staging/courses.manual.json` بگذارید. برای هر دوره شناسهٔ یکتا، عنوان، شناسهٔ ارائه‌دهنده، نشانی اصلی و تاریخ گردآوری بنویسید.

۲. قیمت را به **تومان** بنویسید. اگر از ریال استفاده می‌کنید، واحد «ریال» را هم بنویسید. مقدار صفر نیاز به مدرک دسترسی رایگان دارد. برای قیمت یا مدرک نامشخص از `null` استفاده کنید. مدت را به دقیقه ثبت کنید.

۳. شناسهٔ دسته و موضوع را از رجیستری‌های پروژه بردارید. تاریخ، روش و نشانی مدرک را در بخش `verification` بنویسید. تا روشن‌شدن مجوز استفاده، وضعیت انتشار را `pending` بگذارید.

۴. دستورهای زیر را اجرا کنید و پیش از اعمال، گزارش انتشار را بخوانید.

## Validate, merge, and publish

~~~powershell
npm run import:manual-courses
npm run catalog:merge
npm run catalog:validate
npm run catalog:publish -- --dry-run
~~~

The manual report identifies rejected rows and fields. A valid run writes `courses.manual.normalized.json` with `manual_snapshot` provenance. Merge writes `courses.merged.json` and its provenance. It keeps the index ID for equivalent URLs, preserves distinct courses, and reports unresolved conflicts. Read [catalog.publish.report.json](../data/staging/catalog.publish.report.json) for hashes, exclusions, and any records that would be removed.

After reviewing the dry run, apply it and start the local app.

~~~powershell
npm run catalog:publish -- --apply
npm run dev
~~~

Apply rechecks the candidate, evidence, and production hashes. It publishes eligible records into the local snapshot and preserves the matching checksum-named provenance file in `data/provenance/`. Maintain all source inputs when refreshing the catalog. A zero-eligible dry run leaves production untouched.

For a staging-only preview, make a separate project copy and use `data/staging/courses.merged.json` as that copy's `data/courses.json`. From that separate copy run `npm run dev -- --hostname 127.0.0.1 --port 3030`. Course prices and availability are dated snapshots. The original provider is authoritative. Use keyword search with explicit filters. For a two-million Toman budget, search `یادگیری ماشین` and set the maximum price to `2000000`.
