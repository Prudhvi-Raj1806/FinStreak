import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/database/app_database.dart' show Transaction;
import '../../../../core/models/app_models.dart';
import '../../../../core/providers/database_providers.dart';
import '../../../../core/providers/streak_provider.dart';
import '../../../../core/providers/subscription_provider.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/web/web_shell.dart' show webIsNarrow;
import '../../../../core/web/web_tokens.dart';
import '../../../../shared/widgets/merchant_transaction_row.dart'
    show formatIndianAmount;
import '../../../accounts/viewmodel/accounts_view_model.dart';
import '../../../auth/viewmodel/auth_view_model.dart';
import '../../../budgets/viewmodel/budgets_view_model.dart';
import '../../providers/home_provider.dart';

const _months = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December',
];
const _monthAbbr = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

/// Content width below which the four metric cards go 2 × 2.
const double _metricRowMinWidth = 760;

/// Content width below which the paired cards stack instead of sitting side
/// by side.
const double _pairMinWidth = 960;

String _money(double v) =>
    '${v < 0 ? '−' : ''}₹${formatIndianAmount(v.abs())}';

/// Desktop Overview for the web dashboard. Reads the same providers as the
/// phone Home, laid out as the desktop preview: metrics, net worth and streak,
/// activity and insights, then budgets and goals.
class WebOverviewScreen extends ConsumerWidget {
  const WebOverviewScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final home = ref.watch(homeProvider);
    final streak = ref.watch(streakProvider);
    final acc = ref.watch(accountsStateProvider);
    final rawTxs = ref.watch(allTransactionsProvider).valueOrNull ?? [];
    final budgets = ref.watch(recentBudgetsProvider);
    final isPremium = ref.watch(isPremiumProvider);
    final profile = ref.watch(userProfileProvider).valueOrNull;
    final name = (profile != null && profile.firstName.trim().isNotEmpty)
        ? profile.firstName.trim()
        : 'there';

    if (home.isLoading) {
      return const Center(
        child: CircularProgressIndicator(color: WebTokens.green),
      );
    }

    final now = DateTime.now();
    final bank = _sumType(acc, 'bank');
    final cash = _sumType(acc, 'cash');

    // Phone widths stack the cards and use a 2 × 2 metric grid; the desktop
    // keeps the wide rows.
    final narrow = webIsNarrow(context);
    final pad = narrow ? 16.0 : 32.0;

    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(pad, narrow ? 20 : 28, pad, narrow ? 32 : 48),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _Header(name: name, now: now),
          const SizedBox(height: 24),
          _metricRow(narrow, [
            _Metric(
              label: 'Liquid net worth',
              value: _money(acc.totalAmount),
              sub: '${acc.accounts.length} accounts',
              icon: Icons.account_balance_wallet_outlined,
              hero: true,
            ),
            _Metric(
              label: 'Bank accounts',
              value: _money(bank.total),
              sub: '${bank.count} bank accounts',
              icon: Icons.account_balance_outlined,
            ),
            _Metric(
              label: 'Cash',
              value: _money(cash.total),
              sub: '${cash.count} cash accounts',
              icon: Icons.payments_outlined,
            ),
            _ScoreCard(score: home.aiScore),
          ]),
          const SizedBox(height: 16),
          _pair(
            narrow,
            _NetWorthCard(netWorth: acc.totalAmount, txs: rawTxs),
            _StreakCard(openedDates: streak.openedDates, now: now),
            flexA: 17,
            flexB: 10,
          ),
          const SizedBox(height: 16),
          _pair(
            narrow,
            _ActivityCard(transactions: home.recentTransactions),
            _InsightsCard(isPremium: isPremium, insights: home.aiInsights),
            flexA: 17,
            flexB: 10,
          ),
          const SizedBox(height: 16),
          _pair(
            narrow,
            _BudgetsCard(budgets: budgets),
            _GoalsCard(goals: home.goals),
            align: CrossAxisAlignment.center,
          ),
        ],
      ),
    );
  }

  /// Four metric cards: one row when the content has room, a 2 × 2 grid when
  /// it does not (phones, and the icon-rail width).
  Widget _metricRow(bool narrow, List<Widget> cards) {
    return LayoutBuilder(builder: (context, c) {
      if (narrow || c.maxWidth < _metricRowMinWidth) {
        return Column(
          children: [
            Row(children: [
              Expanded(child: cards[0]),
              const SizedBox(width: 12),
              Expanded(child: cards[1]),
            ]),
            const SizedBox(height: 12),
            Row(children: [
              Expanded(child: cards[2]),
              const SizedBox(width: 12),
              Expanded(child: cards[3]),
            ]),
          ],
        );
      }
      return Row(
        children: [
          for (var i = 0; i < cards.length; i++) ...[
            if (i > 0) const SizedBox(width: 16),
            Expanded(child: cards[i]),
          ],
        ],
      );
    });
  }

  /// Two cards side by side with a flex ratio when the content is wide enough,
  /// stacked otherwise.
  Widget _pair(
    bool narrow,
    Widget a,
    Widget b, {
    int flexA = 1,
    int flexB = 1,
    CrossAxisAlignment align = CrossAxisAlignment.start,
  }) {
    return LayoutBuilder(builder: (context, c) {
      if (narrow || c.maxWidth < _pairMinWidth) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [a, const SizedBox(height: 16), b],
        );
      }
      return Row(
        crossAxisAlignment: align,
        children: [
          Expanded(flex: flexA, child: a),
          const SizedBox(width: 16),
          Expanded(flex: flexB, child: b),
        ],
      );
    });
  }

  ({double total, int count}) _sumType(AccountsState acc, String type) {
    var total = 0.0;
    var count = 0;
    for (final a in acc.accounts) {
      if (a.type == type) {
        total += a.currentBalance;
        count++;
      }
    }
    return (total: total, count: count);
  }
}

// ── Shared card and header ───────────────────────────────────────────────────

class _Card extends StatelessWidget {
  final String title;
  final Widget child;
  final Widget? trailing;

  const _Card({required this.title, required this.child, this.trailing});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: WebTokens.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: WebTokens.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                    letterSpacing: -0.3,
                    color: WebTokens.ink,
                  ),
                ),
              ),
              ?trailing,
            ],
          ),
          const SizedBox(height: 16),
          child,
        ],
      ),
    );
  }
}

class _Header extends StatelessWidget {
  final String name;
  final DateTime now;

  const _Header({required this.name, required this.now});

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'OVERVIEW',
                style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 1.5,
                  color: WebTokens.green,
                ),
              ),
              const SizedBox(height: 5),
              Text(
                'Welcome back, $name.',
                style: TextStyle(
                  fontSize: webIsNarrow(context) ? 26 : 30,
                  fontWeight: FontWeight.w700,
                  letterSpacing: -1.1,
                  color: WebTokens.ink,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Your financial overview · ${_months[now.month - 1]} ${now.year}',
                style: const TextStyle(fontSize: 13, color: WebTokens.muted),
              ),
            ],
          ),
        ),
        FilledButton.icon(
          style: FilledButton.styleFrom(
            backgroundColor: WebTokens.green,
            foregroundColor: Colors.white,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(8)),
          ),
          onPressed: () => context.push(RouteNames.reconcile),
          icon: const Icon(Icons.check, size: 18),
          label: const Text('Reconcile today',
              style: TextStyle(fontWeight: FontWeight.w600)),
        ),
      ],
    );
  }
}

// ── Metric cards ─────────────────────────────────────────────────────────────

class _Metric extends StatelessWidget {
  final String label;
  final String value;
  final String sub;
  final IconData icon;
  final bool hero;

  const _Metric({
    required this.label,
    required this.value,
    required this.sub,
    required this.icon,
    this.hero = false,
  });

  @override
  Widget build(BuildContext context) {
    final ink = hero ? Colors.white : WebTokens.ink;
    final muted = hero ? WebTokens.heroInk : WebTokens.muted;
    return Container(
      constraints: const BoxConstraints(minHeight: 126),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: hero ? WebTokens.hero : WebTokens.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: hero ? WebTokens.hero : WebTokens.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  label,
                  style: TextStyle(fontSize: 12, color: muted),
                ),
              ),
              Icon(icon, size: 18, color: muted),
            ],
          ),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(
              value,
              style: TextStyle(
                fontSize: 28,
                fontWeight: FontWeight.w700,
                letterSpacing: -0.8,
                color: value.startsWith('−') && !hero ? WebTokens.red : ink,
              ),
            ),
          ),
          Text(sub, style: TextStyle(fontSize: 11, color: muted)),
        ],
      ),
    );
  }
}

class _ScoreCard extends StatelessWidget {
  final int score;
  const _ScoreCard({required this.score});

  @override
  Widget build(BuildContext context) {
    final label = score >= 80
        ? 'Excellent'
        : score >= 60
            ? 'Good'
            : score >= 40
                ? 'Fair'
                : 'Needs work';
    final topPct = (100 - score).clamp(1, 99);
    return Container(
      constraints: const BoxConstraints(minHeight: 126),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: WebTokens.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: WebTokens.line),
      ),
      child: Row(
        children: [
          SizedBox(
            width: 62,
            height: 62,
            child: Stack(
              alignment: Alignment.center,
              children: [
                SizedBox.expand(
                  child: CircularProgressIndicator(
                    value: score / 100,
                    strokeWidth: 6,
                    color: WebTokens.green,
                    backgroundColor: WebTokens.soft,
                  ),
                ),
                Text(
                  '$score',
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    color: WebTokens.ink,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Text(
                  'FinScore',
                  style: TextStyle(fontSize: 12, color: WebTokens.muted),
                ),
                const SizedBox(height: 2),
                // Scale the word down rather than breaking "Excellent" mid-word
                // in a narrow phone card.
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(
                    label,
                    softWrap: false,
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                      color: WebTokens.ink,
                    ),
                  ),
                ),
                Text(
                  'Top $topPct% of users',
                  style: const TextStyle(fontSize: 11, color: WebTokens.muted),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ── Net worth ────────────────────────────────────────────────────────────────

/// 12-month liquid net-worth trend from transaction history, anchored so the
/// last point equals the real current net worth (same method as the phone Home).
List<double> _netWorthTrend(List<Transaction> txs, double current) {
  final now = DateTime.now();
  final pts = <double>[];
  for (var m = 11; m >= 0; m--) {
    final end = DateTime(now.year, now.month - m + 1, 1);
    var v = 0.0;
    for (final t in txs) {
      if (t.date.isBefore(end)) {
        v += (t.type == 'income' || t.type == 'transfer_in')
            ? t.amount
            : -t.amount;
      }
    }
    pts.add(v);
  }
  final offset = current - (pts.isNotEmpty ? pts.last : 0);
  return [for (final p in pts) p + offset];
}

class _NetWorthCard extends StatelessWidget {
  final double netWorth;
  final List<Transaction> txs;

  const _NetWorthCard({required this.netWorth, required this.txs});

  @override
  Widget build(BuildContext context) {
    final trend = _netWorthTrend(txs, netWorth);
    final change =
        trend.length >= 2 ? trend.last - trend[trend.length - 2] : 0.0;
    final up = change >= 0;
    final pct = trend.length >= 2 && trend[trend.length - 2].abs() > 0
        ? (change / trend[trend.length - 2].abs()) * 100
        : 0.0;

    return _Card(
      title: 'Liquid net worth',
      trailing: _Pill(text: '12 months'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            _money(netWorth),
            style: TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.w700,
              letterSpacing: -1,
              color: netWorth < 0 ? WebTokens.red : WebTokens.ink,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            '${up ? '↑' : '↓'} ${_money(change.abs())} '
            '(${pct.abs().toStringAsFixed(2)}%) vs last month',
            style: TextStyle(
              fontSize: 12,
              color: up ? WebTokens.green : WebTokens.red,
            ),
          ),
          const SizedBox(height: 16),
          SizedBox(height: 200, child: _Chart(trend: trend)),
          const SizedBox(height: 6),
          Row(
            children: [
              for (final m in _lastMonthLabels())
                Expanded(
                  child: Text(
                    m,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 10,
                      color: WebTokens.muted,
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

List<String> _lastMonthLabels() {
  final now = DateTime.now();
  return [
    for (var i = 11; i >= 0; i--)
      _monthAbbr[DateTime(now.year, now.month - i, 1).month - 1],
  ];
}

class _Chart extends StatelessWidget {
  final List<double> trend;
  const _Chart({required this.trend});

  @override
  Widget build(BuildContext context) {
    if (trend.isEmpty) return const SizedBox.shrink();
    return LineChart(LineChartData(
      gridData: const FlGridData(show: false),
      titlesData: const FlTitlesData(show: false),
      borderData: FlBorderData(show: false),
      lineTouchData: const LineTouchData(enabled: false),
      lineBarsData: [
        LineChartBarData(
          spots: [
            for (var i = 0; i < trend.length; i++)
              FlSpot(i.toDouble(), trend[i]),
          ],
          isCurved: true,
          color: WebTokens.green,
          barWidth: 2.5,
          dotData: const FlDotData(show: false),
          belowBarData: BarAreaData(
            show: true,
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [
                WebTokens.green.withValues(alpha: 0.18),
                Colors.transparent,
              ],
            ),
          ),
        ),
      ],
    ));
  }
}

class _Pill extends StatelessWidget {
  final String text;
  const _Pill({required this.text});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: WebTokens.bg,
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        text,
        style: const TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w600,
          color: WebTokens.muted,
        ),
      ),
    );
  }
}

// ── Streak ───────────────────────────────────────────────────────────────────

class _StreakCard extends StatelessWidget {
  final List<DateTime> openedDates;
  final DateTime now;

  const _StreakCard({required this.openedDates, required this.now});

  @override
  Widget build(BuildContext context) {
    final logged = openedDates
        .map((d) => DateTime(d.year, d.month, d.day))
        .toSet();
    var loggedThisMonth = 0;
    for (final d in logged) {
      if (d.year == now.year && d.month == now.month) loggedThisMonth++;
    }
    final consistency =
        now.day > 0 ? ((loggedThisMonth / now.day) * 100).round() : 0;

    return _Card(
      title: 'R-Streak',
      trailing: const Icon(Icons.local_fire_department_outlined,
          color: WebTokens.amber, size: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '$consistency%',
            style: const TextStyle(
              fontSize: 30,
              fontWeight: FontWeight.w700,
              letterSpacing: -1,
              color: WebTokens.ink,
            ),
          ),
          const Text(
            'Financial consistency this month',
            style: TextStyle(fontSize: 12, color: WebTokens.muted),
          ),
          const SizedBox(height: 16),
          _Calendar(now: now, logged: logged),
          const SizedBox(height: 12),
          const Row(
            children: [
              _Legend(color: WebTokens.green, label: 'Logged'),
              SizedBox(width: 14),
              _Legend(color: WebTokens.red, label: 'Missed'),
              SizedBox(width: 14),
              _Legend(color: WebTokens.green, label: 'Today', outlined: true),
            ],
          ),
          const SizedBox(height: 10),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: () => context.push(RouteNames.streak),
              child: const Text('View streak →',
                  style: TextStyle(
                      color: WebTokens.green, fontWeight: FontWeight.w600)),
            ),
          ),
        ],
      ),
    );
  }
}

class _Calendar extends StatelessWidget {
  final DateTime now;
  final Set<DateTime> logged;

  const _Calendar({required this.now, required this.logged});

  @override
  Widget build(BuildContext context) {
    const heads = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    final daysInMonth = DateTime(now.year, now.month + 1, 0).day;
    final leading = DateTime(now.year, now.month, 1).weekday - 1; // Mon = 0
    final cells = <Widget>[
      for (final h in heads)
        Center(
          child: Text(h,
              style: const TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  color: WebTokens.muted)),
        ),
      for (var i = 0; i < leading; i++) const SizedBox.shrink(),
      for (var day = 1; day <= daysInMonth; day++) _dayCell(day),
    ];
    while (cells.length % 7 != 0) {
      cells.add(const SizedBox.shrink());
    }

    final rows = <Widget>[];
    for (var i = 0; i < cells.length; i += 7) {
      rows.add(Row(
        children: [
          for (var j = 0; j < 7; j++)
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(2),
                child: AspectRatio(aspectRatio: 1.25, child: cells[i + j]),
              ),
            ),
        ],
      ));
    }
    return Column(children: rows);
  }

  Widget _dayCell(int day) {
    final date = DateTime(now.year, now.month, day);
    final isToday = day == now.day;
    final isLogged = logged.contains(date);
    final isMissed = !isToday && date.isBefore(DateTime(now.year, now.month, now.day));

    Color bg = Colors.transparent;
    Color text = WebTokens.muted;
    BoxBorder? border;
    if (isToday) {
      border = Border.all(color: WebTokens.green, width: 1.5);
      text = WebTokens.green;
    } else if (isLogged) {
      bg = WebTokens.soft;
      text = WebTokens.green;
    } else if (isMissed) {
      bg = const Color(0xFFFBE9E7);
      text = WebTokens.red;
    }
    return Container(
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(6),
        border: border,
      ),
      alignment: Alignment.center,
      child: Text(
        '$day',
        style: TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w600,
          color: text,
        ),
      ),
    );
  }
}

class _Legend extends StatelessWidget {
  final Color color;
  final String label;
  final bool outlined;

  const _Legend({
    required this.color,
    required this.label,
    this.outlined = false,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: outlined ? Colors.transparent : color,
            border: outlined ? Border.all(color: color, width: 1.5) : null,
          ),
        ),
        const SizedBox(width: 5),
        Text(label,
            style: const TextStyle(fontSize: 11, color: WebTokens.muted)),
      ],
    );
  }
}

// ── Activity and insights ────────────────────────────────────────────────────

class _ActivityCard extends StatelessWidget {
  final List<TransactionData> transactions;
  const _ActivityCard({required this.transactions});

  @override
  Widget build(BuildContext context) {
    return _Card(
      title: 'Recent activity',
      trailing: TextButton(
        onPressed: () => context.go(RouteNames.activity),
        child: const Text('All activity →',
            style:
                TextStyle(color: WebTokens.green, fontWeight: FontWeight.w600)),
      ),
      child: transactions.isEmpty
          ? const _EmptyLine(
              text: 'No transactions yet. Add one, or sync from your phone.')
          : Column(
              children: [
                for (final t in transactions) _TxRow(tx: t),
              ],
            ),
    );
  }
}

class _TxRow extends StatelessWidget {
  final TransactionData tx;
  const _TxRow({required this.tx});

  static const _short = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];

  @override
  Widget build(BuildContext context) {
    final sign = tx.isTransfer ? '' : (tx.isExpense ? '−' : '+');
    final amountColor = tx.isTransfer
        ? WebTokens.ink
        : (tx.isExpense ? WebTokens.red : WebTokens.green);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 11),
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: tx.categoryColor.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(9),
            ),
            child: Icon(tx.categoryIcon, size: 18, color: tx.categoryColor),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  tx.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: WebTokens.ink),
                ),
                const SizedBox(height: 2),
                Text(
                  '${tx.category} · ${tx.accountName}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 11, color: WebTokens.muted),
                ),
              ],
            ),
          ),
          Text(
            '${_short[tx.date.month - 1]} ${tx.date.day}',
            style: const TextStyle(fontSize: 12, color: WebTokens.muted),
          ),
          const SizedBox(width: 18),
          SizedBox(
            width: 120,
            child: Text(
              '$sign${_money(tx.amount.abs())}',
              textAlign: TextAlign.right,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: amountColor,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _InsightsCard extends StatelessWidget {
  final bool isPremium;
  final List<AiInsight> insights;

  const _InsightsCard({required this.isPremium, required this.insights});

  @override
  Widget build(BuildContext context) {
    if (!isPremium) {
      return _Card(
        title: 'AI insights',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Personal tips on spending, saving and goals, from FinStreak AI.',
              style: TextStyle(fontSize: 13, color: WebTokens.muted),
            ),
            const SizedBox(height: 14),
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: WebTokens.green,
                foregroundColor: Colors.white,
              ),
              onPressed: () => context.push(RouteNames.premium),
              child: const Text('Unlock FinStreak AI'),
            ),
          ],
        ),
      );
    }
    return _Card(
      title: 'AI insights',
      child: insights.isEmpty
          ? const _EmptyLine(text: 'No insights yet.')
          : Column(
              children: [
                for (final i in insights)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(_iconFor(i.type),
                            size: 18, color: WebTokens.green),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(i.title,
                                  style: const TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w600,
                                      color: WebTokens.ink)),
                              const SizedBox(height: 2),
                              Text(i.body,
                                  style: const TextStyle(
                                      fontSize: 12,
                                      color: WebTokens.muted)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
    );
  }

  static IconData _iconFor(InsightType t) => switch (t) {
        InsightType.warn => Icons.warning_amber_rounded,
        InsightType.save => Icons.savings_outlined,
        InsightType.goal => Icons.flag_outlined,
        InsightType.predict => Icons.insights,
      };
}

// ── Budgets and goals ────────────────────────────────────────────────────────

class _BudgetsCard extends StatelessWidget {
  final List<BudgetSummary> budgets;
  const _BudgetsCard({required this.budgets});

  @override
  Widget build(BuildContext context) {
    return _Card(
      title: 'Budgets',
      trailing: TextButton(
        onPressed: () => context.go(RouteNames.budgets),
        child: const Text('See all →',
            style:
                TextStyle(color: WebTokens.green, fontWeight: FontWeight.w600)),
      ),
      child: budgets.isEmpty
          ? const _EmptyLine(text: 'No budgets yet. Set a monthly limit.')
          : Column(
              children: [
                for (final b in budgets)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(b.categoryName,
                                  style: const TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w600,
                                      color: WebTokens.ink)),
                            ),
                            Text(
                              '${_money(b.spent)} / ${_money(b.limit)}',
                              style: TextStyle(
                                fontSize: 12,
                                color: b.isOverBudget
                                    ? WebTokens.red
                                    : WebTokens.muted,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        _Bar(
                          value: b.progress,
                          color: b.isOverBudget
                              ? WebTokens.red
                              : WebTokens.green,
                        ),
                      ],
                    ),
                  ),
              ],
            ),
    );
  }
}

class _GoalsCard extends StatelessWidget {
  final List<GoalData> goals;
  const _GoalsCard({required this.goals});

  @override
  Widget build(BuildContext context) {
    return _Card(
      title: 'Your goals',
      trailing: TextButton(
        onPressed: () => context.go(RouteNames.goals),
        child: const Text('See all →',
            style:
                TextStyle(color: WebTokens.green, fontWeight: FontWeight.w600)),
      ),
      child: goals.isEmpty
          ? const _EmptyLine(text: 'No goals yet. Start saving for something.')
          : Column(
              children: [
                for (final g in goals)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(g.name,
                                  style: const TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w600,
                                      color: WebTokens.ink)),
                            ),
                            Text(
                              '${_money(g.saved)} / ${_money(g.target)}',
                              style: const TextStyle(
                                  fontSize: 12, color: WebTokens.muted),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        _Bar(
                          value: g.target > 0
                              ? (g.saved / g.target).clamp(0.0, 1.0)
                              : 0,
                          color: WebTokens.green,
                        ),
                      ],
                    ),
                  ),
              ],
            ),
    );
  }
}

class _Bar extends StatelessWidget {
  final double value;
  final Color color;
  const _Bar({required this.value, required this.color});

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(9),
      child: LinearProgressIndicator(
        value: value,
        minHeight: 7,
        color: color,
        backgroundColor: WebTokens.line,
      ),
    );
  }
}

class _EmptyLine extends StatelessWidget {
  final String text;
  const _EmptyLine({required this.text});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: Text(text,
          style: const TextStyle(fontSize: 13, color: WebTokens.muted)),
    );
  }
}
