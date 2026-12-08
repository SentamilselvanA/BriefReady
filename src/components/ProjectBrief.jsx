import { useState } from 'react';
import { Pencil, Check, X, RotateCcw, ShieldCheck } from 'lucide-react';

const BRIEF_SECTIONS = [
  { key: 'title', label: '1. Project Title', isList: false },
  { key: 'objective', label: '2. Project Objective', isList: false },
  { key: 'confirmedDeliverables', label: '3. Confirmed Deliverables', isList: true, emptyLabel: 'To be confirmed' },
  { key: 'confirmedFeatures', label: '4. Confirmed Features', isList: true, emptyLabel: 'To be confirmed' },
  { key: 'confirmedConstraints', label: '5. Confirmed Constraints', isList: true, emptyLabel: 'To be confirmed' },
  { key: 'confirmedDeadlines', label: '6. Confirmed Deadlines', isList: true, emptyLabel: 'To be confirmed' },
  { key: 'responsibilities', label: '7. Responsibilities', isList: true, emptyLabel: 'To be confirmed' },
  { key: 'unclearRequirements', label: '8. Unclear Requirements', isList: true, emptyLabel: 'None identified' },
  { key: 'missingDecisions', label: '9. Missing Decisions', isList: true, emptyLabel: 'None identified' },
  { key: 'definitionOfCompletion', label: '10. Definition of Completion', isList: false },
];

export default function ProjectBrief({ brief, onEditSection, onResetSection }) {
  const [editingKey, setEditingKey] = useState(null);
  const [draftText, setDraftText] = useState('');

  const startEdit = (section) => {
    const current = brief[section.key];
    setDraftText(Array.isArray(current) ? current.join('\n') : current || '');
    setEditingKey(section.key);
  };

  const handleSave = (section) => {
    const newVal = section.isList
      ? draftText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
      : draftText.trim() || 'To be confirmed';
    onEditSection(section.key, newVal);
    setEditingKey(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
        <div className="flex items-center gap-2 font-medium">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          Confirmed sections contain ONLY Truth Guard-verified items ({brief.verifiedConfirmedCount} verified). Unresolved items remain marked &ldquo;To be confirmed&rdquo;.
        </div>
      </div>

      <div className="grid gap-4">
        {BRIEF_SECTIONS.map((section) => {
          const value = brief[section.key];
          const origin = brief.sectionOrigin?.[section.key] || 'auto';
          const isEditing = editingKey === section.key;

          return (
            <div
              key={section.key}
              className="soft-card rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {section.label}
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      origin === 'user'
                        ? 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-950 dark:text-fuchsia-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {origin === 'user' ? 'User-edited' : 'Auto-generated'}
                  </span>
                </div>

                {!isEditing && (
                  <div className="flex items-center gap-1.5">
                    {origin === 'user' && (
                      <button
                        type="button"
                        onClick={() => onResetSection(section.key)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Reset
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startEdit(section)}
                      aria-label={`Edit ${section.label}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      Edit
                    </button>
                  </div>
                )}
              </div>

              {isEditing ? (
                <div className="mt-3 space-y-2">
                  <textarea
                    rows={section.isList ? 4 : 2}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    aria-label={`Edit content for ${section.label}`}
                    placeholder={section.isList ? 'Enter one item per line...' : 'Enter section text...'}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  {section.isList && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      One item per line. Leave blank to revert to &ldquo;{section.emptyLabel}&rdquo;.
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSave(section)}
                      className="brand-cta inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingKey(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel
                    </button>
                  </div>
                </div>
              ) : section.isList ? (
                value && value.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
                    {value.map((entry, idx) => (
                      <li key={idx}>{entry}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm italic text-slate-500 dark:text-slate-400">
                    {section.emptyLabel}
                  </p>
                )
              ) : (
                <p
                  className={`mt-2 text-sm ${
                    value === 'To be confirmed'
                      ? 'italic text-slate-500 dark:text-slate-400'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {value}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
