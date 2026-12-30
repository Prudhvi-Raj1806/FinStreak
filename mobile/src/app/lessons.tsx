import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSession } from '@/auth/session';
import { useLessonResults, recordLesson } from '@/data/lessonStore';
import { LESSONS, type Lesson } from '@/domain/lessons';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * Financial lessons: read a short lesson, answer its one question, and see the
 * answer. Answers count toward the FinScore Financial Learning part.
 */
const GREEN = '#2E7D32';
const RED = '#D32F2F';

export default function LessonsScreen() {
  const insets = useSafeAreaInsets();
  const session = useSession();
  const uid = session.uid ?? null;
  const results = useLessonResults(uid);
  const [open, setOpen] = useState<Lesson | null>(null);
  const [picked, setPicked] = useState<number | null>(null);

  function openLesson(lesson: Lesson) {
    setOpen(lesson);
    setPicked(null);
  }

  function answer(lesson: Lesson, index: number) {
    if (picked !== null) return;
    setPicked(index);
    recordLesson(uid, lesson.id, index === lesson.answer);
  }

  if (open) {
    const right = picked !== null && picked === open.answer;
    return (
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => setOpen(null)} accessibilityRole="button" accessibilityLabel="Back to lessons" style={styles.back}>
          <Ionicons name="chevron-back" size={20} color="#111827" />
        </Pressable>
        <Text style={styles.title}>{open.title}</Text>
        <Text style={styles.body}>{open.body}</Text>
        <Text style={styles.question}>{open.question}</Text>
        {open.options.map((option, i) => {
          const isPicked = picked === i;
          return (
            <Pressable
              key={option}
              onPress={() => answer(open, i)}
              accessibilityRole="button"
              style={[styles.option, isPicked && (i === open.answer ? styles.optionRight : styles.optionWrong)]}
            >
              <Text style={styles.optionText}>{option}</Text>
            </Pressable>
          );
        })}
        {picked !== null ? (
          <Text style={[styles.feedback, { color: right ? GREEN : RED }]}>
            {right ? 'Right.' : `Not quite. The answer is: ${open.options[open.answer]}.`}
          </Text>
        ) : null}
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}>
      <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
        <Ionicons name="chevron-back" size={20} color="#111827" />
      </Pressable>
      <Text style={styles.title}>Financial lessons</Text>
      <Text style={styles.sub}>Six short lessons. Each one has a question at the end.</Text>
      {LESSONS.map((lesson) => {
        const result = results[lesson.id];
        return (
          <Pressable key={lesson.id} onPress={() => openLesson(lesson)} accessibilityRole="button" style={styles.card}>
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>{lesson.title}</Text>
              <Text style={styles.cardSub}>
                {result ? (result.score === 100 ? 'Answered correctly' : 'Answered, try again') : 'Not started'}
              </Text>
            </View>
            <Ionicons name={result ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={result ? GREEN : '#9CA3AF'} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7FAF4' },
  content: { padding: 16, gap: 12 },
  back: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  title: { fontFamily: FONT.bold, fontSize: 22, color: '#111827' },
  sub: { fontFamily: FONT.regular, fontSize: 13, color: '#6B7280' },
  body: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: '#111827' },
  question: { fontFamily: FONT.bold, fontSize: 15, color: '#111827', marginTop: 8 },
  option: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 14, backgroundColor: '#FFFFFF' },
  optionRight: { borderColor: GREEN, backgroundColor: '#EAF5E4' },
  optionWrong: { borderColor: RED, backgroundColor: '#FEF0EE' },
  optionText: { fontFamily: FONT.regular, fontSize: 14, color: '#111827' },
  feedback: { fontFamily: FONT.bold, fontSize: 14, marginTop: 4 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14 },
  cardBody: { flex: 1, gap: 2 },
  cardTitle: { fontFamily: FONT.bold, fontSize: 15, color: '#111827' },
  cardSub: { fontFamily: FONT.regular, fontSize: 12, color: '#6B7280' },
});
