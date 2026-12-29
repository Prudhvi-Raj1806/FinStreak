import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useLedger } from '@/data/transactions';
import { budgetAlert, budgetDetail, type BudgetDetail } from '@/domain/budgetDetail';
import { categoryNames } from '@/domain/categories';
import { wholeRupees } from '@/domain/money';
import { bankLogoFor } from '@/ui/bankLogos';
import { BudgetSheet } from '@/ui/BudgetSheet';
import { categoryStyleFor } from '@/ui/categoryCatalog';
import { MerchantTransactionRow } from '@/ui/MerchantRow';
import { goBack } from '@/ui/nav';
import { colors, makeStyles } from '@/ui/theme';
import { TransactionDetailSheet } from '@/ui/TransactionDetailSheet';
import { FONT } from '@/ui/fonts';

/**
 * The old app's budget category page: how one month's budget is going, how much
 * is left for each remaining day, and the payments that count towards it.
 */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** One line on where the budget stands. */
function standing(d: BudgetDetail): string {
  if (d.when === 'past') {
    return d.leftPaise >= 0
      ? `This budget closed with ${wholeRupees(d.leftPaise)} left.`
      : `This budget closed ${wholeRupees(-d.leftPaise)} over plan.`;
  }
  if (d.leftPaise < 0) return `Over by ${wholeRupees(-d.leftPaise)}`;
  if (d.perDayPaise !== null) {
    if (d.daysLeft === 1) return `${wholeRupees(d.leftPaise)} left in this budget today.`;
    return `${wholeRupees(d.perDayPaise)}/day for the remaining ${d.daysLeft} days`;
  }
  return `${wholeRupees(d.leftPaise)} left in budget`;
}

export default function BudgetCategoryScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { budgets, spend, accounts, customCategories, saveBudget, removeBudget } = useLedger();
  const [editing, setEditing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const budget = budgets.find((b) => b.id === id);
  const now = useMemo(() => new Date(), []);
  const detail = useMemo(() => (budget ? budgetDetail(budget, spend, now) : null), [budget, spend, now]);
  const accountName = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.headerButton}>
        <Ionicons name="chevron-back" size={22} color={colors.textDark} />
      </Pressable>
      <Text style={styles.title} numberOfLines={1}>
        {budget?.categoryName ?? 'Budget'}
      </Text>
      {budget ? (
        <Pressable onPress={() => setEditing(true)} accessibilityRole="button" accessibilityLabel="Edit budget" style={styles.headerButton}>
          <Ionicons name="pencil" size={18} color={colors.primary} />
        </Pressable>
      ) : (
        <View style={styles.headerButton} />
      )}
    </View>
  );

  if (!budget || !detail) {
    return (
      <View style={styles.screen}>
        {header}
        <Text style={styles.empty}>This budget was removed.</Text>
      </View>
    );
  }

  const look = categoryStyleFor(budget.categoryName);
  const over = detail.leftPaise < 0;
  const alert = budgetAlert(detail, wholeRupees);

  return (
    <View style={styles.screen}>
      {header}
      <FlatList
        data={detail.txns}
        keyExtractor={(t, i) => `${t.id}-${i}`}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        ListHeaderComponent={
          <>
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <View style={[styles.icon, { backgroundColor: look.bg }]}>
                  <MaterialIcons name={look.icon as React.ComponentProps<typeof MaterialIcons>['name']} size={22} color={look.fg} />
                </View>
                <View style={styles.cardTitle}>
                  <Text style={styles.label}>MONTHLY BUDGET</Text>
                  <Text style={styles.limit}>{wholeRupees(budget.limitPaise)}</Text>
                </View>
                <Text style={styles.month}>{`${MONTHS[budget.month - 1]} ${budget.year}`}</Text>
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    { width: `${Math.min(detail.usedPercent, 100)}%`, backgroundColor: over ? colors.expense : look.fg },
                  ]}
                />
              </View>
              <View style={styles.pair}>
                <Text style={styles.figure}>{`Spent ${wholeRupees(detail.spentPaise)}`}</Text>
                <Text style={styles.figure}>{`Budget used ${detail.usedPercent}%`}</Text>
              </View>
              <Text style={[styles.standing, over && styles.over]}>{standing(detail)}</Text>
            </View>

            {alert ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/budget-alert', params: { id: budget.id } })}
                style={styles.alert}
              >
                <Ionicons name="alert-circle-outline" size={22} color={colors.expense} />
                <View style={styles.alertText}>
                  <Text style={styles.alertTitle}>{alert.title}</Text>
                  <Text style={styles.alertLink}>Bring this back on track</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
              </Pressable>
            ) : null}

            <Text style={styles.section}>Transactions</Text>
          </>
        }
        ListEmptyComponent={<Text style={styles.empty}>No transactions in this category yet.</Text>}
        renderItem={({ item }) => {
          const account = item.accountId ? (accountName.get(item.accountId) ?? '') : '';
          return (
            <MerchantTransactionRow
              name={item.payee || item.category}
              category={account || item.category}
              amountPaise={item.amountPaise}
              isIncome={false}
              date={item.occurredOn}
              logo={bankLogoFor(account)}
              onPress={() => setOpenId(item.id)}
            />
          );
        }}
      />

      {openId ? <TransactionDetailSheet id={openId} onClose={() => setOpenId(null)} /> : null}
      {editing ? (
        <BudgetSheet
          budget={budget}
          categories={categoryNames('expense', customCategories)}
          onClose={() => setEditing(false)}
          onSave={(draft) => {
            saveBudget({ ...draft, year: budget.year, month: budget.month });
            setEditing(false);
          }}
          onDelete={(budgetId) => {
            setEditing(false);
            goBack();
            removeBudget(budgetId);
          }}
        />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 8 },
    headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    title: { flex: 1, fontFamily: FONT.bold, fontSize: 20, color: colors.textDark },
    card: {
      marginHorizontal: 16,
      padding: 16,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.mintBorder,
      backgroundColor: colors.surface,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center' },
    icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    cardTitle: { flex: 1, marginLeft: 12 },
    label: { fontFamily: FONT.bold, fontSize: 11, letterSpacing: 0.6, color: colors.textLight },
    limit: { marginTop: 2, fontFamily: FONT.bold, fontSize: 24, color: colors.textDark },
    month: { fontFamily: FONT.semibold, fontSize: 13, color: colors.textGray },
    track: { height: 10, marginTop: 16, borderRadius: 6, backgroundColor: colors.searchBg, overflow: 'hidden' },
    fill: { height: 10, borderRadius: 6 },
    pair: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
    figure: { fontFamily: FONT.semibold, fontSize: 13, color: colors.textGray },
    standing: { marginTop: 10, fontFamily: FONT.bold, fontSize: 15, color: colors.primary },
    over: { color: colors.expense },
    alert: {
      flexDirection: 'row',
      alignItems: 'center',
      marginHorizontal: 16,
      marginTop: 12,
      padding: 14,
      borderRadius: 16,
      backgroundColor: colors.negativeSoft,
    },
    alertText: { flex: 1, marginHorizontal: 12 },
    alertTitle: { fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
    alertLink: { marginTop: 2, fontFamily: FONT.semibold, fontSize: 13, color: colors.expense },
    section: { marginHorizontal: 16, marginTop: 20, marginBottom: 4, fontFamily: FONT.bold, fontSize: 16, color: colors.textDark },
    empty: { paddingHorizontal: 16, paddingVertical: 24, textAlign: 'center', fontFamily: FONT.regular, fontSize: 14, color: colors.textGray },
  }),
);
