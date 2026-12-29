import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useLedger } from '@/data/transactions';
import { budgetsForMonth, copyBudgetDrafts, shiftMonth } from '@/domain/budgets';
import { categoryNames } from '@/domain/categories';
import { wholeRupees } from '@/domain/money';
import { categoryStyleFor } from '@/ui/categoryCatalog';
import { BudgetSheet } from '@/ui/BudgetSheet';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * The Flutter app's Budgets screen: the month selector, the total card, a tile
 * per budget with its progress, the empty state, and the New budget sheet. A tile
 * opens its category page, where the budget can be edited or deleted.
 */
const GREEN = '#2E7D32';
const MONTHS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function BudgetsScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { spend, budgets, saveBudget, saveBudgets, customCategories } = useLedger();
  const now = new Date();
  const [month, setMonth] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 });
  const [adding, setAdding] = useState(false);

  const state = useMemo(() => budgetsForMonth(budgets, spend, month.year, month.month), [budgets, spend, month]);
  const previous = shiftMonth(month.year, month.month, -1);
  const copyable = useMemo(
    () => copyBudgetDrafts(budgets, previous, month),
    // previous is derived from month, so month is the real dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [budgets, month],
  );
  const categories = useMemo(() => categoryNames('expense', customCategories), [customCategories]);
  const totalOver = state.totalSpentPaise > state.totalLimitPaise;
  const totalProgress = state.totalLimitPaise > 0 ? Math.min(state.totalSpentPaise / state.totalLimitPaise, 1) : 0;

  function shift(delta: number) {
    setMonth((m) => shiftMonth(m.year, m.month, delta));
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={20} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>Budgets</Text>
        <View style={styles.spacer} />
        <Pressable onPress={() => setAdding(true)} accessibilityRole="button" style={styles.newButton}>
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.newText}>New</Text>
        </Pressable>
      </View>

      <View style={styles.monthRow}>
        <Pressable onPress={() => shift(-1)} accessibilityRole="button" accessibilityLabel="Previous month" style={styles.monthArrow}>
          <MaterialIcons name="chevron-left" size={22} color="#374151" />
        </Pressable>
        <Text style={styles.monthText}>{`${MONTHS[month.month]} ${month.year}`}</Text>
        <Pressable onPress={() => shift(1)} accessibilityRole="button" accessibilityLabel="Next month" style={styles.monthArrow}>
          <MaterialIcons name="chevron-right" size={22} color="#374151" />
        </Pressable>
      </View>

      {copyable.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => saveBudgets(copyable)}
          style={styles.copyButton}
        >
          <Ionicons name="copy-outline" size={16} color={GREEN} />
          <Text style={styles.copyText}>{`Copy ${copyable.length} from last month`}</Text>
        </Pressable>
      ) : null}

      {state.budgets.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyBox}>
            <Ionicons name="wallet-outline" size={44} color={colors.textGray} />
          </View>
          <Text style={styles.emptyTitle}>No budgets yet</Text>
          <Text style={styles.emptyText}>Tap “+ New” to create your first budget</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          <View style={styles.total}>
            <Text style={styles.totalLabel}>Total Budget</Text>
            <Text style={styles.totalValue}>{`${wholeRupees(state.totalSpentPaise)} / ${wholeRupees(state.totalLimitPaise)}`}</Text>
            <View style={styles.totalTrack}>
              <View style={[styles.totalFill, { width: `${totalProgress * 100}%`, backgroundColor: totalOver ? '#F87171' : '#4ADE80' }]} />
            </View>
            <Text style={[styles.totalNote, totalOver && { color: '#F87171' }]}>
              {totalOver
                ? `${wholeRupees(state.totalSpentPaise - state.totalLimitPaise)} over budget`
                : `${wholeRupees(state.totalLimitPaise - state.totalSpentPaise)} remaining`}
            </Text>
          </View>

          {state.budgets.map((s) => {
            const look = categoryStyleFor(s.budget.categoryName);
            const barColor = s.isOver ? colors.expense : look.fg;
            const remaining = s.budget.limitPaise - s.spentPaise;
            return (
              <Pressable
                key={s.budget.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/budget-category', params: { id: s.budget.id } })}
                style={styles.tile}
              >
                <View style={styles.tileHead}>
                  <View style={[styles.tileIcon, { backgroundColor: look.bg }]}>
                    <MaterialIcons name={look.icon as React.ComponentProps<typeof MaterialIcons>['name']} size={22} color={look.fg} />
                  </View>
                  <Text style={styles.tileName}>{s.budget.categoryName}</Text>
                  <Text style={styles.tileAmount}>{`${wholeRupees(s.spentPaise)} / ${wholeRupees(s.budget.limitPaise)}`}</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${s.progress * 100}%`, backgroundColor: barColor }]} />
                </View>
                <Text style={[styles.tileNote, s.isOver && { color: colors.expense }]}>
                  {s.isOver ? `${wholeRupees(-remaining)} over budget` : `${wholeRupees(remaining)} left`}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {adding ? (
        <BudgetSheet
          budget={null}
          categories={categories}
          onClose={() => setAdding(false)}
          onSave={(draft) => {
            saveBudget({ ...draft, year: month.year, month: month.month });
            setAdding(false);
          }}
        />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 12 },
    back: { padding: 4, marginRight: 4 },
    title: { fontFamily: FONT.bold, fontSize: 20, color: GREEN },
    spacer: { flex: 1 },
    newButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: 12,
      paddingRight: 16,
      paddingVertical: 8,
      borderRadius: 24,
      backgroundColor: GREEN,
    },
    newText: { marginLeft: 2, fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
    copyButton: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'center',
      gap: 6,
      marginTop: 4,
      marginBottom: 8,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: GREEN,
    },
    copyText: { fontFamily: FONT.bold, fontSize: 14, color: GREEN },
    monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 4 },
    monthArrow: {
      width: 40,
      height: 40,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthText: { fontFamily: FONT.bold, fontSize: 18, color: colors.textDark },
    empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    emptyBox: {
      width: 96,
      height: 96,
      borderRadius: 24,
      backgroundColor: '#E8F0EC',
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyTitle: { marginTop: 20, fontFamily: FONT.bold, fontSize: 22, color: colors.textDark },
    emptyText: { marginTop: 8, fontFamily: FONT.regular, fontSize: 15, color: colors.textLight },
    list: { padding: 16, paddingBottom: 32, gap: 12 },
    total: { padding: 20, borderRadius: 20, backgroundColor: '#0A3D2E' },
    totalLabel: { fontFamily: FONT.medium, fontSize: 15, color: '#B7C9C1' },
    totalValue: { marginTop: 8, fontFamily: FONT.bold, fontSize: 26, color: '#FFFFFF' },
    totalTrack: { marginTop: 14, height: 8, borderRadius: 6, backgroundColor: '#1C5443', overflow: 'hidden' },
    totalFill: { height: 8, borderRadius: 6 },
    totalNote: { marginTop: 10, fontFamily: FONT.semibold, fontSize: 13, color: '#B7C9C1' },
    tile: {
      padding: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: '#EFF1F0',
      backgroundColor: colors.surface,
    },
    tileHead: { flexDirection: 'row', alignItems: 'center' },
    tileIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    tileName: { flex: 1, marginLeft: 12, fontFamily: FONT.bold, fontSize: 16, color: colors.textDark },
    tileAmount: { fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
    track: { marginTop: 12, height: 7, borderRadius: 6, backgroundColor: colors.track, overflow: 'hidden' },
    fill: { height: 7, borderRadius: 6 },
    tileNote: { marginTop: 8, fontFamily: FONT.semibold, fontSize: 12, color: colors.textLight },
  }),
);
