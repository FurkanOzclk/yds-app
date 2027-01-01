import { withArea } from '../../theme';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { getBank, getPassage, getQuestion, getStrategy } from '../../content/bank';
import { QUESTION_TYPES, type QuestionType } from '../../content/methodsSchema';
import { practicePool, QUESTION_TYPE_TR } from '../../lib/questions';
import { space, useTheme } from '../../theme';
import { Button, Chip, IconButton, Row, Screen, SectionTitle, Surface, T } from '../../ui/kit';
import { Markdown } from '../../ui/Markdown';
import { Options, PassageText, stemText } from '../../ui/QuestionView';
import { withProfile } from '../../ui/withProfile';
import { useApp } from '../../state/app';

const fmtSec = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} dk${s % 60 ? ` ${s % 60} sn` : ''}` : `${s} sn`);

function WorkedExample({ questionId, walkthrough, n }: { questionId: string; walkthrough: string; n: number }) {
  const { c } = useTheme();
  const [showPassage, setShowPassage] = useState(false);
  const q = getQuestion(questionId);
  if (!q) return null;
  const passage = getPassage(q.passage_id);
  return (
    <Surface style={{ gap: space.md }}>
      <T v="label" color={c.textMuted}>
        Örnek {n} · Gerçek sınav {q.exam} / {q.number}. soru
      </T>
      {passage ? (
        <View style={{ gap: space.sm }}>
          <Row>
            <Chip label={showPassage ? 'Parçayı gizle' : 'Parçayı göster'} selected={showPassage} onPress={() => setShowPassage((v) => !v)} />
          </Row>
          {showPassage ? <PassageText passage={passage} /> : null}
        </View>
      ) : null}
      {stemText(q).split('\n').map((line, i) => (
        <T key={i} v="reading">
          {line}
        </T>
      ))}
      <Options q={q} picked={null} reveal />
      <SectionTitle>Çözüm</SectionTitle>
      <Markdown md={walkthrough} />
    </Surface>
  );
}

function StrategyScreen() {
  const { c } = useTheme();
  const app = useApp();
  const { type } = useLocalSearchParams<{ type: string }>();
  const t = (QUESTION_TYPES as readonly string[]).includes(type ?? '') ? (type as QuestionType) : null;
  const s = t ? getStrategy(t) : undefined;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/questions'));
  if (!t || !s) {
    return (
      <Screen>
        <T>Strateji bulunamadı.</T>
        <Button title="Geri" onPress={back} />
      </Screen>
    );
  }
  const count = practicePool(getBank(), t, app.unlocked(), app.settings.reservedExams).length;
  return (
    <Screen
      edges={['top', 'left', 'right', 'bottom']}
      footer={<Button title={`Pratiğe başla (${count} soru)`} icon="play" onPress={() => router.push(`/practice?type=${t}`)} disabled={!count} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <IconButton icon="back" label="Geri" onPress={back} />
        <T v="label" color={c.textMuted}>
          {QUESTION_TYPE_TR[t]}
        </T>
      </View>
      <T v="title" accessibilityRole="header">
        {s.title_tr}
      </T>
      <Row style={{ marginVertical: space.md }}>
        <Chip label={`Soru başına ~${fmtSec(s.time_budget_sec)}`} />
        <Chip label={`${count} soru`} />
      </Row>
      <Markdown md={s.summary_tr} />
      <SectionTitle>Adımlar</SectionTitle>
      <Markdown md={s.steps_md} />
      <SectionTitle>Tuzaklar</SectionTitle>
      <Markdown md={s.pitfalls_md} />
      {s.worked_examples.length ? (
        <>
          <SectionTitle>Örnek çözümler ({s.worked_examples.length})</SectionTitle>
          <View style={{ gap: space.md }}>
            {s.worked_examples.map((ex, i) => (
              <WorkedExample key={ex.question_id} questionId={ex.question_id} walkthrough={ex.walkthrough_md} n={i + 1} />
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

export default withProfile(withArea('question', StrategyScreen));
