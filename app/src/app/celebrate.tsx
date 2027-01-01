import { withArea } from '../theme';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useCountUp } from '../ui/motion';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../state/app';
import { layout, space, useTheme } from '../theme';
import { Confetti, feedback, Pop, XpBar } from '../ui/game';
import { Yay } from '../ui/Yay';
import { Icon, IconName } from '../ui/Icon';
import { Button, ProgressRing, T, Tile } from '../ui/kit';
import { withProfile } from '../ui/withProfile';

function Stat({ icon, color, big, small }: { icon: IconName; color: string; big: string; small: string }) {
  return (
    <Tile style={{ flex: 1, minWidth: 96 }}>
      <Icon name={icon} size={20} color={color} />
      <T v="numeralL" style={{ marginTop: space.sm, fontSize: 30, lineHeight: 34 }}>
        {big}
      </T>
      <T v="label">{small}</T>
    </Tile>
  );
}

function Celebrate() {
  const app = useApp();
  const { c } = useTheme();
  const g = app.game();
  // Kutlama sırasında yeni kazanılan rozetler; ekran açılınca "görüldü" sayılır.
  const fresh = useRef(g.badges.filter((b) => b.earned && !app.settings.seenBadges.includes(b.id))).current;
  useEffect(() => {
    feedback('success', app.settings);
    if (fresh.length) app.updateSetting('seenBadges', [...app.settings.seenBadges, ...fresh.map((b) => b.id)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const xp = useCountUp(g.todayXp);
  const acc = g.accuracyToday;
  const done = () => (router.canGoBack() ? router.back() : router.replace('/today'));
  const date = new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^(\S+) /, '$1 · ');

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: space.xl }}>
          <View style={{ width: '100%', maxWidth: 560, alignSelf: 'center', gap: space.lg }}>
            <View style={{ alignItems: 'center', gap: space.sm }}>
              <Pop>
                <ProgressRing size={150} value={1} stroke={8} label="Günün planı tamamlandı">
                  <Yay mood="cheer" size={92} />
                </ProgressRing>
              </Pop>
              <T v="caption" style={{ marginTop: space.md }}>
                {date}
              </T>
              <T v="display" style={{ textAlign: 'center' }} accessibilityRole="header">
                Gün tamamlandı
              </T>
              <T color={c.textMuted} style={{ textAlign: 'center' }}>
                Bugünün planını bitirdin. Yarın kaldığın yerden devam ederiz.
              </T>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: layout.tileGap }}>
              <Stat icon="sparkles" color={c.xp} big={`+${xp}`} small="XP" />
              <Stat icon="flame" color={c.streak} big={`${g.streak.current}`} small="gün seri" />
              <Stat icon="target" color={c.correct} big={acc === null ? '—' : `${Math.round(acc * 100)}%`} small="doğru" />
            </View>
            <Tile>
              <View style={{ gap: space.sm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.sm }}>
                  <T v="heading">
                    Seviye {g.level.level} → {g.level.level + 1}
                  </T>
                  <T v="label" color={c.textMuted} style={{ fontVariant: ['tabular-nums'] }}>
                    {g.xp} / {g.xp - g.level.into + g.level.needed}
                  </T>
                </View>
                <XpBar fraction={g.level.fraction} />
                {fresh.length ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm }}>
                    <Icon name="award" size={20} color={c.streak} />
                    <View>
                      <T v="label">Yeni rozet</T>
                      <T v="label" color={c.textMuted}>
                        {fresh.map((b) => b.title).join(', ')}
                      </T>
                    </View>
                  </View>
                ) : null}
              </View>
            </Tile>
            <Button kind="accent" title="Devam" onPress={done} />
            <Button kind="ghost" title="İstersen birkaç kart daha" onPress={() => router.replace('/study?extra=1')} />
          </View>
        </ScrollView>
      </SafeAreaView>
      <Confetti />
    </View>
  );
}

export default withProfile(withArea('progress', Celebrate));
