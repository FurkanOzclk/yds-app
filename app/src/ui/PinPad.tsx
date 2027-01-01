import { useState } from 'react';
import { Icon } from './Icon';
import { Pressable, View } from 'react-native';
import { alpha, radius, space, useTheme } from '../theme';
import { T } from './kit';

/** 4 haneli PIN girişi: kendi tuş takımı (klavye açılmaz). */
export function PinPad({ onComplete, error }: { onComplete: (pin: string) => Promise<boolean> | boolean; error?: string }) {
  const { c, d } = useTheme();
  const [pin, setPin] = useState('');
  const [wrong, setWrong] = useState(false);

  const press = async (k: string) => {
    if (k === 'del') return setPin((p) => p.slice(0, -1));
    const next = (pin + k).slice(0, 4);
    setPin(next);
    setWrong(false);
    if (next.length === 4) {
      const ok = await onComplete(next);
      if (!ok) {
        setWrong(true);
        setPin('');
      }
    }
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  return (
    <View style={{ alignItems: 'center', gap: space.lg }}>
      <View style={{ flexDirection: 'row', gap: space.lg }} accessibilityLabel={`${pin.length} hane girildi`}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={{
              width: 16,
              height: 16,
              borderRadius: 8,
              backgroundColor: i < pin.length ? c.text : 'transparent',
              borderWidth: 1.5,
              borderColor: wrong ? c.wrong : i < pin.length ? c.text : d.hairline,
            }}
          />
        ))}
      </View>
      <T v="label" color={c.wrong} style={{ minHeight: 20 }}>
        {wrong ? (error ?? 'PIN yanlış, tekrar dene') : ''}
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 3 * 72 + 2 * space.md, gap: space.md }}>
        {keys.map((k, i) =>
          k === '' ? (
            <View key={i} style={{ width: 72, height: 64 }} />
          ) : (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={k === 'del' ? 'Sil' : k}
              onPress={() => press(k)}
              style={({ pressed }) => ({
                minWidth: 72,
                minHeight: 64,
                borderRadius: radius.pill,
                backgroundColor: k === 'del' ? 'transparent' : alpha(c.text, pressed ? 0.12 : 0.05),
                borderWidth: k === 'del' ? 0 : 1,
                borderColor: d.hairline,
                alignItems: 'center',
                justifyContent: 'center',
              })}>
              {k === 'del' ? (
                <Icon name="backspace" size={26} color={c.text} />
              ) : (
                <T v="title" style={{ fontSize: 28, lineHeight: 34, fontWeight: '500' }} maxFontSizeMultiplier={1.3}>
                  {k}
                </T>
              )}
            </Pressable>
          ),
        )}
      </View>
    </View>
  );
}
