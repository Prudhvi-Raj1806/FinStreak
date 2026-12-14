import type { Transport } from './engine';
import type { ServerRow } from './store';

export interface HttpTransportOptions {
  /** Website origin that serves /api/sync, for example https://finstreak.example. */
  baseUrl: string;
  /** Returns the signed-in user's Firebase ID token. */
  getIdToken: () => Promise<string>;
  fetchImpl?: typeof fetch;
}

/** Talks to the website's sync routes. Every request carries the Firebase ID token. */
export function createHttpTransport(opts: HttpTransportOptions): Transport {
  const doFetch = opts.fetchImpl ?? fetch;
  const base = opts.baseUrl.replace(/\/+$/, '');

  async function authHeaders(): Promise<Record<string, string>> {
    return { authorization: `Bearer ${await opts.getIdToken()}` };
  }

  async function readOrThrow(res: Response): Promise<unknown> {
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const message = (body as { error?: string } | null)?.error ?? `HTTP ${res.status}`;
      throw new Error(`Sync failed: ${message}`);
    }
    return body;
  }

  return {
    async pull(table, since) {
      const url = `${base}/api/sync/pull?table=${encodeURIComponent(table)}&since=${encodeURIComponent(since)}`;
      const res = await doFetch(url, { headers: await authHeaders() });
      const body = (await readOrThrow(res)) as { rows: ServerRow[]; hasMore: boolean };
      return { rows: body.rows, hasMore: body.hasMore };
    },
    async push(table, rows) {
      const res = await doFetch(`${base}/api/sync/push`, {
        method: 'POST',
        headers: { ...(await authHeaders()), 'content-type': 'application/json' },
        body: JSON.stringify({ table, rows }),
      });
      return (await readOrThrow(res)) as { accepted: number };
    },
  };
}
