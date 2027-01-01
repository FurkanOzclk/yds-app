import { ulid } from '../ulid';
import { addDays, coreFinishTr, dayKey, daysUntil } from '../dates';
import { navMode, sizeClass } from '../layout';

describe('ulid', () => {
  it('26 karakter ve zamana göre sıralı', () => {
    const a = ulid(1);
    const b = ulid(2);
    expect(a).toHaveLength(26);
    expect(a < b).toBe(true);
  });
  it('aynı ms içinde monoton artar', () => {
    const ids = Array.from({ length: 50 }, () => ulid(1000));
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(50);
  });
});

describe('dates', () => {
  it('dayKey yerel günü verir', () => {
    expect(dayKey(new Date(2026, 11, 1, 23, 59).getTime())).toBe('2026-12-01');
    expect(dayKey(new Date(2026, 11, 2, 0, 1).getTime())).toBe('2026-12-02');
  });
  it('daysUntil sınav gününe kalan günü sayar', () => {
    expect(daysUntil('2027-03-28', new Date(2026, 11, 1, 10).getTime())).toBe(117);
    expect(daysUntil('2027-03-28', new Date(2027, 2, 28, 22).getTime())).toBe(0);
  });
  it('addDays ay ve yıl sınırını geçer', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('layout', () => {
  it('boyut sınıfları', () => {
    expect(sizeClass(320)).toBe('compact');
    expect(sizeClass(599)).toBe('compact');
    expect(sizeClass(600)).toBe('medium');
    expect(sizeClass(839)).toBe('medium');
    expect(sizeClass(840)).toBe('expanded');
  });
  it('gezinme modu', () => {
    expect(navMode(375, 667)).toBe('tabs');
    expect(navMode(932, 430)).toBe('rail');
    expect(navMode(820, 1180)).toBe('tabs');
    expect(navMode(1180, 820)).toBe('rail');
    expect(navMode(700, 400)).toBe('rail');
  });
});

describe('coreFinishTr', () => {
  it('bitiş ayını ve sınav sınırını söyler', () => {
    expect(coreFinishTr(1239, 20, '2026-12-07')).toBe('20/gün ile çekirdek liste Şubat başında biter.');
    expect(coreFinishTr(1239, 5, '2026-12-07', '2027-03-28')).toMatch(/yetişmez/);
    expect(coreFinishTr(0, 20, '2026-12-07')).toMatch(/bitirdin/);
  });
});
