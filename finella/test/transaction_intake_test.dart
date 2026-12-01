import 'package:drift/drift.dart' show Value;
import 'package:flutter_test/flutter_test.dart';
import 'package:finella/core/database/app_database.dart';
import 'package:finella/core/database/stores.dart';
import 'package:finella/core/services/email_parser_service.dart'
    show ParsedTransaction;
import 'package:finella/core/services/transaction_intake.dart';

// ── In-memory fakes for the three persistence ports ──────────────────────────

class FakeTxnStore implements TxnStore {
  final List<Transaction> rows = [];
  int _nextId = 1;

  @override
  Future<List<Transaction>> getAllTransactions() async => List.of(rows);

  @override
  Future<int> insertTransaction(TransactionsCompanion e) async {
    final id = _nextId++;
    rows.add(Transaction(
      id: id,
      type: e.type.value,
      amount: e.amount.value,
      categoryId: e.categoryId.value,
      categoryName: e.categoryName.value,
      accountId: e.accountId.value,
      accountName: e.accountName.value,
      payee: e.payee.present ? e.payee.value : '',
      memo: e.memo.present ? e.memo.value : '',
      tag: e.tag.present ? e.tag.value : null,
      transferRef: e.transferRef.present ? e.transferRef.value : null,
      sourceEmailId: e.sourceEmailId.present ? e.sourceEmailId.value : null,
      upiRef: e.upiRef.present ? e.upiRef.value : null,
      instrumentType: e.instrumentType.present ? e.instrumentType.value : null,
      cardNumber: e.cardNumber.present ? e.cardNumber.value : null,
      source: e.source.present ? e.source.value : null,
      date: e.date.value,
      createdAt: e.createdAt.present ? e.createdAt.value : DateTime(2020),
      isRecurring: e.isRecurring.present ? e.isRecurring.value : false,
      currency: e.currency.present ? e.currency.value : 'INR',
    ));
    return id;
  }
}

class FakeAccountStore implements AccountStore {
  final List<Account> rows = [];
  int _nextId = 1;

  @override
  Future<List<Account>> getAllAccounts() async => List.of(rows);

  @override
  Future<int> insertAccount(AccountsCompanion e) async {
    final id = _nextId++;
    rows.add(Account(
      id: id,
      name: e.name.value,
      type: e.type.value,
      balance: e.balance.value,
      currency: e.currency.present ? e.currency.value : 'INR',
      bankName: e.bankName.present ? e.bankName.value : null,
      accountNumber: e.accountNumber.present ? e.accountNumber.value : null,
      imagePath: e.imagePath.present ? e.imagePath.value : null,
      createdAt: e.createdAt.present ? e.createdAt.value : DateTime(2020),
    ));
    return id;
  }
}

class FakeRecurringStore implements RecurringStore {
  final List<String> umns = [];
  final List<String> names = [];

  @override
  Future<bool> addIfNew({
    required String name,
    required double amount,
    required String bankName,
    required String umn,
  }) async {
    if (umn.isNotEmpty && umns.contains(umn)) return false;
    umns.add(umn);
    names.add(name);
    return true;
  }
}

// ── Builders ─────────────────────────────────────────────────────────────────

ParsedTransaction parsed({
  required String emailId,
  double amount = 100,
  String type = 'expense',
  String? merchant = 'Swiggy',
  DateTime? date,
  String bankName = 'ICICI',
  String? accountNumber,
  String? upiRef,
  String? upiVpa,
  String? category,
  String? memo,
  bool isRecurring = false,
  String currency = 'INR',
}) {
  return ParsedTransaction(
    amount: amount,
    type: type,
    merchant: merchant,
    date: date ?? DateTime(2026, 1, 15),
    accountNumber: accountNumber,
    availableBalance: null,
    bankName: bankName,
    emailId: emailId,
    memo: memo,
    upiRef: upiRef,
    upiVpa: upiVpa,
    category: category,
    isRecurring: isRecurring,
    currency: currency,
  );
}

TransactionIntake buildIntake({
  FakeTxnStore? txns,
  FakeAccountStore? accounts,
  FakeRecurringStore? recurring,
}) {
  return TransactionIntake(
    txns ?? FakeTxnStore(),
    accounts ?? FakeAccountStore(),
    recurring ?? FakeRecurringStore(),
  );
}

void main() {
  group('TransactionIntake.commit', () {
    test('saves a fresh transaction tagged with its source channel', () async {
      final txns = FakeTxnStore();
      final intake = buildIntake(txns: txns);

      final result = await intake.commit(
        [parsed(emailId: 'e1', amount: 250, merchant: 'Swiggy', upiRef: 'R1')],
        source: 'email',
      );

      expect(result.saved, 1);
      expect(txns.rows, hasLength(1));
      expect(txns.rows.single.amount, 250);
      expect(txns.rows.single.source, 'email',
          reason: 'commit must tag the row with the channel it was told, '
              'not a hardcoded "sms"');
    });

    test('skips a row whose source id is already stored', () async {
      final txns = FakeTxnStore();
      final intake = buildIntake(txns: txns);

      await intake.commit([parsed(emailId: 'sms1', merchant: 'A')], source: 'sms');
      final r =
          await intake.commit([parsed(emailId: 'sms1', merchant: 'A')], source: 'sms');

      expect(r.saved, 0);
      expect(r.skipped, 1);
      expect(txns.rows, hasLength(1));
    });

    test('skips a row whose UPI ref is already stored, across channels',
        () async {
      final txns = FakeTxnStore();
      final intake = buildIntake(txns: txns);

      // Imported first from SMS...
      await intake.commit([parsed(emailId: 'a', upiRef: 'R9')], source: 'sms');
      // ...then the same payment arrives by email with a different id.
      final r =
          await intake.commit([parsed(emailId: 'b', upiRef: 'R9')], source: 'email');

      expect(r.saved, 0, reason: 'same UPI ref = same payment, even cross-source');
      expect(txns.rows, hasLength(1));
    });

    test('keeps a charge and its refund that share a UPI ref', () async {
      final txns = FakeTxnStore();
      final intake = buildIntake(txns: txns);

      // A merchant can reuse one ref for a charge and its refund — opposite
      // direction, so they are distinct rows.
      final charge = parsed(
          emailId: 'c', upiRef: 'R7', type: 'expense', amount: 500);
      final refund = parsed(
          emailId: 'r', upiRef: 'R7', type: 'income', amount: 500);

      final res = await intake.commit([charge, refund], source: 'statement');

      expect(res.saved, 2,
          reason: 'ref is qualified by direction + amount, so both survive');
      expect(txns.rows, hasLength(2));
    });

    test('skips an id-less, ref-less row that matches stored content', () async {
      final txns = FakeTxnStore();
      final intake = buildIntake(txns: txns);

      // A card "spent" alert carries no id and no ref.
      ParsedTransaction alert() => parsed(
            emailId: '',
            amount: 50,
            merchant: 'Cafe',
            date: DateTime(2026, 2, 1),
          );

      await intake.commit([alert()], source: 'sms');
      final r = await intake.commit([alert()], source: 'sms');

      expect(r.saved, 0);
      expect(txns.rows, hasLength(1));
    });

    test('keeps two statement rows with identical content but distinct ids',
        () async {
      final txns = FakeTxnStore();
      final intake = buildIntake(txns: txns);

      // The Axis case: two genuine, identical-looking rows. Each has a distinct
      // id, so content-signature must NOT collapse them.
      final a = parsed(
          emailId: 'axis-1', amount: 59940, merchant: 'VIDHYADHAR',
          date: DateTime(2025, 12, 23));
      final b = parsed(
          emailId: 'axis-2', amount: 59940, merchant: 'VIDHYADHAR',
          date: DateTime(2025, 12, 23));

      final r = await intake.commit([a, b], source: 'statement');

      expect(r.saved, 2,
          reason: 'distinct ids must survive even with identical content');
      expect(txns.rows, hasLength(2));
    });

    test('collapses in-batch duplicates within a single commit', () async {
      final txns = FakeTxnStore();
      final intake = buildIntake(txns: txns);

      final a = parsed(emailId: '', upiRef: 'DUP', amount: 10, merchant: 'X');
      final b = parsed(emailId: '', upiRef: 'DUP', amount: 10, merchant: 'X');

      final r = await intake.commit([a, b], source: 'sms');

      expect(r.saved, 1);
      expect(r.skipped, 1);
      expect(txns.rows, hasLength(1));
    });

    test('memo keeps ref, vpa and the parser note (card has its own column)',
        () async {
      final txns = FakeTxnStore();
      final intake = buildIntake(txns: txns);

      await intake.commit([
        parsed(
          emailId: 'e1',
          upiRef: 'R1',
          upiVpa: 'me@upi',
          memo: 'UPI: 886806593189',
          accountNumber: 'XX1157',
        )
      ], source: 'email');

      final memo = txns.rows.single.memo;
      expect(memo, contains('Ref: R1'));
      expect(memo, contains('me@upi'));
      expect(memo, contains('UPI: 886806593189'));
      expect(txns.rows.single.cardNumber, 'XX1157');
    });

    test('routes a UPI mandate to the recurring list, not the ledger',
        () async {
      final txns = FakeTxnStore();
      final rec = FakeRecurringStore();
      final intake = buildIntake(txns: txns, recurring: rec);

      final mandate = parsed(
        emailId: 'm1',
        merchant: 'Netflix',
        category: 'UPI Mandate Setup',
        upiVpa: 'UMN123',
      );
      final r = await intake.commit([mandate], source: 'sms');

      expect(r.saved, 1);
      expect(txns.rows, isEmpty, reason: 'a mandate must not hit the ledger');
      expect(rec.umns, contains('UMN123'));
      expect(rec.names, contains('Netflix'));
    });

    test('creates confirmed new accounts and links rows to them', () async {
      final txns = FakeTxnStore();
      final accts = FakeAccountStore();
      final intake = buildIntake(txns: txns, accounts: accts);

      final r = await intake.commit(
        [parsed(emailId: 'e1', bankName: 'HDFC', accountNumber: 'XX0229')],
        source: 'email',
        accounts: const [NewAccount(bankName: 'HDFC', accountNumber: 'XX0229')],
      );

      expect(r.accountsCreated, 1);
      expect(accts.rows, hasLength(1));
      expect(txns.rows.single.accountId, accts.rows.single.id.toString(),
          reason: 'the saved row must link to the account just created');
    });

    test('does not re-create a confirmed account that already exists',
        () async {
      final accts = FakeAccountStore();
      await accts.insertAccount(AccountsCompanion.insert(
        name: 'HDFC XX0229',
        type: 'bank',
        balance: 0,
        bankName: const Value('HDFC'),
        accountNumber: const Value('XX0229'),
      ));
      final intake = buildIntake(accounts: accts);

      final r = await intake.commit(
        [parsed(emailId: 'e1', bankName: 'HDFC', accountNumber: 'XX0229')],
        source: 'email',
        accounts: const [NewAccount(bankName: 'HDFC', accountNumber: 'XX0229')],
      );

      expect(r.accountsCreated, 0);
      expect(accts.rows, hasLength(1));
    });
  });

  group('TransactionIntake.ingestOne', () {
    test('saves a single row and auto-creates its account', () async {
      final txns = FakeTxnStore();
      final accts = FakeAccountStore();
      final intake = buildIntake(txns: txns, accounts: accts);

      final ok = await intake.ingestOne(
        parsed(emailId: 'sms9', bankName: 'SBI', accountNumber: 'XX1234'),
        source: 'sms',
      );

      expect(ok, true);
      expect(txns.rows.single.source, 'sms');
      expect(accts.rows, hasLength(1),
          reason: 'the live listener auto-creates the referenced account');
    });

    test('returns false for a duplicate', () async {
      final txns = FakeTxnStore();
      final intake = buildIntake(txns: txns);

      await intake.ingestOne(parsed(emailId: 'sms9'), source: 'sms');
      final ok = await intake.ingestOne(parsed(emailId: 'sms9'), source: 'sms');

      expect(ok, false);
      expect(txns.rows, hasLength(1));
    });
  });

  group('TransactionIntake.prepare', () {
    test('splits fresh from duplicates and reports new accounts', () async {
      final txns = FakeTxnStore();
      final intake = buildIntake(txns: txns);
      await intake
          .commit([parsed(emailId: 'old', upiRef: 'R1')], source: 'sms');

      final plan = await intake.prepare([
        parsed(emailId: 'old', upiRef: 'R1'), // already stored → duplicate
        parsed(
            emailId: 'new',
            upiRef: 'R2',
            bankName: 'HDFC',
            accountNumber: 'XX0229'), // fresh + new account
      ]);

      expect(plan.duplicates, hasLength(1));
      expect(plan.fresh, hasLength(1));
      expect(plan.newAccounts.map((a) => a.accountNumber), contains('XX0229'));
    });

    test('reports an in-batch repeat as a duplicate without writing', () async {
      final txns = FakeTxnStore();
      final intake = buildIntake(txns: txns);

      final plan = await intake.prepare([
        parsed(emailId: 'x', upiRef: 'DUP'),
        parsed(emailId: 'y', upiRef: 'DUP'),
      ]);

      expect(plan.fresh, hasLength(1));
      expect(plan.duplicates, hasLength(1));
      expect(txns.rows, isEmpty, reason: 'prepare must not write');
    });
  });
}
