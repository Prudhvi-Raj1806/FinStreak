import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { makeStyles } from '@/ui/theme';

/** Width of the desktop sidebar, in pixels. */
export const WEB_SIDEBAR_WIDTH = 240;

/** Narrowest width that gets the desktop sidebar. Below it the phone tabs are used. */
export const WIDE_WEB_BREAKPOINT = 900;

/** True on the web when the screen is wide enough for the desktop sidebar. */
export function useWideWeb(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= WIDE_WEB_BREAKPOINT;
}

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export interface NavItem {
  label: string;
  icon: IconName;
  /** Expo route. Undefined means the feature is not in the rewrite yet. */
  route?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

// Same groups, labels and order as the Flutter web sidebar.
export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Workspace',
    items: [
      { label: 'Overview', icon: 'home-outline', route: '/' },
      { label: 'Activity', icon: 'swap-horizontal', route: '/activity' },
      { label: 'FIN AI', icon: 'sparkles-outline', route: '/ai' },
      { label: 'Insights', icon: 'bar-chart-outline', route: '/insights' },
      { label: 'More', icon: 'grid-outline', route: '/more' },
    ],
  },
  {
    title: 'Manage',
    items: [
      { label: 'Accounts', icon: 'wallet-outline', route: '/accounts' },
      { label: 'Budgets', icon: 'pie-chart-outline', route: '/budgets' },
      { label: 'Goals', icon: 'flag-outline', route: '/goals' },
      { label: 'Loans', icon: 'business-outline', route: '/loans' },
    ],
  },
  {
    title: 'Tools',
    items: [
      { label: 'Reports', icon: 'document-text-outline', route: '/reports' },
      { label: 'Split', icon: 'git-network-outline', route: '/split' },
      { label: 'Tax Returns', icon: 'receipt-outline' },
      { label: 'Documents', icon: 'folder-outline' },
      { label: 'Investments', icon: 'trending-up-outline', route: '/investments' },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = { label: 'Settings', icon: 'settings-outline', route: '/settings' };

/** Page name for a path, used in the top bar. */
export function titleFor(path: string): string {
  const all = [...NAV_GROUPS.flatMap((g) => g.items), SETTINGS_ITEM];
  const match = all.find((item) => item.route !== undefined && item.route !== '/' && (path === item.route || path.startsWith(`${item.route}/`)));
  if (match) return match.label;
  if (path === '/add-transaction') return 'New transaction';
  return path === '/' ? 'Overview' : 'FinStreak';
}

/** Dark sidebar for the wide web layout. */
export function WebSidebar() {
  const styles = useStyles();
  const router = useRouter();
  const pathname = usePathname();

  const isActive = (route?: string) =>
    route !== undefined && (route === '/' ? pathname === '/' : pathname === route || pathname.startsWith(`${route}/`));

  const renderItem = (item: NavItem) => {
    const active = isActive(item.route);
    const enabled = item.route !== undefined;
    return (
      <Pressable
        key={item.label}
        accessibilityRole="link"
        accessibilityState={{ selected: active, disabled: !enabled }}
        disabled={!enabled}
        onPress={() => item.route && router.push(item.route as never)}
        style={[styles.item, active && styles.itemActive]}
      >
        <Ionicons name={item.icon} size={18} color={active ? '#FFFFFF' : enabled ? '#B8C9BD' : '#5C7368'} />
        <Text style={[styles.itemText, !enabled && styles.itemDisabled, active && styles.itemTextActive]}>{item.label}</Text>
        {!enabled && <Text style={styles.soon}>Soon</Text>}
      </Pressable>
    );
  };

  return (
    <View style={styles.sidebar}>
      <View style={styles.brand}>
        <View style={styles.mark}>
          <Ionicons name="trending-up" size={18} color="#102E25" />
        </View>
        <Text style={styles.brandText}>FinStreak</Text>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 12 }}>
        {NAV_GROUPS.map((group) => (
          <View key={group.title}>
            <Text style={styles.groupTitle}>{group.title.toUpperCase()}</Text>
            {group.items.map(renderItem)}
          </View>
        ))}
      </ScrollView>
      <View style={styles.footer}>{renderItem(SETTINGS_ITEM)}</View>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  sidebar: {
      width: WEB_SIDEBAR_WIDTH,
      backgroundColor: '#102E25',
      paddingHorizontal: 14,
      paddingTop: 24,
      paddingBottom: 14,
    },
    brand: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 8,
      paddingBottom: 22,
    },
    mark: {
      width: 33,
      height: 33,
      borderRadius: 10,
      backgroundColor: '#BCE6BD',
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandText: {
      color: '#FFFFFF',
      fontSize: 22,
      fontWeight: '700',
    },
    groupTitle: {
      color: '#8FA69A',
      fontSize: 10,
      letterSpacing: 1.3,
      fontWeight: '700',
      paddingHorizontal: 12,
      paddingTop: 14,
      paddingBottom: 5,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 8,
    },
    itemActive: {
      backgroundColor: '#2B4E3C',
    },
    itemText: {
      color: '#B8C9BD',
      fontSize: 13,
      fontWeight: '500',
      flex: 1,
    },
    itemTextActive: {
      color: '#FFFFFF',
      fontWeight: '600',
    },
    itemDisabled: {
      color: '#5C7368',
    },
    soon: {
      color: '#8FA69A',
      fontSize: 9,
    },
    footer: {
      borderTopWidth: 1,
      borderTopColor: '#2B4E3C',
      paddingTop: 10,
    },
  }),
);
