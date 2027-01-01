import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { alpha, radius, space, useTheme } from '../theme';
import { useCorrectPulse, XpPill } from './game';
import { Icon } from './Icon';
import { T } from './kit';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

/**
 * Çoktan seçmeli şıklar (§3): ≥56 dp, yarıçap 18, 30 dp harf dairesi.
 * Doğru: `correct` kenar + %8 dolgu + parıltı + "+XP" çipi; yanlış: `wrong` kenar + ✕; diğerleri %50 opak.
 */
export function OptionList({
  options,
  answer,
  picked,
  onPick,
  reveal,
  xp,
  selectOnly,
}: {
  options: string[];
  answer: number;
  picked: number | null;
  onPick?: (i: number) => void;
  /** Seçim olmadan doğru cevabı göster (örnek çözüm). */
  reveal?: boolean;
  /** Doğru cevapta gösterilecek XP. */
  xp?: number;
  /** Deneme modu: cevap gösterilmez, seçim değiştirilebilir. */
  selectOnly?: boolean;
}) {
  const { c, d } = useTheme();
  const pulse = useCorrectPulse();
  const answered = !selectOnly && (picked !== null || !!reveal);
  useEffect(() => {
    if (!selectOnly && picked !== null && picked === answer) pulse.play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);

  return (
    <View style={{ gap: space.md }}>
      {options.map((o, i) => {
        const isAnswer = i === answer;
        const state = selectOnly ? (i === picked ? 'selected' : 'idle') : !answered ? 'idle' : isAnswer ? 'correct' : i === picked ? 'wrong' : 'dim';
        const border = state === 'correct' ? c.correct : state === 'wrong' ? c.wrong : d.hairline;
        const row = (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={`${LETTERS[i]}: ${o}${state === 'correct' ? ', doğru cevap' : state === 'wrong' ? ', yanlış' : state === 'selected' ? ', seçili' : ''}`}
            accessibilityState={{ selected: state === 'selected' }}
            disabled={answered || !onPick}
            onPress={() => onPick?.(i)}
            style={({ pressed }) => ({
              minHeight: 56,
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
              paddingHorizontal: space.md,
              paddingVertical: space.sm,
              borderRadius: 18,
              borderWidth: state === 'idle' || state === 'dim' ? 1 : 1.5,
              borderColor: state === 'selected' || (pressed && state === 'idle') ? c.accent : border,
              backgroundColor:
                state === 'correct' ? alpha(c.correct, 0.08) : state === 'wrong' ? alpha(c.wrong, 0.08) : state === 'selected' ? alpha(c.accent, 0.16) : d.cardTop,
              opacity: state === 'dim' ? 0.5 : 1,
              shadowColor: state === 'correct' ? c.correct : 'transparent',
              shadowOpacity: state === 'correct' ? 0.45 : 0,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 0 },
            })}>
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: state === 'correct' ? c.correct : state === 'wrong' ? c.wrong : state === 'selected' ? c.accent : 'transparent',
                borderWidth: state === 'correct' || state === 'wrong' ? 0 : 1,
                borderColor: alpha(c.text, 0.2),
              }}>
              {state === 'correct' ? (
                <Icon name="check" size={16} color={c.bg} strokeWidth={2.5} />
              ) : state === 'wrong' ? (
                <Icon name="close" size={16} color={c.bg} strokeWidth={2.5} />
              ) : (
                <T v="label" color={state === 'selected' ? c.bg : c.textMuted}>
                  {LETTERS[i]}
                </T>
              )}
            </View>
            <T style={{ flex: 1 }}>{o}</T>
            {state === 'correct' && picked === answer && xp ? <XpPill xp={xp} /> : null}
          </Pressable>
        );
        return state === 'correct' && picked !== null ? (
          <Animated.View key={i} style={pulse.style}>
            {row}
          </Animated.View>
        ) : (
          row
        );
      })}
    </View>
  );
}
