jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import { clearLessons, lessonResultsNow, recordLesson } from '../lessonStore';

describe('lesson answers', () => {
  beforeEach(async () => {
    await clearLessons();
  });

  it('scores a right answer 100 and a wrong one 0', () => {
    recordLesson('budget', true);
    recordLesson('sip', false);
    expect(lessonResultsNow().budget).toEqual({ completed: true, score: 100 });
    expect(lessonResultsNow().sip).toEqual({ completed: true, score: 0 });
  });

  it('forgets every answer when cleared', async () => {
    recordLesson('budget', true);
    await clearLessons();
    expect(lessonResultsNow()).toEqual({});
  });
});
