import { HOLDING_TYPES, HOLDING_TYPE_LABEL, advanceSipDate, summarize, type Holding } from '../investments';

describe('summarize', () => {
  it('totals invested and current value and works out the gain', () => {
    const holdings: Holding[] = [
      { id: '1', type: 'stock', investedPaise: 100000, currentPaise: 150000 },
      { id: '2', type: 'gold', investedPaise: 50000, currentPaise: 45000 },
    ];
    expect(summarize(holdings)).toEqual({
      investedPaise: 150000,
      currentPaise: 195000,
      gainPaise: 45000,
      gainPercent: 30,
    });
  });

  it('reports zero percent when nothing has been invested', () => {
    expect(summarize([]).gainPercent).toBe(0);
  });
});

describe('holding type labels', () => {
  it('has a label for every type', () => {
    for (const t of HOLDING_TYPES) expect(HOLDING_TYPE_LABEL[t]).toBeTruthy();
  });
});

describe('advanceSipDate', () => {
  it('moves a monthly SIP to the same day next month', () => {
    const d = advanceSipDate(new Date(2026, 0, 5), 'monthly');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 1, 5]);
  });
});
