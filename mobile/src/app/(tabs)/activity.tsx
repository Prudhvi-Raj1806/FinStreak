import { useMemo, useState } from 'react';
import { ScrollView, SectionList, StyleSheet, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLedger } from '@/data/transactions';
import { ACTIVITY_FILTERS, filterTxns, groupByMonth, type ActivityFilter } from '@/domain/activity';
import type { RecurringBill } from '@/domain/recurring';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { bankLogoFor } from '@/ui/bankLogos';
import { AddFab } from '@/ui/AddFab';
import { MerchantSectionHeader, MerchantTransactionRow, formatTxDate } from '@/ui/MerchantRow';

/**
 * The Flutter app's Activity (Txns) tab: the heading, a rounded search field,
 * filter chips, transactions grouped by month, the recurring payments, and the
 * add button. The premium variant (AI badge and alerts) follows the Premium step.
 */
export default function ActivityScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { txns, accounts, bills } = useLedger();
  const [filter, setFilter] = useState<ActivityFilter>('All');
  const [query, setQuery] = useState('');

  const accountName = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);
  const sections = useMemo(
    () =>
      groupByMonth(filterTxns(txns, filter, query)).map((s) => ({
        title: s.label,
        data: s.items,
      })),
    [txns, filter, query],
  );
  const recurring = useMemo(
    () => bills.filter((b) => b.active).sort((a, b) => a.nextDue.getTime() - b.nextDue.getTime()),
    [bills],
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Text style={styles.heading}>Activity</Text>

      <View style={styles.search}>
        <Ionicons name="search" size={20} color={colors.textLight} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search transactions"
          placeholderTextColor="#9CA3AF"
          style={styles.searchInput}
          accessibilityLabel="Search transactions"
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
        {ACTIVITY_FILTERS.map((f) => {
          const active = f === filter;
          return (
            <Pressable
              key={f}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setFilter(f)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{f}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <SectionList
        sections={sections}
        keyExtractor={(t) => t.id}
        renderSectionHeader={({ section }) => <MerchantSectionHeader label={section.title} />}
        renderItem={({ item }) => {
          const account = item.accountId ? (accountName.get(item.accountId) ?? '') : '';
          return (
            <MerchantTransactionRow
              name={item.payee || item.category}
              category={account ? `${item.category} · ${account}` : item.category}
              amountPaise={item.amountPaise}
              isIncome={item.type === 'income'}
              date={item.occurredOn}
              logo={bankLogoFor(account)}
            />
          );
        }}
        ListFooterComponent={recurring.length > 0 ? <RecurringSection bills={recurring} /> : undefined}
        ListEmptyComponent={<Text style={styles.empty}>No transactions match.</Text>}
        contentContainerStyle={styles.list}
        stickySectionHeadersEnabled={false}
      />

      <AddFab />
    </View>
  );
}

const BRAND_COLORS = ['#EF4444', '#22C55E', '#3B82F6', '#7C3AED', '#F59E0B', '#14B8A6'];
const FREQUENCY_LABEL: Record<RecurringBill['frequency'], string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
};

/** The "Recurring Payments" cards under the list, from the active recurring bills. */
function RecurringSection({ bills }: { bills: RecurringBill[] }) {
  const styles = useStyles();
  return (
    <View style={styles.recurring}>
      <Text style={styles.recurringTitle}>Recurring Payments</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recurringRow}>
        {bills.map((bill) => (
          <RecurringCard key={bill.id} bill={bill} />
        ))}
      </ScrollView>
    </View>
  );
}

function RecurringCard({ bill }: { bill: RecurringBill }) {
  const styles = useStyles();
  const brand = BRAND_COLORS[bill.name.split('').reduce((sum, c) => sum + c.charCodeAt(0), 0) % BRAND_COLORS.length];
  const initial = bill.name.trim()[0]?.toUpperCase() ?? '?';
  return (
    <View style={styles.recurringCard}>
      <View style={styles.recurringHead}>
        <View style={[styles.recurringBadge, { backgroundColor: `${brand}1A` }]}>
          <Text style={[styles.recurringInitial, { color: brand }]}>{initial}</Text>
        </View>
        <Text style={styles.recurringName} numberOfLines={1}>
          {bill.name}
        </Text>
      </View>
      <Text style={styles.recurringDescription} numberOfLines={2}>
        {`Recurring · ${FREQUENCY_LABEL[bill.frequency]}`}
      </Text>
      <Text style={styles.recurringLabel}>Next payment</Text>
      <Text style={styles.recurringValue}>{formatTxDate(bill.nextDue)}</Text>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    heading: {
      paddingHorizontal: 16,
      paddingTop: 16,
      fontFamily: FONT.bold,
      fontSize: 24,
      color: colors.primary,
    },
    search: {
      height: 44,
      marginHorizontal: 16,
      marginTop: 12,
      paddingHorizontal: 14,
      borderRadius: 22,
      backgroundColor: colors.searchBg,
      flexDirection: 'row',
      alignItems: 'center',
    },
    searchInput: {
      flex: 1,
      marginLeft: 8,
      fontFamily: FONT.semibold,
      fontSize: 14,
      color: colors.textDark,
    },
    chipsScroll: { height: 36, marginTop: 12, flexGrow: 0 },
    chips: { paddingHorizontal: 16 },
    chip: {
      marginRight: 8,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
      height: 36,
      justifyContent: 'center',
    },
    chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { fontFamily: FONT.bold, fontSize: 12, color: colors.chipText },
    chipTextActive: { color: colors.white },
    list: { paddingBottom: 80 },
    empty: { textAlign: 'center', marginTop: 48, fontFamily: FONT.regular, fontSize: 14, color: colors.muted },
    recurring: { paddingTop: 16, paddingLeft: 16 },
    recurringTitle: { fontFamily: FONT.bold, fontSize: 18, color: colors.textDark, marginBottom: 12 },
    recurringRow: { paddingRight: 16 },
    recurringCard: {
      width: 150,
      marginRight: 10,
      padding: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    recurringHead: { flexDirection: 'row', alignItems: 'center' },
    recurringBadge: {
      width: 28,
      height: 28,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    recurringInitial: { fontFamily: FONT.bold, fontSize: 14 },
    recurringName: { flex: 1, marginLeft: 6, fontFamily: FONT.bold, fontSize: 13, color: colors.textDark },
    recurringDescription: { marginTop: 6, fontFamily: FONT.semibold, fontSize: 10, color: colors.textLight },
    recurringLabel: { marginTop: 6, fontFamily: FONT.semibold, fontSize: 9, color: colors.textLight },
    recurringValue: { fontFamily: FONT.bold, fontSize: 11, color: colors.textDark },
  }),
);
