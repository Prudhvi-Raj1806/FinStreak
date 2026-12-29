import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatRupees } from '@/domain/money';
import type { StoredBill } from '@/domain/recurring';
import { FONT } from '@/ui/fonts';

/**
 * The Flutter app's notifications sheet, behind the bell: the bills due soon
 * or overdue, or "No new notifications" when there are none. Opening it from
 * the bell replaces the old jump straight to Recurring payments.
 */
export function NotificationsSheet({
  visible,
  bills,
  onClose,
}: {
  visible: boolean;
  bills: StoredBill[];
  onClose: () => void;
}) {
  const total = bills.reduce((sum, b) => sum + b.amountPaise, 0);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close notifications" />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <Text style={styles.title}>Notifications</Text>
        {bills.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="notifications-outline" size={40} color="#D1D5DB" />
            <Text style={styles.emptyText}>No new notifications</Text>
          </View>
        ) : (
          <View style={styles.card}>
            <Ionicons name="repeat-outline" size={20} color="#D32F2F" />
            <Text style={styles.cardText}>
              {`${bills.length} bill${bills.length === 1 ? '' : 's'} due soon · ${formatRupees(total)}`}
            </Text>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#D1D5DB', marginBottom: 16 },
  title: { fontFamily: FONT.bold, fontSize: 20, color: '#111827', marginBottom: 16 },
  empty: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  emptyText: { fontFamily: FONT.bold, fontSize: 14, color: '#6B7280' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: '#FEF0EE' },
  cardText: { flex: 1, fontFamily: FONT.bold, fontSize: 13, color: '#111827' },
});
