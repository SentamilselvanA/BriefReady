import {
  classifyEvidenceLanguage,
  getEvidenceContext,
  getRequirementSubjectKey,
  locateQuoteSpan,
  tokenizeMeaningful,
} from '../../src/services/evidenceVerifier.js';

const USER_LIKE_ACTOR =
  /\b(?:faculty|teacher|staff|employee|admin|administrator|operator|driver|delivery\s+partner|volunteer|student)\b/i;

const UNCERTAIN_PROVISION =
  /\b(?:not\s+sure|unsure|uncertain|don't\s+know|do\s+not\s+know|not\s+certain|still\s+deciding)\b/i;

const PROVISION_VERB =
  '(?:provide|supply|send|deliver|share|upload|prepare|handle|manage|write|create|source)';

const CLIENT_EXPLICIT =
  new RegExp(
    `\\b(?:i|we)\\b[^.]{0,40}\\b(?:will|shall|can|already|have|are\\s+going\\s+to)\\b[^.]{0,50}\\b${PROVISION_VERB}\\b|\\bclient\\b[^.]{0,40}\\b(?:will|shall|should|must|is\\s+to|to)\\b[^.]{0,50}\\b${PROVISION_VERB}\\b|\\bour\\s+(?:team|photos?|images?|content|copy|logo|assets?)\\b[^.]{0,30}\\b(?:will|already|ready|have)\\b`,
    'i'
  );

const DEVELOPER_EXPLICIT =
  /\b(?:developer|developers|agency|freelancer|development\s+team|dev\s+team)\b/i;

const DEVELOPER_ASSIGNMENT =
  /\b(?:you|your\s+team)\b[^.]{0,30}\b(?:will|shall|should|must|need\s+to|are\s+to)\b[^.]{0,40}\b(?:build|develop|create|provide|write|handle|prepare|deliver|design)\b/i;

const SPEED_VAGUE = /\b(?:as\s+quickly\s+as\s+possible|quickly|as\s+soon\s+as\s+possible|asap|urgent(?:ly)?)\b/i;

const DESIGN_VAGUE =
  /\b(?:modern|attractive|sleek|clean|professional|beautiful|stunning|elegant|simple|minimal(?:ist)?|advanced|smart|robust)\b/i;

const DESIGN_CONCRETE =
  /\b(?:brand\s+guidelines?|design\s+reference|references?|inspired\s+by|figma|mockup|prototype|colour|color\s+palette|typography|font|logo\s+provided|exact\s+style)\b/i;

const VAGUE_ONLY_TOKENS = new Set([
  'modern', 'attractive', 'sleek', 'fast', 'quick', 'quickly', 'simple', 'easy',
  'user-friendly', 'user', 'friendly', 'professional', 'advanced', 'smart',
  'robust', 'beautiful', 'stunning', 'elegant', 'clean', 'scalable',
]);

function spansOverlap(a, b) {
  return (
    typeof a?.start === 'number' &&
    typeof a?.end === 'number' &&
    typeof b?.start === 'number' &&
    typeof b?.end === 'number' &&
    a.start < b.end &&
    a.end > b.start
  );
}

function normalizedValue(item) {
  return String(item?.value || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function vagueConcreteHit(item) {
  const text = `${item.value || ''} ${item.quote || ''}`;
  if (
    SPEED_VAGUE.test(text) &&
    (item.type === 'Date' ||
      /date|deadline|timeline|delivery/i.test(`${item.subType || ''} ${item.decisionKey || ''}`) ||
      /deadline|timeline|complete|deliver|launch|finish/i.test(item.value || ''))
  ) {
    return 'speed/timeline wording';
  }
  if (
    (item.category === 'design_quality' || item.subType === 'design') &&
    DESIGN_VAGUE.test(item.value || '') &&
    !DESIGN_CONCRETE.test(text)
  ) {
    return 'vague design quality';
  }
  if (item.type === 'Feature') {
    const tokens = tokenizeMeaningful(item.value || '');
    if (tokens.length > 0 && tokens.every((token) => VAGUE_ONLY_TOKENS.has(token))) {
      return 'vague term presented as a feature';
    }
  }
  return null;
}

function uncertainObjectLabel(item) {
  const objectText =
    item.object ||
    String(item.value || '')
      .replace(/^[^—-]*—\s*/, '')
      .replace(new RegExp(`^${PROVISION_VERB}\\s+`, 'i'), '')
      .trim();
  return objectText ? `Uncertain ownership/provision: ${objectText}` : 'Uncertain ownership/provision';
}

/**
 * Independent deterministic second-pass verifier. It runs after extraction and
 * after the Truth Guard, and is allowed to reject or flag items that the first
 * pass accepted. It never promotes an item to CONFIRMED.
 *
 * Checks:
 * - confirmed/excluded item must have a locatable exact quotation;
 * - surrounding language must not be negated, tentative, or conditional;
 * - exclusions must use explicit exclusion wording;
 * - evidence must meaningfully support the item's meaning (AI items);
 * - vague wording ("quickly", "modern", …) must not be a confirmed concrete item;
 * - responsibilities must be explicitly assigned in the evidence — inferred
 *   developer/client responsibility is downgraded, and uncertain provision
 *   ("not sure about the content") is never rewritten as confirmed provision;
 * - duplicates representing the same decision are consolidated (removed);
 * - operational user roles are not mislabelled as client or developer.
 * Failed checks downgrade the item to UNCLEAR with needsReview.
 *
 * @param {Array<object>} items
 * @param {string} sourceText
 * @param {{ contradictions?: Array<object> }} [options]
 * @returns {{ items: Array<object>, flags: Array<object>, stats: object }}
 */
export function verifyExtractedRequirements(items = [], sourceText = '', options = {}) {
  const flags = [];
  let checked = 0;
  let passed = 0;
  let flagged = 0;
  let downgraded = 0;
  let duplicatesRemoved = 0;

  const nextItems = items.map((item) => {
    const status = String(item.status || 'UNCLEAR').toUpperCase();
    const isAccepted = status === 'CONFIRMED' || status === 'EXCLUDED';
    const next = { ...item };

    // Responsibility role correction applies to unresolved items too.
    if (
      next.type === 'Responsibility' &&
      (next.responsibilityType === 'client' || next.responsibilityType === 'developer') &&
      USER_LIKE_ACTOR.test(`${next.actor || ''} ${next.value || ''}`)
    ) {
      next.responsibilityType = 'user_actor';
      next.subType = 'user_actor';
      next.needsReview = true;
      next.secondPassFlag = 'Operational user role was reclassified as a user actor, not the client or developer.';
      flags.push({
        itemId: next.id,
        code: 'RESPONSIBILITY_ACTOR',
        message: next.secondPassFlag,
      });
      flagged += 1;
    }

    // Uncertain provision: "I am not sure about the content" must never be
    // rewritten as "client will provide content". Provision is unestablished.
    if (next.type === 'Responsibility' && next.quote && UNCERTAIN_PROVISION.test(next.quote)) {
      flagged += 1;
      flags.push({
        itemId: next.id,
        code: 'RESPONSIBILITY_UNCERTAIN_PROVISION',
        message: 'Evidence expresses uncertainty about ownership/provision; provision is not established.',
      });
      if (isAccepted) {
        checked += 1;
        downgraded += 1;
      }
      return {
        ...next,
        value: uncertainObjectLabel(next),
        status: 'UNCLEAR',
        classification: 'UNCLEAR',
        verified: false,
        needsReview: true,
        truthGuardFailed: true,
        truthGuardReason: 'Second-pass verification found uncertainty about ownership/provision in the evidence.',
        secondPassFlag: 'Evidence expresses uncertainty about ownership; who provides this is not established.',
      };
    }

    if (!isAccepted) {
      return next;
    }

    checked += 1;
    const quote = next.quote;
    const span = quote ? locateQuoteSpan(sourceText, quote) : null;

    if (!span) {
      downgraded += 1;
      flags.push({
        itemId: next.id,
        code: 'EVIDENCE_NOT_FOUND',
        message: 'Second pass could not locate the quote in the original request.',
      });
      return {
        ...next,
        status: 'UNCLEAR',
        verified: false,
        needsReview: true,
        truthGuardFailed: true,
        truthGuardReason: 'Second-pass verification could not locate the evidence quote.',
        secondPassFlag: 'Evidence quote could not be located during independent verification.',
      };
    }

    const context = getEvidenceContext(sourceText, span.start, span.end);
    const language = classifyEvidenceLanguage(context.clauseText);

    if (status === 'EXCLUDED' && !language.exclusion) {
      downgraded += 1;
      flags.push({
        itemId: next.id,
        code: 'WEAK_EXCLUSION',
        message: 'Exclusion lacks explicit exclusion wording.',
      });
      return {
        ...next,
        status: 'UNCLEAR',
        verified: false,
        needsReview: true,
        truthGuardFailed: true,
        truthGuardReason: 'Second pass found no explicit exclusion wording.',
        secondPassFlag: 'Exclusion was not explicit enough to accept automatically.',
      };
    }

    if (status === 'CONFIRMED' && (language.negated || language.tentative || language.conditional)) {
      downgraded += 1;
      flags.push({
        itemId: next.id,
        code: 'UNSUPPORTED_CONFIRMATION',
        message: 'Confirmed item is negated, tentative, or conditional in context.',
      });
      return {
        ...next,
        status: 'UNCLEAR',
        verified: false,
        needsReview: true,
        truthGuardFailed: true,
        truthGuardReason:
          'Second-pass verification found negated, tentative, or conditional context.',
        secondPassFlag: 'This confirmation was not supported by the surrounding language.',
      };
    }

    // Vague wording presented as a concrete requirement (e.g. "quickly" as a
    // confirmed deadline, or "modern" as a confirmed design constraint).
    if (status === 'CONFIRMED') {
      const vagueHit = vagueConcreteHit(next);
      if (vagueHit) {
        downgraded += 1;
        flags.push({
          itemId: next.id,
          code: 'VAGUE_AS_CONCRETE',
          message: `Vague ${vagueHit} must not be treated as a confirmed concrete requirement.`,
        });
        return {
          ...next,
          status: 'UNCLEAR',
          verified: false,
          needsReview: true,
          truthGuardFailed: true,
          truthGuardReason: 'Second-pass verification found vague wording presented as a concrete requirement.',
          secondPassFlag: 'Vague wording needs a concrete client decision before it can be confirmed.',
        };
      }
    }

    // Responsibility must be explicitly assigned in the evidence. A developer
    // responsibility merely inferred from "I need a website" is not an explicit
    // client statement; likewise a client provision needs first-person/client
    // assignment language in its quote.
    if (status === 'CONFIRMED' && next.type === 'Responsibility') {
      const evidenceText = `${next.quote || ''}`;
      const isDeveloper =
        next.responsibilityType === 'developer' || next.subType === 'developer_responsibility';
      const isClient =
        next.responsibilityType === 'client' || next.subType === 'client_responsibility';
      let inferred = false;
      if (isDeveloper) {
        inferred = !DEVELOPER_EXPLICIT.test(evidenceText) && !DEVELOPER_ASSIGNMENT.test(evidenceText);
      } else if (isClient) {
        inferred = !CLIENT_EXPLICIT.test(evidenceText);
      }
      if (inferred) {
        downgraded += 1;
        flags.push({
          itemId: next.id,
          code: 'RESPONSIBILITY_INFERRED',
          message: 'Responsibility is inferred, not explicitly assigned in the evidence.',
        });
        return {
          ...next,
          status: 'UNCLEAR',
          verified: false,
          needsReview: true,
          inferredResponsibility: true,
          truthGuardFailed: true,
          truthGuardReason: 'Second-pass verification found no explicit assignment of this responsibility in the evidence.',
          secondPassFlag: 'Responsibility is inferred from context, not explicitly stated; needs review.',
        };
      }
    }

    if (next.source === 'ai') {
      const evidenceTokens = new Set(tokenizeMeaningful(quote));
      const meaningTokens = new Set(
        tokenizeMeaningful([next.value, next.actor, next.action, next.object].filter(Boolean).join(' '))
      );
      const overlap = [...evidenceTokens].filter((t) => meaningTokens.has(t));
      if (overlap.length === 0) {
        downgraded += 1;
        flagged += 1;
        flags.push({
          itemId: next.id,
          code: 'WEAK_SUPPORT',
          message: 'AI item has no meaningful lexical overlap with its evidence, so its meaning is not supported by the quote.',
        });
        return {
          ...next,
          status: 'UNCLEAR',
          verified: false,
          needsReview: true,
          truthGuardFailed: true,
          truthGuardReason: 'Second-pass verification found no meaningful support in the evidence quote.',
          secondPassFlag: 'Evidence does not support the meaning of this item; downgraded to UNCLEAR.',
        };
      }
    }

    passed += 1;
    next.secondPassVerified = true;
    next.evidenceSentence = context.sentence.trim();
    return next;
  });

  // Consolidate duplicates: same type/status representing the same decision
  // with the same subject and overlapping (or identical) evidence, or the same
  // normalized value on overlapping evidence. The first occurrence is kept.
  const consolidated = [];
  for (const item of nextItems) {
    if (item.status === 'MISSING') {
      consolidated.push(item);
      continue;
    }
    const subjectKey = getRequirementSubjectKey(item);
    const valueKey = normalizedValue(item);
    const duplicate = consolidated.find((kept) => {
      if (kept.type !== item.type || kept.status !== item.status) return false;
      const keptSubject = getRequirementSubjectKey(kept);
      const sameValue = valueKey && valueKey === normalizedValue(kept);
      const sameSubject = subjectKey && keptSubject && subjectKey === keptSubject;
      return spansOverlap(kept, item) && (sameValue || sameSubject);
    });
    if (duplicate) {
      duplicatesRemoved += 1;
      flagged += 1;
      flags.push({
        itemId: item.id,
        code: 'DUPLICATE',
        message: `Duplicate consolidated into ${duplicate.id}.`,
      });
      continue;
    }
    consolidated.push(item);
  }

  const contradictions = options.contradictions || [];
  const contradictionItemIds = new Set(
    contradictions.flatMap((c) => [c.confirmedItemId, c.excludedItemId].filter(Boolean))
  );
  for (const item of consolidated) {
    if (contradictionItemIds.has(item.id)) {
      item.needsReview = true;
      item.secondPassFlag = 'Contradiction between confirmed and excluded scope.';
    }
  }

  return {
    items: consolidated,
    flags,
    stats: {
      ran: true,
      checked,
      passed,
      flagged,
      downgraded,
      duplicatesRemoved,
      contradictions: contradictions.length,
      mode: 'deterministic-second-pass',
    },
  };
}
