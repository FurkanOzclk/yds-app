import * as Crypto from 'expo-crypto';
import { createContext, ReactNode, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { getLexicon, getWords } from '../content';
import { getBank, getMethods, getMotivation } from '../content/bank';
import { expoFactory, expoHasher } from '../db/expoDriver';
import { setRandomSource } from '../lib/ulid';
import { AppController } from './controller';

const Ctx = createContext<AppController | null>(null);

// Modül düzeyinde tekil: Android etkinliği yeniden oluşturulsa da (yazı ölçeği, yoğunluk değişimi)
// JS bağlamı yaşar; açık profil ve durum kaybolmaz.
let instance: AppController | null = null;
let pending: Promise<AppController> | null = null;

function loadController(): Promise<AppController> {
  if (!pending) {
    pending = (async () => {
      setRandomSource((n) => Crypto.getRandomBytes(n));
      const t0 = Date.now();
      const words = getWords();
      const t1 = Date.now();
      const c = await AppController.init(expoFactory, expoHasher, words, { bank: getBank(), methods: getMethods(), lexicon: getLexicon(), motivation: getMotivation() });
      console.log(`[yds] içerik ${t1 - t0} ms, veritabanı ${Date.now() - t1} ms`);
      // §6: tek profil varsa (PIN'siz) uygulama doğrudan açılır.
      if (c.profiles.length === 1 && !c.profiles[0].hasPin) await c.openProfile(c.profiles[0].id);
      instance = c;
      return c;
    })();
  }
  return pending;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ctl, setCtl] = useState<AppController | null>(instance);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!ctl) loadController().then(setCtl, (e) => setError(String(e)));
  }, [ctl]);
  if (!ctl) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        {error ? <Text style={{ padding: 24, textAlign: 'center' }}>Uygulama açılamadı: {error}</Text> : <ActivityIndicator />}
      </View>
    );
  }
  return <Ctx.Provider value={ctl}>{children}</Ctx.Provider>;
}

/** Denetleyiciyi verir ve her durum değişikliğinde bileşeni yeniden çizer. */
export function useApp(): AppController {
  const c = useContext(Ctx);
  if (!c) throw new Error('AppProvider eksik');
  useSyncExternalStore(c.subscribe, c.getVersion);
  return c;
}
