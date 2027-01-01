import { ReactNode, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import type { Passage, Question } from '../content/methodsSchema';
import { game, layout, space, useLayout, useTheme } from '../theme';
import { Icon } from './Icon';
import { OptionList } from './OptionList';
import { Chip, Row, T, Tile } from './kit';
import { Markdown } from './Markdown';

const LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;
type Letter = (typeof LETTERS)[number];

/** Soru kökü: cloze'da yalnızca boşluk numarası gelir. */
export function stemText(q: Question): string {
  if (q.type === 'cloze' && /^\(\d+\)\s*-*$/.test(q.stem.trim())) return `Parçadaki ${q.stem.trim().match(/\(\d+\)/)![0]} numaralı boşluğa uygun ifade hangisidir?`;
  return q.stem;
}

export function PassageText({ passage }: { passage: Passage }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <T v="label" color={c.textMuted} style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>
        {passage.type === 'cloze' ? 'Cloze parçası' : 'Okuma parçası'}
      </T>
      {passage.text.split(/\n+/).map((para, i) => (
        <T key={i} v="reading">
          {para}
        </T>
      ))}
    </View>
  );
}

export function Options({
  q,
  picked,
  onPick,
  reveal,
  selectOnly,
}: {
  q: Question;
  picked: Letter | null;
  onPick?: (l: Letter) => void;
  /** Cevabı göster (örnek çözümlerde seçim olmadan da). */
  reveal?: boolean;
  selectOnly?: boolean;
}) {
  return (
    <OptionList
      selectOnly={selectOnly}
      options={LETTERS.map((l) => q.options[l])}
      answer={LETTERS.indexOf(q.answer)}
      picked={picked === null ? null : LETTERS.indexOf(picked)}
      onPick={onPick ? (i) => onPick(LETTERS[i]) : undefined}
      reveal={reveal}
      xp={game.xp.questionCorrect}
    />
  );
}

export function Explanation({ q, picked }: { q: Question; picked: Letter | null }) {
  const { c } = useTheme();
  if (picked === null) return null;
  const ok = picked === q.answer;
  return (
    <Tile>
      <View style={{ gap: space.sm }} accessibilityLiveRegion="polite">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Icon name={ok ? 'check' : 'close'} size={18} color={ok ? c.correct : c.wrong} />
          <T v="heading">{ok ? `Tam isabet: ${q.options[q.answer]}` : `Bu sefer olmadı. Doğrusu ${q.answer}) ${q.options[q.answer]}`}</T>
        </View>
        {q.explanation_tr ? <Markdown md={q.explanation_tr} v="label" /> : null}
      </View>
    </Tile>
  );
}

/** Kök satırı: boşluk (----) 2 dp `accent` alt çizgiyle; cevaptan sonra doğru şık yeşil yazılır. */
function StemLine({ line, fill }: { line: string; fill: string | null }) {
  const { c } = useTheme();
  const parts = line.split(/-{3,}/);
  if (parts.length === 1) return <T v="reading">{line}</T>;
  return (
    <T v="reading">
      {parts.map((p, i) => (
        <T key={i} v="reading">
          {p}
          {i < parts.length - 1 ? (
            <T
              v="reading"
              color={fill ? c.correct : c.accent}
              style={{ textDecorationLine: 'underline', textDecorationColor: c.accent, fontWeight: fill ? '600' : '400' }}>
              {fill ?? '\u2007\u2007\u2007\u2007\u2007\u2007'}
            </T>
          ) : null}
        </T>
      ))}
    </T>
  );
}

/** Soru gövdesi (kök + şıklar + açıklama). */
export function QuestionBody({
  q,
  picked,
  onPick,
  header,
  selectOnly,
}: {
  q: Question;
  picked: Letter | null;
  onPick: (l: Letter) => void;
  header?: ReactNode;
  selectOnly?: boolean;
}) {
  return (
    <View style={{ gap: space.lg }}>
      {header}
      {stemText(q)
        .split('\n')
        .map((line, i) => (
          <StemLine key={i} line={line} fill={!selectOnly && picked !== null && q.type !== 'irrelevant_sentence' && q.options[q.answer].length < 40 ? q.options[q.answer] : null} />
        ))}
      <Options q={q} picked={picked} onPick={onPick} selectOnly={selectOnly} />
      {selectOnly ? null : <Explanation q={q} picked={picked} />}
    </View>
  );
}

/**
 * Tek soru ekranının içeriği. Parçalı tiplerde expanded'de parça ve soru yan yana (ayrı kaydırma);
 * daha dar ekranda "Parça / Soru" geçişi.
 */
export function QuestionLayout({
  q,
  passage,
  picked,
  onPick,
  header,
  selectOnly,
}: {
  q: Question;
  passage?: Passage;
  picked: Letter | null;
  onPick: (l: Letter) => void;
  header?: ReactNode;
  selectOnly?: boolean;
}) {
  const { sc } = useLayout();
  const [tab, setTab] = useState<'passage' | 'question'>(passage ? 'passage' : 'question');
  const firstOfGroup = passage ? passage.question_ids[0] === q.id : false;
  useEffect(() => {
    setTab(passage && firstOfGroup ? 'passage' : 'question');
  }, [q.id, passage, firstOfGroup]);

  const body = <QuestionBody q={q} picked={picked} onPick={onPick} header={header} selectOnly={selectOnly} />;
  if (!passage) {
    return (
      <ScrollView contentContainerStyle={{ paddingBottom: space.xl }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: layout.readingMaxWidth, alignSelf: 'center' }}>{body}</View>
      </ScrollView>
    );
  }
  if (sc === 'expanded') {
    return (
      <View style={{ flex: 1, flexDirection: 'row', gap: space.xl }}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: space.xl, maxWidth: layout.readingMaxWidth }}>
          <PassageText passage={passage} />
        </ScrollView>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: space.xl, maxWidth: layout.readingMaxWidth }}>
          {body}
        </ScrollView>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, gap: space.md }}>
      <Row>
        <Chip label="Parça" selected={tab === 'passage'} onPress={() => setTab('passage')} />
        <Chip label="Soru" selected={tab === 'question'} onPress={() => setTab('question')} />
      </Row>
      <ScrollView contentContainerStyle={{ paddingBottom: space.xl }}>
        <View style={{ width: '100%', maxWidth: layout.readingMaxWidth, alignSelf: 'center' }}>
          {tab === 'passage' ? <PassageText passage={passage} /> : body}
        </View>
      </ScrollView>
    </View>
  );
}

export type { Letter };
