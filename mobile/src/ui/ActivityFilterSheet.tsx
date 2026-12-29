import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { Account } from '@/domain/accounts';
import { NO_FILTER, normaliseFilter, type ActivityFilterState, type ActivityKind, type ActivitySort } from '@/domain/activityFilter';
import { parseOptionalRupeesToPaise } from '@/domain/money';
import { PREDEFINED_TAGS, type TransactionTag } from '@/domain/tags';
import { CalendarSheet } from '@/ui/CalendarSheet';
import { formatTxDate } from '@/ui/MerchantRow';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';

/**
 * The old app's "Filter & sort" sheet for the Activity tab. Choices are held
 * here until "Apply filters" is pressed, so closing the sheet changes nothing.
 */
const GREEN = '#2E7D32';

const SORTS: { value: ActivitySort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'high', label: 'High → Low' },
  { value: 'low', label: 'Low → High' },
];
const KINDS: { value: ActivityKind; label: string }[] = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
];

const asText = (paise: number | null) => (paise === null ? '' : String(paise / 100));

export function ActivityFilterSheet({
  value,
  accounts,
  customTags,
  onApply,
  onClose,
}: {
  value: ActivityFilterState;
  accounts: Account[];
  customTags: TransactionTag[];
  onApply: (next: ActivityFilterState) => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(value);
  const [min, setMin] = useState(asText(value.minPaise));
  const [max, setMax] = useState(asText(value.maxPaise));
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const change = (next: Partial<ActivityFilterState>) => setDraft((d) => ({ ...d, ...next }));
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  function clear() {
    setDraft(NO_FILTER);
    setMin('');
    setMax('');
    setError(null);
  }

  function apply() {
    const minPaise = parseOptionalRupeesToPaise(min);
    const maxPaise = parseOptionalRupeesToPaise(max);
    if (minPaise === null || maxPaise === null) return setError('Enter amounts as numbers, such as 500.');
    onApply(
      normaliseFilter({
        ...draft,
        minPaise: min.trim() === '' ? null : minPaise,
        maxPaise: max.trim() === '' ? null : maxPaise,
      }),
    );
    onClose();
  }

  const chip = (key: string, label: string, on: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.chip, on && styles.chipOn]}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );

  const dateField = (which: 'from' | 'to', label: string) => {
    const date = draft[which];
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} date`}
        onPress={() => setPicking(which)}
        style={[styles.input, styles.half, styles.dateField]}
      >
        <Text style={[styles.dateText, !date && styles.placeholder]}>{date ? formatTxDate(date) : label}</Text>
        <Ionicons name="calendar-outline" size={18} color={colors.textLight} />
      </Pressable>
    );
  };

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.grabber} />
        <View style={styles.header}>
          <Text style={styles.title}>Filter & sort</Text>
          <Pressable accessibilityRole="button" onPress={clear} style={styles.clear}>
            <Text style={styles.clearText}>Clear all</Text>
          </Pressable>
        </View>

        <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>SORT</Text>
          <View style={styles.chips}>
            {SORTS.map((s) => chip(s.value, s.label, draft.sort === s.value, () => change({ sort: s.value })))}
          </View>

          <Text style={styles.label}>TYPE</Text>
          <View style={styles.chips}>
            {KINDS.map((k) => chip(k.value, k.label, draft.kinds.includes(k.value), () => change({ kinds: toggle(draft.kinds, k.value) })))}
          </View>

          {accounts.length > 0 ? (
            <>
              <Text style={styles.label}>BANK</Text>
              <View style={styles.chips}>
                {accounts.map((a) =>
                  chip(a.id, a.name, draft.accountIds.includes(a.id), () => change({ accountIds: toggle(draft.accountIds, a.id) })),
                )}
              </View>
            </>
          ) : null}

          <Text style={styles.label}>NAME (payee / payor)</Text>
          <TextInput
            value={draft.name}
            onChangeText={(name) => change({ name })}
            placeholder="Any name"
            placeholderTextColor="#9CA3AF"
            style={styles.input}
            accessibilityLabel="Payee or payor name"
          />

          <Text style={styles.label}>TAG</Text>
          <View style={styles.chips}>
            {[...PREDEFINED_TAGS, ...customTags].map((t) =>
              chip(t.id, `${t.emoji} ${t.label}`, draft.tagIds.includes(t.id), () => change({ tagIds: toggle(draft.tagIds, t.id) })),
            )}
          </View>

          <Text style={styles.label}>AMOUNT</Text>
          <View style={styles.pair}>
            <TextInput
              value={min}
              onChangeText={(v) => {
                setMin(v);
                setError(null);
              }}
              keyboardType="decimal-pad"
              placeholder="Min"
              placeholderTextColor="#9CA3AF"
              style={[styles.input, styles.half]}
              accessibilityLabel="Minimum amount in rupees"
            />
            <TextInput
              value={max}
              onChangeText={(v) => {
                setMax(v);
                setError(null);
              }}
              keyboardType="decimal-pad"
              placeholder="Max"
              placeholderTextColor="#9CA3AF"
              style={[styles.input, styles.half]}
              accessibilityLabel="Maximum amount in rupees"
            />
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Text style={styles.label}>DATE</Text>
          <View style={styles.pair}>
            {dateField('from', 'From')}
            {dateField('to', 'To')}
          </View>
        </ScrollView>

        <Pressable accessibilityRole="button" onPress={apply} style={styles.apply}>
          <Text style={styles.applyText}>Apply filters</Text>
        </Pressable>
      </View>

      {picking ? (
        <CalendarSheet
          value={draft[picking] ?? new Date()}
          max={new Date()}
          onChange={(date) => change({ [picking]: date })}
          onClose={() => setPicking(null)}
        />
      ) : null}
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
      maxHeight: '88%',
      paddingHorizontal: 20,
      paddingTop: 12,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      backgroundColor: colors.surface,
    },
    grabber: { alignSelf: 'center', width: 40, height: 4, marginBottom: 8, borderRadius: 2, backgroundColor: '#D1D5DB' },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    title: { fontFamily: FONT.bold, fontSize: 20, color: colors.textDark },
    clear: { minHeight: 44, justifyContent: 'center', paddingLeft: 16 },
    clearText: { fontFamily: FONT.bold, fontSize: 14, color: GREEN },
    scroll: { flexGrow: 0, flexShrink: 1 },
    label: { marginTop: 16, marginBottom: 8, fontFamily: FONT.bold, fontSize: 12, letterSpacing: 0.6, color: colors.textLight },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      minHeight: 36,
      paddingHorizontal: 14,
      justifyContent: 'center',
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { fontFamily: FONT.bold, fontSize: 12, color: colors.chipText },
    chipTextOn: { color: colors.white },
    pair: { flexDirection: 'row', gap: 12 },
    half: { flex: 1 },
    input: {
      minHeight: 48,
      paddingHorizontal: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.background,
      fontFamily: FONT.medium,
      fontSize: 15,
      color: colors.textDark,
    },
    dateField: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    dateText: { fontFamily: FONT.medium, fontSize: 15, color: colors.textDark },
    placeholder: { color: '#9CA3AF' },
    error: { marginTop: 8, fontFamily: FONT.semibold, fontSize: 13, color: colors.expense },
    apply: { height: 52, marginTop: 16, borderRadius: 14, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    applyText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
  }),
);
