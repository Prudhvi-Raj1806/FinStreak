import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { formatRupees } from '@/domain/money';
import { memberName } from '@/domain/split';
import { friendBalances, type FriendBalance } from '@/domain/splitBills';
import { BackLabel } from '@/ui/BackLabel';
import { confirmAction } from '@/ui/confirm';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';

/** The user's balance with each friend over all groups, and one button to clear it. */
export default function SettleUpScreen() {
  const styles = useStyles();
  const { friends, groups, splitExpenses, settlements, recordSettlement } = useLedger();
  const balances = useMemo(() => friendBalances(groups, splitExpenses, settlements), [groups, splitExpenses, settlements]);
  const overall = balances.reduce((sum, b) => sum + b.paise, 0);
  const groupName = (id: string) => groups.find((g) => g.id === id)?.name ?? '';

  async function settle(b: FriendBalance) {
    const name = memberName(b.friendId, friends);
    const amount = formatRupees(Math.abs(b.paise));
    const what = b.paise === 0 ? 'What you owe each other cancels out.' : b.paise > 0 ? `${name} paid you ${amount}.` : `You paid ${name} ${amount}.`;
    const message = `${what} This records it in ${b.payments.map((p) => groupName(p.groupId)).join(', ')}. FinStreak does not move any money.`;
    if (!(await confirmAction(`Settle up with ${name}?`, message, 'Settle up'))) return;
    for (const p of b.payments) recordSettlement({ groupId: p.groupId, fromId: p.fromId, toId: p.toId, amountPaise: p.amountPaise });
  }

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable accessibilityRole="button" onPress={goBack}>
        <BackLabel />
      </Pressable>
      <Text style={styles.title}>Settle up</Text>

      <View style={styles.hero}>
        <Text style={styles.heroLabel}>Your overall balance</Text>
        <Text style={styles.heroValue}>
          {balances.length === 0 ? "You're all settled up!" : `${overall < 0 ? 'You owe' : 'You are owed'} ${formatRupees(Math.abs(overall))}`}
        </Text>
      </View>

      {balances.length > 0 ? (
        <View style={styles.card}>
          {balances.map((b) => (
            <View key={b.friendId} style={styles.row}>
              <View style={styles.body}>
                <Text style={styles.name}>{memberName(b.friendId, friends)}</Text>
                <Text style={[styles.meta, b.paise !== 0 && { color: b.paise > 0 ? colors.income : colors.expense }]}>
                  {b.paise === 0 ? 'Even overall' : `${b.paise > 0 ? 'owes you' : 'you owe'} ${formatRupees(Math.abs(b.paise))}`}
                </Text>
                <Text style={styles.meta}>{b.payments.map((p) => groupName(p.groupId)).join(', ')}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Settle up with ${memberName(b.friendId, friends)}`}
                onPress={() => void settle(b)}
                style={styles.button}
              >
                <Text style={styles.buttonText}>Settle up</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32 },
    title: { marginTop: 12, fontFamily: FONT.bold, fontSize: 24, color: colors.textDark },
    hero: { marginTop: 12, padding: 18, borderRadius: 18, backgroundColor: colors.accent },
    heroLabel: { fontFamily: FONT.semibold, fontSize: 12, color: 'rgba(255,255,255,0.85)' },
    heroValue: { marginTop: 4, fontFamily: FONT.bold, fontSize: 22, color: colors.white },
    card: { marginTop: 16, paddingHorizontal: 16, borderRadius: 16, backgroundColor: colors.surface },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
    body: { flex: 1 },
    name: { fontFamily: FONT.bold, fontSize: 15, color: colors.textDark },
    meta: { marginTop: 2, fontFamily: FONT.semibold, fontSize: 12, color: colors.textGray },
    button: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, justifyContent: 'center', backgroundColor: colors.accent },
    buttonText: { fontFamily: FONT.bold, fontSize: 13, color: colors.white },
  }),
);
