import { z } from 'zod';

export const REQUIREMENT_CATEGORIES = [
  'deliverable',
  'feature',
  'technical_constraint',
  'numeric_constraint',
  'design_quality',
  'responsibility',
  'uncertainty',
];

export const REQUIREMENT_STATUSES = ['confirmed', 'unclear', 'missing', 'excluded'];
export const PRIORITIES = ['blocking', 'scope-changing', 'nice-to-settle'];
export const RESPONSIBILITY_TYPES = [
  'client',
  'developer',
  'user_actor',
  'feature_performer',
  'asset_owner',
  'third_party',
  'unknown',
];

const requirementItemSchema = z.object({
  id: z.string().max(80),
  name: z.string().min(1).max(220),
  category: z.enum(REQUIREMENT_CATEGORIES),
  actor: z.string().max(160),
  action: z.string().max(160),
  object: z.string().max(240),
  status: z.enum(REQUIREMENT_STATUSES),
  evidenceQuote: z.string().max(600),
  reason: z.string().max(700),
  priority: z.enum(PRIORITIES),
});

const vagueTermSchema = z.object({
  quote: z.string().max(300),
  term: z.string().max(120),
  whyUnclear: z.string().max(500),
  clarificationNeeded: z.string().max(500),
  priority: z.enum(PRIORITIES),
});

const missingDecisionSchema = z.object({
  key: z.string().max(80),
  label: z.string().min(1).max(180),
  question: z.string().min(1).max(500),
  priority: z.enum(PRIORITIES),
  reason: z.string().max(500),
});

const excludedRequirementSchema = z.object({
  name: z.string().min(1).max(220),
  quote: z.string().max(600),
  reason: z.string().max(500),
});

const responsibilitySchema = z.object({
  actor: z.string().min(1).max(160),
  responsibilityType: z.enum(RESPONSIBILITY_TYPES),
  description: z.string().min(1).max(300),
  quote: z.string().max(600),
  status: z.enum(['confirmed', 'unclear']),
});

const contradictionSchema = z.object({
  description: z.string().min(1).max(500),
  quotes: z.array(z.string().max(500)).max(6),
});

const clarificationQuestionSchema = z.object({
  question: z.string().min(1).max(500),
  priority: z.enum(PRIORITIES),
  topic: z.string().max(160),
});

export const aiAnalysisSchema = z.object({
  requirements: z.array(requirementItemSchema).max(80),
  vagueTerms: z.array(vagueTermSchema).max(40),
  missingDecisions: z.array(missingDecisionSchema).max(30),
  excludedRequirements: z.array(excludedRequirementSchema).max(30),
  responsibilities: z.array(responsibilitySchema).max(40),
  contradictions: z.array(contradictionSchema).max(20),
  clarificationQuestions: z.array(clarificationQuestionSchema).max(30),
});

const replyAnswerSchema = z.object({
  requirementId: z.string().max(120),
  status: z.enum(['confirmed', 'unclear', 'excluded']),
  value: z.string().max(240),
  evidenceQuote: z.string().max(500),
  reason: z.string().max(500),
});

const newReplyRequirementSchema = z.object({
  name: z.string().min(1).max(220),
  category: z.enum(REQUIREMENT_CATEGORIES),
  actor: z.string().max(160),
  action: z.string().max(160),
  object: z.string().max(240),
  evidenceQuote: z.string().max(500),
  reason: z.string().max(500),
  priority: z.enum(PRIORITIES),
});

const ambiguousReplyNoteSchema = z.object({
  requirementId: z.string().max(120),
  reason: z.string().min(1).max(500),
  evidenceQuote: z.string().max(500),
});

export const aiReplySchema = z.object({
  answers: z.array(replyAnswerSchema).max(60),
  newRequirements: z.array(newReplyRequirementSchema).max(30),
  ambiguousNotes: z.array(ambiguousReplyNoteSchema).max(30),
});

/**
 * Hand-written JSON Schema for Groq strict structured outputs.
 * Every object is fully required and additionalProperties is false.
 */
export const aiAnalysisJsonSchema = {
  type: 'object',
  properties: {
    requirements: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          category: { type: 'string', enum: REQUIREMENT_CATEGORIES },
          actor: { type: 'string' },
          action: { type: 'string' },
          object: { type: 'string' },
          status: { type: 'string', enum: REQUIREMENT_STATUSES },
          evidenceQuote: { type: 'string' },
          reason: { type: 'string' },
          priority: { type: 'string', enum: PRIORITIES },
        },
        required: [
          'id',
          'name',
          'category',
          'actor',
          'action',
          'object',
          'status',
          'evidenceQuote',
          'reason',
          'priority',
        ],
        additionalProperties: false,
      },
    },
    vagueTerms: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          quote: { type: 'string' },
          term: { type: 'string' },
          whyUnclear: { type: 'string' },
          clarificationNeeded: { type: 'string' },
          priority: { type: 'string', enum: PRIORITIES },
        },
        required: ['quote', 'term', 'whyUnclear', 'clarificationNeeded', 'priority'],
        additionalProperties: false,
      },
    },
    missingDecisions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          label: { type: 'string' },
          question: { type: 'string' },
          priority: { type: 'string', enum: PRIORITIES },
          reason: { type: 'string' },
        },
        required: ['key', 'label', 'question', 'priority', 'reason'],
        additionalProperties: false,
      },
    },
    excludedRequirements: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          quote: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['name', 'quote', 'reason'],
        additionalProperties: false,
      },
    },
    responsibilities: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          actor: { type: 'string' },
          responsibilityType: { type: 'string', enum: RESPONSIBILITY_TYPES },
          description: { type: 'string' },
          quote: { type: 'string' },
          status: { type: 'string', enum: ['confirmed', 'unclear'] },
        },
        required: ['actor', 'responsibilityType', 'description', 'quote', 'status'],
        additionalProperties: false,
      },
    },
    contradictions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          description: { type: 'string' },
          quotes: { type: 'array', items: { type: 'string' } },
        },
        required: ['description', 'quotes'],
        additionalProperties: false,
      },
    },
    clarificationQuestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          priority: { type: 'string', enum: PRIORITIES },
          topic: { type: 'string' },
        },
        required: ['question', 'priority', 'topic'],
        additionalProperties: false,
      },
    },
  },
  required: [
    'requirements',
    'vagueTerms',
    'missingDecisions',
    'excludedRequirements',
    'responsibilities',
    'contradictions',
    'clarificationQuestions',
  ],
  additionalProperties: false,
};

export const aiReplyJsonSchema = {
  type: 'object',
  properties: {
    answers: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          requirementId: { type: 'string' },
          status: { type: 'string', enum: ['confirmed', 'unclear', 'excluded'] },
          value: { type: 'string' },
          evidenceQuote: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['requirementId', 'status', 'value', 'evidenceQuote', 'reason'],
        additionalProperties: false,
      },
    },
    newRequirements: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          category: { type: 'string', enum: REQUIREMENT_CATEGORIES },
          actor: { type: 'string' },
          action: { type: 'string' },
          object: { type: 'string' },
          evidenceQuote: { type: 'string' },
          reason: { type: 'string' },
          priority: { type: 'string', enum: PRIORITIES },
        },
        required: [
          'name',
          'category',
          'actor',
          'action',
          'object',
          'evidenceQuote',
          'reason',
          'priority',
        ],
        additionalProperties: false,
      },
    },
    ambiguousNotes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          requirementId: { type: 'string' },
          reason: { type: 'string' },
          evidenceQuote: { type: 'string' },
        },
        required: ['requirementId', 'reason', 'evidenceQuote'],
        additionalProperties: false,
      },
    },
  },
  required: ['answers', 'newRequirements', 'ambiguousNotes'],
  additionalProperties: false,
};
