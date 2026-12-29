import { BackLabel } from '@/ui/BackLabel';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { formatIsoDate } from '@/domain/dates';
import { formatRupees, parseRupeesToPaise } from '@/domain/money';
import { ME, computeNetBalances, memberName, suggestSettlements } from '@/domain/split';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

export default function GroupDetailScreen() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { friends, groups, splitExpenses, settlements, addSplitExpense, recordSettlement, removeGroup } = useLedger();
  const group = groups.find((g) => g.id === id);

  const expenses = useMemo(
    () => splitExpenses.filter((e) => e.groupId === id).sort((a, b) => b.date.getTime() - a.date.getTime()),
    [splitExpenses, id],
  );
  const groupSettlements = useMemo(() => settlements.filter((s) => s.groupId === id), [settlements, id]);

  const [adding, setAdding] = useState(false);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState<string>(ME);
  const [sharedWith, setSharedWith] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!group) {
    return (
      <View style={styles.screen}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={() => goBack()}>
            <BackLabel />
          </Pressable>
        </View>
        <Text style={styles.empty}>This group no longer exists.</Text>
      </View>
    );
  }

  const members = group.memberIds;
  const shared = sharedWith ?? members;
  const net = computeNetBalances(members, expenses, groupSettlements);
  const transfers = suggestSettlements(net);
  const name = (memberId: string) => memberName(memberId, friends);

  function saveExpense() {
    if (description.trim() === '') return setError('Describe the expense.');
    const amountPaise = parseRupeesToPaise(amount);
    if (amountPaise === null) return setError('Enter a valid amount.');
    if (shared.length === 0) return setError('Pick at least one person to split with.');
    addSplitExpense({ groupId: group!.id, description: description.trim(), amountPaise, paidBy, sharedWith: shared });
    setDescription('');
    setAmount('');
    setPaidBy(ME);
    setSharedWith(null);
    setError(null);
    setAdding(false);
  }

  function toggleShared(memberId: string) {
    setSharedWith((prev) => {
      const current = prev ?? members;
      return current.includes(memberId) ? current.filter((m) => m !== memberId) : [...current, memberId];
    });
    setError(null);
  }

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {group.name}
        </Text>
        <Pressable accessibilityRole="button" onPress={() => setAdding((v) => !v)}>
          <Text style={styles.link}>{adding ? 'Close' : '+ Expense'}</Text>
        </Pressable>
      </View>

      <Text style={styles.section}>Balances</Text>
      <View style={styles.card}>
        {members.map((m) => {
          const v = net[m] ?? 0;
          return (
            <View key={m} style={styles.line}>
              <Text style={styles.rowName}>{name(m)}</Text>
              <Text style={[styles.meta, { color: v >= 0 ? colors.income : colors.expense }]}>
                {v === 0 ? 'Settled up' : v > 0 ? `gets ${formatRupees(v)}` : `owes ${formatRupees(-v)}`}
              </Text>
            </View>
          );
        })}
      </View>

      <Text style={styles.section}>Suggested payments</Text>
      <View style={styles.card}>
        {transfers.length === 0 ? (
          <Text style={styles.empty}>Everyone is settled up in this group.</Text>
        ) : (
          transfers.map((t) => (
            <View key={`${t.fromId}-${t.toId}`} style={styles.line}>
              <Text style={styles.rowName}>
                {name(t.fromId)} pays {name(t.toId)} {formatRupees(t.amountPaise)}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  recordSettlement({ groupId: group.id, fromId: t.fromId, toId: t.toId, amountPaise: t.amountPaise })
                }
              >
                <Text style={styles.action}>Record payment</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      {adding ? (
        <View style={styles.form}>
          <Text style={styles.fieldLabel}>Description</Text>
          <TextInput
            value={description}
            onChangeText={(v) => {
              setDescription(v);
              setError(null);
            }}
            placeholder="For example, Dinner"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Expense description"
          />
          <Text style={styles.fieldLabel}>Amount (₹)</Text>
          <TextInput
            value={amount}
            onChangeText={(v) => {
              setAmount(v);
              setError(null);
            }}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Amount in rupees"
          />
          <Text style={styles.fieldLabel}>Paid by</Text>
          <View style={styles.chips}>
            {members.map((m) => {
              const active = m === paidBy;
              return (
                <Pressable
                  key={m}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setPaidBy(m)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{name(m)}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.fieldLabel}>Split between</Text>
          <View style={styles.chips}>
            {members.map((m) => {
              const active = shared.includes(m);
              return (
                <Pressable
                  key={m}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => toggleShared(m)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{name(m)}</Text>
                </Pressable>
              );
            })}
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" style={styles.save} onPress={saveExpense}>
            <Text style={styles.saveText}>Save expense</Text>
          </Pressable>
        </View>
      ) : null}

      <Text style={styles.section}>Expenses</Text>
      <View style={styles.card}>
        {expenses.length === 0 ? (
          <Text style={styles.empty}>No expenses yet.</Text>
        ) : (
          expenses.map((e) => (
            <View key={e.id} style={styles.line}>
              <Text style={styles.rowName}>{e.description}</Text>
              <Text style={styles.meta}>
                {formatRupees(e.amountPaise)} · paid by {name(e.paidBy)} · split {e.sharedWith.length} ways ·{' '}
                {formatIsoDate(e.date)}
              </Text>
            </View>
          ))
        )}
      </View>

      <Pressable
        accessibilityRole="button"
        style={styles.remove}
        onPress={() => {
          removeGroup(group.id);
          goBack();
        }}
      >
        <Text style={styles.removeText}>Delete group</Text>
      </Pressable>
      <Text style={styles.meta}>The group and all its expenses and payments are removed for everyone.</Text>
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark, flex: 1, textAlign: 'center', marginHorizontal: 8 },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    section: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginTop: 20, marginBottom: 8 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16 },
    line: { marginBottom: 12 },
    form: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 16 },
    fieldLabel: { fontSize: 13, fontWeight: '700', color: colors.textGray, marginTop: 10, marginBottom: 6 },
    input: {
      fontSize: 16,
      color: colors.textDark,
      backgroundColor: colors.background,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    chipActive: { backgroundColor: colors.accent, borderColor: colors.primary },
    chipText: { fontSize: 12, fontWeight: '700', color: colors.chipText },
    chipTextActive: { color: colors.white },
    error: { color: colors.expense, fontSize: 13, marginTop: 10 },
    save: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
    saveText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    empty: { color: colors.textGray, fontSize: 14, marginVertical: 8 },
    rowName: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    meta: { fontSize: 12, color: colors.textGray, marginTop: 2, fontWeight: '600' },
    action: { fontSize: 13, fontWeight: '800', color: colors.primary, marginTop: 4 },
    remove: { backgroundColor: colors.surface, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 24, borderWidth: 1, borderColor: colors.expense },
    removeText: { color: colors.expense, fontSize: 15, fontWeight: '700' },
  }),
);
