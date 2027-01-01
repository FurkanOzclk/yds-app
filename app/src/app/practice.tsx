import { AreaProvider } from '../theme';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getBank, getPassage, getQuestion } from '../content/bank';
import { QUESTION_TYPES, type Question, type QuestionType } from '../content/methodsSchema';
import { expandGroups, lastResults, pickPractice, QUESTION_TYPE_TR, wrongBook } from '../lib/questions';
import { getTopic } from '../content';
import { useApp } from '../state/app';
import { comboBonus, game as G, space, useLayout, useTheme } from '../theme';
import { ComboChip, feedback, XpFloat } from '../ui/game';
import { Banner, Button, IconButton, ProgressBar, Screen, Surface, T } from '../ui/kit';
import { QuestionLayout, type Letter } from '../ui/QuestionView';
import { withProfile } from '../ui/withProfile';

const SESSION_SIZE = 10;
type Mode = 'practice' | 'wrongbook' | 'daily' | 'grammar' | 'exam';

function PracticeSession() {
  const app = useApp();
  const { c } = useTheme();
  const { gutter } = useLayout();
  const params = useLocalSearchParams<{ type?: string; mode?: string; topic?: string; exam?: string; real?: string }>();
  const topic = params.topic ? getTopic(params.topic) : undefined;
  const mode: Mode = topic && params.real !== '1' ? 'grammar' : params.exam ? 'exam' : params.mode === 'wrongbook' || params.mode === 'daily' ? params.mode : 'practice';
  const type = (QUESTION_TYPES as readonly string[]).includes(params.type ?? '') ? (params.type as QuestionType) : null;

  // Oturum başında sabitlenen soru listesi.
  const questions = useMemo<Question[]>(() => {
    if (topic && params.real !== '1') {
      // Gramer alıştırması: önce çözülmemişler, sonra yanlışlar; 10'luk set.
      const last = lastResults(app.events);
      const rank = (id: string) => (last.has(id) ? (last.get(id)!.correct ? 2 : 1) : 0);
      return [...topic.exercise_ids]
        .sort((a, b) => rank(a) - rank(b))
        .slice(0, SESSION_SIZE)
        .map((id) => getQuestion(id))
        .filter((q): q is Question => !!q);
    }
    if (mode === 'daily') {
      const t = app.today();
      return t.daily.questions.slice(t.daily.answered);
    }
    if (mode === 'wrongbook') {
      const order = wrongBook(app.events)
        .map((id) => getQuestion(id))
        .filter((q): q is Question => !!q);
      // Yalnızca yanlış sorular; parçalı soruda parça yine gösterilir.
      return order.slice(0, 20);
    }
    if (params.exam && app.isExamLocked(params.exam)) return []; // doğrudan bağlantı da ayrılmış sınavı açmaz
    if (topic && params.real === '1') {
      // Konunun gerçek sınav soruları; denemeye ayrılmış (çözülmemiş) sınavlar süzülür.
      return expandGroups(
        topic.osym_question_ids.map((id) => getQuestion(id)).filter((q): q is Question => !!q && !(q.exam && app.isExamLocked(q.exam))),
        getBank(),
        topic.osym_question_ids.length,
      );
    }
    if (params.exam) {
      // Sınav bazında çözme: soru sırasıyla, önce çözülmemişler; parça grupları bölünmez.
      const last = lastResults(app.events);
      const qs = getBank().questions.filter((x) => x.exam === params.exam && x.source === 'osym').sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
      const open = qs.filter((x) => !last.has(x.id));
      return expandGroups(open.length ? open : qs, getBank(), 20);
    }
    return type ? pickPractice({ bank: getBank(), type, events: app.events, n: SESSION_SIZE, unlocked: app.unlocked(), reserved: app.settings.reservedExams }) : [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<Letter | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [float, setFloat] = useState({ xp: 0, id: 0 });
  const [wrong, setWrong] = useState<Question[]>([]);
  const q = questions[i];

  const close = () => {
    if (app.pendingCelebration) {
      app.pendingCelebration = false;
      router.replace('/celebrate');
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/questions');
  };

  const title =
    topic ? `${params.real === '1' ? 'Gerçek sorular' : 'Gramer'} · ${topic.title_tr}` : params.exam ? `Sınav ${params.exam}` : mode === 'wrongbook' ? 'Yanlışlar defteri' : mode === 'daily' ? 'Günün soru seti' : type ? QUESTION_TYPE_TR[type] : 'Sorular';

  // Gramer seti bitince bir kez kaydedilir (+30 XP, konu başına günde bir).
  const finished = questions.length > 0 && !q;
  useEffect(() => {
    if (finished && topic && params.real !== '1') app.finishGrammarSet(topic.id, score, questions.length).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  if (!questions.length || !q) {
    const done = questions.length > 0;
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        {params.exam && app.isExamLocked(params.exam) ? (
          <Banner tone="warning" action={<Button kind="secondary" icon="flag" title="Deneme olarak çöz" onPress={() => router.replace(`/mock/${params.exam}`)} />}>
            YDS {params.exam} denemeye ayrılmış. Önce deneme olarak çözülmeli; sonra pratiğe açılır.
          </Banner>
        ) : null}
        <T v="title">{done ? 'Set bitti, emeğine sağlık' : mode === 'wrongbook' ? 'Yanlışlar defteri boş' : 'Bu sette soru kalmadı'}</T>
        {done ? (
          <T v="display" style={{ marginVertical: space.lg }}>
            {score} / {questions.length}
          </T>
        ) : (
          <T color={c.textMuted} style={{ marginVertical: space.lg }}>
            {mode === 'wrongbook' ? 'Yanlış yaptığın sorular burada birikir; şimdilik tertemiz.' : 'Başka bir soru tipine bakalım mı?'}
          </T>
        )}
        {wrong.length ? (
          <Surface style={{ gap: space.xs, marginBottom: space.lg }}>
            <T v="heading">Yanlışlar defterine eklendi</T>
            <T color={c.textMuted}>{wrong.length} soru; "Yanlışlar defteri"nden tekrar çözebilirsin.</T>
          </Surface>
        ) : null}
        <Button title="Bitir" onPress={close} />
      </Screen>
    );
  }

  const passage = getPassage(q.passage_id);
  const answered = picked !== null;
  const pick = async (l: Letter) => {
    if (answered) return;
    setPicked(l);
    const ok = l === q.answer;
    // Kombo yalnızca bu oturumda; yanlış XP düşürmez (§7.5).
    const next = ok ? combo + 1 : 0;
    setCombo(next);
    if (ok) {
      setScore((s) => s + 1);
      setFloat((f) => ({ xp: G.xp.questionCorrect + comboBonus(next), id: f.id + 1 }));
      feedback([3, 5, 10].includes(next) ? 'success' : 'correct', app.settings);
    } else {
      feedback('wrong', app.settings);
      setWrong((w) => [...w, q]);
    }
    await app.answerQuestion(q.id, l, ok, mode, next);
  };
  const next = () => {
    setPicked(null);
    setI((x) => x + 1);
  };

  const header = (
    <T v="label" color={c.textMuted}>
      {QUESTION_TYPE_TR[q.type]}
      {q.source === 'osym' && q.exam ? ` · ${q.exam} / ${q.number}. soru` : ''}
    </T>
  );

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1, paddingHorizontal: gutter, gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <IconButton icon="close" label="Seti kapat" onPress={close} />
          <View style={{ flex: 1, gap: space.xs }}>
            <T v="label" numberOfLines={1}>
              {title}
            </T>
            <ProgressBar value={i / questions.length} />
          </View>
          <T v="label" color={c.textMuted}>
            {i + 1} / {questions.length}
          </T>
          <ComboChip combo={combo} min={G.combo.minToShow} />
          <IconButton icon="bulb" label="Strateji" onPress={() => router.push(`/strategy/${q.type}`)} />
          <View>
            <XpFloat xp={float.xp} id={float.id} />
          </View>
        </View>
        <View style={{ flex: 1 }}>
          <QuestionLayout q={q} passage={passage} picked={picked} onPick={pick} header={header} />
        </View>
        <View style={{ paddingBottom: space.md }}>
          <Button title={i + 1 === questions.length ? 'Sonucu gör' : 'Sonraki'} onPress={next} disabled={!answered} />
        </View>
      </View>
    </SafeAreaView>
  );
}

/** Derin bağlantıyla aynı ekrana farklı parametreyle gelinirse oturum baştan kurulur. */
function Practice() {
  const p = useLocalSearchParams<{ type?: string; mode?: string; topic?: string; exam?: string; real?: string }>();
  return <PracticeSession key={`${p.mode ?? ''}|${p.type ?? ''}|${p.topic ?? ''}|${p.exam ?? ''}|${p.real ?? ''}`} />;
}

function PracticeArea() {
  const { topic } = useLocalSearchParams<{ topic?: string }>();
  return (
    <AreaProvider area={topic ? 'grammar' : 'question'}>
      <Practice />
    </AreaProvider>
  );
}

export default withProfile(PracticeArea);
