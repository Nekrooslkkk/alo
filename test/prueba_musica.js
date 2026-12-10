// Prueba del cerebro del Reproductor de Aló! (js/musica.js), sin navegador. Uso: node test/prueba_musica.js
const Musica = require('../js/musica.js');
const fallas = [];
const revisar = (ok, que) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + que); if (!ok) fallas.push(que); };
const igual = (o, e, que) => {
  const r = Musica.leerNombre(o);
  const ok = Object.entries(e).every(([k, v]) => JSON.stringify(r[k]) === JSON.stringify(v));
  revisar(ok, que + (ok ? '' : '\n      salió: ' + JSON.stringify(r)));
};

igual({ artista: 'Artista desconocido', archivo: 'Pepito Pérez - Mi canción.mp3' }, { artista: 'Pepito Pérez', titulo: 'Mi canción', dudoso: false }, 'artista desconocido: lo saca del nombre del archivo');
igual({ archivo: 'Artista desconocido - Pepito Pérez - Mi canción (Video Oficial).mp3' }, { artista: 'Pepito Pérez', titulo: 'Mi canción' }, '"Artista desconocido - Pepito Pérez - …": el artista es Pepito Pérez y se va la basura');
igual({ archivo: 'Artista desconocido - Pepito Pérez.mp3' }, { artista: 'Pepito Pérez', dudoso: true }, '"Artista desconocido - Pepito Pérez": Pepito es el artista (y se le pregunta a la persona)');
igual({ artista: 'Los Bunkers', titulo: 'Los Bunkers - Bailando solo [Official Audio]' }, { artista: 'Los Bunkers', titulo: 'Bailando solo' }, 'título que repite al artista');
igual({ archivo: '03. Los Prisioneros - Tren al sur.mp3' }, { artista: 'Los Prisioneros', titulo: 'Tren al sur' }, 'número de pista adelante');
igual({ archivo: 'Pepito_Perez_-_Cancion_320kbps_www.descargas.com.mp3' }, { artista: 'Pepito Perez', titulo: 'Cancion' }, 'guiones bajos, kbps y página de descarga');
igual({ archivo: 'Pepito Pérez feat. Juana - Canción.mp3' }, { artista: 'Pepito Pérez', titulo: 'Canción', invitados: ['Juana'] }, 'feat. en el artista');
igual({ artista: '<unknown>', titulo: 'Canción (ft. Juana & Rosa)' }, { titulo: 'Canción', invitados: ['Juana', 'Rosa'], dudoso: true }, 'sin artista: queda el título y se pregunta');
revisar(Musica.llave('Pepito Pérez') === Musica.llave('  PEPITO  perez '), 'la llave junta distintas formas de escribir al mismo artista');

const canciones = { a: { artista: 'Pepito Pérez', titulo: 'Uno' }, b: { artista: 'Pepito Perez', titulo: 'Dos' }, c: { artista: 'Los Tres', titulo: 'Tres' } };
const d = (mes, dia, hora) => new Date(2026, mes, dia, hora).getTime();
const reps = [{ id: 'a', t: d(2, 1, 22), seg: 200 }, { id: 'b', t: d(2, 2, 22), seg: 180 }, { id: 'a', t: d(2, 3, 23), seg: 210 }, { id: 'c', t: d(5, 9, 9), seg: 240 },
  { id: 'c', t: d(5, 10, 9), seg: 12 }, { id: 'a', t: d(0, 1, 1), seg: 100 }, { id: 'a', t: new Date(2025, 11, 31).getTime(), seg: 300 }];
const r = Musica.resumenAnual(reps, canciones, 2026);
revisar(r.escuchadas === 5, 'Tu año: cuenta solo lo de ese año y lo oído 30 s o más (' + r.escuchadas + ')');
revisar(r.artistas[0].artista === 'Pepito Pérez' && r.artistas[0].veces === 4, 'Tu año: "Pepito Pérez" y "Pepito Perez" cuentan como uno ' + JSON.stringify(r.artistas[0]));
revisar(r.mes === 'marzo' && r.hora === 22 && r.racha === 3 && r.primera.titulo === 'Uno', 'Tu año: mes favorito, hora favorita, racha y primera canción');
revisar(r.minutos === Math.round((200 + 180 + 210 + 240 + 100) / 60), 'Tu año: minutos escuchados');

const corr = Musica.aplicarCorrecciones({ archivo: 'Artista desconocido - Pista 02.wav', artista: '', titulo: 'Pista 02', llaveArtista: '', dudoso: true },
  { [Musica.llave('Artista desconocido - Pista 02.wav')]: { artista: 'Los Tres', titulo: 'He Barrido el Sol', album: 'La Espada & La Pared' } });
revisar(corr.artista === 'Los Tres' && corr.titulo === 'He Barrido el Sol' && !corr.dudoso, 'correcciones guardadas: reemplaza Artista desconocido automáticamente');
revisar(Musica.formatearTiempo(125) === '2:05' && Musica.formatearTiempo(3661) === '1:01:01', 'formatearTiempo: mm:ss y h:mm:ss');

console.log(fallas.length ? `\n${fallas.length} falla(s).` : '\nTodo verde.');
process.exit(fallas.length ? 1 : 0);
