import { BackLabel } from '@/ui/BackLabel';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSession } from '@/auth/session';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

/** The account's name and sign-in details. */
export default function ProfileScreen() {
  const styles = useStyles();
  const session = useSession();
  const [name, setName] = useState(session.displayName ?? '');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    setStatus(null);
    const problem = await session.updateDisplayName(name);
    setSaving(false);
    setStatus(problem ? { ok: false, text: problem } : { ok: true, text: 'Name saved.' });
  };

  const initial = (name.trim() || session.email || 'F').charAt(0).toUpperCase();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable accessibilityRole="button" onPress={() => goBack()}>
        <BackLabel />
      </Pressable>
      <Text style={styles.title}>Profile</Text>

      <View style={styles.card}>
        <View style={styles.avatarRow}>
          <View style={styles.avatar}>
            {session.photoURL ? (
              <Image source={{ uri: session.photoURL }} style={styles.avatarImage} accessibilityLabel="Profile photo" />
            ) : (
              <Text style={styles.avatarText}>{initial}</Text>
            )}
          </View>
          <View style={styles.flex}>
            <Text style={styles.name} numberOfLines={1}>
              {session.displayName ?? (session.isGuest ? 'Guest' : 'No name yet')}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {session.isGuest ? 'Guest account' : session.email}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Name</Text>
        {session.isGuest ? (
          <Text style={styles.meta}>Guest accounts do not have a profile name. Create an account to set one.</Text>
        ) : (
          <>
            <TextInput
              accessibilityLabel="Your name"
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              maxLength={60}
              style={styles.input}
            />
            {status ? <Text style={[styles.status, { color: status.ok ? colors.primary : colors.expense }]}>{status.text}</Text> : null}
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => void save()}
              style={[styles.primary, saving && styles.disabled]}
            >
              <Text style={styles.primaryText}>{saving ? 'Saving…' : 'Save name'}</Text>
            </Pressable>
          </>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Sign-in</Text>
        <Text style={styles.meta}>
          {session.isGuest
            ? 'You are using a guest account. Your data stays on this device.'
            : `Signed in with ${session.email ?? 'your email'}.`}
        </Text>
      </View>
    </ScrollView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 56, paddingBottom: 32, gap: 12 },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    title: { fontSize: 22, fontWeight: '700', color: colors.textDark, marginBottom: 4 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 10 },
    avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.searchBg, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontSize: 22, fontWeight: '700', color: colors.primary },
    avatarImage: { width: 52, height: 52, borderRadius: 26 },
    flex: { flex: 1 },
    name: { fontSize: 17, fontWeight: '700', color: colors.textDark },
    label: { fontSize: 12, fontWeight: '700', color: colors.textGray },
    meta: { fontSize: 13, color: colors.textGray, lineHeight: 19 },
    input: {
      borderWidth: 1,
      borderColor: colors.chipBorder,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 16,
      color: colors.textDark,
    },
    status: { fontSize: 13, fontWeight: '600' },
    primary: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
    primaryText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    disabled: { opacity: 0.5 },
  }),
);
