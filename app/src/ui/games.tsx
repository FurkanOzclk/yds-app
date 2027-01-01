/**
 * Mini oyun ekranları (H18 §7.4, taslaklar game-*.html): ortak başlık, 4 oyun ve oyun sonu.
 * Mantık lib/games.ts'te; burada yalnızca etkileşim. Renk: her oyun kendi `gameMode` ailesi.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { playWord, stopAudio } from '../audio/player';
import type { SlimWord } from '../content/types';
import {
  GameId,
  GAME_TITLES,
  LETTER_HINT_COST,
  LISTEN_POINTS,
  ListenItem,
  makeLetters,
  makeListen,
  makeMatch,
  makeSpeed,
  MatchPair,
  scoreLetter,
  scoreMatch,
  scoreSpeed,
  SPEED_SECONDS,
  speedMultiplier,
} from '../lib/games';
import { useApp } from '../state/app';
import { alpha, FamilyColor, layout, space, useLayout, useTheme } from '../theme';
import { gameMode, GAME_ICON } from './fun';
import { Confetti, feedback } from './game';
import { Icon, IconName } from './Icon';
import { Button, Chip, GradientText, IconBadge, IconButton, ProgressBar, ProgressRing, Screen, T, Tile } from './kit';
import { PressableScale, Stagger, useCountUp, useShake } from './motion';
import { Yay } from './Yay';

export interface RoundResult {
  score: number;
  correct: number;
  total: number;
  wrong: string[];
  maxCombo: number;
  ms: number;
  /** Oyuna özgü ikinci istatistik (oyun sonu ortadaki karo). */
  stat: { icon: IconName; value: string; label: string };
}

const useFam = (g: GameId): FamilyColor => useTheme().mode[gameMode(g)];

/** Üstte oyun renginde yumuşak ışıltı (ekran zemini). */
function TopGlow({ fam }: { fam: FamilyColor }) {
  const { dark } = useTheme();
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[alpha(fam.solid, dark ? 0.24 : 0.16), alpha(fam.solid, 0)]}
      style={{ position: 'absolute', left: 0, right: 0, top: -60, height: 440 }}
    />
  );
}

/** Ortak başlık: kapat · oyun rozeti + adı · sağda sayaç · altında oyun renginde ilerleme. */
export function GameHeader({ game, right, progress }: { game: GameId; right: string; progress: number }) {
  const { c } = useTheme();
  const fam = useFam(game);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xl }}>
      <IconButton icon="close" label="Oyundan çık" onPress={() => (router.canGoBack() ? router.back() : router.replace('/games'))} />
      <View style={{ flex: 1, gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <IconBadge icon={GAME_ICON[game]} fam={fam} size={32} />
          <T v="body" style={{ flex: 1, fontWeight: '600' }}>
            {GAME_TITLES[game]}
          </T>
          <T v="label" color={c.textMuted} style={{ fontVariant: ['tabular-nums'] }}>
            {right}
          </T>
        </View>
        <ProgressBar value={progress} colors={fam.gradient} />
      </View>
    </View>
  );
}

function Shell({ game, children }: { game: GameId; children: ReactNode }) {
  const fam = useFam(game);
  return (
    <Screen maxWidth={layout.readingMaxWidth} backdrop={<TopGlow fam={fam} />}>
      {children}
    </Screen>
  );
}

function StatChip({ icon, text, color }: { icon: IconName; text: string; color: string }) {
  const { d } = useTheme();
  return (
    <View style={{ minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md, borderRadius: 999, borderWidth: 1, borderColor: d.hairline, backgroundColor: alpha(color, 0.08) }}>
      <Icon name={icon} size={15} color={color} />
      <T v="label" color={color} style={{ fontVariant: ['tabular-nums'] }}>
        {text}
      </T>
    </View>
  );
}

const fmtTime = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function useClock(running: boolean) {
  const start = useRef(Date.now());
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);
  return { elapsed: now - start.current, start };
}

// ——— Eşleştir ———
type Tap = { side: 'en' | 'tr'; id: string };

function MatchCell({ label, state, onPress, fam, shakeKey }: { label: string; state: 'idle' | 'sel' | 'done' | 'bad'; onPress: () => void; fam: FamilyColor; shakeKey: number }) {
  const { c, d } = useTheme();
  const { shake, style } = useShake();
  useEffect(() => {
    if (state === 'bad') shake();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shakeKey]);
  const border = state === 'sel' ? fam.solid : state === 'done' ? alpha(c.correct, 0.35) : state === 'bad' ? c.wrong : d.hairline;
  return (
    <Animated.View style={[{ flex: 1 }, style]}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: state === 'sel', disabled: state === 'done' }}
        disabled={state === 'done'}
        onPress={onPress}
        style={{
          minHeight: 56,
          borderRadius: 18,
          borderWidth: state === 'sel' || state === 'bad' ? 2 : 1,
          borderColor: border,
          backgroundColor: state === 'bad' ? alpha(c.wrong, 0.1) : state === 'sel' ? alpha(fam.solid, 0.1) : alpha(c.text, 0.04),
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: space.sm,
          opacity: state === 'done' ? 0.45 : 1,
        }}>
        <T v="body" color={state === 'done' ? c.textMuted : c.text} style={{ fontWeight: '600', textAlign: 'center', alignSelf: 'stretch' }} numberOfLines={2}>
          {label}
        </T>
      </PressableScale>
    </Animated.View>
  );
}

export function MatchGame({ pool, onEnd }: { pool: SlimWord[]; onEnd: (r: RoundResult) => void }) {
  const app = useApp();
  const { c } = useTheme();
  const fam = useFam('match');
  const rounds = useMemo(() => makeMatch(pool), [pool]);
  const [r, setR] = useState(0);
  const [sel, setSel] = useState<Tap | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [bad, setBad] = useState<Tap[]>([]);
  const [shakeKey, setShakeKey] = useState(0);
  const [combo, setCombo] = useState(0);
  const st = useRef({ mistakes: 0, maxCombo: 0, wrong: new Set<string>(), firstTry: 0 });
  const { elapsed } = useClock(true);
  const round: MatchPair[] = rounds[r] ?? [];
  const order = useMemo(() => {
    const sh = <X,>(a: X[]) => [...a].sort(() => Math.random() - 0.5);
    return { en: sh(round), tr: sh(round) };
  }, [round]);

  const tap = (t: Tap) => {
    if (!sel || sel.side === t.side) return setSel(t);
    const [en, tr] = sel.side === 'en' ? [sel.id, t.id] : [t.id, sel.id];
    setSel(null);
    if (en === tr) {
      feedback('correct', app.settings);
      const nc = combo + 1;
      setCombo(nc);
      st.current.maxCombo = Math.max(st.current.maxCombo, nc);
      if (!st.current.wrong.has(en)) st.current.firstTry++;
      const nd = new Set(done).add(en);
      setDone(nd);
      if (nd.size === round.length) {
        setTimeout(() => {
          if (r + 1 < rounds.length) {
            setR(r + 1);
            setDone(new Set());
          } else {
            const ms = elapsed;
            const pairs = rounds.length * round.length;
            onEnd({
              score: scoreMatch({ pairs, mistakes: st.current.mistakes, ms }),
              correct: st.current.firstTry,
              total: pairs,
              wrong: [...st.current.wrong],
              maxCombo: st.current.maxCombo,
              ms,
              stat: { icon: 'flame', value: String(st.current.maxCombo), label: 'en iyi kombo' },
            });
          }
        }, 350);
      }
    } else {
      feedback('wrong', app.settings);
      st.current.mistakes++;
      st.current.wrong.add(en);
      setCombo(0);
      setBad([{ side: 'en', id: en }, { side: 'tr', id: tr }]);
      setShakeKey((k) => k + 1);
      setTimeout(() => setBad([]), 400);
    }
  };
  const state = (side: 'en' | 'tr', id: string) =>
    done.has(id) ? 'done' : bad.some((b) => b.side === side && b.id === id) ? 'bad' : sel?.side === side && sel.id === id ? 'sel' : 'idle';

  if (!rounds.length) return <NotEnough />;
  return (
    <Shell game="match">
      <GameHeader game="match" right={`Tur ${r + 1} / ${rounds.length}`} progress={(r * round.length + done.size) / (rounds.length * round.length)} />
      <View style={{ alignItems: 'center', gap: space.sm, marginBottom: space.xl }}>
        <IconBadge icon="grid" fam={fam} size={52} />
        <T v="title">Eşleştir</T>
        <T v="body" color={c.textMuted}>
          İngilizceyi anlamıyla buluştur.
        </T>
      </View>
      <View style={{ gap: space.md }}>
        {order.en.map((p, i) => (
          <Stagger key={`${r}-${p.id}`} i={i} style={{ flexDirection: 'row', gap: space.md }}>
            <MatchCell label={p.en} state={state('en', p.id)} onPress={() => tap({ side: 'en', id: p.id })} fam={fam} shakeKey={shakeKey} />
            <MatchCell label={order.tr[i].tr} state={state('tr', order.tr[i].id)} onPress={() => tap({ side: 'tr', id: order.tr[i].id })} fam={fam} shakeKey={shakeKey} />
          </Stagger>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: space.sm, marginTop: space.xl }}>
        <StatChip icon="timer" text={fmtTime(elapsed)} color={c.text} />
        <StatChip icon="flame" text={`${combo} kombo`} color={c.streak} />
      </View>
    </Shell>
  );
}

// ——— Hız turu ———
export function SpeedGame({ pool, all, onEnd }: { pool: SlimWord[]; all: SlimWord[]; onEnd: (r: RoundResult) => void }) {
  const app = useApp();
  const { c } = useTheme();
  const fam = useFam('speed');
  const items = useMemo(() => makeSpeed(pool, all, 80), [pool, all]);
  const [i, setI] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [flash, setFlash] = useState<null | boolean>(null);
  const ended = useRef(false);
  const { elapsed } = useClock(true);
  const left = Math.max(0, SPEED_SECONDS * 1000 - elapsed);
  const sc = scoreSpeed(results);
  let streak = 0;
  for (let k = results.length - 1; k >= 0 && results[k]; k--) streak++;

  const finish = (res: boolean[]) => {
    if (ended.current) return;
    ended.current = true;
    const s = scoreSpeed(res);
    const wrong = res.map((ok, k) => (ok ? null : items[k].id)).filter((x): x is string => !!x);
    onEnd({ score: s.score, correct: s.correct, total: res.length, wrong: [...new Set(wrong)], maxCombo: s.maxStreak, ms: SPEED_SECONDS * 1000, stat: { icon: 'zap', value: String(s.maxStreak), label: 'en uzun seri' } });
  };
  useEffect(() => {
    if (left <= 0) finish(results);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  const answer = (v: boolean) => {
    if (ended.current || !items[i]) return;
    const ok = items[i].truth === v;
    feedback(ok ? 'correct' : 'wrong', app.settings);
    const res = [...results, ok];
    setResults(res);
    setFlash(ok);
    setTimeout(() => setFlash(null), 180);
    if (i + 1 >= items.length) finish(res);
    else setI(i + 1);
  };
  const it = items[i];
  if (!items.length) return <NotEnough />;
  return (
    <Shell game="speed">
      <GameHeader game="speed" right="60 saniye" progress={elapsed / (SPEED_SECONDS * 1000)} />
      <View style={{ alignItems: 'center', marginBottom: space.xl }}>
        <ProgressRing size={150} stroke={10} value={left / (SPEED_SECONDS * 1000)} colors={fam.gradient} label={`${Math.ceil(left / 1000)} saniye kaldı`}>
          <View style={{ alignItems: 'center' }}>
            <T v="numeralL" style={{ fontSize: 44, lineHeight: 50, fontVariant: ['tabular-nums'] }}>
              {Math.ceil(left / 1000)}
            </T>
            <T v="caption">saniye</T>
          </View>
        </ProgressRing>
      </View>
      {it ? (
        <Tile glow={fam.solid} style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xl, ...(flash === null ? null : { borderColor: flash ? c.correct : c.wrong }) }}>
          <T v="word" style={{ fontSize: 34, lineHeight: 40, textAlign: 'center' }}>
            {it.en}
          </T>
          <T v="label" color={c.textMuted}>
            anlamı
          </T>
          <T v="title" style={{ textAlign: 'center' }}>
            {it.shown}
          </T>
        </Tile>
      ) : null}
      <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.lg }}>
        {[false, true].map((v) => (
          <PressableScale
            key={String(v)}
            accessibilityRole="button"
            accessibilityLabel={v ? 'Doğru' : 'Yanlış'}
            onPress={() => answer(v)}
            style={{ flex: 1, minHeight: 72, borderRadius: 24, borderWidth: 1.5, borderColor: alpha(v ? c.correct : c.wrong, 0.6), backgroundColor: alpha(v ? c.correct : c.wrong, 0.1), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm }}>
            <Icon name={v ? 'check' : 'close'} size={24} color={v ? c.correct : c.wrong} />
            <T v="title" color={v ? c.correct : c.wrong}>
              {v ? 'Doğru' : 'Yanlış'}
            </T>
          </PressableScale>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: space.sm, marginTop: space.xl }}>
        <StatChip icon="zap" text={`x${speedMultiplier(streak + 1)} çarpan`} color={fam.text} />
        <StatChip icon="flame" text={`${streak} seri`} color={c.streak} />
        <StatChip icon="sparkles" text={`${sc.score} puan`} color={c.xpText} />
      </View>
    </Shell>
  );
}

// ——— Harf avı ———
function LetterKey({ ch, used, onPress }: { ch: string; used: boolean; onPress: () => void }) {
  const { c, d } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Harf ${ch}`}
      disabled={used}
      onPress={onPress}
      style={{ width: 56, height: 56, borderRadius: 16, borderWidth: 1, borderColor: d.hairline, backgroundColor: used ? alpha(c.text, 0.02) : alpha(c.text, 0.06), alignItems: 'center', justifyContent: 'center' }}>
      <T v="title" color={used ? alpha(c.text, 0.25) : c.text}>
        {ch.toUpperCase()}
      </T>
    </PressableScale>
  );
}

export function LettersGame({ pool, onEnd }: { pool: SlimWord[]; onEnd: (r: RoundResult) => void }) {
  const app = useApp();
  const { c, d } = useTheme();
  const fam = useFam('letters');
  const items = useMemo(() => makeLetters(pool), [pool]);
  const byId = useMemo(() => new Map(pool.map((w) => [w.id, w])), [pool]);
  const [i, setI] = useState(0);
  const [letters, setLetters] = useState<string[]>(items[0]?.letters ?? []);
  const [picked, setPicked] = useState<number[]>([]);
  const [hints, setHints] = useState(0);
  const [state, setState] = useState<'play' | 'ok' | 'bad'>('play');
  const st = useRef({ score: 0, correct: 0, hints: 0, wrong: [] as string[] });
  const { shake, style } = useShake();
  const { elapsed } = useClock(true);
  const it = items[i];

  const next = () => {
    if (i + 1 >= items.length) {
      onEnd({ score: st.current.score, correct: st.current.correct, total: items.length, wrong: st.current.wrong, maxCombo: 0, ms: elapsed, stat: { icon: 'bulb', value: String(st.current.hints), label: 'ipucu' } });
      return;
    }
    setI(i + 1);
    setLetters(items[i + 1].letters);
    setPicked([]);
    setHints(0);
    setState('play');
  };
  const check = (p: number[]) => {
    const word = p.map((k) => letters[k]).join('');
    if (word === it.answer) {
      feedback('correct', app.settings);
      st.current.score += scoreLetter(it.answer.length, hints);
      if (hints === 0) st.current.correct++;
      setState('ok');
      setTimeout(next, 650);
    } else {
      feedback('wrong', app.settings);
      setState('bad');
      shake();
      setTimeout(() => {
        setPicked([]);
        setState('play');
      }, 500);
    }
  };
  const press = (k: number) => {
    if (state !== 'play') return;
    const p = [...picked, k];
    setPicked(p);
    if (p.length === it.answer.length) check(p);
  };
  const hint = () => {
    if (state !== 'play') return;
    // Doğru ön ek kalır, sıradaki doğru harf eklenir.
    let keep = 0;
    while (keep < picked.length && letters[picked[keep]] === it.answer[keep]) keep++;
    const base = picked.slice(0, keep);
    const need = it.answer[base.length];
    const k = letters.findIndex((ch, idx) => ch === need && !base.includes(idx));
    if (k < 0) return;
    setHints(hints + 1);
    st.current.hints++;
    if (hints === 0 && !st.current.wrong.includes(it.id)) st.current.wrong.push(it.id);
    const p = [...base, k];
    setPicked(p);
    if (p.length === it.answer.length) check(p);
  };
  const skip = () => {
    if (!st.current.wrong.includes(it.id)) st.current.wrong.push(it.id);
    next();
  };
  if (!it) return <NotEnough />;
  const w = byId.get(it.id);
  const kind = w?.kind === 'linker' ? 'bağlaç' : w?.kind === 'phrase' ? 'kalıp' : 'kelime';
  return (
    <Shell game="letters">
      <GameHeader game="letters" right={`${i + 1} / ${items.length}`} progress={i / items.length} />
      <View style={{ alignItems: 'center', gap: space.sm, marginTop: space.xl }}>
        <T v="caption">Türkçesi</T>
        <T v="title" style={{ textAlign: 'center', fontSize: 26, lineHeight: 32 }}>
          {it.tr}
        </T>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {w?.cefr ? <Chip label={w.cefr} /> : null}
          <Chip label={`${kind} · ${it.answer.length} harf`} />
        </View>
      </View>
      <Animated.View style={[{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 8, marginVertical: space.xl }, style]}>
        {it.answer.split('').map((_, k) => {
          const ch = picked[k] !== undefined ? letters[picked[k]] : '';
          const cur = k === picked.length && state === 'play';
          const col = state === 'ok' ? c.correct : state === 'bad' ? c.wrong : cur ? fam.solid : d.hairline;
          return (
            <View key={k} style={{ width: 40, height: 50, borderRadius: 12, borderWidth: cur || state !== 'play' ? 2 : 1, borderColor: col, backgroundColor: ch ? alpha(c.text, 0.06) : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              <T v="title">{ch.toUpperCase()}</T>
            </View>
          );
        })}
      </Animated.View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.md, marginBottom: space.xl }}>
        {letters.map((ch, k) => (
          <LetterKey key={k} ch={ch} used={picked.includes(k)} onPress={() => press(k)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <Button kind="ghost" icon="bulb" title={`İpucu  −${LETTER_HINT_COST} puan`} onPress={hint} style={{ flex: 1 }} />
        <IconButton icon="backspace" label="Son harfi sil" onPress={() => state === 'play' && setPicked(picked.slice(0, -1))} />
        <IconButton icon="refresh" label="Harfleri karıştır" onPress={() => state === 'play' && (setLetters([...letters].sort(() => Math.random() - 0.5)), setPicked([]))} />
      </View>
      <Pressable accessibilityRole="button" onPress={skip} style={{ alignSelf: 'center', padding: space.md, marginTop: space.sm }}>
        <T v="label" color={c.textMuted}>
          Bu kelimeyi geç
        </T>
      </Pressable>
    </Shell>
  );
}

// ——— Dinle ve seç ———
export function ListenGame({ pool, all, onEnd }: { pool: SlimWord[]; all: SlimWord[]; onEnd: (r: RoundResult) => void }) {
  const app = useApp();
  const { c, d } = useTheme();
  const fam = useFam('listen');
  const items: ListenItem[] = useMemo(() => makeListen(pool, all), [pool, all]);
  const byId = useMemo(() => new Map(all.map((w) => [w.id, w])), [all]);
  const [i, setI] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const st = useRef({ correct: 0, wrong: [] as string[], slow: 0 });
  const { elapsed } = useClock(true);
  const it = items[i];
  const play = (slow = false) => {
    const w = it && byId.get(it.id);
    if (w) playWord(app.settings, w, slow);
  };
  useEffect(() => {
    const t = setTimeout(() => play(), 250);
    return () => {
      clearTimeout(t);
      stopAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);
  const confirm = () => {
    if (!sel || !it) return;
    const ok = sel === it.answer;
    feedback(ok ? 'correct' : 'wrong', app.settings);
    if (ok) st.current.correct++;
    else st.current.wrong.push(it.id);
    setShown(true);
  };
  const next = () => {
    if (i + 1 >= items.length) {
      const s = st.current;
      onEnd({ score: s.correct * LISTEN_POINTS, correct: s.correct, total: items.length, wrong: s.wrong, maxCombo: 0, ms: elapsed, stat: { icon: 'turtle', value: String(s.slow), label: 'yavaş dinleme' } });
      return;
    }
    setI(i + 1);
    setSel(null);
    setShown(false);
  };
  if (!it) return <NotEnough />;
  const ok = sel === it.answer;
  return (
    <Shell game="listen">
      <GameHeader game="listen" right={`${i + 1} / ${items.length}`} progress={i / items.length} />
      <View style={{ alignItems: 'center', gap: space.lg, marginTop: space.lg }}>
        <ProgressRing size={176} stroke={6} value={(i + 1) / items.length} colors={fam.gradient} label="Dinle">
          <PressableScale accessibilityRole="button" accessibilityLabel="Kelimeyi dinle" onPress={() => play()} style={{ width: 140, height: 140, borderRadius: 70, overflow: 'hidden' }}>
            <LinearGradient colors={fam.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="speaker" size={56} color={fam.onSolid} strokeWidth={2} />
            </LinearGradient>
          </PressableScale>
        </ProgressRing>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Chip label="Tekrar dinle" icon="refresh" onPress={() => play()} />
          <Chip
            label="Yavaş"
            icon="turtle"
            onPress={() => {
              st.current.slow++;
              play(true);
            }}
          />
        </View>
        <T v="body" color={c.textMuted}>
          Duyduğun kelime hangisi?
        </T>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.lg }}>
        {it.options.map((o) => {
          const isAns = o === it.answer;
          const border = shown ? (isAns ? c.correct : o === sel ? c.wrong : d.hairline) : o === sel ? fam.solid : d.hairline;
          return (
            <PressableScale
              key={o}
              accessibilityRole="button"
              accessibilityState={{ selected: o === sel }}
              accessibilityLabel={o}
              disabled={shown}
              onPress={() => setSel(o)}
              style={{ flexBasis: '47%', flexGrow: 1, minHeight: 64, borderRadius: 20, borderWidth: o === sel || (shown && isAns) ? 2 : 1, borderColor: border, backgroundColor: o === sel && !shown ? alpha(fam.solid, 0.1) : alpha(c.text, 0.04), alignItems: 'center', justifyContent: 'center', padding: space.sm }}>
              <T v="heading" style={{ textAlign: 'center' }}>
                {o}
              </T>
            </PressableScale>
          );
        })}
      </View>
      {shown ? (
        <T v="body" color={ok ? c.correct : c.textMuted} style={{ textAlign: 'center', marginTop: space.lg }}>
          {ok ? 'Tam isabet.' : `Yakındı. Doğrusu "${it.answer}". Kaplumbağayla yavaşlatabilirsin.`}
        </T>
      ) : null}
      <View style={{ marginTop: space.lg }}>
        {shown ? <Button title={i + 1 >= items.length ? 'Sonucu gör' : 'Devam'} onPress={next} /> : <Button title="Cevabı onayla" disabled={!sel} onPress={confirm} />}
      </View>
    </Shell>
  );
}

function NotEnough() {
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: space.lg, marginTop: space.xxxl }}>
        <Yay mood="thinking" size={96} />
        <T v="title" style={{ textAlign: 'center' }}>
          Biraz daha kelime lazım
        </T>
        <T v="body" style={{ textAlign: 'center' }}>
          Birkaç kart çalışınca oyunlar açılır. Bir tur yapalım mı?
        </T>
        <Button title="Kartlara git" onPress={() => router.replace('/study')} />
      </View>
    </Screen>
  );
}

// ——— Oyun sonu ———
export function GameEnd({ game, r, xp, xpToday, prevRecord, struggled, onAgain }: { game: GameId; r: RoundResult; xp: number; xpToday: number; prevRecord?: number; struggled: string[]; onAgain: () => void }) {
  const { c, area } = useTheme();
  const fam = useFam(game);
  const { sc } = useLayout();
  const isRecord = prevRecord === undefined ? r.score > 0 : r.score > prevRecord;
  const shown = useCountUp(r.score, 900);
  const recordLine = isRecord ? (prevRecord !== undefined ? `Yeni rekor · eskisi ${prevRecord}` : 'İlk rekorun') : prevRecord !== undefined ? `${prevRecord - r.score + 1} puan kaldı. Bir tur daha?` : '';
  const app = useApp();
  useEffect(() => {
    feedback(isRecord ? 'success' : 'tap', app.settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tiles: { icon: IconName; fam: FamilyColor; value: string; label: string }[] = [
    { icon: 'check', fam: area.reading, value: String(r.correct), label: 'doğru' },
    { icon: r.stat.icon, fam, value: r.stat.value, label: r.stat.label },
    { icon: 'sparkles', fam: area.progress, value: `+${xp}`, label: `XP · ${xpToday}/60` },
  ];
  return (
    <Screen
      maxWidth={layout.readingMaxWidth}
      backdrop={
        <>
          <TopGlow fam={fam} />
          {isRecord ? <Confetti /> : null}
        </>
      }>
        <View style={{ alignItems: 'center', gap: space.sm, marginTop: space.xl }}>
          <Yay mood={isRecord ? 'proud' : 'happy'} size={sc === 'compact' ? 112 : 120} bounce={r.score} />
          <T v="caption" style={{ marginTop: space.md }}>
            {GAME_TITLES[game]} bitti
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
            <GradientText text={String(shown)} colors={fam.gradient} />
            <T v="title" color={c.textMuted} style={{ marginBottom: space.md }}>
              puan
            </T>
          </View>
          {recordLine ? <Chip label={recordLine} icon={isRecord ? 'trophy' : 'target'} iconColor={isRecord ? area.progress.text : undefined} /> : null}
        </View>
        <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.xl }}>
          {tiles.map((t, k) => (
            <Stagger key={k} i={k} style={{ flex: 1 }}>
              <Tile style={{ gap: space.sm, flex: 1 }}>
                <IconBadge icon={t.icon} fam={t.fam} size={40} />
                <T v="numeralL" style={{ fontSize: 28, lineHeight: 34, fontVariant: ['tabular-nums'] }}>
                  {t.value}
                </T>
                <T v="label" color={c.textMuted}>
                  {t.label}
                </T>
              </Tile>
            </Stagger>
          ))}
        </View>
        {struggled.length ? (
          <Tile style={{ gap: space.sm, marginTop: space.md }}>
            <T v="caption">Zorlandıkların</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {struggled.slice(0, 8).map((s) => (
                <Chip key={s} label={s} />
              ))}
            </View>
            <T v="label" color={c.textMuted}>
              Sonraki oyunlarda öne çıkacaklar.
            </T>
          </Tile>
        ) : null}
        <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.xl }}>
          <Button kind="accent" icon="rotate" title="Bir daha" onPress={onAgain} style={{ flex: 1 }} />
          <Button kind="ghost" title="Başka oyun" onPress={() => router.replace('/games')} style={{ flex: 1 }} />
        </View>
    </Screen>
  );
}
