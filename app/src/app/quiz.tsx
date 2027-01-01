import { withArea } from '../theme';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { isBasic, isEnriched } from '../content/types';
import { compareForNew } from '../lib/queue';
import { makeContextQuiz, makeLinkerQuiz, makeQuiz, makeSynonymQuiz, QuizMode, QuizQuestion } from '../lib/quiz';
import { cardKey } from '../lib/queue';
import { isLearned } from '../lib/srs';
import { MINI_QUIZ_SIZE } from '../state/controller';
import { useApp } from '../state/app';
import { withProfile } from '../ui/withProfile';
import { comboBonus, game as G, space, useTheme } from '../theme';
import { OptionList } from '../ui/OptionList';
import { ComboChip, feedback, XpFloat } from '../ui/game';
import { Button, IconButton, ProgressBar, Screen, Surface, T } from '../ui/kit';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

function Quiz() {
  const app = useApp();
  const { c } = useTheme();
  const params = useLocalSearchParams<{ mode?: string; source?: string }>();
  const source = params.source === 'mini' ? 'mini' : 'free';
  const fixedMode = params.mode === 'tr_en' || params.mode === 'en_tr' ? (params.mode as QuizMode) : null;

  const questions = useMemo<(QuizQuestion & { mode: QuizMode | 'linker' | 'context' | 'synonym' })[]>(() => {
    if (params.mode === 'linker') {
      // Bağlaç quizi: öğrenilen bağlaçlar (yoksa öncelik-1 bağlaçlar); çeldiriciler confused_with'ten.
      const linkers = app.entries.filter((e) => e.kind === 'linker');
      const learnedL = linkers.filter((l) => ['en_tr', 'tr_en'].some((d) => isLearned(app.state.cards.get(cardKey(l.id, d as 'en_tr', 'linker')))));
      const pool = learnedL.length >= MINI_QUIZ_SIZE ? learnedL : linkers.filter((l) => l.priority === 1);
      return makeLinkerQuiz(pool, linkers, MINI_QUIZ_SIZE).map((q) => ({ ...q, mode: 'linker' as const }));
    }
    const learned = app.learnedWordIds();
    const learnedWords = app.words.filter((w) => learned.has(w.id));
    // Serbest quizde öğrenilen az ise çekirdek listenin başından (öncelik sırası) tamamlanır.
    const core = app.words
      .filter((w) => isEnriched(w) && !isBasic(w) && w.priority === 1)
      .sort(compareForNew)
      .slice(0, 300);
    const pool = source === 'mini' || learnedWords.length >= 10 ? learnedWords : core;
    const all = app.words.filter((w) => isEnriched(w) && !isBasic(w));
    if (params.mode === 'context') return makeContextQuiz(pool, all, MINI_QUIZ_SIZE, Math.random, (e) => app.isExamLocked(e)).map((q) => ({ ...q, mode: 'context' as const }));
    if (params.mode === 'synonym') return makeSynonymQuiz(pool, all, MINI_QUIZ_SIZE).map((q) => ({ ...q, mode: 'synonym' as const }));
    if (fixedMode) return makeQuiz(pool, all, fixedMode, MINI_QUIZ_SIZE).map((q) => ({ ...q, mode: fixedMode }));
    const half = Math.ceil(MINI_QUIZ_SIZE / 2);
    const a = makeQuiz(pool, all, 'en_tr', half).map((q) => ({ ...q, mode: 'en_tr' as QuizMode }));
    const used = new Set(a.map((q) => q.wordId));
    const b = makeQuiz(pool.filter((w) => !used.has(w.id)), all, 'tr_en', MINI_QUIZ_SIZE - a.length).map((q) => ({
      ...q,
      mode: 'tr_en' as QuizMode,
    }));
    return [...a, ...b];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [combo, setCombo] = useState(0);
  const [float, setFloat] = useState({ xp: 0, id: 0 });
  const close = () => {
    if (app.pendingCelebration) {
      app.pendingCelebration = false;
      router.replace('/celebrate');
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/today');
  };
  const q = questions[i];

  if (!questions.length) {
    return (
      <Screen>
        <T v="title">Quiz için yeterli kelime yok</T>
        <T color={c.textMuted} style={{ marginVertical: space.lg }}>
          Önce birkaç kart çalış; öğrendiğin kelimelerden soru üretilecek.
        </T>
        <Button title="Geri" onPress={close} />
      </Screen>
    );
  }

  if (!q) {
    return (
      <Screen>
        <T v="title">Quiz bitti, işte sonucun</T>
        <T v="display" style={{ marginVertical: space.lg }}>
          {score} / {questions.length}
        </T>
        {wrong.length ? (
          <Surface style={{ gap: space.xs, marginBottom: space.lg }}>
            <T v="heading">Bir daha bakalım</T>
            {wrong.map((id) => (
              <Pressable key={id} accessibilityRole="link" onPress={() => router.push(`/word/${encodeURIComponent(id)}`)} style={{ minHeight: 44, justifyContent: 'center' }}>
                <T color={c.accent}>{id}</T>
              </Pressable>
            ))}
          </Surface>
        ) : null}
        <Button title="Bitir" onPress={close} />
      </Screen>
    );
  }

  const answered = picked !== null;
  const choose = async (k: number) => {
    if (answered) return;
    setPicked(k);
    const ok = k === q.answer;
    // Kombo yalnızca bu oturumda sayılır; yanlış XP düşürmez, yalnızca komboyu sıfırlar (§7.5).
    const nextCombo = ok ? combo + 1 : 0;
    setCombo(nextCombo);
    if (ok) {
      setScore((s) => s + 1);
      setFloat((f) => ({ xp: G.xp.quizCorrect + comboBonus(nextCombo), id: f.id + 1 }));
      feedback([3, 5, 10].includes(nextCombo) ? 'success' : 'correct', app.settings);
    } else {
      feedback('wrong', app.settings);
      setWrong((w) => [...w, q.wordId]);
    }
    await app.answerQuiz(q.wordId, q.mode, ok, source, nextCombo);
  };
  const next = () => {
    setPicked(null);
    setI((x) => x + 1);
  };

  return (
    <Screen
      edges={['top', 'left', 'right', 'bottom']}
      maxWidth={560}
      footer={<Button title={i + 1 === questions.length ? 'Sonucu gör' : 'Sonraki'} onPress={next} disabled={!answered} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.lg }}>
        <IconButton icon="close" label="Quizi kapat" onPress={close} />
        <ProgressBar value={i / questions.length} />
        <T v="label" color={c.textMuted}>
          {i + 1} / {questions.length}
        </T>
        <ComboChip combo={combo} min={G.combo.minToShow} />
        <View>
          <XpFloat xp={float.xp} id={float.id} />
        </View>
      </View>
      <T v="label" color={c.textMuted}>
        {q.mode === 'context' ? 'Gerçek sınav cümlesi: boşluğa hangi kelime gelir?' : q.mode === 'synonym' ? 'Eş anlamlısı hangisi?' : q.mode === 'linker' ? 'Boşluğa hangi bağlaç gelir?' : q.mode === 'en_tr' ? 'Türkçe anlamı hangisi?' : 'İngilizcesi hangisi?'}
      </T>
      <T v="title" style={{ fontSize: 28, lineHeight: 36, marginVertical: space.lg }}>
        {q.prompt}
      </T>
      <OptionList options={q.options} answer={q.answer} picked={picked} onPick={choose} xp={G.xp.quizCorrect + comboBonus(combo)} />
      {answered ? (
        <T v="label" color={picked === q.answer ? c.correct : c.wrong} style={{ marginTop: space.lg }} accessibilityLiveRegion="polite">
          {picked === q.answer ? 'Tam isabet.' : `Bu sefer olmadı. Doğrusu "${q.options[q.answer]}", bir dahakine senin.`}
        </T>
      ) : null}
    </Screen>
  );
}

export default withProfile(withArea('word', Quiz));
