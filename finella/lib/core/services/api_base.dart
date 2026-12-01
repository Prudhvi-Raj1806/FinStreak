import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter_dotenv/flutter_dotenv.dart';

/// Base URL of the FinStreak web API (payments and AI).
///
/// Phones read PAYMENTS_API_BASE from the bundled .env. The web app is served
/// from the same site as its API, so on web the page's own origin is used when
/// no value is set.
String apiBaseUrl() {
  if (dotenv.isInitialized) {
    final fromEnv = dotenv.maybeGet('PAYMENTS_API_BASE');
    if (fromEnv != null && fromEnv.isNotEmpty) return fromEnv;
  }
  return kIsWeb ? Uri.base.origin : '';
}
