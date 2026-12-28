import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { Account, AccountType } from '@/domain/accounts';
import { parseRupeesToPaise } from '@/domain/money';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';

/**
 * The Flutter app's bottom sheet for a new or existing account: the three type
 * cards, the name and opening balance, Save, and Delete when editing. Mount it
 * only while it is open, so each opening starts from the account it edits.
 */
const GREEN = '#2E7D32';
const RED = '#EF4444';

const TYPE_CARDS: { type: AccountType; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { type: 'cash', label: 'Cash', icon: 'wallet-outline' },
  { type: 'bank', label: 'Bank', icon: 'business-outline' },
  { type: 'credit_card', label: 'Credit Card', icon: 'card-outline' },
];

function rupeesText(paise: number): string {
  const rupees = paise / 100;
  return Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2);
}

export function NewAccountSheet({
  account,
  onClose,
  onSave,
  onDelete,
}: {
  account: Account | null;
  onClose: () => void;
  onSave: (draft: Omit<Account, 'id'>, editingId: string | null) => void;
  onDelete: (id: string) => void;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [type, setType] = useState<AccountType>(account?.type ?? 'cash');
  const [name, setName] = useState(account?.name ?? '');
  const [opening, setOpening] = useState(account ? rupeesText(account.openingPaise) : '');
  const [error, setError] = useState<string | null>(null);

  function save() {
    const trimmed = name.trim();
    if (trimmed === '') {
      setError('Please enter an account name');
      return;
    }
    const openingPaise = opening.trim() === '' ? 0 : parseRupeesToPaise(opening.trim());
    if (openingPaise === null) {
      setError('Enter the balance as a number, such as 5,000 or 1200.50.');
      return;
    }
    onSave({ name: trimmed, type, openingPaise }, account?.id ?? null);
  }

  function confirmDelete() {
    if (!account) return;
    Alert.alert('Delete account?', `“${account.name}” will be removed. This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(account.id) },
    ]);
  }

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 8 }]}>
        <View style={styles.grabber} />
        <Text style={styles.title}>{account ? 'Edit account' : 'New account'}</Text>

        <View style={styles.types}>
          {TYPE_CARDS.map((card) => {
            const selected = type === card.type;
            return (
              <Pressable
                key={card.type}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setType(card.type)}
                style={[styles.typeCard, selected && styles.typeCardOn]}
              >
                <Ionicons name={card.icon} size={26} color={selected ? '#FFFFFF' : '#9CA3AF'} />
                <Text style={[styles.typeLabel, selected && styles.typeLabelOn]}>{card.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Account name</Text>
        <TextInput
          value={name}
          onChangeText={(v) => {
            setName(v);
            setError(null);
          }}
          placeholder="e.g. Savings"
          placeholderTextColor="#D1D5DB"
          style={styles.input}
          accessibilityLabel="Account name"
        />

        <Text style={styles.label}>
          {type === 'credit_card' ? 'Amount already owed' : 'Opening balance'}
        </Text>
        <TextInput
          value={opening}
          onChangeText={(v) => {
            setOpening(v);
            setError(null);
          }}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor="#D1D5DB"
          style={styles.input}
          accessibilityLabel="Opening balance in rupees"
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable accessibilityRole="button" onPress={save} style={styles.save}>
          <Text style={styles.saveText}>{account ? 'Update Account' : 'Save account'}</Text>
        </Pressable>
        {account ? (
          <Pressable accessibilityRole="button" onPress={confirmDelete} style={styles.delete}>
            <Text style={styles.deleteText}>Delete Account</Text>
          </Pressable>
        ) : null}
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
      paddingHorizontal: 20,
      paddingTop: 12,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      backgroundColor: colors.surface,
    },
    grabber: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      marginBottom: 12,
      borderRadius: 2,
      backgroundColor: '#D1D5DB',
    },
    title: { fontFamily: FONT.bold, fontSize: 24, color: colors.textDark, marginBottom: 20 },
    types: { flexDirection: 'row', gap: 12, marginBottom: 20 },
    typeCard: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 16,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: '#E5E7EB',
      backgroundColor: colors.surface,
    },
    typeCardOn: { backgroundColor: GREEN, borderColor: GREEN },
    typeLabel: { marginTop: 8, fontFamily: FONT.semibold, fontSize: 12, color: '#374151' },
    typeLabelOn: { color: '#FFFFFF' },
    label: { marginBottom: 8, marginTop: 16, fontFamily: FONT.semibold, fontSize: 15, color: colors.textDark },
    input: {
      height: 52,
      paddingHorizontal: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.surface,
      fontFamily: FONT.medium,
      fontSize: 16,
      color: colors.textDark,
    },
    error: { marginTop: 10, fontFamily: FONT.semibold, fontSize: 13, color: RED },
    save: {
      height: 56,
      marginTop: 24,
      borderRadius: 16,
      backgroundColor: GREEN,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveText: { fontFamily: FONT.bold, fontSize: 17, color: '#FFFFFF' },
    delete: {
      height: 56,
      marginTop: 12,
      borderRadius: 16,
      borderWidth: 1.4,
      borderColor: RED,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deleteText: { fontFamily: FONT.bold, fontSize: 17, color: RED },
  }),
);
