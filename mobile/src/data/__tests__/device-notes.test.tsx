import { act, useEffect } from 'react';
import { Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { renderScreen } from '@/testing/render';
import { clearDeviceNotes, useDeviceNotes } from '../deviceNotes';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let mockUid = 'notes-a';

type Hook = ReturnType<typeof useDeviceNotes>;
let latest: Hook | undefined;

function Probe({ onRender }: { onRender: (value: Hook) => void }) {
  const value = useDeviceNotes(mockUid, 'holding-notes');
  useEffect(() => {
    onRender(value);
  });
  return <Text>{JSON.stringify(value.notes ?? null)}</Text>;
}

async function mount(uid: string) {
  mockUid = uid;
  const screen = await renderScreen(
    <Probe
      onRender={(value) => {
        latest = value;
      }}
    />,
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return screen;
}

it('keeps a trimmed note per holding, and removes it when cleared', async () => {
  await mount('notes-a');
  act(() => latest?.setNote('h1', '  SIP top-up plan  '));
  expect(latest?.notes).toEqual({ h1: 'SIP top-up plan' });
  expect(JSON.parse((await AsyncStorage.getItem('finstreak:holding-notes:notes-a')) ?? '{}')).toEqual({ h1: 'SIP top-up plan' });

  act(() => latest?.setNote('h1', '   '));
  expect(latest?.notes).toEqual({});
  act(() => latest?.setNote('h2', 'Keep for tax'));
  act(() => latest?.removeNote('h2'));
  expect(latest?.notes).toEqual({});
});

it('loads saved notes for the user, and forgets them when the device data is cleared', async () => {
  await AsyncStorage.setItem('finstreak:holding-notes:notes-b', JSON.stringify({ h9: 'Emergency money' }));
  const screen = await mount('notes-b');
  expect(screen.has('Emergency money')).toBe(true);
  await act(async () => {
    await clearDeviceNotes('notes-b');
  });
  expect(latest?.notes).toEqual({});
  expect(await AsyncStorage.getItem('finstreak:holding-notes:notes-b')).toBeNull();
});
