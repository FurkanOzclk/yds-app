/**
 * Gelişim bölümü (H18 §7.5, taslak progress-*.html): sınava giden 17 haftalık yol, dört halka,
 * haftalık karne, kişisel rekorlar. Hesaplar lib/progress.ts (controller.progress, önbellekli).
 */
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { formatDayMonthTr } from '../lib/dates';
import { GAME_TITLES, GameId } from '../lib/games';
import type { WeeklyReport } from '../lib/progress';
import type { ProgressView } from '../state/controller';
import { alpha, AreaName, layout, roadAreas, space, useLayout, useTheme } from '../theme';
import { gameMode, GAME_ICON } from './fun';
import { Icon, IconName } from './Icon';
import { Chip, IconBadge, ProgressRing, T, Tile } from './kit';
import { Stagger, useCountUp } from './motion';

/** Hafta k'nın rengi: roadAreas sırasıyla 3'er haftalık bloklar. */
const areaOfWeek = (k: number): AreaName => roadAreas[Math.min(roadAreas.length - 1, Math.floor((k - 1) / 3))];

export function RoadCard({ road }: { road: ProgressView['road'] }) {
  const { c, area, d } = useTheme();
  const { sc } = useLayout();
  const [w, setW] = useState(0);
  const rows = sc === 'compact' ? 3 : 2;
  const nodes = road.stops.length + 1; // + sınav
  const per = Math.ceil(nodes / rows);
  const rowH = 100;
  const h = rows * rowH - 20;
  const padX = 22;
  const pos = (i: number) => {
    const r = Math.floor(i / per);
    let col = i % per;
    if (r % 2 === 1) col = per - 1 - col;
    const x = padX + (per <= 1 ? 0 : (col * (w - 2 * padX)) / (per - 1));
    return { x, y: 24 + r * rowH };
  };
  const mockNo = new Map<number, number>();
  let n = 0;
  for (const s of road.stops) if (s.marks.includes('mock')) mockNo.set(s.week, ++n);
  const label = `Sınava giden yol: hafta ${road.current} / ${road.stops.length}, sınava ${road.daysLeft} gün`;
  return (
    <Tile glow={area.progress.solid} style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <T v="caption">Sınava giden yol</T>
          <T v="heading" style={{ fontSize: 20 }}>
            Hafta {road.current} / {road.stops.length} · {road.daysLeft} gün kaldı
          </T>
        </View>
        <Chip label={formatDayMonthTr(road.examDate)} icon="flag" />
      </View>
      <View accessible accessibilityLabel={label} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ height: h }}>
        {w > 0 ? (
          <Svg width={w} height={h}>
            {Array.from({ length: nodes - 1 }, (_, i) => {
              const a = pos(i);
              const b = pos(i + 1);
              const col = area[areaOfWeek(i + 1)].solid;
              return <Line key={`l${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={col} strokeOpacity={i + 1 < road.current ? 0.9 : 0.45} strokeWidth={3} strokeDasharray="4 6" strokeLinecap="round" />;
            })}
            {Array.from({ length: nodes }, (_, i) => {
              const p = pos(i);
              const exam = i === nodes - 1;
              const s = road.stops[i];
              const col = exam ? c.accent2 : area[areaOfWeek(i + 1)].solid;
              const square = exam || (s && s.marks.length > 0);
              const cur = s && s.state === 'current';
              const done = s && s.state === 'done';
              const lab = exam ? 'Sınav' : s?.marks.includes('mock') ? `Deneme ${mockNo.get(s.week)}` : s?.marks.includes('placement') ? 'Seviye testi' : null;
              return (
                <G key={`n${i}`}>
                  {cur ? <Circle cx={p.x} cy={p.y} r={17} fill="none" stroke={col} strokeWidth={3} /> : null}
                  {square ? (
                    <Rect x={p.x - 13} y={p.y - 13} width={26} height={26} rx={8} fill={done ? col : d.cardBottom} stroke={col} strokeWidth={3} />
                  ) : (
                    <Circle cx={p.x} cy={p.y} r={cur ? 9 : 6} fill={done || cur ? col : alpha(col, 0.5)} />
                  )}
                  {lab ? (
                    <SvgText x={p.x} y={p.y + 34} fontSize={11} fill={c.textMuted} textAnchor="middle">
                      {lab}
                    </SvgText>
                  ) : null}
                </G>
              );
            })}
          </Svg>
        ) : null}
      </View>
    </Tile>
  );
}

function RingTile({ value, ratio, areaName, title, big, small, i }: { value: number; ratio: number; areaName: AreaName; title: string; big: string; small: string; i: number }) {
  const { area } = useTheme();
  const fam = area[areaName];
  const pct = useCountUp(Math.round(ratio * 100), 800);
  return (
    <Stagger i={i} style={{ flexBasis: '47%', flexGrow: 1 }}>
      <Tile style={{ gap: space.md }}>
        <ProgressRing value={ratio} size={78} stroke={9} colors={fam.gradient} center={`${pct}%`} label={`${title}: ${big} ${small}`} />
        <View>
          <T v="body" color={fam.text} style={{ fontWeight: '600' }}>
            {title}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
            <T v="numeralL" style={{ fontSize: 28, lineHeight: 34, fontVariant: ['tabular-nums'] }}>
              {big}
            </T>
            <T v="label">{small}</T>
          </View>
        </View>
      </Tile>
    </Stagger>
  );
}

export function RingsGrid({ rings }: { rings: ProgressView['rings'] }) {
  const pct = (r: number) => `%${Math.round(r * 100)}`;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: layout.tileGap }}>
      <RingTile i={0} areaName="word" title="Kelime" value={rings.vocab.value} ratio={rings.vocab.ratio} big={String(rings.vocab.value)} small={`/ ${rings.vocab.total}`} />
      <RingTile i={1} areaName="grammar" title="Gramer" value={rings.grammar.value} ratio={rings.grammar.ratio} big={String(rings.grammar.value)} small={`/ ${rings.grammar.total} konu`} />
      <RingTile i={2} areaName="reading" title="Okuma" value={rings.reading.value} ratio={rings.reading.ratio} big={rings.reading.total ? pct(rings.reading.ratio) : '—'} small={rings.reading.total ? 'paragraf' : 'henüz soru yok'} />
      <RingTile i={3} areaName="question" title="Soru tipleri" value={rings.types.value} ratio={rings.types.ratio} big={rings.types.count ? pct(rings.types.ratio) : '—'} small={rings.types.count ? 'ortalama' : 'henüz soru yok'} />
    </View>
  );
}

export function WeeklyCard({ w }: { w: WeeklyReport }) {
  const { c, d, area } = useTheme();
  const acc = (x: number | null) => (x === null ? '—' : `%${Math.round(x * 100)}`);
  const rows: [string, string, string, 'up' | 'down' | 'same'][] = [
    ['XP', String(w.thisWeek.xp), String(w.lastWeek.xp), w.arrows.xp],
    ['Yeni kelime', String(w.thisWeek.newWords), String(w.lastWeek.newWords), w.arrows.newWords],
    ['Tekrar', String(w.thisWeek.reviews), String(w.lastWeek.reviews), w.arrows.reviews],
    ['Doğru oranı', acc(w.thisWeek.accuracy), acc(w.lastWeek.accuracy), w.arrows.accuracy],
    ['Çalışılan gün', `${w.thisWeek.days}`, `${w.lastWeek.days}`, w.arrows.days],
  ];
  return (
    <Tile style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T v="caption">Haftalık karne</T>
        <T v="caption">Bu · geçen</T>
      </View>
      {rows.map(([label, a, b, ar], i) => (
        <View key={label} accessible accessibilityLabel={`${label}: bu hafta ${a}, geçen hafta ${b}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderBottomWidth: i === rows.length - 1 ? 0 : 1, borderBottomColor: d.hairline }}>
          <T v="body" style={{ flex: 1 }}>
            {label}
          </T>
          <T v="body" style={{ fontWeight: '600', minWidth: 48, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
            {a}
          </T>
          <T v="body" color={c.textMuted} style={{ minWidth: 48, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
            {b}
          </T>
          <View style={{ width: 24, alignItems: 'center' }}>
            {ar === 'same' ? <Icon name="minus" size={18} color={c.textMuted} /> : <Icon name={ar} size={18} color={ar === 'up' ? c.correct : c.textMuted} />}
          </View>
        </View>
      ))}
      <T v="label" color={area.progress.text} style={{ marginTop: space.sm }}>
        {w.comment}
      </T>
    </Tile>
  );
}

export function RecordsGrid({ r }: { r: ProgressView['records'] }) {
  const { c, area, mode } = useTheme();
  const games = (Object.keys(r.games) as GameId[]).sort((a, b) => (r.games[b] ?? 0) - (r.games[a] ?? 0));
  const items: { icon: IconName; fam: (typeof area)['quest']; value: string; label: string }[] = [
    { icon: 'flame', fam: area.quest, value: `${r.longestStreak}`, label: 'en uzun seri (gün)' },
    { icon: 'zap', fam: area.progress, value: r.bestXpDay ? `${r.bestXpDay.xp}` : '—', label: r.bestXpDay ? `en çok XP · ${formatDayMonthTr(r.bestXpDay.day)}` : 'en çok XP' },
    { icon: 'target', fam: area.question, value: r.bestMock ? `${r.bestMock.score}` : '—', label: 'en iyi deneme' },
    { icon: 'sparkles', fam: area.word, value: `${r.maxCombo}`, label: 'en büyük kombo' },
    ...games.map((g) => ({ icon: GAME_ICON[g], fam: mode[gameMode(g)], value: `${r.games[g]}`, label: `${GAME_TITLES[g]} rekoru` })),
  ];
  return (
    <View style={{ gap: space.sm }}>
      <T v="caption" style={{ marginTop: space.sm }}>
        Kişisel rekorlar
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: layout.tileGap }}>
        {items.map((it, i) => (
          <Stagger key={it.label} i={i} style={{ flexBasis: '47%', flexGrow: 1 }}>
            <Tile style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <IconBadge icon={it.icon} fam={it.fam} size={40} />
              <View style={{ flex: 1 }}>
                <T v="numeralL" style={{ fontSize: 26, lineHeight: 32, fontVariant: ['tabular-nums'] }}>
                  {it.value}
                </T>
                <T v="label" color={c.textMuted}>
                  {it.label}
                </T>
              </View>
            </Tile>
          </Stagger>
        ))}
      </View>
    </View>
  );
}
