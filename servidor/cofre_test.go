package main

import (
	"bytes"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func servidorCofre(t testing.TB, dir string) *Servidor {
	t.Helper()
	s, err := nuevoServidor(Config{Nombre: "alo", Puerto: 8008, Dueno: "@v:alo"}, dir)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func mensaje(s *Servidor, i int, texto string) {
	c, _ := json.Marshal(map[string]string{"msgtype": "m.text", "body": texto})
	s.mu.Lock()
	s.guardar(&Registro{K: "evento", E: &Evento{ID: fmt.Sprintf("$e%d", i), Sala: "!a:alo", Tipo: "m.room.message", De: "@v:alo", TS: int64(i), Contenido: c}})
	s.mu.Unlock()
}

func cuerpos(s *Servidor) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []string{}
	if a := s.salas["!a:alo"]; a != nil {
		for _, e := range a.Eventos {
			out = append(out, string(e.Contenido))
		}
	}
	return strings.Join(out, "\n")
}

/* ¿sale esto escrito en algún archivo de la carpeta? */
func seLee(t testing.TB, dir string, que ...string) string {
	t.Helper()
	malo := ""
	_ = filepath.Walk(dir, func(r string, i os.FileInfo, err error) error {
		if err != nil || !i.Mode().IsRegular() {
			return nil
		}
		b, _ := os.ReadFile(r)
		for _, q := range que {
			if bytes.Contains(b, []byte(q)) {
				malo += " " + filepath.Base(r) + " tiene «" + q + "»"
			}
		}
		return nil
	})
	return malo
}

func cerrarServidor(s *Servidor) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.archivo != nil {
		s.archivo.Close()
	}
}

func TestCofreMensajes(t *testing.T) {
	dir := t.TempDir()
	s := servidorCofre(t, dir)
	for i := 0; i < 50; i++ {
		mensaje(s, i, fmt.Sprintf("secreto número %d", i))
	}
	antes := cuerpos(s)
	cerrarServidor(s)
	if m := seLee(t, dir, "secreto", "@v:alo", "m.room.message"); m != "" {
		t.Fatal("se lee en el disco:", m)
	}
	s = servidorCofre(t, dir)
	if cuerpos(s) != antes || antes == "" {
		t.Fatal("al volver no está lo mismo")
	}
	mensaje(s, 50, "uno más")
	/* se corta la luz a mitad de un cuadro */
	cerrarServidor(s)
	alo := filepath.Join(dir, "registro.alo")
	b, _ := os.ReadFile(alo)
	if err := os.WriteFile(alo, b[:len(b)-9], 0o600); err != nil {
		t.Fatal(err)
	}
	s = servidorCofre(t, dir)
	if cuerpos(s) != antes {
		t.Fatal("solo tenía que perderse el último, que quedó a medias")
	}
	mensaje(s, 51, "después del corte")
	cerrarServidor(s)
	s = servidorCofre(t, dir)
	if q := cuerpos(s); !strings.HasPrefix(q, antes) || !strings.Contains(q, "después del corte") {
		t.Fatal("lo que se escribió después del corte se perdió")
	}
	cerrarServidor(s)
	if l, _ := filepath.Glob(alo + ".cola-*"); len(l) != 1 {
		t.Error("lo que quedó a medias se guarda aparte:", l)
	}
	/* se daña un pedazo del medio: se pierde eso, y lo demás sigue */
	b, _ = os.ReadFile(alo)
	for i := len(b) / 2; i < len(b)/2+40; i++ {
		b[i] ^= 0xff
	}
	_ = os.WriteFile(alo, b, 0o600)
	s = servidorCofre(t, dir)
	n := strings.Count(cuerpos(s), "\n") + 1
	if n < 47 || n > 50 || !strings.Contains(cuerpos(s), "después del corte") || !strings.Contains(cuerpos(s), "secreto número 0\"") {
		t.Errorf("con un pedazo dañado quedaron %d de 51", n)
	}
	cerrarServidor(s)
}

/* cambiar un cuadro de lugar, o repetirlo, se nota */
func TestCofreNoSeReordena(t *testing.T) {
	dir := t.TempDir()
	s := servidorCofre(t, dir)
	for i := 0; i < 3; i++ {
		mensaje(s, i, "iguales de largo")
	}
	cerrarServidor(s)
	alo := filepath.Join(dir, "registro.alo")
	b, _ := os.ReadFile(alo)
	c, _ := abrirCofre(dir)
	_, largo, _, _ := leerCab(b[cabReg:])
	q := append([]byte{}, b[cabReg:cabReg+cabCuadro+largo]...)
	q[7] = 9 // el mismo cuadro, diciendo que es el número 9
	if _, err := abrirCuadro(gcm(c.kReg), b[8:cabReg], q); err == nil {
		t.Error("aceptó un cuadro con otro número")
	}
	otro := bytes.Repeat([]byte{7}, 16)
	if _, err := abrirCuadro(gcm(c.kReg), otro, b[cabReg:cabReg+cabCuadro+largo]); err == nil {
		t.Error("aceptó un cuadro de otro archivo")
	}
}

/* lo de antes: un registro.jsonl con miles de mensajes, y mientras se pasa siguen llegando */
func TestCofrePasaLoDeAntes(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("ALO_SIN_COFRE", "1")
	s := servidorCofre(t, dir)
	largo := strings.Repeat("bla bla ", 60)
	for i := 0; i < 6000; i++ {
		mensaje(s, i, fmt.Sprintf("mensaje %d %s", i, largo))
	}
	antes := cuerpos(s)
	cerrarServidor(s)
	pesaba := tamArchivo(filepath.Join(dir, "registro.jsonl"))
	t.Setenv("ALO_SIN_COFRE", "")
	s = servidorCofre(t, dir)
	if cuerpos(s) != antes {
		t.Fatal("no leyó lo de antes")
	}
	fin := make(chan int)
	parar := make(chan bool)
	go func() {
		i := 6000
		for {
			select {
			case <-parar:
				fin <- i
				return
			default:
				mensaje(s, i, fmt.Sprintf("llegó mientras tanto %d", i))
				i++
				time.Sleep(50 * time.Microsecond)
			}
		}
	}()
	if err := s.ordenarRegistro(false); err != nil {
		t.Fatal(err)
	}
	close(parar)
	hasta := <-fin
	mensaje(s, hasta, "y después también")
	todo := cuerpos(s)
	cerrarServidor(s)
	if m := seLee(t, dir, "bla bla", "mientras tanto", "y después"); m != "" {
		t.Error("todavía se lee:", m)
	}
	if i, err := os.Stat(filepath.Join(dir, "registro.jsonl")); err != nil || !i.IsDir() {
		t.Error("falta el tope para las versiones de antes")
	}
	if n := tamArchivo(filepath.Join(dir, "registro.alo")); n > pesaba/4 {
		t.Errorf("no se comprimió: de %d a %d", pesaba, n)
	}
	s = servidorCofre(t, dir)
	if cuerpos(s) != todo || !strings.HasPrefix(todo, antes) || hasta <= 6000 {
		t.Fatalf("no quedó igual (llegaron %d mientras se pasaba)", hasta-6000)
	}
	/* y se vuelve a ordenar lo suelto */
	if err := s.ordenarRegistro(false); err != nil {
		t.Fatal(err)
	}
	mensaje(s, hasta+1, "última")
	todo = cuerpos(s)
	cerrarServidor(s)
	s = servidorCofre(t, dir)
	if cuerpos(s) != todo {
		t.Fatal("después de ordenar de nuevo no quedó igual")
	}
	cerrarServidor(s)
	/* un servidor de antes no parte vacío: no parte */
	t.Setenv("ALO_SIN_COFRE", "1")
	if _, err := nuevoServidor(Config{Nombre: "alo"}, dir); err == nil {
		t.Error("partió sin los chats")
	}
	x := &Servidor{usuarios: map[string]*Usuario{}, salas: map[string]*Sala{}}
	if err := x.leerRegistro(filepath.Join(dir, "registro.jsonl"), nil); err == nil {
		t.Error("la versión anterior tenía que fallar al leer la carpeta puesta en su lugar")
	}
}

/* se corta la luz en cada paso del cambio: al volver, siempre está todo */
func TestCofreCortes(t *testing.T) {
	preparar := func(t *testing.T) (string, string) {
		dir := t.TempDir()
		s := servidorCofre(t, dir)
		for i := 0; i < 30; i++ {
			mensaje(s, i, "algo")
		}
		q := cuerpos(s)
		cerrarServidor(s)
		return dir, q
	}
	alo := func(d string) string { return filepath.Join(d, "registro.alo") }
	mover := func(t *testing.T, a, b string) {
		if err := os.Rename(a, b); err != nil {
			t.Fatal(err)
		}
	}
	for nombre, romper := range map[string]func(t *testing.T, d string){
		"quedo un tmp a medias":                      func(t *testing.T, d string) { _ = os.WriteFile(alo(d)+".tmp", []byte("a medias"), 0o600) },
		"entre un cambio de nombre y el otro":        func(t *testing.T, d string) { mover(t, alo(d), alo(d)+".antes") },
		"con los dos nombres ya cambiados":           func(t *testing.T, d string) { b, _ := os.ReadFile(alo(d)); _ = os.WriteFile(alo(d)+".antes", b, 0o600) },
		"la llave principal quedo en blanco":         func(t *testing.T, d string) { _ = os.WriteFile(filepath.Join(d, "llave.json"), nil, 0o600) },
		"se perdio la llave principal y no la copia": func(t *testing.T, d string) { os.Remove(filepath.Join(d, "llave.json")) },
	} {
		t.Run(nombre, func(t *testing.T) {
			dir, q := preparar(t)
			romper(t, dir)
			s := servidorCofre(t, dir)
			if cuerpos(s) != q {
				t.Error("se perdió algo")
			}
			mensaje(s, 99, "sigue")
			q = cuerpos(s)
			cerrarServidor(s)
			s = servidorCofre(t, dir)
			if cuerpos(s) != q {
				t.Error("no siguió bien")
			}
			cerrarServidor(s)
		})
	}
}

func TestCofreRescate(t *testing.T) {
	dir := t.TempDir()
	s := servidorCofre(t, dir)
	mensaje(s, 1, "importante")
	cod := codigoBonito(s.cofre.codigo)
	q := cuerpos(s)
	cerrarServidor(s)
	if len(cod) != 34 || strings.ContainsAny(cod, "ILOU") {
		t.Error("código raro:", cod)
	}
	/* Windows perdió la llave (aquí: las dos cajas no abren) */
	for _, n := range []string{"llave.json", "llave.json.copia"} {
		var a archivoLlave
		b, _ := os.ReadFile(filepath.Join(dir, n))
		_ = json.Unmarshal(b, &a)
		a.Caja = []byte("otra cosa")
		b, _ = json.Marshal(a)
		_ = os.WriteFile(filepath.Join(dir, n), b, 0o600)
	}
	if _, err := nuevoServidor(Config{Nombre: "alo"}, dir); !errors.Is(err, errCofreCerrado) {
		t.Fatal("tenía que quedar cerrado, no partir de cero:", err)
	}
	if err := abrirConCodigo(dir, nuevoCodigo()); err == nil {
		t.Error("abrió con cualquier código")
	}
	if err := abrirConCodigo(dir, strings.ToLower(strings.ReplaceAll(cod, "-", " "))); err != nil {
		t.Fatal("el código bueno, escrito a mano, no abrió:", err)
	}
	s = servidorCofre(t, dir)
	if cuerpos(s) != q {
		t.Error("abrió, pero no están los mensajes")
	}
	cerrarServidor(s)
	/* se perdieron los dos archivos de la llave: el código solo basta */
	os.Remove(filepath.Join(dir, "llave.json"))
	os.Remove(filepath.Join(dir, "llave.json.copia"))
	if _, err := nuevoServidor(Config{Nombre: "alo"}, dir); !errors.Is(err, errCofreCerrado) {
		t.Fatal("sin llave y con mensajes: cerrado. Contestó:", err)
	}
	if err := abrirConCodigo(dir, nuevoCodigo()); err == nil {
		t.Error("sin archivo de la llave, abrió con cualquier código")
	}
	if err := abrirConCodigo(dir, cod); err != nil {
		t.Fatal(err)
	}
	s = servidorCofre(t, dir)
	if cuerpos(s) != q {
		t.Error("el código no devolvió los mensajes")
	}
	cerrarServidor(s)

	/* y por la puerta, desde el mismo PC */
	p := &puerta{}
	listo := make(chan bool)
	go func() { p.esperarCodigo(dir); close(listo) }()
	for p.codigos.Load() == nil {
		time.Sleep(time.Millisecond)
	}
	pide := func(m, ruta, cuerpo, ip string) (int, string) {
		r := httptest.NewRequest(m, ruta, strings.NewReader(cuerpo))
		r.RemoteAddr, r.Host = ip+":5000", "localhost:8008"
		w := httptest.NewRecorder()
		p.ServeHTTP(w, r)
		return w.Code, w.Body.String()
	}
	if c, b := pide("GET", "/_matrix/client/versions", "", "127.0.0.1"); c != 503 || !strings.Contains(b, `"cofre":"cerrado"`) {
		t.Error("tiene que decir que está cerrado:", c, b)
	}
	if c, _ := pide("POST", "/_alo/cofre/abrir", `{"codigo":"`+cod+`"}`, "192.168.1.9"); c != 403 {
		t.Error("desde otro equipo no se abre:", c)
	}
	if c, _ := pide("POST", "/_alo/cofre/abrir", `{"codigo":"AAAA"}`, "127.0.0.1"); c != 400 {
		t.Error("uno malo:", c)
	}
	if c, b := pide("POST", "/_alo/cofre/abrir", `{"codigo":"`+cod+`"}`, "127.0.0.1"); c != 200 {
		t.Error("el bueno:", c, b)
	}
	select {
	case <-listo:
	case <-time.After(3 * time.Second):
		t.Error("no siguió encendiendo")
	}
}

func TestCofreMedios(t *testing.T) {
	dir := t.TempDir()
	s := servidorCofre(t, dir)
	defer func() { cerrarServidor(s) }()
	s.disco = nuevoDisco(s)
	s.mu.Lock()
	s.guardar(&Registro{K: "usuario", U: &Usuario{ID: "@v:alo", Local: "v", Nombre: "V"}})
	tok := s.nuevaSesion("@v:alo", "celu").Token
	s.mu.Unlock()
	h := s.rutas(http.NotFoundHandler())
	pide := func(m, ruta string, b []byte, cab ...string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(m, ruta, bytes.NewReader(b))
		r.Header.Set("Authorization", "Bearer "+tok)
		for i := 0; i+1 < len(cab); i += 2 {
			r.Header.Set(cab[i], cab[i+1])
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	sube := func(b []byte, tipo, nombre string) string {
		w := pide("POST", "/_matrix/media/v3/upload?filename="+nombre, b, "Content-Type", tipo)
		var j struct {
			URI string `json:"content_uri"`
		}
		if json.Unmarshal(w.Body.Bytes(), &j) != nil || w.Code != 200 {
			t.Fatal("no subió:", w.Code, w.Body.String())
		}
		return j.URI[strings.LastIndex(j.URI, "/")+1:]
	}
	for _, n := range []int{0, 1, 100, trozoMedio - 1, trozoMedio, trozoMedio + 1, trozoMedio * 2, trozoMedio*3 + 777} {
		b := make([]byte, n)
		_, _ = rand.Read(b)
		id := sube(b, "image/png", "foto-secreta.png")
		w := pide("GET", "/_matrix/client/v1/media/download/alo/"+id, nil)
		if w.Code != 200 || !bytes.Equal(w.Body.Bytes(), b) || w.Header().Get("Content-Type") != "image/png" {
			t.Errorf("de %d bytes: volvió %d con %d bytes, %s", n, w.Code, w.Body.Len(), w.Header().Get("Content-Type"))
		}
		if s.tamMedio(id) != int64(n) {
			t.Errorf("pesa %d, dice %d", n, s.tamMedio(id))
		}
		if n > 200 { // un pedazo cualquiera, como cuando adelantas un video
			a, z := n/3, n/3+150
			w = pide("GET", "/_matrix/client/v1/media/download/alo/"+id, nil, "Range", fmt.Sprintf("bytes=%d-%d", a, z))
			if w.Code != 206 || !bytes.Equal(w.Body.Bytes(), b[a:z+1]) {
				t.Errorf("de %d bytes: el pedazo no calza (%d)", n, w.Code)
			}
			if w = pide("GET", "/_matrix/client/v1/media/download/alo/"+id, nil, "Range", "bytes=-60"); w.Code != 206 || !bytes.Equal(w.Body.Bytes(), b[n-60:]) {
				t.Errorf("de %d bytes: el final no calza (%d)", n, w.Code)
			}
		}
	}
	/* el mismo video dos veces: un solo archivo en el disco */
	v := bytes.Repeat([]byte("PLAINTEXTO-DE-UN-VIDEO "), 9000)
	a, b := sube(v, "video/mp4", "x.mp4"), sube(v, "video/mp4", "y.mp4")
	if idArchivo(s.rutaMedio(a)) != idArchivo(s.rutaMedio(b)) || idArchivo(s.rutaMedio(a)) == "" {
		t.Error("lo repetido se guardó dos veces")
	}
	if m := seLee(t, dir, "PLAINTEXTO", "foto-secreta", "x.mp4"); m != "" {
		t.Error("se lee en el disco:", m)
	}
	/* alguien cambia un byte: no se entrega lo dañado como si nada */
	q, _ := os.ReadFile(s.rutaMedio(a))
	q[cabMedio+100] ^= 1
	if err := os.WriteFile(s.rutaMedio(a), q, 0o600); err != nil {
		t.Fatal(err)
	}
	if w := pide("GET", "/_matrix/client/v1/media/download/alo/"+a, nil); w.Code == 200 {
		t.Error("entregó un archivo cambiado")
	}
	/* un archivo cortado, tampoco */
	c := sube(bytes.Repeat([]byte("abcd"), 60000), "video/mp4", "z.mp4")
	q, _ = os.ReadFile(s.rutaMedio(c))
	corto := q[:cabMedio+(trozoMedio+16)*2] // justo en el borde de un trozo
	os.Remove(s.rutaMedio(c))
	_ = os.WriteFile(s.rutaMedio(c), corto, 0o600)
	if w := pide("GET", "/_matrix/client/v1/media/download/alo/"+c, nil); w.Code == 200 && w.Body.Len() == (trozoMedio)*2 {
		t.Error("entregó un archivo cortado como si estuviera completo")
	}
	/* uno que solo se parece a los nuestros (alguien manda un archivo que parte con esas letras) */
	raro := append([]byte(magiaMedio), bytes.Repeat([]byte("z"), 5000)...)
	d := sube(raro, "application/octet-stream", "raro.bin")
	if w := pide("GET", "/_matrix/client/v1/media/download/alo/"+d, nil); !bytes.Equal(w.Body.Bytes(), raro) {
		t.Error("un archivo parecido a los nuestros no volvió igual")
	}
	if w := pide("GET", "/_matrix/client/v1/media/download/alo/noexiste99", nil); w.Code != 404 {
		t.Error("uno que no existe:", w.Code)
	}
}

/* las fotos de antes: sueltas y repetidas, con enlaces duros y sin ellos */
func TestCofrePasaLasFotos(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("ALO_SIN_COFRE", "1")
	s := servidorCofre(t, dir)
	s.disco = nuevoDisco(s)
	contenido := map[string][]byte{}
	pone := func(id string, b []byte, porAbajo bool) {
		contenido[id] = b
		if porAbajo { // como quedaban antes de la 0.9.1: cada mensaje con su copia
			_ = os.WriteFile(s.rutaMedio(id), b, 0o600)
			_ = os.WriteFile(s.rutaMedio(id)+".json", []byte(`{"tipo":"video/mp4","nombre":"vieja.mp4"}`), 0o600)
			return
		}
		if _, err := s.recibirMedio(id, bytes.NewReader(b), fichaMedio{Tipo: "video/mp4", Nombre: "nueva.mp4"}); err != nil {
			t.Fatal(err)
		}
	}
	grande := bytes.Repeat([]byte("VIDEO-DEL-GRUPO "), 20000)
	for i := 0; i < 6; i++ {
		pone(fmt.Sprintf("repetido%d", i), grande, i%2 == 0)
	}
	pone("chiquito1", []byte("hola SECRETA"), false)
	pone("vacio0001", []byte{}, false)
	x := make([]byte, 300000)
	_, _ = rand.Read(x)
	pone("unico0001", x, false)
	_ = os.WriteFile(s.rutaMedio("unico0001")+".tabcdef", []byte("a medias"), 0o600)
	cerrarServidor(s)

	t.Setenv("ALO_SIN_COFRE", "")
	s = servidorCofre(t, dir)
	s.disco = nuevoDisco(s)
	igual := func(cuando string) {
		t.Helper()
		for id, b := range contenido {
			m, tam, _, _, err := s.cofre.abrirMedio(s.rutaMedio(id))
			if err != nil {
				t.Fatal(cuando, id, err)
			}
			q, err := io.ReadAll(m)
			m.Close()
			if err != nil || tam != int64(len(b)) || !bytes.Equal(q, b) {
				t.Errorf("%s: %s no volvió igual (%v)", cuando, id, err)
			}
			if f, ok := s.fichaMedio(id); !ok || f.Tipo != "video/mp4" {
				t.Errorf("%s: %s perdió su ficha", cuando, id)
			}
		}
	}
	igual("antes de pasarlas") // la app funciona igual mientras se pasan
	corrio := false
	deFondo(func() { corrio = true })
	if !corrio {
		t.Error("deFondo no esperó a que terminara")
	}
	/* de los tres que ya compartían archivo, al pasar el primero se pasan los tres: no queda lo sin cifrar ocupando espacio */
	if h, _, paso, err := s.cifrarUno("unico0001"); !paso || err != nil || len(h) != 32 {
		t.Fatal("uno solo:", paso, err)
	}
	if q, err := s.cifrarMedios(false); q != 0 || err != nil {
		t.Fatal("quedaron", q, err)
	}
	igual("ya pasadas")
	if m := seLee(t, dir, "VIDEO-DEL-GRUPO", "SECRETA", "nueva.mp4", "vieja.mp4"); m != "" {
		t.Error("todavía se lee:", m)
	}
	ids := map[string]bool{}
	for i := 0; i < 6; i++ {
		ids[idArchivo(s.rutaMedio(fmt.Sprintf("repetido%d", i)))] = true
	}
	if len(ids) != 1 {
		t.Errorf("el video repetido ocupa %d veces", len(ids))
	}
	if _, err := os.Stat(s.carpetaHuellas()); err == nil {
		t.Error("las huellas de antes seguían guardando lo sin cifrar")
	}
	/* una segunda pasada no toca nada */
	antes := idArchivo(s.rutaMedio("unico0001"))
	if q, err := s.cifrarMedios(false); q != 0 || err != nil || idArchivo(s.rutaMedio("unico0001")) != antes {
		t.Error("la segunda pasada volvió a trabajar")
	}
	/* y uno nuevo igual al del grupo se junta con él */
	pone("nuevo0001", grande, false)
	if !ids[idArchivo(s.rutaMedio("nuevo0001"))] {
		t.Error("el repetido nuevo no se juntó con los de antes")
	}
	cerrarServidor(s)
}

/* alguien está viendo el video justo cuando se quiere cifrar (en Windows eso no deja tocarlo): no se pierde, y se pasa después */
func TestCofreAlguienMirando(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("ALO_SIN_COFRE", "1")
	s := servidorCofre(t, dir)
	b := bytes.Repeat([]byte("EL-VIDEO-QUE-MIRAN "), 9000)
	for _, id := range []string{"mirando01", "tranquilo"} {
		if _, err := s.recibirMedio(id, bytes.NewReader(append([]byte(id), b...)), fichaMedio{Tipo: "video/mp4"}); err != nil {
			t.Fatal(err)
		}
	}
	cerrarServidor(s)
	t.Setenv("ALO_SIN_COFRE", "")
	s = servidorCofre(t, dir)
	defer func() { cerrarServidor(s) }()
	m, _, _, _, err := s.cofre.abrirMedio(s.rutaMedio("mirando01"))
	if err != nil {
		t.Fatal(err)
	}
	medio := make([]byte, 50000)
	if _, err := io.ReadFull(m, medio); err != nil {
		t.Fatal(err)
	}
	quedan, err := s.cifrarMedios(false)
	if err != nil {
		t.Fatal(err)
	}
	resto, err := io.ReadAll(m) // el que miraba sigue mirando hasta el final
	m.Close()
	if err != nil || !bytes.Equal(append(medio, resto...), append([]byte("mirando01"), b...)) {
		t.Error("al que miraba se le cortó:", err)
	}
	t.Logf("quedaron %d para la próxima", quedan)
	if q, err := s.cifrarMedios(false); q != 0 || err != nil {
		t.Error("en la segunda pasada quedaron", q, err)
	}
	for _, id := range []string{"mirando01", "tranquilo"} {
		x, _, _, sellado, err := s.cofre.abrirMedio(s.rutaMedio(id))
		if err != nil || !sellado {
			t.Fatal(id, "no quedó cifrado:", err)
		}
		q, _ := io.ReadAll(x)
		x.Close()
		if !bytes.Equal(q, append([]byte(id), b...)) {
			t.Error(id, "no quedó igual")
		}
	}
	if m := seLee(t, dir, "EL-VIDEO-QUE-MIRAN"); m != "" {
		t.Error("todavía se lee:", m)
	}
}

func TestCofreCorreo(t *testing.T) {
	dir := t.TempDir()
	_ = os.WriteFile(filepath.Join(dir, "correo.json"), []byte(`{"cuentas":[{"id":"k1","usuario":"@v:alo","correo":"v@x.cl","clave":"CLAVE-DE-APLICACION"}]}`), 0o600)
	_ = os.MkdirAll(filepath.Join(dir, "correo"), 0o700)
	_ = os.WriteFile(filepath.Join(dir, "correo", "k1.json"), []byte(`[{"asunto":"ASUNTO-PRIVADO"}]`), 0o600)
	s := servidorCofre(t, dir)
	c := &Correo{s: s, carpeta: dir, cache: map[string][]correoMsj{}, estado: map[string]*estadoCorreo{}, ya: make(chan string, 8)}
	c.leer()
	if len(c.cuentas) != 1 || len(c.cache["k1"]) != 1 {
		t.Fatal("no leyó las cuentas de antes")
	}
	if m := seLee(t, dir, "CLAVE-DE-APLICACION", "ASUNTO-PRIVADO"); m != "" {
		t.Error("la contraseña del correo sigue a la vista:", m)
	}
	d := &Correo{s: s, carpeta: dir, cache: map[string][]correoMsj{}, estado: map[string]*estadoCorreo{}, ya: make(chan string, 8)}
	d.leer()
	if len(d.cuentas) != 1 || d.cuentas[0].ID != "k1" || len(d.cache["k1"]) != 1 {
		t.Error("cifradas, no se pudieron leer de vuelta")
	}
	cerrarServidor(s)
}

/* cuánto demora partir, comparado con antes: go test -bench Partir -run xxx */
func BenchmarkPartir(b *testing.B) {
	for _, modo := range []string{"antes", "cofre"} {
		b.Run(modo, func(b *testing.B) {
			dir := b.TempDir()
			b.Setenv("ALO_SIN_COFRE", "1")
			s := servidorCofre(b, dir)
			for i := 0; i < 126000; i++ {
				mensaje(s, i, fmt.Sprintf("mensaje %d, que dice algo parecido a lo que dice la gente en un grupo de curso", i*7919))
			}
			cerrarServidor(s)
			if modo == "cofre" {
				b.Setenv("ALO_SIN_COFRE", "")
				s = servidorCofre(b, dir)
				if err := s.ordenarRegistro(false); err != nil {
					b.Fatal(err)
				}
				cerrarServidor(s)
			}
			b.ResetTimer()
			for i := 0; i < b.N; i++ {
				cerrarServidor(servidorCofre(b, dir))
			}
			b.ReportMetric(float64(tamArchivo(filepath.Join(dir, "registro.jsonl"))+tamArchivo(filepath.Join(dir, "registro.alo")))/1e6, "MB")
		})
	}
}
