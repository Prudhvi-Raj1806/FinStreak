import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FirebaseConfig } from './config';

/*
 * Creates the Firebase app and its Auth client once. On the web, Firebase keeps
 * the session in the browser. On a phone, the session is kept in AsyncStorage so
 * the user stays signed in after the app closes.
 */

let cached: { app: FirebaseApp; auth: Auth } | null = null;

export function firebaseAuthClient(config: FirebaseConfig): Auth {
  if (cached) return cached.auth;
  const app = getApps().length ? getApp() : initializeApp(config);
  let auth: Auth;
  if (Platform.OS === 'web') {
    try {
      auth = initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      });
    } catch {
      auth = getAuth(app);
    }
  } else {
    try {
      // Imported here so the web build never loads the React Native persistence helper.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { getReactNativePersistence } = require('firebase/auth') as {
        getReactNativePersistence: (storage: typeof AsyncStorage) => unknown;
      };
      auth = initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage) as never,
      });
    } catch {
      auth = getAuth(app);
    }
  }
  cached = { app, auth };
  return auth;
}
