import { ReactNode } from 'react';
import { View } from 'react-native';
import { getEntryByRef } from '../content';
import { isBasic, isEnriched } from '../content/types';
import { cardKey, entryRef, isQueueable } from '../lib/queue';
import { formatInterval, isLearned } from '../lib/srs';
import { useApp } from '../state/app';
import { visibleContext } from '../lib/context';
import { alpha, space, useTheme } from '../theme';
import { highlightParts, posTr } from './format';
import { Button, Chip, LevelBadge, Row, T, Tile } from './kit';
import { PronLine, SpeakButton, VerbForms } from './Pronunciation';

const PRIORITY_TR = { 1: 'çekirdek', 2: 'önemli', 3: 'ek' } as const;

export function Highlighted({ text, lemma, italic, v = 'body' }: { text: string; lemma: string; italic?: boolean; v?: 'body' | 'label' }) {
  return (
    <T v={v} style={italic ? { fontStyle: 'italic' } : undefined}>
      {highlightParts(text, lemma).map((p, i) => (
        <T key={i} v={v} style={[{ fontWeight: p.b ? '700' : '400' }, italic ? { fontStyle: 'italic' } : null]}>
          {p.t}
        </T>
      ))}
    </T>
  );
}

/** ÖSYM alıntı kutusu (§3 kelime kartı arka yüzü). */
export function ExamContext({ exam, text, lemma }: { exam: string; text: string; lemma: string }) {
  const { c, d } = useTheme();
  return (
    <View style={{ marginTop: space.md, borderRadius: 18, borderWidth: 1, borderColor: d.hairline, backgroundColor: alpha(c.text, 0.04), padding: space.md, gap: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="caption">ÖSYM · {exam}</T>
        <SpeakButton text={text} what="sınav cümlesini" />
      </View>
      <Highlighted text={text} lemma={lemma} />
    </View>
  );
}

function Section({ caption, children, speak }: { caption: string; children: ReactNode; /** Seslendirilecek İngilizce cümle. */ speak?: string }) {
  return (
    <Tile>
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: speak ? 44 : undefined }}>
          <T v="caption">{caption}</T>
          {speak ? <SpeakButton text={speak} /> : null}
        </View>
        {children}
      </View>
    </Tile>
  );
}

export function WordDetail({ id, onOpenWord }: { id: string; onOpenWord?: (id: string) => void }) {
  const app = useApp();
  const { c } = useTheme();
  const w = getEntryByRef(id) as (ReturnType<typeof getEntryByRef> & { pattern?: string; note?: string }) | undefined;
  if (!w) return <T>Kelime bulunamadı.</T>;
  const kind = w.kind ?? 'word';
  // Denemeye ayrılmış sınavın cümlesi gizli (§7).
  const ctx = visibleContext(w, (e) => app.isExamLocked(e));
  const st = app.state;
  const states = (['en_tr', 'tr_en'] as const).map((d) => st.cards.get(cardKey(w.id, d, kind))).filter(Boolean);
  const known = states.some((s) => s!.known);
  const learned = states.some((s) => isLearned(s));
  const nextDue = states.filter((s) => s!.card.reps > 0 && !s!.known).map((s) => s!.card.due.getTime()).sort()[0];
  const inQueue = isQueueable(w, st);
  const status = known
    ? 'Biliyorum olarak işaretli'
    : nextDue
      ? `${learned ? 'Öğrenildi' : 'Öğreniliyor'} · sonraki tekrar ${nextDue <= Date.now() ? 'şimdi' : formatInterval(nextDue - Date.now()) + ' sonra'}`
      : inQueue
        ? 'Yeni · kart kuyruğunda'
        : !isEnriched(w)
          ? 'Türkçe anlamı henüz eklenmedi'
          : 'Kartlarda değil';

  const linkChips = (ids: string[]) => (
    <Row>
      {ids.map((x) => (
        <Chip key={x} label={x} onPress={getEntryByRef(x) && onOpenWord ? () => onOpenWord(x) : undefined} />
      ))}
    </Row>
  );

  return (
    <View style={{ gap: space.md }}>
      <Row>
        {w.cefr || kind === 'word' ? <LevelBadge level={w.cefr} /> : null}
        {kind !== 'word' ? <Chip label={kind === 'phrase' ? 'kalıp' : 'bağlaç'} /> : null}
        {w.pos[0] ? <Chip label={posTr(w.pos)} /> : null}
        {w.yds.count ? <Chip label={`ÖSYM'de ${w.yds.count} kez`} /> : null}
        <Chip label={isBasic(w) ? 'temel' : PRIORITY_TR[w.priority]} />
      </Row>
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <T v="display" accessibilityRole="header" style={{ fontSize: 40, lineHeight: 46, letterSpacing: -1.5, flexShrink: 1 }}>
            {w.lemma}
          </T>
          <SpeakButton w={w} />
        </View>
        <PronLine w={w} />
        <T v="title" style={{ marginTop: space.sm }}>
          {w.tr.length ? w.tr.join('; ') : '—'}
        </T>
        {w.def_en ? (
          <T color={c.textMuted} style={{ marginTop: space.xs }}>
            {w.def_en}
          </T>
        ) : null}
        <View style={{ marginTop: space.sm }}>
          <VerbForms w={w} />
        </View>
        {w.pattern || w.note ? (
          <T v="label" color={c.textMuted} style={{ marginTop: space.xs }}>
            {w.pattern ?? w.note}
          </T>
        ) : null}
      </View>
      {w.example_en ? (
        <Section caption="Örnek" speak={w.example_en}>
          <Highlighted text={w.example_en} lemma={w.lemma} />
          {w.example_tr ? <T color={c.textMuted}>{w.example_tr}</T> : null}
        </Section>
      ) : null}
      {ctx ? (
        <Section caption={`ÖSYM · ${ctx.exam}`} speak={ctx.text}>
          <Highlighted text={ctx.text} lemma={w.lemma} />
        </Section>
      ) : null}
      {w.family.length || w.synonyms.length ? (
        <Tile>
          <View style={{ gap: space.sm }}>
            {w.family.length ? (
              <>
                <T v="caption">Kelime ailesi</T>
                {linkChips(w.family)}
              </>
            ) : null}
            {w.synonyms.length ? (
              <>
                <T v="caption" style={w.family.length ? { marginTop: space.sm } : undefined}>
                  Eş anlamlılar
                </T>
                {linkChips(w.synonyms)}
              </>
            ) : null}
          </View>
        </Tile>
      ) : null}
      <T v="label" color={c.textMuted}>
        {status}
      </T>
      <Row gap={space.sm}>
        {isEnriched(w) ? (
          inQueue ? (
            <Button kind="ghost" icon="minusCircle" title="Kartlardan çıkar" onPress={() => app.setInCards(entryRef(w), false)} style={{ flexGrow: 1 }} />
          ) : (
            <Button kind="accent" icon="plus" title="Kartlara ekle" onPress={() => app.setInCards(entryRef(w), true)} style={{ flexGrow: 1 }} />
          )
        ) : null}
        {!known && isEnriched(w) ? (
          <Button kind="ghost" title="Biliyorum" onPress={() => app.markKnown(w.id, kind)} style={{ flexGrow: 1 }} />
        ) : null}
      </Row>
    </View>
  );
}
