#!/bin/zsh
# Aurea · tam, şifreli yedek (Mac)
# Kullanım:  ./mac/yedekle.sh  [hedef klasör]      (varsayılan: OneDrive/Aurea Backup)
#
# Yedeğe girenler (tek bir AES-256 şifreli .dmg içinde):
#   1-kaynak-kod/      Aurea proje klasörü (git geçmişi dahil) + Aurea.bundle (git'in tek dosyalık tam kopyası)
#   2-uygulama/        /Applications/Aurea.app
#   3-uygulama-verisi/ ~/Library/WebKit/io.github.kayaaylin514.aurea  (kayıtlar, fotoğraflar, PDF'ler — ham hali)
#   4-okunabilir/      aynı verinin okunabilir kopyası: aurea-veriler.json + fotograflar/ + dosyalar/
#   5-belgeler/        geliştirme planları
#   ICERIK.txt, NASIL-GERI-YUKLENIR.txt, MANIFEST.sha256 (her dosyanın SHA-256'sı)
# Şifre macOS Anahtar Zinciri'nde "Aurea Backup" adıyla saklanır (yoksa güçlü bir şifre üretilir).
# Orijinal dosyalara yalnızca okumak için dokunulur; hiçbir şey silinmez ya da değiştirilmez.
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
DATA="$HOME/Library/WebKit/io.github.kayaaylin514.aurea"
APP="/Applications/Aurea.app"
KC_SERVICE="Aurea Backup"
TS="$(date +%Y-%m-%d_%H%M)"
NAME="Aurea-Yedek-$TS"

if [[ $# -ge 1 ]]; then DEST="$1"; else
  OD=( "$HOME"/Library/CloudStorage/OneDrive*(N/) )
  [[ ${#OD} -ge 1 ]] || { echo "OneDrive klasörü bulunamadı; hedef klasörü argüman olarak ver."; exit 1; }
  DEST="${OD[1]}/Aurea Backup"
fi

if pgrep -x Aurea >/dev/null; then
  echo "Aurea açık. Verinin tutarlı kopyalanması için önce Aurea'yı kapat (⌘Q), sonra tekrar çalıştır."; exit 1
fi
[[ -d "$DATA" ]] || { echo "Veri klasörü yok: $DATA"; exit 1; }

WORK="$(mktemp -d "${TMPDIR:-/tmp}/aurea-yedek.XXXXXX")"
STAGE="$WORK/$NAME"
MNT="$WORK/mnt"
cleanup() { hdiutil detach "$MNT" -quiet 2>/dev/null || true; rm -rf "${WORK:?}"; }
trap cleanup EXIT
mkdir -p "$STAGE"/{1-kaynak-kod,2-uygulama,3-uygulama-verisi,4-okunabilir,5-belgeler} "$MNT"

echo "• Kaynak kod"
ditto "$REPO" "$STAGE/1-kaynak-kod/Aurea"
git -C "$REPO" bundle create "$STAGE/1-kaynak-kod/Aurea.bundle" --all -q 2>/dev/null || git -C "$REPO" bundle create "$STAGE/1-kaynak-kod/Aurea.bundle" --all
echo "• Uygulama"
[[ -d "$APP" ]] && ditto "$APP" "$STAGE/2-uygulama/Aurea.app"
echo "• Uygulama verisi"
ditto "$DATA" "$STAGE/3-uygulama-verisi/io.github.kayaaylin514.aurea"
echo "• Belgeler"
for f in "$HOME/Documents/AUREA_GELISTIRME_PLANI.md" "$HOME/Documents/AUREA_APPLE_PLANI.md"; do [[ -f "$f" ]] && cp "$f" "$STAGE/5-belgeler/"; done

echo "• Okunabilir kopya"
/usr/bin/python3 -I - "$STAGE" <<'PY'
import sqlite3, json, os, sys, glob, shutil, struct
stage = sys.argv[1]
src = os.path.join(stage, "3-uygulama-verisi")
out = os.path.join(stage, "4-okunabilir")
tmp = os.path.join(out, ".tmp"); os.makedirs(tmp)
def copydb(path):  # WAL dahil geçici kopyadan oku (yedekteki ham kopya hiç değişmesin)
    d = os.path.join(tmp, str(len(os.listdir(tmp))))
    os.makedirs(d)
    for f in glob.glob(path + "*"): shutil.copy2(f, d)
    return sqlite3.connect(os.path.join(d, os.path.basename(path)))
info = {"localStorage": {}, "stores": {}}
ls = glob.glob(os.path.join(src, "**/LocalStorage/localstorage.sqlite3"), recursive=True)
data = {}
for p in ls:
    for k, v in copydb(p).execute("select key, value from ItemTable"):
        s = bytes(v).decode("utf-16-le") if isinstance(v, (bytes, bytearray)) else str(v)
        try: data[k] = json.loads(s)
        except Exception: data[k] = s
info["localStorage"] = {"keys": len(data)}
json.dump(data, open(os.path.join(out, "aurea-veriler.json"), "w"), ensure_ascii=False, indent=1)
def decode_key(b):
    b = bytes(b)
    if len(b) >= 6 and b[1] == 0x60:
        n = struct.unpack("<I", b[2:6])[0]; return b[6:6 + 2 * n].decode("utf-16-le")
    if len(b) >= 10 and b[1] == 0x40: return repr(struct.unpack("<d", b[2:10])[0])
    return b.hex()
def ext(path):
    h = open(path, "rb").read(16)
    if h.startswith(b"\xff\xd8"): return "jpg"
    if h.startswith(b"\x89PNG"): return "png"
    if h.startswith(b"%PDF"): return "pdf"
    if h[:4] == b"RIFF" and h[8:12] == b"WEBP": return "webp"
    if h[4:8] == b"ftyp": return "heic"
    if h.startswith(b"GIF8"): return "gif"
    return "bin"
for p in glob.glob(os.path.join(src, "**/IndexedDB/*/IndexedDB.sqlite3"), recursive=True):
    c = copydb(p); d = os.path.dirname(p)
    stores = dict(c.execute("select id, name from ObjectStoreInfo"))
    q = """select r.objectStoreID, cast(r.key as blob), f.fileName from Records r
           left join BlobRecords b on b.objectStoreRow = r.rowid
           left join BlobFiles f on f.blobURL = b.blobURL"""
    for sid, key, fn in c.execute(q):
        st = stores.get(sid, str(sid)); s = info["stores"].setdefault(st, {"records": 0, "files": 0, "bytes": 0, "missing": 0})
        s["records"] += 1
        if not fn: continue
        fp = os.path.join(d, fn)
        if not os.path.exists(fp): s["missing"] += 1; continue
        name = decode_key(key).replace("/", "_").replace(":", "_")[:120]
        dst_dir = os.path.join(out, {"photos": "fotograflar", "files": "dosyalar"}.get(st, st)); os.makedirs(dst_dir, exist_ok=True)
        shutil.copy2(fp, os.path.join(dst_dir, f"{name}.{ext(fp)}"))
        s["files"] += 1; s["bytes"] += os.path.getsize(fp)
shutil.rmtree(tmp)
json.dump(info, open(os.path.join(out, "sayilar.json"), "w"), indent=1)
print(json.dumps(info))
PY

COMMIT="$(git -C "$REPO" log -1 --format='%h %ad %s' --date=format:'%Y-%m-%d %H:%M')"
cat > "$STAGE/ICERIK.txt" <<TXT
AUREA TAM YEDEĞİ — $TS
Kaynak kod son commit: $COMMIT
Sayılar: $(cat "$STAGE/4-okunabilir/sayilar.json" | tr -d '\n ')
Boyutlar:
$(cd "$STAGE" && du -sh 1-kaynak-kod 2-uygulama 3-uygulama-verisi 4-okunabilir 5-belgeler)
TXT
cat > "$STAGE/NASIL-GERI-YUKLENIR.txt" <<'TXT'
AUREA YEDEĞİNİ GERİ YÜKLEME

A) Uygulama içinden (önerilen, Ayarlar → Yedekleme özelliği olan sürümlerde):
   Aurea → Menü → Ayarlar → Yedekten geri yükle → Aurea-Yedek-….zip dosyasını seç.

B) Bu tam yedekten (Mac verisini olduğu gibi geri koymak):
   1. Aurea uygulamasını kapat (⌘Q).
   2. Finder → Git → Klasöre Git (⇧⌘G) → ~/Library/WebKit/
   3. Mevcut "io.github.kayaaylin514.aurea" klasörünün ADINI DEĞİŞTİR (silme), ör. "…aurea-eski".
   4. Bu yedekteki 3-uygulama-verisi/io.github.kayaaylin514.aurea klasörünü ~/Library/WebKit/ içine kopyala.
   5. Aurea'yı aç. Her şey yerindeyse eski klasörü daha sonra silebilirsin.

C) Uygulama kaybolduysa: 2-uygulama/Aurea.app → Uygulamalar klasörüne sürükle.
   Ya da kaynak koddan: 1-kaynak-kod/Aurea içinde Terminal'de ./mac/build.sh

D) Kaynak kod: 1-kaynak-kod/Aurea (git geçmişiyle). Tek dosyadan da açılır:  git clone Aurea.bundle Aurea

Okunabilir kopya: 4-okunabilir/aurea-veriler.json (tüm kayıtlar), fotograflar/, dosyalar/
Doğrulama: Terminal'de bu klasörde  shasum -a 256 -c MANIFEST.sha256
TXT

echo "• Doğrulama listesi"
( cd "$STAGE" && find . -type f ! -name MANIFEST.sha256 -print0 | sort -z | xargs -0 shasum -a 256 > MANIFEST.sha256 )
NFILES=$(wc -l < "$STAGE/MANIFEST.sha256" | tr -d ' ')

echo "• Şifreli disk görüntüsü"
if ! PW="$(security find-generic-password -s "$KC_SERVICE" -a "$USER" -w 2>/dev/null)"; then
  PW="$(openssl rand -base64 33 | tr -d '/+=\n' | cut -c1-32)"
  security add-generic-password -s "$KC_SERVICE" -a "$USER" -l "$KC_SERVICE" -j "Aurea yedek disk görüntülerinin (.dmg) şifresi" -w "$PW"
  echo "  Yeni şifre üretildi ve Anahtar Zinciri'ne \"$KC_SERVICE\" adıyla kaydedildi."
fi
DMG="$WORK/$NAME.dmg"
printf '%s' "$PW" | hdiutil create -quiet -srcfolder "$STAGE" -volname "$NAME" -encryption AES-256 -stdinpass -format UDZO -fs APFS "$DMG"

echo "• Disk görüntüsü doğrulanıyor (açılıp tüm dosyalar kontrol ediliyor)"
hdiutil verify -quiet "$DMG" 2>/dev/null || true
printf '%s' "$PW" | hdiutil attach -quiet -readonly -nobrowse -stdinpass -mountpoint "$MNT" "$DMG"
( cd "$MNT/$NAME" 2>/dev/null || cd "$MNT"; shasum -a 256 -c --quiet MANIFEST.sha256 )
hdiutil detach -quiet "$MNT"
unset PW

echo "• Hedefe kopyalanıyor: $DEST"
mkdir -p "$DEST"
cp "$DMG" "$DEST/"
SUM="$(shasum -a 256 "$DMG" | cut -d' ' -f1)"
[[ "$(shasum -a 256 "$DEST/$NAME.dmg" | cut -d' ' -f1)" == "$SUM" ]] || { echo "HATA: hedefteki kopya farklı!"; exit 1; }
echo "$SUM  $NAME.dmg" > "$DEST/$NAME.dmg.sha256"
SIZE="$(du -h "$DEST/$NAME.dmg" | cut -f1)"
echo "TAMAM: $DEST/$NAME.dmg ($SIZE, $NFILES dosya, SHA-256 $SUM)"
