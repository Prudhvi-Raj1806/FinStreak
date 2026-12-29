import { useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { forSystemScreen } from '@/auth/away';
import { useReceipt } from '@/data/receipts';
import { useLedger } from '@/data/transactions';
import { formatRupees } from '@/domain/money';
import { resolveTag } from '@/domain/tags';
import { splitMatches } from '@/domain/transactionSplits';
import { categoryStyleFor } from '@/ui/categoryCatalog';
import { confirmAction } from '@/ui/confirm';
import { CategoryPicker } from '@/ui/CategoryPicker';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';

/**
 * The Flutter app's Transaction Details sheet: the figures, a category that can
 * be corrected in place, Edit, and Delete. A transfer is two linked rows, so it
 * has no category or Edit, and Delete removes both rows.
 */
const GREEN = '#2E7D32';
const RED = '#EF4444';
const INCOME = '#22C55E';
const TRANSFER = '#1565C0';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** e.g. "09 Dec 2026 at 4:05 PM", as the Flutter sheet shows it. */
export function formatDetailDate(d: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const hour = d.getHours() % 12 === 0 ? 12 : d.getHours() % 12;
  return `${two(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()} at ${hour}:${two(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
}

export function TransactionDetailSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { uid, txns, splits, accounts, customTags, updateTxn, removeTxn } = useLedger();
  const [picking, setPicking] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const receipt = useReceipt(uid, id);

  const txn = txns.find((t) => t.id === id);
  if (!txn) return null;

  const isTransfer = txn.type === 'transfer_out' || txn.type === 'transfer_in';
  const isExpense = txn.type === 'expense';
  const accent = isTransfer ? TRANSFER : isExpense ? RED : INCOME;
  const look = categoryStyleFor(txn.category);
  const tag = resolveTag(txn.tagId, customTags);
  const nameOf = (accountId: string | null | undefined) => accounts.find((a) => a.id === accountId)?.name ?? '—';
  const other = isTransfer ? txns.find((t) => t.transferRef === txn.transferRef && t.id !== txn.id) : undefined;
  const from = txn.type === 'transfer_in' ? other : txn;
  const to = txn.type === 'transfer_in' ? txn : other;
  const money = formatRupees(txn.amountPaise);
  const split = splits.get(txn.id);
  const splitCounts = split !== undefined && splitMatches(txn, split);

  async function addReceipt(fromCamera: boolean) {
    setReceiptError(null);
    try {
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, base64: Platform.OS === 'web' };
      const result = await forSystemScreen(async () => {
        if (!fromCamera) return ImagePicker.launchImageLibraryAsync(options);
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        return permission.granted ? ImagePicker.launchCameraAsync(options) : null;
      });
      if (!result) {
        setReceiptError('Allow camera access in Settings to take a photo.');
        return;
      }
      if (result.canceled) return;
      const asset = result.assets[0];
      await receipt.attach({ uri: asset.uri, base64: asset.base64 });
    } catch {
      setReceiptError('The photo could not be saved. Try again.');
    }
  }

  async function remove() {
    if (!txn) return;
    const name = txn.payee || txn.category;
    const sure = await confirmAction('Delete Transaction?', `This will permanently delete "${name}" (${money}).`, 'Delete');
    if (!sure) return;
    receipt.remove();
    onClose();
    removeTxn(txn.id);
  }

  function edit() {
    onClose();
    router.push({ pathname: '/add-transaction', params: { id } });
  }

  function divide() {
    onClose();
    router.push({ pathname: '/split-transaction', params: { id } });
  }

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.grabber} />
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.headerSide}>
            <Text style={styles.close}>Close</Text>
          </Pressable>
          <Text style={styles.title}>Transaction Details</Text>
          <View style={styles.headerSide} />
        </View>

        <ScrollView style={styles.scroll}>
          <View style={styles.card}>
            <View style={styles.top}>
              <View style={styles.topLeft}>
                <Text style={[styles.type, { color: accent }]}>{isTransfer ? 'TRANSFER' : isExpense ? 'EXPENSE' : 'INCOME'}</Text>
                <View style={styles.categoryRow}>
                  <CategoryIcon look={look} size={32} />
                  <Text style={styles.category}>{txn.category}</Text>
                </View>
              </View>
              <Text style={[styles.amount, { color: accent }]}>{isTransfer ? money : `${isExpense ? '-' : '+'}${money}`}</Text>
            </View>

            <Row label="Date" value={formatDetailDate(txn.occurredOn)} styles={styles} />
            {isTransfer ? (
              <>
                <Row label="From" value={nameOf(from?.accountId)} styles={styles} />
                <Row label="To" value={nameOf(to?.accountId)} styles={styles} />
              </>
            ) : (
              <Row label="Account" value={nameOf(txn.accountId)} styles={styles} />
            )}
            {tag ? (
              <View style={styles.row}>
                <Text style={styles.rowLabel}>Tag</Text>
                <View style={styles.tag}>
                  <Text style={styles.tagText}>{`${tag.emoji} ${tag.label}`}</Text>
                </View>
              </View>
            ) : null}
            {txn.payee ? <Row label="Payee" value={txn.payee} styles={styles} /> : null}
            {txn.memo ? <Row label="Memo" value={txn.memo} styles={styles} /> : null}
            {!isTransfer ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Change category" onPress={() => setPicking(true)} style={styles.row}>
                <Text style={styles.rowLabel}>Category</Text>
                <View style={styles.rowEnd}>
                  <CategoryIcon look={look} size={24} />
                  <Text style={[styles.rowValue, styles.rowCategory]} numberOfLines={1}>
                    {txn.category}
                  </Text>
                  <Ionicons name="chevron-forward" size={18} color={GREEN} />
                </View>
              </Pressable>
            ) : null}
            <View style={styles.receipt}>
              <Text style={styles.rowLabel}>Receipt</Text>
              {receipt.uri ? (
                <>
                  <Image source={{ uri: receipt.uri }} style={styles.receiptImage} accessibilityLabel="Receipt photo" />
                  <Pressable accessibilityRole="button" onPress={receipt.remove} style={styles.receiptButton}>
                    <Text style={styles.receiptButtonText}>Remove photo</Text>
                  </Pressable>
                </>
              ) : (
                <View style={styles.receiptRow}>
                  <Pressable accessibilityRole="button" onPress={() => void addReceipt(true)} style={styles.receiptButton}>
                    <Text style={styles.receiptButtonText}>Take photo</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => void addReceipt(false)} style={styles.receiptButton}>
                    <Text style={styles.receiptButtonText}>Choose from library</Text>
                  </Pressable>
                </View>
              )}
              {receiptError ? <Text style={styles.receiptError}>{receiptError}</Text> : null}
            </View>
            {splitCounts
              ? split.map((line, i) => (
                  <Row key={`${line.category}-${i}`} label={line.note ? `${line.category} · ${line.note}` : line.category} value={formatRupees(line.amountPaise)} styles={styles} />
                ))
              : null}
            {split && !splitCounts ? (
              <Text style={styles.splitNote}>
                The split no longer adds up to this amount, so it is not being counted. Edit it to use it again.
              </Text>
            ) : null}
          </View>
        </ScrollView>

        {!isTransfer ? (
          <Pressable accessibilityRole="button" onPress={divide} style={styles.split}>
            <Text style={styles.splitText}>{split ? 'Edit Split' : 'Split Transaction'}</Text>
          </Pressable>
        ) : null}
        {!isTransfer ? (
          <Pressable accessibilityRole="button" onPress={edit} style={styles.edit}>
            <Text style={styles.buttonText}>Edit Transaction</Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" onPress={() => void remove()} style={styles.delete}>
          <Text style={styles.buttonText}>Delete Transaction</Text>
        </Pressable>
      </View>

      {picking ? (
        <CategoryPicker
          type={isExpense ? 'expense' : 'income'}
          selectedKey={txn.category}
          onSelect={(category) => updateTxn(txn.id, { category })}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </Modal>
  );
}

function CategoryIcon({ look, size }: { look: { icon: string; bg: string; fg: string }; size: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: look.bg, alignItems: 'center', justifyContent: 'center' }}>
      <MaterialIcons name={look.icon as React.ComponentProps<typeof MaterialIcons>['name']} size={size / 2} color={look.fg} />
    </View>
  );
}

function Row({ label, value, styles }: { label: string; value: string; styles: Styles }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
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
      maxHeight: '88%',
      paddingHorizontal: 16,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      backgroundColor: colors.surface,
    },
    grabber: { alignSelf: 'center', width: 40, height: 4, marginTop: 12, marginBottom: 8, borderRadius: 2, backgroundColor: '#D1D5DB' },
    header: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
    headerSide: { width: 60, minHeight: 44, justifyContent: 'center' },
    close: { fontFamily: FONT.semibold, fontSize: 15, color: GREEN },
    title: { flex: 1, textAlign: 'center', fontFamily: FONT.bold, fontSize: 16, color: colors.textDark },
    scroll: { flexGrow: 0, flexShrink: 1 },
    card: { marginTop: 8, borderRadius: 14, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.background },
    top: { flexDirection: 'row', paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10 },
    topLeft: { flex: 1, marginRight: 8 },
    type: { fontFamily: FONT.bold, fontSize: 11, letterSpacing: 0.8 },
    categoryRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
    category: { flexShrink: 1, marginLeft: 8, fontFamily: FONT.bold, fontSize: 18, color: colors.textDark },
    amount: { fontFamily: FONT.bold, fontSize: 22 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 44,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderTopWidth: 1,
      borderTopColor: colors.chipBorder,
    },
    receipt: { paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.chipBorder },
    receiptRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    receiptImage: { width: '100%', height: 180, borderRadius: 12, marginTop: 10, backgroundColor: colors.track },
    receiptButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: colors.primary, marginTop: 10 },
    receiptButtonText: { fontFamily: FONT.bold, fontSize: 13, color: colors.primary },
    receiptError: { marginTop: 8, fontFamily: FONT.medium, fontSize: 12, color: colors.expense },
    rowLabel: { marginRight: 16, fontFamily: FONT.medium, fontSize: 14, color: colors.textLight },
    rowValue: { flexShrink: 1, textAlign: 'right', fontFamily: FONT.semibold, fontSize: 14, color: colors.textDark },
    rowEnd: { flexShrink: 1, flexDirection: 'row', alignItems: 'center' },
    rowCategory: { marginLeft: 8, marginRight: 2, fontFamily: FONT.bold },
    tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 0.5, borderColor: colors.chipBorder, backgroundColor: colors.searchBg },
    tagText: { fontFamily: FONT.bold, fontSize: 11, color: colors.textGray },
    splitNote: { paddingHorizontal: 14, paddingVertical: 12, fontFamily: FONT.semibold, fontSize: 13, color: colors.expense },
    split: { height: 52, marginTop: 16, borderRadius: 14, borderWidth: 1.4, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
    splitText: { fontFamily: FONT.bold, fontSize: 16, color: colors.primary },
    edit: { height: 52, marginTop: 10, borderRadius: 14, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    delete: { height: 52, marginTop: 10, borderRadius: 14, backgroundColor: RED, alignItems: 'center', justifyContent: 'center' },
    buttonText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
  }),
);

type Styles = ReturnType<typeof useStyles>;
