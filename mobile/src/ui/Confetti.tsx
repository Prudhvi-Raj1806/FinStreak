import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

/**
 * A one-off confetti burst, matching the APK's milestone popup: 28 pieces that
 * blast out from the top centre, fall under gravity and fade over about three
 * seconds. It plays once and uses no extra library.
 */

const COLORS = ['#2E7D32', '#D4AF37', '#CD7F32', '#60A5FA', '#A8A8A8', '#FFFFFF'];
const PIECES = 28;
const DURATION_MS = 3000;

interface Piece {
  color: string;
  x: Animated.Value;
  y: Animated.Value;
  spin: Animated.Value;
  opacity: Animated.Value;
  /** Horizontal spread and drop distance, fixed per piece. */
  dx: number;
  dy: number;
  turns: number;
}

function makePieces(): Piece[] {
  return Array.from({ length: PIECES }, (_, i) => ({
    color: COLORS[i % COLORS.length],
    x: new Animated.Value(0),
    y: new Animated.Value(0),
    spin: new Animated.Value(0),
    opacity: new Animated.Value(1),
    // Blast mostly sideways and downward, as the APK's explosive blast does.
    dx: (Math.random() - 0.5) * 220,
    dy: 90 + Math.random() * 160,
    turns: 1 + Math.random() * 2,
  }));
}

export function Confetti() {
  const [pieces] = useState(makePieces);

  useEffect(() => {
    const anims = pieces.map((p) =>
      Animated.parallel([
        Animated.timing(p.x, { toValue: p.dx, duration: DURATION_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        // Gravity: the drop speeds up as the piece falls.
        Animated.timing(p.y, { toValue: p.dy, duration: DURATION_MS, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(p.spin, { toValue: p.turns, duration: DURATION_MS, easing: Easing.linear, useNativeDriver: true }),
        Animated.sequence([
          Animated.delay(DURATION_MS * 0.6),
          Animated.timing(p.opacity, { toValue: 0, duration: DURATION_MS * 0.4, useNativeDriver: true }),
        ]),
      ]),
    );
    Animated.parallel(anims).start();
  }, [pieces]);

  return (
    <View pointerEvents="none" style={styles.layer}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={[
            styles.piece,
            {
              backgroundColor: p.color,
              opacity: p.opacity,
              transform: [
                { translateX: p.x },
                { translateY: p.y },
                { rotate: p.spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'flex-start' },
  piece: { position: 'absolute', top: 0, width: 7, height: 10, borderRadius: 2 },
});
