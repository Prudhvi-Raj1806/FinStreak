import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { usePreference } from '@/data/preferences';

/** The Flutter app's green add button, floating above the bottom bar's right edge. Hidden when Manual Entry is off in Settings. */
export function AddFab() {
  const manualEntry = usePreference('manualEntry') === 'true';
  if (!manualEntry) return null;
  return (
    <Pressable
      onPress={() => router.push('/add-transaction')}
      accessibilityRole="button"
      accessibilityLabel="Add transaction"
      style={styles.fab}
    >
      <Ionicons name="add" size={24} color="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#2E7D32',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
});
