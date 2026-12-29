import { BackLabel } from '@/ui/BackLabel';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { formatRupees } from '@/domain/money';
import { spendBy } from '@/domain/spend';
import { PREDEFINED_TAGS, resolveTag, type TransactionTag } from '@/domain/tags';
import { confirmAction } from '@/ui/confirm';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

export default function TagsScreen() {
  const styles = useStyles();
  const { txns, customTags, addCustomTag, removeCustomTag } = useLedger();
  const now = new Date();

  const year = now.getFullYear();
  const month = now.getMonth();
  const breakdown = useMemo(() => {
    const thisMonth = txns.filter(
      (t) => t.type === 'expense' && t.occurredOn.getFullYear() === year && t.occurredOn.getMonth() === month,
    );
    return spendBy(
      thisMonth,
      (t) => resolveTag(t.tagId, customTags)?.label ?? null,
      (t) => t.amountPaise,
      'No tag',
    );
  }, [txns, customTags, year, month]);
  const monthTotal = breakdown.reduce((s, l) => s + l.paise, 0);

  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [emoji, setEmoji] = useState('');
  const [error, setError] = useState<string | null>(null);

  function save() {
    const problem = addCustomTag({ label, emoji });
    if (problem) {
      setError(problem);
      return;
    }
    setLabel('');
    setEmoji('');
    setError(null);
    setAdding(false);
  }

  async function remove(tag: TransactionTag) {
    const message = `"${tag.label}" will be removed from the tag list. Transactions already using it keep the label.`;
    if (await confirmAction('Delete tag?', message, 'Delete')) removeCustomTag(tag.id);
  }

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>Tags</Text>
        <Pressable accessibilityRole="button" onPress={() => setAdding((v) => !v)}>
          <Text style={styles.link}>{adding ? 'Close' : '+ New'}</Text>
        </Pressable>
      </View>

      <Text style={styles.section}>Spending this month</Text>
      <View style={styles.card}>
        {breakdown.length === 0 ? (
          <Text style={styles.empty}>No expenses this month yet.</Text>
        ) : (
          breakdown.map((l) => (
            <View key={l.label} style={styles.line}>
              <View style={styles.lineTop}>
                <Text style={styles.rowName}>{l.label}</Text>
                <Text style={styles.rowMeta}>
                  {formatRupees(l.paise)} · {l.count} {l.count === 1 ? 'transaction' : 'transactions'}
                </Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${monthTotal === 0 ? 0 : (l.paise / monthTotal) * 100}%` }]} />
              </View>
            </View>
          ))
        )}
      </View>

      {adding ? (
        <View style={styles.form}>
          <Text style={styles.fieldLabel}>Name</Text>
          <TextInput
            value={label}
            onChangeText={(v) => {
              setLabel(v);
              setError(null);
            }}
            placeholder="For example, Gym buddies"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Tag name"
          />
          <Text style={styles.fieldLabel}>Emoji (optional)</Text>
          <TextInput
            value={emoji}
            onChangeText={setEmoji}
            placeholder="🏋️"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Tag emoji"
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" style={styles.save} onPress={save}>
            <Text style={styles.saveText}>Create tag</Text>
          </Pressable>
        </View>
      ) : null}

      <Text style={styles.section}>Your tags</Text>
      <View style={styles.card}>
        {customTags.length === 0 ? (
          <Text style={styles.empty}>No tags of your own yet. Add one for a person or group you split with.</Text>
        ) : (
          customTags.map((t) => (
            <View key={t.id} style={styles.row}>
              <Text style={styles.rowName}>
                {t.emoji} {t.label}
              </Text>
              <Pressable accessibilityRole="button" 
                accessibilityLabel={`Remove ${t.label}`}
                hitSlop={8}
                onPress={() => void remove(t)}
              >
                <Text style={styles.action}>Remove</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      <Text style={styles.section}>Built-in</Text>
      <View style={styles.card}>
        {PREDEFINED_TAGS.map((t) => (
          <Text key={t.id} style={styles.rowName}>
            {t.emoji} {t.label}
          </Text>
        ))}
      </View>
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    section: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginTop: 20, marginBottom: 8 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16 },
    empty: { color: colors.textGray, fontSize: 14 },
    line: { marginBottom: 12 },
    lineTop: { flexDirection: 'row', justifyContent: 'space-between' },
    track: { height: 8, borderRadius: 6, backgroundColor: colors.searchBg, marginTop: 6, overflow: 'hidden' },
    fill: { height: 8, borderRadius: 6, backgroundColor: colors.accent },
    form: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 16 },
    fieldLabel: { fontSize: 13, fontWeight: '700', color: colors.textGray, marginTop: 8, marginBottom: 6 },
    input: {
      fontSize: 16,
      color: colors.textDark,
      backgroundColor: colors.background,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    error: { color: colors.expense, fontSize: 13, marginTop: 10 },
    save: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
    saveText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
    rowName: { fontSize: 15, fontWeight: '700', color: colors.textDark, paddingVertical: 4 },
    rowMeta: { fontSize: 12, color: colors.textGray, marginTop: 2 },
    action: { fontSize: 13, fontWeight: '700', color: colors.textGray },
  }),
);
