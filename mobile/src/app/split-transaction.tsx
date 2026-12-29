import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useLedger } from '@/data/transactions';
import { categoryNames } from '@/domain/categories';
import { formatRupees, parseRupeesToPaise } from '@/domain/money';
import { checkSplit } from '@/domain/transactionSplits';
import { categoryStyleFor } from '@/ui/categoryCatalog';
import { confirmAction } from '@/ui/confirm';
import { formatTxDate } from '@/ui/MerchantRow';
import { goBack } from '@/ui/nav';
import { PickerSheet } from '@/ui/PickerSheet';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';

/**
 * The old app's Split Transaction screen: one payment divided between two or
 * more categories. Budgets, Insights and Reports then count each part in its
 * own category. The transaction itself stays one row.
 */
const GREEN = '#2E7D32';

interface Part {
  key: number;
  category: string | null;
  amount: string;
  note: string;
}

export default function SplitTransactionScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { txns, splits, customCategories, saveSplit, removeSplit } = useLedger();
  const txn = txns.find((t) => t.id === id);
  const saved = id ? splits.get(id) : undefined;

  const [parts, setParts] = useState<Part[]>(() =>
    saved && saved.length > 0
      ? saved.map((l, key) => ({ key, category: l.category, amount: String(l.amountPaise / 100), note: l.note }))
      : [
          { key: 0, category: txn?.category ?? null, amount: '', note: '' },
          { key: 1, category: null, amount: '', note: '' },
        ],
  );
  const [nextKey, setNextKey] = useState(parts.length);
  const [picking, setPicking] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!txn || txn.type === 'transfer_in' || txn.type === 'transfer_out') {
    return (
      <View style={[styles.screen, styles.missing, { paddingTop: insets.top }]}>
        <Text style={styles.missingText}>This transaction cannot be split.</Text>
        <Pressable accessibilityRole="button" onPress={goBack} style={styles.missingButton}>
          <Text style={styles.addText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const amounts = parts.map((p) => parseRupeesToPaise(p.amount));
  const check = checkSplit(txn.amountPaise, amounts.map((a) => a ?? 0));
  const left = check.ok ? 0 : check.leftPaise;

  function change(key: number, next: Partial<Part>) {
    setParts((list) => list.map((p) => (p.key === key ? { ...p, ...next } : p)));
    setError(null);
  }

  /** A new part starts with whatever is still unassigned. */
  function add() {
    setParts((list) => [...list, { key: nextKey, category: null, amount: left > 0 ? String(left / 100) : '', note: '' }]);
    setNextKey((k) => k + 1);
    setError(null);
  }

  function save() {
    if (!txn) return;
    const lines = [];
    for (const [i, p] of parts.entries()) {
      const amountPaise = amounts[i];
      if (!p.category) return setError(`Choose a category for split ${i + 1}.`);
      if (amountPaise === null) return setError(`Enter an amount for split ${i + 1}.`);
      lines.push({ category: p.category, amountPaise, note: p.note.trim() });
    }
    if (left > 0) return setError(`${formatRupees(left)} is still unallocated.`);
    if (left < 0) return setError(`Split total is over the original amount by ${formatRupees(-left)}`);
    saveSplit(txn.id, lines);
    goBack();
  }

  async function remove() {
    if (!txn) return;
    const sure = await confirmAction('Remove Split', 'This transaction goes back to a single entry in its own category.', 'Remove');
    if (!sure) return;
    removeSplit(txn.id);
    goBack();
  }

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>{saved ? 'Edit Split' : 'Split Transaction'}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>ORIGINAL TRANSACTION</Text>
        <View style={styles.original}>
          <View style={styles.originalText}>
            <Text style={styles.payee}>{txn.payee || txn.category}</Text>
            <Text style={styles.meta}>{`${txn.category} · ${formatTxDate(txn.occurredOn)}`}</Text>
          </View>
          <Text style={styles.total}>{formatRupees(txn.amountPaise)}</Text>
        </View>

        {parts.map((p, i) => {
          const look = categoryStyleFor(p.category ?? '');
          return (
            <View key={p.key} style={styles.part}>
              <View style={styles.partHead}>
                <Text style={styles.partTitle}>{`Split ${i + 1}`}</Text>
                {parts.length > 2 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete split ${i + 1}`}
                    hitSlop={12}
                    onPress={() => {
                      setParts((list) => list.filter((x) => x.key !== p.key));
                      setError(null);
                    }}
                  >
                    <Ionicons name="close" size={20} color={colors.textLight} />
                  </Pressable>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Category for split ${i + 1}`}
                onPress={() => setPicking(p.key)}
                style={styles.category}
              >
                {p.category ? (
                  <View style={[styles.icon, { backgroundColor: look.bg }]}>
                    <MaterialIcons name={look.icon as React.ComponentProps<typeof MaterialIcons>['name']} size={18} color={look.fg} />
                  </View>
                ) : null}
                <Text style={[styles.categoryText, !p.category && styles.placeholder]}>{p.category ?? 'Select category'}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
              </Pressable>
              <View style={styles.pair}>
                <TextInput
                  value={p.amount}
                  onChangeText={(v) => change(p.key, { amount: v.replace(/[^0-9.]/g, '') })}
                  keyboardType="decimal-pad"
                  placeholder="₹0"
                  placeholderTextColor="#9CA3AF"
                  style={[styles.input, styles.amount]}
                  accessibilityLabel={`Amount for split ${i + 1}`}
                />
                <TextInput
                  value={p.note}
                  onChangeText={(note) => change(p.key, { note })}
                  placeholder="Note (optional)"
                  placeholderTextColor="#9CA3AF"
                  maxLength={200}
                  style={[styles.input, styles.note]}
                  accessibilityLabel={`Note for split ${i + 1}`}
                />
              </View>
            </View>
          );
        })}

        <Pressable accessibilityRole="button" onPress={add} style={styles.add}>
          <Ionicons name="add" size={20} color={colors.primary} />
          <Text style={styles.addText}>Add Split</Text>
        </Pressable>

        {saved ? (
          <Pressable accessibilityRole="button" onPress={() => void remove()} style={styles.remove}>
            <Text style={styles.removeText}>Remove Split</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.sumRow}>
          <Text style={styles.sumLabel}>Total Allocated</Text>
          <Text style={styles.sumValue}>{`${formatRupees(txn.amountPaise - left)} / ${formatRupees(txn.amountPaise)}`}</Text>
        </View>
        {left !== 0 && !error ? (
          <Text style={[styles.left, left < 0 && styles.over]}>
            {left > 0 ? `${formatRupees(left)} left to assign` : `Split total is over the original amount by ${formatRupees(-left)}`}
          </Text>
        ) : null}
        {error ? <Text style={[styles.left, styles.over]}>{error}</Text> : null}
        <Pressable accessibilityRole="button" onPress={save} style={styles.save}>
          <Text style={styles.saveText}>Save Split</Text>
        </Pressable>
      </View>

      {picking !== null ? (
        <PickerSheet
          title="Category"
          options={categoryNames(txn.type, customCategories).map((name) => {
            const style = categoryStyleFor(name);
            return { key: name, label: name, icon: { name: style.icon, color: style.fg, background: style.bg } };
          })}
          selectedKey={parts.find((p) => p.key === picking)?.category ?? null}
          onSelect={(category) => change(picking, { category })}
          onClose={() => setPicking(null)}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    missing: { alignItems: 'center', justifyContent: 'center' },
    missingText: { fontFamily: FONT.semibold, fontSize: 15, color: colors.textDark },
    missingButton: { minHeight: 44, justifyContent: 'center' },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
    back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: FONT.bold, fontSize: 20, color: colors.textDark },
    content: { padding: 16, paddingBottom: 32 },
    label: { marginBottom: 8, fontFamily: FONT.bold, fontSize: 12, letterSpacing: 0.6, color: colors.textLight },
    original: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 16, backgroundColor: colors.mintFill },
    originalText: { flex: 1, marginRight: 12 },
    payee: { fontFamily: FONT.bold, fontSize: 16, color: colors.textDark },
    meta: { marginTop: 2, fontFamily: FONT.regular, fontSize: 13, color: colors.textGray },
    total: { fontFamily: FONT.bold, fontSize: 18, color: colors.textDark },
    part: {
      marginTop: 12,
      padding: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    partHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    partTitle: { fontFamily: FONT.bold, fontSize: 14, color: colors.textGray },
    category: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
    icon: { width: 32, height: 32, marginRight: 10, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    categoryText: { flex: 1, fontFamily: FONT.semibold, fontSize: 15, color: colors.textDark },
    placeholder: { color: '#9CA3AF' },
    pair: { flexDirection: 'row', gap: 10 },
    input: {
      minHeight: 46,
      paddingHorizontal: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.background,
      fontFamily: FONT.medium,
      fontSize: 15,
      color: colors.textDark,
    },
    // A browser gives inputs a minimum width, which would push the pair past the card.
    amount: { flex: 2, minWidth: 0 },
    note: { flex: 3, minWidth: 0 },
    add: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: 48,
      marginTop: 12,
      borderRadius: 14,
      borderWidth: 1.4,
      borderColor: colors.primary,
    },
    addText: { marginLeft: 4, fontFamily: FONT.bold, fontSize: 15, color: colors.primary },
    remove: { minHeight: 48, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
    removeText: { fontFamily: FONT.bold, fontSize: 15, color: colors.expense },
    footer: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.chipBorder, backgroundColor: colors.surface },
    sumRow: { flexDirection: 'row', justifyContent: 'space-between' },
    sumLabel: { fontFamily: FONT.semibold, fontSize: 14, color: colors.textGray },
    sumValue: { fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
    left: { marginTop: 4, fontFamily: FONT.semibold, fontSize: 13, color: colors.textGray },
    over: { color: colors.expense },
    save: { height: 52, marginTop: 12, borderRadius: 14, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    saveText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
  }),
);
