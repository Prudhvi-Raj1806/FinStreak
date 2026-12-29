import { useState } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import type { ImageSourcePropType } from 'react-native';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';

/** One choice in a picker sheet: a label, and optionally an icon, a logo or a leading emoji. */
export interface PickerOption {
  key: string;
  label: string;
  sub?: string;
  icon?: { name: string; color: string; background: string };
  logo?: ImageSourcePropType | null;
  emoji?: string;
}

/** Lets the user add a choice that is not in the list yet. */
export interface PickerCreate {
  /** The row that opens the form, and the form's title. */
  label: string;
  placeholder: string;
  submit: string;
  /** Saves the new choice. Returns its key, or why it could not be saved. */
  onCreate: (name: string) => { key: string } | { error: string };
}

/**
 * The bottom list the Flutter app uses for categories, accounts, tags and the
 * date: a title, the options with the current one ticked, and a close.
 */
export function PickerSheet({
  title,
  options,
  selectedKey,
  create,
  onSelect,
  onClose,
}: {
  title: string;
  options: PickerOption[];
  selectedKey: string | null;
  create?: PickerCreate;
  onSelect: (key: string) => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (!create) return;
    const result = create.onCreate(name ?? '');
    if ('error' in result) {
      setError(result.error);
      return;
    }
    onSelect(result.key);
    onClose();
  }

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.holder} pointerEvents="box-none">
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.grabber} />
          <Text style={styles.title}>{create && name !== null ? create.label : title}</Text>
          {create && name !== null ? (
            <View>
              <TextInput
                autoFocus
                value={name}
                onChangeText={(v) => {
                  setName(v);
                  setError(null);
                }}
                onSubmitEditing={submit}
                placeholder={create.placeholder}
                placeholderTextColor={colors.textLight}
                accessibilityLabel={create.label}
                style={styles.input}
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Pressable accessibilityRole="button" onPress={submit} style={styles.submit}>
                <Text style={styles.submitText}>{create.submit}</Text>
              </Pressable>
            </View>
          ) : (
            <FlatList
              data={options}
              keyExtractor={(o) => o.key}
              style={styles.list}
              ListFooterComponent={
                create ? (
                  <Pressable accessibilityRole="button" onPress={() => setName('')} style={styles.createRow}>
                    <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
                    <Text style={styles.createText}>{create.label}</Text>
                  </Pressable>
                ) : undefined
              }
              ListEmptyComponent={<Text style={styles.empty}>Nothing to choose yet.</Text>}
              renderItem={({ item }) => {
                const selected = item.key === selectedKey;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      onSelect(item.key);
                      onClose();
                    }}
                    style={[styles.row, selected && styles.rowOn]}
                  >
                    {item.logo ? (
                      <Image source={item.logo} style={styles.logo} />
                    ) : item.icon ? (
                      <View style={[styles.iconBox, { backgroundColor: item.icon.background }]}>
                        <MaterialIcons name={item.icon.name as React.ComponentProps<typeof MaterialIcons>['name']} size={20} color={item.icon.color} />
                      </View>
                    ) : item.emoji ? (
                      <Text style={styles.emoji}>{item.emoji}</Text>
                    ) : null}
                    <View style={styles.body}>
                      <Text style={styles.label}>{item.label}</Text>
                      {item.sub ? <Text style={styles.sub}>{item.sub}</Text> : null}
                    </View>
                    {selected ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : null}
                  </Pressable>
                );
              }}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
    holder: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end' },
    sheet: {
      maxHeight: '75%',
      paddingHorizontal: 20,
      paddingTop: 12,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      backgroundColor: colors.surface,
    },
    grabber: { alignSelf: 'center', width: 40, height: 4, marginBottom: 12, borderRadius: 2, backgroundColor: '#D1D5DB' },
    title: { fontFamily: FONT.bold, fontSize: 18, color: colors.textDark, marginBottom: 8 },
    list: { flexGrow: 0 },
    createRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
    createText: { marginLeft: 18, fontFamily: FONT.bold, fontSize: 15, color: colors.primary },
    input: {
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 12,
      backgroundColor: colors.searchBg,
      fontFamily: FONT.regular,
      fontSize: 16,
      color: colors.textDark,
    },
    error: { marginTop: 8, fontFamily: FONT.semibold, fontSize: 13, color: colors.expense },
    submit: { marginTop: 16, paddingVertical: 14, borderRadius: 12, alignItems: 'center', backgroundColor: colors.accent },
    submitText: { fontFamily: FONT.bold, fontSize: 15, color: colors.white },
    empty: { paddingVertical: 24, textAlign: 'center', fontFamily: FONT.regular, fontSize: 14, color: colors.textLight },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 4,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.chipBorder,
    },
    rowOn: { backgroundColor: colors.mintFill },
    logo: { width: 28, height: 28, borderRadius: 14, marginRight: 12 },
    iconBox: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    emoji: { width: 36, fontSize: 20, textAlign: 'center', marginRight: 12 },
    body: { flex: 1 },
    label: { fontFamily: FONT.semibold, fontSize: 15, color: colors.textDark },
    sub: { marginTop: 2, fontFamily: FONT.regular, fontSize: 12, color: colors.textLight },
  }),
);
