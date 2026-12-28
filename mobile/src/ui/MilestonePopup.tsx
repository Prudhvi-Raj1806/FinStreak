import { Confetti } from './Confetti';
import { useEffect, useState } from 'react';
import { Animated, Modal, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { groupIndian } from '@/domain/money';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';

/**
 * The Flutter app's milestone popup, shown when a goal first reaches 10, 20,
 * 50, 90 or 100 per cent, with the confetti burst from the Flutter version.
 */
const GREEN = '#2E7D32';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export interface Milestone {
  name: 'Bronze' | 'Silver' | 'Gold' | 'Diamond' | 'Trophy';
  percentage: number;
  color: string;
  bgColor: string;
  icon: IconName;
  emoji: string;
  text: string;
}

export const MILESTONES: Milestone[] = [
  { name: 'Bronze', percentage: 10, color: '#CD7F32', bgColor: '#FDF0E0', icon: 'checkmark', emoji: '🥉', text: 'Great start! Keep saving!' },
  { name: 'Silver', percentage: 20, color: '#A8A8A8', bgColor: '#F5F5F5', icon: 'checkmark', emoji: '🥈', text: 'Amazing progress! You are building great habits!' },
  { name: 'Gold', percentage: 50, color: '#D4AF37', bgColor: '#FEF9C3', icon: 'star', emoji: '⭐', text: 'You are halfway there! Keep going!' },
  { name: 'Diamond', percentage: 90, color: '#60A5FA', bgColor: '#EFF6FF', icon: 'diamond-outline', emoji: '💎', text: 'Almost there! Just a little more to go!' },
  { name: 'Trophy', percentage: 100, color: GREEN, bgColor: '#F0FDF4', icon: 'trophy', emoji: '🏆', text: 'GOAL COMPLETE! You did it! Amazing achievement!' },
];

/** The lowest milestone that a change from oldPct to newPct crosses, or null. */
export function crossedMilestone(oldPct: number, newPct: number): Milestone | null {
  return MILESTONES.find((m) => oldPct < m.percentage && newPct >= m.percentage) ?? null;
}

function rupees(paise: number): string {
  return `₹${groupIndian(String(Math.trunc(paise / 100)))}`;
}

export interface CelebrationInput {
  goalName: string;
  savedPaise: number;
  targetPaise: number;
  milestone: Milestone;
  userName: string;
}

export function MilestonePopup({ input, onClose }: { input: CelebrationInput; onClose: () => void }) {
  const styles = useStyles();
  const { milestone: m } = input;
  const pct = Math.min(Math.max((input.savedPaise / input.targetPaise) * 100, 0), 100);
  const [medal] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(medal, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true }).start();
  }, [medal]);

  function share() {
    const text =
      `I just reached the ${m.emoji} ${m.name} milestone for my ${input.goalName} goal on FinStreak! ` +
      `Saved ${rupees(input.savedPaise)} so far. #FinStreak #SavingsGoal #FinancialFreedom`;
    void Share.share({ message: text });
  }

  const ladder: Milestone[] = MILESTONES;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={[styles.top, { backgroundColor: m.bgColor }]}>
            <Confetti />
            <Animated.View style={[styles.medal, { backgroundColor: m.color, transform: [{ scale: medal }] }]}>
              <Text style={styles.medalText}>{`${m.percentage}%`}</Text>
            </Animated.View>
          </View>
          <View style={styles.body}>
            <Text style={styles.congrats}>{`Congratulations, ${input.userName}!`}</Text>
            <Text style={styles.reached}>{`${m.emoji}  You reached ${m.name.toUpperCase()} milestone!`}</Text>
            <Text style={styles.goalLine}>{`${input.goalName} · ${Math.trunc(pct)}% complete`}</Text>
            <Text style={styles.saved}>{`${rupees(input.savedPaise)} saved!`}</Text>

            <View style={styles.ladder}>
              {ladder.map((step, i) => {
                const reached = pct >= step.percentage;
                return (
                  <View key={step.name} style={styles.ladderItem}>
                    {i > 0 ? <View style={[styles.connector, { backgroundColor: reached ? GREEN : '#E5E7EB' }]} /> : null}
                    <View
                      style={[
                        styles.step,
                        {
                          backgroundColor: reached ? step.color : '#F3F4F6',
                          borderColor: reached ? step.color : '#E5E7EB',
                        },
                      ]}
                    >
                      <Ionicons name={step.icon} size={16} color={reached ? '#FFFFFF' : '#D1D5DB'} />
                    </View>
                  </View>
                );
              })}
            </View>

            <Text style={styles.motivation}>{m.text}</Text>

            <View style={styles.buttons}>
              <Pressable accessibilityRole="button" onPress={share} style={styles.share}>
                <Ionicons name="share-outline" size={16} color={GREEN} />
                <Text style={styles.shareText}>Share</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={onClose} style={styles.cont}>
                <Text style={styles.contText}>Continue</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 20,
      backgroundColor: 'rgba(0,0,0,0.6)',
    },
    card: { width: '100%', borderRadius: 24, overflow: 'hidden', backgroundColor: colors.surface },
    top: { height: 180, alignItems: 'center', justifyContent: 'center' },
    medal: {
      width: 96,
      height: 96,
      borderRadius: 48,
      borderWidth: 3.5,
      borderColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000000',
      shadowOpacity: 0.2,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 6,
    },
    medalText: { fontFamily: FONT.bold, fontSize: 24, color: '#FFFFFF' },
    body: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20 },
    congrats: { fontFamily: FONT.bold, fontSize: 20, color: colors.textDark, textAlign: 'center' },
    reached: { marginTop: 6, fontFamily: FONT.semibold, fontSize: 15, color: colors.chipText, textAlign: 'center' },
    goalLine: { marginTop: 6, fontFamily: FONT.medium, fontSize: 13, color: colors.textLight, textAlign: 'center' },
    saved: { marginTop: 4, fontFamily: FONT.bold, fontSize: 17, color: GREEN, textAlign: 'center' },
    ladder: { flexDirection: 'row', alignItems: 'center', marginTop: 20 },
    ladderItem: { flexDirection: 'row', alignItems: 'center' },
    connector: { width: 18, height: 2.5, marginHorizontal: 2 },
    step: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
    motivation: { marginTop: 14, fontFamily: FONT.medium, fontSize: 13, color: colors.textGray, textAlign: 'center' },
    buttons: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 20 },
    share: {
      flex: 1,
      height: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: GREEN,
    },
    shareText: { marginLeft: 6, fontFamily: FONT.bold, fontSize: 13, color: GREEN },
    cont: { flex: 1, marginLeft: 10, height: 44, borderRadius: 12, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    contText: { fontFamily: FONT.bold, fontSize: 13, color: '#FFFFFF' },
  }),
);
