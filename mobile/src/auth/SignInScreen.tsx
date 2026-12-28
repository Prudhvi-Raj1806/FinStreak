import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSession } from './session';
import { colors, makeStyles } from '@/ui/theme';
import { BrandLogo } from '@/ui/BrandLogo';

type Mode = 'signIn' | 'signUp';

/** Shown instead of the app while nobody is signed in. */
export function SignInScreen() {
  const styles = useStyles();
  const session = useSession();
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Every way in creates or uses an account, so every one waits for this.
  const [adult, setAdult] = useState(false);
  const canAct = session.configured && !busy && adult;

  async function run(action: () => Promise<string | null>, success?: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    const problem = await action();
    setBusy(false);
    if (problem) setError(problem);
    else if (success) setNotice(success);
  }

  const signingUp = mode === 'signUp';
  const editable = session.configured && !busy;
  /** Clears the last error as soon as the user changes a field. */
  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    setError(null);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <BrandLogo />
        <Text style={styles.heading}>{signingUp ? 'Create account' : 'Welcome back'}</Text>
        <Text style={styles.subheading}>{signingUp ? 'Start tracking your money with FinStreak' : 'Sign in to continue to FinStreak'}</Text>

        {!session.configured ? (
          <Text style={styles.warning}>
            Sign-in is not set up in this build. Add the EXPO_PUBLIC_FIREBASE_* values to mobile/.env.local and restart.
          </Text>
        ) : null}

        {session.googleAvailable ? (
          <>
            <Pressable
              accessibilityRole="button"
              disabled={!canAct}
              style={[styles.google, !canAct && styles.disabled]}
              onPress={() => run(() => session.signInWithGoogle())}
            >
              <Ionicons name="logo-google" size={18} color={colors.textDark} />
              <Text style={styles.googleText}>Continue with Google</Text>
            </Pressable>
            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>or with email</Text>
              <View style={styles.orLine} />
            </View>
          </>
        ) : null}

        {signingUp ? (
          <>
            <View style={styles.nameRow}>
              <View style={styles.nameField}>
                <Text style={styles.label}>First name</Text>
                <TextInput
                  value={firstName}
                  onChangeText={edit(setFirstName)}
                  autoCapitalize="words"
                  autoComplete="given-name"
                  maxLength={29}
                  placeholder="Priya"
                  placeholderTextColor={colors.textLight}
                  style={styles.input}
                  editable={editable}
                  accessibilityLabel="First name"
                />
              </View>
              <View style={styles.nameField}>
                <Text style={styles.label}>Last name</Text>
                <TextInput
                  value={lastName}
                  onChangeText={edit(setLastName)}
                  autoCapitalize="words"
                  autoComplete="family-name"
                  maxLength={29}
                  placeholder="Sharma"
                  placeholderTextColor={colors.textLight}
                  style={styles.input}
                  editable={editable}
                  accessibilityLabel="Last name"
                />
              </View>
            </View>
            <Text style={styles.label}>Phone number</Text>
            <TextInput
              value={phone}
              onChangeText={edit(setPhone)}
              autoComplete="tel"
              keyboardType="phone-pad"
              maxLength={20}
              placeholder="+91 98765 43210"
              placeholderTextColor={colors.textLight}
              style={styles.input}
              editable={editable}
              accessibilityLabel="Phone number"
            />
            <Text style={styles.fieldHint}>Your phone number is kept on this device only.</Text>
          </>
        ) : null}

        <Text style={styles.label}>Email</Text>
        <TextInput
          value={email}
          onChangeText={edit(setEmail)}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="you@example.com"
          placeholderTextColor={colors.textLight}
          style={styles.input}
          editable={editable}
          accessibilityLabel="Email"
        />

        <Text style={styles.label}>Password</Text>
        <View style={styles.passwordRow}>
          <TextInput
            value={password}
            onChangeText={edit(setPassword)}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete={signingUp ? 'new-password' : 'current-password'}
            placeholder={signingUp ? 'At least 6 characters' : 'Your password'}
            placeholderTextColor={colors.textLight}
            style={[styles.input, styles.passwordInput]}
            editable={editable}
            accessibilityLabel="Password"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            onPress={() => setShowPassword((v) => !v)}
            style={styles.eye}
          >
            <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textGray} />
          </Pressable>
        </View>

        {signingUp ? (
          <>
            <Text style={styles.label}>Confirm password</Text>
            <TextInput
              value={confirmPassword}
              onChangeText={edit(setConfirmPassword)}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="new-password"
              placeholder="Re-enter password"
              placeholderTextColor={colors.textLight}
              style={styles.input}
              editable={editable}
              accessibilityLabel="Confirm password"
            />
          </>
        ) : null}

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: adult }}
          onPress={() => setAdult((v) => !v)}
          style={styles.adultRow}
        >
          <Ionicons name={adult ? 'checkbox' : 'square-outline'} size={22} color={colors.primary} />
          <Text style={styles.adultText}>I am 18 or older. FinStreak is not for anyone under 18.</Text>
        </Pressable>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={!canAct}
          style={[styles.primary, !canAct && styles.disabled]}
          onPress={() =>
            run(() =>
              signingUp
                ? session.signUpWithEmail({ firstName, lastName, phone, email, password, confirmPassword })
                : session.signInWithEmail(email, password),
            )
          }
        >
          <Text style={styles.primaryText}>{busy ? 'Please wait…' : signingUp ? 'Create account' : 'Sign in'}</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          disabled={!session.configured || busy}
          onPress={() => {
            setMode(signingUp ? 'signIn' : 'signUp');
            setError(null);
            setNotice(null);
          }}
        >
          <Text style={styles.link}>{signingUp ? 'Already have an account? Sign in' : 'New here? Create an account'}</Text>
        </Pressable>

        {!signingUp ? (
          <Pressable
            accessibilityRole="button"
            disabled={!session.configured || busy}
            onPress={() => run(() => session.sendPasswordReset(email), 'If that email has an account, a reset link is on its way.')}
          >
            <Text style={styles.link}>Forgot password?</Text>
          </Pressable>
        ) : null}

        <View style={styles.divider} />

        <Pressable
          accessibilityRole="button"
          disabled={!canAct}
          style={[styles.secondary, !canAct && styles.disabled]}
          onPress={() => run(() => session.signInAsGuest())}
        >
          <Text style={styles.secondaryText}>Continue as guest</Text>
        </Pressable>
        <Text style={styles.hint}>A guest account keeps your data on this device only until you create an account.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 24, paddingTop: 88, paddingBottom: 40 },
    heading: { fontSize: 26, fontWeight: '800', color: colors.textDark, marginTop: 6 },
    subheading: { fontSize: 14, color: colors.textGray, marginTop: 4, marginBottom: 16 },
    nameRow: { flexDirection: 'row', gap: 12 },
    nameField: { flex: 1, minWidth: 0 },
    fieldHint: { fontSize: 12, color: colors.textGray, marginTop: 6 },
    passwordRow: { justifyContent: 'center' },
    passwordInput: { paddingRight: 48 },
    eye: { position: 'absolute', right: 0, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    warning: { fontSize: 13, color: '#9A3412', backgroundColor: '#FFF7ED', padding: 12, borderRadius: 12, marginBottom: 12 },
    label: { fontSize: 13, fontWeight: '700', color: colors.textGray, marginTop: 12, marginBottom: 6 },
    input: {
      fontSize: 16,
      color: colors.textDark,
      backgroundColor: colors.surface,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    adultRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 12 },
    adultText: { flex: 1, fontSize: 14, color: colors.textDark },
    error: { color: colors.expense, fontSize: 13, marginTop: 12 },
    notice: { color: colors.primary, fontSize: 13, marginTop: 12 },
    primary: { backgroundColor: colors.accent, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 18 },
    primaryText: { color: colors.white, fontSize: 16, fontWeight: '700' },
    secondary: { borderRadius: 14, paddingVertical: 14, alignItems: 'center', borderWidth: 1.5, borderColor: colors.primary },
    secondaryText: { color: colors.primary, fontSize: 15, fontWeight: '700' },
    disabled: { opacity: 0.5 },
    google: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      paddingVertical: 14,
    },
    googleText: { color: colors.textDark, fontSize: 15, fontWeight: '700' },
    orRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20 },
    orLine: { flex: 1, height: 1, backgroundColor: colors.chipBorder },
    orText: { color: colors.textGray, fontSize: 13 },
    link: { color: colors.primary, fontSize: 14, fontWeight: '700', marginTop: 14, textAlign: 'center' },
    divider: { height: 1, backgroundColor: colors.chipBorder, marginVertical: 24 },
    hint: { fontSize: 12, color: colors.textGray, marginTop: 10, textAlign: 'center' },
  }),
);
