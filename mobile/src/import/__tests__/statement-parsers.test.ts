/**
 * Ported from the APK's axis_parser_test.dart and icici_statement_extractor_test.dart.
 * The fixtures and expected values are the same, so the port must match the Flutter output.
 */
import { parseAxisStatement } from '../parsers/axis';
import { extractIciciRows, parseIciciStatement } from '../parsers/iciciStatement';

const AXIS_SAMPLE = `Statement of Axis Account No: 922010044754394 for the period
Tran Date Chq No Particulars Debit Credit Balance Init.
OPENING BALANCE            25462.68
23-12-2025
UPI/P2A/627977632071/BADVEETI
/SBIN/Payment/ 59940.00            85402.68 3987
23-12-2025
UPI/P2A/220054626112/PYDIMARRI
VIDHYADHAR/Paymen/YES BANK LIMITED
YBS 59940.00             25462.68 3987
01-01-2026
SB:922010044754394:Int.Pd:01-10-2025 to 31-
12-2025                 45.00              25507.68 3987
29-04-2026
UPI/P2M/682604759005/ABHIBUS
/Payvia/AIRTEL PAYMENTS BANK 753.95 24753.73 3987
04-06-2026 UPI/P2A/615542632352/Mr VIDHYA/CIUB/NA/ 31000.00             55753.73 3987
`;

const AXIS_COLLIDING = `Statement of Axis Account No: 914010018372651 for the period
OPENING BALANCE            28186.38
25-06-2026 DD Issue Chrgs Incl GST 59.00 28127.38 1413
25-06-2026 DD Issue Chrgs Incl GST 59.00 28068.38 1413
06-05-2026
UPI/P2M/612634367590/Google
Cl/YesBank_Y/Recurrin//P2V/ 2.00 28066.38 1413
13-05-2026 UPI/P2M/612634367590/Google Cloud/YESB// 2.00 28068.38 100
`;

const ICICI_A = `        Transaction                              Withdrawal           Deposit       Balance
S No.              Cheque Number      Transaction Remarks
           Date                                  Amount (INR)        Amount (INR)     (INR)
                              Mr Ketavat
 1      25.05.2026                                      60.00                   18518.21
                              UPI/Mr Ketavat/9182963723@ibl/Sent using/INDIAN
                              BAN/614548283286/PTM13F654B7A3F14F07B42E
                              3B8DBF79443D
                              slice
 2      25.05.2026                                   10354.00                      8125.21
                              UPI/slice/repaymentsnesf/UPI/SLICE
                              SMAL/614513809232/NEF9b6f958950
                              ADDANKI RA
 3      28.05.2026                                                74.00    8199.21
                              UPI/ADDANKI RA/rangaravindra./UPI/State
                              Bank/614896767156/SBIfb5c471
                              RAZORPAY
 4      01.06.2026                                    1500.00                     6699.21
                              ACH/RAZORPAY PAYMENTS PV/EMI repayment
`;

const ICICI_B = `DATEMODEPARTICULARSDEPOSITSWITHDRAWALSBALANCE
01-12-2025 B/F 541.15
01-12-2025
UPI/Nathi Raje/paytmqr6h1jrp@/Payment fr/YES
BANKL/131988172308/IBLbc2d9329156943ed9fb4b4eca70df
b5b
220.00321.15
01-12-2025
UPI/KOTHAKONDA/hamsalekha.kot/Payment fr/ICICI
Bank/722623704322/IBL07f08be7acd54565b97eb2db60ed0b
e8
5,000.00 5,321.15
02-12-2025 488805000231:Int.Coll:03-11-2025 to 01-12-202518,838.8524,159.85
`;

describe('Axis statement parser', () => {
  const txs = parseAxisStatement(AXIS_SAMPLE);

  it('extracts every row, including the one-line row', () => {
    expect(txs).toHaveLength(5);
  });

  it('takes direction from the running balance and reads merchant, ref and bank', () => {
    expect(txs[0]).toMatchObject({ type: 'income', amount: 59940, merchant: 'Badveeti', upiRef: '627977632071', bankName: 'Axis' });

    expect(txs[1]).toMatchObject({ type: 'expense', merchant: 'Pydimarri Vidhyadhar' });

    // Interest paid to the customer is income. The parser sets no category on purpose.
    expect(txs[2]).toMatchObject({ type: 'income', amount: 45, merchant: 'Interest Earned' });
    expect(txs[2].category).toBeUndefined();

    expect(txs[3]).toMatchObject({ type: 'expense', merchant: 'Abhibus' });

    // A single-line row (date, particulars and amounts on one line) is a credit.
    expect(txs[4]).toMatchObject({ type: 'income', amount: 31000, merchant: 'Mr Vidhya' });
  });

  it('gives identical same-day rows and ref-sharing refunds distinct keys', () => {
    const rows = parseAxisStatement(AXIS_COLLIDING);
    expect(rows).toHaveLength(4);
    expect(new Set(rows.map((t) => t.emailId)).size).toBe(4);
    expect(rows[0].amount).toBe(59);
    expect(rows[1].amount).toBe(59);
    expect(rows[0].emailId).not.toBe(rows[1].emailId);

    // The same UPI ref with opposite directions gives two distinct rows.
    expect(rows[2].upiRef).toBe(rows[3].upiRef);
    expect(rows[2].type).toBe('expense');
    expect(rows[3].type).toBe('income');
  });
});

describe('ICICI statement extractor — layout A (export)', () => {
  const rows = extractIciciRows(ICICI_A);

  it('extracts every transaction', () => {
    expect(rows).toHaveLength(4);
  });

  it('takes the first row as a withdrawal, with its balance and remarks', () => {
    expect(rows[0]).toMatchObject({ date: '25.05.2026', withdrawal: '60.00', deposit: '', balance: '18518.21' });
    expect(rows[0].remarks).toContain('UPI/Mr Ketavat');
  });

  it('detects a credit row as a deposit from the balance delta', () => {
    expect(rows[2]).toMatchObject({ deposit: '74.00', withdrawal: '' });
  });

  it('parses the rows into transactions with type, merchant, category and ref', () => {
    const txs = parseIciciStatement(ICICI_A);
    expect(txs).toHaveLength(4);
    expect(txs[0]).toMatchObject({ type: 'expense', merchant: 'Mr Ketavat', upiRef: '614548283286' });
    expect(txs[1]).toMatchObject({ merchant: 'Slice', category: 'EMI' });
    expect(txs[2]).toMatchObject({ type: 'income', amount: 74 });
    expect(txs[3]).toMatchObject({ merchant: 'Razorpay Payments Pv', instrumentType: 'nach_ecs', isRecurring: true });
  });
});

describe('ICICI statement extractor — layout B (monthly e-statement)', () => {
  const txs = parseIciciStatement(ICICI_B);

  it('skips the B/F row, splits the concatenated cells and extracts each transaction', () => {
    expect(txs).toHaveLength(3);
  });

  it('derives each amount from the balance delta', () => {
    // 541.15 → 321.15 is a debit of 220.
    expect(txs[0]).toMatchObject({ type: 'expense', amount: 220, merchant: 'Nathi Raje', upiRef: '131988172308' });

    // 321.15 → 5,321.15 is a credit of 5,000.
    expect(txs[1]).toMatchObject({ type: 'income', amount: 5000, merchant: 'Kothakonda' });

    // The year merges into the amount cell, but the last ".dd" number is still the balance.
    expect(txs[2]).toMatchObject({ type: 'income', amount: 18838.7, merchant: 'Interest' });
  });
});
