import { BackLabel } from '@/ui/BackLabel';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { ACCOUNT_TYPES, ACCOUNT_TYPE_LABEL, accountsState, type AccountType } from '@/domain/accounts';
import { formatRupees, parseRupeesToPaise } from '@/domain/money';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

/** Empty or "0" means no opening balance. Anything else must be a valid amount. */
function openingFromText(text: string): number | null {
  const t = text.trim();
  if (t === '' || /^0(\.0{1,2})?$/.test(t)) return 0;
  return parseRupeesToPaise(t);
}

export default function AccountsScreen() {
  const styles = useStyles();
  const { txns, accounts, addAccount } = useLedger();
  const state = useMemo(() => accountsState(accounts, txns), [accounts, txns]);

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [opening, setOpening] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function save() {
    if (name.trim() === '') {
      setError('Give the account a name.');
      return;
    }
    const openingPaise = openingFromText(opening);
    if (openingPaise === null) {
      setError('Enter the balance as a number, such as 5,000 or 1200.50.');
      return;
    }
    const merged = addAccount({ name: name.trim(), type, openingPaise });
    setNotice(merged ? 'Added to your existing account with the same name and type.' : null);
    setName('');
    setOpening('');
    setError(null);
    setAdding(false);
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>Accounts</Text>
        <Pressable accessibilityRole="button" onPress={() => setAdding((v) => !v)}>
          <Text style={styles.link}>{adding ? 'Close' : '+ Add'}</Text>
        </Pressable>
      </View>

      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Total amount</Text>
        <Text style={styles.totalValue}>{formatRupees(state.totalPaise)}</Text>
        <View style={styles.metricRow}>
          <View>
            <Text style={styles.metricLabel}>Assets</Text>
            <Text style={styles.metricValue}>{formatRupees(state.assetsPaise)}</Text>
          </View>
          <View>
            <Text style={styles.metricLabel}>Liabilities</Text>
            <Text style={[styles.metricValue, { color: colors.white }]}>{formatRupees(state.liabilitiesPaise)}</Text>
          </View>
        </View>
        <View style={styles.spentRow}>
          <Text style={styles.metricLabel}>Total spent</Text>
          <Text style={[styles.metricValue, { color: colors.white }]}>{formatRupees(state.totalExpensePaise)}</Text>
        </View>
      </View>

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      {adding ? (
        <View style={styles.form}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            value={name}
            onChangeText={(v) => {
              setName(v);
              setError(null);
            }}
            placeholder="For example, HDFC Savings"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Account name"
          />

          <Text style={styles.label}>Type</Text>
          <View style={styles.chips}>
            {ACCOUNT_TYPES.map((t) => {
              const active = t === type;
              return (
                <Pressable
                  key={t}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setType(t)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {ACCOUNT_TYPE_LABEL[t]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>
            {type === 'credit_card' ? 'Amount already owed (₹)' : 'Opening balance (₹)'}
          </Text>
          <TextInput
            value={opening}
            onChangeText={(v) => {
              setOpening(v);
              setError(null);
            }}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Opening balance in rupees"
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable accessibilityRole="button" style={styles.save} onPress={save}>
            <Text style={styles.saveText}>Save account</Text>
          </Pressable>
        </View>
      ) : null}

      {state.accounts.length === 0 ? (
        <Text style={styles.empty}>No accounts yet. Add a bank, cash or credit card account.</Text>
      ) : (
        ACCOUNT_TYPES.map((t) => {
          const rows = state.accounts.filter((s) => s.account.type === t);
          if (rows.length === 0) return null;
          return (
            <View key={t} style={styles.group}>
              <Text style={styles.groupLabel}>{ACCOUNT_TYPE_LABEL[t]}</Text>
              <View style={styles.list}>
                {rows.map((s) => (
                  <View key={s.account.id} style={styles.row}>
                    <View style={styles.rowLeft}>
                      <Text style={styles.rowName}>{s.account.name}</Text>
                      <Text style={styles.rowMeta}>Spent {formatRupees(s.totalExpensePaise)}</Text>
                    </View>
                    <Text
                      style={[
                        styles.rowAmount,
                        { color: t === 'credit_card' ? colors.expense : colors.textDark },
                      ]}
                    >
                      {formatRupees(s.currentPaise)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 56, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    totalCard: { backgroundColor: colors.accent, borderRadius: 20, padding: 20 },
    totalLabel: { fontSize: 14, color: '#E8F5E9', fontWeight: '600' },
    totalValue: { fontSize: 32, fontWeight: '800', color: colors.white, marginTop: 6 },
    metricRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
    metricLabel: { fontSize: 12, color: '#E8F5E9', fontWeight: '600' },
    metricValue: { fontSize: 16, fontWeight: '700', color: colors.white, marginTop: 2 },
    spentRow: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#1C5443' },
    notice: { color: colors.primary, fontSize: 13, marginTop: 12 },
    form: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 16 },
    label: { fontSize: 13, fontWeight: '700', color: colors.textGray, marginTop: 12, marginBottom: 6 },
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
    empty: { textAlign: 'center', marginTop: 40, color: colors.textGray, fontSize: 14 },
    group: { marginTop: 20 },
    groupLabel: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginBottom: 8 },
    list: { backgroundColor: colors.surface, borderRadius: 16, overflow: 'hidden' },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.chipBorder,
    },
    rowLeft: { flex: 1, paddingRight: 12 },
    rowName: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    rowMeta: { fontSize: 12, color: colors.textGray, marginTop: 2 },
    rowAmount: { fontSize: 15, fontWeight: '800' },
  }),
);
