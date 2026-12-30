import { LESSONS, lessonProgress } from '../lessons';

describe('lessons', () => {
  it('has six lessons, each with three options and a valid answer', () => {
    expect(LESSONS).toHaveLength(6);
    for (const l of LESSONS) {
      expect(l.options).toHaveLength(3);
      expect(l.answer).toBeGreaterThanOrEqual(0);
      expect(l.answer).toBeLessThan(3);
    }
  });

  it('counts the share of lessons completed', () => {
    expect(lessonProgress([])).toBe(0);
    expect(lessonProgress([LESSONS[0].id, LESSONS[1].id, LESSONS[2].id])).toBe(0.5);
    expect(lessonProgress(LESSONS.map((l) => l.id))).toBe(1);
  });

  it('has no em dashes in any lesson text', () => {
    for (const l of LESSONS) {
      expect(`${l.title} ${l.body} ${l.question}`).not.toMatch(/\u2014/);
    }
  });
});
