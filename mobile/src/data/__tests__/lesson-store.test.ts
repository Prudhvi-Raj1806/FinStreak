import { clearLessons, lessonResultsNow, recordLesson } from '../lessonStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);


describe('lesson answers', () => {
  beforeEach(async () => {
    await clearLessons('user-a');
    await clearLessons('user-b');
  });

  it('scores a right answer 100 and a wrong one 0', () => {
    recordLesson('user-a', 'budget', true);
    recordLesson('user-a', 'sip', false);
    expect(lessonResultsNow('user-a').budget).toEqual({ completed: true, score: 100 });
    expect(lessonResultsNow('user-a').sip).toEqual({ completed: true, score: 0 });
  });

  it('keeps each account separate on the same phone', () => {
    recordLesson('user-a', 'budget', true);
    expect(lessonResultsNow('user-b')).toEqual({});
  });

  it('forgets an account when cleared', async () => {
    recordLesson('user-a', 'budget', true);
    await clearLessons('user-a');
    expect(lessonResultsNow('user-a')).toEqual({});
  });
});
