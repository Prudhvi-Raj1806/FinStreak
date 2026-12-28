import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSession } from '@/auth/session';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * The Flutter app's Profile: the avatar and name, then the details card, with a
 * note for guests. The Google photo is shown when the account has one.
 * Only the name is editable here; the Flutter rows for first name, last name
 * and phone are not in the account model this app keeps.
 */
const GREEN = '#2E7D32';

export default function ProfileScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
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
  const shownName = session.isGuest ? 'Guest' : session.displayName?.trim() ? session.displayName : 'No name set';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>Profile</Text>
      </View>

      <View style={styles.hero}>
        <View style={styles.avatar}>
          {session.photoURL ? (
            <Image source={{ uri: session.photoURL }} style={styles.avatarImage} accessibilityLabel="Profile photo" />
          ) : (
            <Text style={styles.avatarText}>{initial}</Text>
          )}
        </View>
        <Text style={styles.name}>{shownName}</Text>
        {session.email ? <Text style={styles.email}>{session.email}</Text> : null}
      </View>

      {session.isGuest ? (
        <View style={styles.guest}>
          <Text style={styles.guestText}>You are signed in as a guest. Sign up to save your details.</Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.label}>Name</Text>
        {session.isGuest ? (
          <Text style={styles.sub}>Guest accounts do not have a profile name. Create an account to set one.</Text>
        ) : (
          <>
            <TextInput
              accessibilityLabel="Your name"
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor="#D1D5DB"
              style={styles.input}
            />
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => void save()} style={[styles.save, saving && styles.disabled]}>
              <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save name'}</Text>
            </Pressable>
            {status ? <Text style={[styles.status, { color: status.ok ? GREEN : colors.expense }]}>{status.text}</Text> : null}
          </>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Email</Text>
        <Text style={styles.value}>{session.email ?? (session.isGuest ? 'Not set' : '—')}</Text>
      </View>
    </ScrollView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: 16, paddingBottom: 32 },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    back: { padding: 4, marginRight: 4 },
    title: { fontFamily: FONT.bold, fontSize: 20, color: GREEN },
    hero: { alignItems: 'center', marginTop: 8, marginBottom: 24 },
    avatar: {
      width: 88,
      height: 88,
      borderRadius: 44,
      backgroundColor: GREEN,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    avatarImage: { width: 88, height: 88 },
    avatarText: { fontFamily: FONT.bold, fontSize: 32, color: '#FFFFFF' },
    name: { marginTop: 14, fontFamily: FONT.bold, fontSize: 22, color: colors.textDark },
    email: { marginTop: 4, fontFamily: FONT.regular, fontSize: 14, color: colors.textLight },
    guest: {
      marginBottom: 16,
      padding: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#F59E0B',
      backgroundColor: '#FEF3C7',
    },
    guestText: { fontFamily: FONT.medium, fontSize: 13, color: '#92400E' },
    card: {
      marginBottom: 12,
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.mintBorder,
      backgroundColor: colors.surface,
    },
    label: { fontFamily: FONT.regular, fontSize: 14, color: colors.textLight },
    value: { marginTop: 6, fontFamily: FONT.bold, fontSize: 15, color: colors.textDark },
    sub: { marginTop: 6, fontFamily: FONT.regular, fontSize: 13, color: colors.textGray },
    input: {
      marginTop: 8,
      height: 48,
      paddingHorizontal: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.background,
      fontFamily: FONT.medium,
      fontSize: 15,
      color: colors.textDark,
    },
    save: { marginTop: 12, height: 46, borderRadius: 12, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    saveText: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
    disabled: { opacity: 0.6 },
    status: { marginTop: 10, fontFamily: FONT.semibold, fontSize: 13 },
  }),
);
