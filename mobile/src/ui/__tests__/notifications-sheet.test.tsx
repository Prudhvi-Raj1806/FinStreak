jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));

import { renderScreen } from '@/testing/render';
import type { StoredBill } from '@/domain/recurring';
import { NotificationsSheet } from '../NotificationsSheet';

const bill = (id: string, amountPaise: number): StoredBill => ({
  id, name: `Bill ${id}`, amountPaise, frequency: 'monthly', nextDue: new Date(2027, 0, 5), active: true, categoryName: 'Bills', accountId: null,
});

describe('NotificationsSheet', () => {
  it('says there is nothing new when no bill is due soon', async () => {
    const ui = await renderScreen(<NotificationsSheet visible bills={[]} onClose={() => undefined} />);
    expect(ui.has('No new notifications')).toBe(true);
  });

  it('shows how many bills are due and their total', async () => {
    const ui = await renderScreen(
      <NotificationsSheet visible bills={[bill('a', 100_000), bill('b', 50_000)]} onClose={() => undefined} />,
    );
    expect(ui.has('2 bills due soon · ₹1,500.00')).toBe(true);
  });

  it('uses the singular for one bill', async () => {
    const ui = await renderScreen(<NotificationsSheet visible bills={[bill('a', 100_000)]} onClose={() => undefined} />);
    expect(ui.has('1 bill due soon · ₹1,000.00')).toBe(true);
  });
});
