import { withArea } from '../theme';
import { router } from 'expo-router';
import { View } from 'react-native';
import { getMethods } from '../content/bank';
import { space, useTheme } from '../theme';
import { IconButton, Screen, Surface, T } from '../ui/kit';
import { Markdown } from '../ui/Markdown';
import { withProfile } from '../ui/withProfile';

/** Sınav günü ve zaman yönetimi kartları (content/methods/tactics.json). */
function Tactics() {
  const { c } = useTheme();
  const tactics = getMethods().tactics;
  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.sm }}>
        <IconButton icon="back" label="Geri" onPress={() => (router.canGoBack() ? router.back() : router.replace('/questions'))} />
        <T v="title" accessibilityRole="header">
          Sınav taktikleri
        </T>
      </View>
      <T v="label" color={c.textMuted} style={{ marginBottom: space.lg }}>
        {tactics.length} kart · sınav günü ve zaman yönetimi
      </T>
      <View style={{ gap: space.md }}>
        {tactics.map((t) => (
          <Surface key={t.id} style={{ gap: space.sm }}>
            <T v="heading">{t.title_tr}</T>
            <Markdown md={t.body_md} />
          </Surface>
        ))}
      </View>
    </Screen>
  );
}

export default withProfile(withArea('question', Tactics));
