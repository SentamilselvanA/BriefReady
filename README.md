# BriefReady — Evidence-Verified Project Brief Generator

**BriefReady converts vague, unstructured client requests into a clear, editable, evidence-backed project brief — without ever turning an assumption into a confirmed requirement.**

Clients rarely write perfect briefs. They write WhatsApp messages and emails full of phrases like *“modern”, “quickly”, “user-friendly”, “maybe a blog”*. BriefReady reads such a request and produces a structured brief where **every confirmed item is tied to a verbatim quote from the client's own words**, vague wording is surfaced as questions instead of invented scope, missing decisions are asked about explicitly, and the client can answer those questions in a verified reply loop.

> **Core principle:** never convert an assumption into a confirmed requirement.

- **AI-first extraction** with Groq (`openai/gpt-oss-120b` selected automatically in verification), strict schema validation, and programmatic evidence verification.
- **Truth Guard** downgrades any confirmation whose quote is fabricated, altered, negated, tentative, conditional, or contradictory.
- **Independent deterministic second-pass verification** re-checks every accepted item before anything is shown as confirmed.
- **Fully editable output:** project brief (10 sections), deliverables checklist, and client questions — every edit re-runs Truth Guard.
- **Streamed, staged UX:** the UI shows Sending → Waiting for Groq → Verifying evidence → Second-pass verification → Preparing brief, and renders results only when the complete pipeline finishes.
- **Reliable by design:** if the AI provider is unavailable, a clearly labelled rule-based fallback (with the exact reason) completes the analysis instead — AI output is never simulated.

---

## Table of Contents

1. [Problem & Solution](#problem--solution)
2. [Key Features](#key-features)
3. [Working Model — How BriefReady Works](#working-model--how-briefready-works)
4. [Architecture](#architecture)
5. [Requirement Status Model](#requirement-status-model)
6. [Groq Model Selection](#groq-model-selection)
7. [API Reference](#api-reference)
8. [Technology Stack](#technology-stack)
9. [Project Structure](#project-structure)
10. [Getting Started](#getting-started)
11. [Testing & Evaluation Results](#testing--evaluation-results)
12. [Security & Privacy](#security--privacy)
13. [Deployment](#deployment)

---

## Problem & Solution

**Problem.** Freelancers and agencies receive briefs like *“Build a modern website quickly, should have login and payment, budget around 50k, I will provide photos but not sure about content.”* Turning that into scope safely requires extracting what is actually confirmed, separating vague wishes from commitments, catching exclusions and contradictions, identifying who provides what, and asking about everything else — quote by quote.

**Solution.** BriefReady is a hybrid evidence engine:

1. **Groq semantic extraction** returns candidate requirements with verbatim evidence quotes (strict JSON schema + Zod validation; malformed output is rejected).
2. **Evidence spans are recalculated in code** from the original request — model-supplied offsets are never trusted.
3. **Truth Guard** verifies every item against the original text and its surrounding language.
4. A **deterministic second-pass verifier** independently re-checks evidence support, negation/exclusions, tentative language, vague-as-concrete errors, responsibility assignment, and duplicates.
5. **Missing decisions and client questions** are generated from the verified requirements.
6. The result is presented as an **editable brief + checklist + questions**, with full provenance, and a **client reply loop** that resolves unknowns using verbatim evidence from the client's answers.

## Key Features

### AI-first analysis pipeline (awaited end-to-end)

- Clicking **Analyse Request** validates input, sends it to the backend, and **waits for the real Groq response** before processing continues.
- The backend then runs, in order: Groq extraction → schema validation → evidence recalculation → Truth Guard → second-pass verification → missing-decision/question generation → brief/checklist preparation → final result.
- The frontend consumes the pipeline over **Server-Sent Events** (`POST /api/analyze/stream`): *Sending request to AI → Waiting for Groq response → Verifying evidence → Running second-pass verification → Preparing project brief*. Results render only from the final streamed event — never partial or stale.
- Previous results are cleared when a new analysis starts; the Analyse button is disabled while processing; duplicate submissions are prevented; an older slower request can never overwrite a newer one (abort + sequence guard).

### Evidence verification — Truth Guard

- Every confirmed item must have a **non-empty, exact quote** that is located programmatically in the original request (exact, case-insensitive, or whitespace-normalized matching).
- `[start, end]` offsets are **calculated from the original text**; the request itself is preserved character-for-character and shown with clickable evidence highlights.
- Context checks catch **negation** (“do not”, “without”, “not required”), **tentative language** (“may”, “might”, “considering”, “TBD”, “not sure”), **conditionals** (“if”, “unless”, “depending on”), contrastive clauses, and **contradictions** between confirmed and excluded scope.
- Failed checks **downgrade to `UNCLEAR`** (with `needsReview` and a reason) — items are never silently upgraded, and only verified `CONFIRMED` items enter confirmed brief sections.

### Second-pass verification (deterministic, independent)

Runs after Truth Guard on the AI path and reports actual counts in the UI and in `meta.secondPass`. It checks:

- every confirmed/excluded item has locatable exact evidence;
- the evidence **supports the item's meaning** (meaningful token support);
- negation and exclusions are respected (exclusions need explicit exclusion wording);
- tentative/conditional language is never confirmed;
- **vague wording is never a concrete requirement** (“quickly” as a deadline, “modern” as a confirmed design spec);
- **responsibilities are explicitly assigned** — developer responsibility inferred merely from “I need a website” is downgraded to `UNCLEAR` + `needsReview` (marked inferred), operational roles (faculty, drivers, store operators…) are classified as `user_actor`, never client/developer, and uncertain provision (“I am not sure about the content”) is rewritten as *uncertain ownership*, never as confirmed provision;
- **duplicates are consolidated** (same decision, same/overlapping evidence → kept once);
- unsupported requirements are downgraded — nothing enters the brief unverified.

### Requirement classification

| Status | Meaning |
|---|---|
| `CONFIRMED` | Explicitly stated, verbatim evidence verified at exact offsets, context checked, not contradicted |
| `UNCLEAR` | Vague, tentative, conditional, conflicting, or evidence failed verification |
| `MISSING` | An essential project decision absent from the request |
| `EXCLUDED` | Explicitly stated as *not* required — verified from the exclusion wording itself |

### Missing decisions & client questions

Ten essential decisions are tracked (pages/screens, required features, target users, platform/device, design direction, budget, deadline, content/image responsibility, integrations, definition of completion). Unresolved items become natural, deduplicated questions grouped as **BLOCKING BEFORE START**, **SCOPE-CHANGING**, and **NICE TO SETTLE**, with copy-one/copy-all controls. AI-suggested context-aware questions are merged only when the topic is not already answered by verified scope.

### Editable project brief & checklist

- **Editable Project Brief** with 10 sections (title, objective, confirmed deliverables, confirmed features, confirmed constraints + explicit exclusions, confirmed deadlines, responsibilities, unclear items, missing items, definition of completion) — per-section edit/reset, auto vs. user origin tracked, user edits preserved across re-analysis.
- **Deliverables Checklist**: confirmed deliverables become delivery tasks; unclear/missing items become pending-confirmation tasks; custom tasks, completion state, and user edits are preserved through regeneration.
- **Requirement editing**: change values/classification (including `EXCLUDED`), edit quotes and notes — evidence spans are recalculated and Truth Guard re-runs on every change. Add/delete requirements with timestamped change history.

### Client Reply Loop

- Paste the client's answers to the generated questions; the system matches them to unresolved items with **verbatim reply evidence** (verified against the reply text, never against the original request).
- Previously confirmed and verified excluded scope is preserved; hedged answers stay `UNCLEAR`; explicit exclusions require real exclusion wording; contradictions are flagged; newly introduced concrete scope is added; every change is recorded with timestamp, previous/new status, and reply quote.
- Reply analysis is AI-powered when available and falls back to the deterministic reply processor otherwise — ambiguous answers remain unresolved either way.

### Interpretation Forks

Vague phrases (11 groups: modern, simple, easy/user-friendly, quickly, ASAP/urgent, fast, attractive/sleek, professional, advanced/smart/robust, affordable, open-ended “etc.”) are presented as **possible readings — not client requirements** — with clarification questions and navigation back to the exact evidence in the original request.

### Original Request view

Character-for-character display of the client's message with safe highlighting of confirmed/unclear/excluded evidence spans, click-to-locate from any requirement, and active-evidence tracking.

### Provenance & accurate metadata

Every analysis reports what actually happened:

- `engine` (`ai` / `fallback`), **actual model ID**, `groqCalled`, `aiSucceeded`, **AI extraction duration** and total latency;
- `truthGuard` counts (checked / passed / downgraded) for items actually checked, plus warnings and contradictions;
- `secondPass` (`ran`, mode `deterministic-second-pass`, checked / passed / flagged / downgraded / duplicates removed);
- on fallback: `fallbackUsed`, exact `fallbackReason` code, and per-model `fallbackAttempts` — displayed in the UI as a prominent **RULE-BASED FALLBACK** banner stating that Groq did not produce the result, with a one-click **Retry AI analysis**.

### Reliability & labelled fallback

The deterministic rule engine (extraction, vague-term detection, evidence verification, Truth Guard, missing-decision/question/brief generation) is also the resilience layer. It engages only when Groq is unavailable, times out, rejects credentials, is rate-limited, or returns malformed/empty/schema-invalid output — and the result is always labelled `engine: "fallback"` with the reason, never as AI extraction. The frontend additionally falls back locally if the backend itself is unreachable, with the same honest labelling.

### Export & sharing

Copy or download the Markdown brief (confirmed + excluded + unresolved scope, responsibilities, evidence quotes with coordinates, original request, questions, checklist), copy the checklist, or copy all questions — with clipboard fallback handling.

### Experience details

Responsive layout, light/dark theme, accessible labels and focus states, staged progress with completed/active step states, retry-ready error banners, sample requests for instant demos, and duplicate-submit protection throughout.

### Backend engineering

- Express API with helmet, CORS allowlist (`CLIENT_ORIGIN`), rate limiting, 64 KB body limit, JSON-only input, and 8,000-character request validation.
- **Safe structured logging** for every stage — request received, Groq request started, Groq response received, AI parsing completed, Truth Guard completed, second-pass completed, brief prepared, final result returned, fallback used — logging only lengths, models, durations, and counts. API keys are redacted by the logger and never logged or returned.
- Sanitized error responses: provider payloads, stack traces, and request text are never exposed.

## Working Model — How BriefReady Works

### Analysis sequence

1. User pastes a client request (or loads a sample) and clicks **Analyse Request**.
2. Input is validated (non-empty, ≤ 8,000 characters).
3. The request is sent to the backend; the UI shows *“Sending request to AI”*.
4. The backend calls the configured Groq model and **waits** (*“Waiting for Groq response”*).
5. The AI response is parsed and validated against a strict JSON schema + Zod (*“Verifying evidence”* begins).
6. Evidence quotes are located in the original text; offsets are recalculated programmatically.
7. **Truth Guard** verifies every item (quote match, negation, tentative/conditional context, contradictions, exclusions).
8. The **deterministic second-pass verifier** independently re-checks support, vague-as-concrete, responsibility assignment, and duplicates (*“Running second-pass verification”*).
9. Missing decisions and client questions are generated from the **verified** requirements (*“Preparing project brief”*).
10. The completed analysis (brief, checklist, questions, provenance) is returned as the final streamed event and rendered.
11. The user reviews evidence, edits anything, sends questions to the client, pastes the reply into the **Client Reply Loop**, and exports the final brief.

### Responsibility detection

Actors are classified precisely: `client` (commissions), `developer` (builds), `user_actor` (operational roles such as faculty, teachers, drivers, store operators), `feature_performer` (uses/operates a feature), `asset_owner` (supplies/owns/approves content or assets), `third_party`, and `unknown`. Feature performer, asset owner, and deliverable recipient are tracked separately, and uncertain responsibility stays `UNCLEAR`.

### Demo walkthrough for judges

**Scenario 1 — Classic vague request.** Load *“Build a modern website quickly.”* and analyse. Result: a generic website deliverable is confirmed; *modern* and *quickly* are `UNCLEAR` vague terms with interpretation forks; ten missing decisions (pages, budget, deadline, users, design direction…) become blocking/scope questions. This shows the core promise: enthusiasm is not converted into scope.

**Scenario 2 — Detailed storefront.** Load the *Detailed Storefront* sample. Login, registration, product search, Stripe checkout, 6 pages, $4,500 budget, and the November 15 deadline are `CONFIRMED` with exact quotes; *sleek* and *user-friendly* stay `UNCLEAR`; client-provided photos/copy are recorded as client asset responsibility.

**Scenario 3 — Clinic app & dashboard.** Load the *Clinic App & Dashboard* sample: admin dashboard, mobile app, appointment booking, email notifications, PDF reports, iOS/Android platforms are confirmed as separate deliverables/features, while *fast/scalable/professional/ASAP* remain unclear.

**Scenario 4 — Clothing-store regression request.** Paste:

> I need a modern and attractive website for my online clothing store. The website should have user registration, login, product listings, a shopping cart and online payment. It should work smoothly on mobile phones and desktops. I want the website completed as quickly as possible. I will provide the product images, but I am not sure about the content. My budget is around ₹50,000.

Verified live output (Groq `openai/gpt-oss-120b`):

- **CONFIRMED:** online clothing store website · user registration · login · product listings · shopping cart · online payment · mobile and desktop support · approximate budget ₹50,000 · client will provide product images
- **UNCLEAR:** modern design · attractive design · “as quickly as possible” · *“Uncertain ownership/provision: website content”* (needs review — uncertainty is never rewritten as a promise to provide content)
- **MISSING:** number of pages · target users · design references/direction · actual deadline · remaining content ownership · required integrations · definition of completion

**Scenario 5 — Edit and verify.** Click any requirement to locate its highlighted evidence in the Original Request. Edit a value or reclassify it — spans recalculate and Truth Guard re-runs instantly. Delete/add requirements and watch the brief and checklist regenerate while preserving your custom tasks and edits.

**Scenario 6 — Client reply loop.** In the *Client Reply Loop* tab, paste a reply such as *“We need 5 pages and we will provide copy and photos.”* and process it: matching missing decisions resolve with verbatim reply quotes, hedged answers stay unresolved with notes, previously confirmed scope is untouched, and the change history records every transition.

**Scenario 7 — Export.** Copy or download the Markdown brief from Export Controls — a complete, evidence-backed document ready to send to the client.

## Architecture

```text
Browser (React 19 + Vite)
   │  POST /api/analyze/stream     { text }        SSE stage events → final result
   │  POST /api/analyze            { text }        same pipeline, single JSON response
   │  POST /api/analyze/reply      { replyText, requirements }
   ▼
Express backend (backend/)
   │  rate limit → CORS → helmet → 64 KB body → input validation
   ▼
AI-first analyzer (backend/services/requirementAnalyzer.js)
   │
   ├── Groq strict structured outputs        AI semantic extraction (primary engine)
   ├── Zod schema validation                 malformed AI output rejected
   ├── Evidence recalculation                exact [start, end] from original text
   ├── Truth Guard                           quote + negation/tentative/conditional checks
   ├── Second-pass verifier                  deterministic, independent re-check
   ├── Missing decisions & questions         from verified requirements
   └── Brief / checklist / questions         generated from verified requirements
   │
   ▼  meta: engine, model, groqCalled, aiDurationMs, truthGuard, secondPass, latencyMs
Frontend renders staged progress + provenance; labelled rule-based fallback
only when the AI path cannot complete.
```

**AI instructions.** The server treats client content strictly as untrusted data. The model is instructed to extract only explicitly supported items, quote verbatim contiguous evidence, preserve uncertainty and approximations, separate distinct items, classify `CONFIRMED / UNCLEAR / MISSING / EXCLUDED`, classify actors accurately (including explicit-only developer responsibility and uncertain content ownership), avoid invented scope and duplicates, flag contradictions, and return only schema-valid output.

## Groq Model Selection

Model handling is centralized in `backend/services/groqModels.js` — model IDs are never scattered through prompts or UI code.

- **Discovery:** authenticated server-side `GET https://api.groq.com/openai/v1/models`; the key is sent only in the `Authorization` header and is never returned or logged.
- **Eligibility:** only model IDs actually returned for the configured key are used; non-production, unavailable, deprecated, or invented IDs are excluded.
- **Preference order:** `openai/gpt-oss-120b` → `llama-3.3-70b-versatile` → `openai/gpt-oss-20b` → `llama-3.1-8b-instant`, then other eligible production models. `GROQ_MODEL` / `GROQ_FALLBACK_MODEL` can pin specific verified IDs (`auto` enables automatic selection).
- **Bounded fallback:** attempts advance to the next eligible model only for model-specific problems (unavailable model, schema incompatibility, malformed output, transient/timeout failures). Authentication, billing, quota, and rate-limit failures stop immediately with their exact reason codes — no silent model-hopping and no infinite retries.
- **Reporting:** `meta.model` is the model that actually answered; `meta.fallbackAttempts` records safe per-model outcomes; `npm run backend:check` prints discovery, selection reason, latency, and validation results.

## API Reference

Base URL: backend origin (`PORT`, default `5000`). The frontend calls it via `VITE_API_BASE_URL` (or the Vite `/api` proxy when blank).

### `GET /api/health`

Returns `{ status, aiConfigured, primaryModel, fallbackModel, verificationMode, aiSecondPass, timestamp }`. Never returns secrets.

### `POST /api/analyze`

Request: `{ "text": "..." }` (non-empty, max 8,000 characters). Response includes `originalRequest`, `requirements`, `truthGuardWarnings`, `truthGuardStats`, `contradictions`, `aiQuestions`, `brief`, `questions`, `checklist`, and `meta`:

```json
{
  "engine": "ai",
  "model": "openai/gpt-oss-120b",
  "groqCalled": true,
  "aiSucceeded": true,
  "aiDurationMs": 6272,
  "fallbackUsed": false,
  "fallbackReason": null,
  "fallbackAttempts": [],
  "truthGuard": { "checked": 9, "passed": 9, "downgraded": 0, "needsReview": 0 },
  "secondPass": { "ran": true, "mode": "deterministic-second-pass", "checked": 9, "passed": 9, "flagged": 1, "downgraded": 0, "duplicatesRemoved": 0 },
  "aiSecondPass": false,
  "latencyMs": 6304
}
```

When AI cannot complete, the same shape is returned with `engine: "fallback"`, `fallbackUsed: true`, and `fallbackReason` one of `AI_NOT_CONFIGURED`, `AI_AUTH_ERROR`, `AI_RATE_LIMITED`, `AI_TIMEOUT`, `AI_PROVIDER_UNAVAILABLE`, `AI_MODEL_UNAVAILABLE`, `AI_MODEL_INCOMPATIBLE`, `AI_BILLING_ERROR`, `AI_INSUFFICIENT_QUOTA`, `AI_MALFORMED_RESPONSE`, `AI_SCHEMA_MISMATCH`. Requirement items carry `id, type, subType, value, status, classification, quote, start, end, replyQuote, origin, source, explanation, evidenceContext, verification, verified, needsReview`, Truth Guard fields, actor/responsibility fields, and question/decision keys.

### `POST /api/analyze/stream`

Same pipeline over Server-Sent Events. Stage events in order — `request_received → groq_started → groq_response_received → ai_parsed → truth_guard_completed → second_pass_completed → brief_prepared` (or `fallback_started` with `reason`) — followed by `{ type: "final", result: <analysis> }`. This powers the staged progress UI; the returned `result` is identical in shape to `POST /api/analyze`.

### `POST /api/analyze/reply`

Request: `{ replyText, requirements }`. Returns `{ updatedRequirements, updates, ambiguousNotes, meta }`. Reply evidence is verified verbatim against the reply text; confirmed/excluded scope is preserved.

### Errors

`{ error: { code, message } }` with sanitized messages — provider payloads, stack traces, client text, and secrets are never returned or logged.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, Tailwind CSS 4, Lucide icons |
| Backend | Node.js 20+, Express 4, helmet, cors, express-rate-limit, dotenv |
| AI | Groq API — strict JSON-schema structured outputs (`openai/gpt-oss-120b` selected in verification), automatic model discovery |
| Validation | Zod schemas (AI output + reply), custom request validators |
| Testing | Vitest + React Testing Library + jsdom (frontend), Vitest + Supertest (backend, provider mocked) |
| Evaluation | Hand-labelled 27-case deterministic dataset (`evaluation/`) |

## Project Structure

```text
backend/
  server.js  app.js  config.js
  routes/analyzeRoutes.js
  controllers/analyzeController.js
  services/
    groqService.js  groqModels.js  groqErrors.js
    requirementAnalyzer.js  requirementVerifier.js  replyAnalyzer.js
  validators/  utils/  scripts/check-groq.mjs
  tests/ (api, aiPipeline, groqModels, groqService — 34 tests)
src/
  App.jsx  main.jsx  index.css
  services/ (analyzeRequest, apiClient, briefGenerator, evidenceVerifier,
             missingDecisionDetector, questionGenerator, replyProcessor,
             requirementExtractor, truthGuard, vagueWordDetector)
  components/ (RequestInput, OriginalRequest, RequirementCard, AnalysisDashboard,
               AnalysisProvenance, AnalysisLoading, InterpretationForks, ProjectBrief,
               DeliverablesChecklist, ClientQuestions, ReplyLoop, ExportControls,
               Header, Hero, Footer, statusStyles)
  data/ (sampleRequests, vagueTerms, decisionChecklist)
  utils/ (exportUtils, textUtils)
  tests/ (12 files, 58 tests)
evaluation/ (dataset.js, evaluate.mjs, results-deterministic.json)
.env.example        backend/.env.example
```

## Getting Started

**Prerequisites:** Node.js 20+ and a Groq API key (for the AI pipeline; the app also runs fully on the local rule engine).

```bash
npm install
npm --prefix backend install
```

**Backend environment** — copy `backend/.env.example` to `backend/.env`:

```bash
GROQ_API_KEY=your_groq_api_key_here
PORT=5000
GROQ_MODEL=openai/gpt-oss-120b
GROQ_FALLBACK_MODEL=openai/gpt-oss-20b
CLIENT_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
GROQ_TIMEOUT_MS=25000
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=30
ENABLE_AI_VERIFIER=false
```

**Frontend environment** — copy `.env.example` to `.env` in the project root:

```bash
VITE_API_BASE_URL=http://localhost:5000
```

With this set, the browser contacts the backend directly (origin only — no trailing slash, no `/api` suffix; the client appends the paths). Leave it empty to use the Vite `/api` proxy to `localhost:5000` instead. Only this public URL reaches the browser — provider keys exist solely on the server. Restart `npm run dev` after changing `.env`.

**Run (two terminals):**

```bash
npm run backend     # Express + Groq on :5000
npm run dev         # Vite on :5173
```

Then open `http://localhost:5173`, load a sample, and click **Analyse Request**.

**Frontend-only mode:** `npm run dev` alone still provides the complete deterministic analysis experience locally.

**Useful commands:**

| Command | Purpose |
|---|---|
| `npm run dev` / `npm run build` / `npm run preview` | Frontend dev server / production build / preview |
| `npm run backend` / `npm run backend:start` | Backend dev (nodemon) / production start |
| `npm run backend:check` | Live Groq smoke test: model discovery, selection, schema validation |
| `npm run test:run` | Frontend test suite |
| `npm run backend:test` | Backend test suite |
| `npm run eval` | Deterministic evaluation over the 27-case dataset |

## Testing & Evaluation Results

Measured on 2026-12-09:

| Suite | Result |
|---|---|
| Frontend tests (12 files) | **58 passed** |
| Backend tests (4 files) | **34 passed** |
| Combined | **92 passed** |
| Production build | **Successful** (`dist/`) |

Coverage highlights: Groq delay/timeout/auth-error/invalid-JSON/empty-response handling; AI-first pipeline stage ordering with no rule-based merging; fallback labelling with exact reasons; streaming stage events and final-result integrity; loading-until-final UI behaviour, stale-result clearing, duplicate-submit prevention, and older-request overwrite protection; second-pass execution and downgrade counts; fabricated-evidence rejection; negation/exclusions; tentative language; responsibility and asset-ownership semantics; duplicate consolidation; the clothing-store classification regression; reply verification and provenance; and all three built-in sample requests.

**Deterministic evaluation** (`npm run eval`, 27 hand-reviewed cases, `evaluation/results-deterministic.json`):

| Metric | Value |
|---|---|
| precision | **0.9032** |
| recall | **1.0000** |
| classificationAccuracy | **1.0000** |
| evidenceAccuracy | **1.0000** |
| unsupportedConfirmationRate | **0.0000** |
| unlabelledConfirmationRate | 0.0968 |
| scorablePrecision | 0.2101 |

Precision is measured against targeted hand-labelled CONFIRMED expectations (correct-but-unlabelled confirmations are reported separately as `unlabelledConfirmationRate`, per `evaluation/README.md`).

**Live Groq verification (2026-12-09):** the Models API returned 11 eligible models for the configured key; automatic selection chose `openai/gpt-oss-120b`; structured completions passed strict schema validation; and end-to-end live analyze/stream runs on the clothing-store regression request produced the correct classifications and metadata described in the demo above.

## Security & Privacy

- **Server-only secrets:** `GROQ_API_KEY` lives solely in `backend/.env` (git-ignored) and is sent only to Groq as an `Authorization` header. Frontend code reads only the public `VITE_API_BASE_URL`.
- **Hardened API:** helmet headers, CORS allowlist from `CLIENT_ORIGIN` (no wildcard in production), per-IP rate limiting, 64 KB JSON body limit, 8,000-character input limit, JSON-only handling, and plain-text rendering (client text is never executed as HTML/JS).
- **Prompt-injection resistance:** client requests are treated as untrusted data; outputs must pass strict JSON-schema + Zod validation, and fabricated evidence is rejected by Truth Guard regardless of model output.
- **Safe logging & errors:** stage logs contain only lengths, models, durations, and counts (keys redacted automatically); error responses are sanitized with stable codes and no provider payloads, stack traces, or request text.
- **Data handling:** no database and no request persistence — workspace state lives in browser memory for the session (only the light/dark theme preference uses `localStorage`). **Provider disclosure:** when AI analysis runs, request text is sent securely to the configured AI provider through this app's server, subject to that provider's own processing policies; the local rule-based engine runs entirely in the browser/server without sending text to an AI provider.

## Deployment

Recommended: **Vercel** (frontend) + **Render** (backend); Netlify, Railway, and Fly work equally well.

**Frontend (Vercel / Netlify)**

- Build command `npm run build`; output directory `dist`.
- Environment: `VITE_API_BASE_URL=https://your-backend-url`.
- Serve `dist/index.html` with SPA fallback.

**Backend (Render / Railway / Fly)**

- Root directory `backend`; start command `node server.js`.
- Environment: `GROQ_API_KEY`, `GROQ_MODEL=auto` (or a verified pin), `GROQ_FALLBACK_MODEL=auto`, `CLIENT_ORIGIN=https://your-frontend-url`, `PORT` (platform-injected or `5000`), `NODE_ENV=production`, plus timeout/rate-limit settings as needed.
- Health check: `GET /api/health`; verify `POST /api/analyze`, `POST /api/analyze/stream`, `POST /api/analyze/reply`, and `npm run backend:check` after deployment.

---

*BriefReady — evidence-verified requirement analysis: AI extraction you can audit, quote by quote.*
