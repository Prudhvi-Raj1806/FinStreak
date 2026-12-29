import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '@/ui/fonts';
import { usePinLock } from '@/auth/PinLock';
import { PinPad } from '@/ui/PinPad';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

type Mode = 'menu' | 'set' | 'change' | 'off';
type Step = 'current' | 'new' | 'confirm';

/** Set, change or turn off the PIN lock. */
export default function PinScreen() {
  const styles = useStyles();
  const pin = usePinLock();
  const [mode, setMode] = useState<Mode>('menu');
  const [step, setStep] = useState<Step>('new');
  const [first, setFirst] = useState('');
  const [current, setCurrent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const start = (next: Mode) => {
    setError(null);
    setDone(null);
    setFirst('');
    setCurrent('');
    setMode(next);
    setStep(next === 'set' ? 'new' : 'current');
  };

  const onDigits = async (digits: string) => {
    setError(null);
    if (mode === 'set') {
      if (step === 'new') {
        setFirst(digits);
        setStep('confirm');
        return;
      }
      if (digits !== first) {
        setError("The PINs don't match. Try again.");
        setStep('new');
        return;
      }
      await pin.setPin(digits);
      setDone('PIN lock is on.');
      setMode('menu');
      return;
    }
    if (mode === 'change') {
      if (step === 'current') {
        if (!(await pin.verifyPin(digits))) {
          setError('Wrong PIN. Try again.');
          return;
        }
        setCurrent(digits);
        setStep('new');
        return;
      }
      if (step === 'new') {
        setFirst(digits);
        setStep('confirm');
        return;
      }
      if (digits !== first) {
        setError("The PINs don't match. Try again.");
        setStep('new');
        return;
      }
      await pin.changePin(current, first);
      setDone('PIN changed.');
      setMode('menu');
      return;
    }
    if (mode === 'off') {
      if (!(await pin.removePin(digits))) {
        setError('Wrong PIN. Try again.');
        return;
      }
      setDone('PIN lock is off.');
      setMode('menu');
    }
  };

  const title =
    mode === 'menu'
      ? 'Reset PIN'
      : mode === 'set'
        ? step === 'new'
          ? 'Set a new PIN'
          : 'Confirm new PIN'
        : mode === 'change'
          ? step === 'current'
            ? 'Enter your current PIN'
            : step === 'new'
              ? 'Set a new PIN'
              : 'Confirm new PIN'
          : 'Enter your PIN to turn it off';

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => goBack()} style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.textDark} />
        </Pressable>
        <Text style={styles.headerTitle}>Reset PIN</Text>
      </View>
      <Text style={styles.title}>{title}</Text>

      {mode === 'menu' ? (
        <View style={styles.card}>
          <Text style={styles.meta}>
            {pin.hasPin
              ? 'The app asks for your PIN when it opens and after it has been in the background.'
              : 'Lock the app with a 4-digit PIN. You will need it each time you open the app.'}
          </Text>
          {done ? <Text style={styles.done}>{done}</Text> : null}
          {pin.hasPin ? (
            <>
              <Pressable accessibilityRole="button" style={styles.primary} onPress={() => start('change')}>
                <Text style={styles.primaryText}>Reset PIN</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.outline} onPress={() => start('off')}>
                <Text style={styles.outlineText}>Turn off PIN lock</Text>
              </Pressable>
            </>
          ) : (
            <Pressable accessibilityRole="button" style={styles.primary} onPress={() => start('set')}>
              <Text style={styles.primaryText}>Set a PIN</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <View style={styles.card}>
          <PinPad error={error} onComplete={(digits) => void onDigits(digits)} />
          <Pressable accessibilityRole="button" style={styles.cancel} onPress={() => start('menu')}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      )}
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32, gap: 12 },
    header: { flexDirection: 'row', alignItems: 'center' },
    back: { padding: 4, marginRight: 4 },
    headerTitle: { fontFamily: FONT.bold, fontSize: 17, color: colors.primary },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    title: { fontSize: 22, fontWeight: '700', color: colors.textDark, marginBottom: 4 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 12 },
    meta: { fontSize: 13, color: colors.textGray, lineHeight: 19 },
    done: { fontSize: 13, color: colors.primary, fontWeight: '700' },
    primary: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
    primaryText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    outline: { borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.expense },
    outlineText: { color: colors.expense, fontSize: 15, fontWeight: '700' },
    cancel: { alignItems: 'center', paddingVertical: 10 },
    cancelText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  }),
);
