#!/usr/bin/env python3
# ALÓ! · scripts/voz/cortar.py — de los wav que hace decir.py a los mp3 de la app: sin silencios de más, todas al mismo volumen.   (pip install soundfile numpy; y ffmpeg)
#   python3 scripts/voz/cortar.py wav/ voz/mapa/ .05        (el último número: cuánto silencio queda al final)
import glob, os, subprocess, sys
import numpy as np, soundfile as sf
FILTRO = "highpass=f=80,equalizer=f=3200:t=q:w=1:g=1,acompressor=threshold=-20dB:ratio=2:attack=8:release=120:makeup=1.5,alimiter=limit=0.89,aresample=44100"
de, a, cola = sys.argv[1], sys.argv[2], float(sys.argv[3]); os.makedirs(a, exist_ok=True)
for f in sorted(glob.glob(de + "/*.wav")):
    x, sr = sf.read(f); x = x if x.ndim == 1 else x.mean(1); w = int(.01 * sr); e = np.array([np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, len(x) - w, w)])
    suena = np.where(e > max(.004, e.max() * .02))[0]; i, z = suena[0], suena[-1] + 1
    # las pausas de adentro, a lo más 0,42 s
    o, j = [], i
    while j < z:
        m = j
        while m < z and (e[m] > e.max() * .02) == (e[j] > e.max() * .02): m += 1
        t = x[j * w:m * w]; mx = int(.42 * sr); o.append(np.concatenate([t[:mx // 2], t[-mx // 2:]]) if e[j] <= e.max() * .02 and len(t) > mx else t); j = m
    y = np.concatenate([np.zeros(int(.02 * sr))] + o + [np.zeros(int(cola * sr))]); fuerte = np.abs(y) > .02; y = np.tanh(y * (.15 / np.sqrt(np.mean(y[fuerte] ** 2))) / .9) * .9; tmp = os.path.join(a, "tmp.wav"); sf.write(tmp, y, sr)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", FILTRO, "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", os.path.join(a, os.path.basename(f)[:-4] + ".mp3")], check=True); os.remove(tmp)
print(len(glob.glob(a + "/*.mp3")), "mp3 en", a)
