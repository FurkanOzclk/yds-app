import { TextInput, View } from 'react-native';
import { radius, space, typography, useTheme } from '../theme';
import { T } from './kit';

export function Field({
  label,
  hint,
  ...props
}: React.ComponentProps<typeof TextInput> & { label: string; hint?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space.xs, marginBottom: space.lg }}>
      <T v="label">{label}</T>
      <TextInput
        placeholderTextColor={c.textMuted}
        maxFontSizeMultiplier={1.6}
        style={[
          typography.body,
          {
            minHeight: 48,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: radius.md,
            paddingHorizontal: space.md,
            color: c.text,
            backgroundColor: c.surface,
          },
        ]}
        {...props}
      />
      {hint ? (
        <T v="label" color={c.textMuted}>
          {hint}
        </T>
      ) : null}
    </View>
  );
}
