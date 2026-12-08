import { describe, it, expect } from 'vitest';
import { analyzeClientRequest } from '../services/analyzeRequest.js';
import { processClientReply } from '../services/replyProcessor.js';
import { formatBriefAsMarkdown, formatQuestionsAsText } from '../utils/exportUtils.js';

describe('End-to-end BriefReady pipeline & Reply Loop', () => {
  it('analyses the sample request "Build a modern website quickly." accurately', () => {
    const analysis = analyzeClientRequest('Build a modern website quickly.');

    const confirmed = analysis.requirements.filter((r) => r.status === 'CONFIRMED');
    const unclear = analysis.requirements.filter((r) => r.status === 'UNCLEAR');
    const missing = analysis.requirements.filter((r) => r.status === 'MISSING');

    expect(confirmed.map((c) => c.value)).toEqual(['Website']);
    expect(confirmed[0].verified).toBe(true);

    expect(unclear.length).toBe(2);
    expect(unclear.map((u) => u.quote)).toEqual(['modern website', 'quickly']);

    const missingKeys = missing.map((m) => m.decisionKey);
    expect(missingKeys).toContain('pages_screens');
    expect(missingKeys).toContain('required_features');
    expect(missingKeys).toContain('budget');
    expect(missingKeys).toContain('delivery_deadline');
    expect(missingKeys).toContain('content_ownership');
    expect(missingKeys).toContain('definition_of_done');

    expect(analysis.truthGuardWarnings).toHaveLength(0);
    expect(analysis.brief.confirmedDeliverables).toHaveLength(1);
    expect(analysis.brief.confirmedFeatures).toHaveLength(0);
    expect(analysis.brief.definitionOfCompletion).toBe('To be confirmed');
    expect(analysis.questions.BLOCKING.length).toBeGreaterThan(0);
    expect(analysis.checklist.some((c) => c.kind === 'confirmed')).toBe(true);
    expect(analysis.checklist.some((c) => c.kind === 'pending-confirmation')).toBe(true);
  });

  it('processes concrete client replies while keeping ambiguous answers unclear', () => {
    const analysis = analyzeClientRequest('Build a modern website quickly.');
    const reply =
      'It needs 5 pages with a contact form. Budget is $2,500 and we will provide all images and copy. Deadline is ASAP.';

    const result = processClientReply(reply, analysis.requirements);

    expect(result.updates.length).toBeGreaterThanOrEqual(4);
    expect(result.ambiguousNotes.length).toBeGreaterThanOrEqual(1);

    const budgetItem = result.updatedRequirements.find((r) => r.decisionKey === 'budget');
    expect(budgetItem.status).toBe('CONFIRMED');
    expect(budgetItem.origin).toBe('reply-loop');

    const quicklyItem = result.updatedRequirements.find((r) => r.vagueTermId === 'quickly');
    expect(quicklyItem.status).toBe('UNCLEAR');
  });

  it('formats Markdown brief and prioritized questions cleanly for export', () => {
    const analysis = analyzeClientRequest('Build a modern website quickly.');
    const md = formatBriefAsMarkdown({
      brief: analysis.brief,
      checklist: analysis.checklist,
      questionsByPriority: analysis.questions,
      originalRequest: analysis.originalRequest,
    });

    expect(md).toContain('# Website Project Brief (Draft)');
    expect(md).toContain('To be confirmed');
    expect(md).toContain('Build a modern website quickly.');

    const qText = formatQuestionsAsText(analysis.questions);
    expect(qText).toContain('BLOCKING:');
  });
});
