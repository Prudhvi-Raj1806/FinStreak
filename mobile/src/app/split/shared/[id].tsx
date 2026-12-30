import { BackLabel } from '@/ui/BackLabel';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSession } from '@/auth/session';
import { getShared, leaveShared, type SharedSnapshot } from '@/data/sharedSplit';
import { formatRupees } from '@/domain/money';
import { reportDate } from '@/domain/reportHtml';
import { confirmAction } from '@/ui/confirm';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

/** A group a friend shared with the user. Read-only: only the owner can change it. */
export default function SharedGroupScreen() {
  const styles = useStyles();
  const session = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [group, setGroup] = useState<SharedSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const token = await session.getIdToken();
        if (!token) throw new Error('Sign in again, then try again.');
        const found = await getShared(token, id);
        if (live) setGroup(found);
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : 'Could not open this group.');
      }
    })();
    return () => {
      live = false;
    };
  }, [id, session]);

  async function leave() {
    const ok = await confirmAction('Leave this group?', 'It will be removed from your list. The owner keeps it.', 'Leave');
    if (!ok) return;
    try {
      const token = await session.getIdToken();
      if (!token) throw new Error('Sign in again, then try again.');
      await leaveShared(token, id);
      goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not leave this group.');
    }
  }

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>{group?.groupName ?? 'Shared group'}</Text>
        <View style={{ width: 56 }} />
      </View>

      {group ? (
        <>
          <Text style={styles.notice}>Shared by {group.ownerLabel}. You can read this group, but only {group.ownerLabel} can change it.</Text>

          <Text style={styles.section}>Expenses</Text>
          <View style={styles.card}>
            {group.expenses.length === 0 ? (
              <Text style={styles.empty}>No expenses yet.</Text>
            ) : (
              group.expenses.map((e) => (
                <View key={e.id} style={styles.row}>
                  <View style={styles.body}>
                    <Text style={styles.name}>{e.description}</Text>
                    <Text style={styles.meta}>
                      {reportDate(new Date(e.spentOn))} · paid by {e.paidBy} · shared with {e.sharedWith.join(', ')}
                    </Text>
                  </View>
                  <Text style={styles.amount}>{formatRupees(e.amountPaise)}</Text>
                </View>
              ))
            )}
          </View>

          <Text style={styles.section}>Settled up</Text>
          <View style={styles.card}>
            {group.settlements.length === 0 ? (
              <Text style={styles.empty}>Nothing settled yet.</Text>
            ) : (
              group.settlements.map((s) => (
                <View key={s.id} style={styles.row}>
                  <View style={styles.body}>
                    <Text style={styles.name}>{s.from} paid {s.to}</Text>
                    <Text style={styles.meta}>{reportDate(new Date(s.settledOn))}</Text>
                  </View>
                  <Text style={styles.amount}>{formatRupees(s.amountPaise)}</Text>
                </View>
              ))
            )}
          </View>

          <Pressable accessibilityRole="button" onPress={() => void leave()} style={styles.leave}>
            <Text style={styles.leaveText}>Leave this group</Text>
          </Pressable>
        </>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
    notice: { fontSize: 13, lineHeight: 18, color: colors.textGray },
    section: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginTop: 20, marginBottom: 8 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16 },
    empty: { color: colors.textGray, fontSize: 14 },
    row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
    body: { flex: 1, paddingRight: 8 },
    name: { fontSize: 14, fontWeight: '600', color: colors.textDark },
    meta: { marginTop: 2, fontSize: 12, color: colors.textGray },
    amount: { fontSize: 14, fontWeight: '700', color: colors.textDark },
    leave: { marginTop: 24, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
    leaveText: { fontSize: 14, fontWeight: '700', color: colors.expense },
    error: { marginTop: 10, fontSize: 13, fontWeight: '600', color: colors.expense },
  }),
);
