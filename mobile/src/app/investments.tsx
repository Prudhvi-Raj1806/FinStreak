import { BackLabel } from '@/ui/BackLabel';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useDeviceNotes } from '@/data/deviceNotes';
import { useLedger } from '@/data/transactions';
import { formatRupees, parseRupeesToPaise } from '@/domain/money';
import {
  HOLDING_TYPES,
  HOLDING_TYPE_LABEL,
  allocationOf,
  monthlySipTotal,
  summarize,
  type HoldingType,
  type SipFrequency,
  type StoredHolding,
  type StoredSip,
} from '@/domain/investments';
import { reportDate } from '@/domain/reportHtml';
import { confirmAction } from '@/ui/confirm';
import { DateField } from '@/ui/DateField';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

const SIP_FREQUENCIES: { value: SipFrequency; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
];

interface HoldingDraft {
  name: string;
  type: HoldingType;
  invested: string;
  current: string;
  note: string;
}

interface SipDraft {
  name: string;
  amount: string;
  frequency: SipFrequency;
  nextDate: Date;
  active: boolean;
}

const emptyHolding = (): HoldingDraft => ({ name: '', type: 'mutual_fund', invested: '', current: '', note: '' });
const emptySip = (): SipDraft => ({
  name: '',
  amount: '',
  frequency: 'monthly',
  nextDate: new Date(),
  active: true,
});

export default function InvestmentsScreen() {
  const styles = useStyles();
  const { uid, holdings, sips, addHolding, updateHolding, removeHolding, addSip, updateSip, removeSip, markSipPaid } =
    useLedger();

  const summary = useMemo(() => summarize(holdings), [holdings]);
  const allocation = useMemo(() => allocationOf(holdings), [holdings]);
  const sipTotal = useMemo(() => monthlySipTotal(sips), [sips]);
  const gainPositive = summary.gainPaise >= 0;

  // Holding form
  const [holdingOpen, setHoldingOpen] = useState(false);
  const holdingNotes = useDeviceNotes(uid, 'holding-notes');
  const [editingHolding, setEditingHolding] = useState<string | null>(null);
  const [hDraft, setHDraft] = useState<HoldingDraft>(emptyHolding);
  const [hError, setHError] = useState<string | null>(null);

  // SIP form
  const [sipOpen, setSipOpen] = useState(false);
  const [editingSip, setEditingSip] = useState<string | null>(null);
  const [sDraft, setSDraft] = useState<SipDraft>(emptySip);
  const [sError, setSError] = useState<string | null>(null);

  function openNewHolding() {
    setEditingHolding(null);
    setHDraft(emptyHolding());
    setHError(null);
    setHoldingOpen(true);
  }

  function openEditHolding(h: StoredHolding) {
    setEditingHolding(h.id);
    setHDraft({
      name: h.name,
      type: h.type,
      invested: (h.investedPaise / 100).toFixed(2),
      current: (h.currentPaise / 100).toFixed(2),
      note: holdingNotes.notes?.[h.id] ?? '',
    });
    setHError(null);
    setHoldingOpen(true);
  }

  function saveHolding() {
    if (hDraft.name.trim() === '') return setHError('Give the holding a name.');
    const invested = parseRupeesToPaise(hDraft.invested);
    if (invested === null) return setHError('Enter what you invested.');
    const current = parseRupeesToPaise(hDraft.current);
    if (current === null) return setHError('Enter the current value.');
    const holding = {
      name: hDraft.name.trim(),
      type: hDraft.type,
      investedPaise: invested,
      currentPaise: current,
    };
    if (editingHolding) {
      updateHolding(editingHolding, holding);
      holdingNotes.setNote(editingHolding, hDraft.note);
    } else {
      holdingNotes.setNote(addHolding(holding), hDraft.note);
    }
    setHoldingOpen(false);
    setEditingHolding(null);
  }

  function openNewSip() {
    setEditingSip(null);
    setSDraft(emptySip());
    setSError(null);
    setSipOpen(true);
  }

  function openEditSip(s: StoredSip) {
    setEditingSip(s.id);
    setSDraft({
      name: s.name,
      amount: (s.amountPaise / 100).toFixed(2),
      frequency: s.frequency,
      nextDate: s.nextDate,
      active: s.active,
    });
    setSError(null);
    setSipOpen(true);
  }

  function saveSip() {
    if (sDraft.name.trim() === '') return setSError('Give the SIP a name.');
    const amountPaise = parseRupeesToPaise(sDraft.amount);
    if (amountPaise === null) return setSError('Enter the instalment amount.');
    const sip = {
      name: sDraft.name.trim(),
      amountPaise,
      frequency: sDraft.frequency,
      nextDate: sDraft.nextDate,
      active: sDraft.active,
    };
    if (editingSip) updateSip(editingSip, sip);
    else addSip(sip);
    setSipOpen(false);
    setEditingSip(null);
  }

  async function confirmHolding(h: StoredHolding) {
    if (await confirmAction(`Remove ${h.name}?`, 'This removes it from your portfolio tracking.', 'Remove')) {
      removeHolding(h.id);
      holdingNotes.removeNote(h.id);
    }
  }

  async function confirmSip(s: StoredSip) {
    if (await confirmAction(`Remove ${s.name} SIP?`, 'This removes it from your portfolio tracking.', 'Remove')) removeSip(s.id);
  }

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>Investments</Text>
        <View style={{ width: 56 }} />
      </View>

      <View style={styles.portfolio}>
        <Text style={styles.portfolioLabel}>Portfolio value</Text>
        <Text style={styles.portfolioValue}>{formatRupees(summary.currentPaise)}</Text>
        <View style={styles.metricRow}>
          <View>
            <Text style={styles.metricLabel}>Invested</Text>
            <Text style={styles.metricValue}>{formatRupees(summary.investedPaise)}</Text>
          </View>
          <View>
            <Text style={styles.metricLabel}>Total gain</Text>
            <Text style={[styles.metricValue, { color: gainPositive ? '#4ADE80' : '#F87171' }]}>
              {formatRupees(summary.gainPaise, true)} ({summary.gainPercent.toFixed(1)}%)
            </Text>
          </View>
        </View>
        <View style={styles.sipLine}>
          <Text style={styles.metricLabel}>Monthly SIPs</Text>
          <Text style={styles.metricValue}>{formatRupees(sipTotal)}</Text>
        </View>
      </View>

      {allocation.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Where your money is</Text>
          {allocation.map((a) => (
            <View key={a.type} style={styles.allocRow}>
              <View style={styles.allocTop}>
                <Text style={styles.rowName}>{HOLDING_TYPE_LABEL[a.type]}</Text>
                <Text style={styles.rowMeta}>
                  {formatRupees(a.paise)} · {Math.round(a.fraction * 100)}%
                </Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${a.fraction * 100}%` }]} />
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Holdings</Text>
        <Pressable accessibilityRole="button" onPress={() => (holdingOpen ? setHoldingOpen(false) : openNewHolding())}>
          <Text style={styles.link}>{holdingOpen ? 'Close' : '+ Add'}</Text>
        </Pressable>
      </View>

      {holdingOpen ? (
        <View style={styles.form}>
          <Text style={styles.fieldLabel}>Name</Text>
          <TextInput
            value={hDraft.name}
            onChangeText={(v) => setHDraft((d) => ({ ...d, name: v }))}
            placeholder="For example, Index fund"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Holding name"
          />
          <Text style={styles.fieldLabel}>Type</Text>
          <Chips
            options={HOLDING_TYPES.map((t) => ({ id: t, label: HOLDING_TYPE_LABEL[t] }))}
            selected={hDraft.type}
            onSelect={(v) => setHDraft((d) => ({ ...d, type: v as HoldingType }))}
          />
          <Text style={styles.fieldLabel}>Amount invested (₹)</Text>
          <TextInput
            value={hDraft.invested}
            onChangeText={(v) => setHDraft((d) => ({ ...d, invested: v }))}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Amount invested in rupees"
          />
          <Text style={styles.fieldLabel}>Current value (₹)</Text>
          <TextInput
            value={hDraft.current}
            onChangeText={(v) => setHDraft((d) => ({ ...d, current: v }))}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Current value in rupees"
          />
          <Text style={styles.fieldLabel}>Note (kept on this phone only)</Text>
          <TextInput
            value={hDraft.note}
            onChangeText={(v) => setHDraft((d) => ({ ...d, note: v }))}
            placeholder="For example, SIP top-up plan"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Holding note"
          />
          {hError ? <Text style={styles.error}>{hError}</Text> : null}
          <Pressable accessibilityRole="button" style={styles.save} onPress={saveHolding}>
            <Text style={styles.saveText}>{editingHolding ? 'Save changes' : 'Add holding'}</Text>
          </Pressable>
        </View>
      ) : null}

      {holdings.length === 0 ? (
        <Text style={styles.empty}>Add a holding to see your portfolio, returns and allocation.</Text>
      ) : (
        <View style={styles.list}>
          {holdings.map((h) => {
            const gain = h.currentPaise - h.investedPaise;
            return (
              <View key={h.id} style={styles.row}>
                <Text style={styles.rowName}>{h.name}</Text>
                <Text style={styles.rowMeta}>
                  {HOLDING_TYPE_LABEL[h.type]} · invested {formatRupees(h.investedPaise)} · now {formatRupees(h.currentPaise)}
                </Text>
                {holdingNotes.notes?.[h.id] ? <Text style={styles.rowMeta}>{holdingNotes.notes[h.id]}</Text> : null}
                <Text style={[styles.rowMeta, { color: gain >= 0 ? colors.income : colors.expense }]}>
                  {formatRupees(gain, true)}
                </Text>
                <View style={styles.actions}>
                  <Pressable accessibilityRole="button" onPress={() => openEditHolding(h)}>
                    <Text style={styles.action}>Edit</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => void confirmHolding(h)}>
                    <Text style={styles.action}>Remove</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Active SIPs</Text>
        <Pressable accessibilityRole="button" onPress={() => (sipOpen ? setSipOpen(false) : openNewSip())}>
          <Text style={styles.link}>{sipOpen ? 'Close' : '+ Add'}</Text>
        </Pressable>
      </View>

      {sipOpen ? (
        <View style={styles.form}>
          <Text style={styles.fieldLabel}>Name</Text>
          <TextInput
            value={sDraft.name}
            onChangeText={(v) => setSDraft((d) => ({ ...d, name: v }))}
            placeholder="For example, Index fund SIP"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="SIP name"
          />
          <Text style={styles.fieldLabel}>Instalment (₹)</Text>
          <TextInput
            value={sDraft.amount}
            onChangeText={(v) => setSDraft((d) => ({ ...d, amount: v }))}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.textLight}
            style={styles.input}
            accessibilityLabel="Instalment in rupees"
          />
          <Text style={styles.fieldLabel}>How often</Text>
          <Chips
            options={SIP_FREQUENCIES.map((f) => ({ id: f.value, label: f.label }))}
            selected={sDraft.frequency}
            onSelect={(v) => setSDraft((d) => ({ ...d, frequency: v as SipFrequency }))}
          />
          <Text style={styles.fieldLabel}>Next instalment</Text>
          <DateField
            label="Next instalment date"
            value={sDraft.nextDate}
            max={new Date(new Date().getFullYear() + 5, 11, 31)}
            onChange={(nextDate) => setSDraft((d) => ({ ...d, nextDate }))}
          />
          <Text style={styles.fieldLabel}>Status</Text>
          <Chips
            options={[
              { id: 'active', label: 'Active' },
              { id: 'paused', label: 'Paused' },
            ]}
            selected={sDraft.active ? 'active' : 'paused'}
            onSelect={(v) => setSDraft((d) => ({ ...d, active: v === 'active' }))}
          />
          <Text style={styles.hint}>Paused SIPs are not counted in the monthly total.</Text>
          {sError ? <Text style={styles.error}>{sError}</Text> : null}
          <Pressable accessibilityRole="button" style={styles.save} onPress={saveSip}>
            <Text style={styles.saveText}>{editingSip ? 'Save changes' : 'Add SIP'}</Text>
          </Pressable>
        </View>
      ) : null}

      {sips.length === 0 ? (
        <View>
          <Text style={styles.empty}>No active SIPs</Text>
          <Text style={styles.empty}>Set up a SIP to invest automatically</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {sips.map((s) => (
            <View key={s.id} style={styles.row}>
              <Text style={styles.rowName}>
                {s.name}
                {s.active ? '' : ' (paused)'}
              </Text>
              <Text style={styles.rowMeta}>
                {formatRupees(s.amountPaise)} · {SIP_FREQUENCIES.find((f) => f.value === s.frequency)?.label} · next{' '}
                {reportDate(s.nextDate)}
              </Text>
              <View style={styles.actions}>
                {s.active ? (
                  <Pressable accessibilityRole="button" onPress={() => markSipPaid(s.id)}>
                    <Text style={styles.primaryAction}>Mark paid</Text>
                  </Pressable>
                ) : null}
                <Pressable accessibilityRole="button" onPress={() => openEditSip(s)}>
                  <Text style={styles.action}>Edit</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => void confirmSip(s)}>
                  <Text style={styles.action}>Remove</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.hint}>
        Values are for tracking only. FinStreak does not provide investment advice. Investments are subject to market risk.
      </Text>
    </ScreenScroll>
  );
}

function Chips({
  options,
  selected,
  onSelect,
}: {
  options: { id: string; label: string }[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const active = o.id === selected;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(o.id)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    portfolio: { backgroundColor: colors.accent, borderRadius: 20, padding: 20 },
    portfolioLabel: { fontSize: 14, color: '#E8F5E9', fontWeight: '600' },
    portfolioValue: { fontSize: 30, fontWeight: '800', color: colors.white, marginTop: 6 },
    metricRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
    metricLabel: { fontSize: 12, color: '#E8F5E9', fontWeight: '600' },
    metricValue: { fontSize: 15, fontWeight: '700', color: colors.white, marginTop: 2 },
    sipLine: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#1C5443' },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 16 },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 8 },
    sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.textDark, marginBottom: 8 },
    allocRow: { marginTop: 10 },
    allocTop: { flexDirection: 'row', justifyContent: 'space-between' },
    track: { height: 8, borderRadius: 6, backgroundColor: colors.searchBg, marginTop: 6, overflow: 'hidden' },
    fill: { height: 8, borderRadius: 6, backgroundColor: colors.accent },
    form: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 12 },
    fieldLabel: { fontSize: 13, fontWeight: '700', color: colors.textGray, marginTop: 12, marginBottom: 6 },
    hint: { fontSize: 12, color: colors.textGray, marginTop: 6 },
    input: {
      fontSize: 16,
      color: colors.textDark,
      backgroundColor: colors.background,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    chipActive: { backgroundColor: colors.accent, borderColor: colors.primary },
    chipText: { fontSize: 12, fontWeight: '700', color: colors.chipText },
    chipTextActive: { color: colors.white },
    error: { color: colors.expense, fontSize: 13, marginTop: 10 },
    save: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
    saveText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    empty: { textAlign: 'center', marginVertical: 16, color: colors.textGray, fontSize: 14 },
    list: { backgroundColor: colors.surface, borderRadius: 16, overflow: 'hidden' },
    row: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.chipBorder,
    },
    rowName: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    rowMeta: { fontSize: 12, color: colors.textGray, marginTop: 2 },
    actions: { flexDirection: 'row', gap: 16, marginTop: 10 },
    primaryAction: { fontSize: 13, fontWeight: '800', color: colors.primary },
    action: { fontSize: 13, fontWeight: '700', color: colors.textGray },
  }),
);
