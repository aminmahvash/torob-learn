# Torob Learn | ترب لرن

An independent Persian educational course search and comparison engine built for the **Torob AI Product Manager** hiring challenge. *(Independent concept — not an official Torob product.)*

**Live Demo:** https://torob-learn.vercel.app

## Problem

Educational courses in Persian are scattered across many platforms. Learners struggle to compare many similar courses side by side across price, duration, difficulty level, prerequisites, syllabus coverage, and certificate availability without manually checking each website.

## Features

- **Search with Persian normalization:** Arabic/Persian character and digit normalization, ZWNJ-aware tokenization, Persian/English technical term aliases (e.g., `پایتون` / `Python`), custom BM25 ranking, and strict URL-backed filters.
- **Course comparison table:** Side-by-side comparison of 2–3 selected courses with transparent handling of missing metadata («نامشخص»).
- **Related courses:** Course detail pages surface comparable and related alternatives across providers, sorted by price or duration.
- **Offline rule-based advisor («مشاور آفلاین»):** Multi-turn Persian learning advisor that builds structured learning roadmaps and recommends courses strictly from the active catalog — running deterministically without external AI API keys.
- **Category, topic, and provider browsing:** RTL-first Persian interface (`lang="fa"`, `dir="rtl"`) with light, dark, and system themes.

> **Sample Data Notice:** The live public demo uses **12 labeled synthetic sample courses** (`data/demo/courses.demo.json`) because `data/courses.json` is empty (`[]`). Every card, price, detail page, and comparison table in demo mode is explicitly labeled as synthetic sample data («محیط آزمایشی — اطلاعات نمونه و غیرواقعی»).

## Planned AI Step

- **Semantic embeddings** over verified course titles, descriptions, and syllabi (evaluated after the BM25 + rule-based baseline).
- **Grounded LLM orchestration:** Optional server-side model integration for natural-language query parsing and advisor explanations, with all course picks, prices, and links strictly grounded in the validated catalog (zero fabricated courses).

## Tech Stack

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript (`strict: true`)
- **Styling & UI:** Tailwind CSS v4, shadcn/ui primitives, Lucide Icons, Vazirmatn font
- **Search & Validation:** Custom BM25 indexer, deterministic Persian query parser, Ajv JSON Schema validation
- **Hosting:** Vercel (zero external database or paid runtime services required)

## Run Locally

Requires Node.js `>=22.18.0` and `npm`. No environment variables or API keys are required for the public offline demo.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

Quality checks and production build:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run start
```

## Known Limitations

- **Data validity:** `data/courses.json` contains no verified real records yet; the public demo serves synthetic sample records so search, filtering, comparison, and advisor flows can be demonstrated honestly.
- **Licensing:** Candidate providers require documented reuse permissions or approved feeds before real listings can be published; unverified/restricted acquisition files are excluded from the public repository and deployment.
- **Freshness:** The architecture uses static catalog snapshots with collection timestamps rather than live price or enrollment synchronization.
