import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLedger } from '@/data/transactions';
import { ACTIVITY_FILTERS, isUncategorized, monthLabel, type Txn } from '@/domain/activity';
import { activeFilterCount, applyActivityFilter, NO_FILTER, type ActivityFilterState } from '@/domain/activityFilter';
import { splitMatches, type SplitsByTxn } from '@/domain/transactionSplits';
import { recurringCards, type RecurringCardItem } from '@/domain/recurring';
import { usePremium } from '@/premium/usePremium';
import { ACTIVITY_AI_ALERTS, AI_ALERT_STYLE, type AiAlert } from '@/ai/alerts';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { bankLogoFor } from '@/ui/bankLogos';
import { ActivityFilterSheet } from '@/ui/ActivityFilterSheet';
import { AddFab } from '@/ui/AddFab';
import { TransactionDetailSheet } from '@/ui/TransactionDetailSheet';
import { MerchantSectionHeader, MerchantTransactionRow, formatTxDate } from '@/ui/MerchantRow';

/** The premium filter chips, as the Flutter app shows them to paying users. */
const PREMIUM_FILTERS = ['All', 'Income', 'Expenses', 'Pending', 'Premium Alerts', 'Custom'];
const GREEN = '#2E7D32';

/**
 * The Flutter app's Activity (Txns) tab. Free users see the heading and the
 * category chips. Premium users see the "AI Categorized" badge, the premium
 * chips, and the AI alerts placed between the first transactions.
 */
export default function ActivityScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const premium = usePremium() === true;
  const { txns, splits, accounts, bills, customTags } = useLedger();
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('Categorized');
  const [openId, setOpenId] = useState<string | null>(null);
  const [custom, setCustom] = useState<ActivityFilterState>(NO_FILTER);
  const [filtering, setFiltering] = useState(false);
  const inUse = activeFilterCount(custom);

  const filters = premium ? PREMIUM_FILTERS : [...ACTIVITY_FILTERS];
  const accountName = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);
  // The account each transfer reaches, keyed by the transfer's shared ref.
  const transferTo = useMemo(
    () => new Map(txns.filter((t) => t.type === 'transfer_in' && t.transferRef).map((t) => [t.transferRef as string, t.accountId])),
    [txns],
  );
  const recurring = useMemo(
    () => recurringCards(bills, txns, (id) => (id ? (accountName.get(id) ?? '') : '')),
    [bills, txns, accountName],
  );
  // applyActivityFilter drops transfer_in rows: each transfer is shown once, as transfer_out.
  // Both tabs follow the search and filters, so each count says where the matches are.
  const byTab = useMemo(() => {
    const found = applyFilter(applyActivityFilter(txns, custom), splits, filter, query);
    const loose = (t: Txn) => categoriesOf(t, splits).every((category) => isUncategorized({ type: t.type, category }));
    return { Categorized: found.filter((t) => !loose(t)), Uncategorized: found.filter(loose) };
  }, [txns, custom, splits, filter, query]);
  const searching = query.trim() !== '' || filter !== 'All' || inUse > 0;
  const rows = useMemo(
    () =>
      buildRows(byTab[tab], ACTIVITY_AI_ALERTS, {
        // A filtered list shows only what was asked for, without the alerts and recurring cards.
        alerts: premium && inUse === 0 && tab === 'Categorized',
        recurring: recurring.length > 0 && inUse === 0 && tab === 'Categorized',
        months: custom.sort === 'newest' || custom.sort === 'oldest',
      }),
    [byTab, tab, custom.sort, inUse, premium, recurring.length],
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {premium ? (
        <View style={styles.aiBadgeWrap}>
          <View style={styles.aiBadge}>
            <Text style={styles.aiBadgeText}>99% AI Categorized</Text>
          </View>
        </View>
      ) : (
        <Text style={styles.heading}>Activity</Text>
      )}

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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={inUse > 0 ? `Filter & sort, ${inUse} in use` : 'Filter & sort'}
          onPress={() => setFiltering(true)}
          hitSlop={12}
          style={styles.filterButton}
        >
          <Ionicons name="options-outline" size={20} color={inUse > 0 ? colors.primary : colors.textLight} />
          {inUse > 0 ? <Text style={styles.filterCount}>{inUse}</Text> : null}
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
        {filters.map((f) => {
          // "Custom" opens the sheet instead of being a filter of its own.
          const active = f === 'Custom' ? inUse > 0 : f === filter;
          return (
            <Pressable
              key={f}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => (f === 'Custom' ? setFiltering(true) : setFilter(f))}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{f}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map((t) => (
          <Pressable
            key={t}
            accessibilityRole="tab"
            accessibilityState={{ selected: t === tab }}
            onPress={() => setTab(t)}
            style={[styles.tab, t === tab && styles.tabOn]}
          >
            <Text style={[styles.tabText, t === tab && styles.tabTextOn]}>{`${t} (${byTab[t].length})`}</Text>
          </Pressable>
        ))}
      </View>

      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={({ item }) => {
          if (item.kind === 'month') return <MerchantSectionHeader label={item.label} />;
          if (item.kind === 'alert') return <AiAlertRow alert={item.alert} />;
          if (item.kind === 'recurring') return <RecurringSection cards={recurring} />;
          if (item.txn.type === 'transfer_out') {
            // One row per transfer: "From → To", with the paired transfer_in row hidden.
            const from = item.txn.accountId ? (accountName.get(item.txn.accountId) ?? '') : '';
            const toId = item.txn.transferRef ? transferTo.get(item.txn.transferRef) : null;
            const to = toId ? (accountName.get(toId) ?? '') : '';
            return (
              <MerchantTransactionRow
                name={from && to ? `${from} → ${to}` : 'Transfer'}
                category="Transfer"
                amountPaise={item.txn.amountPaise}
                isIncome={false}
                date={item.txn.occurredOn}
                logo={bankLogoFor(from)}
                onPress={() => setOpenId(item.txn.id)}
              />
            );
          }
          const account = item.txn.accountId ? (accountName.get(item.txn.accountId) ?? '') : '';
          const category = categoriesOf(item.txn, splits).join(', ');
          return (
            <MerchantTransactionRow
              name={item.txn.payee || item.txn.category}
              category={account ? `${category} · ${account}` : category}
              amountPaise={item.txn.amountPaise}
              isIncome={item.txn.type === 'income'}
              date={item.txn.occurredOn}
              logo={bankLogoFor(account)}
              onPress={() => setOpenId(item.txn.id)}
            />
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>{searching ? 'No transactions match.' : EMPTY[tab]}</Text>}
        contentContainerStyle={styles.list}
      />

      <AddFab />

      {filtering ? (
        <ActivityFilterSheet
          value={custom}
          accounts={accounts}
          customTags={customTags}
          onApply={setCustom}
          onClose={() => setFiltering(false)}
        />
      ) : null}

      {openId ? <TransactionDetailSheet id={openId} onClose={() => setOpenId(null)} /> : null}
    </View>
  );
}

type Row =
  | { kind: 'month'; key: string; label: string }
  | { kind: 'txn'; key: string; txn: Txn }
  | { kind: 'alert'; key: string; alert: AiAlert }
  | { kind: 'recurring'; key: string };

const TABS = ['Categorized', 'Uncategorized'] as const;
type Tab = (typeof TABS)[number];
const EMPTY: Record<Tab, string> = {
  Categorized: 'No categorized transactions yet.',
  Uncategorized: 'No uncategorized transactions.\nEverything here has a category. 🎉',
};

const CATEGORY_CHIPS = ['Food', 'Travel', 'Bills', 'EMI', 'Shopping'];

/** The categories a transaction counts in: its own, or those of its parts when it is split. */
function categoriesOf(t: Txn, splits: SplitsByTxn): string[] {
  const lines = splits.get(t.id);
  return lines && splitMatches(t, lines) ? [...new Set(lines.map((l) => l.category))] : [t.category];
}

/** Filtered by the chip and the search text, in the order given. */
function applyFilter(txns: readonly Txn[], splits: SplitsByTxn, filter: string, query: string): Txn[] {
  const q = query.trim().toLowerCase();
  return txns
    .filter((t) => {
      if (filter === 'All') return true;
      if (filter === 'Income') return t.type === 'income';
      if (filter === 'Expenses') return t.type === 'expense';
      // "Food" has to catch "Food & Drink", so the chip matches part of the category name.
      if (CATEGORY_CHIPS.includes(filter)) return categoriesOf(t, splits).some((c) => c.includes(filter));
      if (filter === 'Others') return categoriesOf(t, splits).some((c) => !CATEGORY_CHIPS.some((chip) => c.includes(chip)));
      return true; // Pending and Premium Alerts show everything, as in the Flutter app.
    })
    .filter((t) => q === '' || t.payee.toLowerCase().includes(q) || categoriesOf(t, splits).some((c) => c.toLowerCase().includes(q)));
}

/**
 * The list in order. When asked for, the alerts sit between the first three
 * transactions, then the rest follow. In date order, a month heading goes before
 * the first transaction of each month. The recurring cards close the list.
 */
function buildRows(txns: Txn[], alerts: AiAlert[], show: { alerts: boolean; recurring: boolean; months: boolean }): Row[] {
  type Item = { kind: 'txn'; txn: Txn } | { kind: 'alert'; alert: AiAlert };
  const items: Item[] = [];
  if (show.alerts) {
    const order: Item[] = [];
    const t = txns.map((txn): Item => ({ kind: 'txn', txn }));
    const a = alerts.map((alert): Item => ({ kind: 'alert', alert }));
    if (t[0]) order.push(t[0]);
    if (a[0]) order.push(a[0]);
    if (t[1]) order.push(t[1]);
    if (a[1]) order.push(a[1]);
    if (t[2]) order.push(t[2]);
    if (a[2]) order.push(a[2]);
    items.push(...order, ...t.slice(3));
  } else {
    items.push(...txns.map((txn): Item => ({ kind: 'txn', txn })));
  }

  const rows: Row[] = [];
  let lastMonth = '';
  items.forEach((item, i) => {
    if (item.kind === 'alert') {
      rows.push({ kind: 'alert', key: `alert-${i}`, alert: item.alert });
      return;
    }
    const month = `${item.txn.occurredOn.getFullYear()}-${item.txn.occurredOn.getMonth()}`;
    if (show.months && month !== lastMonth) {
      rows.push({ kind: 'month', key: `month-${item.txn.id}`, label: monthLabel(item.txn.occurredOn) });
      lastMonth = month;
    }
    rows.push({ kind: 'txn', key: item.txn.id, txn: item.txn });
  });
  if (show.recurring) rows.push({ kind: 'recurring', key: 'recurring' });
  return rows;
}

/** A premium alert between the transactions: coloured bar, icon, and message (the Flutter AiAlertRow). */
function AiAlertRow({ alert }: { alert: AiAlert }) {
  const styles = useStyles();
  const look = AI_ALERT_STYLE[alert.kind];
  return (
    <View style={styles.alertCard}>
      <View style={[styles.alertBar, { backgroundColor: look.border }]} />
      <View style={styles.alertBody}>
        <View style={[styles.alertIcon, { backgroundColor: look.iconBg }]}>
          <Ionicons name={look.icon} size={18} color={look.iconColor} />
        </View>
        <View style={styles.alertText}>
          <Text style={[styles.alertTitle, { color: look.title }]}>{alert.title}</Text>
          <Text style={styles.alertBodyText}>{alert.body}</Text>
        </View>
      </View>
    </View>
  );
}

const BRAND_COLORS = ['#EF4444', '#22C55E', '#3B82F6', '#7C3AED', '#F59E0B', '#14B8A6'];

/** The "Recurring Payments" cards under the list, from recurring bills and imported auto-debits. */
function RecurringSection({ cards }: { cards: RecurringCardItem[] }) {
  const styles = useStyles();
  return (
    <View style={styles.recurring}>
      <Text style={styles.recurringTitle}>Recurring Payments</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recurringRow}>
        {cards.map((card) => (
          <RecurringCard key={card.key} card={card} />
        ))}
      </ScrollView>
    </View>
  );
}

function RecurringCard({ card }: { card: RecurringCardItem }) {
  const styles = useStyles();
  const brand = BRAND_COLORS[card.name.split('').reduce((sum, c) => sum + c.charCodeAt(0), 0) % BRAND_COLORS.length];
  const initial = card.name.trim()[0]?.toUpperCase() ?? '?';
  return (
    <View style={styles.recurringCard}>
      <View style={styles.recurringHead}>
        <View style={[styles.recurringBadge, { backgroundColor: `${brand}1A` }]}>
          <Text style={[styles.recurringInitial, { color: brand }]}>{initial}</Text>
        </View>
        <Text style={styles.recurringName} numberOfLines={1}>
          {card.name}
        </Text>
      </View>
      <Text style={styles.recurringDescription} numberOfLines={2}>
        {card.description}
      </Text>
      <Text style={styles.recurringLabel}>Next payment</Text>
      <Text style={styles.recurringValue}>{card.nextDue ? formatTxDate(card.nextDue) : 'Monthly'}</Text>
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
    aiBadgeWrap: { alignItems: 'center', paddingTop: 12 },
    aiBadge: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, backgroundColor: GREEN },
    aiBadgeText: { fontFamily: FONT.bold, fontSize: 12, color: '#FFFFFF' },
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
    filterButton: { flexDirection: 'row', alignItems: 'center', marginLeft: 8 },
    filterCount: { marginLeft: 4, fontFamily: FONT.bold, fontSize: 12, color: colors.primary },
    tabs: { flexDirection: 'row', marginTop: 8, marginHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.chipBorder },
    tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
    tabOn: { borderBottomColor: colors.primary },
    tabText: { fontFamily: FONT.semibold, fontSize: 13, color: colors.textGray },
    tabTextOn: { fontFamily: FONT.bold, color: colors.primary },
    // No fixed height: the row sizes to its chips, so none is cut off at the bottom.
    chipsScroll: { marginTop: 12, flexGrow: 0, flexShrink: 0 },
    chips: { paddingHorizontal: 16, paddingVertical: 2, alignItems: 'center' },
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
    alertCard: {
      flexDirection: 'row',
      marginHorizontal: 16,
      marginVertical: 4,
      overflow: 'hidden',
      borderTopRightRadius: 12,
      borderBottomRightRadius: 12,
      borderWidth: 1,
      borderColor: colors.searchBg,
      backgroundColor: colors.surface,
    },
    alertBar: { width: 3 },
    alertBody: { flex: 1, flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 12 },
    alertIcon: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    alertText: { flex: 1, marginLeft: 12 },
    alertTitle: { fontFamily: FONT.bold, fontSize: 12 },
    alertBodyText: { marginTop: 2, fontFamily: FONT.semibold, fontSize: 12, lineHeight: 17, color: colors.chipText },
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
