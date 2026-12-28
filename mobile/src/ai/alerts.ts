import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** One alert in the Activity list's premium rows (the Flutter AiAlert). */
export type AiAlertKind = 'anomaly' | 'subscription' | 'duplicate';

export interface AiAlert {
  kind: AiAlertKind;
  title: string;
  body: string;
}

/** The three sample alerts the Flutter Activity shows for premium users. */
export const ACTIVITY_AI_ALERTS: AiAlert[] = [
  { kind: 'anomaly', title: 'Anomaly Detected:', body: '₹8,500 charged at unknown merchant - Tap to review' },
  { kind: 'subscription', title: 'Subscription Intelligence:', body: '3 unused subscriptions costing ₹1,200/month' },
  { kind: 'duplicate', title: 'Duplicate Payment:', body: 'Netflix charged twice this month (₹499 x2)' },
];

/** The colours and icon for an Activity alert, as the Flutter AiAlertRow uses them. */
export const AI_ALERT_STYLE: Record<AiAlertKind, { border: string; title: string; icon: IconName; iconColor: string; iconBg: string }> = {
  anomaly: { border: '#EF4444', title: '#DC2626', icon: 'warning-outline', iconColor: '#EF4444', iconBg: '#FFF1F2' },
  subscription: { border: '#D4AF37', title: '#B45309', icon: 'cut-outline', iconColor: '#D4AF37', iconBg: '#FEFCE8' },
  duplicate: { border: '#F97316', title: '#C2410C', icon: 'copy-outline', iconColor: '#F97316', iconBg: '#FFF7ED' },
};

export type AlertType = 'unusualSpending' | 'weeklySummary' | 'savingSuggestion' | 'budgetWarning' | 'goalUpdate';

/** One item on the AI Alerts screen (the Flutter AlertItem). */
export interface AlertItem {
  id: string;
  title: string;
  body: string;
  timeAgo: string;
  borderColor: string;
  iconBg: string;
  iconColor: string;
  icon: IconName;
}

/** The AI Alerts screen's starting list, as the Flutter screen has it. */
export const AI_ALERTS: AlertItem[] = [
  {
    id: 'unusual',
    title: 'Unusual Spending',
    body: 'You spent ₹4,500 on food delivery today, 3x your daily average',
    timeAgo: '2 hours ago',
    borderColor: '#EF4444',
    iconBg: '#FFF1F2',
    iconColor: '#EF4444',
    icon: 'warning-outline',
  },
  {
    id: 'weekly',
    title: 'Weekly Summary',
    body: 'You saved ₹3,200 this week, 15% better than last week!',
    timeAgo: '1 day ago',
    borderColor: '#22C55E',
    iconBg: '#F0FDF4',
    iconColor: '#22C55E',
    icon: 'trending-up',
  },
  {
    id: 'saving',
    title: 'Saving Suggestion',
    body: 'Switch electricity bill to autopay and save ₹200/month',
    timeAgo: '2 days ago',
    borderColor: '#D4AF37',
    iconBg: '#FEFCE8',
    iconColor: '#D4AF37',
    icon: 'bulb-outline',
  },
  {
    id: 'budget',
    title: 'Budget Warning',
    body: 'Shopping budget 85% used, 10 days remaining',
    timeAgo: '3 days ago',
    borderColor: '#F97316',
    iconBg: '#FFF7ED',
    iconColor: '#F97316',
    icon: 'bar-chart',
  },
  {
    id: 'goal',
    title: 'Goal Update',
    body: 'Emergency Fund reached Silver milestone (20%)!',
    timeAgo: '4 days ago',
    borderColor: '#C0C0C0',
    iconBg: '#F5F5F5',
    iconColor: '#C0C0C0',
    icon: 'trophy-outline',
  },
];
