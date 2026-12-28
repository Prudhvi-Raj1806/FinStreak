import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AI_ALERTS, type AlertItem } from '@/ai/alerts';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/** The Flutter app's AI Alerts screen: the WhatsApp switch, the recent alerts, and the digest settings. */
const GREEN = '#2E7D32';

type Toggle = 'alert_whatsapp' | 'alert_daily_digest' | 'alert_realtime' | 'alert_weekly_summary';

const SETTINGS: { key: Toggle; label: string; subtitle: string }[] = [
  { key: 'alert_daily_digest', label: 'Daily Digest', subtitle: 'Summary of your day every evening' },
  { key: 'alert_realtime', label: 'Real-time Alerts', subtitle: 'Instant notifications for unusual activity' },
  { key: 'alert_weekly_summary', label: 'Weekly Summary', subtitle: 'Your week in finance every Sunday' },
];

export default function AiAlertsScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [alerts, setAlerts] = useState<AlertItem[]>(AI_ALERTS);
  const [toggles, setToggles] = useState<Record<Toggle, boolean>>({
    alert_whatsapp: true,
    alert_daily_digest: true,
    alert_realtime: true,
    alert_weekly_summary: true,
  });

  // Load the saved switches once. They default to on, as in the Flutter app.
  useEffect(() => {
    let alive = true;
    AsyncStorage.multiGet(Object.keys(toggles)).then((pairs) => {
      if (!alive) return;
      setToggles((current) => {
        const next = { ...current };
        for (const [key, value] of pairs) {
          if (value !== null && key in next) next[key as Toggle] = value === 'true';
        }
        return next;
      });
    });
    return () => {
      alive = false;
    };
    // The keys are fixed, so this runs once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function setToggle(key: Toggle, value: boolean) {
    setToggles((t) => ({ ...t, [key]: value }));
    void AsyncStorage.setItem(key, String(value));
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>AI Alerts</Text>
        <Ionicons name="notifications" size={22} color={GREEN} style={{ marginLeft: 8 }} />
        <View style={styles.spacer} />
        <Pressable onPress={() => setAlerts([])} accessibilityRole="button">
          <Text style={styles.clear}>Clear all</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.whatsapp}>
          <View style={styles.whatsappIcon}>
            <Ionicons name="chatbubble" size={22} color="#FFFFFF" />
          </View>
          <View style={styles.whatsappBody}>
            <View style={styles.whatsappTitleRow}>
              <Text style={styles.whatsappTitle}>WhatsApp Alerts</Text>
              <View style={styles.activePill}>
                <Text style={styles.activeText}>Active</Text>
              </View>
            </View>
            <Text style={styles.whatsappSub}>Get alerts on WhatsApp</Text>
          </View>
          <Switch
            value={toggles.alert_whatsapp}
            onValueChange={(v) => setToggle('alert_whatsapp', v)}
            trackColor={{ false: colors.chipBorder, true: GREEN }}
            thumbColor="#FFFFFF"
          />
        </View>

        <Text style={styles.sectionLabel}>RECENT ALERTS</Text>
        {alerts.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="notifications-off-outline" size={48} color="#D1D5DB" />
            <Text style={styles.emptyText}>No alerts</Text>
          </View>
        ) : (
          alerts.map((a) => <AlertCard key={a.id} alert={a} />)
        )}

        <Text style={styles.settingsTitle}>Settings</Text>
        <View style={styles.settingsCard}>
          {SETTINGS.map((s, i) => (
            <View key={s.key}>
              {i > 0 ? <View style={styles.divider} /> : null}
              <View style={styles.toggleRow}>
                <View style={styles.toggleBody}>
                  <Text style={styles.toggleLabel}>{s.label}</Text>
                  <Text style={styles.toggleSub}>{s.subtitle}</Text>
                </View>
                <Switch
                  value={toggles[s.key]}
                  onValueChange={(v) => setToggle(s.key, v)}
                  trackColor={{ false: colors.chipBorder, true: GREEN }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function AlertCard({ alert }: { alert: AlertItem }) {
  const styles = useStyles();
  return (
    <View style={styles.alertCard}>
      <View style={[styles.accent, { backgroundColor: alert.borderColor }]} />
      <View style={styles.alertBody}>
        <View style={[styles.alertIcon, { backgroundColor: alert.iconBg }]}>
          <Ionicons name={alert.icon} size={18} color={alert.iconColor} />
        </View>
        <View style={styles.alertText}>
          <Text style={styles.alertTitle}>{alert.title}</Text>
          <Text style={styles.alertBodyText}>{alert.body}</Text>
          <Text style={styles.alertTime}>{alert.timeAgo}</Text>
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingBottom: 12,
      backgroundColor: colors.surface,
    },
    back: { padding: 4, marginRight: 4 },
    title: { fontFamily: FONT.bold, fontSize: 20, color: GREEN },
    spacer: { flex: 1 },
    clear: { fontFamily: FONT.medium, fontSize: 13, color: colors.textLight, paddingHorizontal: 8 },
    content: { padding: 16, paddingBottom: 32 },
    whatsapp: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    whatsappIcon: {
      width: 40,
      height: 40,
      borderRadius: 10,
      backgroundColor: '#25D366',
      alignItems: 'center',
      justifyContent: 'center',
    },
    whatsappBody: { flex: 1, marginLeft: 12 },
    whatsappTitleRow: { flexDirection: 'row', alignItems: 'center' },
    whatsappTitle: { fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
    activePill: {
      marginLeft: 8,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 10,
      backgroundColor: '#DCFCE7',
    },
    activeText: { fontFamily: FONT.bold, fontSize: 10, color: '#065F46' },
    whatsappSub: { marginTop: 2, fontFamily: FONT.regular, fontSize: 11, color: colors.textLight },
    sectionLabel: {
      marginTop: 20,
      marginBottom: 10,
      fontFamily: FONT.bold,
      fontSize: 11,
      letterSpacing: 0.8,
      color: colors.textLight,
    },
    empty: { alignItems: 'center', paddingVertical: 32 },
    emptyText: { marginTop: 12, fontFamily: FONT.semibold, fontSize: 15, color: colors.textLight },
    alertCard: {
      flexDirection: 'row',
      marginBottom: 8,
      overflow: 'hidden',
      borderTopRightRadius: 12,
      borderBottomRightRadius: 12,
      borderWidth: 0.5,
      borderColor: colors.searchBg,
      backgroundColor: colors.surface,
    },
    accent: { width: 4 },
    alertBody: { flex: 1, flexDirection: 'row', padding: 12 },
    alertIcon: { width: 36, height: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    alertText: { flex: 1, marginLeft: 10 },
    alertTitle: { fontFamily: FONT.bold, fontSize: 13, color: colors.textDark },
    alertBodyText: { marginTop: 3, fontFamily: FONT.medium, fontSize: 12, lineHeight: 17, color: colors.textGray },
    alertTime: { marginTop: 5, fontFamily: FONT.regular, fontSize: 11, color: colors.textLight },
    settingsTitle: { marginTop: 20, marginBottom: 12, fontFamily: FONT.bold, fontSize: 18, color: colors.textDark },
    settingsCard: {
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 16, backgroundColor: colors.searchBg },
    toggleRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
    toggleBody: { flex: 1 },
    toggleLabel: { fontFamily: FONT.semibold, fontSize: 14, color: colors.chipText },
    toggleSub: { marginTop: 2, fontFamily: FONT.regular, fontSize: 11, color: colors.textLight },
  }),
);
