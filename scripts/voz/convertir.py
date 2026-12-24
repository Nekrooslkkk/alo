#!/usr/bin/env python3
# ALÓ! · scripts/voz/convertir.py — una grabación de Vicente → la voz de Aló! (0.9.12).
# Uso: python3 scripts/voz/convertir.py carpeta-con-wav carpeta-de-salida      (pip install praat-parselmouth soundfile numpy; y ffmpeg)
# Cada wav es una frase ya cortada, con su nombre (hola.wav → hola.mp3). No inventa nada: es la misma grabación con el tono más arriba (161 → 208 Hz) y la caja de
# la voz más chica (formantes × 1,18). Se probó también con IA (Chatterbox VC): sonaba parecido, pero se entendía peor (32 % de palabras mal oídas, contra 7 %).
# La grabación original NO va en el repo (es público): solo la voz ya convertida.
import glob, os, subprocess, sys
import numpy as np, parselmouth, soundfile as sf
from parselmouth.praat import call
TONO, FORMANTES, ENTONACION, PAUSA = 208, 1.18, 1.15, .34
FILTRO = "highpass=f=95,equalizer=f=240:t=q:w=1:g=-2,equalizer=f=3400:t=q:w=1.1:g=2.2,equalizer=f=9500:t=q:w=.8:g=1.8,deesser=i=0.25,acompressor=threshold=-21dB:ratio=2.6:attack=8:release=130:makeup=2,aecho=0.9:0.9:19|31:0.05|0.035,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=44100"
de, a = sys.argv[1:3]; os.makedirs(a, exist_ok=True)
for f in sorted(glob.glob(de + "/*.wav")):
    x, sr = sf.read(f); x = x if x.ndim == 1 else x.mean(1); w = int(.01 * sr)
    # las pausas de adentro, a lo más un tercio de segundo: si no, suena frenado
    baja = [np.sqrt(np.mean(x[j:j + w] ** 2)) < 10 ** (-38 / 20) for j in range(0, len(x) - w, w)]; o, j = [], 0
    while j < len(baja):
        m = j
        while m < len(baja) and baja[m] == baja[j]: m += 1
        t = x[j * w:m * w]; mx = int(PAUSA * sr); o.append(np.concatenate([t[:mx // 2], t[-mx // 2:]]) if baja[j] and len(t) > mx else t); j = m
    x = np.concatenate(o); x = np.clip(x * .1 / np.sqrt(np.mean(x ** 2)), -.98, .98)
    y = call(parselmouth.Sound(x, sr), "Change gender", 70, 340, FORMANTES, TONO, ENTONACION, 1.0); tmp = os.path.join(a, "tmp.wav"); y.save(tmp, "WAV")
    n = os.path.join(a, os.path.basename(f)[:-4] + ".mp3"); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", FILTRO, "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", n], check=True); print(n)
