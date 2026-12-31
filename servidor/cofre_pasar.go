// Servidor de Aló! · cofre_pasar.go — pasar lo de antes al cofre, y mantenerlo ordenado (0.9.14).
//
// La regla: nada se borra hasta haber leído de vuelta la copia cifrada y comprobado, con su huella, que dice exactamente lo mismo. Y en cualquier
// momento se puede cortar la luz: al volver, o está lo de antes completo, o está lo nuevo completo.
//
// Los mensajes demoran segundos. Las fotos se pasan de a una cuando los chats ya están conectados, con la prioridad más baja y descansando el doble
// de lo que se trabaja.
package main

import (
	"bufio"
	"bytes"
	"compress/flate"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"hash"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

func (s *Servidor) rutaAlo() string   { return filepath.Join(s.carpeta, "registro.alo") }
func (s *Servidor) rutaViejo() string { return filepath.Join(s.carpeta, "registro.jsonl") }

func esArchivo(ruta string) bool {
	i, err := os.Stat(ruta)
	return err == nil && i.Mode().IsRegular()
}

/* al encender: lee el registro que haya y lo deja listo para seguir escribiendo */
func (s *Servidor) abrirRegistro(p *puerta) error {
	alo, viejo := s.rutaAlo(), s.rutaViejo()
	if s.cofre == nil {
		if esArchivo(alo) {
			return errCofreCerrado
		}
		return s.abrirViejo(p)
	}
	if !esArchivo(alo) && esArchivo(alo+".antes") { // se cortó justo entre un cambio de nombre y el otro
		if err := os.Rename(alo+".antes", alo); err != nil {
			return err
		}
	}
	if !esArchivo(alo) {
		if esArchivo(viejo) { // viene de una versión anterior: se lee como siempre, y se pasa después (pasarRegistro)
			return s.abrirViejo(p)
		}
		e, err := s.cofre.nuevoRegistro(alo)
		if err != nil {
			return err
		}
		s.archivo, s.escritor = e.f, e
		s.ponerTope()
		if ds, err := os.ReadDir(filepath.Join(s.carpeta, "medios")); err == nil && len(ds) == 0 { // servidor nuevo: no hay nada de antes que pasar
			s.cofre.todoListo = true
			_ = escribirSeguro(filepath.Join(s.carpeta, "cofre.json"), []byte(`{"medios":true}`))
		}
		return nil
	}
	e, err := s.leerRegistroCofre(alo, p)
	if err != nil {
		return err
	}
	if s.cfg.SoloLeer {
		s.escritor = io.Discard
		return nil
	}
	if err := e.seguir(alo); err != nil {
		return err
	}
	s.archivo, s.escritor = e.f, e
	os.Remove(alo + ".antes")
	os.Remove(alo + ".tmp")
	if esArchivo(viejo) { // quedó de cuando se pasó. Solo se borra si no sabe nada que este no sepa
		if ult := ultimaPos(viejo); ult <= s.pos {
			_ = os.Remove(viejo)
		} else {
			log.Printf("registro: registro.jsonl tiene cambios más nuevos (%d > %d): queda aparte, no se borra", ult, s.pos)
			_ = os.Rename(viejo, viejo+".otro")
		}
	}
	s.ponerTope()
	return nil
}

func (s *Servidor) abrirViejo(p *puerta) error {
	viejo := s.rutaViejo()
	if err := s.leerRegistro(viejo, p); err != nil {
		return err
	}
	if s.cfg.SoloLeer {
		s.escritor = io.Discard
		return nil
	}
	f, err := os.OpenFile(viejo, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	cerrarUltimaLinea(f, viejo)
	s.archivo, s.escritor = f, f
	return nil
}

/*
el tope: en el lugar de registro.jsonl queda una carpeta. Un servidor de una versión anterior, si llegara a partir, no encontraría el registro y

	arrancaría sin ningún chat; con la carpeta ahí, no parte. Mejor no partir que partir vacío.
*/
func (s *Servidor) ponerTope() {
	viejo := s.rutaViejo()
	if _, err := os.Stat(viejo); err == nil {
		return
	}
	if os.Mkdir(viejo, 0o700) == nil {
		_ = os.WriteFile(filepath.Join(viejo, "LEEME.txt"), []byte("Los mensajes de Aló! están en registro.alo, cifrados (desde la 0.9.14).\r\nEsta carpeta evita que una versión antigua parta sin ellos. No la borres.\r\n"), 0o600)
	}
}

/* la posición del último cambio de un registro antiguo */
func ultimaPos(ruta string) int64 {
	f, err := os.Open(ruta)
	if err != nil {
		return 0
	}
	defer f.Close()
	i, err := f.Stat()
	if err != nil {
		return 0
	}
	b := make([]byte, min(i.Size(), 4<<20))
	if _, err := f.ReadAt(b, i.Size()-int64(len(b))); err != nil && err != io.EOF {
		return 0
	}
	ult := int64(0)
	for _, l := range bytes.Split(b, []byte{'\n'}) {
		var x struct{ Pos int64 }
		if json.Unmarshal(l, &x) == nil {
			ult = max(ult, x.Pos)
		}
	}
	return ult
}

/* ================= los mensajes ================= */

/* los renglones de donde estén, hasta cierto punto, en orden y de a bloques */
func (s *Servidor) renglones(deAlo bool, desde, hasta int64, da func([]byte) error) error {
	if deAlo {
		f, err := os.Open(s.rutaAlo())
		if err != nil {
			return err
		}
		defer f.Close()
		id := make([]byte, 16)
		if _, err := f.ReadAt(id, 8); err != nil {
			return err
		}
		g, cab := gcm(s.cofre.kReg), make([]byte, cabCuadro)
		for en := max(desde, cabReg); en < hasta; {
			if _, err := f.ReadAt(cab, en); err != nil {
				return err
			}
			_, largo, _, ok := leerCab(cab)
			if !ok || en+cabCuadro+int64(largo) > hasta {
				sig, err := buscarCuadro(f, g, id, en+1, hasta) // un pedazo dañado de antes: se salta, igual que al encender
				if err != nil || sig < 0 {
					return err
				}
				en = sig
				continue
			}
			b := make([]byte, cabCuadro+largo)
			if _, err := f.ReadAt(b, en); err != nil {
				return err
			}
			en += int64(len(b))
			if claro, err := abrirCuadro(g, id, b); err == nil {
				if err := da(claro); err != nil {
					return err
				}
			}
		}
		return nil
	}
	f, err := os.Open(s.rutaViejo())
	if err != nil {
		return err
	}
	defer f.Close()
	if _, err := f.Seek(desde, io.SeekStart); err != nil {
		return err
	}
	r := bufio.NewReaderSize(io.LimitReader(f, hasta-desde), 1<<20)
	for {
		b := make([]byte, 0, bloqueReg+4096)
		var err error
		for len(b) < bloqueReg && err == nil {
			var l []byte
			l, err = r.ReadBytes('\n')
			b = append(b, l...)
		}
		if len(b) > 0 {
			if b[len(b)-1] != '\n' {
				b = append(b, '\n')
			}
			if e := da(b); e != nil {
				return e
			}
		}
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return err
		}
	}
}

type bloques struct {
	e    *escritorReg
	buf  []byte
	h    hash.Hash
	resp bool // con respiro
}

func (b *bloques) poner(l []byte) error {
	b.h.Write(l)
	b.buf = append(b.buf, l...)
	if len(b.buf) >= bloqueReg {
		return b.soltar()
	}
	return nil
}
func (b *bloques) soltar() error {
	if len(b.buf) == 0 {
		return nil
	}
	t := time.Now()
	var z bytes.Buffer
	w, _ := flate.NewWriter(&z, 6)
	_, _ = w.Write(b.buf)
	if err := w.Close(); err != nil {
		return err
	}
	err := b.e.poner(comprimido, z.Bytes())
	b.buf = b.buf[:0]
	if b.resp {
		time.Sleep(min(time.Since(t), time.Second)) // trabaja la mitad del tiempo
	}
	return err
}

/*
ordenarRegistro: arma un registro nuevo, cifrado y comprimido, con todo lo que hay, y cambia uno por otro. Sirve para pasar el antiguo y, más
adelante, para comprimir lo que se fue agregando suelto. El servidor sigue atendiendo: solo se detiene un instante al final.
*/
func (s *Servidor) ordenarRegistro(respiro bool) error {
	if s.cofre == nil {
		return nil
	}
	alo := s.rutaAlo()
	s.mu.Lock()
	s.vaciar()
	viejo, eraAlo := s.escritor.(*escritorReg)
	hasta := int64(0)
	if eraAlo {
		hasta = viejo.fin
	} else if i, err := os.Stat(s.rutaViejo()); err == nil {
		hasta = i.Size()
	}
	lleno := s.sinDisco
	s.mu.Unlock()
	if lleno {
		return errors.New("el disco está lleno")
	}
	if libre, total := espacio(s.carpeta); total > 0 && int64(libre) < hasta+64<<20 {
		return errors.New("no queda espacio para hacer la copia cifrada")
	}
	nuevo, err := s.cofre.nuevoRegistro(alo + ".tmp")
	if err != nil {
		return err
	}
	listo := false
	defer func() {
		if !listo {
			nuevo.f.Close()
			os.Remove(alo + ".tmp")
		}
	}()
	b := &bloques{e: nuevo, h: sha256.New(), resp: respiro}
	if err := s.renglones(eraAlo, 0, hasta, b.poner); err != nil {
		return err
	}
	if err := b.soltar(); err != nil {
		return err
	}
	if err := nuevo.f.Sync(); err != nil {
		return err
	}
	/* ¿dice exactamente lo mismo? Se lee de vuelta del disco */
	v := sha256.New()
	leido, _, err := s.cofre.recorrerRegistro(alo+".tmp", nil, func(b []byte) any { return b }, func(x any) error { v.Write(x.([]byte)); return nil })
	if err != nil || !bytes.Equal(v.Sum(nil), b.h.Sum(nil)) || leido.fin != nuevo.fin {
		return fmt.Errorf("la copia cifrada no quedó igual (%v): se sigue con lo de antes", err)
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	s.vaciar()
	if s.sinDisco {
		return errors.New("el disco se llenó")
	}
	/* lo que llegó mientras tanto */
	ahora := int64(0)
	if eraAlo {
		ahora = viejo.fin
	} else if i, err := os.Stat(s.rutaViejo()); err == nil {
		ahora = i.Size()
	}
	if ahora > hasta {
		if err := s.renglones(eraAlo, hasta, ahora, func(l []byte) error { return nuevo.poner(suelto, l) }); err != nil {
			return err
		}
	}
	if err := nuevo.f.Sync(); err != nil {
		return err
	}
	/* el cambio: Windows no deja renombrar archivos abiertos, así que se cierran primero */
	if err := nuevo.f.Close(); err != nil {
		return err
	}
	listo = true
	_ = s.archivo.Close()
	volver := func(err error) error { // no se pudo cambiar: se sigue escribiendo en el de siempre
		if eraAlo {
			if !esArchivo(alo) {
				_ = renombrar(alo+".antes", alo)
			}
			if e := viejo.seguir(alo); e == nil {
				s.archivo, s.escritor = viejo.f, viejo
			}
		} else if f, e := os.OpenFile(s.rutaViejo(), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600); e == nil {
			s.archivo, s.escritor = f, f
		}
		os.Remove(alo + ".tmp")
		return err
	}
	if eraAlo {
		if err := renombrar(alo, alo+".antes"); err != nil {
			return volver(err)
		}
	}
	if err := renombrar(alo+".tmp", alo); err != nil {
		return volver(err)
	}
	if err := nuevo.seguir(alo); err != nil {
		return volver(err)
	}
	s.archivo, s.escritor, s.sueltos = nuevo.f, nuevo, 0
	if eraAlo {
		os.Remove(alo + ".antes")
	} else {
		_ = os.Remove(s.rutaViejo())
		s.ponerTope()
	}
	return nil
}

/* ================= las fotos ================= */

type progresoCofre struct {
	Medios bool `json:"medios"` // ya se pasaron todos
}

/*
una pasada por medios/. Devuelve cuántos quedaron sin pasar (en uso, o sin espacio): se intentan en la próxima.

	Un mismo contenido puede tener cientos de nombres (disco.go). Se pasan todos sus nombres juntos y se suelta altiro el de antes: así nunca hacen
	falta más que unos megas libres. Pasándolos en desorden, a mitad de camino habría casi todo dos veces, y a un disco lleno eso lo revienta.
*/
func (s *Servidor) cifrarMedios(respiro bool) (quedan int, err error) {
	dir := filepath.Join(s.carpeta, "medios")
	ds, err := os.ReadDir(dir)
	if err != nil {
		return 0, err
	}
	_ = os.MkdirAll(filepath.Join(s.carpeta, "sellos"), 0o700)
	descanso := func(t time.Time) {
		if respiro {
			time.Sleep(min(2*time.Since(t), 4*time.Second)) // trabaja un tercio del tiempo
		}
	}
	grupos, orden, total := map[string][]string{}, []string{}, 0
	t := time.Now()
	for _, d := range ds {
		n := d.Name()
		if !reMedio.MatchString(n) {
			if i := strings.Index(n, ".t"); i > 0 && len(n) == i+8 { // quedó a medias de otra vez
				if x, err := d.Info(); err == nil && time.Since(x.ModTime()) > time.Hour {
					os.Remove(filepath.Join(dir, n))
				}
			}
			continue
		}
		q := idArchivo(filepath.Join(dir, n))
		if q == "" {
			q = "solo:" + n
		}
		if grupos[q] == nil {
			orden = append(orden, q)
		}
		grupos[q] = append(grupos[q], n)
		if total++; total%256 == 0 {
			descanso(t)
			t = time.Now()
		}
	}
	var libres int64
	van := 0
	for _, q := range orden {
		ids := grupos[q]
		s.mu.Lock()
		s.cofre.pasandoMed, s.cofre.faltan = int64(van), int64(total)
		lleno := s.sinDisco
		s.mu.Unlock()
		if lleno {
			return total - van, errors.New("el disco está lleno")
		}
		van += len(ids)
		t := time.Now()
		h, menos, paso, err := s.cifrarUno(ids[0])
		if err != nil {
			quedan += len(ids)
			if errors.Is(err, errSinEspacio) {
				return total - van + len(ids), err
			}
			continue
		}
		if !paso { // ya estaban
			continue
		}
		libres += menos
		modelo := s.rutaMedio(ids[0])
		for _, id := range ids[1:] {
			s.sellarFicha(id)
			if unir(modelo, s.rutaMedio(id)) {
				continue
			}
			if _, _, _, err := s.cifrarUno(id); err != nil { // no caben más nombres (Windows deja 1.023), o está en uso
				quedan++
				continue
			}
			modelo = s.rutaMedio(id)
		}
		_ = os.Remove(filepath.Join(s.carpetaHuellas(), hex.EncodeToString(h))) // el último nombre que le quedaba a lo sin cifrar
		descanso(t)
	}
	if quedan == 0 {
		if hs, err := os.ReadDir(s.carpetaHuellas()); err == nil {
			for _, h := range hs {
				_ = os.Remove(filepath.Join(s.carpetaHuellas(), h.Name()))
			}
			_ = os.Remove(s.carpetaHuellas())
		}
	}
	if libres > 0 && s.disco != nil {
		s.disco.mu.Lock()
		s.disco.Recuperado += libres
		s.disco.guardar()
		s.disco.mu.Unlock()
	}
	return quedan, nil
}

var errSinEspacio = errors.New("queda poco espacio en el disco: se sigue cuando haya más")

func (s *Servidor) sellarFicha(id string) {
	if f, ok := s.fichaMedio(id); ok && !s.cofre.pareceNuestro(s.rutaMedio(id)) {
		s.guardarFicha(id, f)
	}
}

/* h: la huella de lo que había (sin cifrar) */
func (s *Servidor) cifrarUno(id string) (h []byte, ahorro int64, paso bool, err error) {
	base := s.rutaMedio(id)
	s.sellarFicha(id)
	m, tam, _, sellado, err := s.cofre.abrirMedio(base)
	if err != nil {
		return nil, 0, false, err
	}
	if sellado {
		m.Close()
		return nil, 0, false, nil
	}
	if libre, todo := espacio(s.carpeta); todo > 0 && int64(libre) < tam+300<<20 {
		m.Close()
		return nil, 0, false, errSinEspacio
	}
	/* se arma cifrado al lado */
	tmp := base + ".t" + aleatorio(6)
	f, err := os.OpenFile(tmp, os.O_CREATE|os.O_WRONLY|os.O_EXCL, 0o600)
	if err != nil {
		m.Close()
		return nil, 0, false, err
	}
	defer os.Remove(tmp) // si todo salió bien, ya no se llama así
	hh := sha256.New()
	x, err := s.cofre.sellarMedio(f)
	if err == nil {
		_, err = io.Copy(io.MultiWriter(x, hh), m)
		if e := x.Close(); err == nil {
			err = e
		}
	}
	m.Close()
	if e := f.Sync(); err == nil {
		err = e
	}
	if e := f.Close(); err == nil {
		err = e
	}
	if err != nil {
		return nil, 0, false, err
	}
	h = hh.Sum(nil)
	/* se lee de vuelta y se compara */
	v, t2, _, bien, err := s.cofre.abrirMedio(tmp)
	if err != nil {
		return nil, 0, false, err
	}
	h2 := sha256.New()
	_, err = io.Copy(h2, v)
	v.Close()
	if err != nil || !bien || t2 != tam || !bytes.Equal(h, h2.Sum(nil)) {
		return nil, 0, false, errors.New("la copia cifrada no quedó igual")
	}
	sello := s.sello(h)
	if tam >= 4096 && s.tamSello(sello) == tam && unir(sello, base) { // el mismo contenido ya estaba cifrado con otro nombre
		return h, tam, true, nil
	}
	if i, err := os.Stat(base); err == nil { // que siga teniendo su fecha
		_ = os.Chtimes(tmp, i.ModTime(), i.ModTime())
	}
	if err := renombrar(tmp, base); err != nil { // alguien lo está mirando: queda para la próxima
		return nil, 0, false, err
	}
	if tam >= 4096 {
		_ = os.Remove(sello)
		_ = os.Link(base, sello)
	}
	return h, 0, true, nil
}

func (s *Servidor) tamSello(ruta string) int64 {
	i, err := os.Stat(ruta)
	if err != nil {
		return -1
	}
	t, _, ok := tamClaro(i.Size())
	if !ok {
		return -1
	}
	return t
}

/* ================= cuándo ================= */

const sueltosTope = 24 << 20 // con esto sin comprimir, vale la pena ordenar

/* de fondo, toda la vida del servidor */
func (s *Servidor) cuidarCofre() {
	if s.cofre == nil {
		return
	}
	rp := filepath.Join(s.carpeta, "cofre.json")
	var p progresoCofre
	if b, err := os.ReadFile(rp); err == nil {
		_ = json.Unmarshal(b, &p)
	}
	s.mu.Lock()
	s.cofre.todoListo = p.Medios
	s.mu.Unlock()
	time.Sleep(calma(2 * time.Minute)) // primero que todo parta
	for vuelta := 0; ; vuelta++ {
		s.mu.Lock()
		_, eraAlo := s.escritor.(*escritorReg)
		toca := !eraAlo || s.sueltos > sueltosTope
		s.mu.Unlock()
		if toca {
			t, antes := time.Now(), tamArchivo(s.rutaViejo())+tamArchivo(s.rutaAlo())
			if err := s.ordenarRegistro(true); err != nil {
				log.Printf("cofre: los mensajes siguen como estaban: %v", err)
			} else {
				log.Printf("cofre: mensajes cifrados y comprimidos en %s: de %d KB a %d KB", time.Since(t).Round(time.Millisecond), antes>>10, tamArchivo(s.rutaAlo())>>10)
				s.avisarCofre()
			}
		}
		if !p.Medios {
			s.esperarConectados()
			t := time.Now()
			var q int
			var err error
			deFondo(func() { q, err = s.cifrarMedios(true) })
			if err != nil {
				log.Printf("cofre: fotos: %v", err)
			} else if q == 0 {
				p.Medios = true
				b, _ := json.Marshal(p)
				_ = escribirSeguro(rp, b)
				log.Printf("cofre: fotos y archivos cifrados en %s", time.Since(t).Round(time.Second))
			} else {
				log.Printf("cofre: %d archivos quedan para la próxima pasada", q)
			}
			s.mu.Lock()
			s.cofre.todoListo = p.Medios
			s.mu.Unlock()
			s.avisarCofre()
		}
		time.Sleep(time.Hour)
	}
}

/* en un hilo propio con la prioridad más baja: que el PC ni se entere. Al terminar, el hilo se descarta (por eso no se suelta) */
func deFondo(f func()) {
	listo := make(chan struct{})
	go func() {
		defer close(listo)
		runtime.LockOSThread()
		bajarPrioridad()
		f()
	}()
	<-listo
}

func tamArchivo(ruta string) int64 {
	if i, err := os.Stat(ruta); err == nil && i.Mode().IsRegular() {
		return i.Size()
	}
	return 0
}

func (s *Servidor) avisarCofre() {
	s.mu.Lock()
	s.avisarAlo()
	s.mu.Unlock()
}

/* las bases de los puentes (0.9.14.1): cuántas ya tienen llave. Una de SQLite sin cifrar siempre parte igual */
func basesConLlave(carpeta string) (con, sin int) {
	l, _ := filepath.Glob(filepath.Join(carpeta, "*", "puente.db"))
	for _, r := range l {
		f, err := os.Open(r)
		if err != nil {
			continue
		}
		b := make([]byte, 16)
		n, _ := io.ReadFull(f, b)
		f.Close()
		if n < 16 {
			continue // recién nace
		}
		if string(b) == "SQLite format 3\x00" {
			sin++
		} else {
			con++
		}
	}
	return
}

/* primero tus chats: hasta que las apps estén conectadas (o hayan pasado diez minutos) no se toca el disco */
func (s *Servidor) esperarConectados() {
	for i := 0; i < 60 && s.gestor != nil && !s.gestor.tranquilo(); i++ {
		time.Sleep(calma(10 * time.Second))
	}
}

func (s *Servidor) rutasCofre(m *http.ServeMux) {
	m.HandleFunc("GET /_alo/cofre", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if s.cofre == nil {
			responder(w, 200, map[string]any{"cifrado": false})
			return
		}
		dueno := s.esDueno(ses, r)
		con, sin := basesConLlave(filepath.Join(s.carpeta, "puentes"))
		s.mu.Lock()
		defer s.mu.Unlock()
		_, mensajes := s.escritor.(*escritorReg)
		av := 0.0
		if s.cofre.todoListo {
			av = 1
		} else if s.cofre.faltan > 0 {
			av = float64(s.cofre.pasandoMed) / float64(s.cofre.faltan)
		}
		responder(w, 200, map[string]any{"cifrado": true, "como": s.cofre.como, "mensajes": mensajes, "medios": av, "dueno": dueno, "apps": map[string]int{"con": con, "sin": sin}})
	}))
	/* el código de rescate: solo para quien maneja el servidor, y con su candado si tiene */
	m.HandleFunc("POST /_alo/cofre/rescate", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		var c struct{ Clave string }
		_ = leerJSON(r, &c)
		if s.cofre == nil || !s.esDueno(ses, r) {
			fallo(w, 403, "M_FORBIDDEN", "Eso lo ve solo quien maneja el servidor")
			return
		}
		if !s.abreCandado(w, ses.Usuario, c.Clave) {
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		responder(w, 200, map[string]any{"codigo": codigoBonito(s.cofre.codigo)})
	}))
}
