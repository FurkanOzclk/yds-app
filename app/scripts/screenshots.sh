#!/usr/bin/env bash
# Android emülatöründe §6.1 boyutlarında ekran görüntüsü alır (tek AVD, `wm size/density` ile).
# Önkoşul: emülatör açık, APK kurulu, bir profil AÇIK (uygulama kapatılmaz; boyut canlı değişir).
# Kullanım: bash scripts/screenshots.sh [ekran...]   (varsayılan: today words word study quiz settings stats celebrate questions strategy practice practice-cloze tactics profiles)
set -euo pipefail
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
ADB="$ANDROID_HOME/platform-tools/adb"
PKG="com.furkanozclk.ydsapp"
OUT="$(cd "$(dirname "$0")/.." && pwd)/docs/screenshots/android"
mkdir -p "$OUT"
SCREENS=("${@:-today words word study quiz settings stats celebrate questions strategy practice practice-cloze tactics profiles}")
read -r -a SCREENS <<< "${SCREENS[*]}"

# ad  genişlik_dp  yükseklik_dp  yazı_ölçeği
SIZES=(
  "320x568 320 568 1.0"
  "360x800 360 800 1.0"
  "430x932 430 932 1.0"
  "820x1180 820 1180 1.0"
  "1180x820 1180 820 1.0"
  "360x800-font1.3 360 800 1.3"
)

route() {
  case "$1" in
    quiz) echo "quiz?mode=en_tr" ;;
    word) echo "word/identify" ;;
    study) echo "study?extra=1" ;;
    strategy) echo "strategy/reading" ;;
    practice) echo "practice?type=reading" ;;
    practice-cloze) echo "practice?type=cloze" ;;
    *) echo "$1" ;;
  esac
}

for s in "${SIZES[@]}"; do
  read -r name w h fs <<< "$s"
  "$ADB" shell wm density 320
  "$ADB" shell wm size "$((w * 2))x$((h * 2))"
  "$ADB" shell settings put system font_scale "$fs"
  sleep 2
  for scr in "${SCREENS[@]}"; do
    "$ADB" shell am start -W -a android.intent.action.VIEW -d "ydsapp:///$(route "$scr")" "$PKG" >/dev/null
    sleep 3
    "$ADB" exec-out screencap -p > "$OUT/$scr-$name.png"
    echo "$OUT/$scr-$name.png"
  done
done
"$ADB" shell wm size reset
"$ADB" shell wm density reset
"$ADB" shell settings put system font_scale 1.0
