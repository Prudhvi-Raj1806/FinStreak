import 'package:finella/core/web/web_shell.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

/// Reports whether the web layout is narrow, for a given window size.
Future<bool> narrowAt(WidgetTester tester, Size size) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);

  late bool narrow;
  await tester.pumpWidget(MaterialApp(
    home: Builder(builder: (context) {
      narrow = webIsNarrow(context);
      return const SizedBox();
    }),
  ));
  return narrow;
}

void main() {
  group('webIsNarrow', () {
    testWidgets('a phone-sized window is narrow', (tester) async {
      expect(await narrowAt(tester, const Size(390, 844)), isTrue);
    });

    testWidgets('a desktop window is not narrow', (tester) async {
      expect(await narrowAt(tester, const Size(1280, 800)), isFalse);
    });

    testWidgets('the breakpoint itself counts as desktop', (tester) async {
      expect(
        await narrowAt(tester, Size(kWebDesktopBreakpoint, 800)),
        isFalse,
      );
      expect(
        await narrowAt(tester, Size(kWebDesktopBreakpoint - 1, 800)),
        isTrue,
      );
    });
  });

  testWidgets('WebPageFrame shows the page alone at phone width',
      (tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(const MaterialApp(
      home: WebPageFrame(child: Text('Settings page')),
    ));

    expect(find.text('Settings page'), findsOneWidget);
    expect(find.byType(WebShell), findsNothing,
        reason: 'the desktop sidebar must not wrap pages on a phone');
  });
}
