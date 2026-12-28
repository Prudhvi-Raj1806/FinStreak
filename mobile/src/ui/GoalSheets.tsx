import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatIsoDate } from '@/domain/dates';
import { parseOptionalRupeesToPaise, parseRupeesToPaise } from '@/domain/money';
import type { Goal, GoalProgress } from '@/domain/goals';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { compactRupees } from '@/ui/GoalCard';

/** The Flutter app's goal sheets: the New/Edit goal form, and the Goal Details sheet with Edit, Delete and add-money. */
const GREEN = '#2E7D32';

export interface GoalDraft {
  name: string;
  targetPaise: number;
  savedPaise: number;
}

/** A bottom sheet over a dimmed screen. Mount it only while it is open. */
function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.grabber} />
        <Text style={styles.title}>{title}</Text>
        {children}
      </View>
    </Modal>
  );
}

/** New goal or edit goal. `savedPaise` on an edit is what the goal already has; it can only go up here. */
export function GoalFormSheet({
  goal,
  savedPaise,
  onClose,
  onSave,
}: {
  goal: Goal | null;
  savedPaise: number;
  onClose: () => void;
  onSave: (draft: GoalDraft) => string | null;
}) {
  const styles = useStyles();
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal ? String(goal.targetPaise / 100) : '');
  const [saved, setSaved] = useState(goal ? String(savedPaise / 100) : '');
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (name.trim() === '') return setError('Give the goal a name.');
    const targetPaise = parseRupeesToPaise(target.trim());
    if (targetPaise === null || targetPaise <= 0) return setError('Enter the target amount, such as 50,000.');
    const savedValue = parseOptionalRupeesToPaise(saved);
    if (savedValue === null) return setError('Enter the amount already saved as a number.');
    const problem = onSave({ name: name.trim(), targetPaise, savedPaise: savedValue });
    if (problem) setError(problem);
  }

  return (
    <Sheet title={goal ? 'Edit Goal' : 'New Goal'} onClose={onClose}>
      <Text style={styles.label}>Goal Name</Text>
      <TextInput value={name} onChangeText={setName} placeholder="e.g. iPhone 16" placeholderTextColor="#D1D5DB" style={styles.input} accessibilityLabel="Goal name" />
      <Text style={styles.label}>Target Amount (₹)</Text>
      <TextInput value={target} onChangeText={setTarget} keyboardType="decimal-pad" placeholder="0" placeholderTextColor="#D1D5DB" style={styles.input} accessibilityLabel="Target amount" />
      <Text style={styles.label}>Already Saved (₹)</Text>
      <TextInput value={saved} onChangeText={setSaved} keyboardType="decimal-pad" placeholder="0" placeholderTextColor="#D1D5DB" style={styles.input} accessibilityLabel="Already saved" />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" onPress={submit} style={styles.primary}>
        <Text style={styles.primaryText}>{goal ? 'Save Changes' : 'Add Goal'}</Text>
      </Pressable>
    </Sheet>
  );
}

/** Goal Details: the figures, add-money, Edit and Delete. */
export function GoalDetailSheet({
  goal,
  progress,
  onClose,
  onEdit,
  onDelete,
  onAddMoney,
}: {
  goal: Goal;
  progress: GoalProgress;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddMoney: (paise: number) => string | null;
}) {
  const styles = useStyles();
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  function addMoney() {
    const paise = parseRupeesToPaise(amount.trim());
    if (paise === null || paise <= 0) return setError('Enter an amount greater than zero.');
    const problem = onAddMoney(paise);
    if (problem) return setError(problem);
    setAmount('');
    setError(null);
  }

  function confirmDelete() {
    Alert.alert('Delete Goal?', `This will permanently delete "${goal.name}".`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: onDelete },
    ]);
  }

  const rows: { label: string; value: string; tone?: string }[] = [
    { label: 'Saved', value: compactRupees(progress.savedPaise), tone: colors.income },
    { label: 'Target', value: compactRupees(goal.targetPaise) },
    { label: 'Remaining', value: compactRupees(progress.remainingPaise), tone: progress.remainingPaise === 0 ? colors.textGray : colors.income },
    { label: 'Target Date', value: goal.targetDate ? formatIsoDate(goal.targetDate) : 'Not set' },
  ];

  return (
    <Sheet title="Goal Details" onClose={onClose}>
      <View style={styles.summary}>
        <View style={styles.summaryTop}>
          <View style={styles.flagCircle}>
            <Text style={styles.flagText}>⚑</Text>
          </View>
          <Text style={styles.summaryName} numberOfLines={1}>
            {goal.name}
          </Text>
          <Text style={styles.summaryPercent}>{`${progress.percentage.toFixed(1)}%`}</Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress.percentage}%` }]} />
        </View>
        {rows.map((row) => (
          <View key={row.label} style={styles.row}>
            <Text style={styles.rowLabel}>{row.label}</Text>
            <Text style={[styles.rowValue, row.tone ? { color: row.tone } : null]}>{row.value}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.label}>Add money (₹)</Text>
      <View style={styles.addRow}>
        <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" placeholderTextColor="#D1D5DB" style={[styles.input, styles.addInput]} accessibilityLabel="Amount to add" />
        <Pressable accessibilityRole="button" onPress={addMoney} style={styles.addButton}>
          <Text style={styles.addText}>Add</Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable accessibilityRole="button" onPress={onEdit} style={styles.primary}>
        <Text style={styles.primaryText}>Edit Goal</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={confirmDelete} style={styles.danger}>
        <Text style={styles.dangerText}>Delete Goal</Text>
      </Pressable>
    </Sheet>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: 20,
      paddingTop: 12,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      backgroundColor: colors.surface,
    },
    grabber: { alignSelf: 'center', width: 40, height: 4, marginBottom: 12, borderRadius: 2, backgroundColor: '#D1D5DB' },
    title: { fontFamily: FONT.bold, fontSize: 20, color: colors.textDark, marginBottom: 16 },
    label: { marginTop: 12, marginBottom: 6, fontFamily: FONT.semibold, fontSize: 13, color: colors.textGray },
    input: {
      height: 48,
      paddingHorizontal: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.background,
      fontFamily: FONT.medium,
      fontSize: 15,
      color: colors.textDark,
    },
    error: { marginTop: 10, fontFamily: FONT.semibold, fontSize: 13, color: colors.expense },
    primary: { height: 52, marginTop: 20, borderRadius: 14, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    primaryText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
    danger: { height: 52, marginTop: 10, borderRadius: 14, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center' },
    dangerText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
    summary: { padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: colors.background },
    summaryTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    flagCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E6FAF2', alignItems: 'center', justifyContent: 'center' },
    flagText: { fontSize: 18, color: GREEN },
    summaryName: { flex: 1, marginLeft: 12, fontFamily: FONT.bold, fontSize: 18, color: colors.textDark },
    summaryPercent: { fontFamily: FONT.bold, fontSize: 20, color: GREEN },
    track: { height: 8, borderRadius: 4, backgroundColor: '#E5E7EB', overflow: 'hidden', marginBottom: 12 },
    fill: { height: 8, borderRadius: 4, backgroundColor: GREEN },
    row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#E5E7EB' },
    rowLabel: { fontFamily: FONT.regular, fontSize: 14, color: colors.textLight },
    rowValue: { fontFamily: FONT.semibold, fontSize: 14, color: colors.textDark },
    addRow: { flexDirection: 'row', alignItems: 'center' },
    addInput: { flex: 1 },
    addButton: { marginLeft: 10, height: 48, paddingHorizontal: 18, borderRadius: 12, backgroundColor: GREEN, justifyContent: 'center' },
    addText: { fontFamily: FONT.bold, fontSize: 14, color: '#FFFFFF' },
  }),
);
