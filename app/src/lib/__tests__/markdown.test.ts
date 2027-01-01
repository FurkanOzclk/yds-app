import { parseBlocks, parseInline } from '../markdown';

describe('markdown', () => {
  it('satır içi: kalın, italik, kod', () => {
    expect(parseInline('a **kalın** ve `kod` ile *eğik*')).toEqual([
      { t: 'a ' },
      { t: 'kalın', b: true },
      { t: ' ve ' },
      { t: 'kod', code: true },
      { t: ' ile ' },
      { t: 'eğik', i: true },
    ]);
  });
  it('kapanmamış işaret düz metin kalır', () => {
    expect(parseInline('3 ** 2')).toEqual([{ t: '3 ** 2' }]);
  });
  it('tablo: başlık ve satırlar; ayraç satırı atlanır', () => {
    expect(parseBlocks('Giriş\n| No | Tip |\n|---|---|\n| 1–6 | Kelime |')).toEqual([
      { kind: 'p', text: 'Giriş' },
      { kind: 'table', header: ['No', 'Tip'], rows: [['1–6', 'Kelime']] },
    ]);
  });
  it('bloklar: paragraf, numaralı ve madde liste', () => {
    expect(parseBlocks('Giriş\nsatırı\n\n1. bir\n2. iki\n- madde')).toEqual([
      { kind: 'p', text: 'Giriş satırı' },
      { kind: 'li', marker: '1.', text: 'bir' },
      { kind: 'li', marker: '2.', text: 'iki' },
      { kind: 'li', marker: '•', text: 'madde' },
    ]);
  });
});
