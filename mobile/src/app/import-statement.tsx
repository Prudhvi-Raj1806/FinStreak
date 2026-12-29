import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLedger } from '@/data/transactions';
import { monthLabel } from '@/domain/activity';
import { planImport } from '@/domain/intake';
import { parseAxisStatement } from '@/import/parsers/axis';
import { parseIciciStatement } from '@/import/parsers/iciciStatement';
import { extractPdfLines, PdfPasswordRequiredError } from '@/import/pdfText';
import type { ParsedTransaction } from '@/import/types';
import { bankLogoFor } from '@/ui/bankLogos';
import { MerchantSectionHeader, MerchantTransactionRow } from '@/ui/MerchantRow';
import { forSystemScreen } from '@/auth/away';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * Import from a bank statement PDF: pick the file, enter a password if it is
 * encrypted, review the rows, then import the ones selected. Duplicates of what
 * is already saved are marked and skipped at import. The APK's ICICI and Axis
 * statement parsers do the reading.
 */

const GREEN = '#2E7D32';
const RED = '#EF4444';

type Stage = 'pick' | 'loading' | 'password' | 'results' | 'empty' | 'importing' | 'success' | 'error';

interface Row {
  tx: ParsedTransaction;
  selected: boolean;
}

type ListItem = { kind: 'month'; key: string; label: string } | { kind: 'row'; key: string; index: number };

export default function ImportStatementScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { txns, accounts, importParsed } = useLedger();

  const [stage, setStage] = useState<Stage>('pick');
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [summary, setSummary] = useState({ saved: 0, skipped: 0, accountsCreated: 0 });

  const duplicateCount = useMemo(
    () => planImport(rows.map((r) => r.tx), txns, accounts).duplicates.length,
    [rows, txns, accounts],
  );
  const selectedCount = rows.filter((r) => r.selected).length;

  // Newest first, with a month heading before each month's first row.
  const items: ListItem[] = useMemo(() => {
    const order = rows.map((r, index) => ({ index, date: r.tx.date }));
    order.sort((a, b) => b.date.getTime() - a.date.getTime());
    const out: ListItem[] = [];
    let lastMonth = '';
    for (const { index, date } of order) {
      const month = `${date.getFullYear()}-${date.getMonth()}`;
      if (month !== lastMonth) {
        out.push({ kind: 'month', key: `m-${month}`, label: monthLabel(date) });
        lastMonth = month;
      }
      out.push({ kind: 'row', key: `r-${index}`, index });
    }
    return out;
  }, [rows]);

  async function pickFile() {
    const picked = await forSystemScreen(() =>
      DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true }),
    );
    if (picked.canceled) return;
    const asset = picked.assets[0];
    setStage('loading');
    try {
      const data = new Uint8Array(await (await fetch(asset.uri)).arrayBuffer());
      setBytes(data);
      await parse(data, undefined);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not read that file.');
      setStage('error');
    }
  }

  async function parse(data: Uint8Array, pw: string | undefined) {
    setStage('loading');
    try {
      const lines = await extractPdfLines(data, pw);
      const text = lines.join('\n');
      // Axis is recognised by its own markers. Anything else is read as ICICI, as the APK does.
      const isAxis = /axis bank|statement of axis|utib0/i.test(text);
      const txs = isAxis ? parseAxisStatement(text) : parseIciciStatement(text);
      if (txs.length === 0) {
        setStage('empty');
        return;
      }
      setRows(txs.map((tx) => ({ tx, selected: true })));
      setStage('results');
    } catch (e) {
      // A wrong password reports the same way as a missing one, as in the APK.
      if (e instanceof PdfPasswordRequiredError) {
        setStage('password');
        return;
      }
      setMessage(e instanceof Error ? e.message : 'Something went wrong while reading the statement.');
      setStage('error');
    }
  }

  function submitPassword() {
    if (!bytes || password === '') return;
    void parse(bytes, password);
  }

  function toggle(index: number) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, selected: !r.selected } : r)));
  }

  function setAll(selected: boolean) {
    setRows((prev) => prev.map((r) => ({ ...r, selected })));
  }

  function importSelected() {
    const chosen = rows.filter((r) => r.selected).map((r) => r.tx);
    if (chosen.length === 0) return;
    setStage('importing');
    setSummary(importParsed(chosen, 'statement'));
    setStage('success');
  }

  function reset() {
    setBytes(null);
    setRows([]);
    setPassword('');
    setStage('pick');
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Close" style={styles.iconBtn}>
          <Ionicons name="close" size={24} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>Import from statement</Text>
        <View style={styles.iconBtn} />
      </View>

      {stage === 'pick' ? (
        <Centered>
          <Ionicons name="document-text-outline" size={48} color={GREEN} />
          <Text style={styles.heading}>Choose a statement</Text>
          <Text style={styles.body}>Pick an ICICI or Axis Bank account statement in PDF format.</Text>
          <PrimaryButton label="Choose PDF" onPress={() => void pickFile()} styles={styles} />
        </Centered>
      ) : null}

      {stage === 'loading' || stage === 'importing' ? (
        <Centered>
          <ActivityIndicator color={GREEN} size="large" />
          <Text style={styles.body}>{stage === 'loading' ? 'Reading the statement…' : 'Importing…'}</Text>
        </Centered>
      ) : null}

      {stage === 'password' ? (
        <Centered>
          <Ionicons name="lock-closed-outline" size={48} color={GREEN} />
          <Text style={styles.heading}>This statement is locked</Text>
          <Text style={styles.body}>Enter the password for this PDF. A wrong password will ask again.</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Password"
            placeholderTextColor="#9CA3AF"
            style={styles.input}
            accessibilityLabel="Statement password"
          />
          <PrimaryButton label="Unlock" onPress={submitPassword} styles={styles} disabled={password === ''} />
        </Centered>
      ) : null}

      {stage === 'empty' ? (
        <Centered>
          <Ionicons name="search-outline" size={48} color="#9CA3AF" />
          <Text style={styles.heading}>No transactions found</Text>
          <Text style={styles.body}>We could not read any transactions from that PDF. Make sure it is an ICICI or Axis Bank account statement.</Text>
          <PrimaryButton label="Choose another file" onPress={reset} styles={styles} />
        </Centered>
      ) : null}

      {stage === 'error' ? (
        <Centered>
          <Ionicons name="alert-circle-outline" size={48} color={RED} />
          <Text style={styles.heading}>Something went wrong</Text>
          <Text style={styles.body}>{message}</Text>
          <PrimaryButton label="Try again" onPress={reset} styles={styles} />
        </Centered>
      ) : null}

      {stage === 'success' ? (
        <Centered>
          <Ionicons name="checkmark-circle" size={48} color={GREEN} />
          <Text style={styles.heading}>Imported {summary.saved} transactions</Text>
          <Text style={styles.body}>
            {summary.skipped > 0 ? `${summary.skipped} were already saved and skipped. ` : ''}
            {summary.accountsCreated > 0 ? `${summary.accountsCreated} new account(s) added. ` : ''}
            They are now in your Activity.
          </Text>
          <PrimaryButton label="Done" onPress={goBack} styles={styles} />
        </Centered>
      ) : null}

      {stage === 'results' ? (
        <>
          <View style={styles.resultsBar}>
            <Text style={styles.resultsTitle}>{rows.length} transactions found</Text>
            {duplicateCount > 0 ? <Text style={styles.resultsNote}>{duplicateCount} already saved, skipped on import</Text> : null}
            <View style={styles.selectRow}>
              <Pressable onPress={() => setAll(true)} accessibilityRole="button">
                <Text style={styles.linkGreen}>Select all</Text>
              </Pressable>
              <Pressable onPress={() => setAll(false)} accessibilityRole="button">
                <Text style={styles.linkGray}>Deselect</Text>
              </Pressable>
            </View>
          </View>

          <FlatList
            data={items}
            keyExtractor={(item) => item.key}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => {
              if (item.kind === 'month') return <MerchantSectionHeader label={item.label} />;
              const r = rows[item.index];
              const t = r.tx;
              return (
                <View style={{ opacity: r.selected ? 1 : 0.4 }}>
                  <MerchantTransactionRow
                    name={t.merchant ?? 'Unknown'}
                    category={`${t.category ?? 'Other'} · ${t.bankName}`}
                    amountPaise={Math.round(t.amount * 100)}
                    isIncome={t.type === 'income'}
                    date={t.date}
                    logo={bankLogoFor(t.bankName)}
                    onPress={() => toggle(item.index)}
                  />
                </View>
              );
            }}
          />

          <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
            <PrimaryButton
              label={selectedCount === 0 ? 'Select transactions to import' : `Import ${selectedCount} transactions`}
              onPress={importSelected}
              styles={styles}
              disabled={selectedCount === 0}
            />
          </View>
        </>
      ) : null}
    </View>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  const styles = useStyles();
  return <View style={styles.centered}>{children}</View>;
}

function PrimaryButton({
  label,
  onPress,
  styles,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  styles: Styles;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.primary, disabled && styles.primaryOff]}
    >
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 12 },
    iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: FONT.bold, fontSize: 17, color: GREEN },
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 12 },
    heading: { fontFamily: FONT.bold, fontSize: 18, color: colors.textDark, textAlign: 'center' },
    body: { fontFamily: FONT.medium, fontSize: 14, color: colors.textGray, textAlign: 'center' },
    input: {
      alignSelf: 'stretch',
      height: 48,
      paddingHorizontal: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.surface,
      fontFamily: FONT.semibold,
      fontSize: 15,
      color: colors.textDark,
    },
    primary: { alignSelf: 'stretch', height: 52, borderRadius: 16, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    primaryOff: { backgroundColor: '#9CA3AF' },
    primaryText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
    resultsBar: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, gap: 4 },
    resultsTitle: { fontFamily: FONT.bold, fontSize: 16, color: colors.textDark },
    resultsNote: { fontFamily: FONT.medium, fontSize: 12, color: colors.textGray },
    selectRow: { flexDirection: 'row', gap: 16, marginTop: 4 },
    linkGreen: { fontFamily: FONT.bold, fontSize: 14, color: GREEN },
    linkGray: { fontFamily: FONT.bold, fontSize: 14, color: colors.textGray },
    list: { paddingBottom: 16 },
    footer: { paddingHorizontal: 16, paddingTop: 8 },
  }),
);

type Styles = ReturnType<typeof useStyles>;
