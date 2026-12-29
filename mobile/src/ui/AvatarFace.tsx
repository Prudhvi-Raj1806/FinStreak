import { useState } from 'react';
import { Image, Text, type StyleProp, type TextStyle } from 'react-native';

/** What goes inside a round avatar: the Google picture, or the first letter when there is none or it cannot load. */
export function AvatarFace({
  photoURL,
  initial,
  size,
  textStyle,
}: {
  photoURL: string | null | undefined;
  initial: string;
  size: number;
  textStyle: StyleProp<TextStyle>;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!photoURL || failed === photoURL) return <Text style={textStyle}>{initial}</Text>;
  return (
    <Image
      source={{ uri: photoURL }}
      style={{ width: size, height: size, borderRadius: size / 2 }}
      onError={() => setFailed(photoURL)}
      accessibilityLabel="Profile photo"
      accessibilityIgnoresInvertColors
    />
  );
}
