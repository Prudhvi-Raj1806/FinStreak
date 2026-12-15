import { BackLabel } from '@/ui/BackLabel';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSession } from '@/auth/session';
import { formatIsoDate } from '@/domain/dates';
import { applyBackup, buildBackup, parseBackup, type ParsedBackup } from '@/sync/backup';
import { streakRowId } from '@/sync/entities';
import { SYNC_SPECS, useSyncApi } from '@/sync/SyncProvider';
import { goBack } from '@/ui/nav';
import { colors, makeStyles } from '@/ui/theme';

const LABELS: Record<string, string> = {
  accounts: 'Accounts',
  categories: 'Categories',
  tags: 'Tags',
  goals: 'Goals',
  goal_contributions: 'Goal contributions',
  split_friends: 'Split friends',
  split_groups: 'Split groups',
  split_expenses: 'Split expenses',
  split_settlements: 'Split settlements',
  budgets: 'Budgets',
  recurring_bills: 'Recurring bills',
  savings_rules: 'Savings rules',
  savings_sweeps: 'Savings history',
  loans: 'Loans',
  investment_holdings: 'Investments',
  investment_sips: 'Investment SIPs',
  transactions: 'Transactions',
  streaks: 'Streak',
};

/** Backup and restore of the ledger as a JSON file. */
export default function BackupScreen() {
  const styles = useStyles();
  const sync = useSyncApi();
  const session = useSession();
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<ParsedBackup | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Without a signed-in user there is no streak row to match, so streaks are not restored.
  const streakId = session.uid ? streakRowId(session.uid) : '';

  function createBackup() {
    const now = new Date();
    const { text: json, counts } = buildBackup(sync.store, SYNC_SPECS, now);
    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
    const filename = `finstreak-backup-${formatIsoDate(now)}.json`;
    setError(null);
    if (Platform.OS === 'web') {
      saveFileInBrowser(filename, json);
      setMessage(`Backup saved with ${countLabel(total)}.`);
      return;
    }
    setMessage(null);
    Share.share({ title: filename, message: json })
      .then(() => setMessage(`Backup ready with ${countLabel(total)}.`))
      .catch(() => setError('Could not open the share sheet. Try again.'));
  }

  function chooseFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      file
        .text()
        .then((content) => {
          setText(content);
          setPreview(null);
          setMessage(null);
          setError(null);
        })
        .catch(() => setError('Could not read that file.'));
    };
    input.click();
  }

  function checkBackup() {
    setMessage(null);
    const result = parseBackup(text, SYNC_SPECS, streakId);
    if (!result.ok) {
      setPreview(null);
      setError(result.error);
      return;
    }
    setError(null);
    setPreview(result.backup);
  }

  function restore() {
    if (!preview) return;
    const written = applyBackup(sync.store, preview, new Date());
    sync.touch();
    setPreview(null);
    setText('');
    setError(null);
    setMessage(`Restored ${countLabel(written)} on this device. They sync to your account in the background.`);
    void sync.syncNow();
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable accessibilityRole="button" onPress={() => goBack()}>
        <BackLabel />
      </Pressable>
      <Text style={styles.title}>Backup & Restore</Text>

      <View style={styles.card}>
        <Text style={styles.heading}>Back up</Text>
        <Text style={styles.body}>
          Saves your transactions, accounts, budgets, goals, bills, loans, investments, savings rules, splits and streak to one file.
          Your PIN and theme are not included.
        </Text>
        <Pressable accessibilityRole="button" style={styles.primary} onPress={createBackup}>
          <Text style={styles.primaryText}>Create backup</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Restore</Text>
        <Text style={styles.body}>
          Adds and updates the items in a backup file. Items that are not in the file are kept. Restored items replace the
          matching ones here and on the server.
        </Text>

        {Platform.OS === 'web' ? (
          <Pressable accessibilityRole="button" style={styles.outline} onPress={chooseFile}>
            <Text style={styles.outlineText}>Choose backup file</Text>
          </Pressable>
        ) : null}

        <Text style={styles.label}>{Platform.OS === 'web' ? 'Or paste the file contents' : 'Paste the file contents'}</Text>
        <TextInput
          accessibilityLabel="Backup file contents"
          value={text}
          onChangeText={(value) => {
            setText(value);
            setPreview(null);
          }}
          placeholder='{"format":"finstreak-backup",...}'
          placeholderTextColor={colors.textLight}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          style={[styles.outline, text.trim() === '' && styles.disabled]}
          disabled={text.trim() === ''}
          onPress={checkBackup}
        >
          <Text style={styles.outlineText}>Check file</Text>
        </Pressable>

        {preview ? (
          <View style={styles.preview}>
            <Text style={styles.heading}>Ready to restore {countLabel(preview.total)}</Text>
            {Object.entries(preview.counts).map(([table, count]) => (
              <View key={table} style={styles.countRow}>
                <Text style={styles.body}>{LABELS[table] ?? table}</Text>
                <Text style={styles.body}>{count}</Text>
              </View>
            ))}
            {preview.skipped > 0 ? (
              <Text style={styles.meta}>
                {countLabel(preview.skipped)} will be skipped because they are not valid or belong to another account.
              </Text>
            ) : null}
            <Pressable accessibilityRole="button" style={styles.primary} onPress={restore}>
              <Text style={styles.primaryText}>Restore now</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.success}>{message}</Text> : null}
    </ScrollView>
  );
}

/** "1 item" or "3 items". */
function countLabel(n: number): string {
  return `${n} ${n === 1 ? 'item' : 'items'}`;
}

/** Saves a text file through the browser, as a download. */
function saveFileInBrowser(filename: string, content: string) {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 56, paddingBottom: 32, gap: 12 },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    title: { fontSize: 22, fontWeight: '800', color: colors.textDark, marginBottom: 4 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 10 },
    heading: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    body: { fontSize: 13, color: colors.textGray, lineHeight: 19 },
    meta: { fontSize: 12, color: colors.textGray },
    label: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginTop: 4 },
    input: {
      minHeight: 120,
      borderRadius: 12,
      padding: 12,
      backgroundColor: colors.searchBg,
      color: colors.textDark,
      fontSize: 12,
      textAlignVertical: 'top',
    },
    primary: { borderRadius: 12, paddingVertical: 12, alignItems: 'center', backgroundColor: colors.accent },
    primaryText: { color: colors.white, fontSize: 14, fontWeight: '700' },
    outline: { borderRadius: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.primary },
    outlineText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
    disabled: { opacity: 0.5 },
    preview: { gap: 8, marginTop: 4, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.chipBorder },
    countRow: { flexDirection: 'row', justifyContent: 'space-between' },
    error: { color: colors.expense, fontSize: 13, fontWeight: '600' },
    success: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  }),
);
