import { router } from 'expo-router';
import { Icon } from '../../ui/Icon';
import { useState } from 'react';
import { View } from 'react-native';
import type { ProfileMeta } from '../../db/types';
import { useApp } from '../../state/app';
import { space, useLayout, useTheme } from '../../theme';
import { Avatar, Button, Screen, Surface, T } from '../../ui/kit';
import { PinPad } from '../../ui/PinPad';
import { PIN_MAX_FAILURES, pinLockout } from '../../lib/pin';

export default function ProfilesScreen() {
  const app = useApp();
  const { c } = useTheme();
  const { sc } = useLayout();
  const [pinFor, setPinFor] = useState<ProfileMeta | null>(null);
  // Profil başına yanlış PIN sayacı (5 yanlıştan sonra 30 sn bekleme).
  const [fails, setFails] = useState<Record<string, { failures: number; lastFailAt: number }>>({});

  const open = async (p: ProfileMeta) => {
    await app.openProfile(p.id);
    router.replace('/today');
  };

  if (pinFor) {
    return (
      <Screen>
        <View style={{ alignItems: 'center', gap: space.lg, paddingTop: space.xl }}>
          <Avatar name={pinFor.name} size={56} />
          <T v="title">{pinFor.name}</T>
          <T color={c.textMuted}>PIN'ini gir</T>
          <PinPad
            error={pinLockout(fails[pinFor.id] ?? { failures: 0, lastFailAt: 0 }, Date.now()) ? `Çok fazla deneme. ${Math.ceil(pinLockout(fails[pinFor.id], Date.now()) / 1000)} sn sonra tekrar dene.` : undefined}
            onComplete={async (pin) => {
              const st = fails[pinFor.id] ?? { failures: 0, lastFailAt: 0 };
              if (pinLockout(st, Date.now())) return false;
              const ok = await app.registry.verifyPin(pinFor.id, pin);
              if (ok) {
                setFails((f) => ({ ...f, [pinFor.id]: { failures: 0, lastFailAt: 0 } }));
                await open(pinFor);
              } else {
                // Bekleme bittiyse sayaç yeniden başlar.
                const base = st.failures >= PIN_MAX_FAILURES ? 0 : st.failures;
                setFails((f) => ({ ...f, [pinFor.id]: { failures: base + 1, lastFailAt: Date.now() } }));
              }
              return ok;
            }}
          />
          <Button kind="ghost" title="Geri" onPress={() => setPinFor(null)} />
        </View>
      </Screen>
    );
  }

  const cols = sc === 'compact' ? 1 : 2;
  return (
    <Screen maxWidth={sc === 'expanded' ? 840 : 560}>
      <T v="title" style={{ marginBottom: space.xs }}>
        Kim çalışıyor?
      </T>
      <T color={c.textMuted} style={{ marginBottom: space.xl }}>
        Her profilin ilerlemesi ayrı tutulur.
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        {app.profiles.map((p) => (
          <Surface
            key={p.id}
            onPress={() => (p.hasPin ? setPinFor(p) : open(p))}
            accessibilityLabel={`${p.name} profilini aç${p.hasPin ? ', PIN gerekli' : ''}`}
            style={{ flexBasis: cols === 1 ? '100%' : '48%', flexGrow: 1, minHeight: 72 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Avatar name={p.name} />
              <View style={{ flex: 1 }}>
                <T v="heading">{p.name}</T>
                <T v="label" color={c.textMuted}>
                  {p.lastOpenedAt ? `Son açılış: ${new Date(p.lastOpenedAt).toLocaleDateString('tr-TR')}` : 'Henüz açılmadı'}
                </T>
              </View>
              {p.hasPin ? <Icon name="lock" size={20} color={c.textMuted} /> : null}
            </View>
          </Surface>
        ))}
      </View>
      <Button
        kind="ghost"
        icon="plus"
        title="Yeni profil"
        onPress={() => router.push('/profiles/new')}
        style={{ marginTop: space.lg }}
      />
    </Screen>
  );
}
