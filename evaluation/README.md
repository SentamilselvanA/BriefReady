# BriefReady evaluation

## Dataset
`evaluation/dataset.js` contains **27 manually reviewed cases**. It includes the
three required BriefReady sample requests plus additional natural-language
cases covering explicit exclusions, contradictions, conditional scope, tentative
requirements, approximate budgets, concrete and duration deadlines, multiple
actors and responsibilities, accessibility, security, platform targets, numeric
constraints, integrations, missing decisions, multiple deliverables, ambiguous
pronouns, and spelling mistakes.

Each case has targeted hand-written expectations. Cases are not claimed to be
exhaustively labelled for every correctly extracted extra, which is why both
`precision` (on CONFIRMED output against labelled CONFIRMED expectations) and
`unlabelledConfirmationRate` are reported.

## Run

```bash
npm run eval
```

or `node evaluation/evaluate.mjs`.

## Measured metrics
- `precision`
- `scorablePrecision`
- `recall`
- `classificationAccuracy`
- `classificationAccuracyWhenMatched`
- `evidenceAccuracy`
- `unsupportedConfirmationRate`
- `unlabelledConfirmationRate`

No number is hard-coded; everything is computed from actual extractor output
against the hand-labelled expectations at run time.

## AI-mode evaluation
This runner measures the reproducible deterministic baseline. With
`GROQ_API_KEY`, evaluate AI mode by calling `POST /api/analyze` per case and
applying the same matching and metrics functions; AI-mode numbers will vary and
must be reported from an actual run, never invented.
