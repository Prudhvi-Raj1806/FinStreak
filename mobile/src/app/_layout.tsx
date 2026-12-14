import { Stack } from 'expo-router';
import { TransactionsProvider } from '@/data/transactions';

export default function RootLayout() {
  return (
    <TransactionsProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="add-transaction" options={{ presentation: 'modal' }} />
      </Stack>
    </TransactionsProvider>
  );
}
