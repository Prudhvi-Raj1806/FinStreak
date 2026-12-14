import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useResetLedger } from '@/data/reset';
import { useSession } from '@/auth/session';
import { useSyncApi } from '@/sync/SyncProvider';
import { describeSync } from '@/sync/status';
import { colors } from '@/ui/theme';

/** Features in the Flutter app's settings that the rewrite does not have yet. */
const NOT_YET: { section: string; items: string[] }[] = [
  { section: 'Account', items: ['Profile'] },
  { section: 'Security', items: ['Reset PIN', 'Biometric unlock'] },
  { section: 'Input method', items: ['SMS parsing', 'Email parsing', 'PDF statement'] },
  { section: 'Bank sync', items: ['Connect a bank'] },
  { section: 'AI preferences', items: ['AI alert frequency'] },
  { section: 'Notifications', items: ['Push notifications', 'WhatsApp notifications'] },
  { section: 'Appearance', items: ['Dark mode'] },
  { section: 'Premium', items: ['Upgrade'] },
];

export default function SettingsScreen() {
  const resetLedger = useResetLedger();
  const session = useSession();
  const sync = useSyncApi();
  const [confirming, setConfirming] = useState(false);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => router.back()}>
          <Text style={styles.link}>‹ Back</Text>
        </Pressable>
        <Text style={styles.title}>Settings</Text>
        <View style={{ width: 56 }} />
      </View>

      <Text style={styles.section}>Sync</Text>
      <View style={styles.card}>
        <Text style={styles.rowName}>{describeSync(sync.state, sync.lastSyncedAt, sync.error, new Date())}</Text>
        <Text style={styles.meta}>
          {sync.persistent
            ? 'Your data is kept on this phone, so it is still here after a restart.'
            : 'Your data is kept in memory only. It clears when the app closes.'}
        </Text>
        {sync.state !== 'off' ? (
          <Pressable
            accessibilityRole="button"
            disabled={sync.state === 'syncing'}
            style={[styles.eraseOutline, sync.state === 'syncing' && styles.disabled]}
            onPress={() => void sync.syncNow()}
          >
            <Text style={styles.eraseOutlineText}>Sync now</Text>
          </Pressable>
        ) : null}
      </View>

      <Text style={styles.section}>Account</Text>
      <View style={styles.card}>
        <Text style={styles.rowName}>{session.isGuest ? 'Guest' : session.email ?? 'Signed in'}</Text>
        <Text style={styles.meta}>
          {session.isGuest ? 'Guest data stays on this device until you create an account.' : 'Signed in with Firebase.'}
        </Text>
        <Pressable accessibilityRole="button" style={styles.eraseOutline} onPress={() => session.signOut()}>
          <Text style={styles.eraseOutlineText}>Sign out</Text>
        </Pressable>
      </View>

      <Text style={styles.section}>About</Text>
      <View style={styles.card}>
        <Text style={styles.rowName}>FinStreak</Text>
        <Text style={styles.meta}>Rewrite preview. Data stays on this screen only until the sync layer is built.</Text>
      </View>

      <Text style={styles.section}>Data</Text>
      <View style={styles.card}>
        <Text style={styles.rowName}>Erase all data in this app</Text>
        <Text style={styles.meta}>Removes every transaction, account, budget, goal, bill, loan and split from this session.</Text>
        {confirming ? (
          <View style={styles.confirmRow}>
            <Pressable accessibilityRole="button" style={styles.cancel} onPress={() => setConfirming(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={styles.erase}
              onPress={() => {
                setConfirming(false);
                resetLedger();
              }}
            >
              <Text style={styles.eraseText}>Erase everything</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable accessibilityRole="button" style={styles.eraseOutline} onPress={() => setConfirming(true)}>
            <Text style={styles.eraseOutlineText}>Erase data…</Text>
          </Pressable>
        )}
      </View>

      <Text style={styles.section}>Not in the rewrite yet</Text>
      {NOT_YET.map((group) => (
        <View key={group.section} style={styles.card}>
          <Text style={styles.groupLabel}>{group.section}</Text>
          {group.items.map((item) => (
            <View key={item} style={styles.row}>
              <Text style={styles.muted}>{item}</Text>
              <Text style={styles.badge}>Not yet</Text>
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 56, paddingBottom: 32 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
  link: { fontSize: 15, fontWeight: '700', color: colors.primary },
  section: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginTop: 20, marginBottom: 8 },
  card: { backgroundColor: colors.white, borderRadius: 16, padding: 16, marginBottom: 8 },
  rowName: { fontSize: 15, fontWeight: '700', color: colors.textDark },
  meta: { fontSize: 12, color: colors.textGray, marginTop: 4 },
  groupLabel: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  muted: { fontSize: 14, color: colors.textLight, fontWeight: '600' },
  badge: { fontSize: 11, color: colors.textLight, fontWeight: '700' },
  confirmRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  cancel: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center', backgroundColor: colors.searchBg },
  cancelText: { color: colors.textDark, fontSize: 14, fontWeight: '700' },
  erase: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center', backgroundColor: colors.expense },
  eraseText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  eraseOutline: { borderRadius: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.expense, marginTop: 12 },
  eraseOutlineText: { color: colors.expense, fontSize: 14, fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
