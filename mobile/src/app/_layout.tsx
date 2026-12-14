import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { TransactionsProvider } from '@/data/transactions';
import { ResetLedgerContext } from '@/data/reset';
import { SessionProvider, useSession } from '@/auth/session';
import { gateFor } from '@/auth/gate';
import { SyncProvider } from '@/sync/SyncProvider';
import { SignInScreen } from '@/auth/SignInScreen';
import { colors } from '@/ui/theme';

export default function RootLayout() {
  return (
    <SessionProvider>
      <AppGate />
    </SessionProvider>
  );
}

/** Shows the sign-in screen until someone is signed in. Each user gets a fresh ledger. */
function AppGate() {
  const session = useSession();
  const [epoch, setEpoch] = useState(0);
  const gate = gateFor(session.status);

  if (gate === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (gate === 'signIn') {
    return <SignInScreen />;
  }

  return (
    <ResetLedgerContext.Provider value={() => setEpoch((e) => e + 1)}>
      <SyncProvider key={`sync-${session.uid ?? 'none'}-${epoch}`}>
        <TransactionsProvider key={`${session.uid ?? 'none'}-${epoch}`}>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="add-transaction" options={{ presentation: 'modal' }} />
          </Stack>
        </TransactionsProvider>
      </SyncProvider>
    </ResetLedgerContext.Provider>
  );
}
