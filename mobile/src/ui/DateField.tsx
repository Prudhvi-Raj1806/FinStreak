import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { reportDate } from '@/domain/reportHtml';
import { CalendarSheet } from '@/ui/CalendarSheet';
import { FONT } from '@/ui/fonts';
import { colors, makeStyles } from '@/ui/theme';

/** A form field that shows a date and opens the calendar to change it. */
export function DateField({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: Date;
  max: Date;
  onChange: (date: Date) => void;
}) {
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${reportDate(value)}`} onPress={() => setOpen(true)} style={styles.field}>
        <Text style={styles.text}>{reportDate(value)}</Text>
        <Ionicons name="calendar-outline" size={18} color={colors.textGray} />
      </Pressable>
      {open ? <CalendarSheet value={value} max={max} onChange={onChange} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    field: {
      minHeight: 44,
      paddingHorizontal: 14,
      borderRadius: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.background,
    },
    text: { fontFamily: FONT.regular, fontSize: 16, color: colors.textDark },
  }),
);
