import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** A full screen that scrolls. Its content stops below the status bar, as in the old app, instead of running under the clock. */
export function ScreenScroll({ style, ...rest }: ScrollViewProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[style, { paddingTop: insets.top }]}>
      <ScrollView {...rest} />
    </View>
  );
}
