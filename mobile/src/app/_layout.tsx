import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { TransactionsProvider } from '@/data/transactions';
import { ResetLedgerContext } from '@/data/reset';
import { SessionProvider, useSession } from '@/auth/session';
import { gateFor } from '@/auth/gate';
import { SyncProvider } from '@/sync/SyncProvider';
import { SignInScreen } from '@/auth/SignInScreen';
import { WebTopBar } from '@/ui/WebTopBar';
import { WebSidebar, useWideWeb } from '@/ui/WebSidebar';
import { colors } from '@/ui/theme';
import { ThemeProvider } from '@/ui/ThemeProvider';
import { PinLockProvider } from '@/auth/PinLock';
import { OnboardingGate } from '@/onboarding/OnboardingGate';
import { NotificationTaps } from '@/reminders/NotificationTaps';
import { purgeWebDocuments } from '@/data/documents';
import { useFonts } from 'expo-font';
import { FONT_FILES } from '@/ui/fonts';

/**
 * Wide web: sidebar on the left, top bar above the page (the dashboard layout).
 * Phones and narrow browsers: just the page, with the bottom tabs.
 */
function AppFrame({ children }: { children: React.ReactNode }) {
  const wide = useWideWeb();
  if (!wide) {
    return <View style={{ flex: 1 }}>{children}</View>;
  }
  return (
    <View style={{ flex: 1 }}>
      <WebTopBar />
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <WebSidebar />
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts(FONT_FILES);
  useEffect(() => {
    // Documents are never kept on the web; remove any left by an earlier build.
    void purgeWebDocuments().catch(() => undefined);
  }, []);
  if (!fontsLoaded) {
    // Hold the first frame until Open Sans is ready, so no text flashes in another face.
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }
  return (
    <ThemeProvider>
      <SessionProvider>
        <AppGate />
      </SessionProvider>
    </ThemeProvider>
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
      <PinLockProvider key={`pin-${session.uid ?? 'none'}-${epoch}`} uid={session.uid ?? 'none'}>
        <SyncProvider key={`sync-${session.uid ?? 'none'}-${epoch}`}>
          <TransactionsProvider key={`${session.uid ?? 'none'}-${epoch}`} uid={session.uid ?? 'none'}>
            <OnboardingGate uid={session.uid ?? 'none'}>
              <NotificationTaps />
              <AppFrame>
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="add-transaction" options={{ presentation: 'modal' }} />
                  <Stack.Screen name="split-transaction" />
                  <Stack.Screen name="budget-category" />
                  <Stack.Screen name="budget-alert" />
                  <Stack.Screen name="unparsed" />
                  <Stack.Screen name="lessons" />
                  <Stack.Screen name="tax" />
                  <Stack.Screen name="documents" />
                  <Stack.Screen name="reconcile" options={{ presentation: 'modal' }} />
                  <Stack.Screen name="profile" />
                  <Stack.Screen name="pin" />
                  <Stack.Screen name="help" />
                  <Stack.Screen name="about" />
                  <Stack.Screen name="finscore" />
                  <Stack.Screen name="backup" />
                  <Stack.Screen name="ai-chat" options={{ presentation: 'modal' }} />
                  <Stack.Screen name="ai-alerts" options={{ presentation: 'modal' }} />
                </Stack>
              </AppFrame>
            </OnboardingGate>
          </TransactionsProvider>
        </SyncProvider>
      </PinLockProvider>
    </ResetLedgerContext.Provider>
  );
}
