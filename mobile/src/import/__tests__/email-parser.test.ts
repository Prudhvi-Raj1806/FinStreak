/**
 * Ported from the APK's email_parser_icici_test.dart and kotak_email_parse_test.dart.
 * The bodies, senders and expected values are the same, so the port must match the Flutter output.
 */
import { parseEmail } from '../parsers/email';

const ICICI = 'customernotification@icici.bank.in';

describe('Kotak811 emails', () => {
  it('parses a UPI payment: merchant, ref, category and VPA', () => {
    const body = `Dear customer,

You have successfully made a UPI payment of INR 160.00 towards KUNCHAKURI HARINATH through the Kotak811 App.

More details below.

UPI ID: q176685178@ybl
Date: 02/07/2026
UPI Reference Number: 654903271185
`;
    const tx = parseEmail({ body, emailId: 'email1', senderEmail: 'noreply@kotak.com' });
    expect(tx).toMatchObject({
      merchant: 'KUNCHAKURI HARINATH',
      amount: 160,
      type: 'expense',
      category: 'UPI Debit',
      instrumentType: 'upi',
      upiRef: '654903271185',
      upiVpa: 'q176685178@ybl',
      bankName: 'Kotak',
    });
    expect(tx?.date).toEqual(new Date(2026, 6, 2));
  });

  it('parses a labelled UPI credit: sender, RRN and account', () => {
    const body = `Hi 811 Customer,

You've received a UPI Credit in your Kotak A/c (XXXXXX3304).

Here's the summary of your transaction:
Date: 03/07/2026
Amount: ₹50.00
Sender: Gangula Ashwin Reddy
UPI Reference Number (RRN): 618435164925

Download the Kotak811 App.
`;
    const tx = parseEmail({ body, emailId: 'email2', senderEmail: 'noreply@kotak.com' });
    expect(tx).toMatchObject({
      type: 'income',
      category: 'UPI Credit',
      instrumentType: 'upi',
      amount: 50,
      merchant: 'Gangula Ashwin Reddy',
      upiRef: '618435164925',
      accountNumber: 'XX3304',
      bankName: 'Kotak',
    });
    expect(tx?.date).toEqual(new Date(2026, 6, 3));
  });
});

describe('ICICI emails', () => {
  it('reads an online fund transfer with no currency prefix as an expense', () => {
    const body =
      'You have made an online ICICI fund transfer of 1,00,000.00 towards CHALLA RAJINEEKAR from your ICICI Bank Savings Account XXXX800 to ICICI Bank CCA Account XXXX231 on Jun 26, 2026 at 07:19 a.m..The Transaction ID is 88575546.';
    expect(parseEmail({ body, emailId: 'mail-1', senderEmail: ICICI })).toMatchObject({
      type: 'expense',
      amount: 100000,
      merchant: 'CHALLA RAJINEEKAR',
      bankName: 'ICICI',
      accountNumber: 'XX800',
      upiRef: '88575546',
      category: 'Card Bill Payment',
    });
  });

  it('reads an online IMPS payment as an expense with a clean merchant', () => {
    const body =
      'Dear Customer, You have made an online IMPS payment of Rs. 1,99,999.00 towards SHIVANAGENDRA FLASH TRANSPORT on May 28, 2026 at 08:31 a.m. from your ICICI Bank Savings Account XXXX4800. The Transaction ID is 614808918922.';
    const tx = parseEmail({ body, emailId: 'mail-3', senderEmail: ICICI });
    expect(tx).toMatchObject({
      type: 'expense',
      amount: 199999,
      merchant: 'SHIVANAGENDRA FLASH TRANSPORT',
      accountNumber: 'XX4800',
      upiRef: '614808918922',
      instrumentType: 'imps',
      category: 'Transfer',
    });
    expect(tx?.date).toEqual(new Date(2026, 4, 28));
  });

  it('keeps multi-word UPI payees on a credit card alert', () => {
    const cc = (info: string) =>
      parseEmail({
        body: `Dear Customer, Your ICICI Bank Credit Card XX5004 has been used for a transaction of INR 20.00 on May 26, 2026 at 07:12:28. Info: ${info}`,
        emailId: 'm',
        senderEmail: 'credit_cards@icicibank.com',
      });
    expect(cc('UPI-082807123309-SRI VENK.')?.merchant).toBe('SRI VENK');
    expect(cc('UPI-084266518971-M S SAHR.')?.merchant).toBe('M S SAHR');
    expect(cc('UPI-082807123309-SRI VENK.')?.upiRef).toBe('082807123309');
  });

  it('skips a standing-instruction "due" notice, which is not a transaction', () => {
    const body =
      'Dear Customer, Your payment of INR 210.00 towards Google Play through Standing Instruction XKe1KACWDp is due on 26/05/2026 and will be debited from your ICICI Bank Debit Card 5291. Click here to cancel this Debit or your Standing Instruction.';
    expect(parseEmail({ body, emailId: 'mail-8', senderEmail: ICICI })).toBeNull();
  });

  it('still imports an executed card debit', () => {
    const body =
      'Your ICICI Bank Credit Card XX5004 has been used for a transaction of INR 20.00 on May 26, 2026 at 07:12:28. Info: UPI-082807123309-SRI VENK.';
    expect(parseEmail({ body, emailId: 'mail-9', senderEmail: 'credit_cards@icicibank.com' })?.amount).toBe(20);
  });

  it('reads a bill payment received on a credit card as income', () => {
    const body =
      'Dear Customer, Greetings from ICICI Bank! We have received payment of INR 25,000.00 on your ICICI Bank Credit Card account 6528 XXXX XXXX 5004 on 13-May-2026. more opportunities to be of service to you';
    const tx = parseEmail({ body, emailId: 'mail-11', senderEmail: 'credit_cards@icicibank.com' });
    expect(tx).toMatchObject({
      type: 'income',
      amount: 25000,
      merchant: 'ICICI Credit Card Payment',
      bankName: 'ICICI',
      accountNumber: 'XX5004',
      accountType: 'credit_card',
      category: 'Card Bill Payment',
    });
    expect(tx?.date).toEqual(new Date(2026, 4, 13));
  });
});

describe('SBI emails', () => {
  it('reads a DBT or government payment as income with a fixed label', () => {
    const body = 'Dear Customer, DBT/Govt. payment of Rs. 3,790.40 credited to your Acc No. XXXXX383879 on 28/05/26-SBI';
    const tx = parseEmail({ body, emailId: 'mail-4', senderEmail: 'sbi@sbi.co.in' });
    expect(tx).toMatchObject({
      type: 'income',
      amount: 3790.4,
      merchant: 'DBT/Govt Payment',
      bankName: 'SBI',
      accountNumber: 'XX383879',
      category: 'Income',
    });
    expect(tx?.date).toEqual(new Date(2026, 4, 28));
  });

  it('reads a foreign-currency card spend as an expense with a currency memo', () => {
    const body = 'Dear Cardholder, This is to inform you that, USD19.99 spent on your SBI Credit Card ending 1157 at VSAleximiapp on 27/05/26. Trxn.';
    const tx = parseEmail({ body, emailId: 'mail-5', senderEmail: 'onlinesbicard@sbicard.com' });
    expect(tx).toMatchObject({
      type: 'expense',
      amount: 19.99,
      merchant: 'VSAleximiapp',
      bankName: 'SBI',
      accountNumber: 'XX1157',
      accountType: 'credit_card',
      memo: 'USD 19.99',
    });
    expect(tx?.date).toEqual(new Date(2026, 4, 27));
  });

  it('still reads an INR card spend, with no currency memo', () => {
    const body = 'INR 3,906.00 spent on your SBI Credit Card ending 1157 at TWALLETTELANGANA on 10/06/26. Trxn.';
    const tx = parseEmail({ body, emailId: 'mail-6', senderEmail: 'onlinesbicard@sbicard.com' });
    expect(tx).toMatchObject({ amount: 3906, merchant: 'TWALLETTELANGANA' });
    expect(tx?.memo).toBeNull();
  });
});

describe('HDFC emails', () => {
  it('reads a UPI credit as income with sender, body date and ref', () => {
    const body =
      "Dear Customer, Greetings from HDFC Bank! We're writing to inform you that Rs.500.00 has been successfully credited to your HDFC Bank account ending in 0229. Transaction Details: a. Date: 26-05-26 b. Sender: CHALLA RAJINEEKAR (VPA: rajini1203@ibl) c. UPI Reference No.: 020586230285";
    const tx = parseEmail({ body, emailId: 'mail-7', senderEmail: 'alerts@hdfcbank.net' });
    expect(tx).toMatchObject({
      type: 'income',
      amount: 500,
      merchant: 'CHALLA RAJINEEKAR',
      bankName: 'HDFC',
      accountNumber: 'XX0229',
      upiRef: '020586230285',
      category: 'UPI Credit',
    });
    expect(tx?.date).toEqual(new Date(2026, 4, 26));
  });

  it('reads a NEFT credit ("successfully added", Rs.INR) as income', () => {
    const body =
      'Dear Customer, Greetings from HDFC Bank! Rs.INR 5,000.00 has been successfully added to your account ending XX0229 from NEFT Cr-ICIC0SF0002-CHALLA RAJINEEKAR-CHALLA RAJENEKAR-INXXXXXXXXXX0523 on 13-MAY-2026. The available balance in your account is Rs. INR 5,022.98';
    const tx = parseEmail({ body, emailId: 'mail-10', senderEmail: 'alerts@hdfcbank.net' });
    expect(tx).toMatchObject({
      type: 'income',
      amount: 5000,
      merchant: 'CHALLA RAJINEEKAR',
      bankName: 'HDFC',
      accountNumber: 'XX0229',
      availableBalance: 5022.98,
      instrumentType: 'neft',
      category: 'Account Credit',
    });
    expect(tx?.date).toEqual(new Date(2026, 4, 13));
  });

  it('skips an advisory transfer-limit notice, which is not a transaction', () => {
    const body =
      'Dear Challa, Greetings from HDFC Bank. To protect your account from unauthorized access on Apple Devices, transfer limits on new beneficiaries will soon be applicable for the first 72 hours. Cumulative transfer amount will be capped at Rs. 50,000 within the first 72 hours across all newly added beneficiaries.';
    expect(parseEmail({ body, emailId: 'mail-12', senderEmail: 'information@mailers.hdfcbank.bank.in' })).toBeNull();
  });
});

describe('HSBC emails', () => {
  it('reads a credit card transaction as an expense', () => {
    const body =
      'Dear Customer, We write to confirm that your Credit card no ending with 4482, has been used for INR 40472.80 for payment to TWALLET TELANGANA on 16 Jun 2026 at 16:21.';
    const tx = parseEmail({ body, emailId: 'mail-2', senderEmail: 'hsbc@mail.hsbc.co.in' });
    expect(tx).toMatchObject({
      type: 'expense',
      amount: 40472.8,
      merchant: 'TWALLET TELANGANA',
      bankName: 'HSBC',
      accountNumber: 'XX4482',
      accountType: 'credit_card',
      category: 'Credit Card Purchase',
    });
    expect(tx?.date).toEqual(new Date(2026, 5, 16));
  });
});
