import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSession } from '@/auth/session';
import { useLedger } from '@/data/transactions';
import { buildAiPrompt } from '@/domain/ai';
import { monthSummaryText } from '@/domain/insights';
import { formatRupees } from '@/domain/money';
import { askFinAi } from '@/ai/finAi';
import { usePremium } from '@/premium/usePremium';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';

/**
 * The Flutter app's FIN AI tab. Free users see the lock screen with the four
 * locked questions and the unlock button. Premium users see the welcome: a
 * monthly insight, suggestion cards, and a box to ask their own question.
 */
const GOLD = '#D4AF37';
const GREEN = '#2E7D32';

const LOCKED_QUESTIONS = [
  'How much can I save this month?',
  'Can I afford a ₹20,000 EMI?',
  'Where am I overspending most?',
  'Should I start a SIP now?',
];

const SUGGESTIONS = [
  'How can I save more?',
  'Analyze my spending',
  'Should I invest now?',
  'Help with EMI planning',
  'Show my goal progress',
  'Am I overspending?',
];

function openChat(question: string) {
  router.push({ pathname: '/ai-chat', params: { q: question } });
}

export default function FinAiTab() {
  const premium = usePremium();
  const styles = useStyles();
  if (premium === null) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  return premium ? <PremiumWelcome /> : <LockScreen />;
}

function Header({ premium }: { premium: boolean }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: premium ? colors.textDark : colors.primary }]}>FinStreak AI</Text>
        <Ionicons name="sparkles" size={18} color={GOLD} style={{ marginLeft: 6 }} />
      </View>
      <View style={styles.headerRight}>
        {premium ? (
          <View style={styles.premiumChip}>
            <Ionicons name="ribbon" size={14} color={GOLD} />
            <Text style={styles.premiumChipText}>Premium</Text>
          </View>
        ) : null}
        <Pressable
          onPress={() => router.push('/ai-alerts')}
          accessibilityRole="button"
          accessibilityLabel="AI alerts"
          style={styles.bell}
        >
          <Ionicons name="notifications-outline" size={20} color="#374151" />
          <View style={styles.bellDot} />
        </Pressable>
      </View>
    </View>
  );
}

function LockScreen() {
  const styles = useStyles();
  return (
    <View style={styles.screen}>
      <Header premium={false} />
      <ScrollView contentContainerStyle={styles.lockContent}>
        <RobotAvatar />
        <Text style={styles.lockTitle}>Your AI Financial Coach</Text>
        <Text style={styles.lockSubtitle}>{'Ask anything about your money.\nGet smart, personalized answers instantly.'}</Text>

        <View style={styles.lockList}>
          {LOCKED_QUESTIONS.map((q) => (
            <Pressable key={q} onPress={() => openChat(q)} accessibilityRole="button" style={styles.lockedCard}>
              <Ionicons name="lock-closed-outline" size={18} color="#D1D5DB" />
              <Text style={styles.lockedText}>{q}</Text>
              <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={() => router.push('/settings')}
          accessibilityRole="button"
          style={styles.unlockButton}
        >
          <Text style={styles.unlockText}>Unlock FinStreak AI — ₹199/month</Text>
        </Pressable>
        <Text style={styles.trialText}>Cancel anytime · 7-day free trial</Text>
      </ScrollView>
    </View>
  );
}

/** The robot: a green disc with a white face, an antenna, and an amber lock badge. */
function RobotAvatar() {
  const styles = useStyles();
  return (
    <View style={styles.robotWrap}>
      <View style={styles.robotDisc}>
        <View style={styles.robotFace}>
          <View style={styles.robotEyes}>
            <View style={styles.robotEye} />
            <View style={styles.robotEye} />
          </View>
          <View style={styles.robotMouth} />
        </View>
        <View style={styles.robotAntenna} />
        <View style={styles.robotBall} />
      </View>
      <View style={styles.robotLock}>
        <Ionicons name="lock-closed" size={16} color="#FFFFFF" />
      </View>
    </View>
  );
}

function PremiumWelcome() {
  const styles = useStyles();
  const session = useSession();
  const { spend } = useLedger();
  const [insight, setInsight] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const question = 'In two short sentences, give one specific insight about this month\'s spending.';
    const prompt = buildAiPrompt(monthSummaryText(spend, new Date(), formatRupees), [], question);
    session
      .getIdToken()
      .then((token) => askFinAi(token, prompt))
      .then((text) => {
        if (alive) setInsight(text);
      })
      .catch(() => {
        if (alive) setInsight(null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // Load once when the tab opens; the summary is taken from the ledger at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.screen}>
      <Header premium />
      <ScrollView contentContainerStyle={styles.premiumContent}>
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Ionicons name="sparkles" size={28} color="#FFFFFF" />
          </View>
          <View style={styles.heroBody}>
            <Text style={styles.heroTitle}>{"Hi! I'm FinStreak AI 👋"}</Text>
            <Text style={styles.heroText}>{'Your personal financial coach.\nTap a question to start chatting.'}</Text>
          </View>
        </View>

        {loading || insight ? (
          <View style={styles.insight}>
            {loading ? (
              <View style={styles.insightRow}>
                <ActivityIndicator size="small" color={GREEN} />
                <Text style={styles.insightLoading}>Analyzing your spending...</Text>
              </View>
            ) : (
              <>
                <Text style={styles.insightHead}>Insight for this month</Text>
                <Text style={styles.insightText}>{insight}</Text>
              </>
            )}
          </View>
        ) : null}

        <Text style={styles.askHead}>What would you like to know?</Text>
        {SUGGESTIONS.map((s) => (
          <Pressable key={s} onPress={() => openChat(s)} accessibilityRole="button" style={styles.suggestion}>
            <View style={styles.suggestionIcon}>
              <Ionicons name="sparkles" size={18} color={GREEN} />
            </View>
            <Text style={styles.suggestionText}>{s}</Text>
            <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
          </Pressable>
        ))}

        <Pressable onPress={() => openChat('Hello, I need financial advice')} accessibilityRole="button" style={styles.ownQuestion}>
          <Ionicons name="create-outline" size={18} color={GREEN} />
          <Text style={styles.ownQuestionText}>Ask your own question...</Text>
          <Ionicons name="chevron-forward" size={14} color={GREEN} />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 12,
    },
    titleRow: { flexDirection: 'row', alignItems: 'center' },
    title: { fontFamily: FONT.bold, fontSize: 20 },
    headerRight: { flexDirection: 'row', alignItems: 'center' },
    premiumChip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 5,
      marginRight: 8,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: '#FDE68A',
      backgroundColor: '#FEF9C3',
    },
    premiumChipText: { marginLeft: 4, fontFamily: FONT.bold, fontSize: 11, color: '#92400E' },
    bell: {
      width: 38,
      height: 38,
      borderRadius: 19,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.searchBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bellDot: {
      position: 'absolute',
      top: 6,
      right: 6,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#EF4444',
      borderWidth: 1.5,
      borderColor: colors.surface,
    },

    lockContent: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 28, paddingBottom: 32 },
    robotWrap: { width: 160, height: 160 },
    robotDisc: {
      width: 160,
      height: 160,
      borderRadius: 80,
      backgroundColor: GREEN,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: GREEN,
      shadowOpacity: 0.3,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 8 },
      elevation: 8,
    },
    robotFace: {
      width: 90,
      height: 78,
      borderRadius: 18,
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
    },
    robotEyes: { flexDirection: 'row', gap: 16 },
    robotEye: { width: 12, height: 12, borderRadius: 6, backgroundColor: GREEN },
    robotMouth: {
      marginTop: 10,
      width: 36,
      height: 16,
      borderWidth: 2.5,
      borderColor: GREEN,
      borderTopWidth: 0,
      borderBottomLeftRadius: 14,
      borderBottomRightRadius: 14,
    },
    robotAntenna: {
      position: 'absolute',
      top: 18,
      alignSelf: 'center',
      width: 3,
      height: 16,
      backgroundColor: '#FFFFFF',
    },
    robotBall: {
      position: 'absolute',
      top: 12,
      alignSelf: 'center',
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: '#FFFFFF',
    },
    robotLock: {
      position: 'absolute',
      right: 0,
      bottom: 0,
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: '#F59E0B',
      borderWidth: 2.5,
      borderColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
    },
    lockTitle: { marginTop: 24, fontFamily: FONT.bold, fontSize: 22, color: colors.textDark, textAlign: 'center' },
    lockSubtitle: {
      marginTop: 8,
      fontFamily: FONT.medium,
      fontSize: 14,
      lineHeight: 21,
      color: colors.textGray,
      textAlign: 'center',
    },
    lockList: { alignSelf: 'stretch', marginTop: 28 },
    lockedCard: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 10,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderRadius: 12,
      borderWidth: 1.2,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    lockedText: { flex: 1, marginLeft: 12, fontFamily: FONT.semibold, fontSize: 14, color: '#9CA3AF' },
    unlockButton: {
      alignSelf: 'stretch',
      marginTop: 28,
      paddingVertical: 16,
      borderRadius: 14,
      backgroundColor: GREEN,
      alignItems: 'center',
    },
    unlockText: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
    trialText: { marginTop: 10, fontFamily: FONT.medium, fontSize: 12, color: '#9CA3AF' },

    premiumContent: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 32 },
    hero: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 20,
      borderRadius: 16,
      backgroundColor: GREEN,
    },
    heroIcon: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: 'rgba(255,255,255,0.15)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroBody: { flex: 1, marginLeft: 14 },
    heroTitle: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
    heroText: { marginTop: 4, fontFamily: FONT.regular, fontSize: 12, lineHeight: 17, color: 'rgba(255,255,255,0.7)' },
    insight: {
      marginTop: 16,
      padding: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: '#FDE68A',
      backgroundColor: '#FFFBEB',
    },
    insightRow: { flexDirection: 'row', alignItems: 'center' },
    insightLoading: { marginLeft: 10, fontFamily: FONT.medium, fontSize: 13, color: '#92400E' },
    insightHead: { fontFamily: FONT.bold, fontSize: 12, color: '#92400E' },
    insightText: { marginTop: 4, fontFamily: FONT.medium, fontSize: 13, lineHeight: 20, color: colors.textDark },
    askHead: { marginTop: 24, marginBottom: 12, fontFamily: FONT.bold, fontSize: 15, color: colors.textDark },
    suggestion: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 10,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderRadius: 12,
      borderWidth: 1.2,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    suggestionIcon: {
      width: 34,
      height: 34,
      borderRadius: 9,
      backgroundColor: '#DCFCE7',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    suggestionText: { flex: 1, fontFamily: FONT.semibold, fontSize: 14, color: colors.textDark },
    ownQuestion: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 16,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: GREEN,
      backgroundColor: colors.surface,
    },
    ownQuestionText: { flex: 1, marginLeft: 10, fontFamily: FONT.semibold, fontSize: 14, color: GREEN },
  }),
);
