import { Platform } from 'react-native';
import { requireNativeModule } from 'expo-modules-core';

/** A contact the user picked. Only the one contact is read, never the whole address book. */
export interface PickedContact {
  name: string;
  phone: string;
}

interface ContactPickerNative {
  pickContact(): Promise<PickedContact | null>;
}

/**
 * Opens the phone's contact picker and resolves to the chosen contact, or null if
 * the user cancels. Only Android has the picker; elsewhere this resolves to null.
 */
export async function pickContact(): Promise<PickedContact | null> {
  if (Platform.OS !== 'android') return null;
  return requireNativeModule<ContactPickerNative>('ContactPicker').pickContact();
}
