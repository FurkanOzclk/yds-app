import { intervalSlots, planIntervalReminders, profileBudget, TOTAL_NOTIFICATION_BUDGET } from '../reminders';

const NOW = new Date(2026, 11, 2, 10, 0).getTime(); // Çarşamba 10:00 (expo weekday 4)
const base = {
  profileId: 'p1',
  name: 'Furkan',
  start: '09:00',
  end: '19:00',
  everyMin: 45,
  days: [1, 2, 3, 4, 5, 6, 7],
  todayGoalMet: false,
  now: NOW,
  budget: 60,
  info: { due: 12, xpLeft: 40, wordOfDay: (_day: string) => 'albeit' },
};

describe('gün içi aralıklı hatırlatıcılar', () => {
  it('09:00–19:00, 45 dk → günde 14 bildirim', () => {
    const s = intervalSlots('09:00', '19:00', 45);
    expect(s).toHaveLength(14);
    expect(s[0]).toBe('09:00');
    expect(s[13]).toBe('18:45');
    expect(intervalSlots('09:00', '10:00', 30)).toEqual(['09:00', '09:30', '10:00']);
    expect(intervalSlots('19:00', '09:00', 45)).toEqual([]);
  });

  it('bütçe aşılmaz; geçmiş saatler planlanmaz; yedek haftalık tekrar başlangıç saatinde', () => {
    const p = planIntervalReminders(base);
    expect(p.oneShots.length + p.weekly.length).toBeLessThanOrEqual(60);
    expect(p.weekly).toHaveLength(7);
    expect(p.weekly.every((w) => w.hour === 9 && w.minute === 0)).toBe(true);
    expect(p.oneShots.every((o) => o.at > NOW)).toBe(true);
    // başlangıç saati yedekte; tek seferlikler o saati tekrar etmez (çift bildirim yok)
    expect(p.oneShots.some((o) => new Date(o.at).getHours() === 9 && new Date(o.at).getMinutes() === 0)).toBe(false);
    // bugün 10:00'dan sonraki ilk aralık 10:30
    expect(new Date(p.oneShots[0].at).getHours()).toBe(10);
    expect(new Date(p.oneShots[0].at).getMinutes()).toBe(30);
    expect(new Set([...p.oneShots, ...p.weekly].map((x) => x.id)).size).toBe(p.oneShots.length + p.weekly.length);
  });

  it('hedefe ulaşılınca bugünün kalanları gelmez; yarın devam eder', () => {
    const p = planIntervalReminders({ ...base, todayGoalMet: true });
    const today = new Date(NOW).getDate();
    expect(p.oneShots.some((o) => new Date(o.at).getDate() === today)).toBe(false);
    expect(p.oneShots.length).toBeGreaterThan(0);
  });

  it('yalnızca seçili günler', () => {
    const p = planIntervalReminders({ ...base, days: [2] }); // Pazartesi
    expect(p.weekly.map((w) => w.weekday)).toEqual([2]);
    expect(p.oneShots.every((o) => new Date(o.at).getDay() === 1)).toBe(true);
  });

  it('metinler dönüşümlü, kısa ve davetkâr; "hedef tamam" demez; dokununca ilgili ekran', () => {
    const p = planIntervalReminders(base);
    const bodies = p.oneShots.map((o) => o.body);
    expect(new Set(bodies).size).toBeGreaterThan(3);
    for (let i = 1; i < bodies.length; i++) expect(bodies[i]).not.toBe(bodies[i - 1]);
    expect(bodies.every((b) => b.length <= 70)).toBe(true);
    expect([...bodies, ...p.weekly.map((w) => w.body)].some((b) => /tamam/i.test(b))).toBe(false);
    expect(bodies.some((b) => b.includes('12 kart'))).toBe(true);
    expect(bodies.some((b) => b.includes('albeit'))).toBe(true);
    expect(p.oneShots.every((o) => ['/study', '/today', '/quiz?source=mini', '/questions'].includes(o.url))).toBe(true);
    expect(p.oneShots[0].title).toContain('Furkan');
  });

  it('birden çok profilde toplam sınır paylaştırılır', () => {
    expect(profileBudget(1)).toBe(TOTAL_NOTIFICATION_BUDGET);
    expect(profileBudget(3)).toBe(Math.floor(TOTAL_NOTIFICATION_BUDGET / 3));
    const p = planIntervalReminders({ ...base, budget: profileBudget(3) });
    expect(p.oneShots.length + p.weekly.length).toBeLessThanOrEqual(20);
  });
});

describe('gün içinde öğrenilen kelimeler bildirimlerde', () => {
  const learned = [
    { ref: 'mitigate', lemma: 'mitigate', tr: 'hafifletmek', day: '2026-12-02' },
    { ref: 'phrase:in-terms-of', lemma: 'in terms of', tr: 'açısından', day: '2026-12-02' },
    { ref: 'deter', lemma: 'deter', tr: 'caydırmak', day: '2026-12-01' },
  ];
  it('bildirimlerin çoğu öğrenilen kelimeler; farklı kelimeler dönüşümlü; dokununca kelime sayfası', () => {
    const p = planIntervalReminders({ ...base, info: { ...base.info, learned } });
    const today = p.oneShots.filter((o) => new Date(o.at).getDate() === 2);
    const wordMsgs = today.filter((o) => o.url.startsWith('/word/'));
    expect(wordMsgs.length).toBeGreaterThanOrEqual(Math.floor((today.length * 2) / 3));
    expect(wordMsgs[0].body).toBe('Bugün öğrendin: mitigate = hafifletmek');
    expect(wordMsgs[0].url).toBe('/word/mitigate');
    expect(wordMsgs[1].url).toBe('/word/phrase%3Ain-terms-of');
    expect(new Set(wordMsgs.slice(0, 3).map((o) => o.body)).size).toBe(3);
    expect(wordMsgs.some((o) => o.body.startsWith('Dün öğrendin: deter'))).toBe(true);
  });
  it('ertesi günün bildirimlerinde bugünkü kelimeler "Dün öğrendin" olarak tekrarlanır', () => {
    const p = planIntervalReminders({ ...base, info: { ...base.info, learned } });
    const tomorrow = p.oneShots.filter((o) => new Date(o.at).getDate() === 3);
    expect(tomorrow.some((o) => o.body === 'Dün öğrendin: mitigate = hafifletmek')).toBe(true);
  });
});
