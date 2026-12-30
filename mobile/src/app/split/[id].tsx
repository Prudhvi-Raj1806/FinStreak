import { BackLabel } from '@/ui/BackLabel';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { formatRupees, parseRupeesToPaise } from '@/domain/money';
import { reportDate } from '@/domain/reportHtml';
import { billsFrom, groupDetailsLabel, sharesByAmount, sharesByPercent, type SplitBill } from '@/domain/splitBills';
import { ME, computeNetBalances, memberName, suggestSettlements } from '@/domain/split';
import { confirmAction } from '@/ui/confirm';
import { ShareGroup } from '@/ui/ShareGroup';
import { DateField } from '@/ui/DateField';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

type Method = 'equal' | 'amount' | 'percent';
const METHODS: { value: Method; label: string }[] = [
  { value: 'equal', label: 'Equally' },
  { value: 'amount', label: 'Unequally' },
  { value: 'percent', label: 'By %' },
];

export default function GroupDetailScreen() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { friends, groups, splitExpenses, settlements, addSplitExpense, removeSplitExpenses, recordSettlement, removeGroup } = useLedger();
  const group = groups.find((g) => g.id === id);

  const expenses = useMemo(
    () => splitExpenses.filter((e) => e.groupId === id).sort((a, b) => b.date.getTime() - a.date.getTime()),
    [splitExpenses, id],
  );
  const bills = useMemo(() => billsFrom(expenses), [expenses]);
  const groupSettlements = useMemo(() => settlements.filter((s) => s.groupId === id), [settlements, id]);

  const [adding, setAdding] = useState(false);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState<string>(ME);
  const [sharedWith, setSharedWith] = useState<string[] | null>(null);
  const [method, setMethod] = useState<Method>('equal');
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [date, setDate] = useState(() => new Date());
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
    let shares: Record<string, number> | undefined;
    if (method !== 'equal') {
      const values: Record<string, number> = {};
      for (const m of members) {
        const text = (typed[m] ?? '').trim();
        const value = text === '' ? 0 : method === 'percent' ? Number(text) : parseRupeesToPaise(text);
        if (value === null || !Number.isFinite(value) || value < 0) return setError(`Check the share for ${name(m)}.`);
        values[m] = value;
      }
      const result = method === 'percent' ? sharesByPercent(amountPaise, values) : sharesByAmount(amountPaise, values, formatRupees);
      if (!result.ok) return setError(result.error);
      shares = result.shares;
    }
    // Keep the time of day, so two bills with the same name on one day stay apart.
    const now = new Date();
    const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
    addSplitExpense({ groupId: group!.id, description: description.trim(), amountPaise, paidBy, sharedWith: shared, date: at }, shares);
    setDescription('');
    setAmount('');
    setPaidBy(ME);
    setSharedWith(null);
    setMethod('equal');
    setTyped({});
    setDate(new Date());
    setError(null);
    setAdding(false);
  }

  async function removeBill(bill: SplitBill) {
    const message = `“${bill.description}” will be removed and the balances will change. This cannot be undone.`;
    if (await confirmAction('Delete expense?', message, 'Delete')) removeSplitExpenses(bill.ids);
  }

  async function deleteGroup() {
    const message = `“${group!.name}” and all its expenses and payments will be removed. This cannot be undone.`;
    if (!(await confirmAction('Delete group?', message, 'Delete'))) return;
    removeGroup(group!.id);
    goBack();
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
      {groupDetailsLabel(group) ? <Text style={[styles.meta, { textAlign: 'center', marginTop: 0, marginBottom: 8 }]}>{groupDetailsLabel(group)}</Text> : null}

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
          <Text style={styles.fieldLabel}>Date</Text>
          <DateField label="Expense date" value={date} max={new Date()} onChange={setDate} />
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
          <Text style={styles.fieldLabel}>Split</Text>
          <View style={styles.chips}>
            {METHODS.map((m) => {
              const active = m.value === method;
              return (
                <Pressable
                  key={m.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setMethod(m.value);
                    setTyped({});
                    setError(null);
                  }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{m.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.fieldLabel}>Split between</Text>
          {method !== 'equal' ? (
            members.map((m) => (
              <View key={m} style={styles.shareRow}>
                <Text style={styles.shareName} numberOfLines={1}>
                  {name(m)}
                </Text>
                <TextInput
                  value={typed[m] ?? ''}
                  onChangeText={(v) => {
                    setTyped((t) => ({ ...t, [m]: v }));
                    setError(null);
                  }}
                  keyboardType="decimal-pad"
                  placeholder={method === 'percent' ? '0 %' : '₹0'}
                  placeholderTextColor={colors.textLight}
                  style={[styles.input, styles.shareInput]}
                  accessibilityLabel={`Share for ${name(m)}`}
                />
              </View>
            ))
          ) : (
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
          )}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" style={styles.save} onPress={saveExpense}>
            <Text style={styles.saveText}>Save expense</Text>
          </Pressable>
        </View>
      ) : null}

      <Text style={styles.section}>Expenses</Text>
      <View style={styles.card}>
        {bills.length === 0 ? (
          <Text style={styles.empty}>No expenses yet.</Text>
        ) : (
          bills.map((b) => (
            <View key={b.ids[0]} style={styles.line}>
              <Text style={styles.rowName}>{b.description}</Text>
              <Text style={styles.meta}>
                {formatRupees(b.amountPaise)} · paid by {name(b.paidBy)} · {reportDate(b.date)}
              </Text>
              <Text style={styles.meta}>
                {Object.entries(b.shares)
                  .map(([id, paise]) => `${name(id)} ${formatRupees(paise)}`)
                  .join(' · ')}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Delete ${b.description}`}
                hitSlop={8}
                onPress={() => void removeBill(b)}
              >
                <Text style={styles.delete}>Delete</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      <Pressable
        accessibilityRole="button"
        style={styles.remove}
        onPress={() => void deleteGroup()}
      >
        <Text style={styles.removeText}>Delete group</Text>
      </Pressable>
      <ShareGroup groupId={id} />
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
    shareRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
    shareName: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.textDark },
    shareInput: { width: 120, minWidth: 0, textAlign: 'right' },
    delete: { fontSize: 13, fontWeight: '700', color: colors.expense, marginTop: 4 },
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
