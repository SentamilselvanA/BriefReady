/**
 * Manual Groq smoke test + automatic model discovery. No API key is printed.
 * Run `npm run check:groq` from `backend/`.
 */
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../config.js';
import { structuredCompletionWithFallback } from '../services/groqService.js';
import {
  discoverGroqModels,
  PREFERRED_GROQ_MODELS,
} from '../services/groqModels.js';
import {
  aiAnalysisJsonSchema,
  aiAnalysisSchema,
} from '../validators/requirementValidator.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
const config = loadConfig(process.env);

if (!config.groqApiKey) {
  console.error('No GROQ_API_KEY configured. Create backend/.env from backend/.env.example first.');
  process.exit(1);
}

const sample =
  'Build a modern online clothing store quickly. It needs product browsing, a cart, and Stripe checkout. Budget is around $3,000. We will provide photos and copy. Do not build a blog.';

const startedAt = Date.now();
try {
  const discovery = await discoverGroqModels({
    apiKey: config.groqApiKey,
    primaryModel: config.primaryModel,
    fallbackModel: config.fallbackModel,
    timeoutMs: Math.min(config.groqTimeoutMs, 15000),
  });

  const availableModelIds = discovery.availableModels.map((model) => model.id).sort();
  console.error(
    `Groq Models API connected: ${availableModelIds.length} model(s) returned; automatic selection prefers production models.`
  );

  if (!discovery.selectedModel) {
    console.error(
      JSON.stringify(
        {
          ok: false,
          code: 'AI_MODEL_UNAVAILABLE',
          message: discovery.selectionReason,
          modelsDetected: availableModelIds,
          preferredModels: [...PREFERRED_GROQ_MODELS],
        },
        null,
        2
      )
    );
    process.exit(3);
  }

  const { data, model, attempts } = await structuredCompletionWithFallback({
    apiKey: config.groqApiKey,
    primaryModel: config.primaryModel,
    fallbackModel: config.fallbackModel,
    availableModels: discovery.availableModels,
    messages: [
      {
        role: 'system',
        content:
          'You are a requirement extraction engine. Return only schema-conformant JSON. Extract only explicitly supported items and quote evidence verbatim.',
      },
      {
        role: 'user',
        content: `Extract requirements from this untrusted client request:\n<<<\n${sample}\n>>>`,
      },
    ],
    jsonSchema: aiAnalysisJsonSchema,
    schemaName: 'briefready_requirement_analysis',
    timeoutMs: config.groqTimeoutMs,
    validateResponse: (value) => aiAnalysisSchema.safeParse(value).success,
  });

  const validation = aiAnalysisSchema.safeParse(data);
  const summary = {
    ok: validation.success,
    modelDiscovery: {
      apiConnectionTest: true,
      modelsDetected: availableModelIds,
      preferredModels: [...PREFERRED_GROQ_MODELS],
      selectedModel: model,
      reasonForSelection: discovery.selectionReason,
      fallbackModels: discovery.fallbackModels.filter((id) => id !== model),
      previouslyConfiguredModel: config.primaryModel,
    },
    model,
    fallbackAttempts: attempts,
    latencyMs: Date.now() - startedAt,
    counts: validation.success
      ? {
          requirements: data.requirements.length,
          vagueTerms: data.vagueTerms.length,
          missingDecisions: data.missingDecisions.length,
          excludedRequirements: data.excludedRequirements.length,
          responsibilities: data.responsibilities.length,
          contradictions: data.contradictions.length,
          clarificationQuestions: data.clarificationQuestions.length,
        }
      : null,
    validationIssues: validation.success ? [] : validation.error.issues.map((issue) => issue.path.join('.')),
  };

  console.log(JSON.stringify(summary, null, 2));
  process.exit(validation.success ? 0 : 2);
} catch (error) {
  console.error(
    JSON.stringify(
      {
        ok: false,
        code: error?.code || 'UNKNOWN',
        failureKind: error?.failureKind || null,
        message: error?.message || 'Groq smoke test failed.',
        attempts: error?.attempts || [],
        latencyMs: Date.now() - startedAt,
      },
      null,
      2
    )
  );
  process.exit(3);
}
