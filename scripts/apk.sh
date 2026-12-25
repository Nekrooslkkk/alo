#!/usr/bin/env bash
# ALÓ! · scripts/apk.sh VERSION — arma descargas/Alo.apk sin Gradle: aapt2 → javac → d8 → zipalign → apksigner.
# La primera vez baja de Google las build-tools 34 y la plataforma android-34 (unos 120 MB) a $ALO_ANDROID_SDK.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"; cd "$RAIZ"
VERSION="${1:?falta la versión}"
SDK="${ALO_ANDROID_SDK:-$HOME/.cache/alo-android-sdk}"
mkdir -p "$SDK"
for z in build-tools_r34-linux.zip platform-34-ext7_r03.zip; do
  [ -f "$SDK/$z" ] || curl -sSL -o "$SDK/$z" "https://dl.google.com/android/repository/$z"
done
[ -d "$SDK/bt" ] || unzip -q "$SDK/build-tools_r34-linux.zip" -d "$SDK/bt"
[ -d "$SDK/pl" ] || unzip -q "$SDK/platform-34-ext7_r03.zip" -d "$SDK/pl"
BT="$(ls -d "$SDK"/bt/*/ | head -1)"; JAR="$(ls "$SDK"/pl/*/android.jar | head -1)"

OUT=android/build
rm -rf "$OUT" android/assets; mkdir -p "$OUT"/{gen,clases,dex,res,src}
# íconos del lanzador (salen de img/iconos, que dibuja scripts/iconos.js)
for d in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  mkdir -p "$OUT/res/mipmap-${d%%:*}"; cp "img/iconos/alo-${d##*:}.png" "$OUT/res/mipmap-${d%%:*}/ic_launcher.png"
done
cp -r android/res/* "$OUT/res/"
bash scripts/empaquetar.sh app android/assets/app
cp -r android/src/* "$OUT/src/"
sed -i "s/static final String VERSION = \"[^\"]*\"/static final String VERSION = \"$VERSION\"/" "$OUT/src/cl/nekrodeinas/alo/MainActivity.java"
# solo para probar en un Android simulado: otra dirección de descargas y el puente de mentira (nunca para publicar)
SALIDA=descargas/Alo.apk; MANIFIESTO=android/AndroidManifest.xml
if [ -n "${ALO_APK_PRUEBA:-}" ]; then
  SALIDA=dist/Alo-prueba.apk; MANIFIESTO="$OUT/manifiesto.xml"
  sed -i "s#DESCARGAS = \"[^\"]*\"#DESCARGAS = \"$ALO_APK_PRUEBA\"#" "$OUT/src/cl/nekrodeinas/alo/Actualizador.java"
  sed -i "s#e.put(\"ALO_SUPERVISADO\", \"1\");#e.put(\"ALO_SUPERVISADO\", \"1\"); e.put(\"ALO_PUENTE_PRUEBA\", \"1\"); e.put(\"ALO_DESCARGAS\", \"$ALO_APK_PRUEBA\");#" "$OUT/src/cl/nekrodeinas/alo/Motor.java"
  sed -i "s#web = new WebView(this);#WebView.setWebContentsDebuggingEnabled(true); web = new WebView(this);#" "$OUT/src/cl/nekrodeinas/alo/MainActivity.java"
  cp test/droide/Prueba.java "$OUT/src/cl/nekrodeinas/alo/"
  sed -i 's#url.startsWith("https://")#url.startsWith("http")#' "$OUT/src/cl/nekrodeinas/alo/InstaladorApk.java"
  sed 's#</application>#<activity android:name=".Prueba" android:exported="true" android:theme="@android:style/Theme.Translucent.NoTitleBar" android:launchMode="singleInstance" android:excludeFromRecents="true" /></application>#' android/AndroidManifest.xml > "$OUT/manifiesto.xml"
fi
VC=$(echo "$VERSION" | awk -F. '{print ($1*10000+$2*100+$3)*100+$4}')

"$BT/aapt2" compile --dir "$OUT/res" -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$JAR" --manifest "$MANIFIESTO" -A android/assets \
  --min-sdk-version 24 --target-sdk-version 34 --version-code "$VC" --version-name "$VERSION" --java "$OUT/gen" "$OUT/res.zip"
# -parameters: el javac de Java 21 deja parámetros sin nombre que hacen caer al d8 de las build-tools 34
javac -nowarn -Xlint:-options -parameters -source 8 -target 8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -cp "$JAR" -d "$OUT/clases" $(find "$OUT/src" "$OUT/gen" -name '*.java')
"$BT/d8" --lib "$JAR" --min-api 24 --release --output "$OUT/dex" $(find "$OUT/clases" -name '*.class')
(cd "$OUT/dex" && zip -q -j ../base.apk classes.dex)
"$BT/zipalign" -p -f 4 "$OUT/base.apk" "$OUT/alineada.apk"
# llave de PRUEBA (está en el repo a propósito, para que cualquier sesión pueda sacar actualizaciones que se instalen
# encima). Antes de repartir la app a mucha gente o subirla a Play: llave privada nueva, fuera del repo.
[ -f android/alo-pruebas.jks ] || keytool -genkeypair -keystore android/alo-pruebas.jks -alias alo -keyalg RSA -keysize 2048 \
  -validity 10000 -storepass alo-pruebas -keypass alo-pruebas -dname "CN=Alo, O=Nekrodeinas, C=CL"
mkdir -p descargas
"$BT/apksigner" sign --v4-signing-enabled false --ks android/alo-pruebas.jks --ks-pass pass:alo-pruebas --key-pass pass:alo-pruebas --ks-key-alias alo \
  --out "$SALIDA" "$OUT/alineada.apk"
"$BT/apksigner" verify --print-certs "$SALIDA" > "$OUT/firma.txt"; head -3 "$OUT/firma.txt"
"$BT/aapt2" dump badging "$SALIDA" > "$OUT/badging.txt"; head -4 "$OUT/badging.txt"
ls -la "$SALIDA"
