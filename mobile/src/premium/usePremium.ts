import { useEffect, useState } from 'react';
import { useSession } from '@/auth/session';
import { apiBaseUrl } from '@/sync/SyncProvider';
import { fetchPremiumStatus } from '@/premium/billing';

/**
 * Whether the signed-in account has premium: true or false, or null while the
 * server's answer is still loading. A signed-out user is never premium.
 */
export function usePremium(): boolean | null {
  const session = useSession();
  const baseUrl = apiBaseUrl();
  const signedIn = session.status === 'signedIn';
  const { getIdToken } = session;
  const [premium, setPremium] = useState<boolean | null>(null);

  useEffect(() => {
    if (!signedIn || !baseUrl) return;
    let alive = true;
    getIdToken()
      .then((token) => (token ? fetchPremiumStatus(baseUrl, token) : null))
      .then((status) => {
        if (alive && status) setPremium(status.premium);
      })
      .catch(() => {
        if (alive) setPremium(false);
      });
    return () => {
      alive = false;
    };
  }, [signedIn, baseUrl, getIdToken]);

  if (!signedIn || !baseUrl) return false;
  return premium;
}
