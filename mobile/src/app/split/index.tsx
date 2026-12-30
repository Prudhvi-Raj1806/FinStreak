import { BackLabel } from '@/ui/BackLabel';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { pickContact } from '../../../modules/contact-picker';
import { useLedger } from '@/data/transactions';
import { GROUP_TYPES, ME, computeNetBalances, memberName, type GroupType } from '@/domain/split';
import { formatIsoDate } from '@/domain/dates';
import { friendBalances, groupDetailsLabel } from '@/domain/splitBills';
import { formatRupees } from '@/domain/money';
import { shareInvite } from '@/files/invite';
import { SharedGroups } from '@/ui/SharedGroups';
import { DateField } from '@/ui/DateField';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

export default function SplitScreen() {
  const styles = useStyles();
  const { friends, groups, splitExpenses, settlements, addFriend, addGroup } = useLedger();

  const overall = useMemo(
    () => friendBalances(groups, splitExpenses, settlements).reduce((sum, f) => sum + f.paise, 0),
    [groups, splitExpenses, settlements],
  );

  const [friendName, setFriendName] = useState('');
  const [friendError, setFriendError] = useState<string | null>(null);

  const [inviteNote, setInviteNote] = useState<string | null>(null);

  const [creating, setCreating] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [groupError, setGroupError] = useState<string | null>(null);
  const [groupType, setGroupType] = useState<GroupType | null>(null);
  const [datesOn, setDatesOn] = useState(false);
  const [startsOn, setStartsOn] = useState(() => new Date());
  const [endsOn, setEndsOn] = useState(() => new Date());
  const maxDay = new Date(new Date().getFullYear() + 5, 11, 31);

  function saveFriend() {
    const problem = addFriend(friendName);
    if (problem) {
      setFriendError(problem);
      return;
    }
    setFriendName('');
    setFriendError(null);
  }

  async function fillFromContacts() {
    setFriendError(null);
    try {
      const contact = await pickContact();
      if (contact?.name) setFriendName(contact.name);
    } catch {
      setFriendError('Could not open your contacts. Type the name instead.');
    }
  }

  function invite() {
    setInviteNote(null);
    shareInvite()
      .then(setInviteNote)
      .catch(() => setInviteNote('Could not open the share sheet. Try again.'));
  }

  function togglePick(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    setGroupError(null);
  }

  function saveGroup() {
    if (groupName.trim() === '') return setGroupError('Give the group a name.');
    if (picked.length === 0) return setGroupError('Pick at least one person to split with.');
    if (datesOn && formatIsoDate(endsOn) < formatIsoDate(startsOn)) return setGroupError('The end date is before the start date.');
    addGroup({
      name: groupName.trim(),
      memberIds: [ME, ...picked],
      groupType: groupType ?? undefined,
      startsOn: datesOn ? startsOn : undefined,
      endsOn: datesOn ? endsOn : undefined,
    });
    setGroupName('');
    setPicked([]);
    setGroupType(null);
    setDatesOn(false);
    setGroupError(null);
    setCreating(false);
  }

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>Split bills</Text>
        <View style={{ width: 56 }} />
      </View>

      <Pressable accessibilityRole="button" onPress={() => router.push('/split/settle-up')} style={styles.overall}>
        <View style={styles.overallBody}>
          <Text style={styles.overallLabel}>Your overall balance</Text>
          <Text style={styles.overallValue}>
            {overall === 0 ? "You're all settled up!" : `${overall > 0 ? 'You are owed' : 'You owe'} ${formatRupees(Math.abs(overall))}`}
          </Text>
        </View>
        <Text style={styles.overallLink}>Settle up</Text>
      </Pressable>

      <Text style={styles.section}>Your friends</Text>
      <View style={styles.card}>
        {friends.length === 0 ? (
          <Text style={styles.empty}>No friends yet. Add friends to start splitting bills with them.</Text>
        ) : (
          friends.map((f) => (
            <Text key={f.id} style={styles.rowName}>
              {f.name}
            </Text>
          ))
        )}
        <View style={styles.addRow}>
          <TextInput
            value={friendName}
            onChangeText={(v) => {
              setFriendName(v);
              setFriendError(null);
            }}
            placeholder="Friend's name"
            placeholderTextColor={colors.textLight}
            style={[styles.input, { flex: 1 }]}
            accessibilityLabel="Friend name"
          />
          <Pressable accessibilityRole="button" style={styles.smallButton} onPress={saveFriend}>
            <Text style={styles.smallButtonText}>Add friend</Text>
          </Pressable>
        </View>
        {Platform.OS === 'android' ? (
          <Pressable accessibilityRole="button" onPress={() => void fillFromContacts()} style={styles.invite}>
            <Text style={styles.link}>Pick a name from contacts</Text>
          </Pressable>
        ) : null}
        {friendError ? <Text style={styles.error}>{friendError}</Text> : null}
        <Pressable accessibilityRole="button" onPress={invite} style={styles.invite}>
          <Text style={styles.link}>Invite friends to FinStreak</Text>
        </Pressable>
        {inviteNote ? <Text style={styles.meta}>{inviteNote}</Text> : null}
      </View>

      <View style={styles.sectionRow}>
        <Text style={styles.section}>Groups</Text>
        <Pressable accessibilityRole="button" onPress={() => setCreating((v) => !v)}>
          <Text style={styles.link}>{creating ? 'Close' : '+ New group'}</Text>
        </Pressable>
      </View>

      {creating ? (
        <View style={styles.form}>
          <Text style={styles.fieldLabel}>Group name</Text>
          <TextInput
            value={groupName}
            onChangeText={(v) => {
              setGroupName(v);
              setGroupError(null);
            }}
            placeholder="For example, Goa trip"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Group name"
          />
          <Text style={styles.fieldLabel}>Group type</Text>
          <View style={styles.chips}>
            {GROUP_TYPES.map((t) => {
              const active = groupType === t;
              return (
                <Pressable
                  key={t}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setGroupType(active ? null : t)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{t}</Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable accessibilityRole="button" onPress={() => setDatesOn((v) => !v)} style={styles.datesToggle}>
            <Text style={styles.link}>{datesOn ? 'Remove dates' : 'Add dates'}</Text>
          </Pressable>
          {datesOn ? (
            <>
              <Text style={styles.fieldLabel}>Starts</Text>
              <DateField label="Start date" value={startsOn} max={maxDay} onChange={setStartsOn} />
              <Text style={styles.fieldLabel}>Ends</Text>
              <DateField label="End date" value={endsOn} max={maxDay} onChange={setEndsOn} />
            </>
          ) : null}
          <Text style={styles.fieldLabel}>Members</Text>
          <View style={styles.chips}>
            {friends.length === 0 ? (
              <Text style={styles.empty}>Add at least one friend first.</Text>
            ) : (
              friends.map((f) => {
                const active = picked.includes(f.id);
                return (
                  <Pressable
                    key={f.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => togglePick(f.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.name}</Text>
                  </Pressable>
                );
              })
            )}
          </View>
          {groupError ? <Text style={styles.error}>{groupError}</Text> : null}
          <Pressable accessibilityRole="button" style={styles.save} onPress={saveGroup}>
            <Text style={styles.saveText}>Create group</Text>
          </Pressable>
        </View>
      ) : null}

      {groups.length === 0 ? (
        <Text style={styles.empty}>No groups yet. Create one for a trip, a flat or a dinner.</Text>
      ) : (
        <View style={styles.list}>
          {groups.map((g) => {
            const expenses = splitExpenses.filter((e) => e.groupId === g.id);
            const groupSettlements = settlements.filter((s) => s.groupId === g.id);
            const net = computeNetBalances(g.memberIds, expenses, groupSettlements)[ME] ?? 0;
            return (
              <Pressable
                key={g.id}
                accessibilityRole="button"
                onPress={() => router.push(`/split/${g.id}`)}
                style={styles.row}
              >
                <Text style={styles.rowName}>{g.name}</Text>
                {groupDetailsLabel(g) ? <Text style={styles.meta}>{groupDetailsLabel(g)}</Text> : null}
                <Text style={styles.meta}>
                  {g.memberIds.map((id) => memberName(id, friends)).join(', ')}
                </Text>
                <Text style={[styles.meta, { color: net >= 0 ? colors.income : colors.expense }]}>
                  {net === 0
                    ? 'Settled up'
                    : net > 0
                      ? `You are owed ${formatRupees(net)}`
                      : `You owe ${formatRupees(-net)}`}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
        <SharedGroups />
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    section: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginTop: 20, marginBottom: 8 },
    sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 8 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16 },
    invite: { minHeight: 44, justifyContent: 'center', marginTop: 8 },
    overall: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.accent, borderRadius: 16, padding: 16, marginTop: 8 },
    overallBody: { flex: 1, marginRight: 12 },
    overallLabel: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.85)' },
    overallValue: { marginTop: 2, fontSize: 18, fontWeight: '700', color: colors.white },
    overallLink: { fontSize: 14, fontWeight: '700', color: colors.white },
    addRow: { flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'center' },
    smallButton: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 },
    smallButtonText: { color: colors.white, fontSize: 13, fontWeight: '700' },
    form: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 12 },
    fieldLabel: { fontSize: 13, fontWeight: '700', color: colors.textGray, marginTop: 8, marginBottom: 6 },
    input: {
      fontSize: 16,
      color: colors.textDark,
      backgroundColor: colors.background,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    chipActive: { backgroundColor: colors.accent, borderColor: colors.primary },
    datesToggle: { marginTop: 10 },
    chipText: { fontSize: 12, fontWeight: '700', color: colors.chipText },
    chipTextActive: { color: colors.white },
    error: { color: colors.expense, fontSize: 13, marginTop: 10 },
    save: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
    saveText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    empty: { color: colors.textGray, fontSize: 14, marginVertical: 8 },
    list: { backgroundColor: colors.surface, borderRadius: 16, overflow: 'hidden' },
    row: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.chipBorder,
    },
    rowName: { fontSize: 15, fontWeight: '700', color: colors.textDark, paddingVertical: 4 },
    meta: { fontSize: 12, color: colors.textGray, marginTop: 2, fontWeight: '600' },
  }),
);
