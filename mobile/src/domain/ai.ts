/**
 * Prompt and error text for FIN AI. Kept free of React so it can be tested.
 * The model only sees aggregated numbers that the app has already computed.
 */

export interface AiTurn {
  role: 'user' | 'ai';
  text: string;
}

export const AI_HISTORY_TURNS = 6;

/** Builds the prompt: the user's monthly totals, the recent chat, and the new question. */
export function buildAiPrompt(summary: string, history: readonly AiTurn[], question: string): string {
  const recent = history.slice(-AI_HISTORY_TURNS).map((m) => `${m.role === 'user' ? 'User' : 'FIN AI'}: ${m.text}`);
  return [
    'You are FIN AI, a friendly personal finance assistant inside the FinStreak app.',
    'Answer briefly, in plain language, using only the numbers below. Do not give regulated investment advice.',
    '',
    'This month (in INR):',
    summary,
    '',
    ...(recent.length > 0 ? ['Conversation so far:', ...recent, ''] : []),
    `User: ${question}`,
    'FIN AI:',
  ].join('\n');
}

/** Turns a status from the AI endpoint into a sentence for the user. */
export function aiErrorMessage(status: number, error?: string): string {
  if (status === 401) return 'Sign in to use FIN AI.';
  if (status === 403) return 'Create an account to use FIN AI.';
  if (status === 429) return 'You have reached today’s FIN AI limit. Try again tomorrow.';
  if (status === 503) return 'FIN AI is not set up on the server yet.';
  if (status === 502) return 'FIN AI is busy right now. Try again in a moment.';
  return error ?? 'FIN AI could not answer. Try again.';
}
