import { act, type ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createRoot, type TestInstance } from 'test-renderer';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } };

/** Renders a screen for a test, with helpers to find and use what a person would see. */
export async function renderScreen(element: ReactElement) {
  const root = createRoot({ textComponentTypes: ['Text', 'RCTText'] });
  await act(async () => root.render(<SafeAreaProvider initialMetrics={METRICS}>{element}</SafeAreaProvider>));

  const textOf = (node: TestInstance | string): string =>
    typeof node === 'string' ? node : node.children.map((c) => textOf(c as TestInstance | string)).join('');
  const all = (match: (n: TestInstance) => boolean) => root.container.queryAll(match);
  const label = (n: TestInstance) => String(n.props.accessibilityLabel ?? '');

  return {
    text: () => textOf(root.container),
    has: (text: string) => textOf(root.container).includes(text),
    /** Presses the last, innermost pressable with exactly this text or label, or else one that contains the text. */
    press: async (text: string) => {
      const pressable = all((n) => typeof n.props.onClick === 'function');
      const exact = pressable.filter((n) => textOf(n) === text || label(n) === text);
      const hits = exact.length > 0 ? exact : pressable.filter((n) => textOf(n).includes(text));
      const target = hits[hits.length - 1];
      if (!target) throw new Error(`Nothing to press for "${text}"`);
      await act(async () => (target.props.onClick as (e: unknown) => void)({ nativeEvent: {}, stopPropagation: () => {} }));
    },
    type: async (inputLabel: string, value: string) => {
      const input = all((n) => typeof n.props.onChangeText === 'function' && label(n) === inputLabel)[0];
      if (!input) throw new Error(`No input labelled "${inputLabel}"`);
      await act(async () => (input.props.onChangeText as (v: string) => void)(value));
    },
    /** Turns the switch with this label on or off. */
    toggle: async (switchLabel: string, on: boolean) => {
      const target = all((n) => typeof n.props.onChange === 'function' && label(n) === switchLabel)[0];
      if (!target) throw new Error('No switch labelled ' + switchLabel);
      await act(async () => (target.props.onChange as (e: unknown) => void)({ nativeEvent: { value: on } }));
    },
    value: (inputLabel: string) => all((n) => label(n) === inputLabel && 'value' in n.props)[0]?.props.value,
    unmount: () => act(async () => root.unmount()),
  };
}
