import { aiErrorMessage } from '@/domain/ai';
import { apiBaseUrl } from '@/sync/SyncProvider';

/**
 * Sends one prompt to FIN AI through the server, which holds the model key, and
 * returns the reply text. Throws when the request cannot be made at all.
 */
export async function askFinAi(token: string | null, prompt: string): Promise<string> {
  const base = apiBaseUrl();
  if (!base) throw new Error('FIN AI needs the API address in this build.');
  if (!token) throw new Error('Sign in to use FIN AI.');
  const res = await fetch(`${base}/api/ai/generate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ prompt }),
  });
  const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
  return res.ok && data.text ? data.text : aiErrorMessage(res.status, data.error);
}
