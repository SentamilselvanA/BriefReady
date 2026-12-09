import {
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  ServerCog,
  WifiOff,
  Info,
  UserCheck,
} from 'lucide-react';

const FALLBACK_REASON_LABELS = {
  AI_NOT_CONFIGURED: 'No AI API key is configured on the server.',
  AI_AUTH_ERROR: 'The AI provider rejected the server credentials.',
  AI_RATE_LIMITED: 'The AI provider rate limit was reached.',
  AI_TIMEOUT: 'The AI provider timed out.',
  AI_PROVIDER_UNAVAILABLE: 'The AI provider is unavailable.',
  AI_MALFORMED_RESPONSE: 'The AI provider returned malformed or empty data.',
  AI_SCHEMA_MISMATCH: 'The AI provider response did not match the required schema.',
  AI_MODEL_UNAVAILABLE: 'No eligible Groq model was available for this API key.',
  AI_MODEL_INCOMPATIBLE: 'The selected Groq model could not produce a compatible response.',
  NETWORK_ERROR: 'The analysis backend could not be reached.',
  CLIENT_TIMEOUT: 'The analysis backend timed out.',
  CLIENT_ABORTED: 'The analysis request was cancelled.',
  LOCAL_RULE_ENGINE: 'Rule-based analysis is active.',
};

function reasonLabel(reason) {
  if (!reason) return 'Rule-based analysis is active.';
  return FALLBACK_REASON_LABELS[reason] || 'AI analysis was unavailable, so rule-based analysis is active.';
}

export default function AnalysisProvenance({
  meta,
  requirements = [],
  contradictions = [],
  replyMeta,
  analysisError,
  onRetry,
}) {
  const engine = meta?.engine === 'ai' ? 'ai' : 'fallback';
  const verification = meta?.verification || {};
  const truthGuard = meta?.truthGuard || verification.truthGuard || {};
  const secondPass = meta?.secondPass || {};
  const secondPassRan =
    secondPass.ran ??
    meta?.secondPassRan ??
    verification.mode === 'deterministic-second-pass' ??
    false;
  const secondPassChecked = secondPass.checked ?? verification.checked ?? 0;
  const secondPassDowngraded = secondPass.downgraded ?? verification.downgraded ?? 0;
  const secondPassDuplicatesRemoved = secondPass.duplicatesRemoved ?? verification.duplicatesRemoved ?? 0;
  const groqCalled = meta?.groqCalled ?? engine === 'ai';
  const needsReview = requirements.filter((item) => item.needsReview).length;
  const excluded = requirements.filter((item) => item.status === 'EXCLUDED').length;
  const contradictionsCount = contradictions.length || meta?.verification?.contradictions || 0;

  return (
    <section
      aria-label="Analysis provenance and verification"
      className="soft-card rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center gap-2">
        {engine === 'ai' ? (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-fuchsia-200 bg-fuchsia-50 px-2.5 py-1 text-xs font-bold text-fuchsia-800 dark:border-fuchsia-800 dark:bg-fuchsia-950/60 dark:text-fuchsia-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            AI semantic extraction
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
            <ServerCog className="h-3.5 w-3.5" aria-hidden="true" />
            RULE-BASED FALLBACK
          </span>
        )}

        <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Truth Guard: {truthGuard.checked ?? 0} checked, {truthGuard.passed ?? 0} passed,{' '}
          {truthGuard.downgraded ?? 0} downgraded
        </span>

        {secondPassRan ? (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Second-pass verification (deterministic): {secondPassChecked} checked,{' '}
            {secondPassDowngraded} downgraded
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            Second-pass verification not run (rule-based fallback)
          </span>
        )}

        {needsReview > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {needsReview} need human review
          </span>
        )}

        {excluded > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200">
            {excluded} excluded
          </span>
        )}

        {contradictionsCount > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-900 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-200">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            {contradictionsCount} contradiction(s)
          </span>
        )}
      </div>

      <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-2 dark:text-slate-400">
        <p>
          <strong className="font-semibold text-slate-800 dark:text-slate-200">Verification:</strong>{' '}
          {secondPassRan
            ? `Independent deterministic second pass — ${secondPassChecked} checked, ${secondPassDowngraded} downgraded, ${secondPassDuplicatesRemoved} duplicate(s) removed. `
            : ''}
          Truth Guard evidence verification — {truthGuard.checked ?? 0} checked,{' '}
          {truthGuard.passed ?? 0} passed, {truthGuard.downgraded ?? 0} downgraded.
          {engine === 'ai' && !meta?.aiSecondPass
            ? ' No separate AI verifier call was made.'
            : ''}
        </p>
        <p>
          <strong className="font-semibold text-slate-800 dark:text-slate-200">Model:</strong>{' '}
          {engine === 'ai'
            ? `${meta?.model || 'Groq model'} (Groq called successfully)`
            : groqCalled
              ? 'Groq was attempted but did not complete — not used'
              : 'Not used (RULE-BASED FALLBACK)'}
          {typeof meta?.aiDurationMs === 'number' ? ` • AI extraction ${meta.aiDurationMs} ms` : ''}
          {meta?.latencyMs ? ` • total ${meta.latencyMs} ms` : ''}
        </p>
      </div>

      {engine === 'fallback' && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            <strong>RULE-BASED FALLBACK active — AI semantic extraction did not complete.</strong>{' '}
            {reasonLabel(meta?.fallbackReason)} Truth Guard evidence verification still ran on the
            rule-based output. This result was not produced by Groq.
          </span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="ml-2 inline-flex shrink-0 items-center rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-950 transition hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100 dark:hover:bg-amber-900"
            >
              Retry AI analysis
            </button>
          )}
        </div>
      )}

      {analysisError && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{analysisError}</span>
        </div>
      )}

      {replyMeta && (
        <div className="mt-3 text-xs text-slate-600 dark:text-slate-400">
          <strong className="font-semibold text-slate-800 dark:text-slate-200">Reply loop:</strong>{' '}
          {replyMeta.engine === 'ai'
            ? `AI semantic matching${replyMeta.model ? ` (${replyMeta.model})` : ''}`
            : `Rule-based matching — ${reasonLabel(replyMeta.fallbackReason)}`}
        </div>
      )}

      <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
        When AI analysis is available, the request text is sent to the AI provider through this app&rsquo;s
        server. API credentials stay on the server and are never exposed to the browser. BriefReady does
        not persist requests in a database. Processing by the AI provider is subject to that provider&rsquo;s
        own policies.
      </p>
    </section>
  );
}
