import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../features/auth/viewmodel/auth_view_model.dart';
import '../providers/database_providers.dart';
import '../router/route_names.dart';
import '../router/scaffold_with_bottom_nav.dart';
import 'web_tokens.dart';

/// One sidebar entry. A null [route] marks a feature that is not built yet.
class _NavItem {
  final String label;
  final IconData icon;
  final String? route;
  const _NavItem(this.label, this.icon, [this.route]);
}

const _groups = <(String, List<_NavItem>)>[
  (
    'Workspace',
    [
      _NavItem('Overview', Icons.home_outlined, RouteNames.home),
      _NavItem('Activity', Icons.swap_horiz_rounded, RouteNames.activity),
      _NavItem('FIN AI', Icons.auto_awesome_outlined, RouteNames.ai),
      _NavItem('Insights', Icons.bar_chart_rounded, RouteNames.insights),
      _NavItem('More', Icons.grid_view_rounded, RouteNames.more),
    ],
  ),
  (
    'Manage',
    [
      _NavItem('Accounts', Icons.account_balance_wallet_outlined,
          RouteNames.accounts),
      _NavItem('Budgets', Icons.pie_chart_outline, RouteNames.budgets),
      _NavItem('Goals', Icons.track_changes_outlined, RouteNames.goals),
      _NavItem('Loans', Icons.account_balance_outlined, RouteNames.loans),
    ],
  ),
  (
    'Tools',
    [
      _NavItem('Reports', Icons.assessment_outlined),
      _NavItem('Split', Icons.call_split),
      _NavItem('Tax Returns', Icons.receipt_long_outlined),
      _NavItem('Documents', Icons.folder_outlined),
      _NavItem('Investments', Icons.trending_up),
    ],
  ),
];

bool _matches(String path, String route) =>
    path == route || path.startsWith('$route/');

/// Breadcrumb title for the current location.
String _titleFor(String path) {
  for (final group in _groups) {
    for (final item in group.$2) {
      if (item.route != null && _matches(path, item.route!)) return item.label;
    }
  }
  if (_matches(path, RouteNames.settings)) return 'Settings';
  if (_matches(path, RouteNames.profile)) return 'Profile';
  if (_matches(path, RouteNames.streak)) return 'R-Streak';
  if (_matches(path, RouteNames.reconcile)) return 'Reconcile';
  if (_matches(path, RouteNames.premium)) return 'Premium';
  if (_matches(path, RouteNames.emailImport) ||
      _matches(path, RouteNames.smsImport) ||
      _matches(path, RouteNames.pdfImport)) {
    return 'Imports';
  }
  if (_matches(path, RouteNames.newTransaction)) return 'New transaction';
  return 'FinStreak';
}

/// Desktop frame for the web dashboard: a dark sidebar, a top bar and the page
/// on the right. [child] is the page, or the tab shell for the main sections.
class WebShell extends ConsumerWidget {
  final Widget child;

  const WebShell({super.key, required this.child});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Seeds default accounts once for a fresh user (same as the phone shell).
    ref.watch(userSeedProvider);
    final path = GoRouterState.of(context).uri.path;

    return Scaffold(
      backgroundColor: WebTokens.bg,
      body: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _Sidebar(path: path),
          Expanded(
            child: Column(
              children: [
                _TopBar(title: _titleFor(path)),
                Expanded(
                  child: Align(
                    alignment: Alignment.topCenter,
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 1400),
                      child: child,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Below this width the web app uses the phone layout (bottom navigation and
/// full-width pages). At and above it, the desktop sidebar frame.
const double kWebDesktopBreakpoint = 900;

/// True when the web app is shown at a phone-sized width.
bool webIsNarrow(BuildContext context) =>
    MediaQuery.sizeOf(context).width < kWebDesktopBreakpoint;

/// A full-screen page on the web: the desktop frame when wide, the page on its
/// own at phone width.
class WebPageFrame extends StatelessWidget {
  final Widget child;
  const WebPageFrame({super.key, required this.child});

  @override
  Widget build(BuildContext context) =>
      webIsNarrow(context) ? child : WebShell(child: child);
}

/// The tab shell on the web: the desktop frame when wide, the same bottom
/// navigation the phone uses when narrow.
class WebTabFrame extends StatelessWidget {
  final StatefulNavigationShell shell;
  const WebTabFrame({super.key, required this.shell});

  @override
  Widget build(BuildContext context) => webIsNarrow(context)
      ? ScaffoldWithBottomNav(navigationShell: shell)
      : WebShell(child: shell);
}

class _Sidebar extends StatelessWidget {
  final String path;
  const _Sidebar({required this.path});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 236,
      color: WebTokens.side,
      padding: const EdgeInsets.fromLTRB(14, 24, 14, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(8, 0, 8, 22),
            child: Row(
              children: [
                Container(
                  width: 33,
                  height: 33,
                  decoration: BoxDecoration(
                    color: WebTokens.mark,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(Icons.trending_up,
                      color: Color(0xFF153B26), size: 22),
                ),
                const SizedBox(width: 10),
                const Text(
                  'FinStreak',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 22,
                    fontWeight: FontWeight.w700,
                    letterSpacing: -0.6,
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView(
              padding: EdgeInsets.zero,
              children: [
                for (final group in _groups) ...[
                  Padding(
                    padding: const EdgeInsets.fromLTRB(12, 14, 12, 5),
                    child: Text(
                      group.$1.toUpperCase(),
                      style: const TextStyle(
                        fontSize: 10,
                        letterSpacing: 1.3,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF8FA69A),
                      ),
                    ),
                  ),
                  for (final item in group.$2)
                    _SidebarItem(item: item, path: path),
                ],
              ],
            ),
          ),
          _SidebarItem(
            item: const _NavItem(
                'Settings', Icons.settings_outlined, RouteNames.settings),
            path: path,
          ),
        ],
      ),
    );
  }
}

class _SidebarItem extends StatelessWidget {
  final _NavItem item;
  final String path;
  const _SidebarItem({required this.item, required this.path});

  @override
  Widget build(BuildContext context) {
    final route = item.route;
    final soon = route == null;
    final active = !soon && _matches(path, route);
    final color = soon
        ? const Color(0xFF8FA69A)
        : (active ? Colors.white : WebTokens.sideInk);

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1),
      child: Material(
        color: active ? WebTokens.sideActive : Colors.transparent,
        borderRadius: BorderRadius.circular(8),
        child: InkWell(
          borderRadius: BorderRadius.circular(8),
          onTap: soon ? null : () => context.go(route),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            child: Row(
              children: [
                Icon(item.icon, size: 18, color: color),
                const SizedBox(width: 11),
                Expanded(
                  child: Text(
                    item.label,
                    style: TextStyle(
                      color: color,
                      fontSize: 13,
                      fontWeight: active ? FontWeight.w600 : FontWeight.w500,
                    ),
                  ),
                ),
                if (soon)
                  const Text(
                    'Soon',
                    style: TextStyle(fontSize: 9, color: Color(0xFF8FA69A)),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _TopBar extends ConsumerWidget {
  final String title;
  const _TopBar({required this.title});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final profile = ref.watch(userProfileProvider).valueOrNull;
    final fullName = profile?.fullName.trim() ?? '';
    final initial = fullName.isNotEmpty ? fullName[0].toUpperCase() : 'F';

    return Container(
      height: 66,
      padding: const EdgeInsets.symmetric(horizontal: 28),
      decoration: const BoxDecoration(
        color: WebTokens.surface,
        border: Border(bottom: BorderSide(color: WebTokens.line)),
      ),
      child: Row(
        children: [
          Text(
            'Workspace  /  ',
            style: const TextStyle(color: WebTokens.muted, fontSize: 13),
          ),
          Text(
            title,
            style: const TextStyle(
              color: WebTokens.ink,
              fontSize: 13,
              fontWeight: FontWeight.w600,
            ),
          ),
          const Spacer(),
          FilledButton.icon(
            style: FilledButton.styleFrom(
              backgroundColor: WebTokens.green,
              foregroundColor: Colors.white,
              padding:
                  const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8)),
            ),
            onPressed: () => context.push(RouteNames.newTransaction),
            icon: const Icon(Icons.add, size: 18),
            label: const Text('Add transaction',
                style: TextStyle(fontWeight: FontWeight.w600)),
          ),
          const SizedBox(width: 14),
          InkWell(
            customBorder: const CircleBorder(),
            onTap: () => context.push(RouteNames.profile),
            child: CircleAvatar(
              radius: 17,
              backgroundColor: WebTokens.soft,
              child: Text(
                initial,
                style: const TextStyle(
                  color: WebTokens.green,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
