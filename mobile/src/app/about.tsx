import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { BackLabel } from '@/ui/BackLabel';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';

const LINKS: { label: string; url: string }[] = [
  { label: 'Terms of use', url: 'https://www.finstreak.app/terms' },
  { label: 'Privacy policy', url: 'https://www.finstreak.app/privacy' },
  { label: 'Delete your account', url: 'https://www.finstreak.app/account-deletion' },
];

/** The app's version and its terms and policies, which live on the website. */
export default function AboutScreen() {
  const styles = useStyles();
  const version = Constants.expoConfig?.version;
  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable accessibilityRole="button" onPress={goBack}>
        <BackLabel />
      </Pressable>
      <Text style={styles.title}>About FinStreak</Text>
      <Text style={styles.body}>
        FinStreak helps you track your money and build the habit of checking it every day. It does not give investment advice.
      </Text>
      {version ? <Text style={styles.version}>{`Version ${version}`}</Text> : null}
      <View style={styles.card}>
        {LINKS.map((link) => (
          <Pressable key={link.url} accessibilityRole="link" onPress={() => void Linking.openURL(link.url)} style={styles.row}>
            <Text style={styles.label}>{link.label}</Text>
            <Ionicons name="open-outline" size={18} color={colors.textLight} />
          </Pressable>
        ))}
      </View>
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32 },
    title: { marginTop: 12, fontFamily: FONT.bold, fontSize: 24, color: colors.textDark },
    body: { marginTop: 8, fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: colors.textGray },
    version: { marginTop: 8, fontFamily: FONT.semibold, fontSize: 13, color: colors.textGray },
    card: { marginTop: 20, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface },
    row: {
      minHeight: 52,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.chipBorder,
    },
    label: { fontFamily: FONT.semibold, fontSize: 15, color: colors.textDark },
  }),
);
