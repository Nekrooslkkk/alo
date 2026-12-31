// Servidor de Aló! · disco.go — que Aló! no te llene el disco, y que un disco lleno no se lleve tus mensajes (0.9.1).
//
// En el PC de Vicente las fotos y videos pesaban 26 GB, y 24 eran el mismo archivo repetido: en los grupos se manda el mismo video cientos de
// veces, y cada mensaje guardaba su copia. Ahora:
//   - cada contenido se guarda UNA vez: los mensajes que lo repiten apuntan al mismo archivo (enlace duro). Para todo lo demás nada cambia;
//   - lo repetido de antes se junta solo, de a poco y sin perder nada (primero se arma el enlace nuevo, recién entonces reemplaza al viejo);
//   - si el disco se llena, lo que falta por guardar espera en memoria y se escribe apenas haya espacio. Antes se perdía en silencio.
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
)

type Disco struct {
	s          *Servidor
	mu         sync.Mutex
	Junto      bool  `json:"junto"`      // ya se revisó lo que había de antes
	Recuperado int64 `json:"recuperado"` // lo que se le devolvió al disco esa vez
	Ahorrado   int64 `json:"ahorrado"`   // lo que no se volvió a guardar desde entonces
	juntando   bool
}

const discoPoco = 1 << 30 // menos de esto: se avisa

func nuevoDisco(s *Servidor) *Disco {
	d := &Disco{s: s}
	if b, err := os.ReadFile(d.ruta()); err == nil {
		_ = json.Unmarshal(b, d)
	}
	return d
}
func (d *Disco) ruta() string { return filepath.Join(d.s.carpeta, "disco.json") }
func (d *Disco) guardar() { // con d.mu tomado
	if b, err := json.Marshal(d); err == nil && os.WriteFile(d.ruta()+".tmp", b, 0o600) == nil {
		_ = os.Rename(d.ruta()+".tmp", d.ruta())
	}
}

/* ---------------- cada contenido, una sola vez ---------------- */

func (s *Servidor) carpetaHuellas() string { return filepath.Join(s.carpeta, "huellas") }

/* recién se subió «base» y su huella es h: si ya estaba, queda apuntando al que había */
func (s *Servidor) unaVez(base string, h []byte, tam int64) {
	if tam < 4096 { // no vale la pena
		return
	}
	uno, pesa := s.sello(h), int64(-1)
	_ = os.MkdirAll(filepath.Dir(uno), 0o755)
	if s.cofre != nil {
		pesa = s.tamSello(uno)
	} else if i, err := os.Stat(uno); err == nil {
		pesa = i.Size()
	}
	if pesa == tam && unir(uno, base) {
		if s.disco != nil {
			s.disco.mu.Lock()
			s.disco.Ahorrado += tam
			s.disco.guardar()
			s.disco.mu.Unlock()
		}
		return
	}
	_ = os.Remove(uno) // no estaba, o ya no le caben más enlaces (Windows deja 1.023): el nuevo pasa a ser el modelo
	_ = os.Link(base, uno)
}

/* «repetido» pasa a ser el mismo archivo que «modelo». Si algo falla, queda como estaba */
func unir(modelo, repetido string) bool {
	tmp := repetido + ".u"
	_ = os.Remove(tmp)
	if os.Link(modelo, tmp) != nil { // discos y celulares que no saben de enlaces: se queda la copia
		return false
	}
	err := renombrar(tmp, repetido)
	_ = os.Remove(tmp)
	return err == nil
}

func huellaDe(ruta string) ([]byte, error) {
	f, err := os.Open(ruta)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return nil, err
	}
	return h.Sum(nil), nil
}

/* lo de antes: una vez, de fondo, trabajando la mitad del tiempo para que el PC ni se entere */
func (d *Disco) juntar(respiro bool) int64 {
	d.mu.Lock()
	if d.Junto || d.juntando || d.s.cofre != nil { // con cofre, lo repetido se junta al cifrarlo (cofre_pasar.go)
		d.mu.Unlock()
		return 0
	}
	d.juntando = true
	d.mu.Unlock()
	dir := filepath.Join(d.s.carpeta, "medios")
	l, err := os.ReadDir(dir)
	porTam := map[int64][]string{}
	for _, x := range l {
		if !reMedio.MatchString(x.Name()) {
			continue
		}
		if i, err := x.Info(); err == nil && i.Mode().IsRegular() && i.Size() >= 4096 {
			porTam[i.Size()] = append(porTam[i.Size()], filepath.Join(dir, x.Name()))
		}
	}
	_ = os.MkdirAll(d.s.carpetaHuellas(), 0o755)
	var libres int64
	puede := err == nil
	for tam, rutas := range porTam {
		type modelo struct {
			i    os.FileInfo
			h    string
			ruta string
		}
		var ms []*modelo
	archivos:
		for _, r := range rutas {
			t := time.Now()
			i, err := os.Stat(r)
			if err != nil {
				continue
			}
			for _, m := range ms {
				if os.SameFile(m.i, i) { // ya son el mismo
					continue archivos
				}
			}
			h, err := huellaDe(r)
			if err != nil {
				continue
			}
			hx := hex.EncodeToString(h)
			unido := false
			for _, m := range ms {
				if m.h == hx {
					if unido = unir(m.ruta, r); unido {
						libres += tam
					} else {
						m.i, m.ruta, unido = i, r, true // al modelo no le caben más: sigue este
					}
					break
				}
			}
			if !unido {
				ms = append(ms, &modelo{i, hx, r})
				uno := filepath.Join(d.s.carpetaHuellas(), hx)
				if _, err := os.Stat(uno); err != nil && os.Link(r, uno) != nil {
					puede = false // este disco no sabe de enlaces: no hay nada que hacer
				}
			}
			if respiro {
				time.Sleep(min(time.Since(t), 2*time.Second))
			}
		}
		if !puede {
			break
		}
	}
	d.mu.Lock()
	d.juntando, d.Junto, d.Recuperado = false, true, d.Recuperado+libres
	d.guardar()
	d.mu.Unlock()
	log.Printf("disco: %d MB de fotos y videos repetidos quedaron guardados una sola vez", libres>>20)
	if libres > 0 {
		d.s.mu.Lock()
		d.s.avisarAlo()
		d.s.mu.Unlock()
	}
	return libres
}

/* ---------------- un disco lleno no se lleva tus mensajes ---------------- */

/* agrega un renglón al registro. Con s.mu tomado */
func (s *Servidor) escribir(b []byte) {
	s.pendiente = append(append(s.pendiente, b...), '\n')
	s.vaciar()
}

func (s *Servidor) vaciar() {
	if len(s.pendiente) == 0 {
		return
	}
	n, err := s.escritor.Write(s.pendiente)
	s.pendiente = s.pendiente[n:]
	if err == nil {
		s.pendiente = nil
		if s.sinDisco {
			s.sinDisco = false
			log.Print("disco: hay espacio de nuevo y se guardó todo lo pendiente")
			s.avisarAlo()
		}
		return
	}
	if !s.sinDisco { // se reintenta hasta que se pueda: nada se bota
		s.sinDisco = true
		log.Printf("disco: no se pudo guardar (%v). Lo pendiente espera en memoria", err)
		go func() {
			for {
				time.Sleep(discoReintento)
				s.mu.Lock()
				s.vaciar()
				listo := !s.sinDisco
				s.mu.Unlock()
				if listo {
					return
				}
			}
		}()
	}
}

var discoReintento = 4 * time.Second

func (s *Servidor) rutasDisco(m *http.ServeMux) {
	/* para el dueño: cuánto queda, cuánto se recuperó y si hay algo esperando */
	m.HandleFunc("GET /_alo/disco", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if !s.esDueno(ses, r) || s.disco == nil {
			fallo(w, 403, "M_FORBIDDEN", "Eso lo ve solo quien maneja el servidor")
			return
		}
		libre, total := espacio(s.carpeta)
		s.mu.Lock()
		lleno := s.sinDisco
		s.mu.Unlock()
		s.disco.mu.Lock()
		defer s.disco.mu.Unlock()
		responder(w, 200, map[string]any{"libre": libre, "total": total, "poco": total > 0 && libre < discoPoco, "lleno": lleno,
			"recuperado": s.disco.Recuperado, "ahorrado": s.disco.Ahorrado, "juntando": s.disco.juntando})
	}))
}
