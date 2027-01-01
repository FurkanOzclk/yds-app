#!/usr/bin/env bash
# Android release APK derler ve kendi anahtarınızla imzalar.
# Kullanım:  npm run build:apk        (app/ klasöründe)
# Çıktı:     app/dist/YDS-<sürüm>-<versionCode>.apk
#
# İmza anahtarı (keystore) depoya GİRMEZ; ilk çalıştırmada ~/.yds-app/ altına üretilir.
# Bu klasörü mutlaka yedekleyin: anahtar kaybolursa güncelleme mevcut kurulumun üstüne
# kurulamaz; uygulamayı silip yeniden kurmak gerekir ve bu da telefondaki ilerlemeyi siler.
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
KEY_DIR="${YDS_KEY_DIR:-$HOME/.yds-app}"
KEYSTORE="$KEY_DIR/yds-release.keystore"
PROPS="$KEY_DIR/keystore.properties"
ALIAS="yds"
ARCHS="${ARCHS:-arm64-v8a}"

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
if [ -z "${JAVA_HOME:-}" ] && [ -x /usr/libexec/java_home ]; then
  export JAVA_HOME="$(/usr/libexec/java_home -v 17 2>/dev/null || /usr/libexec/java_home)"
fi

# 1) İmza anahtarı
if [ ! -f "$KEYSTORE" ]; then
  echo "İmza anahtarı yok, oluşturuluyor: $KEYSTORE"
  mkdir -p "$KEY_DIR" && chmod 700 "$KEY_DIR"
  PASS="$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | head -c 24)"
  keytool -genkeypair -v -storetype PKCS12 -keystore "$KEYSTORE" -alias "$ALIAS" \
    -keyalg RSA -keysize 4096 -validity 36500 -storepass "$PASS" -keypass "$PASS" \
    -dname "CN=YDS App, O=Personal, C=TR" >/dev/null
  printf 'storePassword=%s\nkeyAlias=%s\n' "$PASS" "$ALIAS" > "$PROPS"
  chmod 600 "$KEYSTORE" "$PROPS"
  echo ">>> YEDEKLEYİN: $KEY_DIR (keystore + parola dosyası)"
fi
PASS="$(grep '^storePassword=' "$PROPS" | cut -d= -f2-)"

# 2) İçerik + yerel Android projesi
cd "$APP_DIR"
npm run content
npx expo prebuild --platform android --no-install >/dev/null
printf 'sdk.dir=%s\n' "$ANDROID_HOME" > android/local.properties

# 3) Derle ve imzala
cd android
./gradlew assembleRelease --console=plain -q \
  -PreactNativeArchitectures="$ARCHS" \
  -Pandroid.injected.signing.store.file="$KEYSTORE" \
  -Pandroid.injected.signing.store.password="$PASS" \
  -Pandroid.injected.signing.key.alias="$ALIAS" \
  -Pandroid.injected.signing.key.password="$PASS"

# 4) Çıktı
cd "$APP_DIR"
VERSION="$(node -p "require('./app.json').expo.version")"
CODE="$(node -p "require('./app.json').expo.android.versionCode")"
mkdir -p dist
OUT="dist/YDS-$VERSION-$CODE.apk"
cp android/app/build/outputs/apk/release/app-release.apk "$OUT"
APKSIGNER="$(ls "$ANDROID_HOME"/build-tools/*/apksigner | sort -V | tail -1)"
"$APKSIGNER" verify --print-certs "$OUT" | grep -E "Signer.*certificate (DN|SHA-256)"
echo "APK hazır: $APP_DIR/$OUT ($(du -h "$OUT" | cut -f1))"
