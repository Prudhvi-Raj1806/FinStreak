import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Crypto from 'expo-crypto';
import { useSession } from '@/auth/session';
import { buyPremium, type PlanId } from '@/premium/billing';
import { usePremium } from '@/premium/usePremium';
import { apiBaseUrl } from '@/sync/SyncProvider';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * The Flutter app's Premium screen: the title, the feature list, the Monthly and
 * Yearly plans (Yearly is the default and says Save 37%), and Continue to payment.
 * The payment is the same Razorpay flow as the Settings card.
 */
const GREEN = '#2E7D32';
const GOLD = '#D4AF37';
const FEATURES = [
  'AI Financial Coach',
  'Smart Saving Suggestions',
  'WhatsApp Alerts & Summaries',
  'Anomaly & Duplicate Detection',
  'Spending Psychology Analysis',
  'AI Goal Planning',
  'Predictive Analytics',
  'Priority Support',
];

/** A key for one purchase attempt. The server returns the same order for the same key. */
function newAttemptKey(): string {
  return Array.from(Crypto.getRandomBytes(16), (b) => b.toString(16).padStart(2, '0')).join('');
}

export default function PremiumScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const premium = usePremium();
  const baseUrl = apiBaseUrl();
  const [plan, setPlan] = useState<PlanId>('yearly');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef<string | null>(null);

  async function buy() {
    if (!baseUrl || busy) return;
    if (!attempt.current) attempt.current = newAttemptKey();
    setBusy(true);
    setError(null);
    try {
      const token = await session.getIdToken();
      if (!token) throw new Error('Sign in to upgrade.');
      const result = await buyPremium({ baseUrl, token, plan, email: session.email, idempotencyKey: attempt.current });
      if (result) {
        attempt.current = null;
        goBack();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  let body: React.ReactNode;
  if (premium === true) {
    body = (
      <View style={styles.notice}>
        <Ionicons name="ribbon" size={22} color={GOLD} />
        <Text style={styles.noticeText}>Premium is on. Thank you.</Text>
      </View>
    );
  } else if (!baseUrl) {
    body = <Text style={styles.muted}>Upgrades are not available in this build.</Text>;
  } else if (session.status !== 'signedIn') {
    body = <Text style={styles.muted}>Sign in to upgrade to premium.</Text>;
  } else {
    body = (
      <>
        <View style={styles.plans}>
          <PlanCard
            name="Monthly"
            price="₹199"
            unit="/ month"
            selected={plan === 'monthly'}
            onPress={() => setPlan('monthly')}
            styles={styles}
          />
          <PlanCard
            name="Yearly"
            price="₹1,499"
            unit="/ year"
            selected={plan === 'yearly'}
            onPress={() => setPlan('yearly')}
            styles={styles}
            badge="Save 37%"
            popular
          />
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void buy()} style={[styles.cta, busy && styles.ctaBusy]}>
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.ctaText}>Continue to payment</Text>}
        </Pressable>
        <Text style={styles.fine}>Pay once, no auto-renewal  ·  Payments by Razorpay</Text>
      </>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
          <Ionicons name="close" size={24} color={colors.textDark} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.brand}>
          <Ionicons name="ribbon" size={28} color={GOLD} />
          <Text style={styles.brandText}>FinStreak</Text>
        </View>
        <Text style={styles.headline}>Unlock Financial Superpowers</Text>
        <Text style={styles.subhead}>FinStreak Premium</Text>

        <View style={styles.features}>
          {FEATURES.map((f) => (
            <View key={f} style={styles.feature}>
              <View style={styles.check}>
                <Ionicons name="checkmark" size={14} color="#FFFFFF" />
              </View>
              <Text style={styles.featureText}>{f}</Text>
            </View>
          ))}
        </View>

        {body}
      </ScrollView>
    </View>
  );
}

function PlanCard({
  name,
  price,
  unit,
  selected,
  onPress,
  styles,
  badge,
  popular,
}: {
  name: string;
  price: string;
  unit: string;
  selected: boolean;
  onPress: () => void;
  styles: Styles;
  badge?: string;
  popular?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.plan, selected && styles.planOn]}
    >
      {popular ? (
        <View style={styles.popular}>
          <Text style={styles.popularText}>Most Popular</Text>
        </View>
      ) : null}
      <Text style={styles.planName}>{name}</Text>
      <Text style={styles.planPrice}>{price}</Text>
      <Text style={styles.planUnit}>{unit}</Text>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', justifyContent: 'flex-start', paddingHorizontal: 12, paddingVertical: 8 },
    close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    content: { paddingHorizontal: 20, paddingBottom: 32 },
    brand: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
    brandText: { marginLeft: 8, fontFamily: FONT.bold, fontSize: 22, color: colors.textDark },
    headline: { marginTop: 14, fontFamily: FONT.bold, fontSize: 26, color: colors.textDark },
    subhead: { marginTop: 4, fontFamily: FONT.bold, fontSize: 20, color: GREEN },
    features: { marginTop: 18, gap: 12 },
    feature: { flexDirection: 'row', alignItems: 'center' },
    check: { width: 24, height: 24, borderRadius: 12, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    featureText: { marginLeft: 12, fontFamily: FONT.medium, fontSize: 14, color: colors.chipText },
    plans: { flexDirection: 'row', gap: 12, marginTop: 24 },
    plan: {
      flex: 1,
      paddingVertical: 16,
      paddingHorizontal: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.surface,
    },
    planOn: { borderWidth: 2, borderColor: GREEN },
    popular: { alignSelf: 'flex-start', marginBottom: 8, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: GREEN },
    popularText: { fontFamily: FONT.bold, fontSize: 11, color: '#FFFFFF' },
    planName: { fontFamily: FONT.semibold, fontSize: 14, color: colors.textLight },
    planPrice: { marginTop: 6, fontFamily: FONT.bold, fontSize: 24, color: colors.textDark },
    planUnit: { fontFamily: FONT.regular, fontSize: 13, color: colors.textLight },
    badge: { alignSelf: 'flex-start', marginTop: 10, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: '#DCFCE7' },
    badgeText: { fontFamily: FONT.bold, fontSize: 10, color: '#065F46' },
    cta: { height: 56, marginTop: 24, borderRadius: 16, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    ctaBusy: { opacity: 0.7 },
    ctaText: { fontFamily: FONT.bold, fontSize: 17, color: '#FFFFFF' },
    fine: { marginTop: 12, textAlign: 'center', fontFamily: FONT.regular, fontSize: 12, color: colors.textLight },
    error: { marginTop: 14, fontFamily: FONT.semibold, fontSize: 13, color: colors.expense },
    notice: { marginTop: 24, flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 14, backgroundColor: colors.surface },
    noticeText: { marginLeft: 10, fontFamily: FONT.bold, fontSize: 15, color: colors.textDark },
    muted: { marginTop: 24, fontFamily: FONT.regular, fontSize: 14, color: colors.textGray },
  }),
);

type Styles = ReturnType<typeof useStyles>;
