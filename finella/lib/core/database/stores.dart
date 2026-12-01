import 'app_database.dart';

/// Narrow persistence ports that [TransactionIntake] depends on.
///
/// These are the seam the intake module is tested through: the real Firestore
/// DAOs implement them, and in-memory fakes stand in for them in unit tests.
/// Each port exposes only the handful of methods intake actually uses, so the
/// test surface stays small.
abstract class TxnStore {
  Future<List<Transaction>> getAllTransactions();
  Future<int> insertTransaction(TransactionsCompanion e);
}

abstract class AccountStore {
  Future<List<Account>> getAllAccounts();
  Future<int> insertAccount(AccountsCompanion e);
}

abstract class RecurringStore {
  /// Adds a mandate, skipping if one with the same [umn] already exists.
  /// Returns true if a new mandate was created.
  Future<bool> addIfNew({
    required String name,
    required double amount,
    required String bankName,
    required String umn,
  });
}
