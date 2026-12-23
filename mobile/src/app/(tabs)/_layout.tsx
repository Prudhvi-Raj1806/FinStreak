import { Tabs } from 'expo-router';
import { useWideWeb } from '@/ui/WebSidebar';
import { FinellaTabBar } from '@/ui/FinellaTabBar';

// The five tabs, in the Flutter bottom nav's order: Home · Txns · FIN AI · Insights · More.
// The bar itself is FinellaTabBar (green, with FIN AI raised). On the wide web the sidebar replaces it.
export default function TabsLayout() {
  const wide = useWideWeb();
  return (
    <Tabs
      tabBar={wide ? () => null : (props) => <FinellaTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="activity" options={{ title: 'Txns' }} />
      <Tabs.Screen name="ai" options={{ title: 'FIN AI' }} />
      <Tabs.Screen name="insights" options={{ title: 'Insights' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}
