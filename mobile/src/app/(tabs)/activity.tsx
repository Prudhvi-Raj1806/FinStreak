import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTransactions } from '@/data/transactions';
import { ACTIVITY_FILTERS, filterTxns, groupByMonth, type ActivityFilter } from '@/domain/activity';
import { TxnRow } from '@/ui/TxnRow';
import { colors, makeStyles } from '@/ui/theme';

export default function ActivityScreen() {
  const styles = useStyles();
  const { txns } = useTransactions();
  const [filter, setFilter] = useState<ActivityFilter>('All');
  const [query, setQuery] = useState('');

  const sections = useMemo(
    () =>
      groupByMonth(filterTxns(txns, filter, query)).map((s) => ({
        title: s.label,
        data: s.items,
      })),
    [txns, filter, query],
  );

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.heading}>Activity</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/add-transaction')}>
          <Text style={styles.addLink}>+ Add</Text>
        </Pressable>
      </View>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search transactions"
        placeholderTextColor={colors.textLight}
        style={styles.search}
        accessibilityLabel="Search transactions"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
        {ACTIVITY_FILTERS.map((f) => {
          const active = f === filter;
          return (
            <Pressable
              key={f}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setFilter(f)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{f}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <SectionList
        sections={sections}
        keyExtractor={(t) => t.id}
        renderItem={({ item }) => <TxnRow txn={item} />}
        renderSectionHeader={({ section }) => <Text style={styles.sectionHeader}>{section.title}</Text>}
        ListEmptyComponent={<Text style={styles.empty}>No transactions match.</Text>}
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled={false}
      />
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingTop: 56 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
    heading: { fontSize: 24, fontWeight: '700', color: colors.primary },
    addLink: { fontSize: 15, fontWeight: '700', color: colors.primary },
    search: {
      height: 44,
      marginHorizontal: 16,
      marginTop: 12,
      paddingHorizontal: 16,
      borderRadius: 22,
      backgroundColor: colors.searchBg,
      fontSize: 14,
      fontWeight: '600',
      color: colors.textDark,
    },
    chipsScroll: { maxHeight: 36, marginTop: 12 },
    chips: { paddingHorizontal: 16, gap: 8 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { fontSize: 12, fontWeight: '700', color: colors.chipText },
    chipTextActive: { color: colors.white },
    sectionHeader: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 6,
      fontSize: 12,
      fontWeight: '700',
      color: colors.textGray,
      backgroundColor: colors.background,
    },
    listContent: { paddingBottom: 96 },
    empty: { textAlign: 'center', marginTop: 48, color: colors.textGray, fontSize: 14 },
  }),
);
