# La voz de Aló!

Hay dos, y se eligen en **Opciones ▸ La voz de Aló!**: **ella** (`voz/`) y **él** (`voz/el/`). Son voces inventadas: no son de nadie. Se diseñaron describiéndolas con
[Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) (Alibaba, Apache-2.0), que corre en el equipo, sin cuenta y sin pagar. `ella.flac` y `el.flac` son su muestra: con eso, cualquier
frase nueva sale con la misma voz.

- **El Paseo:** `textos.json` → `voz/*.mp3`, una por parada.
- **El camino en el mapa:** `mapa.json` → `voz/mapa/*.mp3`. La lista está en `js/mapa/copiloto.js ▸ LISTA`.

**Para cambiar o agregar una frase:** se cambia el texto, `decir.py` la dice y `cortar.py` la deja en mp3 (arriba de cada uno está cómo se usa). Después hay que escucharla.

La primera voz (0.9.12) fue una grabación de Vicente con el tono subido (`convertir.py`). Se entendía, pero sonaba a disfraz: subir el tono no hace una voz de mujer.
