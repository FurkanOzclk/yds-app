import { withArea } from '../../theme';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../../state/app';
import { View } from 'react-native';
import { space } from '../../theme';
import { IconButton, Screen } from '../../ui/kit';
import { WordDetail } from '../../ui/WordDetail';
import { useStopAudioOnBlur } from '../../ui/Pronunciation';

function WordScreen() {
  useStopAudioOnBlur();
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApp();
  if (!app.profile) return <Redirect href="/" />;
  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <View style={{ flexDirection: 'row', marginBottom: space.sm }}>
        <IconButton icon="back" label="Geri" onPress={() => (router.canGoBack() ? router.back() : router.replace('/words'))} />
      </View>
      <WordDetail id={String(id)} onOpenWord={(x) => router.push(`/word/${encodeURIComponent(x)}`)} />
    </Screen>
  );
}

export default withArea('word', WordScreen);
