import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { planIntervalReminders, planReminders, profileBudget } from '../lib/reminders';
import { studyDay } from '../lib/dates';
import type { AppController } from '../state/controller';

const CHANNEL = 'daily';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function hasPermission(): Promise<boolean> {
  const p = await Notifications.getPermissionsAsync();
  return p.granted;
}

/** Sistem izin penceresini açar (açıklama metni çağıran ekranda gösterilir). */
export async function requestPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Günlük hatırlatma',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const p = await Notifications.requestPermissionsAsync();
  return p.granted;
}

async function cancelFor(profileId: string) {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of all) {
    const id = n.identifier;
    if (id.startsWith(`rem-${profileId}-`) || id.startsWith(`streak-${profileId}-`)) {
      await Notifications.cancelScheduledNotificationAsync(id);
    }
  }
}

/**
 * Açık profilin hatırlatmalarını yeniden planlar (§8). Diğer profillerin bildirimlerine dokunmaz.
 * Uygulama açılışında, gün tamamlandığında ve ayar değişince çağrılır.
 */
export async function syncReminders(ctl: AppController): Promise<void> {
  const p = ctl.profile;
  if (!p) return;
  await cancelFor(p.id);
  const s = ctl.settings;
  if (!s.reminderEnabled || !(await hasPermission())) return;
  const t = ctl.today();
  const g = ctl.game();
  if (s.reminderMode === 'interval') {
    const plan = planIntervalReminders({
      profileId: p.id,
      name: p.name,
      start: s.intervalStart,
      end: s.intervalEnd,
      everyMin: s.intervalMinutes,
      days: s.intervalDays,
      todayGoalMet: t.complete || g.todayXp >= g.dailyGoal,
      now: Date.now(),
      // Tüm profillerin toplamı iOS'un 64 bekleyen bildirim sınırını aşmasın.
      budget: profileBudget(ctl.profiles.length),
      info: {
        due: t.due,
        xpLeft: Math.max(0, g.dailyGoal - g.todayXp),
        wordOfDay: (day) => (day === studyDay(Date.now()) ? g.wordOfDay?.lemma ?? null : null),
        learned: ctl.recentLearned(),
      },
    });
    for (const r of plan.weekly) {
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body, data: { profileId: p.id, url: r.url } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: r.weekday, hour: r.hour, minute: r.minute, channelId: CHANNEL },
      });
    }
    for (const r of plan.oneShots) {
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body, data: { profileId: p.id, url: r.url } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(r.at), channelId: CHANNEL },
      });
    }
    return;
  }
  const plan = planReminders({
    profileId: p.id,
    name: p.name,
    time: s.reminderTime,
    enabled: s.reminderEnabled,
    streakReminder: s.streakReminder,
    streak: t.streak,
    todayComplete: t.complete,
    now: Date.now(),
  });
  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, data: { profileId: p.id, url: '/today' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: r.weekday, hour: r.hour, minute: r.minute, channelId: CHANNEL },
    });
  }
}

export async function cancelProfileReminders(profileId: string) {
  await cancelFor(profileId);
}
