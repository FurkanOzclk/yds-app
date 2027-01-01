import { englishVoices, pickVoice, playPlan } from '../voice';

const v = (identifier: string, language: string, quality = 'Default', name = identifier) => ({ identifier, name, language, quality });

describe('TTS sesi seçimi', () => {
  it('internetsiz ve kaliteli en-US tercih edilir; ağ sesi ve en-GB geride', () => {
    const voices = [v('en-us-x-iol-network', 'en-US', 'Enhanced'), v('en-gb-x-gba-local', 'en-GB', 'Enhanced'), v('en-us-x-sfg-local', 'en-US'), v('en-us-x-tpc-local', 'en_US', 'Enhanced'), v('tr-tr-x-a', 'tr-TR')];
    expect(pickVoice(voices)).toBe('en-us-x-tpc-local');
    expect(pickVoice([v('tr', 'tr-TR')])).toBeNull();
    const list = englishVoices(voices).map((x) => x.identifier);
    expect(list).not.toContain('tr-tr-x-a');
    expect(list[0]).toBe('en-us-x-tpc-local');
    expect(list.indexOf('en-gb-x-gba-local')).toBeGreaterThan(list.indexOf('en-us-x-iol-network'));
  });
});

describe('çalma planı', () => {
  const base = { text: 'record', preferRecording: true, ttsRate: 0.9, voice: 'x' };
  it('kayıt varsa kayıt; yavaşta 0,75', () => {
    expect(playPlan({ ...base, recording: 7 })).toEqual({ kind: 'recording', source: 7, rate: 1 });
    expect(playPlan({ ...base, recording: 7, slow: true })).toMatchObject({ kind: 'recording', rate: 0.75 });
  });
  it('kayıt yoksa ya da tercih kapalıysa TTS; yavaşta 0,6; hız 0,7–1,1 arası', () => {
    expect(playPlan(base)).toEqual({ kind: 'tts', text: 'record', rate: 0.9, voice: 'x' });
    expect(playPlan({ ...base, recording: 7, preferRecording: false, slow: true })).toMatchObject({ kind: 'tts', rate: 0.6 });
    expect(playPlan({ ...base, ttsRate: 2 }).rate).toBe(1.1);
    expect(playPlan({ ...base, ttsRate: 0.1 }).rate).toBe(0.7);
  });
});
