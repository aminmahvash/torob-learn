
# Torob Learn — Design Specification

Version 2.0

## 1. Product direction

Torob Learn is a search-first Persian educational discovery product with an independent identity. Keep search prominent, preserve original provider attribution, and make catalog coverage visible. Favor a neutral canvas, focused indigo accents, moderate whitespace, subtle borders, and concise Persian copy.

Avoid large advertising banners, carousels, excessive animation, gradients, and invented social proof or catalog counts.

## 2. Navigation and page structure

The sticky global header has two rows. The primary row contains the independent wordmark, header search outside the homepage, Learning Advisor entry, and theme control. The second row contains the category list, provider directory entry, and a hierarchical category menu. On narrow screens the category row scrolls horizontally and the menu opens as a drawer.

| Route | Structure |
| --- | --- |
| `/` | Large central search, examples, eight category shortcuts, topic links, recent searches, and advisor entry. |
| `/results?q=…` | Header search, breadcrumbs, query, real count, sort, filter controls, individual course cards, and related topics. |
| `/categories/[slug]` | Breadcrumbs, nested categories, topic links, coverage state, and a category-scoped catalog. |
| `/topic/[slug]` | Breadcrumbs, academic context, related categories and topics, and individual courses covering the topic. |
| `/providers`, `/providers/[slug]` | Directory with catalog status, then provider details, original website, restricted search, categories, filters, and sorting. |

On results, category, topic, and provider pages, the only search form is in the header. The homepage uses the central search as its only search form. Provider, category, and topic detail search preserves the visible scope. The mobile results header prioritizes input width and uses accessible icon controls.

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

## 5. Global Learning Advisor

Mount the launcher and panel with a session-scoped provider in the root layout. Every public page inherits access, including future comparison routes. The desktop panel can minimize to the launcher. On mobile the expanded panel is full-screen. Roadmap navigation minimizes the panel and preserves the selected session. New conversation resets the current path. Clear conversation removes saved session state.

The current interface is explicitly labeled «پیش‌نمایش مسیرهای یادگیری». It renders predefined steps and internal search links, with contextual provider scoping that users can remove. The future conversational flow is specified in [AI_SPEC.md](AI_SPEC.md).

## 6. Personalization and disclosure

Show recent queries locally only after a search has been made. Provide a clear-history action. Suggest standardized related topics and allow direct course search alongside grouped discovery. The footer identifies Torob Learn as an independent hiring challenge project and displays collection dates when available.

## 7. Verification

Check desktop at 1440px and mobile at 390px in light and dark. Verify no horizontal viewport overflow, keyboard focus, dialog escape and focus return, search input placement, scoped navigation, persistent preferences, advisor state, and strict filters. Use isolated labeled fixtures for populated views.
