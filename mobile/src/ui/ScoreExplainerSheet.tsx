import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { CATEGORY_INFO, CATEGORY_ORDER, type FinScoreCategory } from '@/domain/finscore';
import { FONT } from '@/ui/fonts';

/**
 * The score explainer behind the FinScore ring on Home: the score, what it is
 * built from, and the points each part can earn. Matches the ten parts the
 * Expo FinScore model uses; the full breakdown is one tap away.
 */
const BODY: Record<FinScoreCategory, string> = {
  incomeStability: 'Steady income over recent months.',
  savingsDiscipline: 'How much of your income you keep.',
  expenseDiscipline: 'Spending within what you earn.',
  budgetDiscipline: 'Staying inside your monthly budgets.',
  debtManagement: 'EMIs as a share of your income.',
  emergencyFund: 'Savings that cover months of expenses.',
  investmentHabit: 'Investing regularly, such as SIPs and holdings.',
  finstreakConsistency: 'Days you reconcile in a row.',
  financialGoals: 'Progress on the goals you have set.',
  financialLearning: 'Not available yet. Lessons are not in the app.',
};

export function ScoreExplainerSheet({
  visible,
  score,
  onClose,
  onSeeBreakdown,
}: {
  visible: boolean;
  score: number;
  onClose: () => void;
  onSeeBreakdown: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close score explainer" />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <Text style={styles.title}>{`Your health score: ${score} / 100`}</Text>
        <Text style={styles.sub}>Calculated from your own activity. It updates as you add transactions and goals.</Text>
        {CATEGORY_ORDER.map((c) => {
          const info = CATEGORY_INFO[c];
          return (
            <View key={c} style={styles.row}>
              <View style={styles.chip}>
                <Text style={styles.chipText}>{`${info.foundation + info.performance} pts`}</Text>
              </View>
              <View style={styles.body}>
                <Text style={styles.rowTitle}>{info.title}</Text>
                <Text style={styles.rowBody}>{BODY[c]}</Text>
              </View>
            </View>
          );
        })}
        <Pressable onPress={onSeeBreakdown} accessibilityRole="link" style={styles.more}>
          <Text style={styles.moreText}>See full breakdown</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#D1D5DB', marginBottom: 16 },
  title: { fontFamily: FONT.bold, fontSize: 20, color: '#111827' },
  sub: { fontFamily: FONT.regular, fontSize: 13, color: '#6B7280', marginTop: 6, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12 },
  chip: { backgroundColor: '#EAF5E4', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { fontFamily: FONT.bold, fontSize: 11, color: '#2E7D32' },
  body: { flex: 1 },
  rowTitle: { fontFamily: FONT.bold, fontSize: 14, color: '#111827' },
  rowBody: { fontFamily: FONT.regular, fontSize: 12.5, color: '#6B7280' },
  more: { alignSelf: 'center', marginTop: 4, paddingVertical: 8 },
  moreText: { fontFamily: FONT.bold, fontSize: 14, color: '#2E7D32' },
});
