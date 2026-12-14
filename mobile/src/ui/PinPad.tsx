import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PIN_LENGTH } from '@/auth/pin';
import { colors, makeStyles } from '@/ui/theme';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'] as const;

/**
 * A four-digit keypad with dots. It clears itself after each complete entry and
 * calls onComplete with the digits typed.
 */
export function PinPad({ onComplete, error }: { onComplete: (pin: string) => void; error?: string | null }) {
  const styles = useStyles();
  const [value, setValue] = useState('');

  const press = (key: (typeof KEYS)[number]) => {
    if (key === '') return;
    if (key === 'back') {
      setValue((v) => v.slice(0, -1));
      return;
    }
    if (value.length >= PIN_LENGTH) return;
    const next = value + key;
    setValue(next);
    if (next.length === PIN_LENGTH) {
      setValue('');
      onComplete(next);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.dots} accessibilityLabel={`${value.length} of ${PIN_LENGTH} digits entered`}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <View key={i} style={[styles.dot, i < value.length && styles.dotFilled]} />
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : <View style={styles.errorSpace} />}
      <View style={styles.grid}>
        {KEYS.map((key, i) =>
          key === '' ? (
            <View key={i} style={styles.key} />
          ) : (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={key === 'back' ? 'Delete' : key}
              onPress={() => press(key)}
              style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
            >
              {key === 'back' ? (
                <Ionicons name="backspace-outline" size={24} color={colors.textDark} />
              ) : (
                <Text style={styles.keyText}>{key}</Text>
              )}
            </Pressable>
          ),
        )}
      </View>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    wrap: { alignItems: 'center', width: '100%', maxWidth: 320, alignSelf: 'center' },
    dots: { flexDirection: 'row', gap: 16, marginTop: 8 },
    dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: colors.textGray },
    dotFilled: { backgroundColor: colors.primary, borderColor: colors.primary },
    error: { color: colors.expense, fontSize: 13, fontWeight: '600', marginTop: 12, minHeight: 18, textAlign: 'center' },
    errorSpace: { height: 30 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', width: '100%' },
    key: { width: '33.33%', height: 72, alignItems: 'center', justifyContent: 'center' },
    keyPressed: { backgroundColor: colors.searchBg, borderRadius: 36 },
    keyText: { fontSize: 26, fontWeight: '600', color: colors.textDark },
  }),
);
