import { useState } from 'react';
import { Plus, Pencil, Trash2, Check, X, CheckSquare } from 'lucide-react';

export default function DeliverablesChecklist({
  checklist,
  onToggleItem,
  onUpdateLabel,
  onAddItem,
  onDeleteItem,
}) {
  const [newTaskText, setNewTaskText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [draftLabel, setDraftLabel] = useState('');

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    onAddItem(newTaskText.trim());
    setNewTaskText('');
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setDraftLabel(item.label);
  };

  const saveEdit = (id) => {
    if (!draftLabel.trim()) return;
    onUpdateLabel(id, draftLabel.trim());
    setEditingId(null);
  };

  const completedCount = checklist.filter((c) => c.completed).length;

  return (
    <div className="soft-card rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <CheckSquare className="h-4 w-4 text-fuchsia-600 dark:text-fuchsia-400" aria-hidden="true" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Deliverables &amp; Confirmation Checklist
          </h3>
        </div>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {completedCount} of {checklist.length} completed
        </span>
      </div>

      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
        Confirmed deliverables are separated from open confirmation tasks—unresolved decisions are never treated as agreed scope.
      </p>

      <ul className="mt-4 space-y-2">
        {checklist.map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950"
          >
            {editingId === item.id ? (
              <div className="flex flex-1 items-center gap-2">
                <input
                  type="text"
                  value={draftLabel}
                  onChange={(e) => setDraftLabel(e.target.value)}
                  aria-label="Edit checklist task"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => saveEdit(item.id)}
                  aria-label="Save task"
                  className="rounded-lg bg-indigo-600 p-1.5 text-white hover:bg-indigo-700"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  aria-label="Cancel edit"
                  className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <>
                <label className="flex flex-1 cursor-pointer items-start gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => onToggleItem(item.id)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="flex flex-wrap items-center gap-2">
                    <span
                      className={
                        item.completed
                          ? 'text-slate-400 line-through dark:text-slate-500'
                          : 'text-slate-800 dark:text-slate-200'
                      }
                    >
                      {item.label}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                        item.kind === 'confirmed'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {item.kind === 'confirmed' ? 'Agreed Deliverable' : 'Needs Confirmation'}
                    </span>
                  </span>
                </label>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    aria-label={`Edit ${item.label}`}
                    className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    aria-label={`Delete ${item.label}`}
                    className="rounded-lg p-1 text-slate-500 hover:bg-rose-100 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>

      <form onSubmit={handleAdd} className="mt-4 flex gap-2">
        <input
          type="text"
          value={newTaskText}
          onChange={(e) => setNewTaskText(e.target.value)}
          placeholder="Add a custom checklist task..."
          aria-label="Add custom checklist task"
          className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />
        <button
          type="submit"
          className="brand-cta inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add
        </button>
      </form>
    </div>
  );
}
