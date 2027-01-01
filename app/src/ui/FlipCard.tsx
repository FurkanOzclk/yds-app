import { ReactNode, useEffect, useState } from 'react';
import { Pressable } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { celebration } from '../theme';

/**
 * Kart çevirme: Y ekseninde 180° (320 ms, Easing.inOut(cubic), perspektif 800); yüz yarıda değişir.
 * "Hareketi azalt" açıkken anında geçer. Kart değişince (flipped=false) animasyonsuz ön yüze döner.
 */
export function FlipCard({
  flipped,
  onFlip,
  front,
  back,
}: {
  flipped: boolean;
  onFlip: () => void;
  front: ReactNode;
  back: ReactNode;
}) {
  const reduced = useReducedMotion();
  const [showBack, setShowBack] = useState(flipped);
  const rot = useSharedValue(0);

  useEffect(() => {
    if (!flipped) {
      rot.value = 0;
      setShowBack(false);
      return;
    }
    if (reduced) {
      setShowBack(true);
      return;
    }
    const half = celebration.cardFlip.durationMs / 2;
    const ease = Easing.inOut(Easing.cubic);
    rot.value = withTiming(90, { duration: half, easing: ease }, (fin) => {
      if (!fin) return;
      scheduleOnRN(setShowBack, true);
      rot.value = -90;
      rot.value = withTiming(0, { duration: half, easing: ease });
    });
  }, [flipped, reduced, rot]);

  const style = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { rotateY: `${rot.value}deg` }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={showBack ? 'Kartın arka yüzü' : 'Kartı çevir'}
      disabled={flipped}
      onPress={onFlip}
      style={{ flex: 1 }}>
      <Animated.View style={[{ flex: 1 }, style]}>{showBack ? back : front}</Animated.View>
    </Pressable>
  );
}
