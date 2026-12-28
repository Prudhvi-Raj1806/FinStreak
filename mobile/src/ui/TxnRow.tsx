import { StyleSheet, Text, View } from 'react-native';
import { formatRupees } from '@/domain/money';
import { isMoneyIn, type Txn } from '@/domain/activity';
import { colors, makeStyles } from './theme';

function dayLabel(d: Date): string {
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function TxnRow({ txn }: { txn: Txn }) {
  const styles = useStyles();
  const isIncome = isMoneyIn(txn);
  return (
    <View style={styles.row}>
      <View style={styles.left}>
        <Text style={styles.payee} numberOfLines={1}>
          {txn.payee || txn.category}
        </Text>
        <Text style={styles.meta}>
          {txn.category} · {dayLabel(txn.occurredOn)}
        </Text>
      </View>
      <Text style={[styles.amount, { color: isIncome ? colors.income : colors.expense }]}>
        {formatRupees(txn.amountPaise, isIncome)}
      </Text>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.chipBorder,
    },
    left: { flex: 1, paddingRight: 12 },
    payee: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    meta: { fontSize: 12, color: colors.textGray, marginTop: 2 },
    amount: { fontSize: 15, fontWeight: '800' },
  }),
);
