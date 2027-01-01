import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { playText, playWord, stopAudio } from '../audio/player';
import type { SlimWord } from '../content/types';
import { useApp } from '../state/app';
import { space, useTheme } from '../theme';
import { POS_TR, pronRows } from './format';
import { Chip, IconButton, Row, T } from './kit';

/** Ekrandan çıkınca ses durur (§6.2). */
export function useStopAudioOnBlur() {
  useFocusEffect(useCallback(() => () => stopAudio(), []));
}

/**
 * Hoparlör + kaplumbağa (yavaş dinle). `w` verilirse kelime/kalıp/bağlaç (ses dosyası varsa dosya, yoksa TTS;
 * `pos` ile o türün okunuşu), `text` verilirse cümle (TTS).
 */
export function SpeakButton({ w, text, what, pos }: { w?: SlimWord; text?: string; /** Erişilebilirlik: "cümleyi" vb. */ what?: string; pos?: string }) {
  const app = useApp();
  const s = app.settings;
  const name = what ?? (w ? `${w.lemma}${pos ? ` (${POS_TR[pos] ?? pos})` : ''} okunuşunu` : 'cümleyi');
  const play = (slow: boolean) => {
    if (w) {
      playWord(s, w, slow, pos);
      if ((w.kind ?? 'word') === 'word') app.noteListen(w.id).catch(() => undefined);
    } else playText(s, text ?? '', slow);
  };
  return (
    <Row gap={0}>
      <IconButton icon="speaker" label={`${name} seslendir`} onPress={() => play(false)} />
      <IconButton icon="turtle" label={`${name} yavaş seslendir`} onPress={() => play(true)} />
    </Row>
  );
}

/** IPA ve Türkçe okunuş satırı; türe göre farklı okunan kelimede her satırın kendi hoparlörü var. */
export function PronLine({ w, center, single }: { w: SlimWord; center?: boolean; /** Kart ön yüzü: tür ayrımı olmadan tek satır. */ single?: boolean }) {
  const { c } = useTheme();
  const rows = single ? pronRows({ ...w, ipa_by_pos: undefined, pron_tr_by_pos: undefined }) : pronRows(w);
  if (!rows.length) return null;
  const perPos = rows.length > 1 && rows.every((r) => r.pos);
  return (
    <View style={{ gap: perPos ? 0 : 2 }}>
      {rows.map((r, i) =>
        perPos ? (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: center ? 'center' : 'flex-start', gap: space.xs }}>
            <T v="label" color={c.textMuted} style={{ flexShrink: 1 }}>
              {r.text}
            </T>
            <SpeakButton w={w} pos={r.pos} />
          </View>
        ) : (
          <T key={i} v="label" color={c.textMuted} style={center ? { textAlign: 'center' } : undefined}>
            {r.text}
          </T>
        ),
      )}
    </View>
  );
}

/** Fiil halleri (V2/V3/-ing/-s) ve düzensiz fiil etiketi; yoksa gizli. */
export function VerbForms({ w }: { w: SlimWord }) {
  const { c } = useTheme();
  const app = useApp();
  const f = w.forms;
  if (!f || !(f.v2 || f.v3 || f.ing || f.s)) return null;
  const items: [string, string | undefined][] = [
    ['V2', f.v2],
    ['V3', f.v3],
    ['-ing', f.ing],
    ['-s', f.s],
  ];
  return (
    <View style={{ gap: space.xs }}>
      <Row>
        <T v="caption">Fiil halleri</T>
        {w.irregular ? <Chip label="düzensiz fiil" dot={c.warning} /> : null}
      </Row>
      <Row>
        {items
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <Chip key={k} label={`${k} ${v}`} onPress={() => playText(app.settings, v!)} accessibilityLabel={`${k}: ${v}, seslendir`} />
          ))}
      </Row>
    </View>
  );
}
