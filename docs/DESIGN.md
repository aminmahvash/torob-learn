
# Torob Learn — Design Specification

Version 2.1

## 1. Product direction

Torob Learn (ترب لرن) is a search-first Persian educational discovery product with an independent indigo wordmark and reusable SVG book mark. Keep search prominent, preserve original provider attribution, and make catalog coverage visible. Favor a neutral canvas, focused indigo accents, moderate whitespace, subtle borders, and concise Persian copy.

Avoid large advertising banners, carousels, excessive animation, gradients, and invented social proof or catalog counts.

## 2. Navigation and page structure

The sticky global header has two rows. The primary row contains the independent wordmark, header search outside the homepage, Learning Advisor entry, and theme control. Desktop shows three category shortcuts, the provider directory, and «همه دسته‌بندی‌ها». The hierarchy opens in a nonmodal desktop panel with short pointer delays, focus and click activation, and Escape dismissal. The hierarchy opens in a vertically scrollable drawer on narrow screens. The two rows measure 96px normally and 62px when scrolled on desktop. A fixed-height sticky slot keeps the content position stable. Touch layouts keep 44px controls.

| Route | Structure |
| --- | --- |
| `/` | Centered brand, short value proposition, central search, and a secondary entry to the advisor conversation. |
| `/results?q=…` | Header search, compact breadcrumbs and 19px title, count and controls above the aligned filter sidebar and course grid, with related topics below the cards. |
| `/categories/[slug]` | Breadcrumbs, nested categories, topic links, coverage state, and a category-scoped catalog. |
| `/topic/[slug]` | Breadcrumbs, academic context, related categories and topics, and individual courses covering the topic. |
| `/providers`, `/providers/[slug]` | Directory with catalog status, then provider details, original website, restricted search, categories, filters, and sorting. |

On results, category, topic, and provider pages, the only search form is in the header. The homepage uses the central search as its only search form. Illustrative placeholders animate only while the field is empty and unfocused. Reduced-motion users get a stable placeholder. The accessible field label stays constant. Provider, category, and topic detail search preserves the visible scope. The mobile results header prioritizes input width and uses accessible icon controls.

## 3. Design tokens

| Token | Light | Dark |
| --- | --- | --- |
| Primary | `#4338CA` | `#818CF8` |
| Accent | `#6366F1` | `#A5B4FC` |
| Primary soft | `#EEF2FF` | `#232B51` |
| Canvas | `#F8FAFC` | `#0B1220` |
| Surface | `#FFFFFF` | `#111827` |
| Elevated surface | `#FFFFFF` | `#1F2937` |
| Text | `#111827` | `#F8FAFC` |
| Muted text | `#64748B` | `#94A3B8` |
| Border | `#E2E8F0` | `#334155` |

Use contrast-checked interactive border and focus tokens and dark foreground text on filled light-indigo buttons in dark mode. Follow the operating-system theme by default. Store an explicit light, dark, or system preference locally and apply it before paint.

Set `lang="fa"`, `dir="rtl"`, and use logical CSS properties, locally bundled Vazirmatn, and Persian display numbers. Keep technical names and mixed text readable using bidi isolation. Use approximately 44px touch targets for primary controls, semantic labels, visible focus, and reduced-motion-aware feedback.

## 4. Catalog and filters

At desktop widths use a right-hand sidebar and a course grid. At mobile widths use a single-column grid, an accessible modal filter bottom sheet, and a visible advisor action. The comparison tray belongs with the comparison feature.

Primary groups are price range and free/paid, language, provider, delivery mode, and difficulty. Offer province and city within the onsite or hybrid choice when verified locations exist. Put certificate, duration, project-based learning, prerequisites, syllabus, content type, instructor, recorded/live delivery, and content freshness inside the collapsible «فیلترهای بیشتر» group. Expose controls from actual metadata. Active chips remove individual constraints, and clear-all removes optional refinements. Query, scope, refinements, and sorting are represented in URLs.

Use actual counts and visibly distinguish a missing dataset, unavailable category or provider, no matches, and a data-loading error. Retain an actionable recovery or navigation path in every state.

Cards retain title, provider, known instructor, price, original price, duration, difficulty, certificate status, content type, topics, source link, and collection date where available. Zero is «رایگان», null is «قیمت نامشخص». Related topics are based on taxonomy or verified catalog metadata.

Use «وب‌سایت رسمی ارائه‌دهنده» for the provider registry URL and «مشاهده در سایت ارائه‌دهنده» for the original course URL. Mark both external destinations with an external-link icon.

## 5. Global Learning Advisor

Mount the launcher and panel with a session-scoped provider in the root layout. Every public page inherits access, including future comparison routes. The desktop panel can minimize to a compact bottom-left launcher. The desktop catalog reserves a left gutter for the launcher and keeps the filter sidebar on the right. On mobile the expanded panel is full-screen. Roadmap navigation minimizes the panel and preserves the selected session. New conversation resets the current path. Clear conversation removes saved session state.

The conversation panel includes Persian text input, response-source labels, suggested replies, roadmap cards and catalog-backed comparison links. Offline responses use the approved learning topics and deterministic filters. Desktop keeps the bottom-left panel and mobile uses the full viewport. [AI specification](AI_SPEC.md)

## 6. Personalization and disclosure

Keep the existing on-device recent search tracking internally. The homepage stays focused on starting a search. Suggest standardized related topics and allow direct course search alongside grouped discovery. The footer identifies Torob Learn as an independent hiring challenge project and displays collection dates when available.

## 7. Verification

Check 1440px, 1024px, 768px, 390px, and 360px in light and dark. Verify sticky header dimensions, no horizontal overflow, hover continuity into the category panel, keyboard dismissal and focus return, drawer scrolling, search placement, placeholder lifecycle, scoped navigation, theme preferences, and advisor state. Use an isolated catalog copy for populated layouts.
