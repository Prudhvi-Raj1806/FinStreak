import { act } from 'react';
import { StyleSheet, Text, type ViewStyle } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createRoot } from 'test-renderer';
import { AvatarFace } from '@/ui/AvatarFace';
import { ScreenScroll } from '@/ui/ScreenScroll';

async function render(element: React.ReactElement, top = 0) {
  const root = createRoot({ textComponentTypes: ['Text', 'RCTText'] });
  const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top, right: 0, bottom: 0, left: 0 } };
  const draw = (e: React.ReactElement) => act(async () => root.render(<SafeAreaProvider initialMetrics={metrics}>{e}</SafeAreaProvider>));
  await draw(element);
  const photo = () => root.container.queryAll((n) => n.props.accessibilityLabel === 'Profile photo')[0];
  const letter = () => root.container.queryAll((n) => n.children.length === 1 && n.children[0] === 'P').length > 0;
  return { root, draw, photo, letter };
}

const face = (photoURL: string | null) => <AvatarFace photoURL={photoURL} initial="P" size={34} textStyle={null} />;

it('shows the Google picture when there is one, and the letter when there is not', async () => {
  const withPhoto = await render(face('https://example.com/a.jpg'));
  expect(withPhoto.photo()).toBeTruthy();
  expect(withPhoto.letter()).toBe(false);
  const without = await render(face(null));
  expect(without.photo()).toBeUndefined();
  expect(without.letter()).toBe(true);
});

it('falls back to the letter when the picture cannot load, and tries again for a new picture', async () => {
  const view = await render(face('https://example.com/a.jpg'));
  await act(async () => (view.photo().props.onError as (e: unknown) => void)({ nativeEvent: { error: 'offline' } }));
  expect(view.letter()).toBe(true);
  await view.draw(face('https://example.com/b.jpg'));
  expect(view.photo()).toBeTruthy();
});

it('keeps scrolled content below the status bar', async () => {
  const view = await render(
    <ScreenScroll style={{ flex: 1 }}>
      <Text>P</Text>
    </ScreenScroll>,
    52,
  );
  const padded = view.root.container.queryAll((n) => (StyleSheet.flatten(n.props.style as ViewStyle) ?? {}).paddingTop === 52);
  expect(padded).toHaveLength(1);
  expect(padded[0].props.contentContainerStyle).toBeUndefined();
});
