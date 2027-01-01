import { withArea } from '../theme';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { getBank, getPassage } from '../content/bank';
import { getTopic, getTopics, getWords } from '../content';
import type { Question } from '../content/methodsSchema';
import { daysUntil } from '../lib/dates';
import {
  bandPools,
  grammarSection,
  nextBand,
  PlacementResult,
  scorePlacement,
  strengths,
  TARGETS,
  typesSection,
  VOCAB_COUNT,
  vocabQuestion,
  VocabAnswer,
  VocabQuestion,
} from '../lib/placement';
import { QUESTION_TYPE_TR } from '../lib/questions';
import { useApp } from '../state/app';
import { space, useLayout, useTheme } from '../theme';
import { Icon } from '../ui/Icon';
import { Button, Chip, IconButton, LevelBadge, ProgressBar, Row, Screen, T, Tile } from '../ui/kit';
import { OptionList } from '../ui/OptionList';
import { QuestionLayout, type Letter } from '../ui/QuestionView';
import { withProfile } from '../ui/withProfile';
import { SafeAreaView } from 'react-native-safe-area-context';

type Phase = 'intro' | 'vocab' | 'grammar' | 'types' | 'result';

const labelOf = (k: string) => (k === 'grammar_section' ? 'Gramer konuları' : (QUESTION_TYPE_TR as Record<string, string>)[k] ?? k);

function Placement() {
  const app = useApp();
  const { c } = useTheme();
  const { gutter } = useLayout();
  const { intro } = useLocalSearchParams<{ intro?: string }>();
  const first = intro === '1';
  const leave = () => (first || !router.canGoBack() ? router.replace('/today') : router.back());

  const [phase, setPhase] = useState<Phase>('intro');
  const [target, setTarget] = useState(app.placement()?.target ?? 70);

  // Kelime bölümü (uyarlamalı)
  const pools = useMemo(() => bandPools(getWords()), []);
  const used = useRef(new Set<string>());
  const [vocab, setVocab] = useState<VocabAnswer[]>([]);
  const [vq, setVq] = useState<VocabQuestion | null>(null);
  const [vPick, setVPick] = useState<number | null>(null);

  // Gramer ve tip bölümleri
  const gram = useMemo(() => grammarSection(getBank(), getTopics()), []);
  const types = useMemo(() => typesSection(getBank()), []);
  const [i, setI] = useState(0);
  const [qPick, setQPick] = useState<Letter | null>(null);
  const [gAns, setGAns] = useState<{ topic: string; correct: boolean }[]>([]);
  const [tAns, setTAns] = useState<{ type: string; correct: boolean }[]>([]);
  const [result, setResult] = useState<PlacementResult | null>(null);

  const newVocab = (history: VocabAnswer[]) => {
    const q = vocabQuestion(pools, nextBand(history), used.current);
    if (q) used.current.add(q.word.id);
    setVq(q);
    setVPick(null);
    return q;
  };

  const start = () => {
    used.current = new Set();
    setVocab([]);
    setGAns([]);
    setTAns([]);
    setI(0);
    setQPick(null);
    setPhase(newVocab([]) ? 'vocab' : gram.length ? 'grammar' : 'types');
  };

  const answerVocab = (known: boolean) => {
    if (!vq) return;
    const h = [...vocab, { band: vq.band, correct: known && vPick === vq.answer }];
    setVocab(h);
    if (h.length >= VOCAB_COUNT || !newVocab(h)) {
      setI(0);
      setPhase(gram.length ? 'grammar' : 'types');
    }
  };

  const finish = (g: typeof gAns, t: typeof tAns) => {
    const r = scorePlacement({
      target,
      vocab,
      grammar: g,
      types: t,
      grammarAll: getTopics().map((x) => x.id),
      daysLeft: daysUntil(app.settings.examDate, Date.now()),
      coreRemaining: app.coreRemaining(),
      startWeek: app.currentWeekNumber(),
    });
    setResult(r);
    setPhase('result');
    app.savePlacement(r).catch(() => undefined);
  };

  const answerQuestion = (q: Question, skip = false) => {
    const ok = !skip && qPick === q.answer;
    setQPick(null);
    if (phase === 'grammar') {
      const g = [...gAns, { topic: gram[i].topic, correct: ok }];
      setGAns(g);
      if (i + 1 < gram.length) setI(i + 1);
      else if (types.length) {
        setI(0);
        setPhase('types');
      } else finish(g, tAns);
    } else {
      const t = [...tAns, { type: q.type, correct: ok }];
      setTAns(t);
      if (i + 1 < types.length) setI(i + 1);
      else finish(gAns, t);
    }
  };

  const quit = () =>
    Alert.alert('Testi bırak', 'Cevapların kaydedilmeyecek. Testi daha sonra Ayarlar ya da İstatistik ekranından yapabilirsin.', [
      { text: 'Devam et', style: 'cancel' },
      { text: 'Bırak', style: 'destructive', onPress: leave },
    ]);

  if (phase === 'intro') {
    return (
      <Screen
        maxWidth={620}
        footer={
          <View style={{ gap: space.sm }}>
            <Button kind="accent" icon="play" title="Teste başla" onPress={start} />
            <Button kind="ghost" title={first ? 'Sonra yap' : 'Vazgeç'} onPress={leave} />
          </View>
        }>
        <View style={{ gap: space.lg }}>
          <View style={{ gap: space.sm }}>
            <T v="caption" color={c.textMuted}>
              Seviye testi
            </T>
            <T v="display">Nereden başlıyoruz?</T>
            <T v="body" color={c.textMuted}>
              Yaklaşık 25–35 dakika. Üç bölüm: {VOCAB_COUNT} kelime sorusu (zorluk cevaplarına göre değişir), her gramer konusundan bir soru ve her soru
              tipinden iki soru. Sonunda tahmini seviyeni, YDS puan aralığını ve sana özel bir çalışma planı görürsün.
            </T>
          </View>
          <Tile style={{ gap: space.md }}>
            <T v="label">Hedef puanın</T>
            <Row style={{ flexWrap: 'wrap' }}>
              {TARGETS.map((t) => (
                <Chip key={t} label={t === 90 ? '90+' : String(t)} selected={target === t} onPress={() => setTarget(t)} />
              ))}
            </Row>
            <T v="label" color={c.textMuted}>
              Plan, sınava kalan güne ve hedefinle tahmini puanın arasındaki farka göre günlük yeni kart sayısını ayarlar.
            </T>
          </Tile>
          <Tile style={{ gap: space.sm }}>
            <Row>
              <Icon name="bulb" size={18} color={c.textMuted} />
              <T v="label" color={c.textMuted} style={{ flex: 1 }}>
                Bilmediğin soruda tahmin etme, "Bilmiyorum"a bas; sonuç daha doğru çıkar. Cevaplar test sırasında gösterilmez.
              </T>
            </Row>
          </Tile>
        </View>
      </Screen>
    );
  }

  if (phase === 'result' && result) return <ResultView r={result} onDone={leave} />;

  const section = phase === 'vocab' ? 1 : phase === 'grammar' ? 2 : 3;
  const total = phase === 'vocab' ? VOCAB_COUNT : phase === 'grammar' ? gram.length : types.length;
  const idx = phase === 'vocab' ? vocab.length : i;
  const title = phase === 'vocab' ? 'Kelime' : phase === 'grammar' ? 'Gramer' : 'Soru tipleri';

  const top = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <IconButton icon="close" label="Testi bırak" onPress={quit} />
      <View style={{ flex: 1, gap: space.xs }}>
        <T v="label" numberOfLines={1}>
          Bölüm {section}/3 · {title}
        </T>
        <ProgressBar value={idx / Math.max(1, total)} />
      </View>
      <T v="label" color={c.textMuted}>
        {Math.min(idx + 1, total)} / {total}
      </T>
    </View>
  );

  if (phase === 'vocab') {
    return (
      <Screen
        edges={['top', 'left', 'right']}
        footer={
          <View style={{ gap: space.sm }}>
            <Button title="Sonraki" onPress={() => answerVocab(true)} disabled={vPick === null} />
            <Button kind="ghost" title="Bilmiyorum" onPress={() => answerVocab(false)} />
          </View>
        }>
        <View style={{ gap: space.xl }}>
          {top}
          {vq ? (
            <>
              <View style={{ gap: space.sm, alignItems: 'center', paddingVertical: space.lg }}>
                <T v="display" style={{ textAlign: 'center' }}>
                  {vq.word.lemma}
                </T>
                <T v="label" color={c.textMuted}>
                  Türkçe karşılığı hangisi?
                </T>
              </View>
              <OptionList options={vq.options} answer={vq.answer} picked={vPick} onPick={setVPick} selectOnly />
            </>
          ) : null}
        </View>
      </Screen>
    );
  }

  const q = phase === 'grammar' ? gram[i]?.q : types[i];
  if (!q) return null;
  const header = (
    <T v="label" color={c.textMuted}>
      {phase === 'grammar' ? getTopic(gram[i].topic)?.title_tr ?? 'Gramer' : QUESTION_TYPE_TR[q.type]}
    </T>
  );
  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1, paddingHorizontal: gutter, gap: space.md, paddingTop: space.sm }}>
        {top}
        <View style={{ flex: 1 }}>
          <QuestionLayout q={q} passage={getPassage(q.passage_id)} picked={qPick} onPick={setQPick} header={header} selectOnly />
        </View>
        <View style={{ paddingBottom: space.md, gap: space.sm }}>
          <Button title="Sonraki" onPress={() => answerQuestion(q)} disabled={qPick === null} />
          <Button kind="ghost" title="Bilmiyorum" onPress={() => answerQuestion(q, true)} />
        </View>
      </View>
    </SafeAreaView>
  );
}

function ResultView({ r, onDone }: { r: PlacementResult; onDone: () => void }) {
  const app = useApp();
  const { c } = useTheme();
  const { sc } = useLayout();
  const [busy, setBusy] = useState(false);
  const { strong, weak } = strengths(r);
  const gap = r.target - r.est.mid;
  const confidentCount = useMemo(() => {
    const pools = bandPools(getWords());
    return r.confident.reduce((n, b) => n + (pools[b as keyof typeof pools]?.length ?? 0), 0);
  }, [r.confident]);

  const apply = async () => {
    setBusy(true);
    await app.applyPlan(r);
    if (r.confident.length && confidentCount > 0) {
      await new Promise<void>((resolve) =>
        Alert.alert(
          'Bildiğin kelimeler',
          `${r.confident.join(', ')} seviyesindeki sorularda çok iyiydin. Bu seviyedeki ${confidentCount} kelimeyi "biliyorum" olarak işaretleyelim mi? Kart sırasına girmezler; istersen tek tek geri alabilirsin.`,
          [
            { text: 'Hayır', style: 'cancel', onPress: () => resolve() },
            { text: 'İşaretle', onPress: () => app.markBandsKnown(r.confident).then(() => resolve(), () => resolve()) },
          ],
        ),
      );
    }
    onDone();
  };

  const levelTile = (
    <Tile spot style={{ flex: 1, gap: space.md }}>
      <T v="caption">Tahmini seviye</T>
      <Row gap={space.md} style={{ alignItems: 'center' }}>
        <LevelBadge level={r.level} />
        <T v="label" color={c.textMuted} style={{ flex: 1 }}>
          Kelime bilgin {r.level} düzeyinde.
        </T>
      </Row>
      <T v="caption">Tahmini YDS puanı</T>
      <T v="display">
        {r.est.low}–{r.est.high}
      </T>
      <T v="label" color={c.textMuted}>
        Hedef {r.target === 90 ? '90+' : r.target} · {gap > 0 ? `yaklaşık ${gap} puan açık var` : 'hedefin aralığında ya da üstünde'}
      </T>
    </Tile>
  );

  const list = (items: string[], empty: string) =>
    items.length ? (
      items.map((k) => (
        <Row key={k}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.textMuted }} />
          <T v="body">{labelOf(k)}</T>
        </Row>
      ))
    ) : (
      <T v="label" color={c.textMuted}>
        {empty}
      </T>
    );

  const swTile = (
    <Tile style={{ flex: 1, gap: space.sm }}>
      <T v="caption">Güçlü yönler</T>
      {list(strong, 'Henüz belirgin bir güçlü alan yok.')}
      <T v="caption" style={{ marginTop: space.md }}>
        Geliştirilecekler
      </T>
      {list(weak, 'Belirgin bir zayıf alan yok.')}
    </Tile>
  );

  const planTile = (
    <Tile style={{ gap: space.md }}>
      <T v="caption">Sana özel plan</T>
      <Row>
        <Icon name="layers" size={18} />
        <T v="body">Günde {r.plan.dailyNew} yeni kart</T>
      </Row>
      <Row style={{ alignItems: 'flex-start' }}>
        <Icon name="target" size={18} />
        <T v="body" style={{ flex: 1 }}>
          Haftalık odak sırası: {r.plan.focusTypes.map(labelOf).join(' → ')}
        </T>
      </Row>
      {r.plan.grammarOrder.length ? (
        <Row style={{ alignItems: 'flex-start' }}>
          <Icon name="grammar" size={18} />
          <T v="body" style={{ flex: 1 }}>
            Gramer sırası: {r.plan.grammarOrder.slice(0, 4).map((id) => getTopic(id)?.title_tr ?? id).join(', ')}
            {r.plan.grammarOrder.length > 4 ? '…' : ''}
          </T>
        </Row>
      ) : null}
      <T v="label" color={c.textMuted}>
        Plan Bugün ekranındaki görevlerin ve sınava giden yolun yerine geçer. Ayarlar'dan kapatabilir, günlük kart sayısını değiştirebilirsin.
      </T>
    </Tile>
  );

  return (
    <Screen
      maxWidth={sc === 'expanded' ? 980 : undefined}
      footer={
        <View style={{ gap: space.sm, width: '100%', maxWidth: 620, alignSelf: 'center' }}>
          <Button kind="accent" icon="check" title="Planı uygula" onPress={apply} disabled={busy} />
          <Button kind="ghost" title="Şimdilik uygulama" onPress={onDone} disabled={busy} />
        </View>
      }>
      <View style={{ gap: space.lg }}>
        <T v="display">Sonucun</T>
        {sc === 'expanded' ? (
          <View style={{ flexDirection: 'row', gap: space.lg }}>
            {levelTile}
            {swTile}
          </View>
        ) : (
          <>
            {levelTile}
            {swTile}
          </>
        )}
        {planTile}
        <T v="label" color={c.textMuted}>
          Tahmin kısa bir testten çıkarılır; gerçek puanın birkaç puan farklı olabilir. Deneme sınavları daha kesin sonuç verir.
        </T>
      </View>
    </Screen>
  );
}

export default withProfile(withArea('progress', Placement));
