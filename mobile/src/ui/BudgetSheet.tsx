import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import type { Budget } from '@/domain/budgets';
import { parseRupeesToPaise } from '@/domain/money';
import { categoryStyleFor } from '@/ui/categoryCatalog';
import { confirmAction } from '@/ui/confirm';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';

/**
 * The Flutter app's New budget sheet: the category (chosen from a list), the
 * monthly limit, Save, and Delete when editing. The category list is the
 * sheet's own second step, as the Flutter category picker is.
 */
const GREEN = '#2E7D32';
const RED = '#EF4444';

export function BudgetSheet({
  budget,
  categories,
  onClose,
  onSave,
  onDelete,
}: {
  budget: Budget | null;
  categories: string[];
  onClose: () => void;
  onSave: (draft: { categoryName: string; limitPaise: number }) => void;
  /** Needed only when editing. */
  onDelete?: (id: string) => void;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [category, setCategory] = useState<string | null>(budget?.categoryName ?? null);
  const [picking, setPicking] = useState(false);
  const [limit, setLimit] = useState(budget ? String(budget.limitPaise / 100) : '');
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (!category) return setError('Please select a category');
    const limitPaise = parseRupeesToPaise(limit.trim());
    if (limitPaise === null || limitPaise <= 0) return setError('Enter a budget amount greater than 0');
    onSave({ categoryName: category, limitPaise });
  }

  async function confirmDelete() {
    if (!budget) return;
    const sure = await confirmAction('Delete budget?', `The “${budget.categoryName}” budget will be removed.`, 'Delete');
    if (sure) onDelete?.(budget.id);
  }

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 8 }]}>
        <View style={styles.grabber} />
        <Text style={styles.title}>{budget ? 'Edit budget' : 'New budget'}</Text>

        {picking ? (
          <>
            <Pressable accessibilityRole="button" onPress={() => setPicking(false)} style={styles.backRow}>
              <Ionicons name="chevron-back" size={18} color={GREEN} />
              <Text style={styles.backText}>Back</Text>
            </Pressable>
            <FlatList
              data={categories}
              keyExtractor={(c) => c}
              style={styles.list}
              renderItem={({ item }) => {
                const look = categoryStyleFor(item);
                const selected = item === category;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setCategory(item);
                      setPicking(false);
                    }}
                    style={[styles.option, selected && styles.optionOn]}
                  >
                    <View style={[styles.optionIcon, { backgroundColor: look.bg }]}>
                      <MaterialIcons name={look.icon as React.ComponentProps<typeof MaterialIcons>['name']} size={20} color={look.fg} />
                    </View>
                    <Text style={styles.optionText}>{item}</Text>
                    {selected ? <Ionicons name="checkmark" size={20} color={GREEN} /> : null}
                  </Pressable>
                );
              }}
            />
          </>
        ) : (
          <>
            <Text style={styles.label}>Category</Text>
            <Pressable accessibilityRole="button" onPress={() => setPicking(true)} style={styles.select}>
              <Text style={[styles.selectText, !category && styles.selectPlaceholder]}>{category ?? 'Select category'}</Text>
              <Ionicons name="chevron-down" size={18} color="#9CA3AF" />
            </Pressable>

            <Text style={styles.label}>Monthly limit</Text>
            <TextInput
              value={limit}
              onChangeText={(v) => {
                setLimit(v);
                setError(null);
              }}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor="#D1D5DB"
              style={styles.input}
              accessibilityLabel="Monthly limit in rupees"
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable accessibilityRole="button" onPress={save} style={styles.save}>
              <Text style={styles.saveText}>{budget ? 'Update Budget' : 'Save budget'}</Text>
            </Pressable>
            {budget ? (
              <Pressable accessibilityRole="button" onPress={() => void confirmDelete()} style={styles.delete}>
                <Text style={styles.deleteText}>Delete Budget</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </View>
    </Modal>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      maxHeight: '85%',
      paddingHorizontal: 20,
      paddingTop: 12,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      backgroundColor: colors.surface,
    },
    grabber: { alignSelf: 'center', width: 40, height: 4, marginBottom: 12, borderRadius: 2, backgroundColor: '#D1D5DB' },
    title: { fontFamily: FONT.bold, fontSize: 24, color: colors.textDark, marginBottom: 16 },
    label: { marginTop: 12, marginBottom: 8, fontFamily: FONT.semibold, fontSize: 15, color: colors.textDark },
    select: {
      height: 52,
      paddingHorizontal: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.background,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    selectText: { fontFamily: FONT.medium, fontSize: 16, color: colors.textDark },
    selectPlaceholder: { color: '#9CA3AF' },
    input: {
      height: 52,
      paddingHorizontal: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.background,
      fontFamily: FONT.medium,
      fontSize: 16,
      color: colors.textDark,
    },
    error: { marginTop: 10, fontFamily: FONT.semibold, fontSize: 13, color: RED },
    save: { height: 56, marginTop: 20, borderRadius: 16, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    saveText: { fontFamily: FONT.bold, fontSize: 17, color: '#FFFFFF' },
    delete: { height: 56, marginTop: 12, borderRadius: 16, borderWidth: 1.4, borderColor: RED, alignItems: 'center', justifyContent: 'center' },
    deleteText: { fontFamily: FONT.bold, fontSize: 17, color: RED },
    backRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    backText: { marginLeft: 2, fontFamily: FONT.bold, fontSize: 15, color: GREEN },
    list: { marginBottom: 8 },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 4,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.chipBorder,
    },
    optionOn: { backgroundColor: colors.mintFill },
    optionIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    optionText: { flex: 1, fontFamily: FONT.semibold, fontSize: 15, color: colors.textDark },
  }),
);
