import { View } from 'react-native';
import { parseBlocks, parseInline } from '../lib/markdown';
import { radius, space, typography, useTheme } from '../theme';
import { T } from './kit';

type Variant = keyof typeof typography;

export function Inline({ text, v = 'body', color }: { text: string; v?: Variant; color?: string }) {
  const { c } = useTheme();
  return (
    <T v={v} color={color}>
      {parseInline(text).map((s, i) => (
        <T
          key={i}
          v={v}
          color={s.code ? c.accent : color}
          style={[
            s.b ? { fontWeight: '700' } : null,
            s.i ? { fontStyle: 'italic' } : null,
            s.code ? { backgroundColor: c.accentSoft, borderRadius: radius.sm } : null,
          ]}>
          {s.t}
        </T>
      ))}
    </T>
  );
}

/** İçerik dosyalarındaki markdown (paragraf, liste, kalın, `kod`, italik). Stil yalnızca belirteçlerden. */
export function Markdown({ md, v = 'body' }: { md: string; v?: Variant }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      {parseBlocks(md).map((b, i) =>
        b.kind === 'li' ? (
          <View key={i} style={{ flexDirection: 'row', gap: space.sm }}>
            <T v={v} color={c.accent} style={{ fontWeight: '700', minWidth: space.lg }}>
              {b.marker}
            </T>
            <View style={{ flex: 1 }}>
              <Inline text={b.text} v={v} />
            </View>
          </View>
        ) : b.kind === 'table' ? (
          <View key={i} style={{ borderWidth: 1, borderColor: c.border, borderRadius: radius.md, overflow: 'hidden' }}>
            {[b.header, ...b.rows].map((row, r) => (
              <View
                key={r}
                style={{
                  flexDirection: 'row',
                  backgroundColor: r === 0 ? c.surfaceAlt : 'transparent',
                  borderTopWidth: r ? 1 : 0,
                  borderTopColor: c.border,
                }}>
                {row.map((cell, k) => (
                  <View key={k} style={{ flex: 1, padding: space.sm }}>
                    <Inline text={cell} v={r === 0 ? 'label' : v === 'body' ? 'label' : v} />
                  </View>
                ))}
              </View>
            ))}
          </View>
        ) : b.kind === 'h' ? (
          <Inline key={i} text={b.text} v="heading" />
        ) : (
          <Inline key={i} text={b.text} v={v} />
        ),
      )}
    </View>
  );
}
