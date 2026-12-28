import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatRupees } from '@/domain/money';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import type { ImageSourcePropType } from 'react-native';

/**
 * The Flutter app's merchant-style transaction list: a coloured initials
 * avatar with a bank logo badge, the name and lowercase category, and the
 * amount with the date underneath. Shared by the Activity list.
 */

const AVATAR_PALETTE = ['#78909C', '#8D6E63', '#7986CB', '#4DB6AC', '#AED581', '#FFB74D', '#F06292', '#9575CD'];

/** The same merchant always gets the same avatar colour. */
export function merchantAvatarColor(name: string): string {
  return AVATAR_PALETTE[name.length === 0 ? 0 : name.charCodeAt(0) % AVATAR_PALETTE.length];
}

/** Up to two uppercase initials from a merchant name. */
export function merchantInitials(name: string): string {
  const n = name.trim();
  if (n === '') return '?';
  const parts = n.split(/\s+/);
  if (parts.length >= 2 && parts[0] !== '' && parts[1] !== '') {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return n.slice(0, n.length >= 2 ? 2 : 1).toUpperCase();
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** e.g. `26 Jun '26`, as the Flutter list shows it. */
export function formatTxDate(d: Date): string {
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} '${String(d.getFullYear() % 100).padStart(2, '0')}`;
}

/** Section heading, e.g. `JUNE 2026`. */
export function MerchantSectionHeader({ label }: { label: string }) {
  const styles = useStyles();
  return <Text style={styles.sectionHeader}>{label.toUpperCase()}</Text>;
}

export function MerchantTransactionRow({
  name,
  category,
  amountPaise,
  isIncome,
  date,
  logo,
  onPress,
}: {
  name: string;
  category: string;
  amountPaise: number;
  isIncome: boolean;
  date: Date;
  /** Bank or wallet logo for the badge, or null for the initials only. */
  logo: ImageSourcePropType | null;
  onPress?: () => void;
}) {
  const styles = useStyles();
  const displayName = name.trim() === '' ? 'Unknown' : name;
  const amount = `${isIncome ? '+' : '-'}${formatRupees(Math.abs(amountPaise))}`;
  const tone = isIncome ? colors.primary : colors.expense;

  const row = (
    <View style={styles.row}>
      <View style={styles.avatarWrap}>
        <View style={[styles.avatar, { backgroundColor: merchantAvatarColor(displayName) }]}>
          <Text style={styles.avatarText}>{merchantInitials(displayName)}</Text>
        </View>
        {logo ? (
          <View style={styles.badge}>
            <Image source={logo} style={styles.badgeImage} />
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {displayName}
        </Text>
        <Text style={styles.category} numberOfLines={1}>
          {category.toLowerCase()}
        </Text>
      </View>
      <View style={styles.side}>
        <Text style={[styles.amount, { color: tone }]}>{amount}</Text>
        <Text style={styles.date}>{formatTxDate(date)}</Text>
      </View>
    </View>
  );

  return (
    <View>
      {onPress ? (
        <Pressable accessibilityRole="button" onPress={onPress}>
          {row}
        </Pressable>
      ) : (
        row
      )}
      <View style={styles.divider} />
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    sectionHeader: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 4,
      fontFamily: FONT.semibold,
      fontSize: 11,
      letterSpacing: 1.2,
      color: colors.muted,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    avatarWrap: { width: 46, height: 46 },
    avatar: {
      width: 46,
      height: 46,
      borderRadius: 23,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: '#EEEEEE',
    },
    avatarText: { fontFamily: FONT.semibold, fontSize: 15, color: '#FFFFFF' },
    badge: {
      position: 'absolute',
      left: -2,
      bottom: -2,
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 1.5,
      borderColor: '#FFFFFF',
      backgroundColor: '#FFFFFF',
      overflow: 'hidden',
    },
    badgeImage: { width: '100%', height: '100%' },
    body: { flex: 1, marginLeft: 12 },
    name: { fontFamily: FONT.semibold, fontSize: 15, color: colors.textDark },
    category: { fontFamily: FONT.regular, fontSize: 12, color: colors.muted, marginTop: 3 },
    side: { alignItems: 'flex-end', marginLeft: 8 },
    amount: { fontFamily: FONT.semibold, fontSize: 15 },
    date: { fontFamily: FONT.regular, fontSize: 12, color: colors.muted, marginTop: 3 },
    divider: {
      height: StyleSheet.hairlineWidth,
      marginLeft: 74,
      backgroundColor: colors.mintBorder,
    },
  }),
);
