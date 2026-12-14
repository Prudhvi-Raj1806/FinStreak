import { Tabs } from 'expo-router';
import { colors } from '@/ui/theme';
import { useWideWeb } from '@/ui/WebSidebar';

// Same five tabs, in the same order, as the Flutter bottom nav:
// Home · Txns (Activity) · FIN AI · Insights · More
// On the wide web the sidebar replaces this bar.
export default function TabsLayout() {
  const wide = useWideWeb();
  return (
    <Tabs
      tabBar={wide ? () => null : undefined}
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
