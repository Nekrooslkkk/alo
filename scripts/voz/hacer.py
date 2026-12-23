#!/usr/bin/env python3
"""ALÓ! · scripts/voz/hacer.py — graba la voz del Paseo (voz/*.mp3) desde textos.json.

  pip install piper-tts   (y ffmpeg)
  python3 scripts/voz/hacer.py es_MX-ald-medium.onnx [una_sola]

Voz: «ald», español de México, de Piper (huggingface.co/rhasspy/piper-voices). Datos: Ald_Mexican_Spanish_speech_dataset, dominio público (Unlicense)."""
import json, os, subprocess, sys, wave
from piper_tts import PiperVoice, SynthesisConfig
AQUI = os.path.dirname(os.path.abspath(__file__)); SAL = os.path.join(AQUI, "..", "..", "voz")
v = PiperVoice.load(sys.argv[1]); solo = sys.argv[2:]
for k, x in json.load(open(os.path.join(AQUI, "textos.json"), encoding="utf-8")).items():
    if solo and k not in solo: continue
    w = os.path.join(SAL, k + ".wav"); m = os.path.join(SAL, k + ".mp3")
    with wave.open(w, "wb") as f: v.synthesize_wav(x, f, syn_config=SynthesisConfig(noise_scale=.5, noise_w_scale=.333, length_scale=1.04))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", w, "-af", "highpass=f=80,equalizer=f=180:t=q:w=1:g=2,equalizer=f=3200:t=q:w=1.2:g=2.5,acompressor=threshold=-18dB:ratio=2.5:attack=8:release=120,loudnorm=I=-16:TP=-1.5:LRA=7,apad=pad_dur=0.15", "-ar", "24000", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "56k", m], check=True)
    os.remove(w); print(k)
