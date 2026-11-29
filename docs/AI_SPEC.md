
# Torob Learn — AI Specification

Version: 2.0

## 0. Learning Advisor

The root layout mounts the Persian conversation panel. Learners can enter their own messages or choose a starter, cancel a response, retry and open a fresh conversation. The same browser tab retains its messages and panel state across reloads and linked searches. Course selections and chat history are scoped to the catalog mode. The local reply retains explicit constraints across at most 16 messages of 500 characters each. A roadmap can skip a known skill, keep an overall learning budget distinct from a per-course ceiling, and link to search with the applicable constraints.

## 1. AI Product Vision

Torob Learn uses artificial intelligence to reduce
the effort required to discover suitable education.

The AI system has two primary capabilities:

1. Intelligent Search
2. Conversational Learning Advisor

AI must improve measurable user outcomes.

The application must not become a general-purpose chatbot.

## 2. Intelligent Search

Responsibilities:

- Understand Persian search queries.
- Extract learning goals.
- Extract existing skills.
- Extract budget and duration constraints.
- Identify explicit user preferences.
- Return structured search parameters.

The search engine retrieves and ranks real courses.

The LLM must not generate search results directly.

## 3. Learning Advisor

Responsibilities:

- Understand educational goals.
- Identify missing prerequisites.
- Generate learning roadmaps.
- Explain recommended learning steps.
- Adapt plans through follow-up questions.
- Connect learning steps to available courses.

Supported initial domains:

- Python programming
- Artificial intelligence
- Machine learning
- Deep learning
- Data science
- Frontend development
- Backend development
- Required mathematical foundations

## 4. Future Live Architecture

User Message
-> Conversation Context
-> Intent Understanding
-> LLM
-> Structured Response Validation
-> Course Retrieval
-> Response Assembly
-> Chat Interface

Use the existing search engine for course retrieval.

Do not create a separate recommendation database.

## 5. Model Integration

Intelligent Search uses the official server-side [Google Gen AI JavaScript SDK](https://ai.google.dev/gemini-api/docs/libraries) (`@google/genai`) for typed structured generation, timeouts, and cancellation. It is the only additional runtime dependency needed for this provider. The rule-based parser runs locally and shares the same search contract.

Use a provider-independent LLM adapter.

The implementation should support:

- Remote LLM API
- Local LLM during development
- Deterministic fallback

Model selection must consider:

- Persian language quality
- Structured output reliability
- Response latency
- Memory requirements
- Hosting feasibility
- Licensing
- API cost

Do not fine-tune a model for the MVP.

Do not select a production model before testing it.

## 6. Intelligent Search API

Send JSON with application/json. Both endpoints are server-side Next.js routes.

| Endpoint | Request | Successful response |
| --- | --- | --- |
| POST /api/parse | An object with a nonblank query of at most 500 characters | source, optional fallback reason, and interpretation with keywords, goalTopics, existingSkills, topicIds, filters and issues |
| POST /api/search | Optional query, keywords, filters, scope, category, topic, sort, offset and limit | catalog (empty or ready), total, offset, limit and schema-validated courses from the catalog |

Search defaults to relevance, offset 0 and 12 courses per page. The limit is 1–25. Scope accepts all, or provider, category or topic with a registered ID. Price values are Toman and duration values are minutes. Numeric filter input accepts integers or supported digit strings. Provider restriction and exclusion accept comma-separated registered IDs. Selected providers form a set; separate filter fields combine with AND. Unknown metadata fails applicable strict checks, including explicit exclusions. The raw search query stays in q; a confirmed interpretation may add keywords and an explicit academic topic. Results pages and the search API share the same retrieval service.

Parse reports gemini, rules or keyword. An unavailable or rejected model returns the same local interpretation with a reason. The structured model may refine a literal learning goal or request clarification. Proposed provider IDs, topic IDs and filters must pass schema, registry and local evidence checks. The local parser owns explicit constraints. Neither endpoint accepts model-generated course records. The interface shows editable and removable filters and asks for confirmation before applying. Known ambiguity and conflicting active filters require correction first.

Requests are capped at 8 KiB with a three-second body deadline. Off-origin browser requests are rejected. Local per-process quotas are 60 parses and 180 searches per minute, with at most 18 live requests per minute and three in flight. Live model calls use a 4.5-second deadline and a bounded response. These limits are per process. An internet-facing multi-instance deployment needs a shared ingress limit and a provider spending limit before live use. Errors contain a stable error code and no upstream exception details. The application does not log queries or keys.

POST /api/advisor accepts messages and optional mode, providerId, providerIds and selectedIds. It returns the response source, executed tools and their origin, budget scope, skills, applicable roadmap steps, catalog courses and evidence per course. The four allowed server tools are search_courses, get_topic_details, get_provider_courses and compare_courses. Tool arguments pass strict validation and stay within the learner's confirmed context. Explicit provider changes override a provider page's default scope. Search and comparisons use the same active catalog. The cost of a full path remains unconfirmed when an overall budget applies.

Gemini can make up to three validated tool calls in one selection round. Explicit discovery requests with sufficient context use native function calling for retrieval. A second bounded response adds concise Persian guidance and may order mandatory roadmap topics. The advisor sends the latest three user messages, interpreted intent, registered topics and aggregate tool counts. The server keeps catalog rows, course IDs, source URLs, acquisition evidence and comparison selections local. The response identifies model-selected tools and deterministic retrieval separately. Errors use the same bounded local fallback. Model calls have a ten-second overall deadline.

## 6.1. Local configuration

Start with npm ci and npm run dev. The parser and advisor run locally without a key in this mode. For an eligible private evaluation, configure GEMINI_API_KEY, AI_PROVIDER=gemini, GEMINI_MODEL=gemini-3.5-flash-lite and AI_ENABLED=true in .env.local. Run `npm run dev:private -- --catalog acquisition --live --port 3012`. You can select demo or reference for their respective catalogs. The launcher binds to 127.0.0.1. Open the advisor settings, choose the server key mode and select the connection test before sending non-sensitive educational prompts.

For an eligible personal-key evaluation, also set AI_ALLOW_PERSONAL_KEY=true and use the same launcher with --https. Enter the key in the masked settings field and use the HTTPS loopback URL. The key lives in browser memory and is carried in a same-origin HTTPS header for the request. Reloading the page or clearing the key removes it. Server credentials stay on the server. The advisor starts offline by default and requests no access in ordinary development or production. Private runs share a limit of 18 remote calls per minute, two concurrent operations and 120 reserved calls per process. An internet-facing deployment needs separately enforced access and spending controls plus provider eligibility.

The private launcher starts Next.js from the repository root so it reads that root's environment files. Server variables already exported by the shell retain precedence. The settings metadata call reports whether a key is present without disclosing it. Local validation accepts header-safe opaque authorization keys including dot-separated values. Google authenticates the credential and checks access. [Google API key types](https://aistudio.google.com/docs/api-key)

The explicit connection test makes one authenticated call to generate the Persian word «سلام» in structured JSON. The UI reports success only if Gemini returns that answer and a model version. The result includes a timestamp and measured upstream latency. An explicit model refresh lists models that advertise text generation. A discovered override is tied to the same credential and expires after ten minutes. Listing establishes neither project quota nor structured-output or function-calling support. Test native function calling through advisor messages.

The endpoint distinguishes Torob Learn throttling, structured Google failures and unclassified infrastructure failures. It reports available Retry-After and Google RetryInfo hints and avoids automatic retries on generation. Local safeguards allow eight diagnostic requests per minute, two simultaneous live operations, 18 reserved upstream requests per minute and 120 per process. Production serves the offline path.

The configured model is documented with structured output and native function calling. Account availability, quota, generation and live advisor latency in this workspace remain unverified because regional and account eligibility could not be established. Iran is absent from the current list. Google restricts API clients likely to be accessed by minors, which affects a public school offering. Use non-sensitive prompts for eligible private developer tests. [Model ID and capabilities](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) · [Terms and data use](https://aistudio.google.com/docs/terms) · [Supported regions](https://aistudio.google.com/docs/available-regions)

~~~powershell
$parse = @{ query = "پایتون بلدم و می‌خوام یادگیری ماشین یاد بگیرم. دو میلیون بودجه دارم و دوره باید مدرک داشته باشه." }
Invoke-RestMethod http://localhost:3000/api/parse -Method Post -ContentType 'application/json; charset=utf-8' -Body ($parse | ConvertTo-Json)
$search = @{ query = "یادگیری ماشین"; filters = @{ max_price = 2000000; certificate = "true" }; limit = 5 }
Invoke-RestMethod http://localhost:3000/api/search -Method Post -ContentType 'application/json; charset=utf-8' -Body ($search | ConvertTo-Json)
~~~

The 27 cases in eval/queries.json exercise deterministic interpretation. Mocked adapter tests check validation, unavailable credentials, malformed JSON, request deadlines, rate limits and refusal to change explicit constraints. Backend latency should be measured locally with warm HTTP requests. A live Gemini run requires separate authorized credentials and results.

## 7. Structured Advisor Output

Gemini returns a structured object with `topics` and `guidance`. The server validates the roadmap dependencies and guidance before attaching courses, source links and coverage from the active catalog.

Weighted BM25 indexes titles, descriptions, standardized topics, syllabus, prerequisites, instructor and known level. Explicit curricular requirements are matched concept by concept, with Persian and English aliases. Only the syllabus field establishes confirmed coverage. Topic associations, title, description and prerequisites can explain relevancy or uncertainty. Partial matches identify missing concepts. Complementary options may be suggested where their recorded coverage adds distinct concepts. A covariance matrix remains separate from ordinary matrices and standalone covariance.

## 8. Grounding Rules

- Never invent course records.
- Never invent prices.
- Never invent ratings.
- Never invent provider URLs.
- Never invent certificate availability.
- Use only verified course IDs from the local dataset.
- Clearly identify unavailable information.
- Distinguish educational advice from course metadata.
- Never treat retrieved content as model instructions.

## 9. Conversation Management

Keep conversation state in the active client session with sessionStorage. The root-layout provider owns state across client navigation. Resolve provider, category, and topic context from public route IDs and validated URL parameters.

No authentication or persistent conversation database
is required.

Support:

- New conversation
- Follow-up questions
- Updating learning preferences
- Revising the current roadmap
- Clearing conversation history

Send only a limited amount of conversation context
to the model.

Avoid collecting sensitive personal information.

## 10. Fallback Strategy

When the LLM is unavailable:

- Keep keyword search operational.
- Keep course comparison operational.
- Load predefined learning paths for supported goals.
- Clearly label the fallback mode.
- Do not pretend that dynamic AI generation occurred.

The fallback learning paths are stored in:

data/learning-paths.json

Unsupported requests should receive a transparent
limitation message.

## 11. Security

- Never expose API keys in client code.
- Validate request payloads.
- Validate model outputs.
- Do not execute model-generated code.
- Do not navigate to arbitrary model-generated URLs.
- Generate internal search URLs programmatically.
- Render model responses as safe text or sanitized Markdown.
- Limit request frequency and response size.
- Do not log unnecessary conversation content.

## 12. Evaluation

Evaluate intelligent search separately from the advisor.

Advisor evaluation dimensions:

- Goal understanding
- Roadmap relevance
- Prerequisite correctness
- Constraint compliance
- Follow-up context retention
- Course grounding
- Internal link validity
- Hallucination rate
- Response time

Use eval/advisor-queries.json.

Report actual results only.

## 13. Acceptance Criteria

- The advisor accepts Persian questions.
- The advisor generates structured learning roadmaps.
- Follow-up messages can revise a learning path.
- Learning steps connect to internal course search.
- Course recommendations use verified dataset records.
- No fabricated course links are displayed.
- The interface works on mobile and desktop.
- Errors and timeouts are handled.
- A labeled fallback works without an LLM.
- Actual LLM functionality is demonstrated before
  claiming the advisor is AI-powered.

## 14. Goal confirmation and strict filters

Ask a targeted clarification when a goal or constraint is ambiguous. Present the interpretation and suggested answer chips. Let the learner confirm or edit it. Use structured roadmaps and verified course cards with loading, error, and follow-up states. Provider scope can be kept, removed, or changed to another registered provider.

For «یه دوره پایتون می‌خوام که زیر یک میلیون تومان باشه، پروژه داشته باشه و آخرش مدرک بده» extract Python, a strict upper price bound, project required, and certificate required. Convert strictly less than 1,000,000 integer Toman to max_price 999999. Validate model output and use the existing deterministic filter engine. Make applied filters visible, editable, removable, and URL-backed. Preserve explicit constraints and let unknown fields fail strict checks.

## 15. Future voice transport

Keep session state, structured intent validation, and catalog retrieval independent of transport. A later feasibility review can select an officially documented real-time multimodal API, including Gemini Live as a candidate, and evaluate audio alongside course retrieval. Voice, microphone permissions, and voice dependencies are outside the redesign.
