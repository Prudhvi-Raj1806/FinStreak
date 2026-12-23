import { useEffect, useRef, useState } from 'react';
import * as Crypto from 'expo-crypto';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSession } from '@/auth/session';
import { apiBaseUrl } from '@/sync/SyncProvider';
import { CHECKOUT_AVAILABLE, PLAN_NAME, PLAN_PRICE, buyPremium, fetchPremiumStatus, type PlanId, type PremiumStatus } from '@/premium/billing';
import { colors, makeStyles } from '@/ui/theme';

const PLANS: PlanId[] = ['monthly', 'yearly'];

/** A key for one purchase attempt. The server returns the same order for the same key. */
function newAttemptKey(): string {
  return Array.from(Crypto.getRandomBytes(16), (b) => b.toString(16).padStart(2, '0')).join('');
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong. Try again.';
}

/** Shows premium status and lets a signed-in account buy a plan through Razorpay. */
export function PremiumCard() {
  const styles = useStyles();
  const session = useSession();
  const baseUrl = apiBaseUrl();
  const signedIn = session.status === 'signedIn';
  const [status, setStatus] = useState<PremiumStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { getIdToken, email } = session;
  const attemptKey = useRef<string | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    if (!signedIn || !baseUrl) return;
    let alive = true;
    getIdToken()
      .then((token) => (token ? fetchPremiumStatus(baseUrl, token) : null))
      .then((next) => {
        if (alive && next) setStatus(next);
      })
      .catch((e: unknown) => {
        if (alive) setError(messageOf(e));
      });
    return () => {
      alive = false;
    };
  }, [signedIn, baseUrl, getIdToken]);

  const buy = async (plan: PlanId) => {
    if (!CHECKOUT_AVAILABLE || !baseUrl || inFlight.current) return;
    inFlight.current = true;
    if (!attemptKey.current) attemptKey.current = newAttemptKey();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Sign in to upgrade.');
      const result = await buyPremium({ baseUrl, token, plan, email, idempotencyKey: attemptKey.current });
      if (result) {
        attemptKey.current = null;
        setStatus(result);
        setNotice('Premium is on. Thank you.');
      }
    } catch (e) {
      setError(messageOf(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  if (!baseUrl) {
    return (
      <View style={styles.card}>
        <Text style={styles.muted}>{CHECKOUT_AVAILABLE ? 'Upgrades are not available in this build.' : 'Premium status is unavailable.'}</Text>
      </View>
    );
  }

  if (!signedIn) {
    return (
      <View style={styles.card}>
        <Text style={styles.muted}>{CHECKOUT_AVAILABLE ? 'Sign in to upgrade to Premium.' : 'Sign in to see your Premium status.'}</Text>
      </View>
    );
  }

  if (status?.premium) {
    const plan = status.plan ? PLAN_NAME[status.plan] : 'Premium';
    const until = status.expiresAt ? ` until ${status.expiresAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : '';
    return (
      <View style={styles.card}>
        <Text style={styles.rowName}>Premium is on</Text>
        <Text style={styles.muted}>{`${plan}, active${until}.`}</Text>
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      </View>
    );
  }

  if (!CHECKOUT_AVAILABLE) {
    const message = session.isGuest
      ? 'Sign in to see your Premium status.'
      : error
        ? 'Could not load Premium status.'
        : status
          ? 'Premium is not active on this account.'
          : 'Checking Premium status…';
    return (
      <View style={styles.card}>
        <Text style={styles.rowName}>Premium</Text>
        <Text style={styles.muted}>{message}</Text>
      </View>
    );
  }

  if (session.isGuest) {
    return (
      <View style={styles.card}>
        <Text style={styles.rowName}>Premium</Text>
        <Text style={styles.muted}>Create an account before you upgrade, so premium stays with you if you change devices.</Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.rowName}>Premium</Text>
      <Text style={styles.muted}>One-time payment. No automatic renewal.</Text>
      <View style={styles.plans}>
        {PLANS.map((plan) => (
          <Pressable
            key={plan}
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void buy(plan)}
            style={({ pressed }) => [styles.plan, (pressed || busy) && styles.pressed]}
          >
            <Text style={styles.planName}>{PLAN_NAME[plan]}</Text>
            <Text style={styles.planPrice}>{PLAN_PRICE[plan]}</Text>
          </Pressable>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 8, gap: 6 },
    rowName: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    muted: { fontSize: 13, color: colors.textGray, lineHeight: 18 },
    plans: { flexDirection: 'row', gap: 10, marginTop: 8 },
    plan: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 14,
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.accent,
    },
    planName: { fontSize: 14, fontWeight: '700', color: colors.white },
    planPrice: { fontSize: 12, color: colors.white },
    pressed: { opacity: 0.6 },
    error: { fontSize: 13, color: colors.expense, marginTop: 6 },
    notice: { fontSize: 13, color: colors.primary, marginTop: 6, fontWeight: '600' },
  }),
);
