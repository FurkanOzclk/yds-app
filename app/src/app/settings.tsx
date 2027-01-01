import Constants from 'expo-constants';
import { router } from 'expo-router';
import { listVoices, playText } from '../audio/player';
import { englishVoices, isOffline, TTS_RATE_MAX, TTS_RATE_MIN, type VoiceInfo } from '../lib/voice';
import { ReactNode, useMemo, useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import type { CardDirection, ThemePref } from '../db/types';
import { coreFinishTr, daysUntil, studyDay } from '../lib/dates';
import { pickAndImport, shareBackup } from '../services/backupIO';
import { cancelProfileReminders, hasPermission, requestPermission } from '../services/notifications';
import { useApp } from '../state/app';
import { intervalSlots } from '../lib/reminders';
import { getBank } from '../content/bank';
import { withProfile } from '../ui/withProfile';
import { alpha, space, useTheme } from '../theme';
import { Field } from '../ui/Field';
import { parseTrDate, toTrDate } from '../ui/format';
import { Banner, Button, Chip, IconButton, Row, Screen, SectionTitle, Segmented, Surface, T } from '../ui/kit';
import { Icon } from '../ui/Icon';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const contentMeta = require('../content/generated/meta.json') as { count: number; enriched: number; source: string };

function SettingRow({ label, hint, children }: { label: string; hint?: string; children?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ minHeight: 56, paddingVertical: space.sm, gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 160 }}>
          <T>{label}</T>
          {hint ? (
            <T v="label" color={c.textMuted}>
              {hint}
            </T>
          ) : null}
        </View>
        {children}
      </View>
    </View>
  );
}

function Stepper({ value, onChange, format = String, label }: { value: number; onChange: (v: number) => void; format?: (v: number) => string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <IconButton icon="minusCircle" label={`${label} azalt`} onPress={() => onChange(-1)} />
      <T v="heading" style={{ minWidth: 64, textAlign: 'center' }}>
        {format(value)}
      </T>
      <IconButton icon="plusCircle" label={`${label} artır`} onPress={() => onChange(1)} />
    </View>
  );
}

// expo hafta günleri: 1 = Pazar … 7 = Cumartesi; görünüm Pazartesi'den başlar.
const WEEKDAYS_TR: [number, string][] = [
  [2, 'Pt'],
  [3, 'Sa'],
  [4, 'Ça'],
  [5, 'Pe'],
  [6, 'Cu'],
  [7, 'Ct'],
  [1, 'Pz'],
];

const shiftTime = (hhmm: string, delta: number) => {
  const [h, m] = hhmm.split(':').map(Number);
  const t = (((h * 60 + m + delta) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

function Settings() {
  const app = useApp();
  const recordings = useMemo(() => app.words.filter((w) => w.audio_src).length, [app]);
  const { c } = useTheme();
  const s = app.settings;
  const placement = app.placement();
  const p = app.profile;
  const [examText, setExamText] = useState(toTrDate(s.examDate));
  const vocab = app.progress().rings.vocab;
  const coreHint = coreFinishTr(vocab.total - vocab.value, s.dailyNew, studyDay(Date.now()), s.examDate);
  const [name, setName] = useState(p?.name ?? '');
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState<{ tone: 'correct' | 'wrong'; text: string } | null>(null);

  if (!p) return null;

  const saveExam = () => {
    const iso = parseTrDate(examText);
    if (!iso) return setMsg({ tone: 'wrong', text: 'Tarihi GG.AA.YYYY biçiminde yaz.' });
    app.updateSetting('examDate', iso);
    setMsg({ tone: 'correct', text: 'Sınav tarihi kaydedildi.' });
  };

  const toggleReminder = async (on: boolean) => {
    if (on && !(await hasPermission())) {
      const ok = await new Promise<boolean>((resolve) =>
        Alert.alert(
          'Bildirim izni',
          `Her gün seçtiğin saatte "${p.name}" adına çalışma hatırlatması göndermek için bildirim izni gerekiyor. Bildirimler yalnızca telefonda kurulur; internet kullanılmaz.`,
          [
            { text: 'Vazgeç', style: 'cancel', onPress: () => resolve(false) },
            { text: 'İzin ver', onPress: () => resolve(true) },
          ],
        ),
      );
      if (!ok || !(await requestPermission())) {
        setMsg({ tone: 'wrong', text: 'Bildirim izni verilmedi. Telefon ayarlarından açabilirsin.' });
        return;
      }
    }
    await app.updateSetting('reminderEnabled', on);
  };

  const doImport = (mode: 'merge' | 'replace') => {
    const run = async () => {
      try {
        const r = await pickAndImport(app, mode);
        if (r) setMsg({ tone: 'correct', text: `Yedek yüklendi: ${r.added} yeni kayıt eklendi.` });
      } catch (e) {
        setMsg({ tone: 'wrong', text: (e as Error).message + ' Başka bir dosya seç.' });
      }
    };
    if (mode === 'merge') return run();
    Alert.alert(
      'Tamamen değiştir',
      `"${p.name}" profilindeki tüm ilerleme silinip yedekteki ilerleme yazılacak. Bu geri alınamaz.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Değiştir', style: 'destructive', onPress: run },
      ],
    );
  };

  const deleteProfile = () => {
    Alert.alert('Profili sil', `"${p.name}" profilinin tüm ilerlemesi bu cihazdan silinecek. Önce yedek almak ister misin?`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Önce yedekle', onPress: () => shareBackup(app).catch(() => {}) },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Emin misin?', 'Bu işlem geri alınamaz.', [
            { text: 'Vazgeç', style: 'cancel' },
            {
              text: 'Kalıcı olarak sil',
              style: 'destructive',
              onPress: async () => {
                await cancelProfileReminders(p.id).catch(() => {});
                await app.deleteProfile(p.id);
                router.replace('/');
              },
            },
          ]),
      },
    ]);
  };

  const dirs: [CardDirection, string][] = [
    ['en_tr', 'EN → TR'],
    ['tr_en', 'TR → EN'],
    ['both', 'İkisi'],
  ];
  const themes: [ThemePref, string][] = [
    ['system', 'Sistem'],
    ['light', 'Açık'],
    ['dark', 'Koyu'],
  ];

  return (
    <Screen maxWidth={560} edges={['top', 'left', 'right', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <IconButton icon="back" label="Geri" onPress={() => (router.canGoBack() ? router.back() : router.replace('/today'))} />
        <T v="title" accessibilityRole="header">
          Ayarlar
        </T>
      </View>
      <T v="label" color={c.textMuted} style={{ marginBottom: space.sm }}>
        Bu ayarlar yalnızca "{p.name}" profili için geçerli.
      </T>
      {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}

      <SectionTitle>Sınav</SectionTitle>
      <Surface>
        <Field label="Sınav tarihi" value={examText} onChangeText={setExamText} onBlur={saveExam} onSubmitEditing={saveExam} keyboardType="numbers-and-punctuation" hint={`Sınava ${daysUntil(s.examDate, Date.now())} gün`} />
      </Surface>

      <SectionTitle>Çalışma</SectionTitle>
      <Surface>
        <SettingRow label="Günlük yeni kart" hint={coreHint}>
          <Stepper label="Günlük yeni kart" value={s.dailyNew} onChange={(d) => app.updateSetting('dailyNew', Math.min(60, Math.max(5, s.dailyNew + d * 5)))} />
        </SettingRow>
        <SettingRow label="Kişisel plan" hint={placement ? `Seviye testine göre (${placement.level}, tahmini ${placement.est.low}–${placement.est.high}); kapalıyken varsayılan haftalık plan` : 'Önce seviye testini yap'}>
          <Switch trackColor={{ true: c.accent, false: alpha(c.text, 0.2) }} thumbColor="#FFFFFF" value={s.personalPlan && !!placement} disabled={!placement} onValueChange={(v) => app.updateSetting('personalPlan', v)} accessibilityLabel="Kişisel plan" />
        </SettingRow>
        <Button kind="secondary" icon="target" title={placement ? 'Seviye testini tekrarla' : 'Seviye testini yap'} onPress={() => router.push('/placement')} />
        <SettingRow label="Kart yönü" />
        <Row>
          {dirs.map(([v, l]) => (
            <Chip key={v} label={l} selected={s.cardDirection === v} onPress={() => app.updateSetting('cardDirection', v)} />
          ))}
        </Row>
        <SettingRow label="Temel kelimeleri gizle" hint="the, of gibi çok temel kelimeler listede ve kartlarda görünmez">
          <Switch trackColor={{ true: c.accent, false: alpha(c.text, 0.2) }} thumbColor="#FFFFFF" value={s.hideBasic} onValueChange={(v) => app.updateSetting('hideBasic', v)} accessibilityLabel="Temel kelimeleri gizle" />
        </SettingRow>
      </Surface>

      <SectionTitle>Motivasyon</SectionTitle>
      <Surface>
        <SettingRow label="Günlük XP hedefi" hint="Hedefe ulaşınca halka dolar; fazlası için baskı yok">
          <Stepper label="Günlük XP hedefi" value={s.dailyXpGoal} onChange={(d) => app.updateSetting('dailyXpGoal', Math.min(400, Math.max(50, s.dailyXpGoal + d * 25)))} />
        </SettingRow>
        <SettingRow label="Hafif gün" hint="Bugünün yeni kart planı yarıya iner">
          <Switch trackColor={{ true: c.accent, false: alpha(c.text, 0.2) }} thumbColor="#FFFFFF" value={s.lightDay} onValueChange={(v) => app.updateSetting('lightDay', v)} accessibilityLabel="Hafif gün" />
        </SettingRow>
      </Surface>

      <SectionTitle>Hatırlatıcılar</SectionTitle>
      <Surface style={{ gap: space.sm }}>
        <SettingRow label="Hatırlatmalar" hint="Bildirimde profil adı görünür">
          <Switch trackColor={{ true: c.accent, false: alpha(c.text, 0.2) }} thumbColor="#FFFFFF" value={s.reminderEnabled} onValueChange={toggleReminder} accessibilityLabel="Hatırlatmalar" />
        </SettingRow>
        {s.reminderEnabled ? (
          <>
            <Segmented
              value={s.reminderMode}
              onChange={(v) => app.updateSetting('reminderMode', v)}
              options={[
                { value: 'daily', label: 'Günde bir kez' },
                { value: 'interval', label: 'Gün içinde aralıklı' },
              ]}
            />
            {s.reminderMode === 'daily' ? (
              <SettingRow label="Saat">
                <Stepper label="Saat" value={0} format={() => s.reminderTime} onChange={(d) => app.updateSetting('reminderTime', shiftTime(s.reminderTime, d * 30))} />
              </SettingRow>
            ) : (
              <>
                <SettingRow label="Başlangıç">
                  <Stepper label="Başlangıç saati" value={0} format={() => s.intervalStart} onChange={(d) => app.updateSetting('intervalStart', shiftTime(s.intervalStart, d * 30))} />
                </SettingRow>
                <SettingRow label="Bitiş">
                  <Stepper label="Bitiş saati" value={0} format={() => s.intervalEnd} onChange={(d) => app.updateSetting('intervalEnd', shiftTime(s.intervalEnd, d * 30))} />
                </SettingRow>
                <T v="label">Aralık</T>
                <Row>
                  {[30, 45, 60, 90, 120].map((m) => (
                    <Chip key={m} label={`${m} dk`} selected={s.intervalMinutes === m} onPress={() => app.updateSetting('intervalMinutes', m)} />
                  ))}
                </Row>
                <T v="label">Günler</T>
                <Row>
                  {WEEKDAYS_TR.map(([wd, l]) => {
                    const on = s.intervalDays.includes(wd);
                    return (
                      <Chip
                        key={wd}
                        label={l}
                        selected={on}
                        onPress={() => app.updateSetting('intervalDays', on ? s.intervalDays.filter((x) => x !== wd) : [...s.intervalDays, wd].sort())}
                      />
                    );
                  })}
                </Row>
                {(() => {
                  const slots = intervalSlots(s.intervalStart, s.intervalEnd, s.intervalMinutes);
                  return (
                    <Banner tone={slots.length && s.intervalDays.length ? 'correct' : 'warning'}>
                      {slots.length && s.intervalDays.length
                        ? `Günde ${slots.length} bildirim · ${slots[0]}–${slots[slots.length - 1]} · haftada ${s.intervalDays.length} gün. Çoğu o gün öğrendiğin kelimeleri hatırlatır; günlük hedefe ulaşınca o günün kalanları gelmez.`
                        : 'Bitiş saati başlangıçtan sonra olmalı ve en az bir gün seçilmeli.'}
                    </Banner>
                  );
                })()}
              </>
            )}
          </>
        ) : null}
      </Surface>

      <SectionTitle>Deneme sınavları</SectionTitle>
      <Surface style={{ gap: space.sm }}>
        <T v="label" color={c.textMuted}>
          Seçili gerçek sınavlar deneme için saklanır: deneme olarak çözülene kadar pratikte, günlük sette ve sınav listesinde görünmez.
        </T>
        <Row>
          {(getBank().exams ?? []).map((e) => {
            const on = s.reservedExams.includes(e.id);
            return (
              <Chip
                key={e.id}
                label={e.id}
                selected={on}
                onPress={() => app.updateSetting('reservedExams', on ? s.reservedExams.filter((x) => x !== e.id) : [...s.reservedExams, e.id].sort())}
              />
            );
          })}
        </Row>
      </Surface>

      <SectionTitle>Ses</SectionTitle>
      <Surface onPress={() => router.push('/settings-sound')} accessibilityLabel="Ses ayarları: konuşma hızı, telaffuz sesi, efektler, titreşim">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Icon name="speaker" size={22} color={c.textMuted} />
          <View style={{ flex: 1 }}>
            <T>Ses ve titreşim</T>
            <T v="label" color={c.textMuted}>
              Hız {s.ttsRate.toFixed(1).replace('.', ',')}× · efektler {s.sfx ? 'açık' : 'kapalı'} · titreşim {s.haptics ? 'açık' : 'kapalı'}
            </T>
          </View>
          <Icon name="forward" size={20} color={c.textMuted} />
        </View>
      </Surface>

      <SectionTitle>Görünüm</SectionTitle>
      <Segmented
        value={s.theme}
        onChange={(v) => app.updateSetting('theme', v)}
        options={[
          { value: 'dark', label: 'Koyu', icon: 'moon' },
          { value: 'light', label: 'Açık', icon: 'sun' },
          { value: 'system', label: 'Sistem', icon: 'phone' },
        ]}
      />

      <SectionTitle>Yedek</SectionTitle>
      <Surface style={{ gap: space.sm }}>
        <T v="label" color={c.textMuted}>
          Son yedek: {s.lastBackupAt ? new Date(s.lastBackupAt).toLocaleString('tr-TR') : 'hiç alınmadı'}
        </T>
        <Button title="Yedekle ve paylaş" icon="share" onPress={() => shareBackup(app).catch((e) => setMsg({ tone: 'wrong', text: String(e) }))} />
        <Button kind="secondary" title="Yedekten geri yükle (birleştir)" icon="download" onPress={() => doImport('merge')} />
        <Button kind="ghost" title="Yedekle tamamen değiştir" onPress={() => doImport('replace')} />
        <T v="label" color={c.textMuted}>
          Yedek dosyasını Drive, Dosyalar ya da WhatsApp'a kaydedebilirsin. Başka telefona ya da yeni profile taşımak için o profilde "geri yükle"yi kullan.
        </T>
      </Surface>

      <SectionTitle>Profil</SectionTitle>
      <Surface style={{ gap: space.sm }}>
        <Field label="Ad" value={name} onChangeText={setName} />
        <Button kind="secondary" title="Adı kaydet" disabled={!name.trim() || name.trim() === p.name} onPress={async () => {
          await app.registry.update(p.id, { name });
          await app.refreshProfiles();
          setMsg({ tone: 'correct', text: 'Ad güncellendi.' });
        }} />
        <Field
          label={p.hasPin ? 'Yeni PIN' : 'PIN koy (4 rakam)'}
          value={pin}
          onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 4))}
          keyboardType="number-pad"
          secureTextEntry
          placeholder="••••"
        />
        <Row>
          <Button kind="secondary" title="PIN'i kaydet" disabled={pin.length !== 4} onPress={async () => {
            await app.registry.update(p.id, { pin });
            await app.refreshProfiles();
            setPin('');
            setMsg({ tone: 'correct', text: 'PIN kaydedildi.' });
          }} />
          {p.hasPin ? (
            <Button kind="ghost" title="PIN'i kaldır" onPress={async () => {
              await app.registry.update(p.id, { pin: null });
              await app.refreshProfiles();
              setMsg({ tone: 'correct', text: 'PIN kaldırıldı.' });
            }} />
          ) : null}
        </Row>
        <Button kind="ghost" icon="people" title="Profil değiştir" onPress={async () => {
          await app.closeProfile();
          router.replace('/profiles');
        }} />
        <Button kind="ghost" icon="personAdd" title="Yeni profil" onPress={async () => {
          await app.closeProfile();
          router.replace('/profiles/new');
        }} />
        <Button kind="danger" icon="trash" title="Profili sil" onPress={deleteProfile} />
      </Surface>

      <SectionTitle>Kaynaklar</SectionTitle>
      <Surface style={{ gap: space.sm }}>
        <T v="label" color={c.textMuted}>
          Okunuşlar (IPA): Wiktionary, CC BY-SA 4.0.
        </T>
        <T v="label" color={c.textMuted}>
          Kelime, kalıp ve bağlaç sesleri: Kokoro-82M (hexgrad, Apache-2.0, ses af_heart) ile bu uygulama için üretildi
          {recordings ? `; ${recordings} kelimede Wikimedia Commons gönüllü kayıtları kullanıldı (kırpıldı, ses düzeyi eşitlendi; okuyanlar ve lisanslar listede)` : ''}. Örnek ve sınav cümleleri cihazın metin okuma sesiyle okunur.
        </T>
        <T v="label" color={c.textMuted}>
          Efekt sesleri ve maskot Yay bu uygulama için üretildi.
        </T>
        {recordings ? <Button kind="ghost" icon="speaker" title="Kayıtların okuyanları ve lisansları" onPress={() => router.push('/credits')} /> : null}
      </Surface>

      <T v="label" color={c.textMuted} style={{ marginTop: space.xl, textAlign: 'center' }}>
        YDS {Constants.expoConfig?.version} · {contentMeta.count} kelime ({contentMeta.enriched} Türkçeli) · cihaz {app.deviceId.slice(-6)}
      </T>
    </Screen>
  );
}

export default withProfile(Settings);

/** Ayarlar › Ses (H17 §6.2): TTS sesi (en-US/en-GB, "dene"), hız, kayıt tercihi. */
