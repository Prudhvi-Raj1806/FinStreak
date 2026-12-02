import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../features/home/presentation/web/web_overview_screen.dart';
import '../providers/database_providers.dart';
import '../web/web_shell.dart';
import '../../features/accounts/presentation/accounts_screen.dart';
import '../../features/activity/presentation/activity_screen.dart';
import '../../features/auth/presentation/profile_screen.dart';
import '../../features/budgets/presentation/budgets_screen.dart';
import '../../features/email_import/presentation/screens/email_import_screen.dart';
import '../../features/pdf_import/presentation/screens/pdf_import_screen.dart';
import '../../features/ai/presentation/finella_ai_screen.dart';
import '../../features/goals/presentation/goals_screen.dart';
import '../../features/home/presentation/home_screen.dart';
import '../../features/insights/presentation/insights_screen.dart';
import '../../features/more/presentation/more_screen.dart';
import '../../features/premium/presentation/premium_screen.dart';
import '../../features/settings/presentation/settings_screen.dart';
import '../../features/sms_import/presentation/screens/sms_import_screen.dart';
import '../../features/streak/models/reconcile_result.dart';
import '../../features/streak/presentation/screens/reconcile_screen.dart';
import '../../features/streak/presentation/screens/reconcile_success_screen.dart';
import '../../features/streak/presentation/screens/reconcile_mismatch_screen.dart';
import '../../features/streak/presentation/streak_screen.dart';
import '../../features/transactions/presentation/new_transaction_screen.dart';
import '../../features/loans/presentation/loans_screen.dart';
import '../../features/loans/presentation/loan_detail_screen.dart';
import '../../features/loans/presentation/loan_reconcile_screen.dart';
import 'route_names.dart';
import 'scaffold_with_bottom_nav.dart';

// Exposed so any widget can push a full-screen route on the root navigator
// directly — bypassing GoRouter's branch-context resolution which can fail
// after all 5 tabs have been visited (all branch navigators alive at once).
final appRootNavigatorKey = GlobalKey<NavigatorState>();

/// On the web dashboard, full-screen pages keep the desktop sidebar frame when
/// the window is wide, and show the page as-is at phone width (like the app).
Widget _webPage(Widget page) => kIsWeb ? WebPageFrame(child: page) : page;

final routerProvider = Provider<GoRouter>((ref) {
  // Rebuild a fresh router per signed-in user so navigation resets to Home on
  // every login (otherwise the old router reopens wherever the last session
  // left off — e.g. Settings after a sign-out from there).
  ref.watch(currentUidProvider);

  final router = GoRouter(
    navigatorKey: appRootNavigatorKey,
    initialLocation: RouteNames.home,
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (context, state, shell) => kIsWeb
            ? WebTabFrame(shell: shell)
            : ScaffoldWithBottomNav(navigationShell: shell),
        // Branch order MUST match the bottom-nav tab order:
        // 0 Home · 1 Txns(Activity) · 2 FIN AI · 3 Insights · 4 More
        branches: [
          StatefulShellBranch(routes: [
            GoRoute(
              path: RouteNames.home,
              builder: (context, state) =>
                  kIsWeb ? const WebOverviewScreen() : const HomeScreen(),
            ),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(
              path: RouteNames.activity,
              builder: (context, state) => const ActivityScreen(),
            ),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(
              path: RouteNames.ai,
              builder: (context, state) => const FinellaAiScreen(),
            ),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(
              path: RouteNames.insights,
              builder: (context, state) => const InsightsScreen(),
            ),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(
              path: RouteNames.more,
              builder: (context, state) => const MoreScreen(),
            ),
          ]),
        ],
      ),
      // Goals lost its own tab — now reachable from the "More" hub as a
      // full-screen route on the root navigator.
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.goals,
        builder: (context, state) => _webPage(const GoalsScreen()),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.settings,
        builder: (context, state) => _webPage(const SettingsScreen()),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.accounts,
        builder: (context, state) => _webPage(const AccountsScreen()),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.budgets,
        builder: (context, state) => _webPage(const BudgetsScreen()),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.profile,
        builder: (context, state) => _webPage(const ProfileScreen()),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.emailImport,
        builder: (context, state) => _webPage(const EmailImportScreen()),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.smsImport,
        builder: (context, state) => _webPage(const SmsImportScreen()),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.pdfImport,
        builder: (context, state) => _webPage(const PdfImportScreen()),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.premium,
        pageBuilder: (context, state) => MaterialPage(
          fullscreenDialog: true,
          child: _webPage(const PremiumScreen()),
        ),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.newTransaction,
        builder: (context, state) => const NewTransactionScreen(),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.streak,
        builder: (context, state) => _webPage(const StreakScreen()),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.reconcile,
        builder: (context, state) => _webPage(const ReconcileScreen()),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.reconcileSuccess,
        // These screens need the reconcile result passed via `extra`. A direct
        // load or refresh has none, so send the user back to reconcile.
        redirect: (context, state) =>
            state.extra is ReconcileResult ? null : RouteNames.reconcile,
        builder: (context, state) =>
            ReconcileSuccessScreen(result: state.extra as ReconcileResult),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.reconcileMismatch,
        redirect: (context, state) =>
            state.extra is ReconcileResult ? null : RouteNames.reconcile,
        builder: (context, state) =>
            ReconcileMismatchScreen(result: state.extra as ReconcileResult),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: RouteNames.loans,
        builder: (context, state) => _webPage(const LoansScreen()),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: '${RouteNames.loanDetail}/:id',
        builder: (context, state) => _webPage(LoanDetailScreen(
          loanId: int.tryParse(state.pathParameters['id'] ?? '') ?? -1,
        )),
      ),
      GoRoute(
        parentNavigatorKey: appRootNavigatorKey,
        path: '${RouteNames.loanReconcile}/:id',
        builder: (context, state) => _webPage(LoanReconcileScreen(
          loanId: int.tryParse(state.pathParameters['id'] ?? '') ?? -1,
        )),
      ),
    ],
  );

  ref.onDispose(router.dispose);
  return router;
});
