import 'package:flutter_test/flutter_test.dart';
import 'package:finella/core/services/streak_service.dart';

void main() {
  group('nextStreakAfterReconcile', () {
    test('first ever reconcile starts the streak at 1', () {
      expect(nextStreakAfterReconcile(current: 0, gapDays: null), 1);
    });

    test('consecutive day extends the streak by 1', () {
      expect(nextStreakAfterReconcile(current: 4, gapDays: 1), 5);
    });

    test('same calendar day leaves the streak unchanged', () {
      expect(nextStreakAfterReconcile(current: 4, gapDays: 0), 4);
    });

    test('a missed day decays the streak by about 20%', () {
      expect(nextStreakAfterReconcile(current: 10, gapDays: 2), 8);
    });

    test('a lapsed streak (reset to 0) restarts at 1 instead of throwing', () {
      // resetStreakIfBroken() zeroes currentStreak when the user opens the
      // reconcile screen after a missed day. Reconciling then used to call
      // clamp(1, 0), which throws ArgumentError and blocks reconciling.
      expect(
        () => nextStreakAfterReconcile(current: 0, gapDays: 2),
        returnsNormally,
      );
      expect(nextStreakAfterReconcile(current: 0, gapDays: 2), 1);
    });

    test('a long gap never drops a streak below 1', () {
      expect(nextStreakAfterReconcile(current: 1, gapDays: 30), 1);
      expect(nextStreakAfterReconcile(current: 2, gapDays: 30), 2);
    });
  });
}
