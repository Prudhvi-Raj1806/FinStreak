import { BackLabel } from '@/ui/BackLabel';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { categoryNames } from '@/domain/categories';
import { formatRupees, parseRupeesToPaise } from '@/domain/money';
import {
  monthlyTotal,
  sortedByDue,
  statusOf,
  type DueStatus,
  type RecurringFrequency,
  type StoredBill,
} from '@/domain/recurring';
import { reportDate } from '@/domain/reportHtml';
import { confirmAction } from '@/ui/confirm';
import { DateField } from '@/ui/DateField';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

const FREQUENCIES: { value: RecurringFrequency; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
];
const GROUPS: { status: DueStatus; label: string }[] = [
  { status: 'overdue', label: 'Overdue' },
  { status: 'dueSoon', label: 'Due in the next week' },
  { status: 'upcoming', label: 'Later' },
  { status: 'paused', label: 'Paused' },
];

interface Draft {
  name: string;
  amount: string;
  frequency: RecurringFrequency;
  nextDue: Date;
  categoryName: string;
  accountId: string | null;
  active: boolean;
}

function emptyDraft(defaultCategory: string): Draft {
  return {
    name: '',
    amount: '',
    frequency: 'monthly',
    nextDue: new Date(),
    categoryName: defaultCategory,
    accountId: null,
    active: true,
  };
}

function draftFrom(bill: StoredBill): Draft {
  return {
    name: bill.name,
    amount: (bill.amountPaise / 100).toFixed(2),
    frequency: bill.frequency,
    nextDue: bill.nextDue,
    categoryName: bill.categoryName,
    accountId: bill.accountId,
    active: bill.active,
  };
}

export default function RecurringScreen() {
  const styles = useStyles();
  const { bills, accounts, addBill, updateBill, removeBill, payBillNow, customCategories } = useLedger();
  const CATEGORIES = categoryNames('expense', customCategories);
  const now = new Date();
  const sorted = useMemo(() => sortedByDue(bills), [bills]);
  const monthly = useMemo(() => monthlyTotal(bills), [bills]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(CATEGORIES[0]));
  const [error, setError] = useState<string | null>(null);

  const formOpen = adding || editingId !== null;

  function openNew() {
    setEditingId(null);
    setDraft(emptyDraft(CATEGORIES[0]));
    setError(null);
    setAdding(true);
  }

  function openEdit(bill: StoredBill) {
    setEditingId(bill.id);
    setDraft(draftFrom(bill));
    setError(null);
    setAdding(false);
  }

  function closeForm() {
    setEditingId(null);
    setAdding(false);
    setError(null);
  }

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    setError(null);
  }

  function save() {
    if (draft.name.trim() === '') {
      setError('Give the bill a name.');
      return;
    }
    const amountPaise = parseRupeesToPaise(draft.amount);
    if (amountPaise === null) {
      setError('Enter the amount, such as 15,000 or 999.50.');
      return;
    }
    const bill = {
      name: draft.name.trim(),
      amountPaise,
      frequency: draft.frequency,
      nextDue: draft.nextDue,
      active: draft.active,
      categoryName: draft.categoryName,
      accountId: draft.accountId,
    };
    if (editingId) updateBill(editingId, bill);
    else addBill(bill);
    closeForm();
  }

  async function remove(bill: StoredBill) {
    const message = `“${bill.name}” will be removed. Payments already recorded stay.`;
    if (await confirmAction('Remove recurring payment?', message, 'Remove')) removeBill(bill.id);
  }

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>Recurring payments</Text>
        <Pressable accessibilityRole="button" onPress={() => (formOpen ? closeForm() : openNew())}>
          <Text style={styles.link}>{formOpen ? 'Close' : '+ Add'}</Text>
        </Pressable>
      </View>

      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>About per month</Text>
        <Text style={styles.totalValue}>{formatRupees(monthly)}</Text>
      </View>

      {formOpen ? (
        <View style={styles.form}>
          <Text style={styles.label}>{editingId ? 'Edit recurring payment' : 'New recurring payment'}</Text>

          <Text style={styles.fieldLabel}>Name</Text>
          <TextInput
            value={draft.name}
            onChangeText={(v) => update('name', v)}
            placeholder="For example, House rent"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Bill name"
          />

          <Text style={styles.fieldLabel}>Amount (₹)</Text>
          <TextInput
            value={draft.amount}
            onChangeText={(v) => update('amount', v)}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Amount in rupees"
          />

          <Text style={styles.fieldLabel}>How often</Text>
          <Chips
            options={FREQUENCIES.map((f) => ({ id: f.value, label: f.label }))}
            selected={draft.frequency}
            onSelect={(v) => update('frequency', v as RecurringFrequency)}
          />

          <Text style={styles.fieldLabel}>Next due</Text>
          <DateField
            label="Next due date"
            value={draft.nextDue}
            max={new Date(now.getFullYear() + 5, 11, 31)}
            onChange={(date) => update('nextDue', date)}
          />

          <Text style={styles.fieldLabel}>Category</Text>
          <Chips
            options={CATEGORIES.map((c) => ({ id: c, label: c }))}
            selected={draft.categoryName}
            onSelect={(v) => update('categoryName', v)}
          />

          <Text style={styles.fieldLabel}>Pay from</Text>
          <Chips
            options={[{ id: '', label: 'None' }, ...accounts.map((a) => ({ id: a.id, label: a.name }))]}
            selected={draft.accountId ?? ''}
            onSelect={(v) => update('accountId', v === '' ? null : v)}
          />
          <Text style={styles.hint}>Marking a bill paid records an expense from this account.</Text>

          <Text style={styles.fieldLabel}>Status</Text>
          <Chips
            options={[
              { id: 'active', label: 'Active' },
              { id: 'paused', label: 'Paused' },
            ]}
            selected={draft.active ? 'active' : 'paused'}
            onSelect={(v) => update('active', v === 'active')}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable accessibilityRole="button" style={styles.save} onPress={save}>
            <Text style={styles.saveText}>{editingId ? 'Save changes' : 'Add payment'}</Text>
          </Pressable>
        </View>
      ) : null}

      {sorted.length === 0 ? (
        <Text style={styles.empty}>No recurring payments yet. Add rent, bills and subscriptions to see what is due.</Text>
      ) : (
        GROUPS.map((g) => {
          const rows = sorted.filter((b) => statusOf(b, now) === g.status);
          if (rows.length === 0) return null;
          return (
            <View key={g.status} style={styles.group}>
              <Text style={[styles.groupLabel, g.status === 'overdue' && { color: colors.expense }]}>{g.label}</Text>
              <View style={styles.list}>
                {rows.map((b) => (
                  <View key={b.id} style={styles.row}>
                    <View style={styles.rowTop}>
                      <View style={styles.rowLeft}>
                        <Text style={styles.rowName}>{b.name}</Text>
                        <Text style={styles.rowMeta}>
                          {formatRupees(b.amountPaise)} · {FREQUENCIES.find((f) => f.value === b.frequency)?.label} · due{' '}
                          {reportDate(b.nextDue)}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.rowActions}>
                      {b.active ? (
                        <Pressable accessibilityRole="button" onPress={() => payBillNow(b.id, new Date())}>
                          <Text style={styles.primaryAction}>Mark paid</Text>
                        </Pressable>
                      ) : null}
                      <Pressable accessibilityRole="button" onPress={() => openEdit(b)}>
                        <Text style={styles.action}>Edit</Text>
                      </Pressable>
                      <Pressable accessibilityRole="button" onPress={() => void remove(b)}>
                        <Text style={styles.action}>Remove</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          );
        })
      )}
    </ScreenScroll>
  );
}

function Chips({
  options,
  selected,
  onSelect,
}: {
  options: { id: string; label: string }[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const active = o.id === selected;
        return (
          <Pressable
            key={o.id || 'none'}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(o.id)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    totalCard: { backgroundColor: colors.accent, borderRadius: 20, padding: 20 },
    totalLabel: { fontSize: 14, color: '#E8F5E9', fontWeight: '600' },
    totalValue: { fontSize: 28, fontWeight: '800', color: colors.white, marginTop: 6 },
    form: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 16 },
    label: { fontSize: 15, fontWeight: '800', color: colors.textDark, marginBottom: 4 },
    fieldLabel: { fontSize: 13, fontWeight: '700', color: colors.textGray, marginTop: 12, marginBottom: 6 },
    hint: { fontSize: 12, color: colors.textGray, marginTop: 6 },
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
    error: { color: colors.expense, fontSize: 13, marginTop: 12 },
    save: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
    saveText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    empty: { textAlign: 'center', marginTop: 32, color: colors.textGray, fontSize: 14 },
    group: { marginTop: 20 },
    groupLabel: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginBottom: 8 },
    list: { backgroundColor: colors.surface, borderRadius: 16, overflow: 'hidden' },
    row: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.chipBorder,
    },
    rowTop: { flexDirection: 'row', alignItems: 'center' },
    rowLeft: { flex: 1 },
    rowName: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    rowMeta: { fontSize: 12, color: colors.textGray, marginTop: 2 },
    rowActions: { flexDirection: 'row', gap: 16, marginTop: 10 },
    primaryAction: { fontSize: 13, fontWeight: '800', color: colors.primary },
    action: { fontSize: 13, fontWeight: '700', color: colors.textGray },
  }),
);
