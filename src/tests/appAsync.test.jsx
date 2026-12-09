import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
  requestAnalysisStream: vi.fn(),
  requestReplyAnalysis: vi.fn(),
}));

vi.mock('../services/apiClient.js', () => ({
  requestAnalysisStream: mocks.requestAnalysisStream,
  requestReplyAnalysis: mocks.requestReplyAnalysis,
  ApiError: class ApiError extends Error {
    constructor(code, message, status = 0) {
      super(message);
      this.name = 'ApiError';
      this.code = code;
      this.status = status;
    }
  },
}));

const { default: App } = await import('../App.jsx');

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function finalResult(text, value) {
  const start = text.indexOf(value);
  return {
    originalRequest: text,
    requirements: [
      {
        id: 'r1',
        type: 'Feature',
        subType: null,
        value,
        status: 'CONFIRMED',
        classification: 'CONFIRMED',
        quote: value,
        start: Math.max(0, start),
        end: Math.max(0, start) + value.length,
        origin: 'ai',
        source: 'ai',
        verified: true,
        needsReview: false,
        priority: 'SCOPE-CHANGING',
      },
    ],
    truthGuardWarnings: [],
    truthGuardStats: { checked: 1, passed: 1, downgraded: 0, needsReview: 0 },
    contradictions: [],
    checklist: [],
    meta: {
      engine: 'ai',
      model: 'openai/gpt-oss-120b',
      groqCalled: true,
      aiSucceeded: true,
      aiDurationMs: 12,
      latencyMs: 20,
      truthGuard: { checked: 1, passed: 1, downgraded: 0, needsReview: 0 },
      secondPass: {
        ran: true,
        mode: 'deterministic-second-pass',
        checked: 1,
        passed: 1,
        flagged: 0,
        downgraded: 0,
        duplicatesRemoved: 0,
      },
      aiSecondPass: false,
      secondPassRan: true,
    },
  };
}

describe('AI-first async analysis flow', () => {
  beforeEach(() => {
    mocks.requestAnalysisStream.mockReset();
    mocks.requestReplyAnalysis.mockReset();
    mocks.requestReplyAnalysis.mockRejectedValue(new Error('no backend in test'));
  });

  it('stays in loading until the final result, disables Analyse, and clears previous results', async () => {
    const user = userEvent.setup();
    const firstText = 'Build a modern website quickly.';
    const secondText = 'Build an online clothing store with login.';
    const second = deferred();
    let progressCallback;

    mocks.requestAnalysisStream
      .mockResolvedValueOnce(finalResult(firstText, 'First result'))
      .mockImplementationOnce((text, options) => {
        progressCallback = options.onProgress;
        return second.promise;
      });

    render(<App />);
    await user.click(screen.getByRole('button', { name: /Load Sample: "Build a modern website quickly\."/i }));
    expect(await screen.findByText('First result')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Paste Client Project Request/i), secondText);
    await user.click(screen.getByRole('button', { name: /^Analyse Request$/i }));

    // Loading state with staged progress; Analyse disabled; stale result gone.
    const analyseButton = screen.getByRole('button', { name: /Analysing Request/i });
    expect(analyseButton).toBeDisabled();
    expect(screen.queryByText('First result')).not.toBeInTheDocument();
    expect(screen.queryByText(/Awaiting Request/i)).not.toBeInTheDocument();

    await act(async () => {
      progressCallback('groq_started');
    });
    expect(await screen.findByText('Waiting for Groq response')).toBeInTheDocument();
    expect(screen.getByText('Sending request to AI')).toBeInTheDocument();

    // Still loading — no result shown before the backend finally returns.
    expect(screen.queryByText('Second result')).not.toBeInTheDocument();

    await act(async () => {
      second.resolve(finalResult(secondText, 'Second result'));
    });
    expect(await screen.findByText('Second result')).toBeInTheDocument();
    expect(screen.queryByText('Waiting for Groq response')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Analyse Request$/i })).not.toBeDisabled();
  });

  it('does not let an older slower response overwrite a newer request', async () => {
    const user = userEvent.setup();
    const older = deferred();
    const newer = deferred();
    const olderText = 'Build a modern website quickly.';
    const newerText =
      'Need a React e-commerce website with user login, registration, product search, and Stripe checkout for our boutique clothing customers. We need 6 pages, budget is $4,500, and launch deadline is November 15. We will provide all product photos and copy, and it should look sleek and user-friendly.';

    mocks.requestAnalysisStream
      .mockImplementationOnce(() => older.promise)
      .mockImplementationOnce(() => newer.promise);

    render(<App />);
    await user.click(screen.getByRole('button', { name: /Load Sample: "Build a modern website quickly\."/i }));
    await user.click(screen.getByRole('button', { name: /Detailed Storefront/i }));

    await act(async () => {
      newer.resolve(finalResult(newerText, 'Newer result'));
    });
    expect(await screen.findByText('Newer result')).toBeInTheDocument();

    // The older request completes afterwards; it must be ignored.
    await act(async () => {
      older.resolve(finalResult(olderText, 'Older result'));
    });
    expect(screen.queryByText('Older result')).not.toBeInTheDocument();
    expect(screen.getByText('Newer result')).toBeInTheDocument();
  });

  it('prevents duplicate Analyse submissions while a request is in flight', async () => {
    const user = userEvent.setup();
    const pending = deferred();
    mocks.requestAnalysisStream.mockImplementationOnce(() => pending.promise);

    render(<App />);
    await user.type(screen.getByLabelText(/Paste Client Project Request/i), 'Build a website with login.');
    const button = screen.getByRole('button', { name: /^Analyse Request$/i });
    await user.click(button);
    expect(mocks.requestAnalysisStream).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();

    // Second click on the disabled button must not start another request.
    await user.click(button).catch(() => {});
    expect(mocks.requestAnalysisStream).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve(finalResult('Build a website with login.', 'Login feature'));
    });
    expect(await screen.findByText('Login feature')).toBeInTheDocument();
  });

  it('labels a backend failure as RULE-BASED FALLBACK with the reason, never as AI', async () => {
    const user = userEvent.setup();
    const failure = new Error('Could not reach the analysis service. Rule-based analysis is still available.');
    failure.name = 'ApiError';
    failure.code = 'NETWORK_ERROR';
    failure.status = 0;
    mocks.requestAnalysisStream.mockRejectedValueOnce(failure);

    render(<App />);
    await user.click(screen.getByRole('button', { name: /Load Sample: "Build a modern website quickly\."/i }));

    const labels = await screen.findAllByText(/RULE-BASED FALLBACK/);
    expect(labels.length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('AI semantic extraction')).not.toBeInTheDocument();
    expect(await screen.findByText(/backend could not be reached/i)).toBeInTheDocument();
  });
});
