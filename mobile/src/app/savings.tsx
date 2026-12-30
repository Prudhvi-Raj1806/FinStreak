import { BackLabel } from '@/ui/BackLabel';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { cashEntriesFrom, monthSummary, noSpendStats, type StoredSavingsRule } from '@/domain/savings';
import { formatIsoDate } from '@/domain/dates';
import { formatRupees, parseRupeesToPaise } from '@/domain/money';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';
import { ChallengeCards } from '@/ui/ChallengeCards';
import { ScreenScroll } from '@/ui/ScreenScroll';

type RuleKind = 'round_up' | 'pay_day' | 'weekly' | 'salary_percent';

function ruleSummary(r: StoredSavingsRule): string {
  if (r.type === 'round_up') return `Round each expense up to ${formatRupees(r.amountPaise)}`;
  if (r.type === 'weekly') return `${formatRupees(r.amountPaise)} each week`;
  if (r.type === 'salary_percent') return `${r.percent ?? 0}% of each salary credit`;
  return `${formatRupees(r.amountPaise)} on day ${r.dayOfMonth ?? 1} of each month`;
}

export default function SavingsScreen() {
  const styles = useStyles();
  const { txns, goals, savingsRules, sweeps, addSavingsRule, toggleSavingsRule, removeSavingsRule, applySavings } =
    useLedger();
  const now = new Date();
  const entries = useMemo(() => cashEntriesFrom(txns), [txns]);
  const month = monthSummary(entries, now);
  const streak = noSpendStats(entries, now);
  const autoSavedPaise = sweeps.reduce((s, r) => s + r.amountPaise, 0);
  const unallocatedPaise = sweeps.filter((s) => s.goalId === null).reduce((s, r) => s + r.amountPaise, 0);
  const recent = [...sweeps].sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 10);

  const [lastRun, setLastRun] = useState<string | null>(null);

  function runNow() {
    const saved = applySavings(new Date());
    setLastRun(saved > 0 ? `Saved ${formatRupees(saved)} just now.` : 'Nothing new to save yet.');
  }

  // Rule form
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<RuleKind>('round_up');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('1');
  const [percent, setPercent] = useState('10');
  const [goalId, setGoalId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function saveRule() {
    if (name.trim() === '') return setError('Give the rule a name.');
    let amountPaise = 0;
    let percentShare: number | undefined;
    if (kind === 'salary_percent') {
      const p = Number(percent);
      if (!Number.isInteger(p) || p < 1 || p > 100) return setError('Enter a share between 1 and 100.');
      percentShare = p;
    } else {
      const parsed = parseRupeesToPaise(amount);
      if (parsed === null || parsed <= 0) {
        return setError(kind === 'round_up' ? 'Enter the round-up step, such as 10.' : 'Enter the amount to save.');
      }
      amountPaise = parsed;
    }
    let dayOfMonth: number | undefined;
    if (kind === 'pay_day') {
      const d = Number(day);
      if (!Number.isInteger(d) || d < 1 || d > 28) return setError('Pick a day between 1 and 28.');
      dayOfMonth = d;
    }
    addSavingsRule({ name: name.trim(), type: kind, amountPaise, dayOfMonth, percent: percentShare, goalId });
    setName('');
    setAmount('');
    setDay('1');
    setGoalId(null);
    setError(null);
    setAdding(false);
  }

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>Money Saving</Text>
        <View style={{ width: 56 }} />
      </View>

      <View style={styles.summary}>
        <Text style={styles.label}>Saved automatically</Text>
        <Text style={styles.big}>{formatRupees(autoSavedPaise)}</Text>
        <View style={styles.summaryRow}>
          <View>
            <Text style={styles.label}>Unallocated</Text>
            <Text style={styles.value}>{formatRupees(unallocatedPaise)}</Text>
          </View>
          <View>
            <Text style={styles.label}>This month, left over</Text>
            <Text style={styles.value}>{formatRupees(month.netPaise, month.netPaise > 0)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>No-spend days this month</Text>
        <Text style={styles.body}>
          {streak.noSpendDays} of {streak.daysSoFar} days
        </Text>
        <Text style={styles.meta}>Current streak: {streak.currentStreak} days</Text>
      </View>

      <View style={styles.sectionRow}>
        <Text style={styles.section}>Challenges</Text>
      </View>
      <ChallengeCards txns={txns} now={now} />

      <View style={styles.sectionRow}>
        <Text style={styles.section}>Auto-save rules</Text>
        <Pressable accessibilityRole="button" onPress={() => setAdding((v) => !v)}>
          <Text style={styles.link}>{adding ? 'Close' : '+ New'}</Text>
        </Pressable>
      </View>

      {adding ? (
        <View style={styles.form}>
          <Text style={styles.fieldLabel}>Name</Text>
          <TextInput
            value={name}
            onChangeText={(v) => {
              setName(v);
              setError(null);
            }}
            placeholder="For example, Coffee change"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Rule name"
          />
          <Text style={styles.fieldLabel}>Type</Text>
          <View style={styles.chips}>
            {(
              [
                { id: 'round_up', label: 'Round up expenses' },
                { id: 'pay_day', label: 'Monthly sweep' },
                { id: 'weekly', label: 'Weekly amount' },
                { id: 'salary_percent', label: 'Share of salary' },
              ] as const
            ).map((k) => {
              const active = k.id === kind;
              return (
                <Pressable
                  key={k.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setKind(k.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{k.label}</Text>
                </Pressable>
              );
            })}
          </View>
          {kind !== 'salary_percent' ? (
            <>
            <Text style={styles.fieldLabel}>{kind === 'round_up' ? 'Round each expense up to (₹)' : kind === 'weekly' ? 'Amount each week (₹)' : 'Amount each month (₹)'}</Text>
            <TextInput
              value={amount}
              onChangeText={(v) => {
                setAmount(v);
                setError(null);
              }}
              keyboardType="decimal-pad"
              placeholder={kind === 'round_up' ? '10' : '5,000'}
              placeholderTextColor={colors.textLight}
              style={styles.input}
              accessibilityLabel="Amount in rupees"
            />
            </>
          ) : (
            <>
              <Text style={styles.fieldLabel}>Share of each salary credit (%)</Text>
              <TextInput
                value={percent}
                onChangeText={(v) => {
                  setPercent(v);
                  setError(null);
                }}
                keyboardType="number-pad"
                placeholder="10"
                placeholderTextColor={colors.textLight}
                style={styles.input}
                accessibilityLabel="Share of salary in percent"
              />
            </>
          )}
          {kind === 'pay_day' ? (
            <>
              <Text style={styles.fieldLabel}>Day of the month (1 to 28)</Text>
              <TextInput
                value={day}
                onChangeText={(v) => {
                  setDay(v);
                  setError(null);
                }}
                keyboardType="number-pad"
                placeholder="1"
                placeholderTextColor={colors.textLight}
                style={styles.input}
                accessibilityLabel="Day of the month"
              />
            </>
          ) : null}
          <Text style={styles.fieldLabel}>Save into</Text>
          <View style={styles.chips}>
            {[{ id: null as string | null, label: 'Unallocated' }, ...goals.map((g) => ({ id: g.id, label: g.name }))].map(
              (g) => {
                const active = g.id === goalId;
                return (
                  <Pressable
                    key={g.id ?? 'none'}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setGoalId(g.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{g.label}</Text>
                  </Pressable>
                );
              },
            )}
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" style={styles.save} onPress={saveRule}>
            <Text style={styles.saveText}>Create rule</Text>
          </Pressable>
        </View>
      ) : null}

      {savingsRules.length === 0 ? (
        <Text style={styles.empty}>No rules yet. Add a round-up or a monthly sweep to save without thinking about it.</Text>
      ) : (
        <View style={styles.list}>
          {savingsRules.map((r) => (
            <View key={r.id} style={styles.row}>
              <Text style={styles.rowName}>
                {r.name}
                {r.active ? '' : ' (paused)'}
              </Text>
              <Text style={styles.meta}>
                {ruleSummary(r)}
                {r.goalId ? ` · into ${goals.find((g) => g.id === r.goalId)?.name ?? 'a goal'}` : ''}
              </Text>
              <View style={styles.actions}>
                <Pressable accessibilityRole="button" onPress={() => toggleSavingsRule(r.id)}>
                  <Text style={styles.action}>{r.active ? 'Pause' : 'Resume'}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => removeSavingsRule(r.id)}>
                  <Text style={styles.action}>Remove</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}

      <Pressable accessibilityRole="button" style={styles.runButton} onPress={runNow}>
        <Text style={styles.runText}>Check for savings now</Text>
      </Pressable>
      {lastRun ? <Text style={styles.hint}>{lastRun}</Text> : null}

      <Text style={styles.section}>Recent savings</Text>
      <View style={styles.card}>
        {recent.length === 0 ? (
          <Text style={styles.empty}>Nothing saved yet.</Text>
        ) : (
          recent.map((s) => {
            const rule = savingsRules.find((r) => r.id === s.ruleId);
            return (
              <View key={s.key} style={styles.line}>
                <Text style={styles.rowName}>{rule?.name ?? 'Removed rule'}</Text>
                <Text style={styles.meta}>
                  {formatRupees(s.amountPaise)} · {formatIsoDate(s.date)}
                </Text>
              </View>
            );
          })
        )}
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
    summary: { backgroundColor: colors.accent, borderRadius: 20, padding: 20 },
    label: { fontSize: 12, color: '#E8F5E9', fontWeight: '600' },
    big: { fontSize: 30, fontWeight: '800', color: colors.white, marginTop: 4 },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
    value: { fontSize: 16, fontWeight: '700', color: colors.white, marginTop: 2 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 16 },
    cardTitle: { fontSize: 14, fontWeight: '800', color: colors.textDark },
    body: { fontSize: 18, fontWeight: '700', color: colors.primary, marginTop: 4 },
    meta: { fontSize: 12, color: colors.textGray, marginTop: 2 },
    sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 8 },
    section: { fontSize: 16, fontWeight: '800', color: colors.textDark },
    form: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 12 },
    fieldLabel: { fontSize: 13, fontWeight: '700', color: colors.textGray, marginTop: 12, marginBottom: 6 },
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
    empty: { textAlign: 'center', marginVertical: 12, color: colors.textGray, fontSize: 14 },
    list: { backgroundColor: colors.surface, borderRadius: 16, overflow: 'hidden' },
    row: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.chipBorder,
    },
    rowName: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    actions: { flexDirection: 'row', gap: 16, marginTop: 10 },
    action: { fontSize: 13, fontWeight: '700', color: colors.textGray },
    runButton: { backgroundColor: colors.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 20, marginBottom: 24 },
    runText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    hint: { fontSize: 13, color: colors.primary, marginTop: 8, textAlign: 'center' },
    line: { marginBottom: 10 },
  }),
);
