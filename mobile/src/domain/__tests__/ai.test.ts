import { aiErrorMessage, buildAiPrompt } from '@/domain/ai';

describe('buildAiPrompt', () => {
  it('includes the summary and the question, with no history on the first turn', () => {
    const p = buildAiPrompt('Expenses: ₹100', [], 'Where did it go?');
    expect(p).toContain('Expenses: ₹100');
    expect(p).toContain('User: Where did it go?');
    expect(p).not.toContain('Conversation so far');
  });

  it('keeps only the last six turns of history', () => {
    const history = Array.from({ length: 10 }, (_, i) => ({ role: 'user' as const, text: `q${i}` }));
    const p = buildAiPrompt('s', history, 'now');
    expect(p).not.toContain('q3\n');
    expect(p).toContain('User: q4');
    expect(p).toContain('User: q9');
  });
});

describe('aiErrorMessage', () => {
  it('explains each status', () => {
    expect(aiErrorMessage(403)).toMatch(/Create an account/);
    expect(aiErrorMessage(429)).toMatch(/limit/);
    expect(aiErrorMessage(503)).toMatch(/not set up/);
    expect(aiErrorMessage(502)).toMatch(/busy/);
  });

  it('falls back to the server error text', () => {
    expect(aiErrorMessage(500, 'boom')).toBe('boom');
    expect(aiErrorMessage(500)).toMatch(/could not answer/);
  });
});
