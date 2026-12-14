import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { firebaseConfigFromBuild } from './config';
import { firebaseAuthClient } from './firebase';
import { gateFor, type AuthStatus } from './gate';
import { checkEmail, checkPassword, messageForAuthError } from './validation';

export { gateFor };
export type { AuthStatus };

export interface Session {
  status: AuthStatus;
  /** False when the build has no Firebase config. Sign-in is then unavailable. */
  configured: boolean;
  uid: string | null;
  email: string | null;
  isGuest: boolean;
  signInWithEmail: (email: string, password: string) => Promise<string | null>;
  signUpWithEmail: (email: string, password: string) => Promise<string | null>;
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
  const [status, setStatus] = useState<AuthStatus>(auth ? 'loading' : 'signedOut');

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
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
      isGuest: user?.isAnonymous ?? false,
      signInWithEmail: async (email, password) => {
        const problem = checkEmail(email) ?? checkPassword(password, false);
        if (problem) return problem;
        return run(() => signInWithEmailAndPassword(auth!, email.trim(), password));
      },
      signUpWithEmail: async (email, password) => {
        const problem = checkEmail(email) ?? checkPassword(password, true);
        if (problem) return problem;
        return run(() => createUserWithEmailAndPassword(auth!, email.trim(), password));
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
  }, [auth, status, user]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession must be used inside SessionProvider');
  return session;
}
