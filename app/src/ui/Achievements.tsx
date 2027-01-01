import { View } from 'react-native';
import type { Badge } from '../lib/game';
import type { GameSummary } from '../state/controller';
import { space, useLayout, useTheme } from '../theme';
import { BentoGrid, BentoItem } from './Bento';
import { Icon, IconName } from './Icon';
import { ProgressRing, T, Tile } from './kit';

/** Rozet → ikon (Lucide; emoji yok). */
const BADGE_ICONS: Record<string, IconName> = {
  first_step: 'sprout',
  words100: 'words',
  words500: 'trophy',
  core_done: 'library',
  streak7: 'flame',
  streak30: 'flame',
  rhythm: 'layers',
  combo10: 'zap',
  topic_master: 'target',
  first_mock: 'flag',
  threshold: 'medal',
  wrong_hunter: 'crosshair',
  linker_master: 'merge',
  level10: 'star',
};

function BadgeTile({ b }: { b: Badge }) {
  const { c } = useTheme();
  return (
    <Tile style={{ flex: 1 }}>
      <View
        accessible
        accessibilityLabel={`${b.title}: ${b.desc}. ${b.earned ? 'Kazanıldı' : `İlerleme ${b.progressLabel}`}`}
        style={{ alignItems: 'center', gap: space.xs, minHeight: 150 }}>
        <ProgressRing size={64} value={b.earned ? 1 : b.progress} label="">
          <Icon name={BADGE_ICONS[b.id] ?? 'award'} size={24} color={b.earned ? c.text : c.textMuted} />
        </ProgressRing>
        <T v="heading" style={{ textAlign: 'center', marginTop: space.xs }} color={b.earned ? c.text : c.textMuted}>
          {b.title}
        </T>
        <T v="label" color={c.textMuted} style={{ textAlign: 'center' }}>
          {b.earned ? 'Kazanıldı' : b.progressLabel}
        </T>
        {!b.earned ? (
          <T v="caption" style={{ textAlign: 'center', textTransform: 'none', letterSpacing: 0 }}>
            {b.desc}
          </T>
        ) : null}
      </View>
    </Tile>
  );
}

export function Achievements({ g }: { g: GameSummary }) {
  const { c } = useTheme();
  const { sc, width, fontScale } = useLayout();
  const cols = sc === 'expanded' ? 4 : width < 420 || fontScale >= 1.2 ? 2 : 3;
  const next = g.level.needed - g.level.into;
  return (
    <View style={{ gap: space.md }}>
      <Tile spot>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <ProgressRing size={78} value={g.level.fraction} center={String(g.level.level)} label={`Seviye ${g.level.level}, sonraki seviyeye ${next} XP`} />
          <View style={{ flex: 1 }}>
            <T v="caption">Seviye</T>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
              <T v="numeralL">{g.xp}</T>
              <T v="label" color={c.textMuted} style={{ marginBottom: 6 }}>
                / {g.xp + next} XP
              </T>
            </View>
            <T v="label" color={c.textMuted}>
              Sonraki seviyeye {next} XP
            </T>
          </View>
        </View>
      </Tile>
      <BentoGrid cols={cols}>
        {g.badges.map((b) => (
          <BentoItem key={b.id}>
            <BadgeTile b={b} />
          </BentoItem>
        ))}
      </BentoGrid>
    </View>
  );
}
