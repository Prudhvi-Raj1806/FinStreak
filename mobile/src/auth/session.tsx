import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { Platform } from 'react-native';
import { firebaseConfigFromBuild } from './config';
import { firebaseAuthClient } from './firebase';
import { gateFor, type AuthStatus } from './gate';
import { googleConfigured, googleIdToken } from './google';
import { forgetGmail } from '@/import/gmail/auth';
import { clearBillReminders } from '@/reminders/billNotifications';
import { savePhone } from './phone';
import { checkEmail, checkPassword, checkSignUp, joinName, messageForAuthError, type SignUpDetails } from './validation';

export { gateFor };
export type { AuthStatus };

export interface Session {
  status: AuthStatus;
  /** False when the build has no Firebase config. Sign-in is then unavailable. */
  configured: boolean;
  uid: string | null;
  email: string | null;
  /** The name the user set on their profile, or null. */
  displayName: string | null;
  /** The year the account was created, or null when nobody is signed in. */
  memberSince: number | null;
  /** The Google profile photo, set when the account signed in with Google. Null otherwise. */
  photoURL: string | null;
  /** Saves the profile name. Returns an error message, or null when saved. */
  updateDisplayName: (name: string) => Promise<string | null>;
  isGuest: boolean;
  /** False on a phone build with no Google client ID, so the button is not shown. */
  googleAvailable: boolean;
  signInWithGoogle: () => Promise<string | null>;
  signInWithEmail: (email: string, password: string) => Promise<string | null>;
  signUpWithEmail: (details: SignUpDetails) => Promise<string | null>;
  sendPasswordReset: (email: string) => Promise<string | null>;
  signInAsGuest: () => Promise<string | null>;
  signOut: () => Promise<void>;
  /** Fresh Firebase ID token for the sync API. Null when nobody is signed in. */
  getIdToken: () => Promise<string | null>;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const config = useMemo(() => firebaseConfigFromBuild(), []);
  const auth: Auth | null = useMemo(() => (config ? firebaseAuthClient(config) : null), [config]);
  const [user, setUser] = useState<User | null>(null);
  // Firebase changes the name on the same user object, so it needs its own state to show up.
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [status, setStatus] = useState<AuthStatus>(auth ? 'loading' : 'signedOut');

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (u) => {
      // However the session ended, the next person must not get this one's Gmail.
      if (!u) {
        void forgetGmail();
        void clearBillReminders().catch(() => undefined);
      }
      setUser(u);
      setDisplayName(u?.displayName ?? null);
      setStatus(u ? 'signedIn' : 'signedOut');
    });
  }, [auth]);

  const value = useMemo<Session>(() => {
    const run = async (action: () => Promise<unknown>): Promise<string | null> => {
      if (!auth) return messageForAuthError('auth/not-configured');
      try {
        await action();
        return null;
      } catch (e) {
        return messageForAuthError((e as { code?: string }).code);
      }
    };
    return {
      status,
      configured: auth !== null,
      uid: user?.uid ?? null,
      email: user?.email ?? null,
      displayName,
      memberSince: user?.metadata.creationTime ? new Date(user.metadata.creationTime).getFullYear() : null,
      photoURL: user?.photoURL ?? null,
      updateDisplayName: async (name) => {
        if (!auth || !auth.currentUser) return messageForAuthError('auth/no-user');
        const current = auth.currentUser;
        const problem = name.trim().length === 0 || name.trim().length > 60 ? 'Enter a name between 1 and 60 characters.' : null;
        if (problem) return problem;
        const result = await run(() => updateProfile(current, { displayName: name.trim() }));
        if (result === null) setDisplayName(current.displayName);
        return result;
      },
      isGuest: user?.isAnonymous ?? false,
      googleAvailable: Platform.OS === 'web' || googleConfigured(),
      signInWithGoogle: async () => {
        if (!auth) return messageForAuthError('auth/not-configured');
        if (Platform.OS !== 'web') {
          // Firebase's popup needs a browser page. A phone asks Google itself and hands Firebase the result.
          try {
            const idToken = await googleIdToken();
            if (idToken) await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
            return null;
          } catch (e) {
            const code = (e as { code?: string }).code;
            // The usual text for this code is about a wrong password, which was not used here.
            return code === 'auth/invalid-credential' ? 'Google sign-in did not work. Try again.' : messageForAuthError(code);
          }
        }
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        try {
          await signInWithPopup(auth, provider);
          return null;
        } catch (e) {
          const code = (e as { code?: string }).code;
          // Closing the Google window on purpose is not an error.
          if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null;
          return messageForAuthError(code);
        }
      },
      signInWithEmail: async (email, password) => {
        const problem = checkEmail(email) ?? checkPassword(password, false);
        if (problem) return problem;
        return run(() => signInWithEmailAndPassword(auth!, email.trim(), password));
      },
      signUpWithEmail: async (details) => {
        const problem = checkSignUp(details);
        if (problem) return problem;
        return run(async () => {
          const { user: created } = await createUserWithEmailAndPassword(auth!, details.email.trim(), details.password);
          // The account exists now, so a failure here must not read as a failed sign-up. Profile can set both later.
          await Promise.allSettled([
            updateProfile(created, { displayName: joinName(details.firstName, details.lastName) }),
            savePhone(created.uid, details.phone),
          ]);
          setDisplayName(created.displayName);
        });
      },
      sendPasswordReset: async (email) => {
        const problem = checkEmail(email);
        if (problem) return problem;
        return run(() => sendPasswordResetEmail(auth!, email.trim()));
      },
      signInAsGuest: () => run(() => signInAnonymously(auth!)),
      signOut: async () => {
        if (auth) await firebaseSignOut(auth);
      },
      getIdToken: async () => {
        if (!auth?.currentUser) return null;
        return auth.currentUser.getIdToken();
      },
    };
  }, [auth, displayName, status, user]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession must be used inside SessionProvider');
  return session;
}
