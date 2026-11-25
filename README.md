
# Torob Learn | ترب آموزش

Torob Learn is an independent Persian educational search project for the Torob AI Product Manager hiring challenge. It helps learners find courses by subject, category, and provider. It is independent of Torob and links to original providers for course details and enrollment.

## Run locally

Requires Node.js 22.18 or later and npm.

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```powershell
npm run lint
npm run typecheck
npm run test
npm run build
npm run start
```

## Current experience

- Persian RTL interface with system, light, and dark themes.
- URL-backed BM25 search, categories, standardized topic pages, and a provider directory.
- Catalog-backed refinements, sorting, shareable URLs, and a mobile filter sheet.
- A global Learning Advisor preview with a predefined roadmap and course-search links. The preview survives navigation and reloads in the same tab.
- Recent searches stored on the device with a clear-history action.

The checked-in production catalog is empty. The interface displays actual coverage and counts as verified records become available. Tests use labeled fixtures under `test/fixtures/`.

## Project documentation

- [Product requirements](docs/PRD.md)
- [Design](docs/DESIGN.md)
- [Roadmap](docs/ROADMAP.md)
- [Tasks](docs/TASKS.md)
- [Data contract](docs/DATA_SPEC.md)
- [Source review](docs/SOURCES.md)
- [Advisor and AI design](docs/AI_SPEC.md)

## Architecture

Next.js App Router renders a single application. The server validates the static JSON catalog and indexes it with the existing BM25 engine. The discovery modules resolve registry identifiers, apply strict filters, and sort matching records. The root layout owns the global advisor, header, and theme initialization. Theme and recent searches use local storage, while the advisor preview uses session storage.

The next phase starts with source feasibility and a small verified catalog. Live AI and provider integrations are future work.
