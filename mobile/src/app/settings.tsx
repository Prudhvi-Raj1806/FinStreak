import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useResetLedger } from '@/data/reset';
import { savePhone } from '@/auth/phone';
import { clearDeviceData } from '@/data/deviceData';
import { useSession } from '@/auth/session';
import { usePinLock } from '@/auth/PinLock';
import { SYNC_SPECS, apiBaseUrl, useSyncApi } from '@/sync/SyncProvider';
import { markAllDeleted } from '@/sync/erase';
import { describeSync } from '@/sync/status';
import { ALERT_FREQUENCIES, setPreference, usePreference } from '@/data/preferences';
import { askToNotify } from '@/reminders/reminder';
import { useTheme } from '@/ui/ThemeProvider';
import { confirmAction, notify } from '@/ui/confirm';
import { PickerSheet } from '@/ui/PickerSheet';
import { AppSwitch } from '@/ui/AppSwitch';
import { colors, makeStyles } from '@/ui/theme';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';
import { PremiumCard } from '@/premium/PremiumCard';
import { usePremium } from '@/premium/usePremium';

/**
 * The Flutter app's Settings: its sections and rows, with the Expo app's real
 * features in the matching places (sync, PIN lock, dark mode, backup, erase,
 * account deletion). Rows for things this build does not do yet say so.
 */
const GREEN = '#2E7D32';
const RED = '#EF4444';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function SettingsScreen() {
  const styles = useStyles();
  const resetLedger = useResetLedger();
  const session = useSession();
  const sync = useSyncApi();
  const pin = usePinLock();
  const theme = useTheme();
  const premium = usePremium() === true;
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pickingFrequency, setPickingFrequency] = useState(false);
  const manualEntry = usePreference('manualEntry') === 'true';
  const pushNotifs = usePreference('pushNotifs') === 'true';
  const whatsapp = usePreference('whatsapp') === 'true';
  const alertFreq = usePreference('alertFreq');

  const signOut = async () => {
    if (await confirmAction('Sign out?', 'You will need to sign in again to access your account.', 'Sign out')) await session.signOut();
  };

  const togglePush = async (on: boolean) => {
    setPreference('pushNotifs', String(on));
    if (on && !(await askToNotify())) {
      notify('Notifications are blocked', 'Allow notifications for FinStreak in your phone settings to get the 9 PM reminder.');
    }
  };

  const toggleBiometric = async (on: boolean) => {
    const problem = await pin.setBiometric(on);
    if (problem) notify('Biometric unlock', problem);
  };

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
      if (session.uid) await savePhone(session.uid, '').catch(() => {});
      await clearDeviceData(session.uid ?? null);
      await session.signOut();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Could not delete your account. Try again.');
      setDeleting(false);
    }
  };

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: 8 }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>Settings</Text>
      </View>

      {Platform.OS === 'web' ? (
        <>
          <Section title="PREMIUM" styles={styles} />
          <PremiumCard />
        </>
      ) : null}

      <Section title="ACCOUNT" styles={styles} />
      <Card styles={styles}>
        <NavRow icon="person-outline" label="Profile" sub={session.isGuest ? 'Guest account' : session.displayName ?? session.email ?? 'Signed in'} onPress={() => router.push('/profile')} styles={styles} />
        <Divider styles={styles} />
        <NavRow
          icon="ribbon-outline"
          label={premium ? 'Subscription: Premium' : 'Subscription: Free'}
          sub={premium ? 'Active' : 'Upgrade to unlock FIN AI and AI tips'}
          onPress={() => router.push('/premium')}
          styles={styles}
          trailing={premium ? undefined : 'Upgrade'}
        />
        <Divider styles={styles} />
        <NavRow icon="business-outline" label="Account" onPress={() => router.push('/accounts')} styles={styles} />
        <Divider styles={styles} />
        <NavRow icon="wallet-outline" label="Budget" onPress={() => router.push('/budgets')} styles={styles} />
        <Divider styles={styles} />
        <NavRow icon="log-out-outline" label="Sign out" tone={RED} onPress={() => void signOut()} styles={styles} />
      </Card>

      <Section title="INPUT METHOD" styles={styles} />
      <Card styles={styles}>
        <SwitchRow icon="create-outline" label="Manual Entry" sub="Shows the button for adding a transaction by hand" value={manualEntry} onChange={(on) => setPreference('manualEntry', String(on))} styles={styles} />
        <Divider styles={styles} />
        <NavRow icon="chatbox-outline" label="SMS Parsing" sub="Paste a bank message to add it" onPress={() => router.push('/import-sms')} styles={styles} />
        <NavRow icon="help-circle-outline" label="Unreadable messages" sub="Pasted texts that need a look" onPress={() => router.push('/unparsed')} styles={styles} />
        <Divider styles={styles} />
        <NavRow icon="sync-outline" label="Bank Sync" trailing="Soon" styles={styles} />
        <Divider styles={styles} />
        <NavRow icon="mail-outline" label="Email Parsing" onPress={() => router.push('/import-email')} styles={styles} />
        <Divider styles={styles} />
        <NavRow icon="document-text-outline" label="PDF Statement" onPress={() => router.push('/import-statement')} styles={styles} />
      </Card>

      <Section title="AI PREFERENCES" styles={styles} />
      <Card styles={styles}>
        {premium ? (
          <SwitchRow icon="logo-whatsapp" label="WhatsApp Notifications" sub="Not sent yet. We will remember your choice." value={whatsapp} onChange={(on) => setPreference('whatsapp', String(on))} styles={styles} />
        ) : (
          <NavRow icon="logo-whatsapp" label="WhatsApp Notifications" sub="Premium only. Not sent yet." onPress={() => router.push('/premium')} styles={styles} />
        )}
        <Divider styles={styles} />
        {Platform.OS === 'web' ? (
          <NavRow icon="notifications-outline" label="Push Notifications" sub="The 9 PM streak reminder is in the phone app" styles={styles} />
        ) : (
          <SwitchRow icon="notifications-outline" label="Push Notifications" sub="A 9 PM reminder to keep your streak" value={pushNotifs} onChange={(on) => void togglePush(on)} styles={styles} />
        )}
        <Divider styles={styles} />
        <NavRow icon="time-outline" label={`AI Alert Frequency: ${alertFreq}`} sub="Not sent yet. We will remember your choice." onPress={() => setPickingFrequency(true)} styles={styles} />
        <Divider styles={styles} />
        <NavRow icon="sparkles-outline" label="AI Alerts" sub="Alerts and the switches for them" onPress={() => router.push('/ai-alerts')} styles={styles} />
      </Card>

      <Section title="SECURITY" styles={styles} />
      <Card styles={styles}>
        <NavRow
          icon="lock-closed-outline"
          label="Reset PIN"
          sub={pin.hasPin ? 'On. The app asks for your PIN when it opens.' : 'Off. Set a 4-digit PIN to lock the app.'}
          onPress={() => router.push('/pin')}
          styles={styles}
        />
        {Platform.OS !== 'web' ? (
          <>
            <Divider styles={styles} />
            <SwitchRow icon="finger-print-outline" label="Biometric Unlock" sub="Open the app with your fingerprint or face" value={pin.biometric} onChange={(on) => void toggleBiometric(on)} styles={styles} />
          </>
        ) : null}
      </Card>

      <Section title="APP" styles={styles} />
      <Card styles={styles}>
        <NavRow icon="cash-outline" label="Base Currency: INR (₹)" styles={styles} />
        <Divider styles={styles} />
        <View style={styles.row}>
          <IconBox icon="moon-outline" styles={styles} />
          <View style={styles.rowBody}>
            <Text style={styles.label}>Dark Mode</Text>
            <Text style={styles.sub}>{theme.mode === 'dark' ? 'On' : 'Off'}</Text>
          </View>
          <AppSwitch
            accessibilityLabel="Dark mode"
            value={theme.mode === 'dark'}
            onValueChange={(on) => theme.setMode(on ? 'dark' : 'light')}
          />
        </View>
      </Card>

      <Section title="SYNC" styles={styles} />
      <Card styles={styles}>
        <Text style={styles.label}>{describeSync(sync.state, sync.lastSyncedAt, sync.error, new Date())}</Text>
        <Text style={styles.sub}>
          {sync.persistent
            ? 'Your data is kept on this device, so it is still here after a restart.'
            : 'Your data is not saved on this device. It is kept only while this page is open.'}
        </Text>
        {sync.state !== 'off' ? (
          <Pressable
            accessibilityRole="button"
            disabled={sync.state === 'syncing'}
            style={[styles.outline, sync.state === 'syncing' && styles.disabled]}
            onPress={() => void sync.syncNow()}
          >
            <Text style={styles.outlineText}>Sync now</Text>
          </Pressable>
        ) : null}
      </Card>

      <Section title="DATA" styles={styles} />
      <Card styles={styles}>
        <NavRow icon="cloud-upload-outline" label="Backup & Restore" sub="Save your data to a file, or restore it from one" onPress={() => router.push('/backup')} styles={styles} />
        <Divider styles={styles} />
        <Text style={styles.label}>Erase all data in this app</Text>
        <Text style={styles.sub}>Removes every transaction, account, budget, goal, bill, loan and split from this session.</Text>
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
                void sync.eraseAll().finally(() => clearDeviceData(session.uid ?? null).finally(() => resetLedger()));
              }}
            >
              <Text style={styles.eraseText}>Erase everything</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable accessibilityRole="button" style={styles.outline} onPress={() => setConfirming(true)}>
            <Text style={styles.outlineText}>Erase data…</Text>
          </Pressable>
        )}
      </Card>

      <Section title="ABOUT" styles={styles} />
      <Card styles={styles}>
        <NavRow icon="help-circle-outline" label="Help & Support" sub="Answers to common questions, and how to reach us" onPress={() => router.push('/help')} styles={styles} />
        <Divider styles={styles} />
        <View style={styles.row}>
          <IconBox icon="information-circle-outline" styles={styles} />
          <View style={styles.rowBody}>
            <Text style={styles.label}>FinStreak</Text>
            <Text style={styles.sub}>Version 1.0.0</Text>
          </View>
        </View>
      </Card>

      {session.status === 'signedIn' ? (
        <>
          <Section title="DELETE ACCOUNT" styles={styles} />
          <Card styles={styles}>
            <Text style={styles.label}>Delete account</Text>
            <Text style={styles.sub}>
              Permanently deletes your FinStreak account, the data stored with it, and your sign-in. This cannot be undone.
            </Text>
            {deleteError ? <Text style={styles.deleteError}>{deleteError}</Text> : null}
            <Pressable accessibilityRole="button" disabled={deleting} style={[styles.outline, deleting && styles.disabled]} onPress={() => void deleteAccount()}>
              <Text style={styles.outlineText}>{deleting ? 'Deleting…' : 'Delete account…'}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={deleting} style={[styles.signOutAll, deleting && styles.disabled]} onPress={() => void signOutEverywhere()}>
              <Text style={styles.signOutAllText}>Sign out of all devices</Text>
            </Pressable>
            <Text style={styles.sub}>Signing out of all devices also signs out this one. You can sign in again straight away.</Text>
          </Card>
        </>
      ) : null}

      {pickingFrequency ? (
        <PickerSheet
          title="AI Alert Frequency"
          options={ALERT_FREQUENCIES.map((f) => ({ key: f, label: f }))}
          selectedKey={alertFreq}
          onSelect={(f) => setPreference('alertFreq', f)}
          onClose={() => setPickingFrequency(false)}
        />
      ) : null}
    </ScreenScroll>
  );
}

function Section({ title, styles }: { title: string; styles: Styles }) {
  return <Text style={styles.section}>{title}</Text>;
}

function Card({ children, styles }: { children: React.ReactNode; styles: Styles }) {
  return <View style={styles.card}>{children}</View>;
}

function Divider({ styles }: { styles: Styles }) {
  return <View style={styles.divider} />;
}

function IconBox({ icon, styles, tone }: { icon: IconName; styles: Styles; tone?: string }) {
  return (
    <View style={[styles.iconBox, tone ? { backgroundColor: 'rgba(239,68,68,0.12)' } : null]}>
      <Ionicons name={icon} size={20} color={tone ?? GREEN} />
    </View>
  );
}

function SwitchRow({
  icon,
  label,
  sub,
  value,
  onChange,
  styles,
}: {
  icon: IconName;
  label: string;
  sub?: string;
  value: boolean;
  onChange: (on: boolean) => void;
  styles: Styles;
}) {
  return (
    <View style={styles.row}>
      <IconBox icon={icon} styles={styles} />
      <View style={styles.rowBody}>
        <Text style={styles.label}>{label}</Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </View>
      <AppSwitch accessibilityLabel={label} value={value} onValueChange={onChange} />
    </View>
  );
}

function NavRow({
  icon,
  label,
  sub,
  trailing,
  tone,
  onPress,
  styles,
}: {
  icon: IconName;
  label: string;
  sub?: string;
  trailing?: string;
  tone?: string;
  onPress?: () => void;
  styles: Styles;
}) {
  return (
    <Pressable accessibilityRole="button" disabled={!onPress} onPress={onPress} style={styles.row}>
      <IconBox icon={icon} styles={styles} tone={tone} />
      <View style={styles.rowBody}>
        <Text style={[styles.label, tone ? { color: tone } : null]}>{label}</Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </View>
      {trailing ? (
        <View style={styles.soon}>
          <Text style={styles.soonText}>{trailing}</Text>
        </View>
      ) : onPress ? (
        <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: 16, paddingBottom: 32 },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    back: { padding: 4, marginRight: 4 },
    title: { fontFamily: FONT.bold, fontSize: 20, color: GREEN },
    section: { marginTop: 18, marginBottom: 8, marginLeft: 4, fontFamily: FONT.bold, fontSize: 11, letterSpacing: 1, color: colors.textLight },
    card: { padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.mintBorder, backgroundColor: colors.surface },
    row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
    rowBody: { flex: 1, marginLeft: 12 },
    iconBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.mintFill, alignItems: 'center', justifyContent: 'center' },
    label: { fontFamily: FONT.semibold, fontSize: 15, color: colors.textDark },
    sub: { marginTop: 2, fontFamily: FONT.regular, fontSize: 12, color: colors.textLight },
    divider: { height: 1, marginVertical: 10, backgroundColor: colors.chipBorder },
    soon: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: colors.searchBg },
    soonText: { fontFamily: FONT.bold, fontSize: 10, color: colors.textLight },
    outline: { marginTop: 12, borderRadius: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: GREEN },
    outlineText: { fontFamily: FONT.bold, fontSize: 14, color: GREEN },
    disabled: { opacity: 0.5 },
    confirmRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
    cancel: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center', backgroundColor: colors.searchBg },
    cancelText: { fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
    erase: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center', backgroundColor: RED },
    eraseText: { fontFamily: FONT.bold, fontSize: 14, color: '#FFFFFF' },
    deleteError: { marginTop: 8, fontFamily: FONT.semibold, fontSize: 13, color: RED },
    signOutAll: { marginTop: 12, borderRadius: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.chipBorder },
    signOutAllText: { fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
  }),
);

type Styles = ReturnType<typeof useStyles>;
