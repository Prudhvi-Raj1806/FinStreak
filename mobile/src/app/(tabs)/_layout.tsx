import { Tabs } from 'expo-router';
import { colors } from '@/ui/theme';

// Same five tabs, in the same order, as the Flutter bottom nav:
// Home · Txns (Activity) · FIN AI · Insights · More
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textGray,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="activity" options={{ title: 'Txns' }} />
      <Tabs.Screen name="ai" options={{ title: 'FIN AI' }} />
      <Tabs.Screen name="insights" options={{ title: 'Insights' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}
