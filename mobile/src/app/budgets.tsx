import { BackLabel } from '@/ui/BackLabel';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { budgetsForMonth, shiftMonth } from '@/domain/budgets';
import { categoryNames } from '@/domain/categories';
import { formatRupees, parseRupeesToPaise } from '@/domain/money';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function BudgetsScreen() {
  const styles = useStyles();
  const { txns, budgets, saveBudget, removeBudget, customCategories } = useLedger();
  const now = new Date();
  const [month, setMonth] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 });
  const BUDGET_CATEGORIES = categoryNames('expense', customCategories);

  const state = useMemo(
    () => budgetsForMonth(budgets, txns, month.year, month.month),
    [budgets, txns, month],
  );

  const [category, setCategory] = useState(BUDGET_CATEGORIES[0]);
  const [limit, setLimit] = useState('');
  const [error, setError] = useState<string | null>(null);

  function save() {
    const limitPaise = parseRupeesToPaise(limit);
    if (limitPaise === null) {
      setError('Enter a budget greater than zero, such as 5,000.');
      return;
    }
    saveBudget({ categoryName: category, limitPaise, year: month.year, month: month.month });
    setLimit('');
    setError(null);
  }

  const totalOver = state.totalSpentPaise > state.totalLimitPaise;
  const totalProgress =
    state.totalLimitPaise > 0 ? Math.min(state.totalSpentPaise / state.totalLimitPaise, 1) : 0;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>Budgets</Text>
        <View style={{ width: 56 }} />
      </View>

      <View style={styles.monthNav}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          onPress={() => setMonth((m) => shiftMonth(m.year, m.month, -1))}
        >
          <Text style={styles.link}>‹ Prev</Text>
        </Pressable>
        <Text style={styles.monthText}>
          {MONTH_NAMES[month.month - 1]} {month.year}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => setMonth((m) => shiftMonth(m.year, m.month, 1))}
        >
          <Text style={styles.link}>Next ›</Text>
        </Pressable>
      </View>

      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Total budget</Text>
        <Text style={styles.totalValue}>
          {formatRupees(state.totalSpentPaise)} / {formatRupees(state.totalLimitPaise)}
        </Text>
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              { width: `${totalProgress * 100}%`, backgroundColor: totalOver ? '#F87171' : '#4ADE80' },
            ]}
          />
        </View>
        <Text style={[styles.totalNote, totalOver && { color: '#F87171' }]}>
          {totalOver
            ? `${formatRupees(state.totalSpentPaise - state.totalLimitPaise)} over budget`
            : `${formatRupees(state.totalLimitPaise - state.totalSpentPaise)} remaining`}
        </Text>
      </View>

      <View style={styles.form}>
        <Text style={styles.label}>Category</Text>
        <View style={styles.chips}>
          {BUDGET_CATEGORIES.map((c) => {
            const active = c === category;
            return (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setCategory(c)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{c}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Monthly limit (₹)</Text>
        <TextInput
          value={limit}
          onChangeText={(v) => {
            setLimit(v);
            setError(null);
          }}
          keyboardType="decimal-pad"
          placeholder="0.00"
          placeholderTextColor={colors.textLight}
          style={styles.input}
          accessibilityLabel="Monthly limit in rupees"
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable accessibilityRole="button" style={styles.save} onPress={save}>
          <Text style={styles.saveText}>Save budget</Text>
        </Pressable>
      </View>

      {state.budgets.length === 0 ? (
        <Text style={styles.empty}>No budgets for this month yet.</Text>
      ) : (
        <View style={styles.list}>
          {state.budgets.map((s) => {
            const over = s.isOver;
            return (
              <View key={s.budget.id} style={styles.row}>
                <View style={styles.rowTop}>
                  <Text style={styles.rowName}>{s.budget.categoryName}</Text>
                  <Text style={[styles.rowAmount, over && { color: colors.expense }]}>
                    {formatRupees(s.spentPaise)} / {formatRupees(s.budget.limitPaise)}
                  </Text>
                </View>
                <View style={styles.trackLight}>
                  <View
                    style={[
                      styles.fillLight,
                      { width: `${s.progress * 100}%`, backgroundColor: over ? colors.expense : colors.primary },
                    ]}
                  />
                </View>
                <View style={styles.rowBottom}>
                  <Text style={[styles.rowMeta, over && { color: colors.expense }]}>
                    {over
                      ? `${formatRupees(-s.remainingPaise)} over budget`
                      : `${formatRupees(s.remainingPaise)} remaining`}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${s.budget.categoryName} budget`}
                    onPress={() => removeBudget(s.budget.id)}
                  >
                    <Text style={styles.remove}>Remove</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 56, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    monthNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    monthText: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    totalCard: { backgroundColor: colors.accent, borderRadius: 20, padding: 20 },
    totalLabel: { fontSize: 14, color: '#E8F5E9', fontWeight: '600' },
    totalValue: { fontSize: 24, fontWeight: '800', color: colors.white, marginTop: 6 },
    track: { height: 8, borderRadius: 6, backgroundColor: '#1C5443', marginTop: 14, overflow: 'hidden' },
    fill: { height: 8, borderRadius: 6 },
    totalNote: { fontSize: 13, fontWeight: '600', color: '#E8F5E9', marginTop: 10 },
    form: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 16 },
    label: { fontSize: 13, fontWeight: '700', color: colors.textGray, marginTop: 8, marginBottom: 6 },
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
    empty: { textAlign: 'center', marginTop: 32, color: colors.textGray, fontSize: 14 },
    list: { backgroundColor: colors.surface, borderRadius: 16, marginTop: 16, overflow: 'hidden' },
    row: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.chipBorder,
    },
    rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    rowName: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    rowAmount: { fontSize: 13, fontWeight: '700', color: colors.textDark },
    trackLight: { height: 6, borderRadius: 4, backgroundColor: colors.searchBg, marginTop: 10, overflow: 'hidden' },
    fillLight: { height: 6, borderRadius: 4 },
    rowBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
    rowMeta: { fontSize: 12, color: colors.textGray, fontWeight: '600' },
    remove: { fontSize: 12, fontWeight: '700', color: colors.textGray },
  }),
);
