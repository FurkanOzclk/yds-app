/**
 * Kısa efekt sesleri (H18 kutlama/oyun): uygulamada sentezlenmiş küçük WAV'lar (assets/sfx).
 * Ayarlar › Ses › "Efekt sesleri" kapalıysa hiç çalmaz. Kelime çalarından ayrı çalarlar kullanılır
 * (telaffuzu kesmez); çalarlar ilk kullanımda oluşturulur.
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

/* eslint-disable @typescript-eslint/no-require-imports */
const FILES = {
  correct: require('../../assets/sfx/correct.wav'),
  wrong: require('../../assets/sfx/wrong.wav'),
  tap: require('../../assets/sfx/tap.wav'),
  pop: require('../../assets/sfx/pop.wav'),
  win: require('../../assets/sfx/win.wav'),
  chest: require('../../assets/sfx/chest.wav'),
} as const;
/* eslint-enable @typescript-eslint/no-require-imports */
export type Sfx = keyof typeof FILES;

const players = new Map<Sfx, AudioPlayer>();

export function playSfx(name: Sfx, enabled: boolean) {
  if (!enabled) return;
  try {
    let p = players.get(name);
    if (!p) {
      p = createAudioPlayer(FILES[name]);
      p.volume = 0.6;
      players.set(name, p);
    }
    p.seekTo(0);
    p.play();
  } catch {
    // ses çalınamazsa sessiz geç
  }
}
