import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSession } from '@/auth/session';
import { useFinScore } from '@/data/finScore';
import { colors, makeStyles } from '@/ui/theme';
import { AvatarFace } from '@/ui/AvatarFace';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { FONT } from '@/ui/fonts';

/**
 * The Flutter app's More hub: a profile card with the FinScore, then a grid of
 * destinations. The grid tiles that are not built yet open a "Coming soon"
 * page, as they do in the Flutter app.
 */
const GREEN = '#2E7D32';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Tile = { label: string; about: string; icon: IconName } & ({ route: string } | { soon: true });

const TILES: Tile[] = [
  { label: 'Reports', about: 'Where your money went', icon: 'stats-chart-outline', route: '/reports' },
  { label: 'Split', about: 'Share bills, settle up', icon: 'swap-horizontal', route: '/split' },
  { label: 'Settings', about: 'Security, data & more', icon: 'settings-outline', route: '/settings' },
  { label: 'Tax Returns', about: 'File & manage', icon: 'document-text-outline', soon: true },
  { label: 'Money Saving', about: 'Small habits, big savings', icon: 'wallet-outline', route: '/savings' },
  { label: 'Documents', about: 'Store & organize', icon: 'folder-outline', soon: true },
  { label: 'Net Worth', about: 'All your accounts', icon: 'business-outline', route: '/accounts' },
  { label: 'Investments', about: 'Put your savings to work', icon: 'trending-up', route: '/investments' },
  { label: 'Loans', about: 'EMIs & what is left', icon: 'business-outline', route: '/loans' },
  { label: 'Goals', about: 'Track your goals', icon: 'locate-outline', route: '/goals' },
];

/** Features the Expo app has that the Flutter grid does not show, kept reachable below it. */
const MORE_TOOLS: { label: string; about?: string; route: string }[] = [
  { label: 'FINSCO breakdown', about: 'How your score is made', route: '/finscore' },
  { label: 'R-Streak', route: '/streak' },
  { label: 'Recurring payments', about: 'Subscriptions & standing instructions', route: '/recurring' },
  { label: 'Import from statement', route: '/import-statement' },
  { label: 'Import from SMS', route: '/import-sms' },
  { label: 'Import from email', route: '/import-email' },
  { label: 'Categories', about: 'Manage how your spending is labeled', route: '/categories' },
  { label: 'Tags', about: 'Manage who your transactions are for', route: '/tags' },
  { label: 'Budgets', route: '/budgets' },
  { label: 'Backup & Restore', about: 'Backup your data and restore anytime', route: '/backup' },
  { label: 'Financial lessons', about: 'Six short lessons, each with a quiz', route: '/lessons' },
  { label: 'Help & Support', route: '/help' },
  { label: 'About FinStreak', about: 'App info, terms & policies', route: '/about' },
];

export default function MoreScreen() {
  const styles = useStyles();
  const session = useSession();
  const now = useMemo(() => new Date(), []);
  const score = useFinScore(now);

  const name = session.displayName?.trim() ? session.displayName.trim() : 'FinStreak User';
  const initial = name[0].toUpperCase();
  const memberSince = session.memberSince ?? now.getFullYear();

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: 6 }]}>
      <Text style={styles.heading}>More</Text>
      <Text style={styles.subheading}>Everything you need. All in one place.</Text>

      <Pressable onPress={() => router.push('/profile')} accessibilityRole="button" style={styles.profile}>
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <AvatarFace photoURL={session.photoURL} initial={initial} size={52} textStyle={styles.avatarText} />
          </View>
          <View style={styles.avatarBadge}>
            <Ionicons name="checkmark" size={8} color="#FFFFFF" />
          </View>
        </View>
        <View style={styles.profileBody}>
          <Text style={styles.profileName}>{name}</Text>
          <Text style={styles.profileScore}>
            Financial Score: <Text style={styles.profileScoreValue}>{score}</Text>
          </Text>
          <Text style={styles.profileSince}>{`Member since ${memberSince}`}</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>

      <Text style={styles.manage}>MANAGE</Text>
      <View style={styles.grid}>
        {TILES.map((tile) => (
          <Pressable
            key={tile.label}
            accessibilityRole="button"
            accessibilityLabel={tile.label}
            onPress={() =>
              'soon' in tile
                ? router.push({ pathname: '/coming-soon', params: { title: tile.label } })
                : router.push(tile.route as never)
            }
            style={styles.tile}
          >
            <View style={styles.tileIcon}>
              <Ionicons name={tile.icon} size={30} color={colors.primary} />
            </View>
            <Text style={styles.tileLabel}>{tile.label}</Text>
            <Text style={styles.tileAbout}>{tile.about}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.manage, styles.moreTools]}>MORE TOOLS</Text>
      <View style={styles.tools}>
        {MORE_TOOLS.map((tool) => (
          <Pressable
            key={tool.label}
            accessibilityRole="button"
            onPress={() => router.push(tool.route as never)}
            style={styles.toolRow}
          >
            <View style={styles.toolBody}>
              <Text style={styles.toolLabel}>{tool.label}</Text>
              {tool.about ? <Text style={styles.toolAbout}>{tool.about}</Text> : null}
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
          </Pressable>
        ))}
      </View>
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.hub },
    content: { paddingBottom: 32 },
    heading: { paddingHorizontal: 20, fontFamily: FONT.bold, fontSize: 26, letterSpacing: -0.8, color: colors.headline },
    subheading: { paddingHorizontal: 20, marginTop: 2, fontFamily: FONT.regular, fontSize: 12, color: colors.muted },
    profile: {
      flexDirection: 'row',
      alignItems: 'center',
      marginHorizontal: 16,
      marginTop: 14,
      marginBottom: 18,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.mintBorder,
      backgroundColor: colors.surface,
      shadowColor: GREEN,
      shadowOpacity: 0.06,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
    avatarWrap: { width: 52, height: 52 },
    avatar: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: '#3E9B42',
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { fontFamily: FONT.bold, fontSize: 20, color: '#FFFFFF' },
    avatarBadge: {
      position: 'absolute',
      right: 0,
      bottom: 0,
      width: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: colors.income,
      borderWidth: 2,
      borderColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileBody: { flex: 1, marginLeft: 14 },
    profileName: { fontFamily: FONT.bold, fontSize: 16, letterSpacing: -0.3, color: colors.textDark },
    profileScore: { marginTop: 2, fontFamily: FONT.regular, fontSize: 12, color: colors.textGray },
    profileScoreValue: { fontFamily: FONT.bold, color: colors.primary },
    profileSince: { marginTop: 1, fontFamily: FONT.regular, fontSize: 11, color: colors.muted },
    chevron: { fontSize: 18, color: colors.faint },
    manage: {
      paddingHorizontal: 18,
      marginBottom: 8,
      fontFamily: FONT.bold,
      fontSize: 10,
      letterSpacing: 1.2,
      color: colors.muted,
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 14, rowGap: 10 },
    tile: { width: '33.33%', alignItems: 'center', paddingBottom: 4 },
    tileIcon: {
      width: 72,
      height: 72,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.mintBorder,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: GREEN,
      shadowOpacity: 0.07,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
    tileLabel: { marginTop: 8, textAlign: 'center', fontFamily: FONT.semibold, fontSize: 11, color: colors.chipText },
    tileAbout: { marginTop: 2, paddingHorizontal: 6, textAlign: 'center', fontFamily: FONT.regular, fontSize: 10, lineHeight: 13, color: colors.textGray },
    moreTools: { marginTop: 18 },
    tools: {
      marginHorizontal: 16,
      borderRadius: 16,
      overflow: 'hidden',
      backgroundColor: colors.surface,
    },
    toolRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.chipBorder,
    },
    toolBody: { flex: 1, marginRight: 12 },
    toolAbout: { marginTop: 1, fontFamily: FONT.regular, fontSize: 12, color: colors.textGray },
    toolLabel: { fontFamily: FONT.semibold, fontSize: 14, color: colors.textDark },
  }),
);
