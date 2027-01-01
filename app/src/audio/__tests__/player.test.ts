import { audioKey, hasRecording } from '../player';
import { pronRows } from '../../ui/format';

jest.mock('expo-audio', () => ({ createAudioPlayer: jest.fn() }));
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn(), getAvailableVoicesAsync: jest.fn(async () => []) }));

describe('ses dosyası anahtarları', () => {
  it('kelime, türe göre okunuş, kalıp ve bağlaç ayrı anahtar alır', () => {
    expect(audioKey({ id: 'present' })).toBe('present');
    expect(audioKey({ id: 'present', kind: 'word' }, 'verb')).toBe('present__verb');
    expect(audioKey({ id: 'in-terms-of', kind: 'phrase' })).toBe('phrase:in-terms-of');
    expect(audioKey({ id: 'but', kind: 'linker' }, 'noun')).toBe('linker:but');
  });

  // Ses kayıtları bu depoda yok; varsa haritayı da doğrula.
  const withAudio = hasRecording({ id: 'present' }) ? it : it.skip;
  withAudio('derlenmiş haritada kelime, tür, kalıp ve bağlaç dosyaları var', () => {
    expect(hasRecording({ id: 'present' })).toBe(true);
    expect(hasRecording({ id: 'present' }, 'verb')).toBe(true);
    expect(hasRecording({ id: 'in-terms-of', kind: 'phrase' })).toBe(true);
    expect(hasRecording({ id: 'but', kind: 'linker' })).toBe(true);
    // Türe özel dosyası olmayan tür, genel dosyaya düşer.
    expect(hasRecording({ id: 'identify' }, 'verb')).toBe(true);
    expect(hasRecording({ id: 'yok-boyle-bir-kelime' })).toBe(false);
  });
});

describe('okunuş satırları', () => {
  it('türe göre farklı okunan kelimede her satır kendi türünü taşır', () => {
    const rows = pronRows({ pos: ['verb', 'noun'], ipa_by_pos: { noun: '/ˈprezənt/', verb: '/prɪˈzent/' } });
    expect(rows.map((r) => r.pos)).toEqual(['verb', 'noun']);
    expect(pronRows({ pos: ['verb'], ipa: '/x/' })).toEqual([{ text: '/x/' }]);
  });
});
