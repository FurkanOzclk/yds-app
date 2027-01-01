import { Alert } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { parseBackup } from '../lib/backup';
import { dayKey } from '../lib/dates';
import type { AppController } from '../state/controller';

const slug = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşü]/g, (ch) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'profil';

/** Profilin tüm ilerlemesini JSON olarak paylaşım menüsüne verir (Drive, Dosyalar, WhatsApp…). */
export async function shareBackup(ctl: AppController): Promise<void> {
  const b = await ctl.exportBackup();
  const name = `yds-yedek-${slug(ctl.profile?.name ?? '')}-${dayKey(Date.now())}.json`;
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  await f.write(JSON.stringify(b));
  await Sharing.shareAsync(f.uri, { mimeType: 'application/json', dialogTitle: 'Yedeği kaydet', UTI: 'public.json' });
  // Paylaşım menüsü vazgeçildiğini bildirmez: yedek tarihi yalnızca kullanıcı onaylarsa güncellenir.
  const saved = await new Promise<boolean>((resolve) =>
    Alert.alert('Yedek kaydedildi mi?', 'Dosyayı Drive, Dosyalar ya da başka bir yere kaydettiysen "Evet"e dokun.', [
      { text: 'Hayır', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Evet', onPress: () => resolve(true) },
    ]),
  );
  if (saved) await ctl.markBackedUp();
}

/** Dosya seçtirir ve yedeği açık profile uygular. Vazgeçilirse null döner. */
export async function pickAndImport(ctl: AppController, mode: 'merge' | 'replace'): Promise<{ added: number } | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (r.canceled || !r.assets?.[0]) return null;
  const text = await new File(r.assets[0].uri).text();
  const backup = parseBackup(text);
  return ctl.importBackup(backup, mode);
}
