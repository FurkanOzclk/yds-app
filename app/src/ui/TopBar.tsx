import { router } from 'expo-router';
import { ReactNode, useState } from 'react';
import { Modal, Pressable, Switch, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { darkModeToggle, isDark } from '../lib/theme';
import { useApp } from '../state/app';
import { alpha, space, useTheme } from '../theme';
import { Icon, IconName } from './Icon';
import { Avatar, T, Tile } from './kit';

function MenuRow({ icon, label, onPress, right }: { icon: IconName; label: string; onPress?: () => void; right?: ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole={right ? 'switch' : 'button'}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md, opacity: pressed ? 0.7 : 1 })}>
      <Icon name={icon} size={20} color={c.textMuted} />
      <T style={{ flex: 1 }}>{label}</T>
      {right}
    </Pressable>
  );
}

/** Profil menüsü: "Koyu mod" kısayolu (§3 tema seçici), Ayarlar, Profil değiştir. */
function ProfileMenu({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const { c } = useTheme();
  const system = useColorScheme();
  const insets = useSafeAreaInsets();
  const pref = app.settings.theme;
  const toggleDark = () => app.updateSetting('theme', darkModeToggle(pref, system));
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Menüyü kapat" onPress={onClose} style={{ flex: 1, backgroundColor: alpha('#000000', 0.35) }}>
        <View style={{ position: 'absolute', top: insets.top + 64, right: space.lg, width: 280 }}>
          <Tile>
            <T v="caption">{app.profile?.name}</T>
            <MenuRow
              icon="moon"
              label="Koyu mod"
              onPress={toggleDark}
              right={<Switch value={isDark(pref, system)} onValueChange={toggleDark} accessibilityLabel="Koyu mod" trackColor={{ true: c.accent, false: alpha(c.text, 0.2) }} thumbColor="#FFFFFF" />}
            />
            <MenuRow
              icon="settings"
              label="Ayarlar"
              onPress={() => {
                onClose();
                router.push('/settings');
              }}
            />
            <MenuRow
              icon="people"
              label="Profil değiştir"
              onPress={async () => {
                onClose();
                await app.closeProfile();
                router.replace('/profiles');
              }}
            />
          </Tile>
        </View>
      </Pressable>
    </Modal>
  );
}

/** Sekme ekranlarının üst çubuğu: küçük BÜYÜK HARF üst başlık, başlık, sağda isteğe bağlı öğe + profil menüsü. */
export function TopBar({ title, caption, subtitle, right }: { title: string; caption?: string; subtitle?: string; right?: ReactNode }) {
  const app = useApp();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.lg }}>
      {title || caption ? (
        <View style={{ flex: 1 }}>
          {caption ? <T v="caption">{caption}</T> : null}
          <T v="display" accessibilityRole="header" style={{ fontSize: 28, lineHeight: 34 }}>
            {title}
          </T>
          {subtitle ? <T v="label">{subtitle}</T> : null}
        </View>
      ) : null}
      {right}
      <Pressable accessibilityRole="button" accessibilityLabel="Profil menüsü" onPress={() => setOpen(true)} hitSlop={4}>
        <Avatar name={app.profile?.name ?? '?'} />
      </Pressable>
      {open ? <ProfileMenu onClose={() => setOpen(false)} /> : null}
    </View>
  );
}
