# La voz de Aló!

Se eligen en **Opciones ▸ La voz de Aló!**: **Ella** (`voz/`, la de fábrica), **Vicente** (`voz/vicente/`) y **Él** (`voz/el/`). Ella y él son voces inventadas: no son de nadie. Se diseñaron describiéndolas con
[Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) (Alibaba, Apache-2.0), que corre en el equipo, sin cuenta y sin pagar. `ella.flac` y `el.flac` son su muestra: con eso, cualquier
frase nueva sale con la misma voz.

- **El Paseo:** `textos.json` → `voz/*.mp3`, una por parada.
- **El camino en el mapa:** `mapa.json` → `voz/mapa/*.mp3`. La lista está en `js/mapa/copiloto.js ▸ LISTA`.

**Para cambiar o agregar una frase:** se cambia el texto, `decir.py` la dice y `cortar.py` la deja en mp3 (arriba de cada uno está cómo se usa). Después hay que escucharla.

## La de Vicente

Es su grabación del Paseo, con su manera de hablar y sus pausas, convertida en voz de mujer con [Seed-VC](https://github.com/Plachtaa/seed-vc) hacia el timbre de `ella.flac`
(`convertir.py`). Por eso en el mapa, que él no grabó, sigue ella y parece la misma persona. Seed-VC es GPL-3: se usa como herramienta y no va adentro de Aló!.

La grabación original no va aquí: el repo es público, y la voz de una persona es suya.

La 0.9.12 traía la misma grabación con el tono subido. Se entendía, pero sonaba a disfraz: subir el tono no hace una voz de mujer.
