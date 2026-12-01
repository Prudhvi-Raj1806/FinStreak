import 'package:drift/drift.dart' show Value;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../constants/bank_assets.dart';
import '../database/app_database.dart';
import '../database/stores.dart';
import '../providers/database_providers.dart';
import 'category_classifier.dart';
import 'email_parser_service.dart' show ParsedTransaction;

/// A bank account referenced by an incoming batch that does not yet exist in
/// the store. [TransactionIntake.prepare] reports these; the caller decides
/// which to create and passes the confirmed set to [TransactionIntake.commit].
class NewAccount {
  final String bankName;
  final String? accountNumber;
  final String accountType; // 'bank' | 'credit_card'

  const NewAccount({
    required this.bankName,
    required this.accountNumber,
    this.accountType = 'bank',
  });
}

/// The result of classifying an incoming batch against what is already stored,
/// without writing anything. Drives the import preview.
class IntakePlan {
  final List<ParsedTransaction> fresh;
  final List<ParsedTransaction> duplicates;
  final List<NewAccount> newAccounts;

  const IntakePlan({
    this.fresh = const [],
    this.duplicates = const [],
    this.newAccounts = const [],
  });
}

/// What a commit actually did.
class IntakeResult {
  final int saved;
  final int skipped;
  final int accountsCreated;

  const IntakeResult({
    this.saved = 0,
    this.skipped = 0,
    this.accountsCreated = 0,
  });
}

/// Deep module: turns parsed bank transactions into saved rows.
///
/// Owns the dedup, account-linking, categorisation, memo and mandate rules that
/// every import path (SMS, email, statement) used to copy. Two-phase: [prepare]
/// classifies an incoming batch for a preview without writing; [commit] persists
/// the rows the user kept. [ingestOne] is the one-shot path for the live SMS
/// listener. See CONTEXT.md → "Transaction Intake" for the canonical dedup rule.
class TransactionIntake {
  final TxnStore _txns;
  final AccountStore _accounts;
  final RecurringStore _recurring;

  const TransactionIntake(this._txns, this._accounts, this._recurring);

  /// Classifies an [incoming] batch against what is already stored, without
  /// writing anything: which rows are fresh, which are duplicates, and which
  /// referenced accounts don't exist yet. Drives the import preview; dedup
  /// state is loaded once. In-batch duplicates are reported as duplicates.
  Future<IntakePlan> prepare(List<ParsedTransaction> incoming) async {
    final dedup = _Dedup.fromRows(await _txns.getAllTransactions());
    final existingAccounts = await _accounts.getAllAccounts();

    final fresh = <ParsedTransaction>[];
    final duplicates = <ParsedTransaction>[];
    final newAccounts = <NewAccount>[];
    final seenAccountKeys = <String>{};

    for (final t in incoming) {
      if (dedup.isDuplicate(t)) {
        duplicates.add(t);
        continue;
      }
      fresh.add(t);
      dedup.record(t);

      final number = t.accountNumber;
      if (number != null &&
          number.isNotEmpty &&
          _findAccount(existingAccounts, t.bankName, number) == null) {
        final key = '${t.bankName.toLowerCase()}|${number.toLowerCase()}';
        if (seenAccountKeys.add(key)) {
          newAccounts.add(NewAccount(
            bankName: t.bankName,
            accountNumber: number,
            accountType: t.accountType ?? 'bank',
          ));
        }
      }
    }

    return IntakePlan(
        fresh: fresh, duplicates: duplicates, newAccounts: newAccounts);
  }

  /// Persists [rows], tagging each with the channel [source]
  /// (`sms` | `email` | `statement`). [accounts] are the new accounts the caller
  /// confirmed should be created.
  Future<IntakeResult> commit(
    List<ParsedTransaction> rows, {
    required String source,
    List<NewAccount> accounts = const [],
  }) async {
    // 1. Create the accounts the caller confirmed (deduped against the store).
    var accountsCreated = 0;
    if (accounts.isNotEmpty) {
      final existing = await _accounts.getAllAccounts();
      for (final na in accounts) {
        if (_findAccount(existing, na.bankName, na.accountNumber) != null) {
          continue;
        }
        await _insertAccount(na.bankName, na.accountNumber, na.accountType);
        accountsCreated++;
      }
    }

    // 2. Persist rows: route mandates, skip duplicates, tag with [source].
    final existingAccounts = await _accounts.getAllAccounts();
    final dedup = _Dedup.fromRows(await _txns.getAllTransactions());

    var saved = 0;
    var skipped = 0;
    for (final t in rows) {
      if (t.category == 'UPI Mandate Setup') {
        (await _routeMandate(t)) ? saved++ : skipped++;
        continue;
      }
      if (dedup.isDuplicate(t)) {
        skipped++;
        continue;
      }
      await _persist(t, source: source, existingAccounts: existingAccounts);
      dedup.record(t); // so later rows in the batch dedup against this one
      saved++;
    }
    return IntakeResult(
        saved: saved, skipped: skipped, accountsCreated: accountsCreated);
  }

  /// One-shot intake for the live SMS listener and background drain: dedup,
  /// auto-create the referenced account, persist. Returns true if a row (or
  /// mandate) was actually written.
  Future<bool> ingestOne(ParsedTransaction t, {required String source}) async {
    if (t.category == 'UPI Mandate Setup') return _routeMandate(t);

    final dedup = _Dedup.fromRows(await _txns.getAllTransactions());
    if (dedup.isDuplicate(t)) return false;

    await _maybeCreateAccount(t);
    final existingAccounts = await _accounts.getAllAccounts();
    await _persist(t, source: source, existingAccounts: existingAccounts);
    return true;
  }

  // ── internals ──────────────────────────────────────────────

  /// A UPI mandate setup is a standing subscription, not a ledger debit — it is
  /// deduped by its UMN and routed to the recurring list.
  Future<bool> _routeMandate(ParsedTransaction t) {
    return _recurring.addIfNew(
      name: (t.merchant != null && t.merchant!.isNotEmpty)
          ? t.merchant!
          : t.bankName,
      amount: t.amount,
      bankName: t.bankName,
      umn: t.upiVpa ?? '',
    );
  }

  /// Creates the bank account referenced by [t] if it isn't stored yet.
  Future<void> _maybeCreateAccount(ParsedTransaction t) async {
    final number = t.accountNumber;
    if (number == null || number.isEmpty) return;
    final existing = await _accounts.getAllAccounts();
    if (_findAccount(existing, t.bankName, number) != null) return;
    await _insertAccount(t.bankName, number, t.accountType ?? 'bank');
  }

  Future<void> _insertAccount(
      String bankName, String? accountNumber, String accountType) async {
    final hasNum = accountNumber != null && accountNumber.isNotEmpty;
    try {
      await _accounts.insertAccount(
        AccountsCompanion.insert(
          name: hasNum ? '$bankName $accountNumber' : bankName,
          type: accountType == 'credit_card' ? 'credit_card' : 'bank',
          balance: 0,
          bankName: Value(bankName),
          accountNumber: Value(accountNumber),
          imagePath: Value(BankAssets.getImagePath(bankName)),
        ),
      );
    } catch (_) {
      // A failed account isn't fatal — the transaction still saves.
    }
  }

  Future<void> _persist(
    ParsedTransaction t, {
    required String source,
    required List<Account> existingAccounts,
  }) async {
    final account = _findAccount(existingAccounts, t.bankName, t.accountNumber);
    final accountId = account?.id.toString() ??
        t.bankName.toLowerCase().replaceAll(' ', '_');
    final accountName = account?.name ?? t.bankName;

    var categoryId = 'other';
    var categoryName =
        (t.category != null && t.category!.isNotEmpty) ? t.category! : 'Other';
    final cat = CategoryClassifier.classify(t.merchant, type: t.type);
    if (cat != null) {
      categoryId = cat.id;
      categoryName = cat.name;
    }

    await _txns.insertTransaction(
      TransactionsCompanion.insert(
        type: t.type,
        amount: t.amount,
        categoryId: categoryId,
        categoryName: categoryName,
        accountId: accountId,
        accountName: accountName,
        date: t.date,
        payee: Value(t.merchant ?? ''),
        memo: Value(_buildMemo(t, source)),
        sourceEmailId: Value(t.emailId),
        upiRef: Value(t.upiRef),
        instrumentType: Value(t.instrumentType),
        cardNumber: Value(t.accountNumber),
        isRecurring: Value(t.isRecurring),
        currency: Value(t.currency),
        source: Value(source),
      ),
    );
  }

  Account? _findAccount(
      List<Account> accounts, String bankName, String? accountNumber) {
    if (accountNumber == null || accountNumber.isEmpty) return null;
    final bank = bankName.trim().toLowerCase();
    final num = accountNumber.trim().toLowerCase();
    for (final a in accounts) {
      final aBank = (a.bankName ?? a.name).trim().toLowerCase();
      final aNum = (a.accountNumber ?? '').trim().toLowerCase();
      if (aNum == num && (aBank == bank || aBank.contains(bank))) return a;
    }
    return null;
  }

  /// Persists the UPI reference, VPA and any parser-supplied note in the memo
  /// (fields with no dedicated column). The card/account number is NOT repeated
  /// here — it already has its own `cardNumber` column.
  String _buildMemo(ParsedTransaction t, String source) {
    final parts = <String>[];
    if (t.upiRef != null && t.upiRef!.isNotEmpty) parts.add('Ref: ${t.upiRef}');
    if (t.upiVpa != null && t.upiVpa!.isNotEmpty) parts.add(t.upiVpa!);
    if (t.memo != null && t.memo!.isNotEmpty) parts.add(t.memo!);
    final label = source == 'sms'
        ? 'SMS'
        : source == 'email'
            ? 'email'
            : 'statement';
    return parts.isEmpty ? 'Imported from $label' : parts.join(' · ');
  }
}

/// The canonical dedup index (see CONTEXT.md → "Transaction Intake").
///
/// A parsed row is a duplicate when any of:
///  1. its source id (emailId / smsId) matches a stored row;
///  2. its UPI ref matches;
///  3. its content signature matches **and it carries no source id and no UPI
///     ref** — the id-less SMS card-alert fallback, never applied to rows that
///     have a distinct id (so legitimate look-alike statement rows both survive).
/// [record] folds an accepted row back in, so in-batch duplicates collapse.
class _Dedup {
  final Set<String> _ids;
  final Set<String> _refs;
  final Set<String> _content;

  _Dedup._(this._ids, this._refs, this._content);

  factory _Dedup.fromRows(List<Transaction> rows) {
    final ids = <String>{};
    final refs = <String>{};
    final content = <String>{};
    for (final r in rows) {
      if (r.sourceEmailId != null && r.sourceEmailId!.isNotEmpty) {
        ids.add(r.sourceEmailId!);
      }
      if (r.upiRef != null && r.upiRef!.isNotEmpty) {
        refs.add(_refKey(r.upiRef!, r.type, r.amount));
      }
      content.add(_contentKey(r.type, r.amount, r.date, r.payee, r.cardNumber));
    }
    return _Dedup._(ids, refs, content);
  }

  bool isDuplicate(ParsedTransaction t) {
    final id = t.emailId;
    final ref = t.upiRef;
    if (id.isNotEmpty && _ids.contains(id)) return true;
    if (ref != null &&
        ref.isNotEmpty &&
        _refs.contains(_refKey(ref, t.type, t.amount))) {
      return true;
    }
    final hasId = id.isNotEmpty;
    final hasRef = ref != null && ref.isNotEmpty;
    if (!hasId && !hasRef) {
      final key =
          _contentKey(t.type, t.amount, t.date, t.merchant, t.accountNumber);
      if (_content.contains(key)) return true;
    }
    return false;
  }

  void record(ParsedTransaction t) {
    if (t.emailId.isNotEmpty) _ids.add(t.emailId);
    if (t.upiRef != null && t.upiRef!.isNotEmpty) {
      _refs.add(_refKey(t.upiRef!, t.type, t.amount));
    }
    _content.add(
        _contentKey(t.type, t.amount, t.date, t.merchant, t.accountNumber));
  }

  /// A UPI reference qualified by direction + amount: a merchant can reuse one
  /// ref for a charge and its refund, and those are distinct rows — while the
  /// same transaction re-imported from another channel still matches on all
  /// three.
  static String _refKey(String ref, String type, double amount) =>
      '$ref|$type|${amount.toStringAsFixed(2)}';

  static String _contentKey(String type, double amount, DateTime date,
      String? merchant, String? acct) {
    final m = (merchant ?? '').toLowerCase().trim();
    final a = (acct ?? '').toLowerCase().trim();
    return '$type|${amount.toStringAsFixed(2)}|'
        '${date.year}-${date.month}-${date.day}|$m|$a';
  }
}

final transactionIntakeProvider = Provider<TransactionIntake>(
  (ref) => TransactionIntake(
    ref.watch(transactionDaoProvider),
    ref.watch(accountDaoProvider),
    ref.watch(recurringDaoProvider),
  ),
);
