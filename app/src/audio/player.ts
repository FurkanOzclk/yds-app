/**
 * Tek çalar (H17 §6.2): yeni ses öncekini durdurur. Kelime, kalıp, bağlaç: ses dosyası varsa dosya
 * (yavaşta 0,75, perde korunarak), yoksa ya da "Gerçek kaydı tercih et" kapalıysa TTS. Türüne göre farklı
 * okunan kelimede her tür kendi dosyasını çalar. Örnek ve sınav cümleleri: TTS.
 * Dosyalar derlemede `generated/audio.js` haritasına girer (anahtar: id, id__tür, phrase:id, linker:id).
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import type { SlimWord } from '../content/types';
import type { Settings } from '../db/types';
import { pickVoice, playPlan, type VoiceInfo } from '../lib/voice';

let player: AudioPlayer | null = null;
let audioMap: Record<string, unknown> | null = null;

/** Harita anahtarı: kelime `id` (türe göre `id__tür`), kalıp `phrase:id`, bağlaç `linker:id`. */
export function audioKey(w: Pick<SlimWord, 'id' | 'kind'>, pos?: string): string {
  const kind = w.kind ?? 'word';
  if (kind !== 'word') return `${kind}:${w.id}`;
  return pos ? `${w.id}__${pos}` : w.id;
}

/** Ses dosyası (yoksa undefined). Türe özel dosya yoksa kelimenin genel dosyasına düşer. */
export function recordingFor(w: Pick<SlimWord, 'id' | 'kind'>, pos?: string): unknown {
  if (!audioMap) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      audioMap = require('../content/generated/audio.js') as Record<string, unknown>;
    } catch {
      audioMap = {};
    }
  }
  return audioMap[audioKey(w, pos)] ?? (pos ? audioMap[audioKey(w)] : undefined);
}

export function hasRecording(w: Pick<SlimWord, 'id' | 'kind'>, pos?: string) {
  return recordingFor(w, pos) !== undefined;
}

export function stopAudio() {
  Speech.stop();
  try {
    player?.pause();
  } catch {
    // çalar serbest bırakılmış olabilir
  }
}

type AudioSettings = Pick<Settings, 'ttsVoice' | 'ttsRate' | 'preferRecording'>;

function run(plan: ReturnType<typeof playPlan>, onDone?: () => void) {
  stopAudio();
  if (plan.kind === 'recording') {
    try {
      if (!player) player = createAudioPlayer(plan.source as number);
      else player.replace(plan.source as number);
      player.shouldCorrectPitch = true;
      player.setPlaybackRate(plan.rate, 'high');
      player.seekTo(0);
      player.play();
      return;
    } catch {
      // kayıt çalınamazsa TTS'e düş
    }
  }
  const text = plan.kind === 'tts' ? plan.text : '';
  if (!text) return;
  Speech.speak(text, {
    language: 'en-US',
    rate: plan.kind === 'tts' ? plan.rate : 0.9,
    ...(plan.kind === 'tts' && plan.voice ? { voice: plan.voice } : {}),
    onDone,
  });
}

/** Kelime/kalıp/bağlaç; `pos` verilirse o türün okunuşu. */
export function playWord(s: AudioSettings, w: SlimWord, slow = false, pos?: string) {
  run(playPlan({ text: w.lemma, recording: recordingFor(w, pos), preferRecording: s.preferRecording, slow, ttsRate: s.ttsRate, voice: s.ttsVoice }));
}

/** Cümle, fiil hali, ses denemesi: TTS. */
export function playText(s: AudioSettings, text: string, slow = false, voice?: string | null) {
  run(playPlan({ text, preferRecording: false, slow, ttsRate: s.ttsRate, voice: voice === undefined ? s.ttsVoice : voice }));
}

export async function listVoices(): Promise<VoiceInfo[]> {
  try {
    return (await Speech.getAvailableVoicesAsync()) as VoiceInfo[];
  } catch {
    return [];
  }
}

/** İlk açılışta en iyi internetsiz en-US sesi seçip kaydeder (ayar boşsa). */
export async function ensureVoice(s: AudioSettings, save: (id: string) => Promise<void>) {
  if (s.ttsVoice) return;
  const id = pickVoice(await listVoices());
  if (id) await save(id);
}
