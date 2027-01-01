import { Card, createEmptyCard, fsrs, generatorParameters, Grade, State } from 'ts-fsrs';
import type { AppEvent } from '../db/types';

export type Rating = 1 | 2 | 3 | 4;
export const RATING_LABELS: Record<Rating, string> = { 1: 'Tekrar', 2: 'Zor', 3: 'İyi', 4: 'Kolay' };

// Varsayılan FSRS parametreleri; bulanıklık kapalı ki olay günlüğünden yeniden hesap deterministik olsun.
const scheduler = fsrs(generatorParameters({ enable_fuzz: false }));

export interface CardState {
  card: Card;
  known: boolean;
  firstReviewTs?: number;
  lastReviewTs?: number;
}

export interface ReplayState {
  cards: Map<string, CardState>;
  /** Kullanıcının elle kartlara eklediği kelime id'leri (temel/öncelik dışı olsa da kuyruğa girer). */
  added: Set<string>;
  /** Kartlardan çıkarılan kelime id'leri. */
  removed: Set<string>;
}

export function review(state: CardState | undefined, rating: Rating, now: number): Card {
  const card = state?.card ?? createEmptyCard(new Date(now));
  return scheduler.next(card, new Date(now), rating as Grade).card;
}

export function emptyReplay(): ReplayState {
  return { cards: new Map(), added: new Set(), removed: new Set() };
}

/** Tek bir olayı duruma uygular (oturum sırasında artımlı güncelleme için de kullanılır). */
export function applyEvent(st: ReplayState, e: AppEvent): void {
  const p = e.payload as { card?: string; word?: string; rating?: number };
  switch (e.type) {
    case 'card_review': {
      if (!p.card || !p.rating) return;
      const prev = st.cards.get(p.card);
      st.cards.set(p.card, {
        card: review(prev, p.rating as Rating, e.ts),
        known: prev?.known ?? false,
        firstReviewTs: prev?.firstReviewTs ?? e.ts,
        lastReviewTs: e.ts,
      });
      return;
    }
    case 'card_known': {
      if (!p.card) return;
      const prev = st.cards.get(p.card);
      st.cards.set(p.card, { ...(prev ?? { card: createEmptyCard(new Date(e.ts)) }), known: true });
      return;
    }
    case 'card_added':
      if (p.word) {
        st.added.add(p.word);
        st.removed.delete(p.word);
      }
      return;
    case 'card_removed':
      if (p.word) {
        st.removed.add(p.word);
        st.added.delete(p.word);
      }
      return;
    default:
      return;
  }
}

/** Olay günlüğünden tüm kart durumlarını yeniden hesaplar. Olaylar ts sırasında olmalı. */
export function replay(events: AppEvent[]): ReplayState {
  const st = emptyReplay();
  const sorted = [...events].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1));
  for (const e of sorted) applyEvent(st, e);
  return st;
}

export function formatInterval(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `${min} dk`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} sa`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} g`;
  if (d < 365) return `${Math.round(d / 30)} ay`;
  return `${Math.round(d / 365)} yıl`;
}

export function previewIntervals(state: CardState | undefined, now: number): Record<Rating, string> {
  const out = {} as Record<Rating, string>;
  for (const r of [1, 2, 3, 4] as Rating[]) out[r] = formatInterval(review(state, r, now).due.getTime() - now);
  return out;
}

/** Öğrenilmiş sayılır: "biliyorum" işaretli ya da FSRS'de tekrar (Review) aşamasında. */
export function isLearned(s: CardState | undefined): boolean {
  return !!s && (s.known || s.card.state === State.Review);
}
