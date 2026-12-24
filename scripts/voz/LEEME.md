# La voz de Aló!

Es una sola, y nació de una grabación de Vicente (24 dic 2026). Está en dos partes:

- **El Paseo:** `voz/*.mp3`, una por parada, con el mismo nombre de la parada (`hola`, `orbe`, `menu-opciones`…). Es su grabación, frase por frase, con el tono y el timbre
  cambiados: `scripts/voz/convertir.py`.
- **El camino en el mapa:** `voz/mapa/*.mp3` («en doscientos metros», «dobla a la derecha», «bájate aquí»). Estas no las grabó: las dice
  [Chatterbox](https://github.com/resemble-ai/chatterbox) (MIT) imitando la voz del Paseo. La lista está en `js/mapa/copiloto.js ▸ LISTA`, y los textos en `mapa.json`.

**Para cambiar una frase:** grábala (con el celu sirve, en una pieza callada), córtala con su nombre, pásala por `convertir.py` y reemplaza el mp3. El Paseo espera a que
termine cada audio, dure lo que dure. **Para volver a dejarlo sin voz:** `VOZ = false` en `js/paseo.js`.

La grabación original no va aquí: el repo es público, y la voz de una persona es suya.
