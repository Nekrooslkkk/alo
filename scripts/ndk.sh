# ALÓ! · scripts/ndk.sh — el compilador de Android (NDK de Google), para armar el servidor y los puentes que corren EN el celu.
# Se usa con «source». Lo baja una vez (unos 700 MB) si no está. Deja listo:  para_android arm64|x86_64 comando…
NDK="${ALO_ANDROID_NDK:-${ALO_ANDROID_SDK:-$HOME/.cache/alo-android-sdk}/android-ndk-r27d}"
if [ ! -d "$NDK/toolchains" ]; then
  echo "bajando el NDK de Android (una vez)…"; mkdir -p "$(dirname "$NDK")"
  curl -fsSL -o "$NDK.zip" https://dl.google.com/android/repository/android-ndk-r27d-linux.zip
  unzip -q "$NDK.zip" -d "$(dirname "$NDK")"; rm -f "$NDK.zip"
fi
# con cgo: así los nombres de internet los resuelve Android mismo (en Android no existe /etc/resolv.conf)
para_android() {
  local b="$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin" t=aarch64 g=arm64
  [ "$1" = x86_64 ] && t=x86_64 && g=amd64
  shift
  GOOS=android GOARCH=$g CGO_ENABLED=1 CC="$b/$t-linux-android24-clang" CXX="$b/$t-linux-android24-clang++" "$@"
}
