import { z } from 'zod';
import type { ProfileStore } from '../db/profileStore';
import type { AppEvent, SettingRow } from '../db/types';

export const BACKUP_FORMAT = 'yds-backup';
export const BACKUP_VERSION = 1;

const EventSchema = z.object({
  id: z.string().min(10),
  device_id: z.string(),
  ts: z.number(),
  // Bilinmeyen (ileri sürüm) olay tipleri reddedilmez; hesaplamalar tanımadıklarını yok sayar.
  type: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
});

const BackupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  exported_at: z.number(),
  device_id: z.string(),
  profile: z.object({ name: z.string() }),
  settings: z.array(z.object({ key: z.string(), value: z.unknown(), updated_at: z.number() })),
  events: z.array(EventSchema),
});

export type BackupV1 = z.infer<typeof BackupSchema>;

export function buildBackup(
  profile: { name: string },
  settings: SettingRow[],
  events: AppEvent[],
  deviceId: string,
  now = Date.now(),
): BackupV1 {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exported_at: now,
    device_id: deviceId,
    profile: { name: profile.name },
    // Yedek zamanı ayarı yedeğe girmez; geri yüklenen cihazın kendi yedek geçmişi korunur.
    settings: settings.filter((s) => s.key !== 'lastBackupAt'),
    events,
  };
}

export function parseBackup(json: string): BackupV1 {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error('Dosya okunamadı: geçerli bir JSON değil.');
  }
  const r = raw as { format?: unknown; version?: unknown };
  if (!raw || typeof raw !== 'object' || r.format !== BACKUP_FORMAT) {
    throw new Error('Bu bir YDS yedek dosyası değil.');
  }
  if (r.version !== BACKUP_VERSION) {
    throw new Error(`Yedek sürümü desteklenmiyor (${String(r.version)}). Uygulamayı güncelleyin.`);
  }
  const parsed = BackupSchema.safeParse(raw);
  if (!parsed.success) throw new Error('Yedek dosyası bozuk: ' + parsed.error.issues[0]?.message);
  return parsed.data;
}

/** Varsayılan birleştirme: aynı id'li olay eklenmez, ayarlarda son yazan kazanır. */
export async function applyBackup(
  store: ProfileStore,
  backup: BackupV1,
  mode: 'merge' | 'replace',
): Promise<{ added: number }> {
  if (mode === 'replace') {
    // Silme ve yazma tek işlemde: yazma başarısız olursa yerel veri korunur.
    const added = await store.replaceAll(backup.events as AppEvent[], backup.settings as SettingRow[]);
    return { added };
  }
  const added = await store.importEvents(backup.events as AppEvent[]);
  await store.importSettings(backup.settings as SettingRow[]);
  return { added };
}
