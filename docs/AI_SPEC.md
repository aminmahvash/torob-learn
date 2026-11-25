
# Torob Learn — AI Specification

Version: 2.0

## 0. Current Advisor Preview

The root layout mounts the Learning Advisor above all public routes. The launcher opens a desktop panel or a full-screen mobile view. Session storage keeps the selected predefined path and panel state. Minimize and linked search navigation retain the session. New conversation resets it. Clear conversation removes it. The preview labels its content as predefined and uses internal search links. Live model calls belong to a later phase.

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

## 6. API Design

POST /api/parse

Purpose:

Convert a search query into structured filters.

POST /api/advisor

Purpose:

Generate conversational learning advice and roadmaps.

The advisor endpoint receives:

- Current user message
- Limited conversation history
- Existing learning preferences

Validate all inputs.

Limit input size and conversation history.

Use server-side credentials only.

Apply request timeout and abuse protection.

## 7. Structured Advisor Output

The LLM should return:

{
  "message": "Persian assistant response",
  "goal": "User learning goal",
  "known_skills": [],
  "constraints": {
    "budget_toman": null,
    "available_hours_per_week": null
  },
  "roadmap": [
    {
      "id": "step-1",
      "title": "پایتون",
      "description": "Learn programming fundamentals",
      "topics": ["python"],
      "prerequisites": [],
      "depends_on": [],
      "optional": false,
      "search_query": "آموزش پایتون از صفر"
    }
  ],
  "follow_up_question": null
}

The LLM must not generate provider URLs or course IDs.

The server generates search links using validated search queries.

The retrieval engine attaches verified course records.

If a response is invalid, use a safe fallback
or request a valid structured response.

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
