import { useState, useEffect, useMemo, useRef } from 'react';
import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import RequestInput from './components/RequestInput.jsx';
import AnalysisLoading from './components/AnalysisLoading.jsx';
import AnalysisDashboard from './components/AnalysisDashboard.jsx';
import Footer from './components/Footer.jsx';
import { validateRequestInput, createId } from './utils/textUtils.js';
import {
  analyzeClientRequest,
  generateDeliverablesChecklist,
} from './services/analyzeRequest.js';
import { runTruthGuard } from './services/truthGuard.js';
import { generateProjectBrief } from './services/briefGenerator.js';
import { generateClientQuestions } from './services/questionGenerator.js';
import { processClientReply } from './services/replyProcessor.js';
import { requestAnalysisStream, requestReplyAnalysis } from './services/apiClient.js';

function getInitialTheme() {
  try {
    const saved = localStorage.getItem('briefready-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage errors in restricted environments
  }
  return 'light';
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [rawInput, setRawInput] = useState('');
  const [validationError, setValidationError] = useState(null);
  const [isAnalysing, setIsAnalysing] = useState(false);

  const [originalRequest, setOriginalRequest] = useState('');
  const [requirements, setRequirements] = useState([]);
  const [truthGuardWarnings, setTruthGuardWarnings] = useState([]);
  const [briefEdits, setBriefEdits] = useState({});
  const [checklist, setChecklist] = useState([]);
  const [changeHistory, setChangeHistory] = useState([]);
  const [lastReplySummary, setLastReplySummary] = useState(null);
  const [hasAnalysis, setHasAnalysis] = useState(false);
  const [analysisMeta, setAnalysisMeta] = useState(null);
  const [contradictions, setContradictions] = useState([]);
  const [replyMeta, setReplyMeta] = useState(null);
  const [analysisError, setAnalysisError] = useState(null);
  const [isReplying, setIsReplying] = useState(false);
  const [analysisStage, setAnalysisStage] = useState(null);
  const abortRef = useRef(null);
  const analysisSeq = useRef(0);
  const analysisInFlightRef = useRef(0);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('briefready-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const brief = useMemo(
    () => generateProjectBrief(requirements, briefEdits),
    [requirements, briefEdits]
  );

  const questions = useMemo(
    () => generateClientQuestions(requirements),
    [requirements]
  );

  const syncAfterRequirementChange = (nextReqs, preserveCustomChecklist = true) => {
    // Verify original-request-based items with Truth Guard; preserve reply-loop confirmed items
    const originalScoped = nextReqs.filter((r) => r.origin !== 'reply-loop');
    const replyScoped = nextReqs.filter((r) => r.origin === 'reply-loop');

    const tgResult = runTruthGuard(originalRequest, originalScoped);
    const merged = [...tgResult.items, ...replyScoped];

    setRequirements(merged);
    setTruthGuardWarnings(tgResult.warnings);
    setContradictions(tgResult.contradictions || []);
    setAnalysisMeta((prev) =>
      prev
        ? {
            ...prev,
            truthGuard: tgResult.stats,
            verification: {
              ...(prev.verification || {}),
              ...tgResult.stats,
              contradictions: tgResult.contradictions?.length || 0,
              truthGuard: tgResult.stats,
            },
          }
        : prev
    );

    if (preserveCustomChecklist) {
      setChecklist((prev) => {
        const customTasks = prev.filter((c) => c.origin === 'user');
        const completedMap = new Map(prev.map((c) => [c.label, c.completed]));
        const regenerated = generateDeliverablesChecklist(merged).map((task) => ({
          ...task,
          completed: completedMap.get(task.label) || false,
        }));
        return [...regenerated, ...customTasks];
      });
    }
  };

  const clearAnalysisState = () => {
    setOriginalRequest('');
    setRequirements([]);
    setTruthGuardWarnings([]);
    setContradictions([]);
    setAnalysisMeta(null);
    setBriefEdits({});
    setChecklist([]);
    setChangeHistory([]);
    setLastReplySummary(null);
    setReplyMeta(null);
    setHasAnalysis(false);
  };

  const runAnalysis = async (textToAnalyze) => {
    const validation = validateRequestInput(textToAnalyze);
    if (!validation.valid) {
      setValidationError(validation.error);
      return;
    }

    setValidationError(null);
    setAnalysisError(null);
    // Never show partial or stale results as the completed analysis: clear
    // any previous result before the new pipeline starts.
    clearAnalysisState();
    setIsAnalysing(true);
    setAnalysisStage('sending');

    // A newer request supersedes an older one: abort it and ignore its result.
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = analysisSeq.current + 1;
    analysisSeq.current = seq;
    analysisInFlightRef.current = seq;

    let result;
    try {
      result = await requestAnalysisStream(textToAnalyze, {
        signal: controller.signal,
        onProgress: (stage) => {
          if (seq === analysisSeq.current && stage) {
            setAnalysisStage(stage);
          }
        },
      });
    } catch (error) {
      if (error?.code === 'CLIENT_ABORTED') {
        // Superseded requests are ignored (the newer one owns the UI state);
        // an abort of the current request must not leave loading stuck.
        if (seq === analysisSeq.current) {
          setIsAnalysing(false);
          setAnalysisStage(null);
          analysisInFlightRef.current = 0;
        }
        return;
      }
      if (seq !== analysisSeq.current) {
        return;
      }

      // Client-side/validation failures (4xx) are real errors: show them and
      // do not fabricate a result.
      if (typeof error?.status === 'number' && error.status >= 400 && error.status < 500) {
        setAnalysisError(error.message || 'The analysis request was rejected by the server.');
        setIsAnalysing(false);
        setAnalysisStage(null);
        if (analysisInFlightRef.current === seq) analysisInFlightRef.current = 0;
        return;
      }

      // Backend unreachable / timed out / invalid response: the designated
      // fallback is the local rule engine, clearly labelled as such (never
      // presented as AI output), with the failure reason shown.
      setAnalysisStage('fallback_started');
      const fallback = analyzeClientRequest(textToAnalyze);
      result = {
        ...fallback,
        meta: {
          ...fallback.meta,
          engine: 'fallback',
          groqCalled: false,
          aiSucceeded: false,
          aiDurationMs: null,
          fallbackUsed: true,
          fallbackReason: error?.code || 'NETWORK_ERROR',
          fallbackAttempts: [],
          secondPass: {
            ran: false,
            mode: 'none',
            checked: 0,
            passed: 0,
            flagged: 0,
            downgraded: 0,
            duplicatesRemoved: 0,
          },
          aiSecondPass: false,
          secondPassRan: false,
        },
      };
      setAnalysisError(
        error?.message || 'AI analysis was unavailable, so rule-based analysis was used.'
      );
    }

    if (seq !== analysisSeq.current) return;

    setOriginalRequest(result.originalRequest);
    setRequirements(result.requirements);
    setTruthGuardWarnings(result.truthGuardWarnings || []);
    setContradictions(result.contradictions || []);
    setAnalysisMeta(result.meta || null);
    setBriefEdits({});
    setChecklist(result.checklist || []);
    setChangeHistory([]);
    setLastReplySummary(null);
    setReplyMeta(null);
    setHasAnalysis(true);
    setIsAnalysing(false);
    setAnalysisStage(null);
    if (analysisInFlightRef.current === seq) analysisInFlightRef.current = 0;
  };

  const handleAnalyse = () => {
    // Prevent duplicate requests while one is already running (the button is
    // also disabled; this guards programmatic double-invocation).
    if (analysisInFlightRef.current) return;
    void runAnalysis(rawInput);
  };

  const handleRetryAnalysis = () => {
    void runAnalysis(rawInput || originalRequest);
  };

  const handleLoadSample = (sampleText) => {
    setRawInput(sampleText);
    void runAnalysis(sampleText);
  };

  const handleClear = () => {
    setRawInput('');
    setValidationError(null);
  };

  const handleResetWorkspace = () => {
    abortRef.current?.abort();
    analysisSeq.current += 1;
    setRawInput('');
    setValidationError(null);
    setOriginalRequest('');
    setRequirements([]);
    setTruthGuardWarnings([]);
    setContradictions([]);
    setAnalysisMeta(null);
    setReplyMeta(null);
    setAnalysisError(null);
    setBriefEdits({});
    setChecklist([]);
    setChangeHistory([]);
    setLastReplySummary(null);
    setHasAnalysis(false);
    setIsAnalysing(false);
    setAnalysisStage(null);
    analysisInFlightRef.current = 0;
    setIsReplying(false);
  };

  const handleUpdateRequirement = (id, patch) => {
    const nextReqs = requirements.map((item) => {
      if (item.id !== id) return item;
      const nextQuote = patch.quote !== undefined ? patch.quote : item.quote;
      let nextStart = item.start;
      let nextEnd = item.end;

      if (nextQuote && originalRequest) {
        const foundIdx = originalRequest.indexOf(nextQuote);
        if (foundIdx !== -1) {
          nextStart = foundIdx;
          nextEnd = foundIdx + nextQuote.length;
        } else {
          nextStart = null;
          nextEnd = null;
        }
      }

      return {
        ...item,
        ...patch,
        quote: nextQuote,
        start: nextStart,
        end: nextEnd,
        origin: 'user',
      };
    });

    setChangeHistory((prev) => [
      {
        id: createId('chg'),
        field: patch.value || 'Requirement',
        previousStatus: requirements.find((r) => r.id === id)?.status || 'UNKNOWN',
        newStatus: patch.status,
        replyQuote: patch.quote || null,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);

    syncAfterRequirementChange(nextReqs);
  };

  const handleDeleteRequirement = (id) => {
    const target = requirements.find((r) => r.id === id);
    const nextReqs = requirements.filter((r) => r.id !== id);
    if (target) {
      setChangeHistory((prev) => [
        {
          id: createId('chg'),
          field: target.value,
          previousStatus: target.status,
          newStatus: 'DELETED',
          replyQuote: null,
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
    syncAfterRequirementChange(nextReqs);
  };

  const handleAddRequirement = ({ type, value, status, quote }) => {
    let start = null;
    let end = null;
    if (quote && originalRequest) {
      const idx = originalRequest.indexOf(quote);
      if (idx !== -1) {
        start = idx;
        end = idx + quote.length;
      }
    }

    const newItem = {
      id: createId('usr'),
      type,
      value,
      status,
      quote,
      start,
      end,
      priority: 'SCOPE-CHANGING',
      origin: 'user',
      explanation: quote
        ? `Added manually with quote "${quote}".`
        : 'Added manually by user.',
      verified: false,
    };

    syncAfterRequirementChange([...requirements, newItem]);
  };

  const handleEditBriefSection = (key, value) => {
    setBriefEdits((prev) => ({
      ...prev,
      [key]: { value, origin: 'user' },
    }));
  };

  const handleResetBriefSection = (key) => {
    setBriefEdits((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const handleToggleChecklist = (id) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
  };

  const handleUpdateChecklistLabel = (id, label) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, label, origin: 'user' } : item
      )
    );
  };

  const handleAddChecklistItem = (label) => {
    setChecklist((prev) => [
      ...prev,
      {
        id: createId('chk'),
        label,
        completed: false,
        kind: 'confirmed',
        origin: 'user',
      },
    ]);
  };

  const handleDeleteChecklistItem = (id) => {
    setChecklist((prev) => prev.filter((item) => item.id !== id));
  };

  const handleProcessReply = async (replyText) => {
    setIsReplying(true);
    let result;
    try {
      result = await requestReplyAnalysis(replyText, requirements);
    } catch (error) {
      const fallback = processClientReply(replyText, requirements);
      result = {
        ...fallback,
        meta: {
          engine: 'fallback',
          model: null,
          aiAttempted: true,
          aiSucceeded: false,
          fallbackReason: error?.code || 'NETWORK_ERROR',
          aiSecondPass: false,
          generatedAt: new Date().toISOString(),
        },
      };
    }

    setRequirements(result.updatedRequirements);
    setReplyMeta(result.meta || null);
    setLastReplySummary({
      updates: result.updates || [],
      ambiguousNotes: result.ambiguousNotes || [],
    });
    if ((result.updates || []).length > 0) {
      setChangeHistory((prev) => [...result.updates, ...prev]);
    }
    setChecklist((prev) => {
      const customTasks = prev.filter((c) => c.origin === 'user');
      const completedMap = new Map(prev.map((c) => [c.label, c.completed]));
      const regenerated = generateDeliverablesChecklist(result.updatedRequirements).map(
        (task) => ({
          ...task,
          completed: completedMap.get(task.label) || false,
        })
      );
      return [...regenerated, ...customTasks];
    });
    setIsReplying(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#fafafa] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        hasAnalysis={hasAnalysis}
        onReset={handleResetWorkspace}
      />

      <main className="flex-1">
        <Hero />

        <RequestInput
          rawInput={rawInput}
          onChangeInput={(val) => {
            setRawInput(val);
            if (validationError) setValidationError(null);
          }}
          onAnalyse={handleAnalyse}
          onClear={handleClear}
          onLoadSample={handleLoadSample}
          validationError={validationError}
          isAnalysing={isAnalysing}
        />

        {isAnalysing && <AnalysisLoading stage={analysisStage} />}

        {hasAnalysis && !isAnalysing ? (
          <AnalysisDashboard
            originalRequest={originalRequest}
            requirements={requirements}
            truthGuardWarnings={truthGuardWarnings}
            contradictions={contradictions}
            analysisMeta={analysisMeta}
            analysisError={analysisError}
            replyMeta={replyMeta}
            isReplying={isReplying}
            onRetry={handleRetryAnalysis}
            brief={brief}
            checklist={checklist}
            questions={questions}
            changeHistory={changeHistory}
            lastReplySummary={lastReplySummary}
            onUpdateRequirement={handleUpdateRequirement}
            onDeleteRequirement={handleDeleteRequirement}
            onAddRequirement={handleAddRequirement}
            onEditBriefSection={handleEditBriefSection}
            onResetBriefSection={handleResetBriefSection}
            onToggleChecklist={handleToggleChecklist}
            onUpdateChecklistLabel={handleUpdateChecklistLabel}
            onAddChecklistItem={handleAddChecklistItem}
            onDeleteChecklistItem={handleDeleteChecklistItem}
            onProcessReply={handleProcessReply}
          />
        ) : !isAnalysing ? (
          <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
            <div className="soft-card rounded-2xl border border-dashed border-slate-300/80 bg-white/80 p-10 text-center dark:border-slate-800 dark:bg-slate-900/40">
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-fuchsia-700 dark:text-fuchsia-400">
                Awaiting Request
              </p>
              <h2 className="font-display mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
                Ready to inspect a client request
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600 dark:text-slate-400">
                Paste a client message above and click <strong>Analyse Request</strong>, or load the sample request{' '}
                <code className="rounded-md bg-fuchsia-50 px-2 py-0.5 text-xs font-semibold text-fuchsia-800 dark:bg-slate-800 dark:text-fuchsia-300">
                  &quot;Build a modern website quickly.&quot;
                </code>{' '}
                to see evidence-based extraction in action.
              </p>
            </div>
          </section>
        ) : null}
      </main>

      <Footer />
    </div>
  );
}
