import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLedger } from '@/data/transactions';
import { ACCOUNT_TYPES, accountsState, type AccountSummary, type AccountType } from '@/domain/accounts';
import { formatRupees } from '@/domain/money';
import { bankLogoFor } from '@/ui/bankLogos';
import { NewAccountSheet } from '@/ui/NewAccountSheet';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * The Flutter app's Accounts screen: a dark green total card (total, assets,
 * liabilities, total spent), the accounts grouped by type, the New button for
 * the sheet, and the Import Statement button.
 */
const GREEN = '#2E7D32';
const TYPE_LABEL: Record<AccountType, string> = { cash: 'CASH', bank: 'BANK', credit_card: 'CREDIT CARD' };
const TYPE_ICON: Record<AccountType, React.ComponentProps<typeof Ionicons>['name']> = {
  cash: 'wallet',
  bank: 'business',
  credit_card: 'card',
};
const TYPE_COLORS: Record<AccountType, { bg: string; fg: string }> = {
  cash: { bg: '#D1FADF', fg: '#2E7D32' },
  bank: { bg: '#DBEAFE', fg: '#2563EB' },
  credit_card: { bg: '#EDE9FE', fg: '#7C3AED' },
};

export default function AccountsScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { txns, accounts, addAccount, updateAccount, removeAccount } = useLedger();
  const state = useMemo(() => accountsState(accounts, txns), [accounts, txns]);

  const [sheet, setSheet] = useState<{ account: (typeof accounts)[number] | null } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function save(draft: Parameters<typeof addAccount>[0], editingId: string | null) {
    if (editingId) {
      updateAccount(editingId, draft);
    } else {
      const merged = addAccount(draft);
      if (merged) setNotice(`Added to existing "${draft.name}" account`);
    }
    setSheet(null);
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={20} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>Accounts</Text>
        <View style={styles.spacer} />
        <Pressable onPress={() => setSheet({ account: null })} accessibilityRole="button" style={styles.newButton}>
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.newText}>New</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.total}>
          <Text style={styles.totalLabel}>Total Amount</Text>
          <Text style={styles.totalValue}>{formatRupees(state.totalPaise)}</Text>
          <View style={styles.divider} />
          <View style={styles.metrics}>
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>Assets</Text>
              <Text style={styles.metricValue}>{formatRupees(state.assetsPaise)}</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>Liabilities</Text>
              <Text style={[styles.metricValue, { color: '#F87171' }]}>{formatRupees(state.liabilitiesPaise)}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.spentRow}>
            <Text style={styles.metricLabel}>Total Spent</Text>
            <Text style={[styles.metricValue, { color: '#FBBF24' }]}>{formatRupees(state.totalExpensePaise)}</Text>
          </View>
        </View>

        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

        {state.accounts.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="wallet-outline" size={48} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>No accounts yet</Text>
            <Text style={styles.emptyText}>Tap “New” to add your first account.</Text>
          </View>
        ) : (
          ACCOUNT_TYPES.map((type) => {
            const rows = state.accounts.filter((s) => s.account.type === type);
            if (rows.length === 0) return null;
            return (
              <View key={type} style={styles.group}>
                <Text style={styles.groupLabel}>{TYPE_LABEL[type]}</Text>
                {rows.map((summary) => (
                  <AccountTile
                    key={summary.account.id}
                    summary={summary}
                    onPress={() => setSheet({ account: summary.account })}
                  />
                ))}
              </View>
            );
          })
        )}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/import-statement')}
          style={styles.importButton}
        >
          <Ionicons name="cloud-upload-outline" size={20} color={GREEN} />
          <Text style={styles.importText}>Import Statement</Text>
        </Pressable>
      </ScrollView>

      {sheet ? (
        <NewAccountSheet
          account={sheet.account}
          onClose={() => setSheet(null)}
          onSave={save}
          onDelete={(id) => {
            removeAccount(id);
            setSheet(null);
          }}
        />
      ) : null}
    </View>
  );
}

function AccountTile({ summary, onPress }: { summary: AccountSummary; onPress: () => void }) {
  const styles = useStyles();
  const { account } = summary;
  const look = TYPE_COLORS[account.type];
  const logo = bankLogoFor(account.name);
  // A credit card's balance is what it owes, so it reads as a negative amount.
  const display = account.type === 'credit_card' ? -summary.currentPaise : summary.currentPaise;
  const negative = display < 0;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.tile}>
      {logo ? (
        <Image source={logo} style={styles.logo} />
      ) : (
        <View style={[styles.logo, { backgroundColor: look.bg }]}>
          <Ionicons name={TYPE_ICON[account.type]} size={24} color={look.fg} />
        </View>
      )}
      <View style={styles.tileBody}>
        <Text style={styles.tileName} numberOfLines={1}>
          {account.name}
        </Text>
        <Text style={styles.tileOpening}>{`Opening: ${formatRupees(account.openingPaise)}`}</Text>
        <View style={styles.spentLine}>
          <Ionicons name="arrow-down" size={13} color="#DC2626" />
          <Text style={styles.spentText} numberOfLines={1}>
            {`Total spent: ${formatRupees(summary.totalExpensePaise)}`}
          </Text>
        </View>
      </View>
      <Text style={[styles.tileAmount, { color: negative ? colors.expense : colors.textDark }]}>
        {formatRupees(display)}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingBottom: 12,
    },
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
    content: { padding: 16, paddingTop: 8, paddingBottom: 32 },
    total: { padding: 24, borderRadius: 20, backgroundColor: '#0A3D2E' },
    totalLabel: { fontFamily: FONT.medium, fontSize: 15, color: '#B7C9C1' },
    totalValue: { marginTop: 8, fontFamily: FONT.bold, fontSize: 36, color: '#FFFFFF' },
    divider: { height: 1, marginVertical: 16, backgroundColor: '#1C5443' },
    metrics: { flexDirection: 'row' },
    metric: { flex: 1 },
    metricLabel: { fontFamily: FONT.medium, fontSize: 14, color: '#B7C9C1' },
    metricValue: { marginTop: 6, fontFamily: FONT.bold, fontSize: 18, color: '#FFFFFF' },
    spentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    notice: { marginTop: 12, fontFamily: FONT.semibold, fontSize: 13, color: GREEN },
    empty: { alignItems: 'center', paddingVertical: 40 },
    emptyTitle: { marginTop: 12, fontFamily: FONT.bold, fontSize: 16, color: colors.textGray },
    emptyText: { marginTop: 4, fontFamily: FONT.regular, fontSize: 13, color: colors.textLight },
    group: { marginTop: 24 },
    groupLabel: { marginBottom: 10, fontFamily: FONT.bold, fontSize: 12, letterSpacing: 0.8, color: colors.textLight },
    tile: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
      padding: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: '#EFF1F0',
      backgroundColor: colors.surface,
    },
    logo: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    tileBody: { flex: 1, marginLeft: 14 },
    tileName: { fontFamily: FONT.bold, fontSize: 17, color: colors.textDark },
    tileOpening: { marginTop: 2, fontFamily: FONT.medium, fontSize: 13, color: colors.textLight },
    spentLine: { marginTop: 3, flexDirection: 'row', alignItems: 'center' },
    spentText: { marginLeft: 2, flexShrink: 1, fontFamily: FONT.semibold, fontSize: 13, color: '#DC2626' },
    tileAmount: { marginLeft: 8, fontFamily: FONT.bold, fontSize: 17 },
    importButton: {
      height: 56,
      marginTop: 12,
      borderRadius: 16,
      borderWidth: 1.4,
      borderColor: GREEN,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    importText: { marginLeft: 8, fontFamily: FONT.bold, fontSize: 16, color: GREEN },
  }),
);
