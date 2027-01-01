import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { formatDateTr } from '../lib/dates';
import type { PlacementProgress } from '../lib/placement';
import { QUESTION_TYPE_TR } from '../lib/questions';
import { alpha, space, useTheme } from '../theme';
import { Icon } from './Icon';
import { Button, LevelBadge, Row, T, Tile } from './kit';

const typeTr = (t: string) => (QUESTION_TYPE_TR as Record<string, string>)[t] ?? t;
const signed = (n: number, unit = '') => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)}${unit}`;

/** Tahmini puanın test tarihlerine göre küçük grafiği; kesikli çizgi = hedef. */
export function ScoreChart({ series, target }: { series: { day: string; mid: number }[]; target: number }) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const h = 120;
  const pad = { l: 28, r: 12, t: 10, b: 20 };
  const vals = [...series.map((s) => s.mid), target];
  const lo = Math.max(0, Math.floor((Math.min(...vals) - 10) / 10) * 10);
  const hi = Math.min(100, Math.ceil((Math.max(...vals) + 10) / 10) * 10);
  const x = (i: number) => pad.l + (series.length < 2 ? (w - pad.l - pad.r) / 2 : (i * (w - pad.l - pad.r)) / (series.length - 1));
  const y = (v: number) => pad.t + ((hi - v) * (h - pad.t - pad.b)) / Math.max(1, hi - lo);
  const label = `Tahmini puan grafiği: ${series.map((s) => `${formatDateTr(s.day)} ${s.mid}`).join(', ')}; hedef ${target}`;
  return (
    <View accessible accessibilityLabel={label} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ height: h }}>
      {w > 0 ? (
        <Svg width={w} height={h}>
          {[lo, hi].map((v) => (
            <SvgText key={v} x={pad.l - 6} y={y(v) + 4} fontSize={10} fill={c.textMuted} textAnchor="end">
              {v}
            </SvgText>
          ))}
          <Line x1={pad.l} x2={w - pad.r} y1={y(target)} y2={y(target)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
          <SvgText x={w - pad.r} y={y(target) - 4} fontSize={10} fill={c.warning} textAnchor="end">
            hedef {target === 90 ? '90+' : target}
          </SvgText>
          <Line x1={pad.l} x2={w - pad.r} y1={h - pad.b} y2={h - pad.b} stroke={alpha(c.text, 0.12)} strokeWidth={1} />
          {series.length > 1 ? (
            <Polyline points={series.map((s, i) => `${x(i)},${y(s.mid)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
          ) : null}
          {series.map((s, i) => (
            <Circle key={i} cx={x(i)} cy={y(s.mid)} r={4} fill={c.accent} stroke={c.bg} strokeWidth={1.5} />
          ))}
          {series.map((s, i) =>
            i === 0 || i === series.length - 1 ? (
              <SvgText key={`d${i}`} x={x(i)} y={h - 5} fontSize={10} fill={c.textMuted} textAnchor={series.length < 2 ? 'middle' : i === 0 ? 'start' : 'end'}>
                {formatDateTr(s.day).slice(0, 5)}
              </SvgText>
            ) : null,
          )}
        </Svg>
      ) : null}
    </View>
  );
}

function Delta({ n, unit, good = 'up' }: { n: number; unit?: string; good?: 'up' | 'down' }) {
  const { c } = useTheme();
  const better = good === 'up' ? n > 0 : n < 0;
  const color = n === 0 ? c.textMuted : better ? c.correct : c.wrong;
  return (
    <T v="label" color={color} style={{ fontVariant: ['tabular-nums'] }}>
      {signed(n, unit)}
    </T>
  );
}

/** İstatistik: seviye testi gelişim kartı (tüm placement_result olaylarından). */
export function PlacementProgressCard({ p }: { p: PlacementProgress }) {
  const { c } = useTheme();
  const retest = p.retestDay ? (p.retestDue ? 'Tekrar zamanı geldi' : `Önerilen tekrar: ${formatDateTr(p.retestDay)}`) : null;
  const button = (
    <Button kind={p.retestDue ? 'primary' : 'secondary'} icon="target" title={p.count ? 'Seviye testini tekrarla' : 'Seviye testini yap'} onPress={() => router.push('/placement')} />
  );
  const head = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
      <T v="caption">Seviye testi gelişimi</T>
      {p.last ? <LevelBadge level={p.last.level} /> : null}
    </View>
  );

  if (!p.last || !p.first) {
    return (
      <Tile style={{ flex: 1, gap: space.md }}>
        {head}
        <T v="label" color={c.textMuted}>
          Seviyeni ölç, tahmini puanını ve sana özel planı gör (25–35 dk).
        </T>
        {button}
      </Tile>
    );
  }

  if (p.count === 1) {
    return (
      <Tile style={{ flex: 1, gap: space.md }}>
        {head}
        <T v="label" color={c.textMuted}>
          {formatDateTr(p.last.day)} · tahmini YDS {p.last.est.low}–{p.last.est.high}
        </T>
        <Row style={{ alignItems: 'flex-start' }}>
          <Icon name="calendar" size={18} color={c.accent} />
          <T v="body" style={{ flex: 1 }}>
            Gelişimini görmek için testi tekrarla.{retest ? ` ${retest}.` : ''}
          </T>
        </Row>
        {button}
      </Tile>
    );
  }

  const row = (label: string, value: string, delta: React.ReactNode) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <T v="label" color={c.textMuted} style={{ flex: 1 }}>
        {label}
      </T>
      <T v="label" style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </T>
      <View style={{ minWidth: 44, alignItems: 'flex-end' }}>{delta}</View>
    </View>
  );

  return (
    <Tile style={{ flex: 1, gap: space.md }}>
      {head}
      <T v="label" color={c.textMuted}>
        {p.count} test · {formatDateTr(p.first.day)} → {formatDateTr(p.last.day)}
      </T>
      <ScoreChart series={p.series} target={p.last.target} />
      <View style={{ gap: space.xs }}>
        {row('Seviye', `${p.first.level} → ${p.last.level}`, <Delta n={p.levelDelta} unit=" bant" />)}
        {row('Tahmini YDS', `${p.first.est.mid} → ${p.last.est.mid}`, <Delta n={p.scoreDelta} />)}
        {row('Gramer: yanlış konu', `${p.grammarWrong.first} → ${p.grammarWrong.last}`, <Delta n={p.grammarWrong.delta} good="down" />)}
      </View>
      {p.improved.length || p.behind.length ? (
        <View style={{ gap: space.xs }}>
          {p.improved.length ? (
            <T v="label">
              <T v="label" color={c.correct}>
                En çok gelişen:{' '}
              </T>
              {p.improved.map((t) => `${typeTr(t.type)} (${signed(t.delta, ' puan')})`).join(', ')}
            </T>
          ) : null}
          {p.behind.length ? (
            <T v="label">
              <T v="label" color={c.warning}>
                Geride kalan:{' '}
              </T>
              {p.behind.map((t) => `${typeTr(t.type)} (${signed(t.delta, ' puan')})`).join(', ')}
            </T>
          ) : null}
        </View>
      ) : null}
      {retest ? (
        <T v="label" color={c.textMuted}>
          {retest}
        </T>
      ) : null}
      {button}
    </Tile>
  );
}
