import { extractRequirements } from './requirementExtractor.js';
import { detectVagueWords } from './vagueWordDetector.js';
import { createId } from '../utils/textUtils.js';

const AMBIGUOUS_REPLY_PATTERNS = [
  /\b(?:not\s+sure|unsure|tbd|to\s+be\s+decided|maybe|whatever\s+works|up\s+to\s+you|asap|quickly|soon|simple|modern|depends)\b/i,
];

function isReplyAmbiguous(clause) {
  return AMBIGUOUS_REPLY_PATTERNS.some((p) => p.test(clause));
}

function findMatchingClause(replyText, matchers) {
  const lines = replyText
    .split(/\n+|(?<=[.!?])\s+/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    if (matchers.some((rx) => rx.test(line))) {
      const start = replyText.indexOf(line);
      return {
        text: line,
        start: start >= 0 ? start : 0,
        end: start >= 0 ? start + line.length : line.length,
      };
    }
  }
  return null;
}

/**
 * Processes a client's pasted reply against unresolved (MISSING / UNCLEAR) items.
 * - Never overwrites the original client request or previously confirmed items.
 * - Keeps ambiguous answers as UNCLEAR.
 * - Logs every change to a structured change history.
 *
 * @param {string} replyText
 * @param {Array<object>} currentRequirements
 * @returns {{ updatedRequirements: Array<object>, updates: Array<object>, ambiguousNotes: Array<object> }}
 */
export function processClientReply(replyText, currentRequirements = []) {
  if (typeof replyText !== 'string' || !replyText.trim()) {
    return {
      updatedRequirements: currentRequirements,
      updates: [],
      ambiguousNotes: [],
    };
  }

  const extractedFromReply = extractRequirements(replyText);
  const vagueInReply = detectVagueWords(replyText);
  const updates = [];
  const ambiguousNotes = [];

  const updatedRequirements = currentRequirements.map((item) => {
    // Never silently overwrite previously confirmed or verified excluded items
    if (item.status === 'CONFIRMED' || item.status === 'EXCLUDED') {
      return item;
    }

    // 1. Page / screen count
    if (item.decisionKey === 'pages_screens') {
      const clause = findMatchingClause(replyText, [
        /\b\d+\s*(?:\+\s*)?(?:pages?|screens?|views?)\b/i,
        /\b(?:single[-\s]?page|landing\s+page|home\s*,?\s*about|one\s+page|two\s+pages|three\s+pages|four\s+pages|five\s+pages)\b/i,
      ]);
      if (clause) {
        updates.push({
          id: createId('chg'),
          requirementId: item.id,
          field: item.value,
          previousStatus: item.status,
          newStatus: 'CONFIRMED',
          replyQuote: clause.text,
          timestamp: new Date().toISOString(),
        });
        return {
          ...item,
          type: 'Constraint',
          status: 'CONFIRMED',
          value: `Page scope: ${clause.text}`,
          quote: clause.text,
          replyQuote: clause.text,
          start: null,
          end: null,
          origin: 'reply-loop',
          verified: true,
          explanation: `Confirmed from client reply: "${clause.text}"`,
        };
      }
    }

    // 2. Budget
    if (item.decisionKey === 'budget' || item.vagueTermId === 'affordable') {
      const clause = findMatchingClause(replyText, [
        /[$€£¥₹]\s*\d[\d,]*/,
        /\b\d[\d,]*(?:\s*[kK])?\s*(?:usd|eur|gbp|inr|dollars?|euros?)\b/i,
      ]);
      if (clause) {
        updates.push({
          id: createId('chg'),
          requirementId: item.id,
          field: item.value,
          previousStatus: item.status,
          newStatus: 'CONFIRMED',
          replyQuote: clause.text,
          timestamp: new Date().toISOString(),
        });
        return {
          ...item,
          type: 'Constraint',
          status: 'CONFIRMED',
          value: `Budget: ${clause.text}`,
          quote: clause.text,
          replyQuote: clause.text,
          start: null,
          end: null,
          origin: 'reply-loop',
          verified: true,
          explanation: `Confirmed from client reply: "${clause.text}"`,
        };
      }
    }

    // 3. Delivery deadline / timeline vague words ("quickly", "asap", "fast")
    if (
      item.decisionKey === 'delivery_deadline' ||
      item.vagueTermId === 'quickly' ||
      item.vagueTermId === 'asap-urgent' ||
      item.vagueTermId === 'fast'
    ) {
      const dateMatch = extractedFromReply.find((r) => r.type === 'Date');
      if (dateMatch) {
        updates.push({
          id: createId('chg'),
          requirementId: item.id,
          field: item.value,
          previousStatus: item.status,
          newStatus: 'CONFIRMED',
          replyQuote: dateMatch.quote,
          timestamp: new Date().toISOString(),
        });
        return {
          ...item,
          type: 'Date',
          status: 'CONFIRMED',
          value: `Target timeline: ${dateMatch.quote}`,
          quote: dateMatch.quote,
          replyQuote: dateMatch.quote,
          start: null,
          end: null,
          origin: 'reply-loop',
          verified: true,
          explanation: `Deadline clarified in client reply: "${dateMatch.quote}"`,
        };
      }

      const timelineClause = findMatchingClause(replyText, [
        /\b(?:deadline|launch|deliver|ready|finish|timeline)\b/i,
      ]);
      if (timelineClause && isReplyAmbiguous(timelineClause.text)) {
        ambiguousNotes.push({
          requirementId: item.id,
          field: item.value,
          replyQuote: timelineClause.text,
          reason: 'Client reply still uses ambiguous timing wording; item kept Unclear.',
        });
        return {
          ...item,
          status: 'UNCLEAR',
          explanation: `${item.explanation} Client reply ("${timelineClause.text}") remains ambiguous.`,
        };
      }
    }

    // 4. Content & image responsibility
    if (item.decisionKey === 'content_ownership') {
      const respMatch = extractedFromReply.find((r) => r.type === 'Responsibility');
      const clause =
        respMatch ||
        findMatchingClause(replyText, [
          /\b(?:provide|supply|send|write|create)\b.*\b(?:content|copy|text|images?|photos?|logo)\b/i,
        ]);
      if (clause) {
        const quoteText = clause.quote || clause.text;
        updates.push({
          id: createId('chg'),
          requirementId: item.id,
          field: item.value,
          previousStatus: item.status,
          newStatus: 'CONFIRMED',
          replyQuote: quoteText,
          timestamp: new Date().toISOString(),
        });
        return {
          ...item,
          type: 'Responsibility',
          status: 'CONFIRMED',
          value: `Content ownership: ${quoteText}`,
          quote: quoteText,
          replyQuote: quoteText,
          start: null,
          end: null,
          origin: 'reply-loop',
          verified: true,
          explanation: `Confirmed from client reply: "${quoteText}"`,
        };
      }
    }

    // 5. Required features
    if (item.decisionKey === 'required_features') {
      const featureMatches = extractedFromReply.filter((r) => r.type === 'Feature');
      if (featureMatches.length > 0) {
        const summary = featureMatches.map((f) => f.value).join(', ');
        const quoteText = featureMatches.map((f) => f.quote).join('; ');
        updates.push({
          id: createId('chg'),
          requirementId: item.id,
          field: item.value,
          previousStatus: item.status,
          newStatus: 'CONFIRMED',
          replyQuote: quoteText,
          timestamp: new Date().toISOString(),
        });
        return {
          ...item,
          type: 'Feature',
          status: 'CONFIRMED',
          value: summary,
          quote: quoteText,
          replyQuote: quoteText,
          start: null,
          end: null,
          origin: 'reply-loop',
          verified: true,
          explanation: `Features confirmed from client reply: "${quoteText}"`,
        };
      }
    }

    // 6. Design expectations / "modern" / "attractive"
    if (
      item.decisionKey === 'design_expectations' ||
      item.vagueTermId === 'modern' ||
      item.vagueTermId === 'attractive' ||
      item.vagueTermId === 'professional'
    ) {
      const clause = findMatchingClause(replyText, [
        /\b(?:figma|brand\s+(?:colors?|guide|kit)|minimalist|reference|https?:\/\/|color\s+palette|style\s+guide|dark\s+theme|light\s+theme)\b/i,
      ]);
      if (clause && !vagueInReply.some((v) => clause.text.toLowerCase().includes(v.quote.toLowerCase()) && !/https?:\/\/|figma|palette|brand/i.test(clause.text))) {
        updates.push({
          id: createId('chg'),
          requirementId: item.id,
          field: item.value,
          previousStatus: item.status,
          newStatus: 'CONFIRMED',
          replyQuote: clause.text,
          timestamp: new Date().toISOString(),
        });
        return {
          ...item,
          type: 'Constraint',
          status: 'CONFIRMED',
          value: `Design direction: ${clause.text}`,
          quote: clause.text,
          replyQuote: clause.text,
          start: null,
          end: null,
          origin: 'reply-loop',
          verified: true,
          explanation: `Design expectation clarified in client reply: "${clause.text}"`,
        };
      }
    }

    // 7. Definition of completion
    if (item.decisionKey === 'definition_of_done') {
      const clause = findMatchingClause(replyText, [
        /\b(?:deployed|live\s+on|vercel|netlify|hosted|tested|sign[-\s]?off|handoff|complete\s+when|done\s+when)\b/i,
      ]);
      if (clause) {
        updates.push({
          id: createId('chg'),
          requirementId: item.id,
          field: item.value,
          previousStatus: item.status,
          newStatus: 'CONFIRMED',
          replyQuote: clause.text,
          timestamp: new Date().toISOString(),
        });
        return {
          ...item,
          type: 'Constraint',
          status: 'CONFIRMED',
          value: `Completion criteria: ${clause.text}`,
          quote: clause.text,
          replyQuote: clause.text,
          start: null,
          end: null,
          origin: 'reply-loop',
          verified: true,
          explanation: `Completion criteria confirmed in client reply: "${clause.text}"`,
        };
      }
    }

    // 8. Platform or device
    if (item.decisionKey === 'platform_device') {
      const clause = findMatchingClause(replyText, [
        /\b(?:ios|android|desktop|mobile\s+and\s+desktop|mobile[-\s]?first|chrome|safari)\b/i,
      ]);
      if (clause) {
        updates.push({
          id: createId('chg'),
          requirementId: item.id,
          field: item.value,
          previousStatus: item.status,
          newStatus: 'CONFIRMED',
          replyQuote: clause.text,
          timestamp: new Date().toISOString(),
        });
        return {
          ...item,
          type: 'Constraint',
          status: 'CONFIRMED',
          value: `Platform support: ${clause.text}`,
          quote: clause.text,
          replyQuote: clause.text,
          start: null,
          end: null,
          origin: 'reply-loop',
          verified: true,
          explanation: `Confirmed from client reply: "${clause.text}"`,
        };
      }
    }

    // 9. Target users
    if (item.decisionKey === 'target_users') {
      const clause = findMatchingClause(replyText, [
        /\b(?:target\s+(?:users?|audience)|customers?|patients?|students?|small\s+businesses|b2b|b2c|freelancers)\b/i,
      ]);
      if (clause) {
        updates.push({
          id: createId('chg'),
          requirementId: item.id,
          field: item.value,
          previousStatus: item.status,
          newStatus: 'CONFIRMED',
          replyQuote: clause.text,
          timestamp: new Date().toISOString(),
        });
        return {
          ...item,
          type: 'Constraint',
          status: 'CONFIRMED',
          value: `Target users: ${clause.text}`,
          quote: clause.text,
          replyQuote: clause.text,
          start: null,
          end: null,
          origin: 'reply-loop',
          verified: true,
          explanation: `Confirmed from client reply: "${clause.text}"`,
        };
      }
    }

    // 10. Integrations
    if (item.decisionKey === 'integrations') {
      const clause = findMatchingClause(replyText, [
        /\b(?:stripe|paypal|hubspot|google\s+analytics|ga4|mailchimp|sendgrid|no\s+integrations?|none\s+needed)\b/i,
      ]);
      if (clause) {
        updates.push({
          id: createId('chg'),
          requirementId: item.id,
          field: item.value,
          previousStatus: item.status,
          newStatus: 'CONFIRMED',
          replyQuote: clause.text,
          timestamp: new Date().toISOString(),
        });
        return {
          ...item,
          type: 'Constraint',
          status: 'CONFIRMED',
          value: `Integrations: ${clause.text}`,
          quote: clause.text,
          replyQuote: clause.text,
          start: null,
          end: null,
          origin: 'reply-loop',
          verified: true,
          explanation: `Confirmed from client reply: "${clause.text}"`,
        };
      }
    }

    return item;
  });

  // Also add newly surfaced concrete features from reply if not already present
  const existingValues = new Set(updatedRequirements.map((r) => r.value.toLowerCase()));
  for (const newFeat of extractedFromReply.filter((r) => r.type === 'Feature')) {
    if (!existingValues.has(newFeat.value.toLowerCase())) {
      existingValues.add(newFeat.value.toLowerCase());
      updatedRequirements.push({
        ...newFeat,
        start: null,
        end: null,
        origin: 'reply-loop',
        replyQuote: newFeat.quote,
        quote: newFeat.quote,
        verified: true,
        explanation: `Added from client reply: "${newFeat.quote}"`,
      });
      updates.push({
        id: createId('chg'),
        requirementId: newFeat.id,
        field: newFeat.value,
        previousStatus: 'NONE',
        newStatus: 'CONFIRMED',
        replyQuote: newFeat.quote,
        timestamp: new Date().toISOString(),
      });
    }
  }

  return {
    updatedRequirements,
    updates,
    ambiguousNotes,
  };
}
