import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { formatRupees } from '@/domain/money';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/** The Flutter app's Balance Mismatch screen: the expected, actual and difference, and what to do next. */
const GREEN = '#2E7D32';

export default function ReconcileMismatchScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { expected, actual } = useLocalSearchParams<{ expected: string; actual: string }>();
  const expectedPaise = Number(expected ?? 0);
  const actualPaise = Number(actual ?? 0);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.textDark} />
        </Pressable>
        <Text style={styles.headerTitle}>Balance Mismatch</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.warnCircle}>
          <Text style={styles.warnEmoji}>⚠️</Text>
        </View>
        <Text style={styles.title}>{"Something doesn't add up!"}</Text>
        <Text style={styles.lead}>{'Your actual balance is off from what we expected.\nFind the missing or extra transaction to fix it.'}</Text>

        <View style={styles.card}>
          <Row label="Expected Balance" value={formatRupees(expectedPaise)} muted styles={styles} />
          <Row label="Actual Balance" value={formatRupees(actualPaise)} styles={styles} />
          <View style={styles.divider} />
          <Row label="Difference" value={formatRupees(Math.abs(actualPaise - expectedPaise))} bold styles={styles} />
        </View>

        <Text style={styles.question}>What would you like to do?</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/activity')} style={styles.outlined}>
          <Ionicons name="receipt-outline" size={20} color={GREEN} />
          <Text style={styles.outlinedText}>Review Transactions</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/add-transaction')} style={styles.filled}>
          <Ionicons name="add-circle-outline" size={20} color="#FFFFFF" />
          <Text style={styles.filledText}>Add Missing Transaction</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={goBack} style={styles.later}>
          <Text style={styles.laterText}>Reconcile Later</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function Row({ label, value, muted, bold, styles }: { label: string; value: string; muted?: boolean; bold?: boolean; styles: Styles }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, bold && styles.rowLabelBold]}>{label}</Text>
      <Text style={[styles.rowValue, muted && styles.rowMuted, bold && styles.rowValueBold]}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12 },
    back: { padding: 4, marginRight: 4 },
    headerTitle: { fontFamily: FONT.bold, fontSize: 17, color: GREEN },
    content: { padding: 20, paddingBottom: 32 },
    warnCircle: {
      alignSelf: 'center',
      width: 96,
      height: 96,
      borderRadius: 48,
      backgroundColor: '#FEF3C7',
      alignItems: 'center',
      justifyContent: 'center',
    },
    warnEmoji: { fontSize: 44 },
    title: { marginTop: 16, textAlign: 'center', fontFamily: FONT.bold, fontSize: 20, color: colors.textDark },
    lead: { marginTop: 8, marginBottom: 18, textAlign: 'center', fontFamily: FONT.regular, fontSize: 13, lineHeight: 20, color: colors.textGray },
    card: {
      padding: 18,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.mintBorder,
      backgroundColor: colors.surface,
    },
    row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
    rowLabel: { fontFamily: FONT.medium, fontSize: 14, color: colors.chipText },
    rowLabelBold: { fontFamily: FONT.bold },
    rowValue: { fontFamily: FONT.semibold, fontSize: 14, color: colors.textDark },
    rowMuted: { color: colors.textGray },
    rowValueBold: { fontFamily: FONT.bold, fontSize: 16 },
    divider: { height: 1, marginVertical: 8, backgroundColor: colors.track },
    question: { marginTop: 22, marginBottom: 12, fontFamily: FONT.bold, fontSize: 15, color: colors.textDark },
    outlined: {
      height: 52,
      marginBottom: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      borderWidth: 1.4,
      borderColor: GREEN,
    },
    outlinedText: { marginLeft: 8, fontFamily: FONT.bold, fontSize: 15, color: GREEN },
    filled: {
      height: 52,
      marginBottom: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: GREEN,
    },
    filledText: { marginLeft: 8, fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
    later: { alignItems: 'center', paddingVertical: 12 },
    laterText: { fontFamily: FONT.bold, fontSize: 15, color: '#6B7280' },
  }),
);

type Styles = ReturnType<typeof useStyles>;
