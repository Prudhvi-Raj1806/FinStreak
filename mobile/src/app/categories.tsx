import { BackLabel } from '@/ui/BackLabel';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { BUILT_IN_CATEGORIES, type CategoryType, type CustomCategory } from '@/domain/categories';
import { formatRupees } from '@/domain/money';
import { spendBy } from '@/domain/spend';
import { confirmAction } from '@/ui/confirm';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

export default function CategoriesScreen() {
  const styles = useStyles();
  const { txns, customCategories, addCustomCategory, removeCustomCategory } = useLedger();
  const now = new Date();

  const year = now.getFullYear();
  const month = now.getMonth();
  const breakdown = useMemo(() => {
    const thisMonth = txns.filter(
      (t) => t.type === 'expense' && t.occurredOn.getFullYear() === year && t.occurredOn.getMonth() === month,
    );
    return spendBy(
      thisMonth,
      (t) => t.category,
      (t) => t.amountPaise,
      'Uncategorised',
    );
  }, [txns, year, month]);
  const monthTotal = breakdown.reduce((s, l) => s + l.paise, 0);

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<CategoryType>('expense');
  const [error, setError] = useState<string | null>(null);

  function save() {
    const problem = addCustomCategory({ name, type });
    if (problem) {
      setError(problem);
      return;
    }
    setName('');
    setError(null);
    setAdding(false);
  }

  async function remove(category: CustomCategory) {
    const message = `"${category.name}" will be removed from the category list. Transactions already using it keep the label.`;
    if (await confirmAction('Delete category?', message, 'Delete')) removeCustomCategory(category.id);
  }

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>Categories</Text>
        <Pressable accessibilityRole="button" onPress={() => setAdding((v) => !v)}>
          <Text style={styles.link}>{adding ? 'Close' : '+ New'}</Text>
        </Pressable>
      </View>

      <Text style={styles.section}>Spending this month</Text>
      <View style={styles.card}>
        {breakdown.length === 0 ? (
          <Text style={styles.empty}>No expenses this month yet.</Text>
        ) : (
          breakdown.map((l) => (
            <View key={l.label} style={styles.line}>
              <View style={styles.lineTop}>
                <Text style={styles.rowName}>{l.label}</Text>
                <Text style={styles.rowMeta}>
                  {formatRupees(l.paise)} · {l.count} {l.count === 1 ? 'transaction' : 'transactions'}
                </Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${monthTotal === 0 ? 0 : (l.paise / monthTotal) * 100}%` }]} />
              </View>
            </View>
          ))
        )}
      </View>

      {adding ? (
        <View style={styles.form}>
          <Text style={styles.fieldLabel}>Name</Text>
          <TextInput
            value={name}
            onChangeText={(v) => {
              setName(v);
              setError(null);
            }}
            placeholder="For example, Pet food"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Category name"
          />
          <Text style={styles.fieldLabel}>Type</Text>
          <View style={styles.chips}>
            {(['expense', 'income'] as const).map((t) => {
              const active = t === type;
              return (
                <Pressable
                  key={t}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setType(t)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {t === 'expense' ? 'Expense' : 'Income'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" style={styles.save} onPress={save}>
            <Text style={styles.saveText}>Create category</Text>
          </Pressable>
        </View>
      ) : null}

      <Text style={styles.section}>Your categories</Text>
      <View style={styles.card}>
        {customCategories.length === 0 ? (
          <Text style={styles.empty}>You have not made any categories yet. Built-in ones are below.</Text>
        ) : (
          customCategories.map((c) => (
            <View key={c.id} style={styles.row}>
              <View style={styles.rowLeft}>
                <Text style={styles.rowName}>{c.name}</Text>
                <Text style={styles.rowMeta}>{c.type === 'expense' ? 'Expense' : 'Income'}</Text>
              </View>
              <Pressable accessibilityRole="button" 
                accessibilityLabel={`Remove ${c.name}`}
                hitSlop={8}
                onPress={() => void remove(c)}
              >
                <Text style={styles.action}>Remove</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      <Text style={styles.section}>Built-in</Text>
      <View style={styles.card}>
        {(['expense', 'income'] as const).map((t) => (
          <View key={t}>
            <Text style={styles.groupLabel}>{t === 'expense' ? 'Expense' : 'Income'}</Text>
            <Text style={styles.rowName}>{BUILT_IN_CATEGORIES[t].join(', ')}</Text>
          </View>
        ))}
      </View>
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    section: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginTop: 20, marginBottom: 8 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16 },
    empty: { color: colors.textGray, fontSize: 14 },
    line: { marginBottom: 12 },
    lineTop: { flexDirection: 'row', justifyContent: 'space-between' },
    track: { height: 8, borderRadius: 6, backgroundColor: colors.searchBg, marginTop: 6, overflow: 'hidden' },
    fill: { height: 8, borderRadius: 6, backgroundColor: colors.accent },
    form: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 16 },
    fieldLabel: { fontSize: 13, fontWeight: '700', color: colors.textGray, marginTop: 8, marginBottom: 6 },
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
    error: { color: colors.expense, fontSize: 13, marginTop: 10 },
    save: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
    saveText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
    rowLeft: { flex: 1 },
    rowName: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    rowMeta: { fontSize: 12, color: colors.textGray, marginTop: 2 },
    groupLabel: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginTop: 8 },
    action: { fontSize: 13, fontWeight: '700', color: colors.textGray },
  }),
);
