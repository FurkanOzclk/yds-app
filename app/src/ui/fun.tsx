/**
 * H18 eğlence bileşenleri: selamlama (Yay + motivasyon), günlük görevler + sandık, oyun molası.
 * Renkler §11.1 alan eşlemesiyle: görev/sandık `quest`, her görev kendi alanının rengiyle.
 */
import { router } from 'expo-router';
import { useId } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { GameId } from '../lib/games';
import { GAME_TITLES } from '../lib/games';
import type { QuestKind } from '../lib/quests';
import { AreaName, FamilyColor, GameModeName, space, useTheme } from '../theme';
import { Icon, IconName } from './Icon';
import { IconBadge, ProgressBar, T, Tile } from './kit';
import { PressableScale, Stagger } from './motion';
import { Yay, YayMood } from './Yay';

export const QUEST_LOOK: Record<QuestKind, { icon: IconName; area: AreaName; go: string }> = {
  review: { icon: 'layers', area: 'word', go: '/study' },
  new: { icon: 'sprout', area: 'word', go: '/study' },
  game: { icon: 'gamepad', area: 'game', go: '/games' },
  correct: { icon: 'checkCircle', area: 'question', go: '/questions' },
  grammar: { icon: 'grammar', area: 'grammar', go: '/grammar' },
  listen: { icon: 'speaker', area: 'word', go: '/words' },
  xp_goal: { icon: 'zap', area: 'progress', go: '/study' },
};

/** Oyun kimliği → tasarımdaki oyun rengi (letters = hunt). */
export const gameMode = (g: GameId): GameModeName => (g === 'letters' ? 'hunt' : g);
export const GAME_ICON: Record<GameId, IconName> = { match: 'grid', speed: 'zap', letters: 'wholeWord', listen: 'ear' };
export const GAME_SUB: Record<GameId, string> = { match: '3 tur · 5 çift', speed: '60 sn', letters: '10 kelime', listen: '8 kelime' };

/** Bugün selamlaması: Yay (56/64) + tarih + motivasyon cümlesi. */
export function Greeting({ caption, text, mood, big }: { caption: string; text: string; mood: YayMood; big?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.lg }}>
      <Yay mood={mood} size={big ? 64 : 56} />
      <View style={{ flex: 1 }}>
        <T v="caption">{caption}</T>
        <T v="title" accessibilityRole="header" style={{ marginTop: 2 }}>
          {text}
        </T>
      </View>
    </View>
  );
}

/** Küçük sandık çizimi (kilitli: soluk; hazır: parlak; açık: kapak kalkık). */
export function ChestArt({ size = 44, state }: { size?: number; state: 'locked' | 'ready' | 'open' }) {
  const { area, dark } = useTheme();
  const q = area.quest;
  const wood: [string, string] = state === 'locked' ? (dark ? ['#4A4A55', '#2E2E36'] : ['#C9C9D2', '#A9A9B4']) : ['#B7791F', '#7C4A12'];
  const gid = `chw${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const band = state === 'locked' ? (dark ? '#6B6B76' : '#8E8E99') : q.solid;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Defs>
        <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={wood[0]} />
          <Stop offset="1" stopColor={wood[1]} />
        </LinearGradient>
      </Defs>
      {state === 'open' ? (
        <Path d="M8 18 L12 6 Q24 2 36 6 L40 18 Z" fill={`url(#${gid})`} />
      ) : (
        <Path d="M6 22 Q6 10 24 10 Q42 10 42 22 Z" fill={`url(#${gid})`} />
      )}
      <Rect x={6} y={21} width={36} height={19} rx={3} fill={`url(#${gid})`} />
      <Rect x={6} y={25} width={36} height={3} fill={band} />
      {state === 'open' ? <Circle cx={24} cy={20} r={6} fill={q.solid} opacity={0.6} /> : null}
      <Rect x={21} y={23} width={6} height={7} rx={1.5} fill={band} />
      <Rect x={6} y={40} width={36} height={2} rx={1} fill="#000" opacity={0.25} />
    </Svg>
  );
}

export interface QuestView {
  kind: QuestKind;
  n: number;
  title: string;
  value: number;
  done: boolean;
}

function QuestRow({ q, last }: { q: QuestView; last: boolean }) {
  const { c, d, area } = useTheme();
  const look = QUEST_LOOK[q.kind];
  const fam = area[look.area];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${q.title}: ${q.done ? 'tamamlandı, 10 XP' : `${Math.min(q.value, q.n)} / ${q.n}`}`}
      onPress={() => router.push(look.go as never)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: last ? 0 : 1, borderBottomColor: d.hairline }}>
      <IconBadge icon={look.icon} fam={q.done ? area.quest : fam} size={36} done={q.done} />
      <View style={{ flex: 1, gap: 6 }}>
        <T v="body" color={q.done ? c.textMuted : c.text} style={{ fontSize: 15, lineHeight: 20 }}>
          {q.title}
        </T>
        <ProgressBar value={q.n ? q.value / q.n : 0} colors={q.done ? area.quest.gradient : fam.gradient} height={3} />
      </View>
      <T v="label" color={q.done ? area.quest.text : c.textMuted} style={{ fontVariant: ['tabular-nums'], minWidth: 40, textAlign: 'right' }}>
        {q.done ? '+10' : `${Math.min(q.value, q.n)}/${q.n}`}
      </T>
    </Pressable>
  );
}

/** Günlük görevler kartı + günün sandığı. */
export function QuestsCard({ quests, chest, onOpenChest }: { quests: QuestView[]; chest: { ready: boolean; opened: boolean; xp: number }; onOpenChest: () => void }) {
  const { c, d, area } = useTheme();
  const q = area.quest;
  const done = quests.filter((x) => x.done).length;
  const state = chest.opened ? 'open' : chest.ready ? 'ready' : 'locked';
  const chestText = chest.opened ? `Sandık senin · +${chest.xp} XP` : chest.ready ? 'Sandık hazır. Açalım mı?' : 'Üç görev bitince açılır · 20–50 XP';
  return (
    <Tile glow={q.solid} style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T v="caption">Günlük görevler</T>
        <T v="label" color={c.textMuted} style={{ fontVariant: ['tabular-nums'] }}>
          {done} / {quests.length}
        </T>
      </View>
      {quests.map((x, i) => (
        <Stagger key={x.kind} i={i}>
          <QuestRow q={x} last={i === quests.length - 1} />
        </Stagger>
      ))}
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Günün sandığı. ${chestText}`}
        disabled={!chest.ready || chest.opened}
        onPress={onOpenChest}
        style={{
          marginTop: space.sm,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          padding: space.md,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: state === 'ready' ? q.solid : d.hairline,
          backgroundColor: state === 'ready' ? q.soft : 'transparent',
        }}>
        <ChestArt state={state} />
        <View style={{ flex: 1 }}>
          <T v="body" style={{ fontWeight: '600' }}>
            Günün sandığı
          </T>
          <T v="label" color={state === 'ready' ? q.text : c.textMuted}>
            {chestText}
          </T>
        </View>
        <Icon name={state === 'locked' ? 'lock' : state === 'ready' ? 'gift' : 'checkCircle'} size={20} color={state === 'locked' ? c.textMuted : q.text} />
      </PressableScale>
    </Tile>
  );
}

/** Oyun molası kartı (Bugün): oyun adı + rekor cümlesi + yuvarlak ok. */
export function GameBreakCard({ game, record, stacked }: { game: GameId; record?: number; stacked?: boolean }) {
  const { c, mode } = useTheme();
  const fam: FamilyColor = mode[gameMode(game)];
  const line = record ? `Rekorun ${record} puan. Kırabilir misin?` : 'İlk rekorunu koymaya ne dersin?';
  const arrow = (
    <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.text, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="arrow" size={22} color={c.bg} />
    </View>
  );
  const texts = (
    <View style={stacked ? undefined : { flex: 1 }}>
      <T v="caption" color={fam.text}>
        Oyun molası
      </T>
      <T v="heading" style={{ fontSize: 20 }}>
        {GAME_TITLES[game]} · {GAME_SUB[game]}
      </T>
      <T v="label" color={c.textMuted}>
        {line}
      </T>
    </View>
  );
  return (
    <Tile glow={fam.solid} onPress={() => router.push(`/game/${game}` as never)} accessibilityLabel={`Oyun molası: ${GAME_TITLES[game]}. ${line}`} style={stacked ? { flex: 1 } : undefined}>
      {stacked ? (
        // Dar sütun (tablet): rozet ve ok üstte, metin altta.
        <View style={{ flex: 1, gap: space.md, justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <IconBadge icon={GAME_ICON[game]} fam={fam} size={52} />
            {arrow}
          </View>
          {texts}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <IconBadge icon={GAME_ICON[game]} fam={fam} size={52} />
          {texts}
          {arrow}
        </View>
      )}
    </Tile>
  );
}
