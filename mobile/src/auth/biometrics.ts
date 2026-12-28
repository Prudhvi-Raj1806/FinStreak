import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

/** Whether this device has a fingerprint or face enrolled that is strong enough to open the app. */
export async function biometricsReady(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return (await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG;
  } catch {
    return false;
  }
}

/** Asks for a fingerprint or face. The device passcode does not count: the fallback is the app's own PIN. */
export async function askForBiometrics(message: string): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: message,
      cancelLabel: 'Use PIN',
      fallbackLabel: '',
      disableDeviceFallback: true,
      biometricsSecurityLevel: 'strong',
    });
    return result.success;
  } catch {
    return false;
  }
}
