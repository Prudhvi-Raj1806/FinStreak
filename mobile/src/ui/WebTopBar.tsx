import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSession } from '@/auth/session';
import { usePreference } from '@/data/preferences';
import { BrandLogo } from '@/ui/BrandLogo';
import { colors, makeStyles } from '@/ui/theme';
import { WEB_SIDEBAR_WIDTH, titleFor } from '@/ui/WebSidebar';

/**
 * Top bar for the web build, the same layout as the web dashboard: the page
 * name on the left, "Add transaction" and the account avatar on the right.
 * Renders nothing on phones.
 */
export function WebTopBar() {
  const styles = useStyles();
  const router = useRouter();
  const pathname = usePathname();
  const session = useSession();
  const manualEntry = usePreference('manualEntry') === 'true';

  if (Platform.OS !== 'web') return null;

  const initial = session.email?.trim().charAt(0).toUpperCase() || 'F';

  return (
    <View style={styles.bar}>
      <View style={styles.logoCell}>
        <BrandLogo onDark size="small" />
      </View>
      <Text style={styles.breadcrumb} numberOfLines={1}>
        <Text style={styles.muted}>Workspace  /  </Text>
        <Text style={styles.title}>{titleFor(pathname)}</Text>
      </Text>
      {manualEntry ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/add-transaction')}
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}
        >
          <Text style={styles.addText}>+ Add transaction</Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Account and settings"
        onPress={() => router.push('/settings')}
        style={styles.avatar}
      >
        {session.photoURL ? (
          <Image source={{ uri: session.photoURL }} style={styles.avatarImage} accessibilityIgnoresInvertColors />
        ) : (
          <Text style={styles.avatarText}>{initial}</Text>
        )}
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  bar: {
      height: 66,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingRight: 24,
      overflow: 'hidden',
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.chipBorder,
    },
    logoCell: {
      width: WEB_SIDEBAR_WIDTH,
      height: '100%',
      justifyContent: 'center',
      paddingLeft: 22,
      backgroundColor: '#102E25',
    },
    breadcrumb: {
      flex: 1,
      fontSize: 13,
    },
    muted: {
      color: colors.textGray,
    },
    title: {
      color: colors.textDark,
      fontWeight: '600',
    },
    add: {
      backgroundColor: colors.accent,
      borderRadius: 8,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    pressed: {
      opacity: 0.85,
    },
    addText: {
      color: colors.white,
      fontWeight: '600',
      fontSize: 13,
    },
    avatar: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#E8F0E6',
    },
    avatarText: {
      color: colors.primary,
      fontWeight: '700',
    },
    avatarImage: {
      width: 34,
      height: 34,
      borderRadius: 17,
    },
  }),
);
