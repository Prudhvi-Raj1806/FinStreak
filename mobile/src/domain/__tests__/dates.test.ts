import { addMonthsClamped } from '../dates';

describe('addMonthsClamped', () => {
  it('keeps the day when the target month is long enough', () => {
    expect(addMonthsClamped(new Date(2026, 11, 15), 1)).toEqual(new Date(2027, 0, 15));
  });
  it('clamps to the last day of a shorter month', () => {
    expect(addMonthsClamped(new Date(2027, 0, 31), 1)).toEqual(new Date(2027, 1, 28));
    expect(addMonthsClamped(new Date(2028, 0, 31), 1)).toEqual(new Date(2028, 1, 29));
  });
  it('a leap day rolls to the 28th in a non-leap year', () => {
    expect(addMonthsClamped(new Date(2028, 1, 29), 12)).toEqual(new Date(2029, 1, 28));
  });
});
