import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLedger } from '@/data/transactions';
import { type TxnType } from '@/domain/activity';
import { categoryNames } from '@/domain/categories';
import { parseRupeesToPaise, groupIndian } from '@/domain/money';
import { PREDEFINED_TAGS } from '@/domain/tags';
import { bankLogoFor } from '@/ui/bankLogos';
import { categoryStyleFor } from '@/ui/categoryCatalog';
import { PickerSheet, type PickerOption } from '@/ui/PickerSheet';
import { CalendarSheet } from '@/ui/CalendarSheet';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * The Flutter app's New Transaction screen: the Expense and Income switch, the
 * big amount, the form card (account, category, date, tag, payee, memo), and
 * Save. Each row opens a picker sheet, and the date opens a calendar.
 */
const GREEN = '#2E7D32';
const RED = '#EF4444';
const INCOME = '#22C55E';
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
  const insets = useSafeAreaInsets();
  const { accounts, addTxn, customCategories, customTags } = useLedger();
  const now = new Date();

  const [type, setType] = useState<TxnType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [date, setDate] = useState<Date>(() => new Date());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [tagId, setTagId] = useState<string>(PREDEFINED_TAGS[0]?.id ?? '');
  const [payee, setPayee] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState<'account' | 'category' | 'tag' | null>(null);

  const typeColor = type === 'income' ? INCOME : RED;
  const amountPaise = parseRupeesToPaise(amount);
  const canSave = amountPaise !== null && amountPaise > 0;
  const account = accounts.find((a) => a.id === accountId) ?? null;
  const categories = categoryNames(type === 'income' ? 'income' : 'expense', customCategories);
  const tags = [...PREDEFINED_TAGS, ...customTags];
  const selectedTag = tags.find((t) => t.id === tagId) ?? null;

  function chooseType(next: TxnType) {
    if (next === type) return;
    setType(next);
    setCategory(null);
  }

  function save() {
    if (amountPaise === null || amountPaise <= 0) return setError('Enter an amount greater than 0');
    if (!category) return setError('Please select a category');
    const occurredOn = new Date(date.getFullYear(), date.getMonth(), date.getDate(), now.getHours(), now.getMinutes());
    addTxn({
      type,
      amountPaise,
      category,
      payee: payee.trim(),
      accountId,
      tagId: tagId || null,
      occurredOn,
    });
    goBack();
  }

  const pickerOptions: Record<'account' | 'category' | 'tag', PickerOption[]> = {
    account: accounts.map((a) => ({
      key: a.id,
      label: a.name,
      sub: a.type === 'credit_card' ? 'Credit card' : a.type === 'bank' ? 'Bank' : 'Cash',
      logo: bankLogoFor(a.name),
    })),
    category: categories.map((name) => {
      const look = categoryStyleFor(name);
      return { key: name, label: name, icon: { name: look.icon, color: look.fg, background: look.bg } };
    }),
    tag: tags.map((t) => ({ key: t.id, label: t.label, emoji: t.emoji })),
  };

  const pickerTitle = { account: 'Account', category: 'Category', tag: 'Tag' };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
          <Ionicons name="close" size={24} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>New Transaction</Text>
        <View style={styles.close} />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <View style={styles.segment}>
          {(['expense', 'income'] as const).map((t) => {
            const on = t === type;
            const tone = t === 'expense' ? RED : INCOME;
            return (
              <Pressable
                key={t}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => chooseType(t)}
                style={[styles.segmentItem, on && { backgroundColor: tone }]}
              >
                <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{t === 'expense' ? 'Expense' : 'Income'}</Text>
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

        <View style={styles.card}>
          <FormRow label="Account" onPress={() => setPicker('account')} styles={styles}>
            {account ? (
              <View style={styles.valueRow}>
                {bankLogoFor(account.name) ? (
                  <Image source={bankLogoFor(account.name)!} style={styles.accountLogo} />
                ) : null}
                <Text style={styles.value}>{account.name}</Text>
                <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
              </View>
            ) : (
              <View style={styles.valueRow}>
                <Text style={styles.placeholder}>Select</Text>
                <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
              </View>
            )}
          </FormRow>
          <View style={styles.divider} />
          <FormRow label="Category" onPress={() => setPicker('category')} styles={styles}>
            <View style={styles.valueRow}>
              <Text style={category ? styles.value : styles.placeholder}>{category ?? 'Select'}</Text>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </View>
          </FormRow>
          <View style={styles.divider} />
          <FormRow label="Date" onPress={() => setCalendarOpen(true)} styles={styles}>
            <View style={styles.valueRow}>
              <Ionicons name="calendar-outline" size={16} color={colors.textGray} />
              <Text style={[styles.value, { marginLeft: 6 }]}>{dateLabel(date, now)}</Text>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </View>
          </FormRow>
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
            onChangeText={setPayee}
            placeholder="Payee (e.g. Pizza Hut)"
            placeholderTextColor="#D1D5DB"
            style={styles.field}
            accessibilityLabel="Payee"
          />
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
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
          selectedKey={picker === 'account' ? accountId : picker === 'category' ? category : tagId}
          onSelect={(key) => {
            if (picker === 'account') setAccountId(key);
            if (picker === 'category') setCategory(key);
            if (picker === 'tag') setTagId(key);
          }}
          onClose={() => setPicker(null)}
        />
      ) : null}

      {calendarOpen ? (
        <CalendarSheet value={date} max={now} onChange={setDate} onClose={() => setCalendarOpen(false)} />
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
    divider: { height: 1, marginHorizontal: 16, backgroundColor: '#F3F4F6' },
    field: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontFamily: FONT.semibold,
      fontSize: 14,
      color: colors.textDark,
    },
    error: { marginTop: 12, marginHorizontal: 16, fontFamily: FONT.semibold, fontSize: 13, color: RED },
    saveBar: { paddingHorizontal: 16, paddingTop: 8 },
    save: { height: 52, borderRadius: 16, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    saveOff: { backgroundColor: '#9CA3AF' },
    saveText: { fontFamily: FONT.bold, fontSize: 17, color: '#FFFFFF' },
  }),
);

type Styles = ReturnType<typeof useStyles>;
