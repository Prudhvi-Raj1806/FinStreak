/**
 * Firebase web config for the app. These values are identifiers, not secrets:
 * access is enforced by Firebase Auth and the Firestore rules. They are read
 * from EXPO_PUBLIC_* variables (set them in mobile/.env.local, which is git-ignored).
 */
export interface FirebaseConfig {
  apiKey: string;
  authDomain?: string;
  projectId: string;
  appId: string;
  messagingSenderId?: string;
  storageBucket?: string;
}

export interface RawFirebaseEnv {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  appId?: string;
  messagingSenderId?: string;
  storageBucket?: string;
}

/** Returns the config when the required values are present, otherwise null. */
export function firebaseConfigFrom(env: RawFirebaseEnv): FirebaseConfig | null {
  const apiKey = env.apiKey?.trim();
  const projectId = env.projectId?.trim();
  const appId = env.appId?.trim();
  if (!apiKey || !projectId || !appId) return null;
  return {
    apiKey,
    projectId,
    appId,
    authDomain: env.authDomain?.trim() || undefined,
    messagingSenderId: env.messagingSenderId?.trim() || undefined,
    storageBucket: env.storageBucket?.trim() || undefined,
  };
}

/** Reads the config from the build's public environment. Expo only inlines literal names, so each one is spelled out. */
export function firebaseConfigFromBuild(): FirebaseConfig | null {
  return firebaseConfigFrom({
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  });
}
