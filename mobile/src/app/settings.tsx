import { BackLabel } from '@/ui/BackLabel';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useResetLedger } from '@/data/reset';
import { useSession } from '@/auth/session';
import { usePinLock } from '@/auth/PinLock';
import { SYNC_SPECS, apiBaseUrl, useSyncApi } from '@/sync/SyncProvider';
import { markAllDeleted } from '@/sync/erase';
import { describeSync } from '@/sync/status';
import { useTheme } from '@/ui/ThemeProvider';
import { confirmAction } from '@/ui/confirm';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';
import { PremiumCard } from '@/premium/PremiumCard';

export default function SettingsScreen() {
  const styles = useStyles();
  const resetLedger = useResetLedger();
  const session = useSession();
  const sync = useSyncApi();
  const pin = usePinLock();
  const theme = useTheme();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  /** Ends every session for this account on the server, then signs this device out. */
  const signOutEverywhere = async () => {
    const baseUrl = apiBaseUrl();
    setDeleteError(null);
    if (!baseUrl) {
      setDeleteError('Signing out of all devices is not available in this build.');
      return;
    }
    try {
      const token = await session.getIdToken();
      if (!token) throw new Error('Sign in again, then try again.');
      const res = await fetch(`${baseUrl}/api/account/revoke-sessions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? 'Could not sign out your other devices. Try again.');
      }
      await session.signOut();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Could not sign out your other devices. Try again.');
    }
  };

  /** Deletes the account on the server, then clears this device and signs out. */
  const deleteAccount = async () => {
    const sure = await confirmAction(
      'Delete your account?',
      'This permanently deletes your FinStreak account and all its data, here and on our server. It cannot be undone.',
      'Delete account',
    );
    if (!sure) return;

    const baseUrl = apiBaseUrl();
    setDeleteError(null);
    if (!baseUrl) {
      setDeleteError('Account deletion is not available in this build.');
      return;
    }
    setDeleting(true);
    try {
      const token = await session.getIdToken();
      if (!token) throw new Error('Sign in again, then try again.');
      const res = await fetch(`${baseUrl}/api/account/delete`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? 'Could not delete your account. Try again.');
      }
      // Clear this device without syncing: the server copy is already gone.
      markAllDeleted(sync.store, SYNC_SPECS, new Date());
      sync.touch();
      await session.signOut();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Could not delete your account. Try again.');
      setDeleting(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>Settings</Text>
        <View style={{ width: 56 }} />
      </View>

      {Platform.OS === 'web' ? (
        <>
          <Text style={styles.section}>Premium</Text>
          <PremiumCard />
        </>
      ) : null}

      <Text style={styles.section}>Sync</Text>
      <View style={styles.card}>
        <Text style={styles.rowName}>{describeSync(sync.state, sync.lastSyncedAt, sync.error, new Date())}</Text>
        <Text style={styles.meta}>
          {sync.persistent
            ? 'Your data is kept on this device, so it is still here after a restart.'
            : 'Your data is not saved on this device. It is kept only while this page is open.'}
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
        <Pressable accessibilityRole="link" style={styles.linkRow} onPress={() => router.push('/profile')}>
          <View style={styles.flex}>
            <Text style={styles.rowName}>Profile</Text>
            <Text style={styles.meta}>
              {session.isGuest ? 'Guest account' : session.displayName ?? session.email ?? 'Signed in'}
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <View style={styles.divider} />
        <Text style={styles.rowName}>{session.isGuest ? 'Guest' : session.email ?? 'Signed in'}</Text>
        <Text style={styles.meta}>
          {session.isGuest ? 'Guest data stays on this device until you create an account.' : 'Signed in with Firebase.'}
        </Text>
        <Pressable accessibilityRole="button" style={styles.eraseOutline} onPress={() => session.signOut()}>
          <Text style={styles.eraseOutlineText}>Sign out</Text>
        </Pressable>
      </View>

      <Text style={styles.section}>Security</Text>
      <View style={styles.card}>
        <Pressable accessibilityRole="link" style={styles.linkRow} onPress={() => router.push('/pin')}>
          <View style={styles.flex}>
            <Text style={styles.rowName}>PIN lock</Text>
            <Text style={styles.meta}>{pin.hasPin ? 'On. The app asks for your PIN when it opens.' : 'Off. Set a 4-digit PIN to lock the app.'}</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      </View>

      <Text style={styles.section}>Appearance</Text>
      <View style={styles.card}>
        <View style={styles.linkRow}>
          <View style={styles.flex}>
            <Text style={styles.rowName}>Dark mode</Text>
            <Text style={styles.meta}>{theme.mode === 'dark' ? 'On' : 'Off'}</Text>
          </View>
          <Switch
            accessibilityLabel="Dark mode"
            value={theme.mode === 'dark'}
            onValueChange={(on) => theme.setMode(on ? 'dark' : 'light')}
            trackColor={{ false: colors.chipBorder, true: colors.primary }}
          />
        </View>
      </View>

      <Text style={styles.section}>About</Text>
      <View style={styles.card}>
        <Pressable accessibilityRole="link" style={styles.linkRow} onPress={() => router.push('/help')}>
          <View style={styles.flex}>
            <Text style={styles.rowName}>Help & Support</Text>
            <Text style={styles.meta}>Answers to common questions, and how to reach us</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <View style={styles.divider} />
        <Text style={styles.rowName}>FinStreak</Text>
        <Text style={styles.meta}>Version 1.0.0</Text>
      </View>

      <Text style={styles.section}>Data</Text>
      <View style={styles.card}>
        <Pressable accessibilityRole="link" style={styles.linkRow} onPress={() => router.push('/backup')}>
          <View style={styles.flex}>
            <Text style={styles.rowName}>Backup & Restore</Text>
            <Text style={styles.meta}>Save your data to a file, or restore it from one</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      </View>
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
                void sync.eraseAll().finally(() => resetLedger());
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

      {session.status === 'signedIn' ? (
        <>
          <Text style={styles.section}>Account</Text>
          <View style={styles.card}>
            <Text style={styles.rowName}>Delete account</Text>
            <Text style={styles.meta}>
              Permanently deletes your FinStreak account, the data stored with it, and your sign-in. This cannot be undone.
            </Text>
            {deleteError ? <Text style={styles.deleteError}>{deleteError}</Text> : null}
            <Pressable
              accessibilityRole="button"
              disabled={deleting}
              style={[styles.eraseOutline, deleting && styles.disabled]}
              onPress={() => void deleteAccount()}
            >
              <Text style={styles.eraseOutlineText}>{deleting ? 'Deleting…' : 'Delete account…'}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={deleting}
              style={[styles.signOutAll, deleting && styles.disabled]}
              onPress={() => void signOutEverywhere()}
            >
              <Text style={styles.signOutAllText}>Sign out of all devices</Text>
            </Pressable>
            <Text style={styles.meta}>Signing out of all devices also signs out this one. You can sign in again straight away.</Text>
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 56, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    section: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginTop: 20, marginBottom: 8 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 8 },
    linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    flex: { flex: 1 },
    chevron: { fontSize: 22, color: colors.textLight },
    divider: { height: 1, backgroundColor: colors.chipBorder, marginVertical: 12 },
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
    deleteError: { color: colors.expense, fontSize: 13, marginTop: 8 },
    signOutAll: { borderRadius: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.chipBorder, marginTop: 12 },
    signOutAllText: { color: colors.textDark, fontSize: 14, fontWeight: '700' },
  }),
);
