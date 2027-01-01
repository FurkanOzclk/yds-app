/**
 * Ses (H17 §6.2) — saf karar mantığı: TTS sesi seçimi ve çalma planı (kayıt mı TTS mi, hangi hız).
 * Çalma servisi (src/audio/player.ts) bunu uygular.
 */
export interface VoiceInfo {
  identifier: string;
  name: string;
  language: string;
  /** expo-speech: 'Default' | 'Enhanced' */
  quality?: string;
}

export const SLOW_RECORDING_RATE = 0.75;
export const SLOW_TTS_RATE = 0.6;
export const TTS_RATE_MIN = 0.7;
export const TTS_RATE_MAX = 1.1;
export const DEFAULT_TTS_RATE = 0.9;

const norm = (l: string) => l.replace('_', '-').toLowerCase();
/** Android TTS kimliklerinde "-network" internet ister; "-local" ya da işaretsiz olanlar cihazda çalışır. */
export const isOffline = (v: VoiceInfo) => !/network/i.test(v.identifier) && !/network/i.test(v.name);

/** Ayar ekranı için en-US ve en-GB sesleri (önce en-US, internetsizler önce, kaliteliler önce). */
export function englishVoices(voices: VoiceInfo[]): VoiceInfo[] {
  return voices
    .filter((v) => ['en-us', 'en-gb'].includes(norm(v.language)))
    .sort((a, b) => score(b) - score(a) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

function score(v: VoiceInfo): number {
  return (norm(v.language) === 'en-us' ? 100 : 0) + (isOffline(v) ? 50 : 0) + (v.quality === 'Enhanced' ? 20 : 0);
}

/** İlk açılış: internetsiz çalışan en kaliteli en-US ses; yoksa herhangi bir en-US; yoksa null (sistem varsayılanı). */
export function pickVoice(voices: VoiceInfo[]): string | null {
  const us = voices.filter((v) => norm(v.language) === 'en-us');
  if (!us.length) return null;
  return [...us].sort((a, b) => score(b) - score(a) || (a.identifier < b.identifier ? -1 : 1))[0].identifier;
}

export type PlayPlan =
  | { kind: 'recording'; source: unknown; rate: number }
  | { kind: 'tts'; text: string; rate: number; voice: string | null };

/**
 * Tek kelime: kayıt varsa ve tercih açıksa kayıt (yavaşta 0,75, perde korunur); yoksa TTS (yavaşta 0,6).
 * Cümle, kalıp ve bağlaç: hep TTS.
 */
export function playPlan(a: {
  text: string;
  recording?: unknown;
  preferRecording: boolean;
  slow?: boolean;
  ttsRate: number;
  voice: string | null;
}): PlayPlan {
  if (a.recording && a.preferRecording) return { kind: 'recording', source: a.recording, rate: a.slow ? SLOW_RECORDING_RATE : 1 };
  const rate = a.slow ? SLOW_TTS_RATE : Math.min(TTS_RATE_MAX, Math.max(TTS_RATE_MIN, a.ttsRate));
  return { kind: 'tts', text: a.text, rate, voice: a.voice };
}
