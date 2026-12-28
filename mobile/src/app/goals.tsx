import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSession } from '@/auth/session';
import { useLedger } from '@/data/transactions';
import { goalProgress, type Goal } from '@/domain/goals';
import { usePremium } from '@/premium/usePremium';
import { GoalCard } from '@/ui/GoalCard';
import { GoalDetailSheet, GoalFormSheet, type GoalDraft } from '@/ui/GoalSheets';
import { MilestonePopup, crossedMilestone, type CelebrationInput } from '@/ui/MilestonePopup';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * The Flutter app's Goals screen: "My Goals" with New Goal, a premium banner for
 * free users, the goal cards, the Goal Reminders switch, and the sheets for new,
 * edit and details. A goal that crosses a milestone shows the celebration.
 */
const GREEN = '#2E7D32';
const REMINDERS_KEY = 'goal_reminders';

type Sheet = { kind: 'new' } | { kind: 'edit'; id: string } | { kind: 'detail'; id: string } | null;

export default function GoalsScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const premium = usePremium() === true;
  const { goals, contributions, addGoal, updateGoal, removeGoal, contributeToGoal } = useLedger();

  const [reminders, setReminders] = useState(true);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [celebrate, setCelebrate] = useState<CelebrationInput | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // The reminder switch is saved on this device and is on by default.
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(REMINDERS_KEY).then((value) => {
      if (alive && value !== null) setReminders(value === 'true');
    });
    return () => {
      alive = false;
    };
  }, []);

  function setRemindersOn(value: boolean) {
    setReminders(value);
    void AsyncStorage.setItem(REMINDERS_KEY, String(value));
  }

  const userName = session.displayName?.trim().split(/\s+/)[0] ?? 'there';

  function celebrateIfCrossed(name: string, beforePaise: number, afterPaise: number, targetPaise: number) {
    const milestone = crossedMilestone((beforePaise / targetPaise) * 100, (afterPaise / targetPaise) * 100);
    if (milestone) {
      setCelebrate({ goalName: name, savedPaise: afterPaise, targetPaise, milestone, userName });
    }
  }

  function saveForm(draft: GoalDraft, editingId: string | null): string | null {
    const now = new Date();
    if (editingId) {
      const goal = goals.find((g) => g.id === editingId);
      if (!goal) return null;
      const before = goalProgress(goal, contributions).savedPaise;
      if (draft.savedPaise < before) {
        return 'Savings can only go up here. Use Add money on the goal to add to it.';
      }
      updateGoal(editingId, { name: draft.name, targetPaise: draft.targetPaise, targetDate: goal.targetDate });
      if (draft.savedPaise > before) contributeToGoal(editingId, draft.savedPaise - before, now);
      celebrateIfCrossed(draft.name, before, draft.savedPaise, draft.targetPaise);
    } else {
      const id = addGoal({ name: draft.name, targetPaise: draft.targetPaise, targetDate: null });
      if (draft.savedPaise > 0) contributeToGoal(id, draft.savedPaise, now);
      celebrateIfCrossed(draft.name, 0, draft.savedPaise, draft.targetPaise);
    }
    setSheet(null);
    return null;
  }

  function addMoney(goal: Goal, paise: number): string | null {
    const before = goalProgress(goal, contributions).savedPaise;
    contributeToGoal(goal.id, paise, new Date());
    celebrateIfCrossed(goal.name, before, before + paise, goal.targetPaise);
    return null;
  }

  const detailGoal = sheet && sheet.kind === 'detail' ? goals.find((g) => g.id === sheet.id) : undefined;
  const editGoal = sheet && sheet.kind === 'edit' ? goals.find((g) => g.id === sheet.id) : undefined;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
            <Ionicons name="chevron-back" size={22} color={colors.textDark} />
          </Pressable>
          <Text style={styles.heading}>My Goals</Text>
        </View>
        <Pressable onPress={() => setSheet({ kind: 'new' })} accessibilityRole="button" style={styles.newButton}>
          <Ionicons name="add" size={16} color="#FFFFFF" />
          <Text style={styles.newText}>New Goal</Text>
        </Pressable>
      </View>

      {!premium ? (
        <View style={styles.banner}>
          <Ionicons name="sparkles" size={18} color="#92400E" />
          <Text style={styles.bannerText}>Upgrade to Premium for AI tips on every goal</Text>
        </View>
      ) : null}

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      <View style={styles.list}>
        {goals.map((goal) => (
          <Pressable key={goal.id} accessibilityRole="button" onPress={() => setSheet({ kind: 'detail', id: goal.id })}>
            <GoalCard name={goal.name} targetPaise={goal.targetPaise} progress={goalProgress(goal, contributions)} premium={premium} />
          </Pressable>
        ))}
      </View>

      <View style={styles.reminders}>
        <Ionicons name="notifications-outline" size={22} color={GREEN} />
        <View style={styles.remindersBody}>
          <Text style={styles.remindersTitle}>Goal Reminders</Text>
          <Text style={styles.remindersSub}>Get notified about your savings progress</Text>
        </View>
        <Switch value={reminders} onValueChange={setRemindersOn} trackColor={{ false: '#E5E7EB', true: GREEN }} thumbColor="#FFFFFF" />
      </View>

      {sheet?.kind === 'new' ? (
        <GoalFormSheet goal={null} savedPaise={0} onClose={() => setSheet(null)} onSave={(d) => saveForm(d, null)} />
      ) : null}
      {sheet?.kind === 'edit' && editGoal ? (
        <GoalFormSheet
          goal={editGoal}
          savedPaise={goalProgress(editGoal, contributions).savedPaise}
          onClose={() => setSheet({ kind: 'detail', id: editGoal.id })}
          onSave={(d) => saveForm(d, editGoal.id)}
        />
      ) : null}
      {sheet?.kind === 'detail' && detailGoal ? (
        <GoalDetailSheet
          goal={detailGoal}
          progress={goalProgress(detailGoal, contributions)}
          onClose={() => setSheet(null)}
          onEdit={() => setSheet({ kind: 'edit', id: detailGoal.id })}
          onDelete={() => {
            removeGoal(detailGoal.id);
            setSheet(null);
            setNotice('Goal deleted');
          }}
          onAddMoney={(paise) => addMoney(detailGoal, paise)}
        />
      ) : null}
      {celebrate ? <MilestonePopup input={celebrate} onClose={() => setCelebrate(null)} /> : null}
    </ScrollView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: 20, paddingBottom: 32 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    titleRow: { flexDirection: 'row', alignItems: 'center' },
    back: { padding: 4, marginRight: 4 },
    heading: { fontFamily: FONT.bold, fontSize: 24, color: colors.textDark },
    newButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: colors.primary,
    },
    newText: { marginLeft: 4, fontFamily: FONT.bold, fontSize: 13, color: '#FFFFFF' },
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 16,
      padding: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#D4AF37',
      backgroundColor: '#FEF3C7',
    },
    bannerText: { marginLeft: 10, flex: 1, fontFamily: FONT.bold, fontSize: 12, color: '#92400E' },
    notice: { marginTop: 12, fontFamily: FONT.semibold, fontSize: 13, color: colors.expense },
    list: { marginTop: 16 },
    reminders: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 8,
      marginBottom: 32,
      padding: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    remindersBody: { flex: 1, marginLeft: 12 },
    remindersTitle: { fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
    remindersSub: { fontFamily: FONT.semibold, fontSize: 11, color: colors.textLight, marginTop: 2 },
  }),
);
