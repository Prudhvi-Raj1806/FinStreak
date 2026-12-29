import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLedger } from '@/data/transactions';
import { planImport, type NewAccountPlan } from '@/domain/intake';
import type { ParsedTransaction } from '@/import/types';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';

export interface ImportResult {
  saved: number;
  skipped: number;
  accountsCreated: number;
}

/**
 * Saves the transactions chosen on an import screen. When they come from accounts
 * the user does not have yet, it first asks whether to add those, as the old app
 * does. Closing the question goes back to the list with nothing saved.
 *
 * Render `sheet` in the screen, and call `start` from its import button.
 */
export function useImport(source: string, onSaved: (result: ImportResult) => void) {
  const { txns, accounts, importParsed } = useLedger();
  const [pending, setPending] = useState<{ rows: ParsedTransaction[]; newAccounts: NewAccountPlan[] } | null>(null);

  function start(rows: ParsedTransaction[]) {
    if (rows.length === 0) return;
    const { newAccounts } = planImport(rows, txns, accounts);
    if (newAccounts.length > 0) setPending({ rows, newAccounts });
    else onSaved(importParsed(rows, source, true));
  }

  function finish(addAccounts: boolean) {
    if (!pending) return;
    setPending(null);
    onSaved(importParsed(pending.rows, source, addAccounts));
  }

  const sheet = pending ? (
    <NewAccountsSheet
      accounts={pending.newAccounts}
      onAdd={() => finish(true)}
      onSkip={() => finish(false)}
      onClose={() => setPending(null)}
    />
  ) : null;

  return { start, sheet };
}

function NewAccountsSheet({
  accounts,
  onAdd,
  onSkip,
  onClose,
}: {
  accounts: NewAccountPlan[];
  onAdd: () => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
        <Text style={styles.title}>🏦 New Accounts Detected!</Text>
        <Text style={styles.body}>Add these to your Accounts tab?</Text>
        <ScrollView style={styles.list}>
          {accounts.map((a) => (
            <View key={`${a.bankName}|${a.accountNumber}`} style={styles.row}>
              <Text style={styles.name}>{`${a.bankName} ${a.accountNumber}`}</Text>
              <Text style={styles.kind}>{a.accountType === 'credit_card' ? 'Credit card' : 'Bank account'}</Text>
            </View>
          ))}
        </ScrollView>
        <Text style={styles.note}>If you skip, the transactions are still imported, without an account.</Text>
        <View style={styles.buttons}>
          <Pressable accessibilityRole="button" onPress={onSkip} style={[styles.button, styles.skip]}>
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onAdd} style={[styles.button, styles.add]}>
            <Text style={styles.addText}>{accounts.length === 1 ? 'Add account' : `Add ${accounts.length} accounts`}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      maxHeight: '80%',
      paddingHorizontal: 20,
      paddingTop: 20,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      backgroundColor: colors.surface,
    },
    title: { fontFamily: FONT.bold, fontSize: 19, color: colors.textDark },
    body: { marginTop: 4, marginBottom: 12, fontFamily: FONT.medium, fontSize: 14, color: colors.textGray },
    list: { flexGrow: 0, flexShrink: 1 },
    row: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.chipBorder },
    name: { fontFamily: FONT.semibold, fontSize: 15, color: colors.textDark },
    kind: { marginTop: 2, fontFamily: FONT.medium, fontSize: 12, color: colors.textGray },
    note: { marginTop: 12, fontFamily: FONT.medium, fontSize: 12, color: colors.textGray },
    buttons: { flexDirection: 'row', gap: 12, marginTop: 16 },
    button: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
    skip: { borderWidth: 1.4, borderColor: colors.chipBorder },
    skipText: { fontFamily: FONT.bold, fontSize: 15, color: colors.textGray },
    add: { backgroundColor: '#2E7D32' },
    addText: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
  }),
);
