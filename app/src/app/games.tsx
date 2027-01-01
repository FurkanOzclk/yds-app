import { router } from 'expo-router';
import { View } from 'react-native';
import { DAILY_GAME_XP_CAP, GAME_IDS, GAME_TITLES, gameXpToday, struggledWords } from '../lib/games';
import { studyDay } from '../lib/dates';
import { useApp } from '../state/app';
import { AreaProvider, layout, space, useLayout, useTheme } from '../theme';
import { GAME_ICON, GAME_SUB, gameMode } from '../ui/fun';
import { Icon } from '../ui/Icon';
import { Chip, IconBadge, IconButton, ProgressBar, Screen, T, Tile } from '../ui/kit';
import { Stagger } from '../ui/motion';
import { withProfile } from '../ui/withProfile';
import { Yay } from '../ui/Yay';

const DESC = {
  match: 'İngilizceyi anlamıyla buluştur.',
  speed: 'Eşleşme doğru mu? 60 saniyede olabildiğince çok.',
  letters: 'Karışık harflerden kelimeyi kur.',
  listen: 'Dinle, duyduğun kelimeyi seç.',
} as const;

/** Oyun merkezi: 4 oyun, rekorlar, bugünkü oyun XP'si, zorlandıkların. FSRS'ye dokunmaz. */
function Games() {
  const app = useApp();
  const { c, mode, area } = useTheme();
  const { sc } = useLayout();
  const day = studyDay(Date.now());
  const rec = app.progress().records.games;
  const xp = gameXpToday(app.events, day);
  const lemma = new Map(app.entries.map((w) => [w.id, w.lemma]));
  const struggled = struggledWords(app.events, day).slice(0, 10).map((id) => lemma.get(id) ?? id);
  const cols = sc === 'compact' ? 1 : 2;
  return (
    <AreaProvider area="game">
      <Screen maxWidth={layout.readingMaxWidth + 200}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.lg }}>
          <IconButton icon="back" label="Geri" onPress={() => (router.canGoBack() ? router.back() : router.replace('/today'))} />
          <View style={{ flex: 1 }}>
            <T v="caption">Oyun molası</T>
            <T v="title" accessibilityRole="header">
              Oyunlar
            </T>
          </View>
        </View>
        <Tile glow={area.game.solid} style={{ gap: space.sm, marginBottom: layout.tileGap }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="caption">Bugünkü oyun XP'si</T>
            <T v="label" color={area.game.text} style={{ fontVariant: ['tabular-nums'] }}>
              {xp} / {DAILY_GAME_XP_CAP}
            </T>
          </View>
          <ProgressBar value={xp / DAILY_GAME_XP_CAP} height={6} />
          <T v="label" color={c.textMuted}>
            {xp >= DAILY_GAME_XP_CAP ? 'Bugünlük oyun XP’si doldu; oynamaya devam edebilirsin, rekorlar sayılır.' : 'Oyunlar kart takvimini değiştirmez; kısa bir mola gibi düşün.'}
          </T>
        </Tile>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: layout.tileGap }}>
          {GAME_IDS.map((g, i) => {
            const fam = mode[gameMode(g)];
            return (
              <Stagger key={g} i={i} style={{ flexBasis: cols === 1 ? '100%' : '48%', flexGrow: 1 }}>
                <Tile glow={fam.solid} onPress={() => router.push(`/game/${g}` as never)} accessibilityLabel={`${GAME_TITLES[g]}. ${DESC[g]}`} style={{ flex: 1, justifyContent: 'center' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                    <IconBadge icon={GAME_ICON[g]} fam={fam} size={52} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <T v="heading">
                        {GAME_TITLES[g]} · {GAME_SUB[g]}
                      </T>
                      <T v="label" color={c.textMuted}>
                        {DESC[g]}
                      </T>
                      <T v="label" color={fam.text}>
                        {rec[g] !== undefined ? `Rekorun ${rec[g]} puan` : 'Henüz rekor yok'}
                      </T>
                    </View>
                    <Icon name="forward" size={20} color={c.textMuted} />
                  </View>
                </Tile>
              </Stagger>
            );
          })}
        </View>
        {struggled.length ? (
          <Tile style={{ gap: space.sm, marginTop: layout.tileGap }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Yay mood="thinking" size={48} />
              <View style={{ flex: 1 }}>
                <T v="caption">Zorlandıkların</T>
                <T v="label" color={c.textMuted}>
                  Sonraki oyunlarda öne çıkacaklar.
                </T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {struggled.map((s) => (
                <Chip key={s} label={s} />
              ))}
            </View>
          </Tile>
        ) : null}
      </Screen>
    </AreaProvider>
  );
}

export default withProfile(Games);
