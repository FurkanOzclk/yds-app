import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { listVoices, playText, playWord } from '../audio/player';
import { playSfx } from '../audio/sfx';
import { englishVoices, isOffline, TTS_RATE_MAX, TTS_RATE_MIN, VoiceInfo } from '../lib/voice';
import { useApp } from '../state/app';
import { alpha, space, useTheme } from '../theme';
import { haptic } from '../ui/game';
import { Icon, IconName } from '../ui/Icon';
import { Button, IconButton, Screen, T, Tile } from '../ui/kit';
import { withProfile } from '../ui/withProfile';

const STEPS = [0.7, 0.8, 0.9, 1.0, 1.1];
const fmt = (v: number) => v.toFixed(1).replace('.', ',');
const SAMPLE = 'The results were remarkably consistent.';

/** Hız kaydırıcısı (§11): 0,7–1,1, adım 0,1; dokununca en yakın adım. Erişilebilir "ayarlanabilir". */
function RateSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const { c, g } = useTheme();
  const [w, setW] = useState(0);
  const idx = Math.max(0, STEPS.findIndex((s) => Math.abs(s - value) < 0.01));
  const x = w ? (idx / (STEPS.length - 1)) * (w - 28) + 14 : 0;
  const set = (i: number) => onChange(STEPS[Math.max(0, Math.min(STEPS.length - 1, i))]);
  return (
    <View>
      <Pressable
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Konuşma hızı"
        accessibilityValue={{ text: `${fmt(value)} kat` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => set(idx + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        onPress={(e) => w && set(Math.round(((e.nativeEvent.locationX - 14) / (w - 28)) * (STEPS.length - 1)))}
        style={{ height: 44, justifyContent: 'center' }}>
        <View style={{ height: 6, borderRadius: 3, marginHorizontal: 14, backgroundColor: alpha(c.text, 0.1), overflow: 'hidden' }}>
          <View style={{ width: Math.max(0, x - 14), height: 6, backgroundColor: g.hero.colors[1] }} />
        </View>
        {w ? <View style={{ position: 'absolute', left: x - 14, width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: alpha(c.text, 0.2) }} /> : null}
      </Pressable>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {STEPS.map((s) => (
          <T key={s} v="label" color={c.textMuted}>
            {fmt(s)}
          </T>
        ))}
      </View>
    </View>
  );
}

function ToggleRow({ icon, title, hint, value, onChange, last }: { icon: IconName; title: string; hint: string; value: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  const { c, d } = useTheme();
  return (
    // Satırın tamamı dokunulabilir; erişilebilirlikte tek "anahtar" öğesi.
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={hint}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: last ? 0 : 1, borderBottomColor: d.hairline }}>
      <Icon name={icon} size={22} color={c.textMuted} />
      <View style={{ flex: 1 }}>
        <T v="body" style={{ fontWeight: '600' }}>
          {title}
        </T>
        <T v="label" color={c.textMuted}>
          {hint}
        </T>
      </View>
      <Switch trackColor={{ true: c.accent, false: alpha(c.text, 0.2) }} thumbColor="#FFFFFF" value={value} onValueChange={onChange} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden />
    </Pressable>
  );
}

/** Ayarlar › Ses (taslak settings-sound): hız, örnek kelime, telaffuz sesi, kayıt/efekt/titreşim. */
function SoundSettings() {
  const app = useApp();
  const { c, d, g } = useTheme();
  const s = app.settings;
  const [voices, setVoices] = useState<VoiceInfo[] | null>(null);
  useEffect(() => {
    listVoices()
      .then((v) => setVoices(englishVoices(v)))
      .catch(() => setVoices([]));
  }, []);
  // Önce internetsiz sesler; internet isteyenler (seçili olan hariç) istenirse açılır.
  const [showAll, setShowAll] = useState(false);
  const offline = (voices ?? []).filter((v) => isOffline(v) || v.identifier === s.ttsVoice);
  const shown = showAll || offline.length === 0 ? (voices ?? []) : offline;
  const hidden = (voices ?? []).length - offline.length;
  const sample = app.words.find((w) => w.lemma === 'deterrent') ?? app.words[0];
  const rate = Math.min(TTS_RATE_MAX, Math.max(TTS_RATE_MIN, s.ttsRate));
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.lg }}>
        <IconButton icon="back" label="Geri" onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />
        <T v="display" accessibilityRole="header" style={{ fontSize: 28, lineHeight: 34 }}>
          Ses
        </T>
      </View>
      <View style={{ gap: 10 }}>
        <Tile style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="caption">Konuşma hızı</T>
            <T v="heading">{fmt(rate)}×</T>
          </View>
          <RateSlider value={rate} onChange={(v) => app.updateSetting('ttsRate', v)} />
          {sample ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, borderTopWidth: 1, borderTopColor: d.hairline, paddingTop: space.md }}>
              <View style={{ flex: 1 }}>
                <T v="heading" style={{ fontSize: 20 }}>
                  {sample.lemma}
                </T>
                <T v="label" color={c.textMuted}>
                  Örnek: normal ve yavaş dinle
                </T>
              </View>
              <IconButton icon="speaker" label={`${sample.lemma}: dinle`} onPress={() => playWord(s, sample)} />
              <IconButton icon="turtle" label={`${sample.lemma}: yavaş dinle`} onPress={() => playWord(s, sample, true)} />
            </View>
          ) : null}
        </Tile>

        <Tile style={{ paddingVertical: space.xs }}>
          <ToggleRow icon="speaker" title="Hazır sesi tercih et" hint="Kelime, kalıp ve bağlaçta uygulamadaki ses dosyası çalar. Kapalıysa cihazın metin okuma sesi." value={s.preferRecording} onChange={(v) => app.updateSetting('preferRecording', v)} />
          <ToggleRow
            icon="music"
            title="Ses efektleri"
            hint="Doğru, yanlış, seviye ve sandık sesleri."
            value={s.sfx}
            onChange={(v) => {
              app.updateSetting('sfx', v);
              playSfx('pop', v);
            }}
          />
          <ToggleRow
            icon="vibrate"
            title="Titreşim"
            hint="Cevaplarda ve kutlamalarda hafif titreşim."
            value={s.haptics}
            onChange={(v) => {
              app.updateSetting('haptics', v);
              haptic('correct', v);
            }}
            last
          />
        </Tile>

        <Tile style={{ gap: space.xs }}>
          <T v="caption">Telaffuz sesi</T>
          {voices === null ? (
            <T v="label" color={c.textMuted}>
              Sesler yükleniyor…
            </T>
          ) : voices.length ? (
            shown.map((v, i) => {
              const sel = s.ttsVoice === v.identifier;
              const meta = [v.language.replace('_', '-'), v.quality === 'Enhanced' ? 'gelişmiş' : null, isOffline(v) ? 'internetsiz' : 'internet gerekir'].filter(Boolean).join(' · ');
              return (
                <View key={v.identifier} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderBottomWidth: i === shown.length - 1 ? 0 : 1, borderBottomColor: d.hairline }}>
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: sel }}
                    accessibilityLabel={`${v.name}, ${meta}`}
                    onPress={() => app.updateSetting('ttsVoice', v.identifier)}
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 }}>
                    <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: sel ? g.hero.colors[0] : alpha(c.text, 0.3), alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? g.hero.colors[0] : 'transparent' }}>
                      {sel ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.bg }} /> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <T v="body" style={{ fontWeight: '600' }} numberOfLines={1}>
                        {v.name}
                      </T>
                      <T v="label" color={c.textMuted}>
                        {meta}
                      </T>
                    </View>
                  </Pressable>
                  <IconButton icon="play" label={`${v.name}: dene`} onPress={() => playText(s, SAMPLE, false, v.identifier)} />
                </View>
              );
            })
          ) : (
            <T v="label" color={c.textMuted}>
              Cihazda İngilizce ses bulunamadı. Android ayarlarındaki "Metin okuma" bölümünden İngilizce (ABD) ses paketini indirebilirsin.
            </T>
          )}
          {hidden > 0 && offline.length > 0 ? <Button kind="ghost" icon={showAll ? 'up' : 'down'} title={showAll ? 'Yalnızca internetsiz sesler' : `İnternet gerektiren sesler (${hidden})`} onPress={() => setShowAll((x) => !x)} /> : null}
        </Tile>
      </View>
    </Screen>
  );
}

export default withProfile(SoundSettings);
