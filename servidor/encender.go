// Servidor de Aló! · encender.go — partir rápido y sin pisarse (0.7.7).
//
// Antes el servidor leía TODO el registro (cada mensaje de cada chat) y recién ahí contestaba. En un PC lento eso pasaba
// por «no responde», y Aló! le prendía otro encima. Ahora:
//  1. si hay un servidor más nuevo bajado, parte ese ANTES de leer nada (antes se leía dos veces);
//  2. toma el puerto al tiro: si está ocupado, ya hay un servidor y este se va sin haber gastado nada;
//  3. mientras lee, contesta «encendiendo» con el avance, y la app lo muestra;
//  4. lee en varios hilos a la vez.
package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"strconv"
	"sync/atomic"
	"time"
)

/* la puerta: contesta «encendiendo» hasta que el servidor de verdad esté listo */
type puerta struct {
	listo        atomic.Pointer[http.Handler]
	leido, total atomic.Int64
	codigos      atomic.Pointer[chan string] // se está esperando el código de rescate (cofre.go)
}

func (p *puerta) abrir(h http.Handler) { p.listo.Store(&h) }

func (p *puerta) avance() float64 {
	if t := p.total.Load(); t > 0 {
		return float64(p.leido.Load()) / float64(t)
	}
	return 0
}

func (p *puerta) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if h := p.listo.Load(); h != nil {
		(*h).ServeHTTP(w, r)
		return
	}
	conCors(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Retry-After", "1")
		if ch := p.codigos.Load(); ch != nil {
			p.atenderCodigo(w, r, *ch)
			return
		}
		responder(w, 503, map[string]any{"errcode": "ALO_ENCENDIENDO", "error": "El servidor se está encendiendo", "avance": p.avance(), "version": VERSION})
	})).ServeHTTP(w, r)
}

/* los chats están cifrados y la llave no abre. Solo desde este mismo PC se puede escribir el código de rescate */
func (p *puerta) esperarCodigo(carpeta string) {
	ch := make(chan string)
	p.codigos.Store(&ch)
	defer p.codigos.Store(nil)
	for cod := range ch {
		err := abrirConCodigo(carpeta, cod)
		if err == nil {
			ch <- ""
			return
		}
		time.Sleep(time.Second) // son 140 bits: probar a la suerte no sirve, pero tampoco se regala
		ch <- err.Error()
	}
}

func (p *puerta) atenderCodigo(w http.ResponseWriter, r *http.Request, ch chan string) {
	if r.Method != "POST" || r.URL.Path != "/_alo/cofre/abrir" {
		/* el mismo código de «encendiendo»: así el Aló!.exe de antes espera, y no cree que otro programa le ocupó el puerto */
		responder(w, 503, map[string]any{"errcode": "ALO_ENCENDIENDO", "cofre": "cerrado", "error": "Tus chats están cifrados y este equipo perdió la llave", "avance": 0, "aqui": desdeEstePC(r), "version": VERSION})
		return
	}
	var c struct{ Codigo string }
	if !desdeEstePC(r) || leerJSON(r, &c) != nil {
		fallo(w, 403, "M_FORBIDDEN", "El código se escribe en el PC del servidor")
		return
	}
	ch <- c.Codigo
	if m := <-ch; m != "" {
		fallo(w, 400, "ALO_CODIGO_MALO", m)
		return
	}
	responder(w, 200, map[string]any{"abrio": true})
}

/* ¿hay un servidor de Aló! contestando en este puerto? (listo, o encendiéndose) */
func contesta(puerto int) (vivo, listo bool) {
	r, err := (&http.Client{Timeout: 2 * time.Second}).Get("http://127.0.0.1:" + strconv.Itoa(puerto) + "/_matrix/client/versions")
	if err != nil {
		return false, false
	}
	defer r.Body.Close()
	return r.StatusCode == 200 || r.StatusCode == 503, r.StatusCode == 200
}

const salidaPuertoOcupado = 3

/*
pasarLaPosta: se encendió un servidor más nuevo (cmd); este espera a que conteste y se va, para no dejar dos copias de
todos los chats en la memoria. Devuelve false si el nuevo no sirvió (y entonces sigue este).

	Con una consola a la vista (o fuera de Windows) se queda esperando, para que cerrar la ventana lo cierre todo.
*/
func pasarLaPosta(cmd *exec.Cmd, puerto int) bool {
	fin := make(chan error, 1)
	go func() { fin <- cmd.Wait() }()
	quedarse := runtime.GOOS != "windows" || !sinPausa
	respondio := false
	for {
		select {
		case err := <-fin:
			var e *exec.ExitError
			if respondio || err == nil || (errors.As(err, &e) && e.ExitCode() == salidaPuertoOcupado) {
				return true
			}
			log.Printf("el servidor más nuevo se cayó al partir: %v", err)
			return false
		case <-time.After(400 * time.Millisecond):
			if respondio {
				continue
			}
			if _, listo := contesta(puerto); listo {
				respondio = true
				if !quedarse {
					return true
				}
			}
		}
	}
}

/* leerRegistro: los pedazos se leen en orden, se interpretan en paralelo y se aplican en orden */
func (s *Servidor) leerRegistro(ruta string, p *puerta) error {
	f, err := os.Open(ruta)
	if err != nil {
		return nil // servidor nuevo: todavía no hay registro
	}
	defer f.Close()
	if fi, err := f.Stat(); err == nil && p != nil {
		p.total.Store(fi.Size())
	}
	type trozo struct {
		regs   []*Registro
		malos  int
		bytes  int64
		cambio error
	}
	hilos := max(1, runtime.NumCPU())
	cola := make(chan chan trozo, hilos*2)
	cupos := make(chan struct{}, hilos)
	go func() {
		defer close(cola)
		r := bufio.NewReaderSize(f, 1<<20)
		for {
			b := make([]byte, 0, 2<<20)
			var falla error
			for len(b) < 1<<20 && falla == nil {
				var l []byte
				l, falla = r.ReadBytes('\n')
				b = append(b, l...)
			}
			res := make(chan trozo, 1)
			cola <- res
			cupos <- struct{}{}
			go func() {
				defer func() { <-cupos }()
				t := trozo{bytes: int64(len(b))}
				if falla != nil && !errors.Is(falla, io.EOF) {
					t.cambio = falla
				}
				t.regs, t.malos = interpretar(b)
				res <- t
			}()
			if falla != nil {
				return
			}
		}
	}()
	n, malos := 0, 0
	for res := range cola {
		t := <-res
		if t.cambio != nil {
			err = t.cambio
		}
		for _, x := range t.regs {
			s.aplicar(x)
		}
		n, malos = n+len(t.regs), malos+t.malos
		if p != nil {
			p.leido.Add(t.bytes)
		}
	}
	if malos > 0 {
		log.Printf("ojo: %d renglones dañados en el registro se ignoraron", malos)
	}
	log.Printf("registro leído: %d cambios, %d personas, %d salas", n, len(s.usuarios), len(s.salas))
	return err
}

/* los renglones de un pedazo. Uno a medio escribir (se cortó la luz) se ignora */
func interpretar(b []byte) (regs []*Registro, malos int) {
	for len(b) > 0 {
		l := b
		if i := bytes.IndexByte(b, '\n'); i >= 0 {
			l, b = b[:i], b[i+1:]
		} else {
			b = nil
		}
		if len(l) == 0 {
			continue
		}
		x := &Registro{}
		if json.Unmarshal(l, x) != nil || !x.sirve() {
			malos++
			continue
		}
		regs = append(regs, x)
	}
	return
}

/* lo mismo, del registro cifrado (cofre_registro.go). Deja listo dónde seguir escribiendo */
func (s *Servidor) leerRegistroCofre(ruta string, p *puerta) (*escritorReg, error) {
	if i, err := os.Stat(ruta); err == nil && p != nil {
		p.total.Store(i.Size())
	}
	type trozo struct {
		regs  []*Registro
		malos int
	}
	n, malos := 0, 0
	e, sueltos, err := s.cofre.recorrerRegistro(ruta, func(k int64) {
		if p != nil {
			p.leido.Add(k)
		}
	}, func(b []byte) any {
		var t trozo
		t.regs, t.malos = interpretar(b)
		return t
	}, func(x any) error {
		t := x.(trozo)
		for _, r := range t.regs {
			s.aplicar(r)
		}
		n, malos = n+len(t.regs), malos+t.malos
		return nil
	})
	if malos > 0 {
		log.Printf("ojo: %d renglones dañados en el registro se ignoraron", malos)
	}
	s.sueltos = sueltos
	log.Printf("registro leído: %d cambios, %d personas, %d salas (cifrado)", n, len(s.usuarios), len(s.salas))
	return &e, err
}

/* un renglón cortado puede quedar como JSON válido pero sin lo que hace falta: ese también se ignora */
func (r *Registro) sirve() bool {
	switch r.K {
	case "usuario":
		return r.U != nil
	case "sesion":
		return r.S != nil
	case "evento":
		return r.E != nil
	case "recibo":
		return r.R != nil
	case "presencia":
		return r.Pres != nil
	}
	return true
}

/* si la última línea quedó cortada (apagón), se cierra con un salto: si no, el próximo cambio se pegaba a ella y se perdían los dos */
func cerrarUltimaLinea(f *os.File, ruta string) {
	r, err := os.Open(ruta)
	if err != nil {
		return
	}
	defer r.Close()
	fi, err := r.Stat()
	if err != nil || fi.Size() == 0 {
		return
	}
	b := make([]byte, 1)
	if _, err := r.ReadAt(b, fi.Size()-1); err == nil && b[0] != '\n' {
		_, _ = f.Write([]byte{'\n'})
	}
}
