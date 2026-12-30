import { BILL_REMINDER_PREFIX, RECONCILE_REMINDER_ID, routeForNotification } from '../tapRoute';

describe('routeForNotification', () => {
  it('opens Reconcile for the 9 PM reminder', () => {
    expect(routeForNotification(RECONCILE_REMINDER_ID)).toBe('/reconcile');
  });

  it('opens Recurring payments for a bill or EMI reminder', () => {
    expect(routeForNotification(`${BILL_REMINDER_PREFIX}loan-1-2026-05-01`)).toBe('/recurring');
  });

  it('does nothing for a notification the app does not know', () => {
    expect(routeForNotification('something-else')).toBeNull();
    expect(routeForNotification('')).toBeNull();
  });
});
