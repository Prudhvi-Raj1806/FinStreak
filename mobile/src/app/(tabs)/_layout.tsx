import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/ui/theme';
import { useWideWeb } from '@/ui/WebSidebar';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function tabIcon(name: IconName) {
  function TabIcon({ color, size }: { color: unknown; size: number }) {
    return <Ionicons name={name} size={size} color={color as string} />;
  }
  return TabIcon;
}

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
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.chipBorder },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('home-outline') }} />
      <Tabs.Screen name="activity" options={{ title: 'Txns', tabBarIcon: tabIcon('swap-horizontal') }} />
      <Tabs.Screen name="ai" options={{ title: 'FIN AI', tabBarIcon: tabIcon('sparkles-outline') }} />
      <Tabs.Screen name="insights" options={{ title: 'Insights', tabBarIcon: tabIcon('bar-chart-outline') }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: tabIcon('grid-outline') }} />
    </Tabs>
  );
}
