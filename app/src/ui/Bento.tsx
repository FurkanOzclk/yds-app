import { Children, isValidElement, ReactElement, ReactNode, useState } from 'react';
import { View } from 'react-native';
import { layout } from '../theme';

/** Izgara öğesi: kaç sütun kapladığı. */
export function BentoItem({ children }: { span?: number; children: ReactNode }) {
  return <>{children}</>;
}

/**
 * Bento ızgara (§3): compact'ta 2 sütun, expanded'de 4 sütun (isteğe bağlı fr ağırlıklarıyla).
 * Öğeler sırayla satırlara yerleşir; sıra anlam sırasıdır (ekran okuyucu da bu sırayla okur).
 */
export function BentoGrid({ cols, weights, children }: { cols: number; weights?: number[]; children: ReactNode }) {
  const [w, setW] = useState(0);
  const gap = layout.tileGap;
  const wts = weights && weights.length === cols ? weights : Array(cols).fill(1);
  const total = wts.reduce((a, b) => a + b, 0);
  const colW = wts.map((x) => ((w - gap * (cols - 1)) * x) / total);
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<{ span?: number; children: ReactNode }>[];
  let col = 0;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: gap }}>
      {w > 0
        ? items.map((it, i) => {
            const span = Math.min(cols, Math.max(1, it.props.span ?? 1));
            if (col + span > cols) col = 0;
            const width = colW.slice(col, col + span).reduce((a, b) => a + b, 0) + gap * (span - 1);
            col = (col + span) % cols;
            return (
              <View key={i} style={{ width }}>
                {it.props.children}
              </View>
            );
          })
        : null}
    </View>
  );
}
