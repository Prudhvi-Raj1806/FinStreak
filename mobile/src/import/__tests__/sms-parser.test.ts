/**
 * Ported from the APK's sms_parser_test.dart and kotak_sms_parse_test.dart.
 * The bodies and expected values are the same, so the port must match the Flutter output.
 */
import { bankNameForSender, isBankSms, parseSms } from '../parsers/sms';

const NOW = new Date(2026, 5, 27);

function parse(body: string, sender: string, smsId = 's', date = NOW) {
  return parseSms({ body, sender, smsId, date });
}

describe('promos and reminders are skipped', () => {
  it('skips a pre-approved loan promo', () => {
    const body =
      'Hi Customer, school spends adding up? Your instant Rs.3,00,000 is pre-approved with Kotak Personal Loan.Tap: https://1.kotak.bank.in/KOTAKB/YPJkRL T&C';
    expect(parse(body, 'VK-KOTAKB')).toBeNull();
  });

  it('skips every Kotak loan and card promo', () => {
    const promos = [
      'Hi Customer, school spends adding up? Your instant Rs.3,00,000 is pre-approved with Kotak Personal Loan.Tap: https://1.kotak.bank.in/KOTAKB/YPJkRL T&C',
      'Get pre-approved Kotak Air Credit Card with 0 Joining Fees & enjoy Rs.25,000+ travel perks. Limit: Rs.268500. Tap https://1.kotak.bank.in/KOTAKB/YOP3Su T&C',
      'Hi Customer, unexpected expense? Rs. 3,00,000 from Kotak Personal Loan can help you handle it. 100% digital. Tap: https://1.kotak.bank.in/KOTAKB/YJDmHE T&C',
      'Hi Customer, monsoon leaks are easier fixed early. Get an instant Rs.3,00,000 from Kotak Personal Loan. Tap: https://1.kotak.bank.in/KOTAKB/YHYU2a T&C',
      'Hi Customer, sale season is here! Shop with pre-approved Rs. 3,00,000 from Kotak Personal Loan. 100% online. Tap https://1.kotak.bank.in/KOTAKB/YGZEYI T&C',
    ];
    promos.forEach((body, i) => expect(parse(body, 'VK-KOTAKB', `p${i}`)).toBeNull());
  });

  it('skips IDFC loan and IndusInd EMI-offer promos', () => {
    const promos = [
      'Hi! Withdraw Rs.438000 at 0 foreclosure charges with FIRSTmoney Smart Personal Loan by IDFC FIRST Bank. Hurry! https://idfcfs.bank.in/IDFCFB/YIrok9 TCA',
      'Dear Customer, you can customize your personal loan of Rs. 438000 with FIRSTmoney by IDFC FIRST Bank! Hurry & apply now https://idfcfs.bank.in/IDFCFB/YLfAo2 TCA',
      'Hello, your IDFC FIRST Bank FIRSTmoney Smart Personal Loan offer of Rs. 438000 is waiting! Get Now: https://idfcfs.bank.in/IDFCFB/YF_tSM TCA',
      'Dear Customer, emergency can strike anytime. With FIRSTmoney by IDFC FIRST Bank, get instant Rs. 301000 and bid worries goodbye. https://idfcfs.bank.in/IDFCFB/W1IPxt TCA',
      'Important Update: Break your INR 42995.04 Credit Card outstanding into EMIs and pay over time. Convert at: https://indusbk.in/INDUSB/woSBKxk - IndusInd Bank',
    ];
    promos.forEach((body, i) => expect(parse(body, 'VK-IDFCFB', `q${i}`)).toBeNull());
  });

  it('skips a telecom recharge promo with a bare link', () => {
    expect(parse('Alert 50%: data is consumed. Get 3GB per day for 3 days at Rs. 39. Recharge now i.airtel.in/dtpck-pre', 'AX-AIRTEL')).toBeNull();
  });

  it('skips an upcoming "will be debited" charge notice', () => {
    expect(parse('AMB Non Maintenance Chrg for May-2026 of Rs. 590.00 will be debited from your Account x2533 this month. Kotak Bank', 'VK-KOTAKB')).toBeNull();
  });

  it('skips a UPI mandate setup, but parses the mandate execution as a debit', () => {
    const setup =
      'Your UPI-Mandate for Rs.699.00 is successfully created towards JioHotstar from A/c No: XXXXXX1702. UMN:55dfbfaa@ybl. If not you, kindly report on 18001234. -SBI';
    expect(parse(setup, 'VK-SBIUPI', 'm1')).toBeNull();

    const exec = 'Rs.699.00 debited from A/c XXXXXX1702 towards JioHotstar via UPI AutoPay mandate on 25-Jun-26.';
    const tx = parse(exec, 'VK-SBIUPI', 'm2');
    expect(tx).toMatchObject({ type: 'expense', amount: 699 });
  });
});

describe('bank transactions', () => {
  it('parses a real debit', () => {
    const tx = parse('Rs.500.00 debited from your Kotak Bank A/c XX1234 on 01-Jun-26. UPI Ref 123456789012.', 'VK-KOTAKB', 's2');
    expect(tx).toMatchObject({ amount: 500, type: 'expense' });
  });

  it('reads an SBI NACH credit as income with the biller name', () => {
    const tx = parse(
      'Dear Customer,Your A/C XXXXX761702 has a credit by NACH- HINDUSTAN COPPER LTD of Rs 2.00 on 05/03/26. Avl Bal Rs 56.98. Download YONO-SBI',
      'VK-SBIINB',
      'n1',
    );
    expect(tx).toMatchObject({ type: 'income', amount: 2, merchant: 'HINDUSTAN COPPER LTD' });
  });

  it('keeps a NACH debit as an expense', () => {
    const tx = parse('Rs 500.00 debited by NACH- BAJAJ FINANCE of A/c XX1234 on 05-03-26.', 'VK-SBIINB', 'n2');
    expect(tx).toMatchObject({ type: 'expense', merchant: 'BAJAJ FINANCE' });
  });

  it('reads an ICICI INFT self-transfer credit with account, ref, merchant and date', () => {
    const tx = parse(
      'ICICI Bank Account XX800 credited:Rs. 1,00,000.00 on 29-Jun-26. Info INF*INFT*000088724565*Self. Available Balance is Rs. 1,01,952.79.',
      'AD-ICICIB',
      'i1',
    );
    expect(tx).toMatchObject({
      type: 'income',
      amount: 100000,
      bankName: 'ICICI Bank',
      accountNumber: 'XX800',
      merchant: 'Self',
      upiRef: '000088724565',
    });
    expect(tx?.date).toEqual(new Date(2026, 5, 29));
  });

  it('reads an Axis card "Spent" SMS with the merchant, not the SMS-block number', () => {
    const body = 'Spent\nCard no. XX0689\nINR 100\n01-04-25 14:06:51\nGUNDU  ANUR\nAvl Lmt INR 49721.88\nSMS BLOCK 0689 to 919951860002, if not you - Axis Bank';
    expect(parse(body, 'AX-AXISBK', 's3')).toMatchObject({ amount: 100, merchant: 'GUNDU ANUR', type: 'expense', accountNumber: 'XX0689' });
  });

  it('reads an Axis UPI P2M debit with the merchant and ref', () => {
    const body = 'INR 22167.00 debited\nA/c no. XX6626\n27-06-26, 14:58:29\nUPI/P2M/617828965626/Life Insurance Copo\nNot you? SMS BLOCKUPI Cust ID to 919951860002';
    expect(parse(body, 'AX-AXISBK', 's4')).toMatchObject({
      type: 'expense',
      amount: 22167,
      merchant: 'Life Insurance Copo',
      accountNumber: 'XX6626',
      upiRef: '617828965626',
    });
  });

  it('parses a Kotak "Sent … Fraud link" UPI debit, which a link would otherwise drop', () => {
    const tx = parse(
      'Sent Rs.1200.00 from Kotak Bank AC X3304 to 9542878276@ibl on 10-07-26.UPI Ref 619145032342. Not you, https://kotak.com/KBANKT/Fraud',
      'VM-KOTAKB',
      'test1',
      new Date(2026, 6, 10),
    );
    expect(tx).toMatchObject({ type: 'expense', amount: 1200, upiRef: '619145032342' });
    expect(isBankSms('VM-KOTAKB')).toBe(true);
  });

  it('shows a phone-number payee VPA as the merchant, not null', () => {
    const tx = parse(
      'Sent Rs.30.00 from Kotak Bank AC X3304 to 9966358368@axl on 10-07-26.UPI Ref 655739332520. Not you, https://kotak.com/KBANKT/Fraud',
      'VM-KOTAKB',
      'test2',
      new Date(2026, 6, 10),
    );
    expect(tx).toMatchObject({ merchant: '9966358368@axl', amount: 30 });
  });

  it('names the payee of a "to VPA" debit, never the reference number in brackets', () => {
    const body = (vpa: string) => `Rs.250.00 debited from a/c XX1234 on 28-12-26 to VPA ${vpa} (UPI Ref No 636212345678). Not you? Call 18002586161 -HDFC Bank`;
    expect(parse(body('shop@okaxis'), 'VM-HDFCBK')).toMatchObject({ merchant: 'shop', amount: 250, upiRef: '636212345678' });
    expect(parse(body('9876543210@ybl'), 'VM-HDFCBK')?.merchant).toBe('9876543210@ybl');
  });

  it('resolves a named payee VPA to its handle', () => {
    const tx = parse(
      'Sent Rs.500.00 from Kotak Bank AC X3304 to EKART@ybl on 10-07-26.UPI Ref 655739332521. Not you, https://kotak.com/KBANKT/Fraud',
      'VM-KOTAKB',
      'test3',
      new Date(2026, 6, 10),
    );
    expect(tx?.merchant).toBe('EKART');
  });

  it('reads an SBI credit typed in with no sender, including its date', () => {
    const tx = parse('Dear SBI User, your A/c X7169-credited by Rs.90 on 11Dec25 transfer from BOLLU VENU Ref No 115489645608 -SBI', '', '', new Date(2026, 6, 11));
    expect(tx).toMatchObject({ type: 'income', amount: 90, merchant: 'BOLLU VENU' });
    expect(tx?.date).toEqual(new Date(2025, 11, 11));
  });
});

describe('Indian Overseas Bank', () => {
  it('recognises its sender IDs, including bare and newer ones', () => {
    for (const s of ['AD-IOBCHN', 'VM-IOBBNK', 'JD-IOBNET', 'AX-IOBINB', 'IOBCHN', 'BP-INDOVB']) {
      expect(isBankSms(s)).toBe(true);
      expect(bankNameForSender(s)).toBe('Indian Overseas Bank');
    }
  });

  it('recognises its branded RCS sender name', () => {
    expect(isBankSms('Indian Overseas Bank')).toBe(true);
    expect(bankNameForSender('Indian Overseas Bank')).toBe('Indian Overseas Bank');
  });

  it('parses an IOB UPI debit end to end', () => {
    const body = 'INR 22167.00 debited\nA/c no. XX6626\n27-06-26, 14:58:29\nUPI/P2M/617828965626/Life Insurance Copo\nNot you? SMS BLOCKUPI Cust ID to 919951860002';
    expect(parse(body, 'AD-IOBCHN', 's5')).toMatchObject({ bankName: 'Indian Overseas Bank', amount: 22167, merchant: 'Life Insurance Copo' });
  });

  it('reads an IOB UPI credit "from NAME-vpa@bank" as income with the payer name', () => {
    const body =
      'Your a/c no. XXXXX80 is credited by Rs.12000.00 on 2026-06-20 11:58:21.360, from K PRASHANTH CHARY-prasnt26-2@okicici(-(UPI Ref no 617168903998)).Payer Remark - UPI -IOB';
    expect(parse(body, 'Indian Overseas Bank', 's6')).toMatchObject({
      type: 'income',
      amount: 12000,
      merchant: 'K PRASHANTH CHARY',
      bankName: 'Indian Overseas Bank',
      upiRef: '617168903998',
    });
  });

  it('reads a phone-suffixed IOB credit as the payer, not the PhonePe remark', () => {
    const body =
      'Your a/c no. XXXXX80 is credited by Rs.6000.00 on 2026-06-19 22:24:23.434, from Palapolu Kameshwara Rao-6304838283-2¡ybl(UPI Ref no 055154224631).Payer Remark - Payment from PhonePe -IOB';
    expect(parse(body, 'Indian Overseas Bank', 's7')).toMatchObject({
      type: 'income',
      amount: 6000,
      merchant: 'Palapolu Kameshwara Rao',
      upiRef: '055154224631',
    });
  });
});
