import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { GameId, GAME_IDS, gameXpToday } from '../../lib/games';
import { studyDay } from '../../lib/dates';
import { useApp } from '../../state/app';
import { AreaProvider } from '../../theme';
import { gameMode } from '../../ui/fun';
import { GameEnd, LettersGame, ListenGame, MatchGame, RoundResult, SpeedGame } from '../../ui/games';
import { withProfile } from '../../ui/withProfile';

/** Tek oyun: oyna → kaydet (`recordGame`, günlük 60 XP tavanı) → oyun sonu. "Bir daha" yeni tur. */
function GameScreen() {
  const app = useApp();
  const params = useLocalSearchParams<{ id: string }>();
  const game = ((GAME_IDS as readonly string[]).includes(params.id ?? '') ? params.id : 'match') as GameId;
  const [run, setRun] = useState(0);
  const [end, setEnd] = useState<{ r: RoundResult; xp: number; xpToday: number; prev?: number; struggled: string[] } | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pool = useMemo(() => app.gamePool(), [run]);
  const all = useMemo(() => app.words.filter((w) => w.tr.length > 0), [app]);
  const lemma = useMemo(() => new Map(app.entries.map((w) => [w.id, w.lemma])), [app]);

  const onEnd = async (r: RoundResult) => {
    const prev = app.progress().records.games[game];
    const res = await app.recordGame({ game, score: r.score, correct: r.correct, total: r.total, wrong: r.wrong, maxCombo: r.maxCombo, ms: r.ms });
    setEnd({ r, xp: res.xp, xpToday: gameXpToday(app.events, studyDay(Date.now())), prev, struggled: r.wrong.map((id) => lemma.get(id) ?? id) });
  };
  const again = () => {
    setEnd(null);
    setRun(run + 1);
  };

  return (
    <AreaProvider area="game" mode={gameMode(game)}>
      {end ? (
        <GameEnd game={game} r={end.r} xp={end.xp} xpToday={end.xpToday} prevRecord={end.prev} struggled={end.struggled} onAgain={again} />
      ) : game === 'match' ? (
        <MatchGame key={run} pool={pool} onEnd={onEnd} />
      ) : game === 'speed' ? (
        <SpeedGame key={run} pool={pool} all={all} onEnd={onEnd} />
      ) : game === 'letters' ? (
        <LettersGame key={run} pool={pool} onEnd={onEnd} />
      ) : (
        <ListenGame key={run} pool={pool} all={all} onEnd={onEnd} />
      )}
    </AreaProvider>
  );
}

export default withProfile(GameScreen);
