import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { forSystemScreen } from '@/auth/away';
import { useSession } from '@/auth/session';
import { useDocuments } from '@/data/documents';
import { cleanDocumentName, DOCUMENT_KINDS, documentsByKind, isPdf, MAX_DOCUMENT_NAME, type DocumentKind } from '@/domain/documents';
import { reportDate } from '@/domain/reportHtml';
import { openDocument } from '@/files/documents';
import { BackLabel } from '@/ui/BackLabel';
import { confirmAction } from '@/ui/confirm';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/** Keeps the user's documents (photos and PDFs) on this phone, grouped by kind. */
export default function DocumentsScreen() {
  const styles = useStyles();
  const session = useSession();
  const { documents, loaded, add, remove } = useDocuments(session.uid ?? null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<DocumentKind>('Tax');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const groups = documentsByKind(documents);

  // The browser keeps its storage after sign-out, so documents are not kept on the web.
  if (Platform.OS === 'web') {
    return (
      <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={() => goBack()}>
            <BackLabel />
          </Pressable>
          <Text style={styles.title}>Documents</Text>
          <View style={{ width: 56 }} />
        </View>
        <Text style={styles.intro}>
          Documents are kept on the FinStreak phone app only, so they are not stored in this browser. Open the app on
          your phone to add them.
        </Text>
      </ScreenScroll>
    );
  }

  async function addDocument() {
    if (busy) return;
    setError(null);
    const title = cleanDocumentName(name);
    if (!title) {
      setError('Give the document a name first.');
      return;
    }
    try {
      const picked = await forSystemScreen(() =>
        DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true }),
      );
      if (picked.canceled) return;
      const asset = picked.assets[0];
      setBusy(true);
      await add({ uri: asset.uri, name: asset.name }, { name: title, kind });
      setName('');
    } catch {
      setError('The document could not be saved. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function open(uri: string, title: string) {
    setError(null);
    try {
      await openDocument(uri, title);
    } catch {
      setError('The document could not be opened.');
    }
  }

  async function removeOne(id: string, title: string) {
    const ok = await confirmAction('Remove this document?', `${title} will be deleted from this phone.`, 'Remove');
    if (ok) remove(id);
  }

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>Documents</Text>
        <View style={{ width: 56 }} />
      </View>

      <Text style={styles.intro}>
        Photos and PDFs kept on this phone only. They are not backed up or sent to another phone.
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="e.g. PAN card, car insurance"
          placeholderTextColor="#D1D5DB"
          maxLength={MAX_DOCUMENT_NAME}
          style={styles.field}
          accessibilityLabel="Document name"
        />
        <Text style={styles.label}>Kind</Text>
        <View style={styles.chips}>
          {DOCUMENT_KINDS.map((k) => {
            const active = k === kind;
            return (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setKind(k)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{k}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy, disabled: busy }}
          disabled={busy}
          onPress={() => void addDocument()}
          style={[styles.addButton, busy && styles.busy]}
        >
          <Ionicons name="add-circle-outline" size={18} color={colors.white} />
          <Text style={styles.addText}>{busy ? 'Saving…' : 'Choose a photo or PDF'}</Text>
        </Pressable>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>

      {!loaded ? null : groups.length === 0 ? (
        <Text style={styles.empty}>No documents yet. Add your PAN card, insurance papers or tax receipts.</Text>
      ) : (
        groups.map((group) => (
          <View key={group.kind}>
            <Text style={styles.section}>{group.kind}</Text>
            <View style={styles.card}>
              {group.items.map((doc, index) => (
                <View key={doc.id} style={[styles.row, index > 0 && styles.rowBorder]}>
                  {isPdf(doc.uri) ? (
                    <View style={styles.thumb}>
                      <Ionicons name="document-text-outline" size={22} color={colors.primary} />
                    </View>
                  ) : (
                    <Image source={{ uri: doc.uri }} style={styles.thumb} accessibilityIgnoresInvertColors />
                  )}
                  <View style={styles.body}>
                    <Text style={styles.name}>{doc.name}</Text>
                    <Text style={styles.meta}>Added {reportDate(new Date(doc.addedAt))}</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${doc.name}`}
                    onPress={() => void open(doc.uri, doc.name)}
                    style={styles.iconButton}
                  >
                    <Ionicons name="share-outline" size={20} color={colors.primary} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${doc.name}`}
                    onPress={() => void removeOne(doc.id, doc.name)}
                    style={styles.iconButton}
                  >
                    <Ionicons name="trash-outline" size={20} color={colors.expense} />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        ))
      )}
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontFamily: FONT.bold, fontSize: 18, color: colors.textDark },
    intro: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: colors.textGray, marginBottom: 14 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 4 },
    label: { fontSize: 12, fontFamily: FONT.semibold, color: colors.textGray, marginTop: 6, marginBottom: 6 },
    field: {
      minHeight: 44,
      paddingHorizontal: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      fontFamily: FONT.regular,
      fontSize: 14,
      color: colors.textDark,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: colors.chipBorder,
      backgroundColor: colors.background,
    },
    chipActive: { backgroundColor: colors.accent, borderColor: colors.primary },
    chipText: { fontSize: 12, fontFamily: FONT.bold, color: colors.chipText },
    chipTextActive: { color: colors.white },
    addButton: {
      marginTop: 14,
      minHeight: 46,
      borderRadius: 14,
      backgroundColor: colors.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    busy: { opacity: 0.6 },
    addText: { fontSize: 14, fontFamily: FONT.bold, color: colors.white },
    error: { marginTop: 10, fontSize: 13, fontFamily: FONT.semibold, color: colors.expense },
    empty: { marginTop: 8, color: colors.textGray, fontSize: 14 },
    section: { fontSize: 12, fontFamily: FONT.bold, color: colors.textGray, marginTop: 20, marginBottom: 8 },
    row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
    rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.chipBorder },
    thumb: {
      width: 44,
      height: 44,
      borderRadius: 10,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    body: { flex: 1 },
    name: { fontSize: 14, fontFamily: FONT.semibold, color: colors.textDark },
    meta: { marginTop: 2, fontSize: 12, color: colors.textGray },
    iconButton: { padding: 8 },
  }),
);
