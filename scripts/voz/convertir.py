#!/usr/bin/env python3
# ALÓ! · scripts/voz/convertir.py — una grabación de Vicente → la misma manera de hablar, con la voz de ella (0.9.12.2). Usa Seed-VC (GPL-3), en este equipo y sin pagar.
#   pip install seed-vc soundfile ; DE=carpeta-con-wav python3 scripts/voz/convertir.py con scripts/voz/ella.flac salida/ hola orbe …   y después cortar.py
# «con»: sigue la entonación de la grabación, llevada al tono de ella (fue la que mejor sonó, medida con DNSMOS). «sin»: más rápida, y con el tono más plano.
# La grabación original NO va en el repo (es público): solo la voz ya convertida.
import torch, sys, os, time, types, numpy as np, soundfile as sf
torch.jit.script = lambda f=None, *a, **k: f if f is not None else (lambda g: g)
torch.set_num_threads(4)
import torchaudio, librosa
from types import SimpleNamespace
from seed_vc.inference import load_models
modo, ref, sale = sys.argv[1:4]; cuales = sys.argv[4:]; os.makedirs(sale, exist_ok=True); F0 = modo != "sin"; PASOS = int(os.environ.get("PASOS", "25")); CFG = float(os.environ.get("CFG", "0.7"))
t = time.time(); model, sem, f0_fn, voc, camp, mel_fn, ma = load_models(SimpleNamespace(f0_condition=F0, checkpoint=None, config=None, fp16=False)); sr = int(ma["sampling_rate"]); print("cargado", round(time.time() - t), "s", sr, flush=True)
def lee(f):
    x, s = sf.read(f, dtype="float32"); x = x if x.ndim == 1 else x.mean(1); return librosa.resample(x, orig_sr=s, target_sr=sr) if s != sr else x
def pausas(x, tope=.34):
    w = int(.01 * sr); e = np.array([np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, len(x) - w, w)]); u = max(10 ** (-40 / 20), e.max() * .025); on = np.where(e > u)[0]; j, z = max(0, on[0] - 3), min(len(e), on[-1] + 6); o = []
    while j < z:
        m = j
        while m < z and (e[m] > u) == (e[j] > u): m += 1
        y = x[j * w:m * w]; mx = int(tope * sr); o.append(np.concatenate([y[:mx // 2], y[-mx // 2:]]) if e[j] <= u and len(y) > mx else y); j = m
    y = np.concatenate(o); return y * (.1 / np.sqrt(np.mean(y[np.abs(y) > .01] ** 2)))
T = torch.tensor(lee(ref))[None][:, :sr * 25]; T16 = torchaudio.functional.resample(T, sr, 16000)
with torch.inference_mode():
    So = sem(T16); mel2 = mel_fn(T.float()); f = torchaudio.compliance.kaldi.fbank(T16, num_mel_bins=80, dither=0, sample_frequency=16000); st = camp((f - f.mean(0, keepdim=True)).unsqueeze(0)); fo = torch.from_numpy(f0_fn(T16[0], thred=.03))[None] if F0 else None
    pc = model.length_regulator(So, ylens=torch.LongTensor([mel2.size(2)]), n_quantizers=3, f0=fo)[0]
    for k in cuales:
        t = time.time(); x = torch.tensor(pausas(lee(f"{os.environ.get('DE', '.')}/{k}.wav")), dtype=torch.float32)[None]; x16 = torchaudio.functional.resample(x, sr, 16000); Sa = sem(x16); mel = mel_fn(x); fa = None
        if F0:
            a = torch.from_numpy(f0_fn(x16[0], thred=.03))[None]; v = a > 1; l = torch.log(a + 1e-5); l[v] = (l[v] - l[v].median()) * float(os.environ.get("ENTONA", "1.15")) + torch.log(fo[fo > 1]).median(); fa = torch.where(v, torch.exp(l), a)
        c = model.length_regulator(Sa, ylens=torch.LongTensor([mel.size(2)]), n_quantizers=3, f0=fa)[0]; torch.manual_seed(int(os.environ.get("SEMILLA", "3")))
        cat = torch.cat([pc, c], 1); 
        with torch.autocast("cpu", dtype=torch.bfloat16, enabled=not os.environ.get("LENTO")): y = model.cfm.inference(cat, torch.LongTensor([cat.size(1)]), mel2, st, None, PASOS, inference_cfg_rate=CFG)[:, :, mel2.size(-1):]
        w = voc(y.float()).squeeze().cpu().numpy(); sf.write(f"{sale}/{k}.wav", w, sr); print(k, round(len(w) / sr, 1), "s en", round(time.time() - t), "s", flush=True)
