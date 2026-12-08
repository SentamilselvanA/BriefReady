import { describe, it, expect } from 'vitest';
import { detectVagueWords } from '../services/vagueWordDetector.js';

describe('detectVagueWords', () => {
  it('detects vague terms with exact quotes, positions, and interpretation forks', () => {
    const text = 'Build a modern website quickly.';
    const vague = detectVagueWords(text);

    expect(vague.length).toBe(2);
    expect(vague[0].status).toBe('UNCLEAR');
    expect(vague[0].quote).toBe('modern website');
    expect(text.slice(vague[0].start, vague[0].end)).toBe('modern website');
    expect(vague[0].interpretationForks.length).toBeGreaterThanOrEqual(2);

    expect(vague[1].status).toBe('UNCLEAR');
    expect(vague[1].quote).toBe('quickly');
    expect(text.slice(vague[1].start, vague[1].end)).toBe('quickly');
  });

  it('adapts interpretation context for "fast" when near performance terms', () => {
    const perfText = 'Need a dashboard with fast page load performance.';
    const vague = detectVagueWords(perfText);

    const fastItem = vague.find((v) => v.vagueTermId === 'fast');
    expect(fastItem).toBeDefined();
    expect(fastItem.whyUnclear.toLowerCase()).toContain('performance');
  });

  it('detects open-ended scope phrasing like "etc." and "ASAP"', () => {
    const text = 'Add user profiles, alerts, etc. and finish ASAP.';
    const vague = detectVagueWords(text);

    const labels = vague.map((v) => v.vagueTermId);
    expect(labels).toContain('open-ended-etc');
    expect(labels).toContain('asap-urgent');
  });
});
