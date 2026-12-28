import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';

/**
 * A month calendar in a bottom sheet, for choosing a transaction's date. Days
 * after `max` cannot be picked. The month can be moved back and forward.
 */
const GREEN = '#2E7D32';
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function CalendarSheet({
  value,
  max,
  onChange,
  onClose,
}: {
  value: Date;
  max: Date;
  onChange: (date: Date) => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [month, setMonth] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1));

  const year = month.getFullYear();
  const m = month.getMonth();
  const daysInMonth = new Date(year, m + 1, 0).getDate();
  const leading = (new Date(year, m, 1).getDay() + 6) % 7;
  const cells: (number | null)[] = [];
  for (let i = 0; i < leading; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  const nextMonthStart = new Date(year, m + 1, 1);
  const canGoForward = nextMonthStart <= max;

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.grabber} />
        <View style={styles.nav}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => setMonth(new Date(year, m - 1, 1))} style={styles.arrow}>
            <Ionicons name="chevron-back" size={20} color={colors.textDark} />
          </Pressable>
          <Text style={styles.title}>{`${MONTHS[m]} ${year}`}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            disabled={!canGoForward}
            onPress={() => setMonth(new Date(year, m + 1, 1))}
            style={[styles.arrow, !canGoForward && styles.disabled]}
          >
            <Ionicons name="chevron-forward" size={20} color={colors.textDark} />
          </Pressable>
        </View>
        <View style={styles.weekRow}>
          {WEEKDAYS.map((d, i) => (
            <Text key={`${d}-${i}`} style={styles.weekday}>
              {d}
            </Text>
          ))}
        </View>
        <View style={styles.grid}>
          {cells.map((day, i) => {
            if (day === null) return <View key={`blank-${i}`} style={styles.cell} />;
            const date = new Date(year, m, day);
            const selected = sameDay(date, value);
            const future = date > max;
            return (
              <Pressable
                key={`day-${day}`}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: future }}
                disabled={future}
                onPress={() => {
                  onChange(date);
                  onClose();
                }}
                style={styles.cell}
              >
                <View style={[styles.day, selected && styles.daySelected]}>
                  <Text style={[styles.dayText, selected && styles.dayTextSelected, future && styles.dayFuture]}>{day}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Modal>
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
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      backgroundColor: colors.surface,
    },
    grabber: { alignSelf: 'center', width: 40, height: 4, marginBottom: 12, borderRadius: 2, backgroundColor: '#D1D5DB' },
    nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
    arrow: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.searchBg },
    disabled: { opacity: 0.35 },
    title: { fontFamily: FONT.bold, fontSize: 17, color: colors.textDark },
    weekRow: { flexDirection: 'row', marginBottom: 6 },
    weekday: { flex: 1, textAlign: 'center', fontFamily: FONT.bold, fontSize: 11, color: colors.textLight },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    cell: { width: '14.2857%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
    day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    daySelected: { backgroundColor: GREEN },
    dayText: { fontFamily: FONT.semibold, fontSize: 14, color: colors.textDark },
    dayTextSelected: { color: '#FFFFFF' },
    dayFuture: { color: colors.faint },
  }),
);
