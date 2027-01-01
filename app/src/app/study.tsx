import { withArea } from '../theme';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getEntry } from '../content';
import { buildQueue, parseCardKey } from '../lib/queue';
import { previewIntervals, Rating, RATING_LABELS } from '../lib/srs';
import { useApp } from '../state/app';
import { visibleContext } from '../lib/context';
import { withProfile } from '../ui/withProfile';
import { layout, space, useLayout, useTheme } from '../theme';
import { Icon } from '../ui/Icon';
import { FlipCard } from '../ui/FlipCard';
import { PronLine, SpeakButton, useStopAudioOnBlur, VerbForms } from '../ui/Pronunciation';
import { Gradient, haptic, XpFloat, XpPill } from '../ui/game';
import { Button, Chip, IconButton, LevelBadge, ProgressBar, Row, SectionTitle, Surface, T, Tile } from '../ui/kit';
import { posTr } from '../ui/format';
import { ExamContext, Highlighted } from '../ui/WordDetail';
import { Yay } from '../ui/Yay';

const MAX_RELEARN = 3;

function Study() {
  useStopAudioOnBlur();
  const app = useApp();
  const { c, d, g: grad } = useTheme();
  const { sc, gutter, fontScale, width } = useLayout();
  // Oturum başında kuyruğun anlık görüntüsü: önce zamanı gelen tekrarlar, sonra yeni kartlar.
  const params = useLocalSearchParams<{ extra?: string }>();
  // Ekstra tur (kutlamadan sonra): günlük hedefin ötesinde 10 yeni kart; XP'ye sayılmaz (§7.6).
  const extra = params.extra === '1';
  const startXp = useRef(app.game().xp).current;
  const [lastXp, setLastXp] = useState({ xp: 0, id: 0 });
  const initial = useMemo(() => {
    if (extra) {
      const q = app.queue();
      const more = buildQueue({ words: app.words, state: app.state, settings: { ...app.settings, dailyNew: q.newDoneToday + q.fresh.length + 10 }, now: Date.now() });
      return more.fresh.slice(q.fresh.length);
    }
    const q = app.queue();
    return [...q.due, ...q.fresh];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [items, setItems] = useState<string[]>(initial);
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const relearn = useRef(new Map<string, number>());

  const key = items[pos];
  const done = !key;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/today'));

  if (done && app.pendingCelebration) {
    app.pendingCelebration = false;
    router.replace('/celebrate');
    return null;
  }
  if (done) {
    const t = app.today();
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, padding: gutter, justifyContent: 'center' }}>
        <View style={{ maxWidth: 560, width: '100%', alignSelf: 'center', gap: space.lg }}>
          <Yay mood={initial.length ? 'proud' : 'happy'} size={112} />
          <T v="title">{initial.length ? `${initial.length} kart bitti` : 'Tekrar yok, kafan rahat'}</T>
          <T color={c.textMuted}>
            {initial.length
              ? 'Bugünkü kelimeler cebinde. Tekrarlar zamanı gelince yeniden çıkacak.'
              : 'Yeni kelimelere bakalım mı? Günlük hedefi Ayarlar\'dan artırabilir ya da Kelimeler\'den kart ekleyebilirsin.'}
          </T>
          {t.miniQuizAvailable && !t.miniQuizDone ? (
            <Button title="Mini quize geç" onPress={() => router.replace('/quiz?source=mini')} />
          ) : null}
          <Button kind={t.miniQuizAvailable && !t.miniQuizDone ? 'ghost' : 'primary'} title="Bugün’e dön" onPress={close} />
        </View>
      </SafeAreaView>
    );
  }

  const { kind, id, dir } = parseCardKey(key);
  const w = getEntry(kind, id) as (ReturnType<typeof getEntry> & { note?: string; pattern?: string }) | undefined;
  const state = app.state.cards.get(key);
  const previews = previewIntervals(state, Date.now());
  const isNew = !state || state.card.reps === 0;

  const rate = async (r: Rating) => {
    const before = app.game().xp;
    await app.rate(key, r, Date.now(), extra);
    const gained = app.game().xp - before;
    if (gained) setLastXp((x) => ({ xp: gained, id: x.id + 1 }));
    const n = relearn.current.get(key) ?? 0;
    if (r === 1 && n < MAX_RELEARN) {
      relearn.current.set(key, n + 1);
      setItems((arr) => [...arr, key]);
    }
    setFlipped(false);
    setPos((p) => p + 1);
  };

  const front = !w ? (
    <T>Bu kart içerikte yok ({id}).</T>
  ) : (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Row>
          <LevelBadge level={w.cefr} />
          {isNew ? <Chip label="yeni" /> : null}
        </Row>
        {dir === 'en_tr' ? <SpeakButton w={w} /> : null}
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingVertical: space.xxl }}>
        <T v="word" style={{ textAlign: 'center', fontSize: 46, lineHeight: 52, letterSpacing: -1.8 }}>
          {dir === 'en_tr' ? w.lemma : w.tr.slice(0, 3).join(', ')}
        </T>
        {dir === 'en_tr' ? <PronLine w={w} center single /> : null}
        <T v="label" color={c.textMuted}>
          {posTr(w.pos)}
        </T>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs }}>
        <Icon name="rotate" size={14} color={c.textMuted} />
        <T v="label" color={c.textMuted}>
          Çevirmek için dokun
        </T>
      </View>
    </View>
  );

  // Denemeye ayrılmış sınavın cümlesi gizli (§7).
  const ctx = w ? visibleContext(w, (e) => app.isExamLocked(e)) : null;
  const back = w ? (
    <View style={{ gap: space.sm }}>
      <Row>
        <LevelBadge level={w.cefr} />
        {w.pos[0] ? <Chip label={posTr(w.pos.slice(0, 1))} /> : null}
      </Row>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm }}>
        <T v="word" style={{ flexShrink: 1 }}>
          {w.lemma}
        </T>
        <SpeakButton w={w} />
      </View>
      <PronLine w={w} />
      <View style={{ height: 1, backgroundColor: d.hairline, marginVertical: space.sm }} />
      <T v="title" style={{ fontSize: 24, lineHeight: 30 }}>
        {w.tr.join(', ')}
      </T>
      {w.def_en ? <T color={c.textMuted}>{w.def_en}</T> : null}
      {w.pattern || w.note ? <T v="label" color={c.textMuted}>{w.pattern ?? w.note}</T> : null}
      <VerbForms w={w} />
      {w.example_en ? (
        <View style={{ marginTop: space.sm, gap: space.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.xs }}>
            <View style={{ flex: 1 }}>
              <Highlighted text={w.example_en} lemma={w.lemma} />
            </View>
            <SpeakButton text={w.example_en} what="örnek cümleyi" />
          </View>
          {w.example_tr ? (
            <T v="label" color={c.textMuted}>
              {w.example_tr}
            </T>
          ) : null}
        </View>
      ) : null}
      {w.synonyms.length ? (
        <>
          <SectionTitle>Eş anlamlılar</SectionTitle>
          <Row>
            {w.synonyms.map((x) => (
              <Chip key={x} label={x} />
            ))}
          </Row>
        </>
      ) : null}
      {ctx ? <ExamContext exam={ctx.exam} text={ctx.text} lemma={w.lemma} /> : null}
    </View>
  ) : null;

  const ratingColors: Record<Rating, string> = { 1: c.wrong, 2: c.warning, 3: grad.hero.text, 4: c.correct };
  // Dar ekran ya da büyük yazıda derece düğmeleri 2×2'ye döner.
  const twoByTwo = fontScale >= 1.3 || width < 360;
  const ratingRow = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {([1, 2, 3, 4] as Rating[]).map((r) => {
        const label = (
          <>
            <T v="heading" color={ratingColors[r]}>
              {RATING_LABELS[r]}
            </T>
            <T v="label" color={r === 3 ? grad.hero.text : c.textMuted} style={{ opacity: r === 3 ? 0.85 : 1 }}>
              {previews[r]}
            </T>
          </>
        );
        const box = { minHeight: 64, borderRadius: 20, alignItems: 'center' as const, justifyContent: 'center' as const, paddingVertical: space.xs };
        return (
          <Pressable
            key={r}
            accessibilityRole="button"
            accessibilityLabel={`${RATING_LABELS[r]}, sonraki tekrar ${previews[r]}`}
            onPress={() => rate(r)}
            style={({ pressed }) => ({ flexBasis: twoByTwo ? '47%' : '22%', flexGrow: 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            {r === 3 ? (
              // "İyi" en sık seçilen derece: `hero` gradyan (§3)
              <Gradient name="hero" style={box}>
                {label}
              </Gradient>
            ) : (
              <View style={[box, { borderWidth: 1, borderColor: d.hairline, backgroundColor: d.cardTop }]}>{label}</View>
            )}
          </Pressable>
        );
      })}
    </View>
  );

  const card = (
    <FlipCard
      flipped={flipped}
      onFlip={() => setFlipped(true)}
      front={
        <Tile spot radiusOverride={30} padding={space.xl} style={{ flex: 1 }}>
          {front}
        </Tile>
      }
      back={
        <Tile radiusOverride={30} padding={0} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ padding: space.xl, flexGrow: 1 }}>{back}</ScrollView>
        </Tile>
      }
    />
  );

  const remaining = items.length - pos;
  const infoPanel =
    sc === 'expanded' && w ? (
      <View style={{ width: 340, gap: space.lg }}>
        <Surface style={{ gap: space.xs }}>
          <T v="heading">Oturum</T>
          <T color={c.textMuted}>Kalan kart: {remaining}</T>
          <T color={c.textMuted}>Bu kart: {isNew ? 'yeni' : `${state!.card.reps}. tekrar`}</T>
        </Surface>
        {flipped && w.family.length ? (
          <Surface>
            <SectionTitle>Kelime ailesi</SectionTitle>
            <Row>
              {w.family.map((f) => (
                <Chip key={f} label={f} />
              ))}
            </Row>
          </Surface>
        ) : null}
        {flipped && w.synonyms.length ? (
          <Surface>
            <SectionTitle>Eş anlamlılar</SectionTitle>
            <Row>
              {w.synonyms.map((f) => (
                <Chip key={f} label={f} />
              ))}
            </Row>
          </Surface>
        ) : null}
      </View>
    ) : null;

  const maxCard = sc === 'compact' ? undefined : sc === 'medium' ? 560 : layout.readingMaxWidth;
  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1, paddingHorizontal: gutter, gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <IconButton icon="close" label="Oturumu kapat" onPress={close} />
          <ProgressBar value={pos / items.length} />
          <T v="label" color={c.textMuted} style={{ minWidth: 56, textAlign: 'right' }}>
            {pos + 1} / {items.length}
          </T>
          <View>
            <XpPill label={extra ? 'ekstra tur' : `+${app.game().xp - startXp}`} />
            <XpFloat xp={lastXp.xp} id={lastXp.id} />
          </View>
        </View>
        <View style={{ flex: 1, flexDirection: 'row', gap: space.xl, justifyContent: 'center' }}>
          <View style={{ flex: 1, maxWidth: maxCard, gap: space.md, paddingBottom: space.md }}>
            {card}
            {flipped ? ratingRow : <Button title="Cevabı göster" kind="primary" onPress={() => setFlipped(true)} />}
          </View>
          {infoPanel}
        </View>
      </View>
    </SafeAreaView>
  );
}

export default withProfile(withArea('word', Study));
