import { View } from 'react-native';
import { Icon, IconName } from './Icon';
import { space, useTheme } from '../theme';
import { Screen, Surface, T } from './kit';
import { TopBar } from './TopBar';

export function Placeholder({
  title,
  icon,
  text,
}: {
  title: string;
  icon: IconName;
  text: string;
}) {
  const { c } = useTheme();
  return (
    <Screen>
      <TopBar title={title} />
      <Surface style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xxl }}>
        <Icon name={icon} size={48} color={c.textMuted} />
        <View style={{ alignItems: 'center', gap: space.xs }}>
          <T v="heading">Yakında</T>
          <T color={c.textMuted} style={{ textAlign: 'center' }}>
            {text}
          </T>
        </View>
      </Surface>
    </Screen>
  );
}
