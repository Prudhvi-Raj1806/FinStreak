import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatRupees } from '@/domain/money';
import { LOAN_TYPE_LABEL, loanProgress, reconciledThisMonth, type Loan, type LoanType } from '@/domain/loans';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';

/** A loan in the Loans list: the type, outstanding and EMI, the progress bar, and the actions. */
const TYPE_LOOK: Record<LoanType, { color: string; icon: React.ComponentProps<typeof Ionicons>['name'] }> = {
  home: { color: '#3B82F6', icon: 'home' },
  personal: { color: '#8B5CF6', icon: 'person' },
  vehicle: { color: '#F59E0B', icon: 'car' },
  education: { color: '#10B981', icon: 'school' },
  credit_card: { color: '#EF4444', icon: 'card' },
};

/** Amounts without paise, Indian grouping, as the Flutter loan card shows them. */
function wholeRupees(paise: number): string {
  return formatRupees(paise).replace(/\.\d{2}$/, '');
}

export function LoanCard({
  loan,
  now,
  onOpen,
  onReconcile,
}: {
  loan: Loan;
  now: Date;
  onOpen: () => void;
  onReconcile?: () => void;
}) {
  const styles = useStyles();
  const closed = !loan.isActive;
  const look = TYPE_LOOK[loan.type];
  const paid = Math.round(loanProgress(loan) * 100);
  const reconciled = reconciledThisMonth(loan, now);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onOpen}
      style={[styles.card, closed && styles.cardClosed]}
    >
      <View style={styles.head}>
        <View style={[styles.typeIcon, { backgroundColor: `${look.color}26` }]}>
          <Ionicons name={look.icon} size={22} color={look.color} />
        </View>
        <View style={styles.headBody}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, closed && styles.nameClosed]} numberOfLines={1}>
              {loan.name}
            </Text>
            {closed ? (
              <View style={styles.closedPill}>
                <Text style={styles.closedText}>CLOSED</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.type}>{LOAN_TYPE_LABEL[loan.type]}</Text>
        </View>
        <View style={styles.amounts}>
          <Text style={[styles.outstanding, closed && styles.nameClosed]}>{wholeRupees(loan.outstandingPaise)}</Text>
          <Text style={styles.emi}>{`EMI: ${wholeRupees(loan.emiPaise)}`}</Text>
        </View>
      </View>

      <View style={styles.progressWrap}>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.min(Math.max(paid, 0), 100)}%`, backgroundColor: look.color }]} />
        </View>
        <View style={styles.progressRow}>
          <Text style={styles.progressText}>{`${paid}% paid off`}</Text>
          <Text style={styles.progressText}>{`${loan.remainingMonths} months left`}</Text>
        </View>
      </View>

      <View style={styles.divider} />
      <View style={styles.actions}>
        <ActionButton icon="receipt" label="Statement" onPress={onOpen} styles={styles} />
        {!closed && onReconcile ? (
          reconciled ? (
            <ActionButton icon="checkmark-circle" label="Reconciled" onPress={onReconcile} styles={styles} />
          ) : (
            <ActionButton icon="sync" label="Reconcile" onPress={onReconcile} styles={styles} primary />
          )
        ) : null}
        <View style={styles.spacer} />
        <ActionButton icon="create" label="Edit" onPress={onOpen} styles={styles} />
      </View>
    </Pressable>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
  styles,
  primary,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  styles: Styles;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.action, primary ? styles.actionPrimary : styles.actionIdle]}
    >
      <Ionicons name={icon} size={16} color={primary ? '#FFFFFF' : colors.chipText} />
      <Text style={[styles.actionText, primary && styles.actionTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    card: {
      marginBottom: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
      shadowColor: '#000000',
      shadowOpacity: 0.05,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
    cardClosed: { backgroundColor: colors.surface },
    head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
    typeIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    headBody: { flex: 1, marginLeft: 12 },
    nameRow: { flexDirection: 'row', alignItems: 'center' },
    name: { flexShrink: 1, fontFamily: FONT.bold, fontSize: 15, color: colors.textDark },
    nameClosed: { color: colors.textGray },
    closedPill: { marginLeft: 8, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, backgroundColor: 'rgba(107,114,128,0.12)' },
    closedText: { fontFamily: FONT.bold, fontSize: 9, color: colors.textGray },
    type: { marginTop: 2, fontFamily: FONT.regular, fontSize: 12, color: colors.textLight },
    amounts: { alignItems: 'flex-end', marginLeft: 8 },
    outstanding: { fontFamily: FONT.bold, fontSize: 16, color: colors.textDark },
    emi: { marginTop: 2, fontFamily: FONT.regular, fontSize: 11, color: colors.textLight },
    progressWrap: { paddingHorizontal: 16, marginTop: 4 },
    track: { height: 6, borderRadius: 4, backgroundColor: colors.chipBorder, overflow: 'hidden' },
    fill: { height: 6, borderRadius: 4 },
    progressRow: { marginTop: 6, flexDirection: 'row', justifyContent: 'space-between' },
    progressText: { fontFamily: FONT.semibold, fontSize: 11, color: colors.textGray },
    divider: { marginTop: 12, height: 1, backgroundColor: colors.chipBorder },
    actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
    spacer: { flex: 1 },
    action: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginRight: 8,
      borderRadius: 10,
      borderWidth: 1,
    },
    actionIdle: { borderColor: colors.chipBorder, backgroundColor: colors.background },
    actionPrimary: { borderColor: colors.primary, backgroundColor: colors.primary },
    actionText: { marginLeft: 6, fontFamily: FONT.bold, fontSize: 12, color: colors.chipText },
    actionTextPrimary: { color: '#FFFFFF' },
  }),
);

type Styles = ReturnType<typeof useStyles>;
