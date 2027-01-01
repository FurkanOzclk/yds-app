import { router } from 'expo-router';
import { useState } from 'react';
import { DEFAULT_SETTINGS } from '../../db/types';
import { coreFinishTr, studyDay } from '../../lib/dates';
import { useApp } from '../../state/app';
import { space, useTheme } from '../../theme';
import { Field } from '../../ui/Field';
import { Banner, Button, Chip, Row, Screen, T } from '../../ui/kit';
import { parseTrDate, toTrDate } from '../../ui/format';

const GOALS = [10, 15, 20, 25, 30, 40];

export default function NewProfile() {
  const app = useApp();
  const { c } = useTheme();
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [date, setDate] = useState(toTrDate(DEFAULT_SETTINGS.examDate));
  const [goal, setGoal] = useState(DEFAULT_SETTINGS.dailyNew);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const iso = parseTrDate(date);
    if (!name.trim()) return setError('Bir ad yaz.');
    if (pin && !/^\d{4}$/.test(pin)) return setError('PIN 4 rakam olmalı (ya da boş bırak).');
    if (!iso) return setError('Sınav tarihini GG.AA.YYYY biçiminde yaz.');
    setBusy(true);
    try {
      await app.createProfile({ name: name.trim(), pin: pin || null, examDate: iso, dailyNew: goal });
      router.replace('/placement?intro=1');
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  return (
    <Screen
      maxWidth={560}
      footer={<Button title="Profili oluştur" onPress={submit} disabled={busy} />}>
      <T v="title" style={{ marginBottom: space.xs }}>
        {app.profiles.length === 0 ? 'Hoş geldin!' : 'Yeni profil'}
      </T>
      <T color={c.textMuted} style={{ marginBottom: space.xl }}>
        İlerlemen yalnızca bu cihazda, bu profilde tutulur.
      </T>
      <Field label="Ad" value={name} onChangeText={setName} placeholder="Adın" autoFocus returnKeyType="next" />
      <Field
        label="PIN (isteğe bağlı)"
        hint="Aynı cihazı paylaşıyorsanız 4 haneli PIN ile profilini koru."
        value={pin}
        onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 4))}
        keyboardType="number-pad"
        secureTextEntry
        placeholder="••••"
      />
      <Field
        label="Sınav tarihi"
        value={date}
        onChangeText={setDate}
        placeholder="GG.AA.YYYY"
        keyboardType="numbers-and-punctuation"
        hint="YDS/1: 28.03.2027"
      />
      <T v="label" style={{ marginBottom: space.sm }}>
        Günlük yeni kelime hedefi
      </T>
      <Row>
        {GOALS.map((g) => (
          <Chip key={g} label={String(g)} selected={goal === g} onPress={() => setGoal(g)} />
        ))}
      </Row>
      <T v="label" color={c.textMuted} style={{ marginTop: space.sm, marginBottom: space.lg }}>
        {coreFinishTr(app.words.filter((w) => w.priority === 1).length, goal, studyDay(Date.now()), parseTrDate(date) ?? undefined)}
      </T>
      {error ? <Banner tone="wrong">{error}</Banner> : null}
      {app.profiles.length > 0 ? (
        <Button kind="ghost" title="Vazgeç" onPress={() => router.back()} style={{ marginTop: space.md }} />
      ) : null}
    </Screen>
  );
}
