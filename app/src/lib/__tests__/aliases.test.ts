import type { AppEvent } from '../../db/types';
import { aliasMap, remapEvents } from '../aliases';

const ev = (type: AppEvent['type'], payload: Record<string, unknown>): AppEvent => ({ id: type, device_id: 'd', ts: 1, type, payload });

it('alias eşlemesi: kart anahtarı ve kelime alanı; kalıp/bağlaç ve bilinmeyenler dokunulmaz; idempotent', () => {
  const m = aliasMap([{ id: 'suppress', aliases: ['supresse'] }, { id: 'x' }]);
  const evs = [ev('card_review', { card: 'word:supresse:tr_en', rating: 3 }), ev('quiz_answer', { word: 'supresse', correct: true }), ev('card_review', { card: 'phrase:supresse:en_tr' }), ev('card_known', { card: 'word:vetro:en_tr' }), ev('day_complete', { day: 'x' })];
  const out = remapEvents(evs, m);
  expect(out[0].payload.card).toBe('word:suppress:tr_en');
  expect(out[1].payload.word).toBe('suppress');
  expect(out[2]).toBe(evs[2]);
  expect(out[3]).toBe(evs[3]);
  expect(out[4]).toBe(evs[4]);
  expect(remapEvents(out, m)).toEqual(out);
});
