import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { FONT } from '@/ui/fonts';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
/** The props the Tabs layout passes its tabBar (state, navigation, descriptors). */
type BottomTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

/**
 * The Flutter app's bottom bar: a fixed green bar with five slots. FIN AI is
 * the raised white button in the middle; the other four are Home, Txns,
 * Insights and More. The green stays the same in light and dark mode.
 */
const NAV_GREEN = '#2E7D32';
const BAR_HEIGHT = 62;

const ITEMS: Record<string, { label: string; idle: IconName; active: IconName }> = {
  index: { label: 'Home', idle: 'home-outline', active: 'home' },
  activity: { label: 'Txns', idle: 'swap-horizontal', active: 'swap-horizontal' },
  insights: { label: 'Insights', idle: 'bar-chart-outline', active: 'bar-chart' },
  more: { label: 'More', idle: 'grid-outline', active: 'grid' },
};

export function FinellaTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
      <View style={styles.row}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          if (route.name === 'ai') {
            return <RaisedAi key={route.key} focused={focused} onPress={onPress} />;
          }
          const item = ITEMS[route.name];
          if (!item) return null;
          const color = focused ? '#FFFFFF' : 'rgba(255,255,255,0.6)';
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: focused }}
              onPress={onPress}
              style={styles.item}
            >
              <Ionicons name={focused ? item.active : item.idle} size={24} color={color} />
              <Text style={[styles.label, { color }]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function RaisedAi({ focused, onPress }: { focused: boolean; onPress: () => void }) {
  return (
    <View style={styles.slot}>
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel="FIN AI"
        accessibilityState={{ selected: focused }}
        onPress={onPress}
        style={styles.raised}
      >
        <View style={[styles.raisedBox, { borderColor: focused ? '#FFFFFF' : '#D8EAD0' }]}>
          <Ionicons name="sparkles" size={26} color={NAV_GREEN} />
        </View>
        <Text style={styles.raisedLabel}>FIN AI</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: NAV_GREEN },
  row: { height: BAR_HEIGHT, flexDirection: 'row' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: 3, fontFamily: FONT.bold, fontSize: 11 },
  slot: { flex: 1, alignItems: 'center' },
  raised: { position: 'absolute', top: -20, alignItems: 'center' },
  raisedBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    borderWidth: 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  raisedLabel: { marginTop: 3, fontFamily: FONT.bold, fontSize: 11, color: '#FFFFFF' },
});
