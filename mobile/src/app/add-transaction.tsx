import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { type TxnType } from '@/domain/activity';
import { categoryNames } from '@/domain/categories';
import { parseRupeesToPaise } from '@/domain/money';
import { PREDEFINED_TAGS } from '@/domain/tags';
import { colors, makeStyles } from '@/ui/theme';

export default function AddTransactionScreen() {
  const styles = useStyles();
  const { accounts, addTxn, customCategories, customTags } = useLedger();
  const [type, setType] = useState<TxnType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(() => categoryNames('expense', customCategories)[0]);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [tagId, setTagId] = useState<string | null>(null);
  const [payee, setPayee] = useState('');
  const [error, setError] = useState<string | null>(null);

  const categories = categoryNames(type, customCategories);
  const tagOptions = [
    ...PREDEFINED_TAGS.map((t) => ({ id: t.id, label: `${t.emoji} ${t.label}` })),
    ...customTags.map((t) => ({ id: t.id, label: `${t.emoji} ${t.label}` })),
  ];

  function chooseType(next: TxnType) {
    setType(next);
    setCategory(categoryNames(next, customCategories)[0]);
  }

  function save() {
    const amountPaise = parseRupeesToPaise(amount);
    if (amountPaise === null) {
      setError('Enter an amount greater than zero, such as 250 or 1,250.50.');
      return;
    }
    addTxn({
      type,
      amountPaise,
      category,
      payee: payee.trim(),
      accountId,
      tagId,
      occurredOn: new Date(),
    });
    router.back();
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => router.back()}>
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>New transaction</Text>
        <View style={{ width: 56 }} />
      </View>

      <View style={styles.segment}>
        {(['expense', 'income'] as const).map((t) => {
          const active = t === type;
          return (
            <Pressable
              key={t}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => chooseType(t)}
              style={[styles.segmentItem, active && styles.segmentActive]}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {t === 'expense' ? 'Expense' : 'Income'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.label}>Amount (₹)</Text>
      <TextInput
        value={amount}
        onChangeText={(v) => {
          setAmount(v);
          setError(null);
        }}
        keyboardType="decimal-pad"
        placeholder="0.00"
        placeholderTextColor={colors.textLight}
        style={styles.amountInput}
        accessibilityLabel="Amount in rupees"
      />

      <Text style={styles.label}>Category</Text>
      <View style={styles.chips}>
        {categories.map((c) => {
          const active = c === category;
          return (
            <Pressable
              key={c}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setCategory(c)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{c}</Text>
            </Pressable>
          );
        })}
      </View>

      {accounts.length > 0 ? (
        <>
          <Text style={styles.label}>Account</Text>
          <View style={styles.chips}>
            {[{ id: null, name: 'None' }, ...accounts.map((a) => ({ id: a.id, name: a.name }))].map((a) => {
              const active = a.id === accountId;
              return (
                <Pressable
                  key={a.id ?? 'none'}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setAccountId(a.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{a.name}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      <Text style={styles.label}>Tag</Text>
      <View style={styles.chips}>
        {[{ id: null as string | null, label: 'No tag' }, ...tagOptions].map((t) => {
          const active = t.id === tagId;
          return (
            <Pressable
              key={t.id ?? 'none'}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setTagId(t.id)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.label}>Payee or note</Text>
      <TextInput
        value={payee}
        onChangeText={setPayee}
        placeholder="For example, Swiggy"
        placeholderTextColor={colors.textLight}
        style={styles.textInput}
        accessibilityLabel="Payee or note"
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable accessibilityRole="button" style={styles.save} onPress={save}>
        <Text style={styles.saveText}>Save</Text>
      </Pressable>
    </ScrollView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 56, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    cancel: { fontSize: 15, color: colors.textGray, fontWeight: '600' },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
    segment: { flexDirection: 'row', backgroundColor: colors.searchBg, borderRadius: 12, padding: 4 },
    segmentItem: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
    segmentActive: { backgroundColor: colors.surface },
    segmentText: { fontSize: 14, fontWeight: '700', color: colors.textGray },
    segmentTextActive: { color: colors.primary },
    label: { fontSize: 13, fontWeight: '700', color: colors.textGray, marginTop: 20, marginBottom: 8 },
    amountInput: {
      fontSize: 32,
      fontWeight: '800',
      color: colors.textDark,
      backgroundColor: colors.surface,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    textInput: {
      fontSize: 16,
      color: colors.textDark,
      backgroundColor: colors.surface,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 12,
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
    chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { fontSize: 13, fontWeight: '700', color: colors.chipText },
    chipTextActive: { color: colors.white },
    error: { color: colors.expense, fontSize: 13, marginTop: 12 },
    save: { backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 24 },
    saveText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  }),
);
