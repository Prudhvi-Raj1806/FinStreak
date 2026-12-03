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

/// Below this width the web app uses the phone layout (bottom navigation and
/// full-width pages). At and above it, the desktop frame.
const double kWebDesktopBreakpoint = 900;

/// From this width the sidebar shows its labels. Between
/// [kWebDesktopBreakpoint] and this width it collapses to an icon rail.
const double kWebSidebarExpandedBreakpoint = 1200;

/// Below this width the top bar's primary action shows only its icon.
const double _webCompactTopBarBreakpoint = 1100;

const double _sidebarWidth = 236;
const double _railWidth = 76;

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

/// Desktop frame for the web dashboard: a dark sidebar, a top bar and the page
/// on the right. The sidebar is a full sidebar on wide screens and an icon rail
/// on mid-width screens. [child] is the page, or the tab shell for the main
/// sections.
class WebShell extends ConsumerWidget {
  final Widget child;

  const WebShell({super.key, required this.child});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Seeds default accounts once for a fresh user (same as the phone shell).
    ref.watch(userSeedProvider);
    final path = GoRouterState.of(context).uri.path;
    final width = MediaQuery.sizeOf(context).width;
    final railOnly = width < kWebSidebarExpandedBreakpoint;

    return Scaffold(
      backgroundColor: WebTokens.bg,
      body: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _Sidebar(path: path, collapsed: railOnly),
          Expanded(
            child: Column(
              children: [
                _TopBar(title: _titleFor(path), width: width),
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

class _Sidebar extends StatelessWidget {
  final String path;
  final bool collapsed;
  const _Sidebar({required this.path, required this.collapsed});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: collapsed ? _railWidth : _sidebarWidth,
      color: WebTokens.side,
      padding: EdgeInsets.fromLTRB(
        collapsed ? 10 : 14,
        collapsed ? 20 : 24,
        collapsed ? 10 : 14,
        14,
      ),
      child: Column(
        crossAxisAlignment:
            collapsed ? CrossAxisAlignment.center : CrossAxisAlignment.start,
        children: [
          _Brand(collapsed: collapsed),
          Expanded(
            child: ListView(
              padding: EdgeInsets.zero,
              children: [
                for (var g = 0; g < _groups.length; g++) ...[
                  if (collapsed)
                    Container(
                      height: 1,
                      margin: const EdgeInsets.symmetric(vertical: 10),
                      color: WebTokens.sideActive,
                    )
                  else
                    Padding(
                      padding: const EdgeInsets.fromLTRB(12, 14, 12, 5),
                      child: Text(
                        _groups[g].$1.toUpperCase(),
                        style: const TextStyle(
                          fontSize: 10,
                          letterSpacing: 1.3,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF8FA69A),
                        ),
                      ),
                    ),
                  for (final item in _groups[g].$2)
                    _SidebarItem(item: item, path: path, collapsed: collapsed),
                ],
              ],
            ),
          ),
          _SidebarItem(
            item: const _NavItem(
                'Settings', Icons.settings_outlined, RouteNames.settings),
            path: path,
            collapsed: collapsed,
          ),
        ],
      ),
    );
  }
}

class _Brand extends StatelessWidget {
  final bool collapsed;
  const _Brand({required this.collapsed});

  @override
  Widget build(BuildContext context) {
    final mark = ClipRRect(
      borderRadius: BorderRadius.circular(10),
      child: Image.asset(
        'assets/images/brand/app_icon_green_rounded.png',
        width: 33,
        height: 33,
        filterQuality: FilterQuality.high,
        semanticLabel: 'FinStreak',
      ),
    );

    if (collapsed) {
      return Padding(
        padding: const EdgeInsets.only(bottom: 22),
        child: Tooltip(message: 'FinStreak', child: mark),
      );
    }

    return Padding(
      padding: const EdgeInsets.fromLTRB(8, 0, 8, 22),
      child: Row(
        children: [
          mark,
          const SizedBox(width: 10),
          const Flexible(
            child: Text(
              'FinStreak',
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: Colors.white,
                fontSize: 22,
                fontWeight: FontWeight.w700,
                letterSpacing: -0.6,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SidebarItem extends StatelessWidget {
  final _NavItem item;
  final String path;
  final bool collapsed;
  const _SidebarItem({
    required this.item,
    required this.path,
    required this.collapsed,
  });

  @override
  Widget build(BuildContext context) {
    final route = item.route;
    final soon = route == null;
    final active = !soon && _matches(path, route);
    final color = soon
        ? const Color(0xFF8FA69A)
        : (active ? Colors.white : WebTokens.sideInk);
    final onTap = soon ? null : () => context.go(route);

    if (collapsed) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 2),
        child: Tooltip(
          message: soon ? '${item.label} (coming soon)' : item.label,
          child: Material(
            color: active ? WebTokens.sideActive : Colors.transparent,
            borderRadius: BorderRadius.circular(10),
            child: InkWell(
              borderRadius: BorderRadius.circular(10),
              onTap: onTap,
              child: SizedBox(
                width: double.infinity,
                height: 42,
                child: Icon(item.icon, size: 19, color: color),
              ),
            ),
          ),
        ),
      );
    }

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1),
      child: Material(
        color: active ? WebTokens.sideActive : Colors.transparent,
        borderRadius: BorderRadius.circular(8),
        child: InkWell(
          borderRadius: BorderRadius.circular(8),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            child: Row(
              children: [
                Icon(item.icon, size: 18, color: color),
                const SizedBox(width: 11),
                Expanded(
                  child: Text(
                    item.label,
                    overflow: TextOverflow.ellipsis,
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
  final double width;
  const _TopBar({required this.title, required this.width});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final profile = ref.watch(userProfileProvider).valueOrNull;
    final fullName = profile?.fullName.trim() ?? '';
    final initial = fullName.isNotEmpty ? fullName[0].toUpperCase() : 'F';
    final compact = width < _webCompactTopBarBreakpoint;
    final hPad = width < kWebSidebarExpandedBreakpoint ? 20.0 : 28.0;

    final addStyle = FilledButton.styleFrom(
      backgroundColor: WebTokens.green,
      foregroundColor: Colors.white,
      padding: EdgeInsets.symmetric(
          horizontal: compact ? 12 : 16, vertical: 10),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
    );

    return Container(
      height: 66,
      padding: EdgeInsets.symmetric(horizontal: hPad),
      decoration: const BoxDecoration(
        color: WebTokens.surface,
        border: Border(bottom: BorderSide(color: WebTokens.line)),
      ),
      child: Row(
        children: [
          const Text(
            'Workspace  /  ',
            maxLines: 1,
            style: TextStyle(color: WebTokens.muted, fontSize: 13),
          ),
          Flexible(
            child: Text(
              title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: WebTokens.ink,
                fontSize: 13,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          const Spacer(),
          if (compact)
            IconButton.filled(
              style: addStyle,
              tooltip: 'Add transaction',
              onPressed: () => context.push(RouteNames.newTransaction),
              icon: const Icon(Icons.add, size: 18),
            )
          else
            FilledButton.icon(
              style: addStyle,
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
