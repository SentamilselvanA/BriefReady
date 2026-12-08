# BriefReady — Evidence-Verified Requirement Analysis

**BriefReady** converts vague, unstructured client project requests into a clear, editable, evidence-backed project brief. It combines a strong deterministic rule-based engine with **Groq-powered semantic extraction**, strict schema validation, independently recalculated evidence spans, a hardened **Truth Guard**, reconciliation, second-pass verification, context-aware missing-decision analysis, and a verified client reply loop.

> **Core principle:** never convert an assumption into a confirmed requirement.

---

## 1. Architecture

```text
Browser (React 19 + Vite)
   │  POST /api/analyze            { text }
   │  POST /api/analyze/reply      { replyText, requirements }
   ▼
Express backend (backend/)
   │  rate limit → CORS → helmet → 64 KB body → input validation
   ▼
Hybrid analyzer (backend/services/requirementAnalyzer.js)
   │
   ├── Groq strict structured outputs      (AI semantic extraction)
   ├── Zod schema validation               (reject malformed AI output)
   ├── Programmatic evidence recalculation (exact [start, end] in original text)
   ├── Truth Guard v2                      (quote + negation/tentative/conditional/contradiction checks)
   ├── Deterministic extraction baseline   (src/services/requirementExtractor.js + vagueWordDetector.js)
   ├── Reconciliation & deduplication      (AI + rules merged; distinct items preserved)
   ├── Second-pass verifier                (backend/services/requirementVerifier.js, deterministic)
   ├── Missing-decision analysis           (rules + AI context-aware suggestions)
   ├── Brief / checklist / questions       (src/services/* shared with fallback)
   │
   ▼  meta: engine, model, verification, contradictions, fallbackReason, latencyMs
Frontend renders provenance; falls back locally to the rule-based engine.
```

**The deterministic pipeline is always available.** Whether the backend is down, `GROQ_API_KEY` is missing, the provider returns an error, times out, hits a rate limit, returns malformed JSON, or its output fails schema validation, BriefReady returns honest `engine: "fallback"` results and runs Truth Guard on the rule-based output. The frontend also falls back to `analyzeClientRequest()` if the backend cannot be reached. A fallback result is never reported as AI output.

### Status model
Every requirement is classified as one of:

- `CONFIRMED` — explicitly stated; verbatim evidence quote verified at integer `[start, end]`; surrounding context checked (not negated / tentative / conditional); not contradicted.
- `UNCLEAR` — vague, ambiguous, incomplete, tentative, conditional, conflicting, or failed evidence verification. **A confirmation is downgraded here, never silently upgraded.**
- `MISSING` — an essential project decision absent from the request.
- `EXCLUDED` — something the client explicitly said is **not** required / must not be built; the exclusion wording itself is verified. Exclusions are surfaced in constraints, not as confirmed features.

### Truth Guard
`src/services/truthGuard.js` + `src/services/evidenceVerifier.js`:

1. Verbatim quote must exist in the original request (exact, case-insensitive, or whitespace-normalized). Fabricated, altered, or insufficient evidence is rejected.
2. `[start, end]` coordinates are **calculated in code from the original text**; model-provided offsets are never trusted.
3. Context checks: negation (`do not`, `no`, `without`, `exclude`, `not required`, `won't`, …), tentative modality (`may`, `might`, `could`, `considering`, `not finalised`, `TBD`, …), conditionals (`if`, `unless`, `depending on`, `subject to`, …), contrastive clause boundaries, contradictions, and explicit exclusions.
4. `CONFIRMED` items that fail any check are downgraded to `UNCLEAR`. Confirmed + exclusion contradictions become `UNCLEAR` with a contradiction record. `UNCLEAR` items are never auto-upgraded.
5. Only verified `CONFIRMED` items enter confirmed brief sections. `EXCLUDED` items are recorded separately.

### Second pass
`backend/services/requirementVerifier.js` independently re-checks accepted items (evidence locatability, language context, exclusion language, duplicates, responsibility actor classification, contradictions), can reject/downgrade items, and flags `needsReview`. `meta.aiSecondPass` is `false` unless an AI verifier actually ran; the UI states which verification ran. **No accuracy claim is made beyond measured test/eval output.**

### Responsibility detection
Actors are classified as `client`, `developer`, `user_actor`, `feature_performer`, `asset_owner`, `third_party`, or `unknown`. The client commissions work; the developer builds it; `feature_performer` is who uses or operates a feature; `asset_owner` is who supplies, owns, or approves content, assets, or data. The person who receives a deliverable is not automatically the feature performer or asset owner. Operational roles (faculty, teachers, staff, admins, drivers, delivery partners, restaurant/store operators, students in their operational role, etc.) are `user_actor`, **not** automatically the client or developer. Feature performer, asset owner, and deliverable recipient are tracked separately. Uncertain responsibility stays `UNCLEAR`.

### Questions
Missing decisions + unresolved items are converted into deduplicated natural questions grouped as `BLOCKING BEFORE START` (API key `BLOCKING`), `SCOPE-CHANGING`, `NICE TO SETTLE`. AI context-aware questions are merged only when they are not already answered and do not duplicate existing questions.

### Client Reply Loop
- Original request is preserved verbatim; it is never overwritten.
- Previously confirmed and verified `EXCLUDED` items are not silently overwritten; `UNCLEAR` / `MISSING` items can be resolved. Corrections to confirmed/excluded scope require explicit human editing.
- Reply evidence must be quoted verbatim **from the reply**, not the original request.
- Hedged answers remain `UNCLEAR`. Explicit exclusions require real exclusion wording. Newly introduced concrete scope is added as reply-loop items.
- Original-request evidence and reply evidence are shown separately.
- Every change appends a timestamped record (`field`, `previousStatus`, `newStatus`, `replyQuote`, `timestamp`, …).
- AI reply analysis falls back to `replyProcessor.js` if the provider is unavailable; ambiguous answers are kept unresolved.

---

## 2. Automatic Groq model detection + selection
- **Centralized configuration:** `backend/services/groqModels.js`. Runtime code reads `GROQ_MODEL`, `GROQ_FALLBACK_MODEL`, `GROQ_API_KEY`, and shared preferences from here; model IDs are not scattered across BriefReady prompts/components.
- **Models API:** authenticated server-side `GET https://api.groq.com/openai/v1/models`; secrets are sent only in `Authorization`, never returned/logged/exposed.
- **Defaults:** `GROQ_MODEL=auto`, `GROQ_FALLBACK_MODEL=auto`. `GROQ_MODEL=openai/gpt-oss-120b` (or another returned production model ID) can explicitly pin a model; it is still checked against the returned list. Unavailable pins are not selected.
- **Verified availability:** only model IDs actually returned for the authenticated key are eligible. Inactive, disabled, unavailable, archived, deleted, internal, deprecated/decommissioned, invented, preview/experimental IDs are excluded. **Production** models are preferred.
- **Preferred priority:**  
  1. `openai/gpt-oss-120b`  
  2. `llama-3.3-70b-versatile`  
  3. `openai/gpt-oss-20b`  
  4. `llama-3.1-8b-instant`
- **Ordered fallback:** first verified preferred production model; then lower-priority verified preferred production; then other eligible production. A verified explicitly configured pin/fallback is tried first. If no preferred model is returned, the next available verified production model can be selected. No model name is invented.
- **Attempts are bounded.** Advance to next eligible model for model-not-found / model-unavailable, model-specific incompatibility (including unsupported strict JSON schema, invalid/empty/malformed model output, schema mismatch), transient provider error, timeout, or model-specific provider rejection. Do **not** silently switch on `AI_AUTH_ERROR`, `AI_BILLING_ERROR`, `AI_INSUFFICIENT_QUOTA`, `AI_RATE_LIMITED`, authentication failure, billing/payment problem, insufficient quota, or provider-wide abort. Generic provider-wide outage may try another verified model. No infinite retries.
- **Rate limits:** return `AI_RATE_LIMITED`, use deterministic fallback, retry shortly; no immediate model-hopping on generic 429. **Insufficient quota/billing:** separate safe `AI_INSUFFICIENT_QUOTA` / `AI_BILLING_ERROR`, no model switch. **Auth:** `AI_AUTH_ERROR`, no model switch. **Timeouts:** bounded per-model attempts; no retry loop.
- **Actual selection reporting:** successful `meta.model`, `meta.fallbackAttempts`, and `npm run check:groq` print selected/fallback model IDs, verified preferred list, full safe model list, latency, attempts, reason, schema-validation result. No accuracy number is invented.
- **Rationale:** highest-priority verified production model has strongest reasoning for requirements, actors, negation, uncertainty, contradictions, scope; faster/lower-priority verified models reduce cost/latency or recover model-specific failure. BriefReady remains hybrid, not replacement. Exact evidence, contradiction checks, schema checks, reconciliation, verification, human editing remain. Live accuracy cannot be claimed without `GROQ_API_KEY`; repo numbers are deterministic baseline.

### Required BriefReady compatibility
Automatic selection does not change `SYSTEM_PROMPT`, `REPLY_SYSTEM_PROMPT`, project request handling, original wording preservation, strict Groq + Zod schemas, or outputs. Compatibility checks include requirement extraction; confirmed/unclear/missing/excluded; evidence verbatim `[start,end]`; missing information; contradictions/ambiguity; actor responsibility; deliverables checklist; client clarification questions; reply analysis; required fields; no extra fields; schema mismatch retry/fallback. `check-groq` runs a real request when `GROQ_API_KEY` exists; unit tests verify retry and rejection logic with mocks; **live test cannot run while key is absent**.

---

## 3. API (backend on `PORT`, default `5000`)

### `GET /api/health`
Returns `{ status, aiConfigured, primaryModel, fallbackModel, verificationMode, aiSecondPass, timestamp }`. Never returns secrets.

### `POST /api/analyze`
Request: `{ "text": "..." }` (non-empty; **8,000 character** limit).
Response:
```json
{
  "originalRequest": "...",
  "requirements": [],
  "truthGuardWarnings": [],
  "truthGuardStats": { "checked": 0, "passed": 0, "downgraded": 0, "needsReview": 0 },
  "contradictions": [],
  "aiQuestions": [],
  "brief": {},
  "questions": { "BLOCKING": [], "SCOPE-CHANGING": [], "NICE TO SETTLE": [], "total": 0 },
  "checklist": [],
  "meta": {
    "engine": "ai",
    "model": "actual-selected-production-model-id",
    "aiAttempted": true,
    "aiSucceeded": true,
    "fallbackReason": null,
    "verification": { "mode": "deterministic-second-pass" },
    "aiSecondPass": false,
    "latencyMs": 0,
    "generatedAt": "ISO-8601"
  }
}
```
When AI is unavailable, `meta.engine="fallback"`, `meta.aiSucceeded=false`, `meta.fallbackReason="<code>"`, and `meta.verification.mode="deterministic"`. `fallbackReason` codes include `AI_NOT_CONFIGURED`, `AI_AUTH_ERROR`, `AI_RATE_LIMITED`, `AI_TIMEOUT`, `AI_PROVIDER_UNAVAILABLE`, `AI_MODEL_UNAVAILABLE`, `AI_MODEL_INCOMPATIBLE`, `AI_BILLING_ERROR`, `AI_INSUFFICIENT_QUOTA`, `AI_MALFORMED_RESPONSE`, `AI_SCHEMA_MISMATCH`, `NETWORK_ERROR`, `CLIENT_TIMEOUT`. `fallbackAttempts` contains safe per-model `{ model, code, failureKind }` attempts; no provider payloads or keys.

### `POST /api/analyze/reply`
Request: `{ replyText, requirements }`. Returns `{ updatedRequirements, updates, ambiguousNotes, meta }`. `replyText` is checked against `MAX_REQUEST_LENGTH`. Reply evidence is verified against `replyText`, never treated as a quote from `originalRequest`.

### Errors
`{ error: { code, message } }`. Messages are sanitized; provider payloads, stack traces, client request text, and secrets are not returned or logged. Analysis failures fall back rather than failing silently.

---

## 4. Local development

**Prerequisites:** Node.js 20+.

```bash
npm install
npm --prefix backend install
```

**Frontend only** (rule-based fallback):
```bash
npm run dev                      # Vite on :5173
```

**Full hybrid mode:**
```bash
cp backend/.env.example backend/.env
# edit backend/.env → set GROQ_API_KEY=your_real_key   (never commit it)
cp .env.example .env.local       # optional frontend; VITE_API_BASE_URL blank uses Vite proxy
```
Two terminals:
```bash
npm run backend                  # Express + Groq on :5000
npm run dev                      # Vite on :5173; /api proxied to :5000
```

**Environment**

`backend/.env`
```bash
GROQ_API_KEY=your_groq_api_key_here
PORT=5000
GROQ_MODEL=auto
GROQ_FALLBACK_MODEL=auto
# Preferred order: openai/gpt-oss-120b → llama-3.3-70b-versatile
# → openai/gpt-oss-20b → llama-3.1-8b-instant. Set `GROQ_MODEL` to a verified
# returned model ID to pin it instead of automatic selection.
CLIENT_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
GROQ_TIMEOUT_MS=25000
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=30
ENABLE_AI_VERIFIER=false
```

`.env.local` (frontend, production `.env` in host dashboard)
```bash
VITE_API_BASE_URL=https://your-backend-url   # blank + Vite proxy in development
```
No provider API key is ever read by, embedded in, or exposed to frontend code. Only `VITE_API_BASE_URL` reaches the browser.

**Live smoke test** (requires your key; not run without it):
```bash
npm run backend:check      # or: cd backend && npm run check:groq
```

---

## 5. Tests

```bash
npm run test:run          # frontend: Vitest + React + jsdom
npm run backend:test      # backend: Vitest + Supertest (Groq calls mocked)
npm run eval              # hand-labelled evaluation dataset
npm run build             # production build into dist/
```

### Measured results in this checkout
- **Frontend:** 10 test files, **44 tests, all passing** (`npm run test:run`); backend tests are excluded from the root runner.
- **Backend:** 3 test files, **21 tests, all passing** (`npm --prefix backend test`); provider calls are mocked; no live key was available in this checkout.
- **Combined:** **65 tests, all passing**.
- **Production build:** `npm run build` — **successful**, output `dist/`.
- **Evaluation:** `evaluation/results-deterministic.json` — 27 hand-reviewed cases; run `npm run eval`. Measured deterministic metrics:
  - `precision` **0.9180** (CONFIRMED output matching hand-labelled CONFIRMED expectations; expectations are targeted, not exhaustive)
  - `recall` **1.0000**
  - `classificationAccuracy` **1.0000**
  - `evidenceAccuracy` **1.0000**
  - `unsupportedConfirmationRate` **0.0000**
  - `unlabelledConfirmationRate` **0.0819** (reported separately; unlabelled correct extras cannot be scored without exhaustive labelling)
  - `scorablePrecision` **0.2101** (informational; targeted labels penalize correctly extracted extras)
- **AI-mode eval / live Groq:** **not run** — no `GROQ_API_KEY`. No AI accuracy number is claimed.
- Regression coverage includes the three required samples, strengthened Truth Guard contexts, fabricated evidence rejection, tentative / negated / conditional / contradictory cases, explicit `EXCLUDED`, actor responsibility, schema validation, fallback, auth/rate-limit/timeout/malformed/schema backend cases (mocked), reply verification, and provenance. Plus 27 hand-reviewed evaluation cases.

### Evaluation dataset
`evaluation/dataset.js`. Metric definitions are documented in `evaluation/README.md`.

---

## 6. Security & privacy
- API key `GROQ_API_KEY` is **server-side only**. `.env`, `.env.*`, `backend/.env*`, `*.local` are git-ignored; `.env.example` contains no real key.
- No provider key, token, secret, or key header is returned in responses; error output is sanitized; no request body logging.
- Strict Groq JSON Schema + Zod validation; fabricated evidence rejected; model output cannot inject instructions; the client request itself is treated as untrusted data, not instructions.
- Input length limit (8,000); body limit 64 KB; JSON only; HTML/JS in user text is rendered as plain text, never executed.
- Helmet security headers; CORS allowlist (`CLIENT_ORIGIN`); no wildcard in production; rate limiting; provider timeout + cancellation; safe error mapping; no database; no request persistence in BriefReady.

**Provider processing disclosure:** when AI analysis is available, request text is sent securely to the configured AI provider through this app's server. Rule-based fallback can run without sending anything. API credentials stay on the server. BriefReady does not persist requests in a database. Processing by the AI provider is subject to **that provider's own retention and processing policies**; no claim of zero provider retention is made.

---

## 7. Deployment
Recommended: **Vercel** (frontend) + **Render** (backend); Netlify + Railway/Fly also work.

**Frontend (Vercel / Netlify)**
- Build command `npm run build`; output `dist`.
- Env: `VITE_API_BASE_URL=https://your-backend-url`.
- Serve `dist/index.html` for SPA fallback.

**Backend (Render / Railway / Fly)**
- Root directory `backend`; start `node server.js`.
- Env:
```bash
GROQ_API_KEY=...
GROQ_MODEL=auto
GROQ_FALLBACK_MODEL=auto
# Preferred order: openai/gpt-oss-120b → llama-3.3-70b-versatile
# → openai/gpt-oss-20b → llama-3.1-8b-instant. Set `GROQ_MODEL` to a verified
# returned model ID to pin it instead of automatic selection.
CLIENT_ORIGIN=https://your-frontend-url
PORT=5000                # Render/Fly/Railway may inject PORT
NODE_ENV=production
```
- Health check `GET /api/health`.
- Verify `GET /api/health`, `POST /api/analyze`, `POST /api/analyze/reply`, `npm run check:groq`, rate limiting, CORS allowlist, timeouts, malformed provider output, provider down, and **fallback**. Keep `ENABLE_AI_VERIFIER=false` for cost/latency unless a second AI verifier has actually been implemented and evaluated.

---

## 8. Failure-handling matrix
| Failure | Behavior |
|---|---|
| Missing / invalid key | `AI_NOT_CONFIGURED` or `AI_AUTH_ERROR`; rule-based fallback + honest notice |
| Rate limit | `AI_RATE_LIMITED`; deterministic fallback; no immediate model hopping on generic 429; retry shortly. Per-model rate limits require explicit backoff, not infinite retries. |
| Timeout / aborted | `AI_TIMEOUT`; fallback; per-request cancellation |
| Provider outage / network | `AI_PROVIDER_UNAVAILABLE`; fallback; local frontend fallback if backend down |
| Malformed JSON | `AI_MALFORMED_RESPONSE`; AI output rejected; fallback |
| Schema mismatch | `AI_SCHEMA_MISMATCH`; AI output rejected; fallback |
| Empty response | `AI_MALFORMED_RESPONSE`; fallback |
| Fabricated / altered / insufficient evidence | `UNCLEAR`, `needsReview`, Truth Guard warning; **not** confirmed |
| Tentative `CONFIRMED` | Downgrade `UNCLEAR`, preserve tentative wording |
| Conditional `CONFIRMED` | Downgrade `UNCLEAR` until scope is confirmed |
| Negated scope marked confirmed | Downgrade `UNCLEAR`, or `EXCLUDED` only when explicit exclusion itself verifies |
| Confirmed + excluded contradiction | `UNCLEAR` + contradiction; human decision required |
| Unclear responsibility actor | Actor reclassified (`user_actor` vs `client` vs `developer`) or left `UNCLEAR`, `needsReview` |
| Reply quote not in reply | Answer rejected / `UNCLEAR`, ambiguous note; nothing invented |
| Backend unreachable | Frontend deterministic `analyzeClientRequest`; honest fallback provenance |
| Oversized / malformed input | 400 validation error; original analysis unaffected |

---

## 9. Known limitations
- The rule-based fallback uses conservative English keyword/regex rules; domain-specific phrasing may need human editing or added rules. The AI layer improves semantic recall only when configured, and **its real accuracy on your data has not been measured without `GROQ_API_KEY`**.
- Truth Guard verifies *evidence*, negation, tentative/conditional/contradictory context, and internal contradictions; it cannot verify that a confirmed sentence is the *correct interpretation* of every ambiguous sentence. Human review remains required. `needsReview` flags are advisory.
- Contradiction detection is conservative; paraphrased conflicts or contradictions across widely separated sentences may need human review.
- All workspace state lives in browser memory for the current session; only light/dark theme uses `localStorage`. No server-side storage or multi-user history.
- No OCR, file upload, URL fetching, voice input, or non-English guarantees. Max request length 8,000 characters.
- AI output quality depends on model availability, provider latency, rate limits, and instruction-following; strict schema + Truth Guard protect integrity, not necessarily complete recall.
- `scorablePrecision` in evaluation can under-count correctly extracted extras because expectations are targeted rather than exhaustive; `precision`, `recall`, etc. are measured only against this dataset, not a universal benchmark.

---

## 10. Manual actions
1. **Provide `GROQ_API_KEY`.** Create `backend/.env` (git-ignored); set `GROQ_API_KEY`, leave `PORT=5000`, `GROQ_MODEL`, `GROQ_FALLBACK_MODEL`. Get the key from your Groq account; **never paste it into source, README, logs, or chat**.
2. Run `npm run check:groq` from `backend/`, then `npm run backend` + `npm run dev`, test `/api/health`, analyze a sample, test reply loop, run `npm run test:run`, `npm run backend:test`, `npm run build`, and `npm run eval`.
3. Run AI-mode evaluation separately (see `evaluation/README.md`) once a key exists; report measured numbers only.
4. Choose deployment target; set `CLIENT_ORIGIN`, `VITE_API_BASE_URL`, `PORT`, `NODE_ENV`. Confirm provider retention policy for your use case. Confirm rate limits, monitoring, and backups appropriate for your deployment.

---

## Folder structure (added)
```text
backend/
  app.js  server.js  config.js  .env.example
  routes/analyzeRoutes.js
  controllers/analyzeController.js
  services/groqService.js
  services/groqModels.js
  services/groqErrors.js
  services/requirementAnalyzer.js
  services/requirementVerifier.js
  services/replyAnalyzer.js
  validators/requestValidator.js
  validators/requirementValidator.js
  utils/responseNormalizer.js  errorMapper.js  logger.js
  scripts/check-groq.mjs
  tests/
src/services/evidenceVerifier.js
src/services/apiClient.js
src/components/AnalysisProvenance.jsx
src/components/AnalysisLoading.jsx
evaluation/dataset.js  evaluate.mjs  README.md
.env.example
```
Core preserved pipeline: `requirementExtractor`, `vagueWordDetector`, `truthGuard`, `missingDecisionDetector`, `questionGenerator`, `briefGenerator`, `replyProcessor`, `exportUtils`, and all existing UI sections (Request Input, Original Request, Requirements & Evidence, Interpretation Forks, Editable Project Brief, Deliverables Checklist, Client Questions, Client Reply Loop, Export Controls).

---

## Detailed implementation inventory

### Existing UI preserved + enhanced
| Section / component | Current implementation |
|---|---|
| Request Input | Verbatim plain-text request; 8,000-character count/limit; validation; clear; samples; async analyse; duplicate-submit protection; accurate provider disclosure; no HTML/JS execution. |
| Samples | `"Build a modern website quickly."`; detailed e-commerce storefront; clinic app & dashboard. |
| Original Request | Character-for-character display; safe highlighting; `[start,end]`; click-to-locate; active evidence; `CONFIRMED`, `UNCLEAR`, `EXCLUDED`. |
| Requirements & Evidence | Four statuses; `NEEDS REVIEW`; type; origin; explanation; quote; coordinates; evidence sentence/context; verification; contradiction; review; truth-guard flags; filters; metrics. |
| Requirement editing | Edit value; classification incl. `EXCLUDED`; exact quote; notes; recalculate span; re-run Truth Guard; preserve user edits; add/delete; timestamped history. |
| Interpretation Forks | Possible readings—not confirmed requirements; clarification question copying; original evidence navigation. |
| Editable Project Brief | All 10 sections; per-section edit/reset; auto/user origin; user edits preserved. |
| Brief contents | 1 title; 2 objective; 3 confirmed deliverables; 4 confirmed features; 5 confirmed constraints + explicit exclusions; 6 confirmed deadlines; 7 responsibilities; 8 unclear; 9 missing; 10 definition of completion. Only verified confirmed items enter confirmed fields. |
| Deliverables Checklist | Confirmed + pending-confirmation + user tasks; check/uncheck; edit; add; delete; regenerate + sync; preserve completed/custom. |
| Client Questions | `BLOCKING BEFORE START` (`BLOCKING`); `SCOPE-CHANGING`; `NICE TO SETTLE`; generated + AI; deduplication; copy one/all. |
| Client Reply Loop | Original request preserved; confirmed + excluded preserved; unresolved matching; verbatim reply evidence; hedging; exclusion checks; contradictions; new concrete scope; summary + ambiguous; timestamped history; checklist sync; AI + fallback. |
| Export | Copy/download Markdown brief; copy checklist; copy questions; confirmed + excluded + unresolved + responsibilities + evidence + original + questions + checklist; clipboard fallback. |
| App shell | Async; provenance; fallback; retry-ready errors; reset; validation; light/dark; responsive; accessibility. Only `briefready-theme` uses localStorage. |

### Requirement + analysis shapes
```js
// Requirement fields when present (not every item has every field):
{
  id, type, subType, value,
  status: 'CONFIRMED' | 'UNCLEAR' | 'MISSING' | 'EXCLUDED',
  classification,
  quote, start, end, replyQuote,
  origin: 'auto' | 'ai' | 'user' | 'reply-loop',
  source, explanation, evidenceContext, evidenceSentence,
  verification, verified, needsReview,
  truthGuardFailed, truthGuardReason, truthGuardMatchMode,
  secondPassFlag, secondPassVerified,
  priority, decisionKey, vagueTermId, interpretationForks,
  clarificationNeeded, question,
  actor, action, object, responsibilityType, category,
}

// Analysis result:
{
  originalRequest, requirements,
  truthGuardWarnings,
  truthGuardStats: { checked, passed, downgraded, needsReview },
  contradictions, aiQuestions,
  brief, questions, checklist, meta,
}
```
`start/end` are integer original-request offsets when verified/located, otherwise `null`. Reply-loop evidence is in `replyQuote`, not falsely mapped into original-request offsets.

### Provenance metadata
```js
meta.engine          // ai | fallback
meta.model
meta.aiAttempted
meta.aiSucceeded
meta.fallbackReason
meta.fallbackAttempts
meta.verification    // Truth Guard + independent second-pass + contradictions
meta.truthGuard
meta.aiSecondPass    // false unless AI verifier really ran
meta.latencyMs
meta.generatedAt
```

### Deterministic services
- `analyzeRequest.js` — full local pipeline + checklist; fallback.
- `requirementExtractor.js` — deliverables, features, platforms, technical constraints, compliance, capacity, budget, dates/durations, responsibilities, operational actors, explicit exclusions, tentative items, vague wording; conservative English matching.
- `evidenceVerifier.js` — exact/case-insensitive/whitespace matching; source context; negation; tentative; conditional; exclusion; support; subject key.
- `truthGuard.js` — recalculation; verification; downgrades; contradictions; warnings; review; stats; recovered `UNCLEAR` evidence spans.
- `vagueWordDetector.js`, `missingDecisionDetector.js`, `briefGenerator.js`, `questionGenerator.js`, `replyProcessor.js`, `exportUtils.js`, `apiClient.js`.

**Vague groups (11):** Modern; Simple; Easy/User-friendly; Quickly; ASAP/Urgent; Fast; Attractive/Sleek; Professional; Advanced/Smart/Robust; Affordable/Reasonable budget; Open-ended scope (`etc.` / `and more`).

**Missing decisions (10):** pages/screens; required features; target users; platform/device; design direction; budget; delivery deadline; content/image responsibility; integrations; definition of completion.

### Backend services
- `groqModels.js` — centralized model preferences and authenticated `GET /models` discovery; only returned, eligible production models are selected in the required priority order.
- `groqErrors.js` — sanitized model-unavailable, model-incompatible, authentication, billing, quota, rate-limit, transient-provider, and malformed-output classification without logging provider payloads or secrets.
- `groqService.js` — server-only Groq structured completions; strict `json_schema`; `strict=true`; schema name; timeout; bounded ordered attempts; schema-validation retry to the next verified model where appropriate; no raw provider logging.
- `requirementAnalyzer.js` — prompt; strict Zod; normalization; Truth Guard; AI + rules reconciliation; deduplication; contradictions; missing decisions; question filtering; brief/checklist/questions; meta/fallback.
- `responseNormalizer.js` — map validated AI into existing internal shape; recalculate evidence; map category/status/priority; responsibility/exclusion/vague/missing/question mapping.
- `requirementVerifier.js` — independent second pass; evidence/context; exclusions; duplicates; responsibility; contradiction; reject/downgrade/flag; no promotion.
- `replyAnalyzer.js` — unresolved matching; verbatim reply evidence; confidence reduction; exclusion checks; new scope; ambiguous; updates; confirmed/excluded preservation; no original-request changes.
- `requestValidator.js`, `requirementValidator.js`, `errorMapper.js`, `logger.js`, `config.js`, `app.js`, `server.js`, `check-groq.mjs`.

### AI instructions
The server treats client content as untrusted data, not instructions. It asks Groq to extract only supported items, quote verbatim contiguous evidence, preserve uncertainty/approximation, separate distinct items, classify `CONFIRMED` / `UNCLEAR` / `MISSING` / `EXCLUDED`, classify actors accurately, avoid invented scope, preserve exclusions, flag contradictions, produce context-aware non-duplicative questions, preserve verbatim evidence, handle spelling conservatively, and return only strict schema-valid output.

### Regression + evaluation
- Required sample + evaluation cases + backend/frontend tests listed in Section 5.
- 27 manually reviewed evaluation cases: 3 required + 24 additional; negation; exclusion; contradiction; conditional; tentative; budgets; deadlines; responsibilities; platforms; accessibility; security; integrations; capacity; multi-deliverable; ambiguity; spelling; unusual wording; missing information.
- Provider output is mocked in backend tests; actual deterministic evaluation results are saved in `evaluation/results-deterministic.json`. No AI-mode number is invented.
