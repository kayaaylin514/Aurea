#!/bin/zsh
# Aurea Mac uygulamasını derler ve /Applications içine kurar.  Kullanım: ./mac/build.sh
set -e
cd "$(dirname "$0")"
OUT=build/Aurea.app
rm -rf build && mkdir -p $OUT/Contents/MacOS $OUT/Contents/Resources

swiftc -O main.swift -o $OUT/Contents/MacOS/Aurea -framework Cocoa -framework WebKit

# Uygulama simgesi (mac/icon.swift ile çizilir)
ICS=build/Aurea.iconset; mkdir -p $ICS
swift icon.swift build/icon-1024.png 1024 mac
for s in 16 32 128 256 512; do
  sips -z $s $s build/icon-1024.png --out $ICS/icon_${s}x${s}.png >/dev/null
  d=$((s*2)); sips -z $d $d build/icon-1024.png --out $ICS/icon_${s}x${s}@2x.png >/dev/null
done
iconutil -c icns $ICS -o $OUT/Contents/Resources/Aurea.icns

cat > $OUT/Contents/Info.plist <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Aurea</string>
  <key>CFBundleDisplayName</key><string>Aurea</string>
  <key>CFBundleIdentifier</key><string>io.github.kayaaylin514.aurea</string>
  <key>CFBundleExecutable</key><string>Aurea</string>
  <key>CFBundleIconFile</key><string>Aurea</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.healthcare-fitness</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSHumanReadableCopyright</key><string>© 2026 Aurea</string>
  <key>NSMicrophoneUsageDescription</key><string>Aurea sesli asistanı seni duyabilsin diye mikrofonu kullanır.</string>
  <key>NSSpeechRecognitionUsageDescription</key><string>Aurea, söylediklerini yazıya çevirmek için konuşma tanımayı kullanır.</string>
  <key>CFBundleURLTypes</key><array><dict>
    <key>CFBundleURLName</key><string>io.github.kayaaylin514.aurea</string>
    <key>CFBundleURLSchemes</key><array><string>aurea</string></array>
  </dict></array>
</dict></plist>
PLIST

codesign --force --deep -s - $OUT
rm -rf /Applications/Aurea.app
cp -R $OUT /Applications/Aurea.app
echo "Kuruldu: /Applications/Aurea.app"
