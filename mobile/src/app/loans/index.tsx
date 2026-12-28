import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useLedger } from '@/data/transactions';
import { sortLoans } from '@/domain/loans';
import { LoanCard } from '@/ui/LoanCard';
import { LoanFormSheet } from '@/ui/LoanFormSheet';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * The Flutter app's Loans screen: the title, the add button, the active loans
 * and the closed loans, each as a card with its progress and actions, and the
 * empty state with the add button.
 */
const GREEN = '#2E7D32';

export default function LoansScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { loans, addLoan } = useLedger();
  const now = useMemo(() => new Date(), []);
  const sorted = sortLoans(loans);
  const active = sorted.filter((l) => l.isActive);
  const closed = sorted.filter((l) => !l.isActive);
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>Loans</Text>
        <Pressable onPress={() => setSheetOpen(true)} accessibilityRole="button" accessibilityLabel="Add loan" style={styles.add}>
          <Ionicons name="add" size={28} color={GREEN} />
        </Pressable>
      </View>

      {sorted.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyCircle}>
            <Ionicons name="business-outline" size={48} color={GREEN} />
          </View>
          <Text style={styles.emptyTitle}>No Loans Yet</Text>
          <Text style={styles.emptyText}>{'Track home, personal, vehicle or education loans.\nMonthly reconciliation keeps your Debt Management score accurate.'}</Text>
          <Pressable accessibilityRole="button" onPress={() => setSheetOpen(true)} style={styles.emptyButton}>
            <Ionicons name="add" size={20} color="#FFFFFF" />
            <Text style={styles.emptyButtonText}>Add Your First Loan</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {active.length > 0 ? (
            <>
              <Text style={styles.section}>{`Active Loans (${active.length})`}</Text>
              {active.map((loan) => (
                <LoanCard
                  key={loan.id}
                  loan={loan}
                  now={now}
                  onOpen={() => router.push(`/loans/${loan.id}`)}
                  onReconcile={() => router.push(`/loans/${loan.id}`)}
                />
              ))}
            </>
          ) : null}
          {closed.length > 0 ? (
            <>
              <Text style={[styles.section, { marginTop: 8 }]}>{`Closed Loans (${closed.length})`}</Text>
              {closed.map((loan) => (
                <LoanCard key={loan.id} loan={loan} now={now} onOpen={() => router.push(`/loans/${loan.id}`)} />
              ))}
            </>
          ) : null}
        </ScrollView>
      )}

      {sheetOpen ? (
        <LoanFormSheet
          onClose={() => setSheetOpen(false)}
          onSave={(draft) => {
            addLoan(draft);
            setSheetOpen(false);
          }}
        />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 12 },
    back: { padding: 4, width: 40 },
    title: { fontFamily: FONT.bold, fontSize: 22, color: colors.textDark },
    add: { width: 40, alignItems: 'flex-end', padding: 4 },
    list: { padding: 16, paddingBottom: 32 },
    section: { marginBottom: 8, marginLeft: 4, fontFamily: FONT.bold, fontSize: 14, letterSpacing: 0.5, color: colors.textGray },
    empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
    emptyCircle: {
      width: 100,
      height: 100,
      borderRadius: 50,
      backgroundColor: 'rgba(46,125,50,0.1)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyTitle: { marginTop: 20, fontFamily: FONT.bold, fontSize: 20, color: colors.textDark },
    emptyText: { marginTop: 8, fontFamily: FONT.regular, fontSize: 14, lineHeight: 21, color: colors.textGray, textAlign: 'center' },
    emptyButton: {
      marginTop: 24,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 24,
      paddingVertical: 14,
      borderRadius: 14,
      backgroundColor: GREEN,
    },
    emptyButtonText: { marginLeft: 6, fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
  }),
);
