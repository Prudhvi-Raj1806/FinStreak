import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLedger } from '@/data/transactions';
import { planImport } from '@/domain/intake';
import { hashKey, type ParsedTransaction } from '@/import/types';
import { isBankSms, parseSms } from '@/import/parsers/sms';
import { isReviewable, maskNumbers } from '@/domain/unparsed';
import { splitMessages } from '@/import/paste';
import { bankLogoFor } from '@/ui/bankLogos';
import { MerchantTransactionRow } from '@/ui/MerchantRow';
import { colors, makeStyles } from '@/ui/theme';
import { useImport } from '@/ui/useImport';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * Import bank SMS by pasting them in. The phone's SMS inbox is not read, so no
 * restricted SMS permission is needed. Paste one message, or several separated
 * by a line with three dashes. Each one is parsed with the APK's SMS rules, and
 * the rows you select are saved. Already-saved messages are skipped on import.
 */

const GREEN = '#2E7D32';

interface Row {
  tx: ParsedTransaction;
  selected: boolean;
}

export default function ImportSmsScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { txns, accounts, addUnparsed } = useLedger();

  const [sender, setSender] = useState('');
  const [text, setText] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [skipped, setSkipped] = useState(0);
  const [summary, setSummary] = useState<{ saved: number; skipped: number } | null>(null);

  const duplicateCount = useMemo(
    () => (rows ? planImport(rows.map((r) => r.tx), txns, accounts).duplicates.length : 0),
    [rows, txns, accounts],
  );
  const selectedCount = rows ? rows.filter((r) => r.selected).length : 0;

  function readMessages() {
    const messages = splitMessages(text);
    const parsed: Row[] = [];
    const unreadable: string[] = [];
    let notParsed = 0;
    for (const body of messages) {
      // A stable id from the sender and the text, so pasting the same message again is a duplicate.
      const tx = parseSms({ body, sender: sender.trim(), smsId: `paste_${hashKey(`${sender.trim()}|${body}`)}`, date: new Date() });
      if (tx) parsed.push({ tx, selected: true });
      else {
        notParsed++;
        // Only bank texts with an amount are kept, without long account or card numbers.
        if (isReviewable(body, isBankSms(sender.trim()))) unreadable.push(maskNumbers(body));
      }
    }
    // Texts that could not be read are kept for review, so none is lost.
    if (unreadable.length > 0) addUnparsed(unreadable);
    setRows(parsed);
    setSkipped(notParsed);
    setSummary(null);
  }

  const { start, sheet } = useImport('sms', (res) => {
    setSummary({ saved: res.saved, skipped: res.skipped });
    setRows(null);
    setText('');
  });

  const senderKnown = sender.trim() !== '' && isBankSms(sender.trim());

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Close" style={styles.iconBtn}>
          <Ionicons name="close" size={24} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>Import from SMS</Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {summary ? (
          <View style={styles.notice}>
            <Ionicons name="checkmark-circle" size={20} color={GREEN} />
            <Text style={styles.noticeText}>
              Saved {summary.saved} transactions.{summary.skipped > 0 ? ` ${summary.skipped} were already saved.` : ''}
            </Text>
          </View>
        ) : null}

        <Text style={styles.label}>Sender</Text>
        <TextInput
          value={sender}
          onChangeText={setSender}
          placeholder="e.g. AX-AXISBK or VM-KOTAKB"
          placeholderTextColor="#9CA3AF"
          autoCapitalize="characters"
          style={styles.input}
          accessibilityLabel="SMS sender"
        />
        {sender.trim() !== '' && !senderKnown ? (
          <Text style={styles.hint}>This does not look like a bank sender. The bank will show as Unknown Bank.</Text>
        ) : null}

        <Text style={styles.label}>Messages</Text>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={'Paste the bank SMS here.\nTo paste several, put a line with --- between them.'}
          placeholderTextColor="#9CA3AF"
          multiline
          textAlignVertical="top"
          style={[styles.input, styles.area]}
          accessibilityLabel="SMS text"
        />

        <Pressable
          accessibilityRole="button"
          disabled={text.trim() === ''}
          onPress={readMessages}
          style={[styles.primary, text.trim() === '' && styles.primaryOff]}
        >
          <Text style={styles.primaryText}>Read messages</Text>
        </Pressable>

        {rows !== null ? (
          <View style={styles.results}>
            <Text style={styles.resultsTitle}>
              {rows.length} transactions found{skipped > 0 ? `, ${skipped} not read` : ''}
            </Text>
            {duplicateCount > 0 ? <Text style={styles.hint}>{duplicateCount} already saved, skipped on import</Text> : null}
            {rows.map((r, index) => {
              const t = r.tx;
              return (
                <View key={`${t.emailId}-${index}`} style={{ opacity: r.selected ? 1 : 0.4 }}>
                  <MerchantTransactionRow
                    name={t.merchant ?? 'Unknown'}
                    category={`${t.category ?? 'Other'} · ${t.bankName}`}
                    amountPaise={Math.round(t.amount * 100)}
                    isIncome={t.type === 'income'}
                    date={t.date}
                    logo={bankLogoFor(t.bankName)}
                    onPress={() => setRows((prev) => prev && prev.map((x, i) => (i === index ? { ...x, selected: !x.selected } : x)))}
                  />
                </View>
              );
            })}
            <Pressable
              accessibilityRole="button"
              disabled={selectedCount === 0}
              onPress={() => start(rows.filter((r) => r.selected).map((r) => r.tx))}
              style={[styles.primary, selectedCount === 0 && styles.primaryOff]}
            >
              <Text style={styles.primaryText}>
                {selectedCount === 0 ? 'Select transactions to import' : `Import ${selectedCount} transactions`}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
      {sheet}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 12 },
    iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: FONT.bold, fontSize: 17, color: GREEN },
    content: { padding: 16, paddingBottom: 32, gap: 8 },
    label: { fontFamily: FONT.bold, fontSize: 13, color: colors.textGray, marginTop: 8 },
    input: {
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.surface,
      fontFamily: FONT.semibold,
      fontSize: 14,
      color: colors.textDark,
    },
    area: { minHeight: 180 },
    hint: { fontFamily: FONT.medium, fontSize: 12, color: colors.textGray },
    primary: { height: 50, borderRadius: 16, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
    primaryOff: { backgroundColor: '#9CA3AF' },
    primaryText: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
    results: { marginTop: 16, gap: 4 },
    resultsTitle: { fontFamily: FONT.bold, fontSize: 15, color: colors.textDark },
    notice: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: '#E8F5E9' },
    noticeText: { flex: 1, fontFamily: FONT.semibold, fontSize: 13, color: GREEN },
  }),
);
