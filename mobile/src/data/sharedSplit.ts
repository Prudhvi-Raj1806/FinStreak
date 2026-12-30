import { apiBaseUrl } from '@/sync/SyncProvider';

/**
 * Calls to the shared split routes. These need the internet: a shared group is
 * read from the server each time, and it is never copied to this phone.
 */
export interface ShareInfo {
  shareId: string;
  code: string;
  ownerLabel: string;
}

export interface SharedGroupRef {
  shareId: string;
  ownerLabel: string;
  groupName: string;
}

export interface SharedSnapshot {
  groupName: string;
  ownerLabel: string;
  members: { key: string; name: string }[];
  expenses: { id: string; description: string; amountPaise: number; paidBy: string; sharedWith: string[]; spentOn: string }[];
  settlements: { id: string; from: string; to: string; amountPaise: number; settledOn: string }[];
}

async function call<T>(token: string, path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const base = apiBaseUrl();
  if (!base) throw new Error('Shared groups are not available in this build.');
  let res: Response;
  try {
    res = await fetch(`${base}/api/split/${path}`, {
      method: init?.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new Error('Needs an internet connection. Try again when you are online.');
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again.');
  return data;
}

export async function getShare(token: string, groupId: string): Promise<ShareInfo | null> {
  const data = await call<{ share: ShareInfo | null }>(token, `share?groupId=${encodeURIComponent(groupId)}`);
  return data.share;
}

export function createShare(token: string, groupId: string, ownerLabel: string): Promise<ShareInfo> {
  return call<{ share: ShareInfo }>(token, 'share', { method: 'POST', body: { groupId, ownerLabel } }).then((d) => d.share);
}

export function revokeShare(token: string, shareId: string): Promise<void> {
  return call<{ ok: true }>(token, 'revoke', { method: 'POST', body: { shareId } }).then(() => undefined);
}

export function joinShare(token: string, code: string): Promise<SharedGroupRef> {
  return call<SharedGroupRef>(token, 'join', { method: 'POST', body: { code } });
}

export function listShared(token: string): Promise<SharedGroupRef[]> {
  return call<{ groups: SharedGroupRef[] }>(token, 'shared').then((d) => d.groups);
}

export function getShared(token: string, shareId: string): Promise<SharedSnapshot> {
  return call<SharedSnapshot>(token, `shared?shareId=${encodeURIComponent(shareId)}`);
}

export function leaveShared(token: string, shareId: string): Promise<void> {
  return call<{ ok: true }>(token, 'leave', { method: 'POST', body: { shareId } }).then(() => undefined);
}
