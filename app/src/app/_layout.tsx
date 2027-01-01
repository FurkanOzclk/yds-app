import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { syncReminders } from '../services/notifications';
import { AppProvider, useApp } from '../state/app';
import { ThemeProvider, useTheme } from '../theme';

function ReminderSync() {
  const app = useApp();
  const t = app.profile ? app.today() : null;
  const s = app.settings;
  // Çalıştıkça (her 5 kartta) yeniden planlanır: yeni öğrenilen kelimeler bildirimlere girer.
  const key = [
    app.profile?.id,
    s.reminderEnabled,
    s.reminderTime,
    s.reminderMode,
    s.intervalStart,
    s.intervalEnd,
    s.intervalMinutes,
    s.intervalDays.join(','),
    t?.complete,
    t?.streak,
    Math.floor((t?.doneToday ?? 0) / 5),
  ].join('|');
  useEffect(() => {
    syncReminders(app).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

/** Bildirime dokununca ilgili ekran: aynı profil açıksa doğrudan, değilse profil seçimi. */
function NotificationRouter() {
  const app = useApp();
  const last = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!last) return;
    const id = last.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const data = last.notification.request.content.data as { profileId?: string; url?: string };
    if (data?.profileId && app.profile?.id === data.profileId && data.url) router.push(data.url as never);
    else if (data?.profileId && app.profile?.id !== data.profileId) router.replace('/profiles');
  }, [last, app]);
  return null;
}

function Themed() {
  const app = useApp();
  return (
    <ThemeProvider pref={app.profile ? app.settings.theme : app.lastThemePref}>
      <Inner />
    </ThemeProvider>
  );
}

function Inner() {
  const { c, dark } = useTheme();
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <ReminderSync />
      <NotificationRouter />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Themed />
      </AppProvider>
    </SafeAreaProvider>
  );
}
