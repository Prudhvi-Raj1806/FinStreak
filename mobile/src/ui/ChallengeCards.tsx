import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useChallenges } from '@/data/challenges';
import type { Txn } from '@/domain/activity';
import {
  CHALLENGES,
  NO_SPEND_TARGET,
  noSpendProgress,
  week52Progress,
  weekAmount,
  WEEKS,
  type ChallengeId,
  type JoinedChallenge,
} from '@/domain/challenges';
import { wholeRupees } from '@/domain/money';
import { confirmAction } from '@/ui/confirm';
import { colors, makeStyles } from '@/ui/theme';

const ORDER: ChallengeId[] = ['week52', 'noSpend'];

/** The old app's savings challenges: join one, then follow its progress. */
export function ChallengeCards({ txns, now }: { txns: readonly Txn[]; now: Date }) {
  const styles = useStyles();
  const { joined, loaded, joinChallenge, restart, leave, setWeeks } = useChallenges();
  if (!loaded) return null;

  async function confirmLeave(id: ChallengeId) {
    const name = CHALLENGES[id].name;
    if (await confirmAction(`Leave ${name}?`, 'Your progress in this challenge will be removed.', 'Leave')) leave(id);
  }

  return (
    <View style={styles.list}>
      {ORDER.map((id) => {
        const mine = joined.find((c) => c.id === id);
        const { name, about } = CHALLENGES[id];
        return (
          <View key={id} style={styles.card}>
            <View style={styles.top}>
              <Text style={styles.name}>{name}</Text>
              {mine ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Leave ${name}`}
                  hitSlop={12}
                  onPress={() => void confirmLeave(id)}
                >
                  <Text style={styles.leave}>Leave</Text>
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Join ${name}`}
                  onPress={() => joinChallenge(id)}
                  style={styles.join}
                >
                  <Text style={styles.joinText}>Join +</Text>
                </Pressable>
              )}
            </View>
            {!mine ? <Text style={styles.meta}>{about}</Text> : null}
            {mine && id === 'week52' ? <Week52 challenge={mine} now={now} onChange={setWeeks} styles={styles} /> : null}
            {mine && id === 'noSpend' ? (
              <NoSpend challenge={mine} txns={txns} now={now} onRestart={() => restart(id)} styles={styles} />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function Week52({
  challenge,
  now,
  onChange,
  styles,
}: {
  challenge: JoinedChallenge;
  now: Date;
  onChange: (weeks: number[]) => void;
  styles: Styles;
}) {
  const { week, savedPaise, nextWeek, done } = week52Progress(challenge, now);
  const saved = challenge.weeksSaved;
  return (
    <>
      <Text style={styles.meta}>{`Week ${week} of ${WEEKS} · ${wholeRupees(savedPaise)} saved`}</Text>
      <Bar share={saved.length / WEEKS} styles={styles} />
      {nextWeek !== null ? (
        <Pressable accessibilityRole="button" onPress={() => onChange([...saved, nextWeek])} style={styles.action}>
          <Text style={styles.actionText}>{`I saved ${wholeRupees(weekAmount(nextWeek))} for week ${nextWeek}`}</Text>
        </Pressable>
      ) : (
        <Text style={styles.status}>
          {done ? 'Challenge complete!' : `Up to date. Next week is ${wholeRupees(weekAmount(week + 1))}.`}
        </Text>
      )}
      {saved.length > 0 ? (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => onChange(saved.slice(0, -1))} style={styles.undo}>
          <Text style={styles.leave}>{`Undo week ${saved[saved.length - 1]}`}</Text>
        </Pressable>
      ) : null}
      <Text style={styles.note}>FinStreak does not move money. Put it aside yourself, then mark the week here.</Text>
    </>
  );
}

function NoSpend({
  challenge,
  txns,
  now,
  onRestart,
  styles,
}: {
  challenge: JoinedChallenge;
  txns: readonly Txn[];
  now: Date;
  onRestart: () => void;
  styles: Styles;
}) {
  const { count, daysLeft, status } = noSpendProgress(challenge, txns, now);
  return (
    <>
      <Text style={styles.meta}>
        {`${count} of ${NO_SPEND_TARGET} days`}
        {status === 'running' ? ` · ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left` : ''}
      </Text>
      <Bar share={count / NO_SPEND_TARGET} styles={styles} />
      {status === 'running' ? (
        <Text style={styles.note}>A day counts once it is over with no expense recorded.</Text>
      ) : (
        <>
          <Text style={styles.status}>{status === 'done' ? 'Challenge complete!' : 'The 30 days are over.'}</Text>
          <Pressable accessibilityRole="button" onPress={onRestart} style={styles.action}>
            <Text style={styles.actionText}>Start again</Text>
          </Pressable>
        </>
      )}
    </>
  );
}

function Bar({ share, styles }: { share: number; styles: Styles }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.min(100, Math.round(share * 100))}%` }]} />
    </View>
  );
}

type Styles = ReturnType<typeof useStyles>;
const useStyles = makeStyles(() =>
  StyleSheet.create({
    list: { gap: 12 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16 },
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    name: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.textDark },
    join: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.accent },
    joinText: { fontSize: 13, fontWeight: '700', color: colors.white },
    leave: { fontSize: 13, fontWeight: '700', color: colors.textGray },
    meta: { marginTop: 4, fontSize: 13, lineHeight: 19, color: colors.textGray },
    note: { marginTop: 10, fontSize: 12, lineHeight: 17, color: colors.textGray },
    track: { height: 8, marginTop: 10, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.background },
    fill: { height: 8, borderRadius: 4, backgroundColor: colors.accent },
    action: {
      minHeight: 44,
      marginTop: 12,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 12,
      borderWidth: 1.4,
      borderColor: colors.primary,
    },
    actionText: { fontSize: 14, fontWeight: '700', color: colors.primary },
    status: { marginTop: 12, fontSize: 13, fontWeight: '700', color: colors.primary },
    undo: { alignSelf: 'center', marginTop: 12 },
  }),
);
