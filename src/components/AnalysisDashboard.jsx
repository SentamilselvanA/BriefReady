import { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ShieldAlert,
  Plus,
  X,
} from 'lucide-react';
import OriginalRequest from './OriginalRequest.jsx';
import RequirementCard from './RequirementCard.jsx';
import InterpretationForks from './InterpretationForks.jsx';
import ProjectBrief from './ProjectBrief.jsx';
import DeliverablesChecklist from './DeliverablesChecklist.jsx';
import ClientQuestions from './ClientQuestions.jsx';
import ReplyLoop from './ReplyLoop.jsx';
import ExportControls from './ExportControls.jsx';
import AnalysisProvenance from './AnalysisProvenance.jsx';

const TABS = [
  { id: 'requirements', label: 'Requirements & Evidence' },
  { id: 'forks', label: 'Interpretation Forks' },
  { id: 'brief', label: 'Editable Project Brief' },
  { id: 'checklist-questions', label: 'Checklist & Questions' },
  { id: 'reply-loop', label: 'Client Reply Loop' },
];

export default function AnalysisDashboard({
  originalRequest,
  requirements,
  truthGuardWarnings,
  contradictions = [],
  analysisMeta,
  analysisError,
  replyMeta,
  onRetry,
  isReplying,
  brief,
  checklist,
  questions,
  changeHistory,
  lastReplySummary,
  onUpdateRequirement,
  onDeleteRequirement,
  onAddRequirement,
  onEditBriefSection,
  onResetBriefSection,
  onToggleChecklist,
  onUpdateChecklistLabel,
  onAddChecklistItem,
  onDeleteChecklistItem,
  onProcessReply,
}) {
  const [activeTab, setActiveTab] = useState('requirements');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [activeItemId, setActiveItemId] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newType, setNewType] = useState('Feature');
  const [newValue, setNewValue] = useState('');
  const [newStatus, setNewStatus] = useState('UNCLEAR');
  const [newQuote, setNewQuote] = useState('');

  const confirmedCount = requirements.filter((r) => r.status === 'CONFIRMED').length;
  const unclearCount = requirements.filter((r) => r.status === 'UNCLEAR').length;
  const missingCount = requirements.filter((r) => r.status === 'MISSING').length;
  const excludedCount = requirements.filter((r) => r.status === 'EXCLUDED').length;
  const needsReviewCount = requirements.filter((r) => r.needsReview).length;

  const filteredRequirements =
    statusFilter === 'ALL'
      ? requirements
      : statusFilter === 'NEEDS REVIEW'
        ? requirements.filter((r) => r.needsReview)
        : requirements.filter((r) => r.status === statusFilter);

  const handleSelectEvidence = (itemId) => {
    setActiveItemId(itemId);
    if (activeTab !== 'requirements') {
      setActiveTab('requirements');
    }
  };

  const handleCreateCustom = (e) => {
    e.preventDefault();
    if (!newValue.trim()) return;
    onAddRequirement({
      type: newType,
      value: newValue.trim(),
      status: newStatus,
      quote: newQuote.trim() || null,
    });
    setNewValue('');
    setNewQuote('');
    setShowAddForm(false);
  };

  return (
    <section
      id="analysis-dashboard"
      className="mx-auto max-w-7xl space-y-6 px-4 pb-14 sm:px-6 lg:px-8"
    >
      {/* Summary Metric Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="soft-card rounded-2xl border border-emerald-200/70 bg-white p-4.5 dark:border-emerald-800/70 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Confirmed
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <p className="font-display mt-1.5 text-3xl font-bold text-slate-900 dark:text-white">
            {confirmedCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Truth Guard verified
          </p>
        </div>

        <div className="soft-card rounded-2xl border border-amber-200/70 bg-white p-4.5 dark:border-amber-800/70 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              Unclear
            </span>
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </div>
          <p className="font-display mt-1.5 text-3xl font-bold text-slate-900 dark:text-white">
            {unclearCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Vague or ambiguous phrasing
          </p>
        </div>

        <div className="soft-card rounded-2xl border border-rose-200/70 bg-white p-4.5 dark:border-rose-800/70 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
              Missing
            </span>
            <HelpCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
          </div>
          <p className="font-display mt-1.5 text-3xl font-bold text-slate-900 dark:text-white">
            {missingCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            To be confirmed decisions
          </p>
        </div>

        <div className="soft-card rounded-2xl border border-fuchsia-200/70 bg-white p-4.5 dark:border-fuchsia-800/70 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-fuchsia-700 dark:text-fuchsia-300">
              Client Questions
            </span>
          </div>
          <p className="font-display mt-1.5 text-3xl font-bold text-slate-900 dark:text-white">
            {questions.total}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {questions.BLOCKING.length} blocking before start
          </p>
        </div>
      </div>

      {/* Truth Guard Warnings */}
      {truthGuardWarnings.length > 0 && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <div className="flex items-center gap-2 font-bold">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            Truth Guard Downgraded {truthGuardWarnings.length} Item(s) to Unclear
          </div>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs">
            {truthGuardWarnings.map((w, idx) => (
              <li key={idx}>
                <strong>{w.value}:</strong> {w.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Analysis provenance, verification, and provider disclosure */}
      <AnalysisProvenance
        meta={analysisMeta}
        requirements={requirements}
        contradictions={contradictions}
        replyMeta={replyMeta}
        analysisError={analysisError}
        onRetry={onRetry}
      />

      {/* Always-visible Preserved Original Request */}
      <OriginalRequest
        originalText={originalRequest}
        requirements={requirements}
        activeItemId={activeItemId}
        onSelectItem={handleSelectEvidence}
      />

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Analysis sections"
        className="flex flex-wrap gap-2 border-b border-slate-200/80 pb-3.5 dark:border-slate-800"
      >
        {TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600 ${
                isSelected
                  ? 'brand-cta text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-fuchsia-200 hover:bg-fuchsia-50/40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
              {tab.id === 'forks' && unclearCount > 0 && (
                <span className="ml-2 rounded-full bg-amber-400/30 px-1.5 py-0.5 text-xs">
                  {unclearCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Panel 1: Requirements & Evidence */}
      {activeTab === 'requirements' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {['ALL', 'CONFIRMED', 'UNCLEAR', 'MISSING', 'EXCLUDED', 'NEEDS REVIEW'].map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setStatusFilter(filter)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    statusFilter === filter
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {filter}
                  {filter === 'NEEDS REVIEW' && needsReviewCount > 0 ? ` (${needsReviewCount})` : ''}
                  {filter === 'EXCLUDED' && excludedCount > 0 ? ` (${excludedCount})` : ''}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-200 bg-fuchsia-50/80 px-3.5 py-1.5 text-xs font-semibold text-fuchsia-800 transition hover:bg-fuchsia-100 dark:border-fuchsia-800 dark:bg-fuchsia-950/60 dark:text-fuchsia-300"
            >
              {showAddForm ? (
                <>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Close Form
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Requirement
                </>
              )}
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleCreateCustom}
              className="soft-card rounded-2xl border border-fuchsia-200 bg-white p-5 dark:border-fuchsia-800 dark:bg-slate-900"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Add Custom Requirement Item
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Note: Items marked CONFIRMED must quote exact text from the original request, or Truth Guard will downgrade them to UNCLEAR.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  aria-label="Requirement type"
                  className="rounded-xl border border-slate-200 bg-[#fafafa] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Deliverable">Deliverable</option>
                  <option value="Feature">Feature</option>
                  <option value="Constraint">Constraint</option>
                  <option value="Date">Date</option>
                  <option value="Responsibility">Responsibility</option>
                  <option value="Missing Decision">Missing Decision</option>
                </select>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  aria-label="Requirement status"
                  className="rounded-xl border border-slate-200 bg-[#fafafa] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="CONFIRMED">CONFIRMED</option>
                  <option value="UNCLEAR">UNCLEAR</option>
                  <option value="MISSING">MISSING</option>
                  <option value="EXCLUDED">EXCLUDED</option>
                </select>
                <input
                  type="text"
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  placeholder="Requirement label..."
                  required
                  className="rounded-xl border border-slate-200 bg-[#fafafa] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  value={newQuote}
                  onChange={(e) => setNewQuote(e.target.value)}
                  placeholder="Optional exact quote from original request..."
                  className="flex-1 rounded-xl border border-slate-200 bg-[#fafafa] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="submit"
                  className="brand-cta rounded-xl px-4 py-2 text-xs font-semibold text-white"
                >
                  Add Item
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-3.5 md:grid-cols-2">
            {filteredRequirements.map((item) => (
              <RequirementCard
                key={item.id}
                item={item}
                isActive={activeItemId === item.id}
                onSelect={handleSelectEvidence}
                onUpdate={onUpdateRequirement}
                onDelete={onDeleteRequirement}
              />
            ))}
          </div>
        </div>
      )}

      {/* Tab Panel 2: Interpretation Forks */}
      {activeTab === 'forks' && (
        <InterpretationForks
          requirements={requirements}
          onSelectItem={handleSelectEvidence}
        />
      )}

      {/* Tab Panel 3: Editable Project Brief */}
      {activeTab === 'brief' && (
        <ProjectBrief
          brief={brief}
          onEditSection={onEditBriefSection}
          onResetSection={onResetBriefSection}
        />
      )}

      {/* Tab Panel 4: Deliverables Checklist & Prioritised Client Questions */}
      {activeTab === 'checklist-questions' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <DeliverablesChecklist
            checklist={checklist}
            onToggleItem={onToggleChecklist}
            onUpdateLabel={onUpdateChecklistLabel}
            onAddItem={onAddChecklistItem}
            onDeleteItem={onDeleteChecklistItem}
          />
          <ClientQuestions questions={questions} />
        </div>
      )}

      {/* Tab Panel 5: Client Reply Loop */}
      {activeTab === 'reply-loop' && (
        <ReplyLoop
          originalRequest={originalRequest}
          changeHistory={changeHistory}
          lastReplySummary={lastReplySummary}
          onProcessReply={onProcessReply}
          isReplying={isReplying}
        />
      )}

      <ExportControls
        brief={brief}
        checklist={checklist}
        questions={questions}
        originalRequest={originalRequest}
      />
    </section>
  );
}
