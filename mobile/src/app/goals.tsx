import { BackLabel } from '@/ui/BackLabel';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { formatIsoDate, parseIsoDate } from '@/domain/dates';
import { formatRupees, parseRupeesToPaise } from '@/domain/money';
import { goalProgress } from '@/domain/goals';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

export default function GoalsScreen() {
  const styles = useStyles();
  const { goals, contributions, addGoal, removeGoal, contributeToGoal } = useLedger();

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [contributingId, setContributingId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);

  function saveGoal() {
    if (name.trim() === '') {
      setError('Give the goal a name.');
      return;
    }
    const targetPaise = parseRupeesToPaise(target);
    if (targetPaise === null) {
      setError('Enter the target amount, such as 50,000.');
      return;
    }
    let date: Date | null = null;
    if (targetDate.trim() !== '') {
      date = parseIsoDate(targetDate);
      if (date === null) {
        setError('Enter the target date as YYYY-MM-DD, or leave it empty.');
        return;
      }
    }
    addGoal({ name: name.trim(), targetPaise, targetDate: date });
    setName('');
    setTarget('');
    setTargetDate('');
    setError(null);
    setAdding(false);
  }

  function saveContribution(goalId: string) {
    const paise = parseRupeesToPaise(amount);
    if (paise === null) {
      setAmountError('Enter an amount greater than zero.');
      return;
    }
    contributeToGoal(goalId, paise, new Date());
    setAmount('');
    setAmountError(null);
    setContributingId(null);
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>My goals</Text>
        <Pressable accessibilityRole="button" onPress={() => setAdding((v) => !v)}>
          <Text style={styles.link}>{adding ? 'Close' : '+ New'}</Text>
        </Pressable>
      </View>

      {adding ? (
        <View style={styles.form}>
          <Text style={styles.fieldLabel}>Goal name</Text>
          <TextInput
            value={name}
            onChangeText={(v) => {
              setName(v);
              setError(null);
            }}
            placeholder="For example, Emergency fund"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Goal name"
          />

          <Text style={styles.fieldLabel}>Target amount (₹)</Text>
          <TextInput
            value={target}
            onChangeText={(v) => {
              setTarget(v);
              setError(null);
            }}
            keyboardType="decimal-pad"
            placeholder="50,000"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Target amount in rupees"
          />

          <Text style={styles.fieldLabel}>Target date (optional, YYYY-MM-DD)</Text>
          <TextInput
            value={targetDate}
            onChangeText={(v) => {
              setTargetDate(v);
              setError(null);
            }}
            placeholder="2027-06-30"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Target date"
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable accessibilityRole="button" style={styles.save} onPress={saveGoal}>
            <Text style={styles.saveText}>Add goal</Text>
          </Pressable>
        </View>
      ) : null}

      {goals.length === 0 ? (
        <Text style={styles.empty}>No goals yet. Set one for a trip, a gadget or an emergency fund.</Text>
      ) : (
        goals.map((g) => {
          const p = goalProgress(g, contributions);
          const open = contributingId === g.id;
          return (
            <View key={g.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.goalName}>{g.name}</Text>
                {p.milestone ? <Text style={styles.badge}>{p.milestone}</Text> : null}
              </View>
              <Text style={styles.amounts}>
                {formatRupees(p.savedPaise)} of {formatRupees(g.targetPaise)}
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${p.percentage}%` }]} />
              </View>
              <Text style={styles.meta}>
                {Math.floor(p.percentage)}% · {formatRupees(p.remainingPaise)} to go
                {g.targetDate ? ` · by ${formatIsoDate(g.targetDate)}` : ''}
              </Text>

              {open ? (
                <View style={styles.contribRow}>
                  <TextInput
                    value={amount}
                    onChangeText={(v) => {
                      setAmount(v);
                      setAmountError(null);
                    }}
                    keyboardType="decimal-pad"
                    placeholder="Amount (₹)"
                    placeholderTextColor={colors.textLight}
                    style={[styles.input, styles.contribInput]}
                    accessibilityLabel={`Amount to add to ${g.name}`}
                  />
                  <Pressable accessibilityRole="button" style={styles.smallSave} onPress={() => saveContribution(g.id)}>
                    <Text style={styles.smallSaveText}>Add</Text>
                  </Pressable>
                </View>
              ) : null}
              {open && amountError ? <Text style={styles.error}>{amountError}</Text> : null}

              <View style={styles.actions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setAmount('');
                    setAmountError(null);
                    setContributingId(open ? null : g.id);
                  }}
                >
                  <Text style={styles.primaryAction}>{open ? 'Cancel' : 'Add money'}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => removeGoal(g.id)}>
                  <Text style={styles.action}>Remove</Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 56, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    form: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 16 },
    fieldLabel: { fontSize: 13, fontWeight: '700', color: colors.textGray, marginTop: 12, marginBottom: 6 },
    input: {
      fontSize: 16,
      color: colors.textDark,
      backgroundColor: colors.background,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    error: { color: colors.expense, fontSize: 13, marginTop: 10 },
    save: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
    saveText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    empty: { textAlign: 'center', marginTop: 32, color: colors.textGray, fontSize: 14 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 12 },
    cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    goalName: { fontSize: 16, fontWeight: '800', color: colors.textDark, flex: 1 },
    badge: {
      fontSize: 11,
      fontWeight: '800',
      color: '#8A6D00',
      backgroundColor: '#FEF3C7',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
      overflow: 'hidden',
    },
    amounts: { fontSize: 13, color: colors.textGray, marginTop: 4 },
    track: { height: 8, borderRadius: 6, backgroundColor: colors.searchBg, marginTop: 10, overflow: 'hidden' },
    fill: { height: 8, borderRadius: 6, backgroundColor: colors.accent },
    meta: { fontSize: 12, color: colors.textGray, marginTop: 8, fontWeight: '600' },
    contribRow: { flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'center' },
    contribInput: { flex: 1 },
    smallSave: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16 },
    smallSaveText: { color: colors.white, fontSize: 14, fontWeight: '700' },
    actions: { flexDirection: 'row', gap: 16, marginTop: 12 },
    primaryAction: { fontSize: 13, fontWeight: '800', color: colors.primary },
    action: { fontSize: 13, fontWeight: '700', color: colors.textGray },
  }),
);
