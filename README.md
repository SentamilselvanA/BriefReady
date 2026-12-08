# BriefReady — Evidence-Based Project Brief Generator

**BriefReady** is a browser-based React application that converts vague, unstructured client project requests (from WhatsApp, email, or chat) into a clear, editable, evidence-backed project brief—without inventing scope, timelines, or assumptions.

> **Core Principle:** Never convert an assumption into a confirmed requirement.

---

## What Has Been Built So Far

### 1. Requirement Extraction & Classification Engine
- **Rule-Based Extraction (`src/services/requirementExtractor.js`)**: Identifies explicitly stated deliverables, features (including negation handling like `"no login needed"`), technical/platform/budget constraints, measurable dates/timeframes, responsibilities, and generic ambiguous scope phrasing.
- **Three-Way Classification**:
  - `CONFIRMED`: Explicitly stated requirements backed by an exact quote and character range `[start, end]`.
  - `UNCLEAR`: Subjective or vague wording (e.g., `"modern"`, `"quickly"`, `"ASAP"`, `"fast"`, `"simple"`, `"etc."`) that requires clarification.
  - `MISSING`: Essential project decisions absent from the client message, marked as `To be confirmed`.
- **Configurable Vague Word Detector (`src/services/vagueWordDetector.js`, `src/data/vagueTerms.js`)**: Flags ambiguous terms with explanations, clarification guidance, context-aware checks (e.g., `"fast"` near performance vs timeline wording), and Interpretation Forks.
- **Missing Decision Checklist (`src/services/missingDecisionDetector.js`, `src/data/decisionChecklist.js`)**: Checks 10 key project decisions—number of pages/screens, required features, target users, platform/device support, design expectations, budget, delivery deadline, content/image ownership, integrations, and definition of completion.

### 2. Evidence Trail & Truth Guard
- **Verbatim Request Preservation (`src/components/OriginalRequest.jsx`)**: Keeps the exact pasted client request visible and renders plain-text safe interactive highlights. Clicking any requirement card or highlighted phrase locates and pulses its supporting evidence.
- **Truth Guard Verification (`src/services/truthGuard.js`)**: Verifies every `CONFIRMED` item against the original text at its recorded `[start, end]` coordinates (allowing whitespace normalization only where necessary), automatically downgrades failed items to `UNCLEAR`, and surfaces warnings.

### 3. Interpretation Forks, Brief, Checklist & Questions
- **Interpretation Forks (`src/components/InterpretationForks.jsx`)**: Shows 2–3 possible meanings for vague phrases—explicitly labeled as *possible interpretations, not client requirements*—with one-click question copying.
- **Editable 10-Section Project Brief (`src/services/briefGenerator.js`, `src/components/ProjectBrief.jsx`)**: Generates a structured draft brief using only Truth Guard-verified `CONFIRMED` items, keeps unresolved sections marked `To be confirmed`, distinguishes `Auto-generated` vs `User-edited` sections, and allows inline editing and per-section reset.
- **Deliverables & Confirmation Checklist (`src/components/DeliverablesChecklist.jsx`)**: Separates agreed deliverables from open confirmation tasks; supports checking/unchecking, editing labels, adding custom tasks, and deleting items.
- **Prioritised Client Questions (`src/services/questionGenerator.js`, `src/components/ClientQuestions.jsx`)**: Generates deduplicated clarification questions grouped into `BLOCKING`, `SCOPE-CHANGING`, and `NICE TO SETTLE` with individual and copy-all actions.

### 4. Client Reply Loop & Export
- **Client Reply Loop (`src/services/replyProcessor.js`, `src/components/ReplyLoop.jsx`)**: Lets users paste client replies to resolve `MISSING` or `UNCLEAR` items while preserving the original request and previously confirmed items, keeping ambiguous replies `UNCLEAR`, and recording a timestamped change history.
- **Copy & Export (`src/components/ExportControls.jsx`, `src/utils/exportUtils.js`)**: Copy full brief as Markdown, download `briefready-project-brief.md`, copy checklist as Markdown, or copy prioritised questions as plain text.

### 5. UI, Accessibility & Privacy
- **Modern Editorial UI**: Built with Tailwind CSS v4, **Playfair Display** display headings, **Plus Jakarta Sans** body typography, soft elevated cards, magenta-to-orange gradient accents, responsive desktop/tablet/mobile layouts, and Light/Dark mode toggle.
- **Accessibility**: Semantic landmarks, keyboard-focusable controls, ARIA alerts/tabs/labels, and status indicators pairing icons with explicit text labels (`CONFIRMED`, `UNCLEAR`, `MISSING`).
- **Browser-Local Privacy**: All analysis runs 100% inside the browser (`8,000`-character input safety limit, plain-text rendering without `dangerouslySetInnerHTML`, no external servers or remote storage).
- **One-Click Samples (`src/data/sampleRequests.js`)**: Includes `"Build a modern website quickly."` plus additional multi-deliverable examples.

---

## Technology Stack
- **Frontend**: React 19 (`react`, `react-dom`)
- **Build Tool**: Vite 8 (`vite`, `@vitejs/plugin-react`)
- **Styling**: Tailwind CSS 4 (`tailwindcss`, `@tailwindcss/vite`)
- **Icons**: Lucide React (`lucide-react`)
- **Testing**: Vitest 5 (`vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`)

---

## Project Folder Structure

```text
BriefReady/
├── index.html
├── package.json
├── vite.config.js
├── vitest.config.js
├── .gitignore
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── index.css
    ├── components/
    │   ├── AnalysisDashboard.jsx
    │   ├── ClientQuestions.jsx
    │   ├── DeliverablesChecklist.jsx
    │   ├── ExportControls.jsx
    │   ├── Footer.jsx
    │   ├── Header.jsx
    │   ├── Hero.jsx
    │   ├── InterpretationForks.jsx
    │   ├── OriginalRequest.jsx
    │   ├── ProjectBrief.jsx
    │   ├── ReplyLoop.jsx
    │   ├── RequestInput.jsx
    │   ├── RequirementCard.jsx
    │   └── statusStyles.js
    ├── data/
    │   ├── decisionChecklist.js
    │   ├── sampleRequests.js
    │   └── vagueTerms.js
    ├── services/
    │   ├── analyzeRequest.js
    │   ├── briefGenerator.js
    │   ├── missingDecisionDetector.js
    │   ├── questionGenerator.js
    │   ├── replyProcessor.js
    │   ├── requirementExtractor.js
    │   ├── truthGuard.js
    │   └── vagueWordDetector.js
    ├── utils/
    │   ├── exportUtils.js
    │   └── textUtils.js
    └── tests/
        ├── setup.js
        ├── appWorkflow.test.jsx
        ├── pipelineAndReply.test.js
        ├── requirementExtractor.test.js
        ├── truthGuard.test.js
        └── vagueWordDetector.test.js
```

---

## Getting Started

### Prerequisites
- Node.js (v20+ recommended) and npm

### Install & Run Locally
```bash
npm install
npm run dev
```

### Available Scripts
```bash
npm run dev       # Start local Vite development server
npm run test      # Run Vitest in watch mode
npm run test:run  # Run all unit & UI workflow tests once
npm run build     # Build production bundle into dist/
npm run preview   # Preview the production dist/ build locally
```

---

## Current Verification Status
- **Automated Tests (`npm run test:run`)**: 5 test files, 18 tests passing (`truthGuard.test.js`, `vagueWordDetector.test.js`, `requirementExtractor.test.js`, `pipelineAndReply.test.js`, and `appWorkflow.test.jsx`).
- **Production Build (`npm run build`)**: Compiles cleanly into `dist/`.
- **Pending / Left to Handle**:
  - Live interactive visual check in Chrome (automated Chrome DevTools check was unavailable because remote debugging was not active).
  - Hosting deployment (static `dist/` output is ready for Vercel or Netlify).

---

## Known Limitations
- Extraction and Reply Loop use deterministic English regex and keyword rules rather than an LLM, so domain-specific phrasing outside the configured dictionaries may need manual editing or addition via the UI.
- All state lives in browser memory for the current session (only the light/dark theme preference is stored in `localStorage`).
