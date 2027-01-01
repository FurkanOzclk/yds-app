import { withArea } from '../../theme';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getBank, getPassage } from '../../content/bank';
import type { Question } from '../../content/methodsSchema';
import { MOCK_DURATION_MS, MockResult, mockState, mockTitle } from '../../lib/mock';
import { QUESTION_TYPE_TR } from '../../lib/questions';
import { useApp } from '../../state/app';
import { alpha, game as G, layout, radius, space, useLayout, useTheme } from '../../theme';
import { Button, Chip, GradientText, IconButton, ProgressBar, Row, Screen, SectionTitle, T, Tile } from '../../ui/kit';
import { QuestionLayout, type Letter } from '../../ui/QuestionView';
import { withProfile } from '../../ui/withProfile';

const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

function ResultView({ exam, r, onClose }: { exam: string; r: MockResult; onClose: () => void }) {
  const { c } = useTheme();
  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} footer={<Button title="Bitir" onPress={onClose} />}>
      <T v="caption">Deneme · {mockTitle(exam)}</T>
      <T v="display" accessibilityRole="header">
        Puan tahmini
      </T>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, marginVertical: space.md }}>
        <GradientText text={r.score.toLocaleString('tr-TR')} />
        <T v="title" color={c.textMuted} style={{ marginBottom: space.md }}>
          / 100
        </T>
      </View>
      <View style={{ flexDirection: 'row', gap: layout.tileGap }}>
        {[
          ['Doğru', r.correct, c.correct],
          ['Yanlış', r.wrong, c.wrong],
          ['Boş', r.empty, c.textMuted],
        ].map(([l, v, col]) => (
          <Tile key={String(l)} style={{ flex: 1 }}>
            <T v="caption">{String(l)}</T>
            <T v="numeralL" color={String(col)}>
              {String(v)}
            </T>
          </Tile>
        ))}
      </View>
      <T v="label" color={c.textMuted} style={{ marginTop: space.sm }}>
        Doğru × 1,25 · yanlış doğruyu götürmez · +{G.xp.mockExamFinish + G.xp.mockExamPerCorrect * r.correct} XP
      </T>
      <SectionTitle>Soru tipine göre</SectionTitle>
      <Tile style={{ gap: space.md }}>
        {Object.entries(r.byType).map(([t, v]) => (
          <View key={t} style={{ gap: space.xs }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
              <T v="label" style={{ flex: 1 }}>
                {QUESTION_TYPE_TR[t as keyof typeof QUESTION_TYPE_TR]}
              </T>
              <T v="label" color={c.textMuted} style={{ fontVariant: ['tabular-nums'] }}>
                {v!.correct} / {v!.total}
              </T>
            </View>
            <View style={{ flexDirection: 'row' }}>
              <ProgressBar value={v!.total ? v!.correct / v!.total : 0} />
            </View>
          </View>
        ))}
      </Tile>
      <Button kind="secondary" icon="bookmark" title="Yanlışlar defterine git" onPress={() => router.replace('/practice?mode=wrongbook')} style={{ marginTop: space.lg }} />
    </Screen>
  );
}

/** Deneme sınavı (§7): 80 soru, 180 dk, durdur/devam, soru haritası, sonunda puan ve tip dökümü. */
function MockScreen() {
  const app = useApp();
  const { c, d } = useTheme();
  const { gutter, sc } = useLayout();
  const { exam: examParam } = useLocalSearchParams<{ exam: string }>();
  const exam = String(examParam);
  const questions = useMemo<Question[]>(
    () =>
      getBank()
        .questions.filter((q) => (q.mock_set ? q.mock_set === exam : q.exam === exam && q.source === 'osym'))
        .sort((a, b) => (a.number ?? 0) - (b.number ?? 0)),
    [exam],
  );
  const initial = useMemo(() => mockState(app.events, exam), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [answers, setAnswers] = useState<Map<string, string>>(new Map(initial.answers));
  const [running, setRunning] = useState(initial.status === 'in_progress');
  const [result, setResult] = useState<MockResult | null>(initial.result);
  const [i, setI] = useState(() => {
    const first = questions.findIndex((q) => !initial.answers.has(q.id));
    return first < 0 ? 0 : first;
  });
  const [showMap, setShowMap] = useState(false);
  const base = useRef(initial.elapsedMs);
  const startedAt = useRef(Date.now());
  const [now, setNow] = useState(Date.now());
  const elapsed = running ? base.current + (now - startedAt.current) : base.current;
  const remaining = MOCK_DURATION_MS - elapsed;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  const finish = async () => {
    setRunning(false);
    const r = await app.finishMock(exam, questions, answers);
    setResult(r);
  };
  useEffect(() => {
    if (running && remaining <= 0) finish().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, remaining <= 0]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/questions'));

  const isSet = questions.some((q) => q.mock_set === exam);
  const title = mockTitle(exam);
  if ((!isSet && !app.settings.reservedExams.includes(exam) && initial.status === 'new') || !questions.length) {
    return (
      <Screen>
        <T>Deneme bulunamadı.</T>
        <Button title="Geri" onPress={close} />
      </Screen>
    );
  }
  if (result) return <ResultView exam={exam} r={result} onClose={close} />;

  if (!running) {
    const resume = initial.status === 'in_progress';
    return (
      <Screen
        edges={['top', 'left', 'right', 'bottom']}
        footer={
          <Button
            kind="accent"
            icon="play"
            title={resume ? `Devam et (${fmt(remaining)} kaldı)` : 'Denemeyi başlat'}
            onPress={() => {
              startedAt.current = Date.now();
              setNow(Date.now());
              setRunning(true);
            }}
          />
        }>
        <IconButton icon="back" label="Geri" onPress={close} />
        <T v="caption" style={{ marginTop: space.lg }}>
          Deneme sınavı
        </T>
        <T v="display" accessibilityRole="header">
          {title}
        </T>
        <Row style={{ marginVertical: space.md }}>
          <Chip label={`${questions.length} soru`} />
          <Chip label="180 dakika" icon="timer" />
          {resume ? <Chip label={`${answers.size} cevaplandı`} /> : null}
        </Row>
        <Tile style={{ gap: space.sm }}>
          <T>Gerçek sınav koşulları: cevaplar sınav bitene kadar gösterilmez, istediğin soruya dönüp cevabını değiştirebilirsin.</T>
          <T v="label" color={c.textMuted}>
            Her doğru 1,25 puan, yanlış doğruyu götürmez; boş bırakma. Durdurursan süre de durur ve kaldığın yerden devam edersin. Bitirince bu sınavın soruları pratik havuzuna katılır.
          </T>
        </Tile>
      </Screen>
    );
  }

  const q = questions[i];
  const passage = getPassage(q.passage_id);
  const pick = (l: Letter) => {
    const next = new Map(answers);
    if (next.get(q.id) === l) next.delete(q.id);
    else next.set(q.id, l);
    setAnswers(next);
    app.mockAnswer(exam, q.id, next.get(q.id) ?? null, elapsed).catch(() => {});
  };
  const pause = async () => {
    base.current = elapsed;
    setRunning(false);
    await app.mockPause(exam, elapsed);
    close();
  };
  const confirmFinish = () => {
    const empty = questions.length - answers.size;
    Alert.alert('Denemeyi bitir', empty ? `${empty} soru boş. Yine de bitirilsin mi?` : 'Tüm sorular cevaplandı. Bitirilsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Bitir', onPress: () => finish().catch(() => {}) },
    ]);
  };
  const warn = remaining < 10 * 60_000;

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1, paddingHorizontal: gutter, gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <IconButton icon="close" label="Durdur ve çık" onPress={pause} />
          <View style={{ flex: 1 }}>
            <T v="caption">{title}</T>
            <T v="heading" style={{ fontVariant: ['tabular-nums'] }}>
              Soru {q.number} / {questions.length}
            </T>
          </View>
          <Chip label={fmt(remaining)} icon="timer" iconColor={warn ? c.warning : c.textMuted} accessibilityLabel={`Kalan süre ${fmt(remaining)}`} />
          <IconButton icon="layers" label="Soru haritası" onPress={() => setShowMap(true)} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <ProgressBar value={answers.size / questions.length} />
        </View>
        <View style={{ flex: 1 }}>
          <QuestionLayout q={q} passage={passage} picked={(answers.get(q.id) as Letter) ?? null} onPick={pick} selectOnly header={<T v="label" color={c.textMuted}>{QUESTION_TYPE_TR[q.type]}</T>} />
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm, paddingBottom: space.md }}>
          <Button kind="ghost" title="Önceki" onPress={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0} style={{ flex: 1 }} />
          {i + 1 < questions.length ? (
            <Button title="Sonraki" onPress={() => setI((x) => x + 1)} style={{ flex: 1 }} />
          ) : (
            <Button kind="accent" title="Bitir" onPress={confirmFinish} style={{ flex: 1 }} />
          )}
        </View>
      </View>
      {showMap ? (
        <Modal transparent animationType="fade" onRequestClose={() => setShowMap(false)}>
          <Pressable onPress={() => setShowMap(false)} style={{ flex: 1, backgroundColor: alpha('#000000', 0.5), justifyContent: 'center', padding: gutter }}>
            <Tile style={{ alignSelf: 'center', width: '100%', maxWidth: sc === 'compact' ? undefined : 520 }}>
              <View style={{ gap: space.md }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T v="heading">Soru haritası</T>
                  <T v="label" color={c.textMuted}>
                    {answers.size} / {questions.length}
                  </T>
                </View>
                <ScrollView style={{ maxHeight: 420 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {questions.map((x, k) => {
                      const done = answers.has(x.id);
                      return (
                        <Pressable
                          key={x.id}
                          accessibilityRole="button"
                          accessibilityLabel={`Soru ${x.number}${done ? ', cevaplandı' : ''}`}
                          onPress={() => {
                            setI(k);
                            setShowMap(false);
                          }}
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: radius.sm,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: done ? c.accent : alpha(c.text, 0.05),
                            borderWidth: k === i ? 2 : 1,
                            borderColor: k === i ? c.text : d.hairline,
                          }}>
                          <T v="label" color={done ? c.bg : c.text} style={{ fontVariant: ['tabular-nums'] }}>
                            {x.number}
                          </T>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
                <Button kind="accent" title="Denemeyi bitir" onPress={() => { setShowMap(false); confirmFinish(); }} />
              </View>
            </Tile>
          </Pressable>
        </Modal>
      ) : null}
      {warn ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, backgroundColor: c.warning }} />
      ) : null}
    </SafeAreaView>
  );
}

export default withProfile(withArea('question', MockScreen));
