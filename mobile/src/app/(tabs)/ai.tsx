import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSession } from '@/auth/session';
import { aiErrorMessage, buildAiPrompt, type AiTurn } from '@/domain/ai';
import { useLedger } from '@/data/transactions';
import { formatRupees } from '@/domain/money';
import { monthSummaryText } from '@/domain/insights';
import { apiBaseUrl } from '@/sync/SyncProvider';
import { colors, makeStyles } from '@/ui/theme';

type ChatMessage = AiTurn;

const SUGGESTIONS = [
  'Where did most of my money go this month?',
  'How can I save more next month?',
  'Am I on track to finish this month within my spending?',
];

export default function AiScreen() {
  const styles = useStyles();
  const session = useSession();
  const { txns } = useLedger();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const base = apiBaseUrl();

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const history = messages;
    setMessages([...history, { role: 'user', text: q }]);
    setInput('');
    setBusy(true);
    try {
      if (!base) throw new Error('FIN AI needs the API address in this build.');
      const token = await session.getIdToken();
      if (!token) throw new Error('Sign in to use FIN AI.');
      const prompt = buildAiPrompt(monthSummaryText(txns, new Date(), formatRupees), history, q);
      const res = await fetch(`${base}/api/ai/generate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt }),
      });
      const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
      const reply = res.ok && data.text ? data.text : aiErrorMessage(res.status, data.error);
      setMessages((m) => [...m, { role: 'ai', text: reply }]);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'FIN AI could not answer. Try again.';
      setMessages((m) => [...m, { role: 'ai', text: message }]);
    } finally {
      setBusy(false);
      setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scroller} contentContainerStyle={styles.content}>
        <Text style={styles.title}>FIN AI</Text>
        <Text style={styles.muted}>Ask about your spending. It sees your monthly totals and top categories, not your account details.</Text>

        {messages.length === 0 && (
          <View style={styles.suggestions}>
            {SUGGESTIONS.map((s) => (
              <Pressable key={s} accessibilityRole="button" onPress={() => ask(s)} style={styles.chip}>
                <Text style={styles.chipText}>{s}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {messages.map((m, i) => (
          <View key={i} style={[styles.bubble, m.role === 'user' ? styles.userBubble : styles.aiBubble]}>
            <Text style={m.role === 'user' ? styles.userText : styles.aiText}>{m.text}</Text>
          </View>
        ))}
        {busy && <Text style={styles.muted}>FIN AI is thinking…</Text>}
      </ScrollView>

      <View style={styles.inputRow}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask FIN AI"
          placeholderTextColor={colors.textGray}
          style={styles.input}
          onSubmitEditing={() => ask(input)}
          returnKeyType="send"
          editable={!busy}
          accessibilityLabel="Message FIN AI"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          disabled={busy || !input.trim()}
          onPress={() => ask(input)}
          style={[styles.send, (busy || !input.trim()) && styles.sendDisabled]}
        >
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, paddingBottom: 12, gap: 10 },
    title: { fontSize: 24, fontWeight: '800', color: colors.textDark },
    muted: { fontSize: 13, color: colors.textGray },
    suggestions: { gap: 8, marginTop: 6 },
    chip: { backgroundColor: colors.surface, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.chipBorder },
    chipText: { color: colors.textDark, fontSize: 14, fontWeight: '600' },
    bubble: { maxWidth: '85%', borderRadius: 14, padding: 12 },
    userBubble: { alignSelf: 'flex-end', backgroundColor: colors.accent },
    aiBubble: { alignSelf: 'flex-start', backgroundColor: colors.surface },
    userText: { color: colors.white, fontSize: 14 },
    aiText: { color: colors.textDark, fontSize: 14, lineHeight: 20 },
    inputRow: { flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: colors.chipBorder, backgroundColor: colors.surface },
    input: { flex: 1, backgroundColor: colors.background, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: colors.textDark },
    send: { backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 16, justifyContent: 'center' },
    sendDisabled: { opacity: 0.45 },
    sendText: { color: colors.white, fontWeight: '700' },
  }),
);
