import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useLedger } from '@/data/transactions';
import { monthLabel } from '@/domain/activity';
import { planImport } from '@/domain/intake';
import type { ParsedTransaction } from '@/import/types';
import { connectGmail, disconnectGmail, gmailAccessToken, gmailConfigured } from '@/import/gmail/auth';
import { GmailAuthError } from '@/import/gmail/api';
import { financialYearStart } from '@/import/gmail/query';
import { minutesLeft, readBankTransactions } from '@/import/gmail/read';
import { bankLogoFor } from '@/ui/bankLogos';
import { CalendarSheet } from '@/ui/CalendarSheet';
import { MerchantSectionHeader, MerchantTransactionRow } from '@/ui/MerchantRow';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * Import bank alerts from Gmail. Connect Gmail with read-only access, pick the
 * days to read (the financial year so far, or one day), then review the
 * transactions found and import the ones you select. Emails already saved are
 * skipped. A long read shows its progress and can be stopped early.
 */

const GREEN = '#2E7D32';
const RED = '#EF4444';

type Stage = 'connect' | 'loading' | 'results' | 'empty' | 'importing' | 'success' | 'error';

interface Row {
  tx: ParsedTransaction;
  selected: boolean;
}

type ListItem = { kind: 'month'; key: string; label: string } | { kind: 'row'; key: string; index: number };

export default function ImportEmailScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { txns, accounts, importParsed } = useLedger();

  const [stage, setStage] = useState<Stage>('connect');
  const [day, setDay] = useState<Date | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [message, setMessage] = useState('');
  const [summary, setSummary] = useState({ saved: 0, skipped: 0 });

  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [stoppedEarly, setStoppedEarly] = useState(false);
  /** Set to end a read early: the user pressed stop, or left the screen. */
  const stop = useRef(false);

  useEffect(
    () => () => {
      stop.current = true;
    },
    [],
  );

  // A year of email can take minutes. If the screen went to sleep, the app would lock and stop reading.
  useEffect(() => {
    if (stage !== 'loading') return;
    activateKeepAwakeAsync('gmail').catch(() => undefined);
    return () => {
      Promise.resolve(deactivateKeepAwake('gmail')).catch(() => undefined);
    };
  }, [stage]);

  const selectedCount = rows.filter((r) => r.selected).length;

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

  /** Reads the mail for [chosenDay] and finds the transactions not yet saved. */
  async function load(chosenDay: Date | null) {
    stop.current = false;
    setProgress(null);
    setStage('loading');
    try {
      const token = gmailAccessToken() ?? (await connectGmail());
      if (!token) {
        setMessage('Gmail access was not granted.');
        setStage('connect');
        return;
      }
      const saved = new Set(txns.flatMap((t) => (t.sourceEmailId ? [t.sourceEmailId] : [])));
      const read = await readBankTransactions(token, chosenDay, {
        saved,
        onProgress: (done, total) => setProgress({ done, total }),
        stopped: () => stop.current,
      });
      setStoppedEarly(!read.complete);
      // Dedup against what is already saved, by the email id stored on each row.
      const fresh = planImport(read.transactions, txns, accounts).fresh;
      setRows(fresh.map((tx) => ({ tx, selected: true })));
      setStage(fresh.length === 0 ? 'empty' : 'results');
    } catch (e) {
      if (e instanceof GmailAuthError) {
        setMessage('Gmail needs to be connected again.');
        setStage('connect');
        return;
      }
      setMessage(e instanceof Error ? e.message : 'Could not read your emails.');
      setStage('error');
    }
  }

  function chooseDay(next: Date) {
    setDay(next);
    setCalendarOpen(false);
    void load(next);
  }

  function importSelected() {
    const chosen = rows.filter((r) => r.selected).map((r) => r.tx);
    if (chosen.length === 0) return;
    setStage('importing');
    const res = importParsed(chosen, 'email');
    setSummary({ saved: res.saved, skipped: res.skipped });
    setStage('success');
  }

  async function disconnect() {
    const ended = await disconnectGmail();
    setRows([]);
    setMessage(
      ended
        ? 'Gmail disconnected.'
        : 'Gmail is disconnected here, but Google did not confirm it. To be sure, remove FinStreak in your Google account under third-party access.',
    );
    setStage('connect');
  }

  const dayLabel = day ? day.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : `Financial year from ${financialYearStart(new Date()).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const minutes = progress ? minutesLeft(progress.total - progress.done) : 0;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Close" style={styles.iconBtn}>
          <Ionicons name="close" size={24} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>Email import</Text>
        {stage === 'results' || stage === 'empty' || stage === 'error' ? (
          <Pressable onPress={() => void disconnect()} accessibilityRole="button" accessibilityLabel="Disconnect Gmail" style={styles.iconBtn}>
            <Ionicons name="link-outline" size={22} color={RED} />
          </Pressable>
        ) : (
          <View style={styles.iconBtn} />
        )}
      </View>

      {stage === 'connect' ? (
        <Centered styles={styles}>
          <Ionicons name="mail-outline" size={48} color={GREEN} />
          <Text style={styles.heading}>Connect Gmail</Text>
          <Text style={styles.body}>
            FinStreak reads only your bank alert emails, with read-only access. It never sends or changes mail. It reads this
            financial year so far, and the first time can take a few minutes.
          </Text>
          {message ? <Text style={styles.hintRed}>{message}</Text> : null}
          {gmailConfigured() ? (
            <PrimaryButton label={gmailAccessToken() ? 'Read bank emails' : 'Connect Gmail'} onPress={() => void load(day)} styles={styles} />
          ) : (
            <Text style={styles.hintRed}>
              Gmail is not set up for this build. Set the EXPO_PUBLIC_GOOGLE client ID for this platform.
            </Text>
          )}
        </Centered>
      ) : null}

      {stage === 'loading' || stage === 'importing' ? (
        <Centered styles={styles}>
          <ActivityIndicator color={GREEN} size="large" />
          <Text style={styles.body}>
            {stage === 'importing'
              ? 'Importing…'
              : progress && progress.total > 0
                ? `Read ${progress.done} of ${progress.total} bank emails`
                : 'Finding bank emails…'}
          </Text>
          {stage === 'loading' && minutes > 0 ? (
            <Text style={styles.body}>
              {`About ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} left. Keep FinStreak open. Gmail limits how fast an app can read.`}
            </Text>
          ) : null}
          {stage === 'loading' && minutes > 0 && progress && progress.done > 0 ? (
            <PrimaryButton label="Stop and review" onPress={() => (stop.current = true)} styles={styles} secondary />
          ) : null}
        </Centered>
      ) : null}

      {stage === 'empty' ? (
        <Centered styles={styles}>
          <Ionicons name="search-outline" size={48} color="#9CA3AF" />
          <Text style={styles.heading}>No new bank transactions found</Text>
          <Text style={styles.body}>Try a different day, or check again later.</Text>
          <PrimaryButton label="Choose a day" onPress={() => setCalendarOpen(true)} styles={styles} />
          <PrimaryButton label="Check again" onPress={() => void load(day)} styles={styles} secondary />
        </Centered>
      ) : null}

      {stage === 'error' ? (
        <Centered styles={styles}>
          <Ionicons name="alert-circle-outline" size={48} color={RED} />
          <Text style={styles.heading}>Could not read your emails</Text>
          <Text style={styles.body}>{message}</Text>
          <PrimaryButton label="Try again" onPress={() => void load(day)} styles={styles} />
        </Centered>
      ) : null}

      {stage === 'success' ? (
        <Centered styles={styles}>
          <Ionicons name="checkmark-circle" size={48} color={GREEN} />
          <Text style={styles.heading}>Imported {summary.saved} transactions</Text>
          <Text style={styles.body}>
            {summary.skipped > 0 ? `${summary.skipped} were already saved and skipped. ` : ''}They are now in your Activity.
          </Text>
          <PrimaryButton label="Done" onPress={goBack} styles={styles} />
        </Centered>
      ) : null}

      {stage === 'results' ? (
        <>
          <View style={styles.resultsBar}>
            <Text style={styles.resultsTitle}>{rows.length} transactions found</Text>
            {stoppedEarly && progress ? (
              <Text style={styles.stopped}>{`Stopped after ${progress.done} of ${progress.total} emails, newest first.`}</Text>
            ) : null}
            <Pressable onPress={() => setCalendarOpen(true)} accessibilityRole="button">
              <Text style={styles.linkGreen}>Reading: {dayLabel} · change</Text>
            </Pressable>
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
                    onPress={() => setRows((prev) => prev.map((x, i) => (i === item.index ? { ...x, selected: !x.selected } : x)))}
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

      {calendarOpen ? (
        <CalendarSheet value={day ?? new Date()} max={new Date()} onChange={chooseDay} onClose={() => setCalendarOpen(false)} />
      ) : null}
    </View>
  );
}

function Centered({ children, styles }: { children: React.ReactNode; styles: Styles }) {
  return <View style={styles.centered}>{children}</View>;
}

function PrimaryButton({
  label,
  onPress,
  styles,
  disabled = false,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  styles: Styles;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[secondary ? styles.secondary : styles.primary, disabled && styles.primaryOff]}
    >
      <Text style={secondary ? styles.secondaryText : styles.primaryText}>{label}</Text>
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
    hintRed: { fontFamily: FONT.semibold, fontSize: 13, color: RED, textAlign: 'center' },
    primary: { alignSelf: 'stretch', height: 52, borderRadius: 16, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    primaryOff: { backgroundColor: '#9CA3AF' },
    primaryText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
    secondary: { alignSelf: 'stretch', height: 48, borderRadius: 16, borderWidth: 1, borderColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    secondaryText: { fontFamily: FONT.bold, fontSize: 15, color: GREEN },
    resultsBar: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, gap: 4 },
    resultsTitle: { fontFamily: FONT.bold, fontSize: 16, color: colors.textDark },
    stopped: { fontFamily: FONT.medium, fontSize: 13, color: colors.textGray },
    linkGreen: { fontFamily: FONT.bold, fontSize: 13, color: GREEN },
    list: { paddingBottom: 16 },
    footer: { paddingHorizontal: 16, paddingTop: 8 },
  }),
);

type Styles = ReturnType<typeof useStyles>;
