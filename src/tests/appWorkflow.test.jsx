import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App.jsx';

describe('BriefReady UI Workflow', () => {
  it('shows validation error for empty request and analyses sample request on click', async () => {
    // No backend in tests: the API client fails fast and App falls back to
    // the local rule engine (labelled as fallback). Mocking fetch keeps this
    // deterministic regardless of any local frontend .env base URL.
    global.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const user = userEvent.setup();
    render(<App />);

    // 1. Empty submit shows validation message
    await user.click(screen.getByRole('button', { name: /Analyse Request/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /Please paste or enter a client project request/i
    );

    // 2. Load sample request
    await user.click(
      screen.getByRole('button', {
        name: /Load Sample: "Build a modern website quickly\."/i,
      })
    );

    // Original request preserved verbatim (async analysis: wait for it)
    expect(
      await screen.findByLabelText(/Original client request with clickable evidence highlights/i)
    ).toHaveTextContent('Build a modern website quickly.');

    // Confirmed, Unclear, and Missing classifications are shown
    expect(screen.getByText('Website')).toBeInTheDocument();
    expect(screen.getByText('Budget')).toBeInTheDocument();

    // 3. Edit and delete a requirement
    await user.click(screen.getByRole('button', { name: /Delete Budget/i }));
    expect(screen.queryByRole('heading', { name: 'Budget' })).not.toBeInTheDocument();

    // 4. Switch to Interpretation Forks tab
    await user.click(screen.getByRole('tab', { name: /Interpretation Forks/i }));
    expect(
      screen.getByText(/Possible Interpretations — NOT Client Requirements/i)
    ).toBeInTheDocument();

    // 5. Switch to Editable Project Brief tab
    await user.click(screen.getByRole('tab', { name: /Editable Project Brief/i }));
    expect(screen.getByText('Website Project Brief (Draft)')).toBeInTheDocument();
    expect(screen.getAllByText('To be confirmed').length).toBeGreaterThanOrEqual(1);

    // 6. Switch to Checklist & Questions tab and add a custom task
    await user.click(screen.getByRole('tab', { name: /Checklist & Questions/i }));
    await user.type(
      screen.getByLabelText(/Add custom checklist task/i),
      'Send kickoff calendar invite'
    );
    await user.click(screen.getByRole('button', { name: /^Add$/i }));
    expect(screen.getByText('Send kickoff calendar invite')).toBeInTheDocument();

    // 7. Switch to Client Reply Loop tab and process an answer
    await user.click(screen.getByRole('tab', { name: /Client Reply Loop/i }));
    const replyBox = screen.getByLabelText(/Paste client reply/i);
    await user.type(replyBox, 'We need 5 pages and we will provide copy and photos.');
    await user.click(screen.getByRole('button', { name: /Process Client Reply/i }));

    expect(screen.getByText(/Latest Reply Processing Result/i)).toBeInTheDocument();
  });
});
