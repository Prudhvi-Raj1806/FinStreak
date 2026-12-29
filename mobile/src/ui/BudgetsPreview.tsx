import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import type { BudgetSummary } from '@/domain/budgets';
import { formatRupees } from '@/domain/money';
import { categoryStyleFor } from '@/ui/categoryCatalog';
import { FONT } from '@/ui/fonts';

/**
 * The Flutter app's Home "Budgets" section: up to three budgets with their
 * progress, and an "All →" link to the full Budgets screen.
 */
export function BudgetsPreview({
  summaries,
  onSeeAll,
  onOpen,
}: {
  summaries: BudgetSummary[];
  onSeeAll: () => void;
  onOpen: (budgetId: string) => void;
}) {
  if (summaries.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title}>Budgets</Text>
        <Pressable onPress={onSeeAll} accessibilityRole="link">
          <Text style={styles.all}>All →</Text>
        </Pressable>
      </View>
      {summaries.map((s) => {
        const look = categoryStyleFor(s.budget.categoryName);
        const bar = s.isOver ? '#EF4444' : look.fg;
        return (
          <Pressable key={s.budget.id} onPress={() => onOpen(s.budget.id)} accessibilityRole="button" style={styles.row}>
            <View style={styles.row1}>
              <View style={[styles.icon, { backgroundColor: look.bg }]}>
                <MaterialIcons name={look.icon as React.ComponentProps<typeof MaterialIcons>['name']} size={18} color={look.fg} />
              </View>
              <Text style={styles.name}>{s.budget.categoryName}</Text>
              <Text style={styles.amount}>{`${formatRupees(s.spentPaise)} / ${formatRupees(s.budget.limitPaise)}`}</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round(Math.min(s.progress, 1) * 100)}%`, backgroundColor: bar }]} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 14, marginBottom: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { fontFamily: FONT.bold, fontSize: 18, color: '#111827' },
  all: { fontFamily: FONT.bold, fontSize: 13, color: '#2E7D32' },
  row: { backgroundColor: '#FFFFFF', borderWidth: 0.8, borderColor: '#F3F4F6', borderRadius: 12, padding: 12, marginBottom: 8 },
  row1: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, fontFamily: FONT.bold, fontSize: 14, color: '#111827' },
  amount: { fontFamily: FONT.bold, fontSize: 12, color: '#111827' },
  track: { marginTop: 8, height: 6, borderRadius: 3, backgroundColor: '#F3F4F6', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
