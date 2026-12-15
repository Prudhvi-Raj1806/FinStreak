import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, makeStyles } from '@/ui/theme';

type Item =
  | {
      label: string;
      route:
        | '/accounts'
        | '/budgets'
        | '/recurring'
        | '/goals'
        | '/investments'
        | '/categories'
        | '/tags'
        | '/reports'
        | '/savings'
        | '/split'
        | '/loans'
        | '/settings';
    }
  | { label: string; route: null };

const READY: Item[] = [
  { label: 'Accounts', route: '/accounts' },
  { label: 'Budgets', route: '/budgets' },
  { label: 'Recurring payments', route: '/recurring' },
  { label: 'Goals', route: '/goals' },
  { label: 'Investments', route: '/investments' },
  { label: 'Categories', route: '/categories' },
  { label: 'Tags', route: '/tags' },
  { label: 'Reports', route: '/reports' },
  { label: 'Savings', route: '/savings' },
  { label: 'Split bills', route: '/split' },
  { label: 'Loans', route: '/loans' },
  { label: 'Settings', route: '/settings' },
];

export default function MoreScreen() {
  const styles = useStyles();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>More</Text>

      <Text style={styles.section}>Ready</Text>
      <View style={styles.list}>
        {READY.map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            onPress={() => item.route && router.push(item.route)}
            style={styles.row}
          >
            <Text style={styles.rowLabel}>{item.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
          </Pressable>
        ))}
      </View>

    </ScrollView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 56, paddingBottom: 32 },
    heading: { fontSize: 24, fontWeight: '700', color: colors.primary, marginBottom: 16 },
    section: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginTop: 16, marginBottom: 8 },
    list: { backgroundColor: colors.surface, borderRadius: 16, overflow: 'hidden' },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.chipBorder,
    },
    rowLabel: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    rowLabelMuted: { fontSize: 15, fontWeight: '600', color: colors.textLight },
    chevron: { fontSize: 20, color: colors.textGray },
  }),
);
