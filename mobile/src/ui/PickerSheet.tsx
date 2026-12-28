import { FlatList, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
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

/**
 * The bottom list the Flutter app uses for categories, accounts, tags and the
 * date: a title, the options with the current one ticked, and a close.
 */
export function PickerSheet({
  title,
  options,
  selectedKey,
  onSelect,
  onClose,
}: {
  title: string;
  options: PickerOption[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.grabber} />
        <Text style={styles.title}>{title}</Text>
        <FlatList
          data={options}
          keyExtractor={(o) => o.key}
          style={styles.list}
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
