#!/usr/bin/env python3
# ALÓ! · scripts/voz/decir.py — la voz de Aló! (0.9.12.1): dice los textos con Qwen3-TTS (Alibaba, Apache-2.0), en este equipo y sin pagar.
# Las dos voces son inventadas (no son de nadie): se diseñaron describiéndolas, y quedan guardadas en ella.flac y el.flac para que las frases nuevas salgan con la misma.
#   pip install qwen-tts soundfile ; hf download Qwen/Qwen3-TTS-12Hz-1.7B-Base --local-dir Base
#   python3 scripts/voz/decir.py Base scripts/voz/ella.flac scripts/voz/mapa.json salida/ [frase…]
import json, os, sys, time
import numpy as np, soundfile as sf, torch
from qwen_tts import Qwen3TTSModel
DICE = "¡Aló! Qué bueno que contestaste. En doscientos metros, dobla a la derecha y camina hasta el paradero. Ya viene tu micro, así que tranquilo, yo te aviso cuando te bajas."  # lo que dicen ella.flac y el.flac
base, ref, textos, sale = sys.argv[1:5]; t = json.load(open(textos, encoding="utf-8")); cuales = sys.argv[5:] or list(t); os.makedirs(sale, exist_ok=True)
semilla = int(os.environ.get("SEMILLA", "7")); torch.set_num_threads(os.cpu_count() or 4); m = Qwen3TTSModel.from_pretrained(base, device_map="cpu", dtype=torch.bfloat16)
quien = m.create_voice_clone_prompt(ref_audio=ref, ref_text=DICE)
cuales = [k for k in cuales if not os.path.exists(f"{sale}/{k}.wav")]; cuales.sort(key=lambda k: len(t[k])); N = int(os.environ.get("JUNTAS", "6"))
for i in range(0, len(cuales), N):
    l = cuales[i:i + N]; torch.manual_seed(semilla); a = time.time()
    w, sr = m.generate_voice_clone(text=[t[k] for k in l], language=["Spanish"] * len(l), voice_clone_prompt=quien, temperature=.7, top_p=.9, max_new_tokens=400)
    for k, x in zip(l, w): sf.write(f"{sale}/{k}.wav", np.asarray(x, dtype=np.float32), sr)
    print(" ".join(l), "·", round(sum(len(x) for x in w) / sr, 1), "s de voz en", round(time.time() - a), "s", flush=True)
