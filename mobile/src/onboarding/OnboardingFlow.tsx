import { useState, type ComponentProps } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLedger } from '@/data/transactions';
import { usePinLock } from '@/auth/PinLock';
import { ACCOUNT_TYPES, type AccountType } from '@/domain/accounts';
import { parseRupeesToPaise } from '@/domain/money';
import { PinPad } from '@/ui/PinPad';
import { FONT } from '@/ui/fonts';
import { colors, makeStyles } from '@/ui/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
type Step = 'welcome' | 'currency' | 'create' | 'confirm' | 'account';

const isWeb = Platform.OS === 'web';

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'shield-checkmark-outline', title: 'Privacy-first', text: 'No bank login needed. You choose what to add.' },
  isWeb
    ? { icon: 'sync-outline', title: 'Synced everywhere', text: 'Your phone and web show the same data.' }
    : { icon: 'cloud-offline-outline', title: 'Works offline', text: 'Track expenses anywhere, anytime.' },
  { icon: 'lock-closed-outline', title: 'Locked with a PIN', text: 'Only you can see your numbers.' },
];

const CURRENCIES = [
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
];

/** Where the chosen currency is remembered. As in the Flutter app, nothing reads it yet: amounts are in rupees. */
export const CURRENCY_KEY = 'finstreak:currency';

const DEFAULT_NAME: Record<AccountType, string> = {
  cash: 'My Wallet',
  bank: 'My Bank',
  credit_card: 'My Card',
};

const TYPE_LABEL: Record<AccountType, string> = {
  cash: 'Cash',
  bank: 'Bank',
  credit_card: 'Credit card',
};

const TYPE_ICON: Record<AccountType, IconName> = {
  cash: 'wallet-outline',
  bank: 'business-outline',
  credit_card: 'card-outline',
};

/** Empty or "0" means no opening balance. Anything else must be a valid amount. */
function balanceToPaise(text: string): number | null {
  const t = text.trim();
  if (t === '' || /^0(\.0{1,2})?$/.test(t)) return 0;
  return parseRupeesToPaise(t);
}

/**
 * First-run setup: welcome, currency, a PIN, then the first account. Calls onDone
 * once the first account is saved.
 */
export function OnboardingFlow({ onDone }: { onDone: () => void }) {
  const styles = useStyles();
  const pin = usePinLock();
  const { addAccount } = useLedger();

  const [step, setStep] = useState<Step>('welcome');
  const [currency, setCurrency] = useState('INR');
  const [firstPin, setFirstPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const [type, setType] = useState<AccountType>('cash');
  const [name, setName] = useState(DEFAULT_NAME.cash);
  const [balance, setBalance] = useState('0');
  const [accountError, setAccountError] = useState<string | null>(null);

  const onCreatePin = (digits: string) => {
    setFirstPin(digits);
    setPinError(null);
    setStep('confirm');
  };

  const onConfirmPin = async (digits: string) => {
    if (digits !== firstPin) {
      setPinError("PINs don't match. Try again.");
      return;
    }
    if (!(await pin.setPin(digits))) {
      setPinError('Could not save the PIN. Try again.');
      return;
    }
    setStep('account');
  };

  const saveCurrency = () => {
    // Remembering it is best effort. Setup must not stop on it.
    void AsyncStorage.setItem(CURRENCY_KEY, currency).catch(() => {});
    setStep('create');
  };

  const chooseType = (next: AccountType) => {
    setType(next);
    setName(DEFAULT_NAME[next]);
  };

  const startTracking = () => {
    const openingPaise = balanceToPaise(balance);
    if (openingPaise === null) {
      setAccountError('Enter the balance as a number, such as 5,000 or 1200.50.');
      return;
    }
    const trimmed = name.trim() === '' ? DEFAULT_NAME[type] : name.trim();
    addAccount({ name: trimmed, type, openingPaise });
    onDone();
  };

  if (step === 'welcome') {
    return (
      <View style={styles.screen}>
        <ScrollView contentContainerStyle={styles.welcome}>
          <View style={styles.hero}>
            <Image source={require('../../assets/icon.png')} style={styles.appIcon} accessibilityLabel="FinStreak" />
            <Text style={styles.appName}>FinStreak</Text>
            <Text style={styles.tagline}>Your money. Your clarity. Your future.</Text>
          </View>
          <View style={styles.features}>
            {FEATURES.map((f) => (
              <View key={f.title} style={styles.featureCard}>
                <View style={styles.featureIcon}>
                  <Ionicons name={f.icon} size={22} color={colors.textDark} />
                </View>
                <View style={styles.featureText}>
                  <Text style={styles.featureTitle}>{f.title}</Text>
                  <Text style={styles.featureBody}>{f.text}</Text>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
        <Pressable accessibilityRole="button" onPress={() => setStep('currency')} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
          <Text style={styles.primaryText}>Get started</Text>
        </Pressable>
      </View>
    );
  }

  if (step === 'currency') {
    return (
      <View style={styles.screen}>
        <View style={styles.currencyHead}>
          <Text style={styles.title}>Choose your currency</Text>
          <Text style={styles.currencySub}>FinStreak shows amounts in ₹ for now. We will remember your choice.</Text>
        </View>
        <ScrollView style={styles.currencyList} accessibilityRole="radiogroup">
          {CURRENCIES.map((c) => {
            const selected = c.code === currency;
            return (
              <Pressable
                key={c.code}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={`${c.code}, ${c.name}`}
                onPress={() => setCurrency(c.code)}
                style={[styles.currencyCard, selected && styles.currencyCardSelected]}
              >
                <View style={[styles.symbol, selected && styles.symbolSelected]}>
                  <Text style={[styles.symbolText, selected && styles.symbolTextSelected]}>{c.symbol}</Text>
                </View>
                <View style={styles.featureText}>
                  <Text style={styles.currencyCode}>{c.code}</Text>
                  <Text style={styles.currencyName}>{c.name}</Text>
                </View>
                {selected ? <Ionicons name="checkmark" size={22} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
        <Pressable accessibilityRole="button" onPress={saveCurrency} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
          <Text style={styles.primaryText}>Continue</Text>
        </Pressable>
      </View>
    );
  }

  if (step === 'create') {
    return (
      <View style={styles.screen}>
        <View style={styles.pinHead}>
          <Text style={styles.title}>Create a 4-digit PIN</Text>
          <Text style={styles.subtitle}>{"You'll use this PIN to unlock FinStreak."}</Text>
        </View>
        <PinPad onComplete={onCreatePin} />
      </View>
    );
  }

  if (step === 'confirm') {
    return (
      <View style={styles.screen}>
        <View style={styles.pinHead}>
          <Text style={styles.title}>Confirm your PIN</Text>
          <Text style={styles.subtitle}>Enter the same PIN again to confirm.</Text>
        </View>
        <PinPad onComplete={onConfirmPin} error={pinError} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.accountBody}>
        <Text style={styles.title}>Add your first account</Text>
        <Text style={[styles.subtitle, styles.left]}>Where do you keep your money?</Text>

        <View style={styles.types}>
          {ACCOUNT_TYPES.map((t) => {
            const selected = t === type;
            return (
              <Pressable
                key={t}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => chooseType(t)}
                style={[styles.typeCard, selected && styles.typeCardSelected]}
              >
                <Ionicons name={TYPE_ICON[t]} size={26} color={selected ? colors.white : colors.textLight} />
                <Text style={[styles.typeLabel, selected && styles.typeLabelSelected]}>{TYPE_LABEL[t]}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>ACCOUNT NAME</Text>
          <TextInput value={name} onChangeText={setName} style={styles.input} accessibilityLabel="Account name" />
        </View>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>OPENING BALANCE</Text>
          <TextInput
            value={balance}
            onChangeText={setBalance}
            keyboardType="decimal-pad"
            style={[styles.input, styles.balanceInput]}
            accessibilityLabel="Opening balance in rupees"
          />
          <Text style={styles.hint}>Leave at 0 if you prefer to set it later</Text>
        </View>

        {accountError ? <Text style={styles.error}>{accountError}</Text> : null}
      </ScrollView>

      <Pressable accessibilityRole="button" onPress={startTracking} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
        <Text style={styles.primaryText}>Start tracking</Text>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background, paddingTop: 56, paddingHorizontal: 20, paddingBottom: 24 },
    welcome: { flexGrow: 1, justifyContent: 'center', gap: 28 },
    hero: { alignItems: 'center', gap: 14 },
    appIcon: { width: 90, height: 90, borderRadius: 22 },
    appName: { fontFamily: FONT.bold, fontSize: 36, color: colors.textDark },
    tagline: { fontSize: 15, color: '#9CA3AF', textAlign: 'center' },
    features: { gap: 12 },
    featureCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      padding: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    featureIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.searchBg,
    },
    featureText: { flex: 1 },
    featureTitle: { fontSize: 15, fontWeight: '600', color: colors.textDark },
    featureBody: { fontSize: 13, color: colors.textGray, marginTop: 3, lineHeight: 18 },
    currencyHead: { paddingBottom: 16, gap: 6 },
    currencySub: { fontSize: 14, color: colors.textGray },
    currencyList: { flex: 1, marginBottom: 12 },
    currencyCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      marginBottom: 10,
      padding: 16,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    currencyCardSelected: { borderColor: colors.primary, backgroundColor: colors.mintFill },
    symbol: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.searchBg },
    symbolSelected: { backgroundColor: colors.accent },
    symbolText: { fontSize: 18, fontWeight: '600', color: colors.chipText },
    symbolTextSelected: { color: colors.white },
    currencyCode: { fontSize: 16, fontWeight: '700', color: colors.textDark },
    currencyName: { fontSize: 13, color: colors.textGray },
    pinHead: { alignItems: 'center', marginTop: 40, gap: 8 },
    title: { fontSize: 24, fontWeight: '700', color: colors.textDark },
    subtitle: { fontSize: 14, color: colors.textGray, textAlign: 'center' },
    left: { textAlign: 'left' },
    accountBody: { paddingTop: 24, gap: 14, paddingBottom: 16 },
    types: { flexDirection: 'row', gap: 10 },
    typeCard: {
      flex: 1,
      alignItems: 'center',
      gap: 8,
      paddingVertical: 16,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    typeCardSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
    typeLabel: { fontSize: 12, fontWeight: '600', color: colors.chipText },
    typeLabelSelected: { color: colors.white },
    field: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
      gap: 4,
    },
    fieldLabel: { fontSize: 11, fontWeight: '600', color: colors.textLight, letterSpacing: 0.8 },
    input: { fontSize: 16, fontWeight: '500', color: colors.textDark, paddingVertical: 4 },
    balanceInput: { fontSize: 20 },
    hint: { fontSize: 12, color: colors.textLight },
    error: { fontSize: 13, color: colors.expense },
    primary: {
      height: 56,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.accent,
    },
    primaryText: { fontSize: 17, fontWeight: '600', color: colors.white },
    pressed: { opacity: 0.85 },
  }),
);
