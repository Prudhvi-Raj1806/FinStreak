import { useEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSession } from '@/auth/session';
import { useLedger } from '@/data/transactions';
import { buildAiPrompt, type AiTurn } from '@/domain/ai';
import { monthSummaryText } from '@/domain/insights';
import { formatRupees } from '@/domain/money';
import { askFinAi } from '@/ai/finAi';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/** The Flutter app's FIN AI chat, opened from the FIN AI tab with a question. */
const GREEN = '#2E7D32';
const CHIPS = ['Can I increase SIP?', 'Am I overspending?', 'How much can I invest?', 'Show my goal progress'];

interface ChatMessage extends AiTurn {
  time: Date;
}

function formatTime(t: Date): string {
  const h = t.getHours() % 12 === 0 ? 12 : t.getHours() % 12;
  const m = String(t.getMinutes()).padStart(2, '0');
  return `${h}:${m} ${t.getHours() < 12 ? 'AM' : 'PM'}`;
}

export default function AiChatScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const session = useSession();
  const { spend } = useLedger();

  const first = (q ?? '').trim();
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    first === '' ? [] : [{ role: 'user', text: first, time: new Date() }],
  );
  const [typing, setTyping] = useState(first !== '');
  const [showChips, setShowChips] = useState(false);
  const [input, setInput] = useState('');
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);

  /** Asks FIN AI with this month's summary and the chat so far. Never throws: a failure becomes the reply text. */
  async function requestReply(history: ChatMessage[], question: string): Promise<string> {
    try {
      const token = await session.getIdToken();
      const prompt = buildAiPrompt(monthSummaryText(spend, new Date(), formatRupees), history, question);
      return await askFinAi(token, prompt);
    } catch (e) {
      return e instanceof Error ? e.message : 'FIN AI could not answer. Try again.';
    }
  }

  // Answer the question the tab opened with. The user's bubble is already in the first render.
  useEffect(() => {
    if (first === '') return;
    let alive = true;
    requestReply([], first).then((reply) => {
      if (!alive) return;
      setMessages((m) => [...m, { role: 'ai', text: reply, time: new Date() }]);
      setTyping(false);
      setShowChips(true);
    });
    return () => {
      alive = false;
    };
    // Runs once, for the question the screen was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scroller.current?.scrollToEnd({ animated: true });
  }, [messages.length, typing]);

  function send(text: string) {
    const question = text.trim();
    if (!question || typing) return;
    const history = messages;
    setMessages([...history, { role: 'user', text: question, time: new Date() }]);
    setInput('');
    setShowChips(false);
    setTyping(true);
    requestReply(history, question).then((reply) => {
      setMessages((m) => [...m, { role: 'ai', text: reply, time: new Date() }]);
      setTyping(false);
      setShowChips(true);
    });
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.textDark} />
        </Pressable>
        <View style={styles.avatar}>
          <Ionicons name="sparkles" size={18} color="#FFFFFF" />
        </View>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>FinStreak AI</Text>
          <Text style={styles.subtitle}>Financial Coach</Text>
        </View>
        <View style={styles.premiumChip}>
          <Ionicons name="ribbon" size={13} color="#D4AF37" />
          <Text style={styles.premiumText}>Premium</Text>
        </View>
      </View>

      <ScrollView ref={scroller} style={styles.list} contentContainerStyle={styles.listContent}>
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <View key={i} style={styles.userRow}>
              <View style={styles.userBubble}>
                <Text style={styles.userText}>{m.text}</Text>
                <Text style={styles.userTime}>{formatTime(m.time)}</Text>
              </View>
            </View>
          ) : (
            <View key={i} style={styles.aiRow}>
              <View style={styles.aiAvatar}>
                <Ionicons name="sparkles" size={15} color="#FFFFFF" />
              </View>
              <View style={styles.aiBubble}>
                <Text style={styles.aiText}>{m.text}</Text>
                <Text style={styles.aiTime}>{formatTime(m.time)}</Text>
              </View>
            </View>
          ),
        )}
        {typing ? (
          <View style={styles.aiRow}>
            <View style={styles.aiAvatar}>
              <Ionicons name="sparkles" size={15} color="#FFFFFF" />
            </View>
            <View style={styles.typingBubble}>
              <PulsingDot delayMs={0} />
              <PulsingDot delayMs={200} />
              <PulsingDot delayMs={400} />
            </View>
          </View>
        ) : null}
      </ScrollView>

      {showChips ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
          {CHIPS.map((c) => (
            <Pressable key={c} onPress={() => send(c)} accessibilityRole="button" style={styles.chip}>
              <Text style={styles.chipText}>{c}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <View style={[styles.inputBar, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.mic}>
          <Ionicons name="mic-outline" size={20} color={colors.textGray} />
        </View>
        <View style={styles.field}>
          <TextInput
            value={input}
            onChangeText={setInput}
            onSubmitEditing={() => send(input)}
            placeholder="Type a message..."
            placeholderTextColor="#9CA3AF"
            style={styles.fieldInput}
            returnKeyType="send"
            accessibilityLabel="Message FIN AI"
          />
        </View>
        <Pressable
          onPress={() => send(input)}
          accessibilityRole="button"
          accessibilityLabel="Send"
          disabled={typing || input.trim() === ''}
          style={[styles.send, (typing || input.trim() === '') && styles.sendDisabled]}
        >
          <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

/** One dot of the typing indicator, fading in and out. */
function PulsingDot({ delayMs }: { delayMs: number }) {
  const [value] = useState(() => new Animated.Value(0.25));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delayMs),
        Animated.timing(value, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(value, { toValue: 0.25, duration: 300, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [value, delayMs]);
  return <Animated.View style={[styles.dot, { opacity: value }]} />;
}

const styles = StyleSheet.create({
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: GREEN, marginHorizontal: 2 },
});

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingBottom: 10,
      backgroundColor: colors.surface,
    },
    back: { padding: 4, marginRight: 4 },
    avatar: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: GREEN,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },
    titleBlock: { flex: 1 },
    title: { fontFamily: FONT.bold, fontSize: 15, color: GREEN },
    subtitle: { fontFamily: FONT.medium, fontSize: 10, color: GREEN },
    premiumChip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: '#FDE68A',
      backgroundColor: '#FEF3C7',
    },
    premiumText: { marginLeft: 4, fontFamily: FONT.bold, fontSize: 11, color: '#92400E' },
    list: { flex: 1 },
    listContent: { paddingHorizontal: 14, paddingTop: 16, paddingBottom: 8, gap: 6 },
    userRow: { alignItems: 'flex-end' },
    userBubble: {
      maxWidth: '80%',
      marginLeft: 64,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      borderBottomLeftRadius: 16,
      borderBottomRightRadius: 4,
      backgroundColor: GREEN,
    },
    userText: { fontFamily: FONT.medium, fontSize: 14, lineHeight: 20, color: '#FFFFFF' },
    userTime: { marginTop: 3, fontFamily: FONT.regular, fontSize: 10, color: 'rgba(255,255,255,0.6)', alignSelf: 'flex-end' },
    aiRow: { flexDirection: 'row', alignItems: 'flex-end' },
    aiAvatar: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: GREEN,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 8,
    },
    aiBubble: {
      flexShrink: 1,
      maxWidth: '78%',
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      borderBottomRightRadius: 16,
      borderBottomLeftRadius: 4,
      backgroundColor: colors.searchBg,
    },
    aiText: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 21, color: colors.chipText },
    aiTime: { marginTop: 4, fontFamily: FONT.regular, fontSize: 10, color: colors.textLight },
    typingBubble: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      borderBottomRightRadius: 16,
      borderBottomLeftRadius: 4,
      backgroundColor: colors.searchBg,
    },
    chipsScroll: { height: 40, flexGrow: 0 },
    chips: { paddingHorizontal: 14, alignItems: 'center' },
    chip: {
      marginRight: 8,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: GREEN,
    },
    chipText: { fontFamily: FONT.semibold, fontSize: 12, color: '#FFFFFF' },
    inputBar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.searchBg,
      backgroundColor: colors.surface,
    },
    mic: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.searchBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    field: {
      flex: 1,
      height: 44,
      marginHorizontal: 10,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.background,
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    fieldInput: { fontFamily: FONT.regular, fontSize: 14, color: colors.textDark, padding: 0 },
    send: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: GREEN,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendDisabled: { opacity: 0.45 },
  }),
);
