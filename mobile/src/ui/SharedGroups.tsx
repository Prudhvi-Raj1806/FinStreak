import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSession } from '@/auth/session';
import { joinShare, listShared, type SharedGroupRef } from '@/data/sharedSplit';
import { colors, makeStyles } from '@/ui/theme';

/** Friends join a group with the owner's code, and see the groups they have joined. */
export function SharedGroups() {
  const styles = useStyles();
  const session = useSession();
  const [groups, setGroups] = useState<SharedGroupRef[]>([]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const token = await session.getIdToken();
    if (!token) return;
    setGroups(await listShared(token));
  }

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const token = await session.getIdToken();
        if (!token) return;
        const found = await listShared(token);
        if (live) setGroups(found);
      } catch {
        // Shown as an empty list; joining still reports a clear error.
      }
    })();
    return () => {
      live = false;
    };
  }, [session]);

  async function join() {
    setError(null);
    setBusy(true);
    try {
      const token = await session.getIdToken();
      if (!token) throw new Error('Sign in again, then try again.');
      await joinShare(token, code);
      setCode('');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join that group.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Join a shared group</Text>
      <Text style={styles.body}>Type the code a friend gave you. You will see the group, but cannot change it.</Text>
      <View style={styles.row}>
        <TextInput
          value={code}
          onChangeText={(v) => {
            setCode(v);
            setError(null);
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          placeholder="Code"
          placeholderTextColor="#D1D5DB"
          style={styles.input}
          accessibilityLabel="Share code"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy, disabled: busy }}
          disabled={busy || code.trim().length === 0}
          onPress={() => void join()}
          style={[styles.button, (busy || code.trim().length === 0) && styles.busy]}
        >
          <Text style={styles.buttonText}>Join</Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {groups.map((g) => (
        <Pressable
          key={g.shareId}
          accessibilityRole="button"
          onPress={() => router.push(`/split/shared/${g.shareId}` as never)}
          style={styles.row}
        >
          <Text style={styles.groupName}>{g.groupName}</Text>
          <Text style={styles.meta}>From {g.ownerLabel}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 12 },
    title: { fontSize: 14, fontWeight: '700', color: colors.textDark },
    body: { marginTop: 4, fontSize: 13, color: colors.textGray, lineHeight: 18 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
    input: {
      flex: 1,
      minHeight: 44,
      paddingHorizontal: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      fontSize: 15,
      letterSpacing: 2,
      color: colors.textDark,
    },
    button: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
    busy: { opacity: 0.5 },
    buttonText: { fontSize: 14, fontWeight: '700', color: colors.white },
    groupName: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.textDark },
    meta: { fontSize: 12, color: colors.textGray },
    error: { marginTop: 8, fontSize: 13, fontWeight: '600', color: colors.expense },
  }),
);
