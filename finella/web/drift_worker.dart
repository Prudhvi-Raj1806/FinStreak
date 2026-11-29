// Worker for the browser database (drift + sqlite3 WebAssembly).
// Compiled to web/drift_worker.js; see lib/core/database/connection/web.dart.
import 'package:drift/wasm.dart';

void main() {
  WasmDatabase.workerMainForOpen();
}
