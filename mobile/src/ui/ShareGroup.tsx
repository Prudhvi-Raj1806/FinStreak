import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSession } from '@/auth/session';
import { createShare, getShare, revokeShare, type ShareInfo } from '@/data/sharedSplit';
import { confirmAction } from '@/ui/confirm';
import { colors, makeStyles } from '@/ui/theme';

/** Lets the owner of a group share it with friends, by a code they type in. Friends see it read-only. */
export function ShareGroup({ groupId }: { groupId: string }) {
  const styles = useStyles();
  const session = useSession();
  const [share, setShare] = useState<ShareInfo | null | undefined>(undefined);
  const [label, setLabel] = useState(session.displayName?.trim() ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      const token = await session.getIdToken();
      if (!token) return;
      try {
        const found = await getShare(token, groupId);
        if (live) setShare(found);
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : 'Could not load sharing.');
      }
    })();
    return () => {
      live = false;
    };
  }, [groupId, session]);

  async function start() {
    setError(null);
    setBusy(true);
    try {
      const token = await session.getIdToken();
      if (!token) throw new Error('Sign in again, then try again.');
      setShare(await createShare(token, groupId, label));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not share this group.');
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    if (!share) return;
    const ok = await confirmAction('Stop sharing?', 'Friends who joined lose this group, and the code stops working.', 'Stop sharing');
    if (!ok) return;
    setError(null);
    try {
      const token = await session.getIdToken();
      if (!token) throw new Error('Sign in again, then try again.');
      await revokeShare(token, share.shareId);
      setShare(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not stop sharing.');
    }
  }

  if (share === undefined) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Share this group</Text>
      {share ? (
        <>
          <Text style={styles.body}>Friends enter this code in Split, under Join a shared group. They see the group, but cannot change it.</Text>
          <Text style={styles.code} accessibilityLabel={`Share code ${share.code}`}>{share.code}</Text>
          <Pressable accessibilityRole="button" onPress={() => void stop()} style={styles.button}>
            <Text style={styles.danger}>Stop sharing</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.label}>Your name for friends</Text>
          <TextInput
            value={label}
            onChangeText={setLabel}
            maxLength={40}
            placeholder="e.g. Priya"
            placeholderTextColor="#D1D5DB"
            style={styles.input}
            accessibilityLabel="Your name for friends"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy, disabled: busy }}
            disabled={busy}
            onPress={() => void start()}
            style={[styles.button, busy && styles.busy]}
          >
            <Text style={styles.link}>{busy ? 'Making a code…' : 'Make a share code'}</Text>
          </Pressable>
        </>
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 12 },
    title: { fontSize: 14, fontWeight: '700', color: colors.textDark },
    body: { marginTop: 6, fontSize: 13, color: colors.textGray, lineHeight: 18 },
    label: { marginTop: 10, fontSize: 13, fontWeight: '700', color: colors.textGray },
    input: {
      marginTop: 6,
      minHeight: 44,
      paddingHorizontal: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      fontSize: 14,
      color: colors.textDark,
    },
    code: { marginTop: 12, fontSize: 24, fontWeight: '800', letterSpacing: 3, color: colors.primary, textAlign: 'center' },
    button: { marginTop: 12, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    busy: { opacity: 0.6 },
    link: { fontSize: 14, fontWeight: '700', color: colors.primary },
    danger: { fontSize: 14, fontWeight: '700', color: colors.expense },
    error: { marginTop: 8, fontSize: 13, fontWeight: '600', color: colors.expense },
  }),
);
