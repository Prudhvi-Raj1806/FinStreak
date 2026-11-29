import 'package:drift/drift.dart';
import 'package:drift/wasm.dart';

/// Browser: SQLite compiled to WebAssembly, stored in the browser's storage.
/// Needs web/sqlite3.wasm and web/drift_worker.js (built from web/drift_worker.dart).
QueryExecutor openDatabaseConnection() {
  return LazyDatabase(() async {
    final result = await WasmDatabase.open(
      databaseName: 'finella',
      sqlite3Uri: Uri.parse('sqlite3.wasm'),
      driftWorkerUri: Uri.parse('drift_worker.js'),
    );
    return result.resolvedExecutor;
  });
}
