import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLedger } from '@/data/transactions';
import { accountsState, type Account } from '@/domain/accounts';
import type { Txn } from '@/domain/activity';
import { classifyMerchant } from '@/domain/categoryClassifier';
import { categoryNames } from '@/domain/categories';
import { parseRupeesToPaise, groupIndian } from '@/domain/money';
import { PREDEFINED_TAGS } from '@/domain/tags';
import { bankLogoFor } from '@/ui/bankLogos';
import { categoryStyleFor } from '@/ui/categoryCatalog';
import { PickerSheet, type PickerOption } from '@/ui/PickerSheet';
import { CalendarSheet } from '@/ui/CalendarSheet';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { notify } from '@/ui/confirm';
import { goBack } from '@/ui/nav';
import { quickAddFromText } from '@/import/quickAdd';

/**
 * The Flutter app's New Transaction screen: the Expense, Income and Transfer
 * switch, the big amount, the form card, and Save. A transfer moves money from
 * one account to another and has no category, tag or payee. Each row opens a
 * picker sheet, and the date opens a calendar. Opened with an `id`, it edits
 * that transaction instead.
 */
const GREEN = '#2E7D32';
const RED = '#EF4444';
const INCOME = '#22C55E';
const TRANSFER = '#1565C0';

type Mode = 'expense' | 'income' | 'transfer';
const MODES: readonly Mode[] = ['expense', 'income', 'transfer'];
const MODE_LABEL: Record<Mode, string> = { expense: 'Expense', income: 'Income', transfer: 'Transfer' };

function dateLabel(date: Date, now: Date): string {
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (sameDay(date, now)) return 'Today';
  if (sameDay(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function AddTransactionScreen() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { txns } = useLedger();
  if (!id) return <TransactionForm editing={null} />;

  const editing = txns.find((t) => t.id === id && !t.transferRef);
  if (editing) return <TransactionForm key={editing.id} editing={editing} />;
  return (
    <View style={[styles.screen, styles.gone]}>
      <Text style={styles.goneText}>This transaction is no longer here.</Text>
      <Pressable accessibilityRole="button" onPress={goBack} style={[styles.save, styles.goneButton]}>
        <Text style={styles.saveText}>Go back</Text>
      </Pressable>
    </View>
  );
}

/** Rupees as the amount box takes them: whole when there are no paise. */
function amountText(paise: number): string {
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

function TransactionForm({ editing }: { editing: Txn | null }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { accounts, addTxn, addBankAccount, addTransfer, customCategories, customTags, txns, updateTxn } = useLedger();
  const now = new Date();

  const [mode, setMode] = useState<Mode>(editing?.type === 'income' ? 'income' : 'expense');
  const [amount, setAmount] = useState(editing ? amountText(editing.amountPaise) : '');
  const [category, setCategory] = useState<string | null>(editing?.category ?? null);
  // Until the user picks a category, the payee they type chooses it.
  const [categoryPicked, setCategoryPicked] = useState(editing !== null);
  const [accountId, setAccountId] = useState<string | null>(editing?.accountId ?? null);
  const [fromId, setFromId] = useState<string | null>(null);
  const [toId, setToId] = useState<string | null>(null);
  const [date, setDate] = useState<Date>(() => editing?.occurredOn ?? new Date());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [tagId, setTagId] = useState<string>(editing ? (editing.tagId ?? '') : (PREDEFINED_TAGS[0]?.id ?? ''));
  const [payee, setPayee] = useState(editing?.payee ?? '');
  const [memo, setMemo] = useState(editing?.memo ?? '');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [quickText, setQuickText] = useState('');
  const [picker, setPicker] = useState<'account' | 'from' | 'to' | 'category' | 'tag' | null>(null);

  const typeColor = mode === 'income' ? INCOME : mode === 'transfer' ? TRANSFER : RED;
  const amountPaise = parseRupeesToPaise(amount);
  const canSave = amountPaise !== null && amountPaise > 0;
  const account = accounts.find((a) => a.id === accountId) ?? null;
  const fromAccount = accounts.find((a) => a.id === fromId) ?? null;
  const toAccount = accounts.find((a) => a.id === toId) ?? null;
  const categories = categoryNames(mode === 'income' ? 'income' : 'expense', customCategories);
  const tags = [...PREDEFINED_TAGS, ...customTags];
  const selectedTag = tags.find((t) => t.id === tagId) ?? null;
  const balances = accountsState(accounts, txns).accounts;

  // Quick add: a pasted bank message fills the form. The user reviews it and saves.
  function autoFill() {
    const draft = quickAddFromText(quickText, accounts);
    if (!draft) {
      setError("Couldn't read a transaction. Check the text, or fill the form by hand.");
      return;
    }
    setMode(draft.type);
    setAmount(String(draft.amount));
    setDate(draft.date);
    setPayee(draft.merchant ?? '');
    setCategory(draft.category);
    setCategoryPicked(false);
    setError(null);
    setNotice('Filled from text. Review it, then save.');
    if (draft.accountId) {
      setAccountId(draft.accountId);
    } else if (draft.newBank) {
      setAccountId(addBankAccount(draft.newBank.name, draft.newBank.accountNumber));
      setNotice(`Filled from text, and added ${draft.newBank.name} to your accounts. Review it, then save.`);
    }
  }

  function chooseMode(next: Mode) {
    if (next === mode) return;
    setMode(next);
    setCategory(null);
    setCategoryPicked(false);
    setError(null);
    if (next === 'transfer' && !fromId) setFromId(accounts[0]?.id ?? null);
  }

  /** Picks a category from the payee ("Swiggy" gives Food & Drink) until the user picks one by hand. */
  function changePayee(value: string) {
    setPayee(value);
    if (categoryPicked || mode === 'transfer') return;
    const match = classifyMerchant(value, mode);
    if (match) setCategory(match.name);
  }

  function save() {
    if (amountPaise === null || amountPaise <= 0) return setError('Enter an amount greater than 0');
    // An edited transaction keeps its time of day, also when its date changes.
    const clock = editing?.occurredOn ?? now;
    const occurredOn = new Date(date.getFullYear(), date.getMonth(), date.getDate(), clock.getHours(), clock.getMinutes(), clock.getSeconds());

    if (mode === 'transfer') {
      if (!fromId || !fromAccount) return setError('Please select a "From" account');
      if (!toId || !toAccount) return setError('Please select a "To" account');
      if (fromId === toId) return setError('From and To accounts cannot be the same');
      const from = balances.find((s) => s.account.id === fromId);
      addTransfer({ fromAccountId: fromId, toAccountId: toId, amountPaise, occurredOn, memo: memo.trim() });
      goBack();
      // A warning only, as in the Flutter app. A credit card's balance is what it owes, so it needs no funds.
      if (from && from.account.type !== 'credit_card' && from.currentPaise < amountPaise) {
        notify(`Insufficient balance in ${from.account.name}`, 'The transfer was saved. The account now shows a negative balance.');
      }
      return;
    }

    if (!category) return setError('Please select a category');
    const fields = {
      type: mode,
      amountPaise,
      category,
      payee: payee.trim(),
      accountId,
      tagId: tagId || null,
      occurredOn,
      memo: memo.trim(),
    };
    if (editing) updateTxn(editing.id, fields);
    else addTxn(fields);
    goBack();
  }

  const accountOptions: PickerOption[] = accounts.map((a) => ({
    key: a.id,
    label: a.name,
    sub: a.type === 'credit_card' ? 'Credit card' : a.type === 'bank' ? 'Bank' : 'Cash',
    logo: bankLogoFor(a.name),
  }));

  const pickerOptions: Record<'account' | 'from' | 'to' | 'category' | 'tag', PickerOption[]> = {
    account: accountOptions,
    from: accountOptions,
    to: accountOptions.filter((o) => o.key !== fromId),
    category: categories.map((name) => {
      const look = categoryStyleFor(name);
      return { key: name, label: name, icon: { name: look.icon, color: look.fg, background: look.bg } };
    }),
    tag: tags.map((t) => ({ key: t.id, label: t.label, emoji: t.emoji })),
  };

  const pickerTitle = { account: 'Account', from: 'From', to: 'To', category: 'Category', tag: 'Tag' };

  const selectedKey =
    picker === 'account' ? accountId : picker === 'from' ? fromId : picker === 'to' ? toId : picker === 'category' ? category : tagId;

  function onPick(key: string) {
    setError(null);
    if (picker === 'account') setAccountId(key);
    if (picker === 'from') {
      setFromId(key);
      if (toId === key) setToId(null);
    }
    if (picker === 'to') setToId(key);
    if (picker === 'category') {
      setCategory(key);
      setCategoryPicked(true);
    }
    if (picker === 'tag') setTagId(key);
  }

  const accountValue = (acc: Account | null) =>
    acc ? (
      <View style={styles.valueRow}>
        {bankLogoFor(acc.name) ? <Image source={bankLogoFor(acc.name)!} style={styles.accountLogo} /> : null}
        <Text style={styles.value}>{acc.name}</Text>
        <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
      </View>
    ) : (
      <View style={styles.valueRow}>
        <Text style={styles.placeholder}>Select</Text>
        <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
      </View>
    );

  const dateRow = (
    <FormRow label="Date" onPress={() => setCalendarOpen(true)} styles={styles}>
      <View style={styles.valueRow}>
        <Ionicons name="calendar-outline" size={16} color={colors.textGray} />
        <Text style={[styles.value, { marginLeft: 6 }]}>{dateLabel(date, now)}</Text>
        <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
      </View>
    </FormRow>
  );

  const memoField = (
    <TextInput
      value={memo}
      onChangeText={setMemo}
      placeholder="Memo (optional)"
      placeholderTextColor="#D1D5DB"
      style={styles.field}
      accessibilityLabel="Memo"
    />
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
          <Ionicons name="close" size={24} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>{editing ? 'Edit Transaction' : 'New Transaction'}</Text>
        <View style={styles.close} />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <View style={styles.segment}>
          {/* A transfer is two linked rows, so an expense or income cannot be edited into one. */}
          {MODES.filter((m) => !editing || m !== 'transfer').map((m) => {
            const on = m === mode;
            const tone = m === 'expense' ? RED : m === 'income' ? INCOME : TRANSFER;
            return (
              <Pressable
                key={m}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => chooseMode(m)}
                style={[styles.segmentItem, on && { backgroundColor: tone }]}
              >
                <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{MODE_LABEL[m]}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.amountRow}>
          <Text style={[styles.rupee, { color: typeColor }]}>₹</Text>
          <TextInput
            value={amount}
            onChangeText={(v) => {
              setAmount(v.replace(/[^0-9.]/g, ''));
              setError(null);
            }}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={typeColor}
            style={[styles.amountInput, { color: typeColor }]}
            accessibilityLabel="Amount in rupees"
          />
        </View>
        {amountPaise !== null && amountPaise > 0 ? (
          <Text style={[styles.preview, { color: typeColor }]}>{`₹${groupIndian(String(Math.trunc(amountPaise / 100)))}`}</Text>
        ) : null}

        {mode === 'transfer' ? (
          <View style={styles.card}>
            <FormRow label="From" onPress={() => setPicker('from')} styles={styles}>
              {accountValue(fromAccount)}
            </FormRow>
            <View style={styles.divider} />
            <FormRow label="To" onPress={() => setPicker('to')} styles={styles}>
              {accountValue(toAccount)}
            </FormRow>
            <View style={styles.divider} />
            {dateRow}
            <View style={styles.divider} />
            {memoField}
          </View>
        ) : (
          <View style={styles.card}>
            <FormRow label="Account" onPress={() => setPicker('account')} styles={styles}>
              {accountValue(account)}
            </FormRow>
            <View style={styles.divider} />
            <FormRow label="Category" onPress={() => setPicker('category')} styles={styles}>
              <View style={styles.valueRow}>
                <Text style={category ? styles.value : styles.placeholder}>{category ?? 'Select'}</Text>
                <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
              </View>
            </FormRow>
            <View style={styles.divider} />
            {dateRow}
            <View style={styles.divider} />
            <FormRow label="Tag" onPress={() => setPicker('tag')} styles={styles}>
              <View style={styles.valueRow}>
                <Text style={styles.value}>{selectedTag ? `${selectedTag.emoji} ${selectedTag.label}` : 'Select'}</Text>
                <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
              </View>
            </FormRow>
            <View style={styles.divider} />
            <TextInput
              value={payee}
              onChangeText={changePayee}
              placeholder="Payee (e.g. Pizza Hut)"
              placeholderTextColor="#D1D5DB"
              style={styles.field}
              accessibilityLabel="Payee"
            />
            <View style={styles.divider} />
            {memoField}
          </View>
        )}

        {mode !== 'transfer' && !editing ? (
          <View style={styles.quick}>
            <Text style={styles.quickTitle}>✨ Quick add from text</Text>
            <TextInput
              value={quickText}
              onChangeText={setQuickText}
              multiline
              placeholder={'Paste a bank SMS, e.g. "Rs.250 spent at SWIGGY on 10-07-26"'}
              placeholderTextColor="#B0B7C3"
              style={styles.quickInput}
              accessibilityLabel="Bank message to read"
            />
            <Pressable
              accessibilityRole="button"
              disabled={quickText.trim() === ''}
              onPress={autoFill}
              style={[styles.quickButton, quickText.trim() === '' && styles.quickButtonOff]}
            >
              <Text style={styles.quickButtonText}>Auto-fill</Text>
            </Pressable>
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : notice ? <Text style={styles.notice}>{notice}</Text> : null}
      </ScrollView>

      <View style={[styles.saveBar, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable
          accessibilityRole="button"
          disabled={!canSave}
          onPress={save}
          style={[styles.save, !canSave && styles.saveOff]}
        >
          <Text style={styles.saveText}>Save</Text>
        </Pressable>
      </View>

      {picker ? (
        <PickerSheet
          title={pickerTitle[picker]}
          options={pickerOptions[picker]}
          selectedKey={selectedKey}
          onSelect={onPick}
          onClose={() => setPicker(null)}
        />
      ) : null}

      {calendarOpen ? (
        <CalendarSheet value={date} max={new Date(now.getFullYear() + 1, now.getMonth(), now.getDate())} onChange={setDate} onClose={() => setCalendarOpen(false)} />
      ) : null}
    </View>
  );
}

function FormRow({
  label,
  onPress,
  children,
  styles,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
  styles: Styles;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {children}
    </Pressable>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 12 },
    close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: FONT.bold, fontSize: 17, color: GREEN },
    content: { paddingBottom: 16 },
    segment: {
      marginHorizontal: 16,
      marginTop: 12,
      height: 48,
      flexDirection: 'row',
      padding: 4,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.surface,
    },
    segmentItem: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
    segmentText: { fontFamily: FONT.bold, fontSize: 14, color: colors.textGray },
    segmentTextOn: { color: '#FFFFFF' },
    amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 18, paddingHorizontal: 24 },
    rupee: { fontFamily: FONT.bold, fontSize: 28, marginRight: 4, opacity: 0.7 },
    amountInput: { minWidth: 80, fontFamily: FONT.bold, fontSize: 52, textAlign: 'center', padding: 0 },
    preview: { marginTop: 4, textAlign: 'center', fontFamily: FONT.semibold, fontSize: 13, opacity: 0.8 },
    card: {
      marginTop: 18,
      marginHorizontal: 16,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.surface,
    },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14 },
    rowLabel: { fontFamily: FONT.medium, fontSize: 14, color: colors.chipText },
    valueRow: { flexDirection: 'row', alignItems: 'center' },
    value: { fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
    placeholder: { fontFamily: FONT.bold, fontSize: 14, color: '#9CA3AF' },
    accountLogo: { width: 24, height: 24, borderRadius: 12, marginRight: 8 },
    divider: { height: 1, marginHorizontal: 16, backgroundColor: colors.track },
    field: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontFamily: FONT.semibold,
      fontSize: 14,
      color: colors.textDark,
    },
    error: { marginTop: 12, marginHorizontal: 16, fontFamily: FONT.semibold, fontSize: 13, color: RED },
    notice: { marginTop: 12, marginHorizontal: 16, fontFamily: FONT.semibold, fontSize: 13, color: GREEN },
    gone: { alignItems: 'center', justifyContent: 'center', padding: 24 },
    goneText: { fontFamily: FONT.semibold, fontSize: 15, color: colors.textDark },
    goneButton: { marginTop: 16, alignSelf: 'stretch' },
    quick: { marginTop: 16, marginHorizontal: 16, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: colors.surface, gap: 8 },
    quickTitle: { fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
    quickInput: { minHeight: 64, padding: 12, borderRadius: 12, backgroundColor: colors.background, fontFamily: FONT.medium, fontSize: 13, color: colors.textDark, textAlignVertical: 'top' },
    quickButton: { height: 42, borderRadius: 12, borderWidth: 1, borderColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    quickButtonOff: { borderColor: '#9CA3AF' },
    quickButtonText: { fontFamily: FONT.bold, fontSize: 14, color: GREEN },
    saveBar: { paddingHorizontal: 16, paddingTop: 8 },
    save: { height: 52, borderRadius: 16, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    saveOff: { backgroundColor: '#9CA3AF' },
    saveText: { fontFamily: FONT.bold, fontSize: 17, color: '#FFFFFF' },
  }),
);

type Styles = ReturnType<typeof useStyles>;
