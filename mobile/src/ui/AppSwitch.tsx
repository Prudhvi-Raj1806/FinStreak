import { Switch, type SwitchProps } from 'react-native';
import { colors } from './theme';

/** On the web the "on" knob has its own colour, teal unless it is set. React Native's types do not list it. */
const WHITE_KNOB = { thumbColor: '#FFFFFF', activeThumbColor: '#FFFFFF' } as SwitchProps;

/** The app's switch: a green track with a white knob, the same on Android, iOS and the web. */
export function AppSwitch(props: Omit<SwitchProps, 'thumbColor' | 'trackColor'>) {
  return <Switch trackColor={{ false: colors.chipBorder, true: colors.primary }} {...WHITE_KNOB} {...props} />;
}
