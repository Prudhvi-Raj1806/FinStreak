import { BackLabel } from '@/ui/BackLabel';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { goBack } from '@/ui/nav';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';

const SUPPORT_EMAIL = 'finstreak1203@gmail.com';

const FAQS: { question: string; answer: string }[] = [
  {
    question: 'Is my data safe?',
    answer: 'Your data stays on this device and is synced to your account so you can use it on other devices. Sign-in is checked on our server for every sync.',
  },
  {
    question: 'What is a guest account?',
    answer: 'A guest account needs no email or password. Your data stays on this device. Create an account to keep it safe and use it on other devices.',
  },
  {
    question: 'How do I reconcile?',
    answer: 'Each day, enter your bank balance on the Reconcile screen. If it matches the expected balance within ₹5, your streak goes up by one day.',
  },
  {
    question: 'How do I erase my data?',
    answer: 'Settings, then Erase data. This deletes every transaction, account, budget, goal, bill, loan and split, here and on the server.',
  },
  {
    question: 'How do I lock the app?',
    answer: 'Settings, then PIN lock. Set a 4-digit PIN. The app asks for it when it opens and after it has been in the background.',
  },
];

/** Answers to common questions and a way to reach support. */
export default function HelpScreen() {
  const styles = useStyles();
  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable accessibilityRole="button" onPress={goBack}>
        <BackLabel />
      </Pressable>
      <Text style={styles.title}>Help & Support</Text>

      {FAQS.map((faq) => (
        <View key={faq.question} style={styles.card}>
          <Text style={styles.question}>{faq.question}</Text>
          <Text style={styles.answer}>{faq.answer}</Text>
        </View>
      ))}

      <View style={styles.card}>
        <Text style={styles.question}>Contact support</Text>
        <Text style={styles.answer}>Email us and we will reply as soon as we can.</Text>
        <Pressable
          accessibilityRole="link"
          style={styles.primary}
          onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=FinStreak%20support`)}
        >
          <Text style={styles.primaryText}>{SUPPORT_EMAIL}</Text>
        </Pressable>
      </View>
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32, gap: 12 },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    title: { fontSize: 22, fontWeight: '700', color: colors.textDark, marginBottom: 4 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 8 },
    question: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    answer: { fontSize: 13, color: colors.textGray, lineHeight: 19 },
    primary: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
    primaryText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  }),
);
